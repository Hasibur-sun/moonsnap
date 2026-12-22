<div align="center">

<a href="https://moonsnap.pages.dev"><img src="docs/banner.png" alt="Moonsnap: a bookshelf of photo journals that feel like real paper" width="100%"></a>

<br><br>

### [🌙 Open Moonsnap](https://moonsnap.pages.dev)

**[moonsnap.pages.dev](https://moonsnap.pages.dev)** · free · works on phones and computers · nothing to install

</div>

<br>

Moonsnap is a cosy little bookshelf for your memories. Pull a journal off the shelf and it slides out, turns to show its cover and opens. Then fill it with taped photos, stickers, handwriting and to-do lists, and turn the pages like a real book.

<div align="center">
<img src="docs/turning.gif" alt="Pages bending as they turn in an open calendar journal" width="640">
</div>

## What you can do

| | |
|---|---|
| 📚 **Keep a shelf of journals** | A storybook house with fairy lights and a cat on the roof. Give each journal a name, date, colour, texture and cover sticker. |
| 📖 **Turn real-feeling pages** | Paper that bends, a fold down the middle and recorded page sounds. |
| ✂️ **Turn photos into stickers** | Crop a photo and remove its background, right on your device. |
| ✏️ **Write and draw** | Handwriting, highlighter, six lettering styles, bullet lists and to-do lists you can tick. Bangla works too. |
| 🗓️ **Pick your kind of journal** | Monthly calendars, or up to 200 dotted, lined, grid or plain pages. |
| 🎨 **Make it yours** | Paper colours, patterns, 25 cover stickers, and backgrounds for the shelf and the open book. |
| ☁️ **Open it anywhere** | Sign in with Google and your journals follow you. They open offline too. |

## A closer look

<div align="center">
<img src="docs/shelf.png" alt="The bookshelf with six journals, fairy lights and a sleeping cat" width="49%">
<img src="docs/page.png" alt="An open journal with a cat photo sticker, a to-do list, a daisy and a heart" width="49%">

<br><br>

<img src="docs/phone-shelf.png" alt="The bookshelf on a phone" width="24%">
<img src="docs/phone-cutout.png" alt="Removing the background from a cat photo" width="24%">
<img src="docs/phone-page.png" alt="An open journal on a phone" width="24%">
<img src="docs/phone-blush.png" alt="The bookshelf with a pink hearts background" width="24%">
</div>

## Your journals stay yours

- Journals are saved in **your own Google Drive**, in a folder called Moonsnap.
- Moonsnap can only see the files it made. It cannot see anything else in your Drive.
- There is no Moonsnap database, so there is nowhere else for your journals to go.
- Background removal happens on your device. Your photos are not sent anywhere for it.

Read the [privacy policy](https://moonsnap.pages.dev/privacy).

## How it works

```mermaid
flowchart LR
  A["Moonsnap in your browser"] -->|"sign in"| B["Small Cloudflare worker"]
  B -->|"checks who you are"| C["Google sign-in"]
  A <-->|"journals and photos"| D["Your Google Drive"]
  A <-->|"offline copy"| E["Your browser storage"]
```

Moonsnap is plain HTML, CSS and JavaScript, with no framework and no build step.

| File | What it does |
|---|---|
| [`app/index.html`](app/index.html) | The whole app: shelf, 3D book, editor and saving |
| [`app/_worker.js`](app/_worker.js) | Google sign-in and security headers |
| [`app/cut/`](app/cut) | Background removal, running in a web worker |
| [`app/sw.js`](app/sw.js) | Lets the app open offline |

- **The book** is made with CSS 3D. A turning page is split into six hinged strips, so it bends like paper.
- **Background removal** uses U²-Net-p with ONNX Runtime Web, then a guided filter to tidy the edges.
- **Saving** compares each journal with its copy in Drive. If two devices change the same one, both copies are kept.

<details>
<summary><b>Run your own copy</b></summary>

<br>

**Just to look around**, without sign-in:

```bash
npx wrangler pages dev app
```

**With Google sign-in:**

1. In [Google Cloud](https://console.cloud.google.com), create a project and enable the **Google Drive API**.
2. Set up the sign-in screen and add the scope `https://www.googleapis.com/auth/drive.file`.
3. Create a **Web application** client with this redirect address: `https://YOUR-SITE.pages.dev/auth/callback`
4. In Cloudflare, create a **Pages** project by uploading the `app` folder.
5. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` under **Settings**, then **Variables and secrets**. Store the second one as a secret.
6. Upload the `app` folder again so the settings take effect.

Never put your client secret in this repository.

</details>

## Credits

- Background removal model: [U²-Net](https://github.com/xuebinqin/U-2-Net) by Xuebin Qin and others, Apache 2.0
- Model runtime: [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) by Microsoft, MIT
- Page sounds: [Kenney](https://kenney.nl), CC0
- Cat photo in the screenshots: Chelsea, by Stéfan van der Walt, CC0
- Lettering: Shantell Sans, Outfit, Gochi Hand, Caveat, Special Elite, DM Serif Display and Baloo Da 2, from Google Fonts

Licence texts are in [`licenses/`](licenses).

<br>

<div align="center">

Made by [Hasibur](https://github.com/Hasibur-sun) 🌙

**[Start your first journal](https://moonsnap.pages.dev)**

</div>
