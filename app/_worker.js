// Moonsnap: serves the app and handles Google sign-in.
// Settings needed in Cloudflare: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
// Nothing is stored here. The Google refresh token lives only in the person's own browser,
// encrypted, in a cookie that page scripts cannot read. Journals go straight to their Drive.
const DRIVE = 'https://www.googleapis.com/auth/drive.file', SESSION = '__Host-pj', STEP = '__Host-pj-step', YEAR = 34560000;
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' data: blob: https://www.googleapis.com https://fonts.googleapis.com https://fonts.gstatic.com; worker-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rand = n => b64(crypto.getRandomValues(new Uint8Array(n))), enc = new TextEncoder(), dec = new TextDecoder();
const key = async env => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('photo-journal-session:' + env.GOOGLE_CLIENT_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(env, o){ const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(await crypto.subtle.encrypt({name:'AES-GCM', iv}, await key(env), enc.encode(JSON.stringify(o)))); }
async function open(env, s){ try { const [a, b] = s.split('.'); return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:un64(a)}, await key(env), un64(b)))); } catch { return null; } }
const cookie = (req, name) => (req.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || '';
const set = (name, v, age) => `${name}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const json = (o, status = 200, cookies = []) => { const h = new Headers({'Content-Type':'application/json', 'Cache-Control':'no-store'}); cookies.forEach(c => h.append('Set-Cookie', c)); return new Response(JSON.stringify(o), {status, headers:h}); };
const go = (to, cookies = []) => { const h = new Headers({Location:to, 'Cache-Control':'no-store'}); cookies.forEach(c => h.append('Set-Cookie', c)); return new Response(null, {status:302, headers:h}); };
const google = (env, body) => fetch('https://oauth2.googleapis.com/token', {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID, client_secret:env.GOOGLE_CLIENT_SECRET, ...body})});

export default {
  async fetch(req, env){
    const url = new URL(req.url), back = url.origin + '/auth/callback';
    if (url.pathname.startsWith('/auth/')){
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return url.pathname === '/auth/login' ? new Response('Sign-in is not set up yet. In Cloudflare, add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then upload the app again.', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}}) : json({error:'setup'}, 401);
      if (url.pathname === '/auth/login'){
        const state = rand(24), verifier = rand(48), challenge = b64(await crypto.subtle.digest('SHA-256', enc.encode(verifier)));
        const q = new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID, redirect_uri:back, response_type:'code', scope:'openid email profile ' + DRIVE, access_type:'offline', prompt:'select_account consent', state, code_challenge:challenge, code_challenge_method:'S256'});
        return go('https://accounts.google.com/o/oauth2/v2/auth?' + q, [set(STEP, state + '.' + verifier, 600)]);
      }
      if (url.pathname === '/auth/callback'){
        const [state, verifier] = cookie(req, STEP).split('.'), done = set(STEP, '', 0), code = url.searchParams.get('code');
        if (url.searchParams.get('error')) return go('/?login=denied', [done]);
        if (!code || !state || state !== url.searchParams.get('state')) return go('/?login=error', [done]);
        const r = await google(env, {code, code_verifier:verifier, redirect_uri:back, grant_type:'authorization_code'}); if (!r.ok) return go('/?login=error', [done]);
        const t = await r.json(); if (!(t.scope || '').split(' ').includes(DRIVE)) return go('/?login=nodrive', [done]); if (!t.refresh_token || !t.id_token) return go('/?login=error', [done]);
        const who = JSON.parse(dec.decode(un64(t.id_token.split('.')[1])));   // came straight from Google over TLS
        return go('/', [done, set(SESSION, await seal(env, {r:t.refresh_token, id:who.sub, email:who.email || '', name:who.given_name || who.name || ''}), YEAR)]);
      }
      if (req.method !== 'POST' || req.headers.get('X-Photo-Journal') !== '1') return json({error:'no'}, 403);   // other sites cannot send this header
      if (url.pathname === '/auth/logout') return json({ok:true}, 200, [set(SESSION, '', 0)]);
      if (url.pathname === '/auth/token'){
        const raw = cookie(req, SESSION), s = raw && await open(env, raw); if (!s) return json({error:'signed-out'}, 401);
        const r = await google(env, {refresh_token:s.r, grant_type:'refresh_token'});
        if (!r.ok){ const e = await r.json().catch(() => ({})); return e.error === 'invalid_grant' ? json({error:'signed-out'}, 401, [set(SESSION, '', 0)]) : json({error:'google'}, 502); }
        const t = await r.json(); return json({access_token:t.access_token, expires_in:t.expires_in, user:{id:s.id, email:s.email, name:s.name}}, 200, [set(SESSION, raw, YEAR)]);
      }
      return json({error:'no'}, 404);
    }
    const r = await env.ASSETS.fetch(req), h = new Headers(r.headers);
    h.set('Content-Security-Policy', CSP); h.set('X-Content-Type-Options', 'nosniff'); h.set('Referrer-Policy', 'same-origin');
    return new Response(r.body, {status:r.status, statusText:r.statusText, headers:h});
  }
};
