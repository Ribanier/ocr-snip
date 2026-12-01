# Chrome Web Store — form alanları (OCR Snip)

Chrome Web Store geliştirici panelindeki alanlara aynen yapıştırılacak metinler.
Varsayılan dil İngilizce (en). Türkçe (tr) için ayrı bir yerelleştirilmiş kayıt eklenebilir.

---

## Paket
- Yüklenecek dosya: `ocr-snip-<sürüm>.zip` (README'deki komutla oluşturulur).

### 1.1.0 güncellemesinde formda değişen alanlar
İzinler değişmedi, yeni izin gerekçesi yok. Şunları güncelle:
1. **Açıklama** (İngilizce ve Türkçe): aşağıdaki metinleri yeniden yapıştır.
2. **Tek amaç açıklaması**: aşağıdaki yeni metin.
3. **storage gerekçesi**: aşağıdaki yeni metin.
4. **Veri kullanımı**: "Web sitesi içeriği" kutusunu işaretle.
5. **Gizlilik politikası**: ribanier.com'daki sayfa, yüklemeden önce yeni sürümle yayında olmalı.
- Ad ve özet zip'in içindeki `_locales` klasöründen otomatik gelir.

## Mağaza kaydı

**Kategori:** Verimlilik / Araçlar (Productivity → Tools). Listede yoksa "Workflow & Planning".

### Açıklama — İngilizce

```
Select any area of a web page and copy its text, even when the text cannot be selected: images, video frames, PDFs, slides, screenshots and pages that block copying.

PRIVATE BY DESIGN
Text recognition (OCR) runs entirely inside your browser. Screenshots are never uploaded anywhere, and recognition works offline. Translation is optional: only when you translate is the recognized text sent to Google Translate.

HOW IT WORKS
• Click the toolbar icon, press Alt+Shift+X, or right-click → "Copy text from an area (OCR)"
• Drag over the text you need
• The text is copied to your clipboard and shown in a small editable panel

FEATURES
• English and Turkish text recognition
• Optional translation into 36 languages with Google Translate, automatic or with one click
• Works on images, paused videos, PDFs and protected pages
• Reads light text on dark backgrounds (video subtitles, dark mode, slides)
• Cleans up bullet lists automatically
• Option to keep line breaks or join lines into paragraphs
• The panel closes by itself after a few seconds; hover it to keep it open
• No account, no tracking, no ads, no site access until you use it

NOTES
• Videos protected with DRM (for example some streaming services) appear black in screenshots and cannot be read.
• Handwriting and very decorative fonts may be recognized less accurately.

Made by ribanier.com
```

### Açıklama — Türkçe

```
Bir web sayfasının herhangi bir alanını seçip metnini kopyalayın; metin seçilemiyor olsa bile: görseller, video kareleri, PDF'ler, slaytlar, ekran görüntüleri ve kopyalamayı engelleyen sayfalar.

GİZLİLİK ÖNCELİKLİ
Metin tanıma (OCR) tamamen tarayıcınızın içinde çalışır. Ekran görüntüleri hiçbir yere yüklenmez; metin tanıma internet olmadan da çalışır. Çeviri isteğe bağlıdır: tanınan metin yalnızca çeviri yaptığınızda Google Çeviri'ye gönderilir.

NASIL ÇALIŞIR
• Araç çubuğundaki simgeye tıklayın, Alt+Shift+X'e basın veya sağ tıklayıp "Bir alandaki metni kopyala (OCR)" seçin
• İstediğiniz metnin üzerinde sürükleyin
• Metin panoya kopyalanır ve küçük, düzenlenebilir bir pencerede gösterilir

ÖZELLİKLER
• Türkçe ve İngilizce metin tanıma
• Google Çeviri ile 36 dile isteğe bağlı çeviri: otomatik ya da tek tıkla
• Görsellerde, durdurulmuş videolarda, PDF'lerde ve korumalı sayfalarda çalışır
• Koyu zemindeki açık renkli yazıları da okur (video altyazıları, karanlık mod, slaytlar)
• Madde işaretli listeleri otomatik düzenler
• Satır sonlarını koruma veya satırları paragraf olarak birleştirme seçeneği
• Pencere birkaç saniye sonra kendiliğinden kapanır; üzerine gelirseniz açık kalır
• Hesap yok, takip yok, reklam yok; siz kullanana kadar hiçbir siteye erişmez

NOTLAR
• DRM ile korunan videolar (ör. bazı dizi/film servisleri) ekran görüntüsünde siyah çıktığı için okunamaz.
• El yazısı ve çok süslü fontlar daha düşük doğrulukla tanınabilir.

Geliştiren: ribanier.com
```

### Görseller (`store-assets/` klasörü)
| Alan | Dosya |
|---|---|
| Mağaza simgesi (128×128) | `extension/icons/icon128.png` |
| Ekran görüntüleri (1280×800), İngilizce kayıt | `screenshot-1-en.png`, `screenshot-2-en.png`, `screenshot-3-en.png` |
| Ekran görüntüleri (1280×800), Türkçe kayıt | `screenshot-1-tr.png`, `screenshot-2-tr.png`, `screenshot-3-tr.png` |
| Genel ekran görüntüleri | İngilizce kaydınkilerin aynısı |
| Küçük tanıtım bloğu (440×280) | `promo-small-440x280.png` |

### Ek alanlar
- **Resmi URL:** boş (Search Console doğrulaması gerekir).
- **Ana sayfa URL'si:** `https://ribanier.com/en/projects/ocr-snip` (Türkçe kayıtta `/tr/...`)
- **Destek URL'si:** aynı adres.
- **Yetişkinlere yönelik içerik:** Hayır.

---

## Gizlilik

**Tek amaç açıklaması:**
```
Lets the user select an area of the current tab and copies the text in that area using optical character recognition that runs locally in the browser, and optionally translates that text.
```

**İzin gerekçeleri:**

activeTab:
```
Gives temporary access to the current tab only after the user clicks the toolbar icon, presses the keyboard shortcut or chooses the context menu item, so the extension can show the selection overlay and take a screenshot of the visible area.
```

scripting:
```
Injects the selection overlay and the result panel into the current tab when the user starts a selection.
```

storage:
```
Saves the user's preferences: recognition languages, automatic copy, line-break handling, automatic translation and the translation target language.
```

offscreen:
```
Runs the Tesseract OCR engine (WebAssembly, bundled in the package) in a Web Worker inside an offscreen document, and writes the recognized text to the clipboard.
```

contextMenus:
```
Adds a "Copy text from an area (OCR)" item to the right-click menu to start a selection.
```

clipboardWrite:
```
Copies the recognized text to the clipboard so the user can paste it immediately.
```

**Ana makine izni:** yok (bu alan görünmeyebilir). Çeviri uç noktaları (`clients5.google.com`, `translate.googleapis.com`) CORS'a açık olduğu için host izni gerekmiyor.

**Uzak kod kullanıyor musunuz?** → **Hayır.** Tesseract.js, WebAssembly çekirdekleri ve dil dosyaları paketin içinde. Hiçbir kod veya veri indirilmiyor.

**Veri kullanımı:** yalnızca **"Web sitesi içeriği"** (Website content) kutusunu işaretle. Kullanıcı çeviri yaptığında (otomatik çeviri açıkken veya paneldeki Çevir düğmesine basınca) tanınan metin Google Çeviri'ye gönderiliyor. Ekran görüntüsü yalnızca bellekte işleniyor ve cihazdan çıkmıyor. Başka hiçbir veri toplanmıyor.

**Beyanlar:** üçünü de işaretle.

**Gizlilik politikası URL'si:** `https://ribanier.com/en/projects/ocr-snip/privacy`

## Dağıtım
- Görünürlük: Herkese açık
- Fiyat: Ücretsiz
- Bölgeler: Tüm bölgeler
