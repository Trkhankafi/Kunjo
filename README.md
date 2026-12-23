# Kunjo

কুঞ্জ: a garden nook made of flowers.

A 3D tree your friends fill with gifts. Each gift hides a message until the day you choose.

![The Kunjo garden](docs/preview.jpg)

**Live site:** https://trkhankafi.github.io/Kunjo/

## What it does

- Plant one of five trees and pick the day its gifts open: Christmas, New Year, a birthday, any day in the next year
- Hide a message in a box, a flower, a lantern or a butterfly
- Write it, or record a voice message of up to 1 minute
- Every gift brings more blossom, meadow flowers and butterflies
- Day, dusk and night, with sound if you want it
- English and বাংলা

## Hosting

The site is plain files in `docs/` and runs on GitHub Pages. GitHub Pages cannot store anything, so there each tree lives only in the browser that planted it.

To let friends leave gifts from their own phones, run the small server in `worker.js` on Cloudflare. The free plan is enough.

1. Cloudflare dashboard: Workers & Pages, Create, Import a repository, pick this repo.
2. Leave the build command empty. Deploy command: `npx wrangler deploy`
3. The address Cloudflare gives you runs the whole site with sharing on.
4. To switch sharing on for the GitHub Pages address too, put the Cloudflare address in `SERVER` at the top of `docs/store.js`.

Run it on your computer: `npx wrangler dev`

## Files

| File | What it is |
| --- | --- |
| `docs/scene.js` | The 3D garden |
| `docs/app.js` | Screens and buttons |
| `docs/store.js` | Saves trees, on the server or in the browser |
| `docs/voice.js` | Records and plays voice messages |
| `docs/i18n.js` | All text, English and Bangla |
| `worker.js` | Server. Keeps messages sealed until the opening day |
| `docs/three.min.js` | [three.js](https://threejs.org) r159, MIT license |
