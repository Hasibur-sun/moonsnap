// Finds the main subject of a photo, on this device. Model: U2-Net-p (Apache 2.0). Runtime: ONNX Runtime Web 1.17.3 (MIT).
importScripts('ort.js');
const N = 320;
let session = null;

// Download with progress, so the page can show a real bar the first time
async function get(name, total, base, all){
  const r = await fetch(name); if (!r.ok) throw new Error('load ' + name);
  const out = new Uint8Array(total); let at = 0; const rd = r.body.getReader();
  for (;;){ const {done, value} = await rd.read(); if (done) break; out.set(value, at); at += value.length; postMessage({progress:(base + at) / all}); }
  return out.buffer.slice(0, at);
}
async function ready(){
  if (session) return;
  const W = 10551547, M = 4574861, wasm = await get('ort-wasm-simd.wasm', W, 0, W + M), model = await get('u2netp.onnx', M, W, W + M);
  ort.env.wasm.numThreads = 1; ort.env.wasm.simd = true; ort.env.wasm.proxy = false;
  const u = URL.createObjectURL(new Blob([wasm], {type:'application/wasm'}));
  ort.env.wasm.wasmPaths = {'ort-wasm-simd.wasm':u}; ort.env.wasm.wasmBinary = wasm;
  session = await ort.InferenceSession.create(model, {executionProviders:['wasm']});
}
// Edge-aware clean-up (guided filter): pulls the soft 320px mask onto the real edges of the photo
function box(a, w, h, r){
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++){ let s = 0, n = 0; const k = y*w; for (let x = 0; x < Math.min(r, w); x++){ s += a[k+x]; n++; } for (let x = 0; x < w; x++){ if (x + r < w){ s += a[k+x+r]; n++; } if (x - r - 1 >= 0){ s -= a[k+x-r-1]; n--; } t[k+x] = s/n; } }
  for (let x = 0; x < w; x++){ let s = 0, n = 0; for (let y = 0; y < Math.min(r, h); y++){ s += t[y*w+x]; n++; } for (let y = 0; y < h; y++){ if (y + r < h){ s += t[(y+r)*w+x]; n++; } if (y - r - 1 >= 0){ s -= t[(y-r-1)*w+x]; n--; } o[y*w+x] = s/n; } }
  return o;
}
function refine(rgba, m, w, h){
  const n = w*h, g = new Float32Array(n), r = Math.max(4, Math.round(Math.max(w, h) / 70)), mul = (a, b) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i]*b[i]; return o; };
  for (let i = 0; i < n; i++) g[i] = (rgba[i*4]*.3 + rgba[i*4+1]*.59 + rgba[i*4+2]*.11) / 255;
  const mg = box(g, w, h, r), mp = box(m, w, h, r), gg = box(mul(g, g), w, h, r), gp = box(mul(g, m), w, h, r), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++){ A[i] = (gp[i] - mg[i]*mp[i]) / (gg[i] - mg[i]*mg[i] + .0008); B[i] = mp[i] - A[i]*mg[i]; }
  const a = box(A, w, h, r), b = box(B, w, h, r), out = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++){ const t = Math.min(1, Math.max(0, (a[i]*g[i] + b[i] - .28) / .44)); out[i] = 255*t*t*(3 - 2*t); }
  return out;
}
onmessage = async ({data:{id, small, full, w, h}}) => {
  try {
    await ready(); postMessage({working:true});
    const x = new Float32Array(3*N*N), mean = [.485,.456,.406], std = [.229,.224,.225]; let top = 1;
    for (let i = 0; i < small.length; i++) if (i % 4 < 3 && small[i] > top) top = small[i];
    for (let i = 0; i < N*N; i++) for (let c = 0; c < 3; c++) x[c*N*N + i] = (small[i*4+c]/top - mean[c]) / std[c];
    const d = (await session.run({[session.inputNames[0]]:new ort.Tensor('float32', x, [1,3,N,N])}, [session.outputNames[0]]))[session.outputNames[0]].data;
    let lo = 1, hi = 0; for (const v of d){ if (v < lo) lo = v; if (v > hi) hi = v; }
    const m = new Float32Array(w*h);                              // bilinear up to the working size
    for (let y = 0; y < h; y++){ const fy = Math.min(N-1, Math.max(0, (y+.5)*N/h - .5)), y0 = fy|0, y1 = Math.min(N-1, y0+1), ty = fy - y0;
      for (let q = 0; q < w; q++){ const fx = Math.min(N-1, Math.max(0, (q+.5)*N/w - .5)), x0 = fx|0, x1 = Math.min(N-1, x0+1), tx = fx - x0;
        m[y*w+q] = ((d[y0*N+x0]*(1-tx) + d[y0*N+x1]*tx)*(1-ty) + (d[y1*N+x0]*(1-tx) + d[y1*N+x1]*tx)*ty - lo) / (hi - lo + 1e-6); } }
    const mask = refine(full, m, w, h); postMessage({id, mask, sure:hi}, [mask.buffer]);
  } catch (e) { postMessage({id, error:String(e && e.message || e)}); }
};
