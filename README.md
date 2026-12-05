# OCR Snip – Copy Text from Screen

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/cgechmfehnhkholgglaeegbbnjbfnoib)** · [Chrome Web Store'dan yükle](https://chromewebstore.google.com/detail/cgechmfehnhkholgglaeegbbnjbfnoib?hl=tr)

[🇹🇷 Türkçe](#türkçe) · [🇬🇧 English](#english)

![OCR Snip reading the text of a slide image and translating it](store-assets/screenshot-translate-en.png)

## English

A Chrome extension: select any area of a page and copy its text. It works on images, videos, PDFs and pages that block copying, and it can translate the text it reads.

Text recognition runs **entirely in the browser** with [Tesseract.js](https://github.com/naptha/tesseract.js). Screenshots are never sent anywhere, and recognition works offline.

### Usage
- Click the toolbar icon, press **Alt+Shift+X**, or right-click → *Copy text from an area (OCR)*.
- Drag over the text. Press **Esc** to cancel.
- The text is copied to the clipboard and shown in an editable panel with **Copy** and **New selection** buttons.
- On pages where Chrome does not allow scripts (for example the built-in PDF viewer), a screenshot opens in a new tab and you select there instead.

### Translation
- Click **Translate** in the panel, or turn on automatic translation in the options.
- The panel shows the detected language. You can change the target language there; 36 languages are available, and the default is the browser language.
- If you correct the recognized text, it is translated again. **Copy translation** copies the translated text.
- Translation uses Google Translate and is off by default. Only the recognized text is sent, never the screenshot, and only when you translate.

### Settings
Right-click the icon → *Options*:
- Text languages: English, Turkish.
- Copy to the clipboard automatically.
- Keep line breaks, or join lines into paragraphs.
- Translate automatically (off by default) and the target language.

### Install from source
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.

Requires Chrome 116 or later.

### Limitations
- Videos protected with DRM (some streaming services) appear black in screenshots and cannot be read.
- Handwriting and very decorative fonts are recognized less accurately.

### Privacy
No tracking, no analytics, no servers. See the [privacy policy](https://ribanier.com/en/projects/ocr-snip/privacy).

---

## Türkçe

![OCR Kırp bir slayt görselindeki metni okuyup Türkçeye çeviriyor](store-assets/screenshot-translate-tr.png)

Sayfanın herhangi bir alanını seçip metnini kopyalamanızı sağlayan bir Chrome eklentisi. Görsellerde, videolarda, PDF'lerde ve kopyalamayı engelleyen sayfalarda çalışır; okuduğu metni çevirebilir de.

Metin tanıma, [Tesseract.js](https://github.com/naptha/tesseract.js) ile **tamamen tarayıcının içinde** yapılır. Ekran görüntüleri hiçbir yere gönderilmez ve metin tanıma internet olmadan da çalışır.

### Kullanım
- Araç çubuğundaki simgeye tıklayın, **Alt+Shift+X**'e basın ya da sağ tıklayıp *Bir alandaki metni kopyala (OCR)* seçin.
- Metnin üzerinde sürükleyin. İptal etmek için **Esc**'e basın.
- Metin panoya kopyalanır ve **Kopyala** ile **Yeni seçim** düğmeleri olan, düzenlenebilir bir pencerede gösterilir.
- Chrome'un betik çalıştırmaya izin vermediği sayfalarda (örneğin yerleşik PDF görüntüleyici) ekran görüntüsü yeni bir sekmede açılır ve seçimi orada yaparsınız.

### Çeviri
- Penceredeki **Çevir** düğmesine tıklayın ya da ayarlardan otomatik çeviriyi açın.
- Pencere metnin algılanan dilini gösterir. Hedef dili oradan değiştirebilirsiniz; 36 dil var, varsayılan dil tarayıcınızın dilidir.
- Tanınan metni düzeltirseniz yeniden çevrilir. **Çeviriyi kopyala** çevrilmiş metni kopyalar.
- Çeviri Google Çeviri ile yapılır ve varsayılan olarak kapalıdır. Ekran görüntüsü değil yalnızca tanınan metin gönderilir, o da yalnızca çeviri yaptığınızda.

### Ayarlar
Simgeye sağ tıklayıp *Seçenekler*'i açın:
- Metin dilleri: İngilizce, Türkçe.
- Otomatik olarak panoya kopyalama.
- Satır sonlarını koruma ya da satırları paragraf olarak birleştirme.
- Otomatik çeviri (varsayılan olarak kapalı) ve hedef dil.

### Kaynaktan kurulum
1. `chrome://extensions` sayfasını açın ve **Geliştirici modu**nu açın.
2. **Paketlenmemiş öğe yükle**'ye tıklayın ve `extension/` klasörünü seçin.

Chrome 116 veya üstü gerekir.

### Sınırlamalar
- DRM ile korunan videolar (bazı dizi/film servisleri) ekran görüntüsünde siyah çıktığı için okunamaz.
- El yazısı ve çok süslü yazı tipleri daha düşük doğrulukla tanınır.

### Gizlilik
Takip yok, analitik yok, sunucu yok. Ayrıntılar: [gizlilik politikası](https://ribanier.com/tr/projects/ocr-snip/privacy).

---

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

## Packaging for the Chrome Web Store

```sh
cd extension && zip -qrX ../ocr-snip-$(python3 -c "import json;print(json.load(open('manifest.json'))['version'])").zip \
  manifest.json background.js langs.js snip.js offscreen.html offscreen.js capture.html capture.js options.html options.js icons _locales vendor
```

Screenshots and the promo tile are in [`store-assets/`](store-assets/).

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
