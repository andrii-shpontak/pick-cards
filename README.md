# Pik · Pick Cards

A simple offline app for loyalty, bonus and discount cards. Open it at the checkout, show the barcode, and you're done.

**Open the app:** https://andrii-shpontak.github.io/pick-cards/

## Why

Wallets fill up with plastic, and wallet apps want an account, show ads and keep your data on someone else's server. Pik does one thing and keeps it simple:

- your cards stay **only on your phone**;
- it works **offline** after the first visit;
- **no sign-up, no ads, no analytics**, and no network requests carrying your data;
- you install it from the browser to the home screen on Android and iPhone, with no app store;
- the interface is in **English and Ukrainian**. It follows your phone's language, and you can switch it in Settings.

## Features

- Add a card by scanning it with the camera, reading the code from a photo, or typing the number. The barcode format is detected automatically.
- All common barcode formats: EAN-13/8, UPC, Code 128/39/93, Codabar, ITF, QR code, PDF417, Aztec and DataMatrix, or just a number with no code.
- Home screen with favorites as tiles and a list of all cards. Search works by name or number, in Latin or Cyrillic letters. Reorder cards by dragging or with up and down buttons.
- Two card views: a compact one, and a **checkout mode** with a black code on white, full screen, with the screen kept awake.
- A colour for every card and an optional cover photo with cropping.
- Backup to a file and restore from it, encrypted if you use encryption.
- Share a card with a link or a QR code. The card travels inside the link, with no server. You can share the app itself the same way.
- An optional PIN: a simple lock with auto-lock, or full encryption of your cards (AES-GCM, with the key kept only in memory).
- Light and dark themes and a short intro for new users.

## Install

Open https://andrii-shpontak.github.io/pick-cards/ in your phone's browser.

**Android (Chrome):** menu ⋮ → "Add to Home screen" or "Install app". The icon appears with your other apps.

**iPhone / iPad (Safari):** Share button → "Add to Home Screen". This matters on iOS: Safari may delete a website's data if you don't open it for a while, but it doesn't do that to an app added to the Home Screen. Use Safari for this on iOS.

After the first visit the app works offline. Still, make a backup in Settings now and then: if the browser data is cleared, the cards are gone.

## Run locally

You need Node.js 22 or newer.

```bash
npm ci
npm run dev        # development server
npm test           # tests
npm run build      # production build into dist/
npm run preview    # serve the build at http://localhost:4173/pick-cards/
```

Also useful: `npm run lint`, `npm run check:licenses`, and `npm run licenses:generate` to regenerate `THIRD_PARTY_LICENSES.txt` after changing dependencies.

## Privacy

- All data stays on the device, in the browser's IndexedDB. There is no server.
- The app makes no network requests except loading itself from GitHub Pages. There are no CDNs, web fonts or analytics, and the Content Security Policy blocks anything else.
- No personal data is collected or sent anywhere.
- Clearing the browser data or switching phones removes the cards. That is what the backup file is for.

## Stack

Vite · React · TypeScript (strict) · vite-plugin-pwa (Workbox) · IndexedDB (`idb`) · `bwip-js` for barcodes · `BarcodeDetector`, or a zxing-wasm polyfill, for scanning · `@dnd-kit` for dragging · Web Crypto API. Hosted on GitHub Pages.

Third-party licenses are listed in [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt).

## Disclaimer

Pik is a personal, non-commercial project. It is not affiliated with any store or retail chain; store names are used only to label your cards. The app is provided "as is", without any warranty.

## License

[MIT](LICENSE)
