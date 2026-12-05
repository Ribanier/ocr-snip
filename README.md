# OCR Snip – Copy Text from Screen

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/cgechmfehnhkholgglaeegbbnjbfnoib)**

Chrome extension (Manifest V3): select any area of a page and copy its text. Works on images, videos, PDFs and pages that block copying.

Text recognition runs **entirely in the browser** with [Tesseract.js](https://github.com/naptha/tesseract.js). Screenshots are never sent anywhere, and recognition works offline.

The recognized text can optionally be translated with Google Translate. This is off by default. Only the recognized text is sent (never the screenshot), and only when you translate.

## Usage
- Click the toolbar icon, press **Alt+Shift+X**, or right-click → *Copy text from an area (OCR)*.
- Drag over the text. Press **Esc** to cancel.
- The text is copied to the clipboard and shown in an editable panel with **Copy** and **New selection** buttons.
- Click **Translate** in the panel to translate the text, or turn on automatic translation in the options. The target language can be changed in the panel. If you correct the text, it is translated again.
- On pages where Chrome does not allow scripts (for example the built-in PDF viewer), a screenshot opens in a new tab and you select there instead.

Settings (right-click the icon → *Options*):
- Text languages: English, Turkish.
- Automatic copy.
- Keep line breaks, or join lines into paragraphs.
- Translation: translate automatically (off by default), and the target language (36 languages; defaults to the browser language).

## How it works
| File | Role |
|---|---|
| `background.js` | Starts the selection, takes the tab screenshot (`captureVisibleTab`), and passes jobs to the offscreen document. Also sends translation requests to Google Translate. |
| `langs.js` | Translation target languages, shared by the background script, the panel and the options page. |
| `snip.js` | Selection overlay and result panel. Injected on demand and drawn inside a closed Shadow DOM. |
| `offscreen.js` | Crops the selection, upscales small selections, converts to grayscale, and inverts light-on-dark text. Then runs Tesseract and copies the result to the clipboard. |
| `capture.html` / `capture.js` | Fallback page for pages where the extension cannot inject its overlay. |
| `vendor/tesseract/` | Tesseract.js 7.0.0, the relaxed-SIMD and SIMD LSTM cores, and the `eng` and `tur` `best_int` traineddata files. |

Permissions are limited to `activeTab`, `scripting`, `storage`, `offscreen`, `contextMenus` and `clipboardWrite`. There are no host permissions. The extension can access a tab only after you invoke it there.

Translation uses Google's public endpoints: `clients5.google.com/translate_a/t` first, with `translate.googleapis.com/translate_a/single` (`gtx`) as a fallback. Both allow cross-origin requests, so no host permission is needed. If one endpoint fails or returns 429, the other is tried, and the one that worked is used first next time.

## Install from source
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.

Requires Chrome 116 or later.

## Packaging for the Chrome Web Store

```sh
cd extension && zip -qrX ../ocr-snip-$(python3 -c "import json;print(json.load(open('manifest.json'))['version'])").zip \
  manifest.json background.js langs.js snip.js offscreen.html offscreen.js capture.html capture.js options.html options.js icons _locales vendor
```

Screenshots and the promo tile are in [`store-assets/`](store-assets/).

- Project page: https://ribanier.com/en/projects/ocr-snip
- Privacy policy: https://ribanier.com/en/projects/ocr-snip/privacy

## Contributing

Issues and pull requests are welcome.

- Load the `extension/` folder unpacked (see *Install from source*) and test your change on a regular page, an image, a video and a PDF before opening a pull request.
- There is no build step: the files in `extension/` are what ships. Files in `extension/vendor/` are third-party and are not edited by hand.
- User-facing text lives in `extension/_locales/`. When you add or change a string, update both `en` and `tr`.

## Licenses
- OCR Snip: [MIT](LICENSE).
- Tesseract.js and tesseract.js-core: Apache-2.0 (see `extension/vendor/tesseract/LICENSE-*`).
- Tesseract traineddata: Apache-2.0.

Made by [ribanier.com](https://ribanier.com)
