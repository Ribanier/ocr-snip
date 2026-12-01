// OCR Snip — çeviri hedef dilleri (Google Çeviri kodları). background.js, snip.js ve options.js ortak kullanır.
// snip.js ile birlikte sayfaya her seçimde yeniden enjekte edildiği için üst düzey const yerine globalThis'e atanır.
globalThis.OCRSNIP_TL = (() => {
  const LANGS = ['en', 'tr', 'de', 'fr', 'es', 'it', 'pt', 'ru', 'ar', 'ja', 'ko', 'zh-CN', 'zh-TW', 'nl', 'pl', 'sv',
    'no', 'da', 'fi', 'el', 'he', 'hi', 'id', 'ms', 'vi', 'th', 'uk', 'fa', 'az', 'ro', 'cs', 'sk', 'hu', 'bg', 'hr', 'sr'];

  // Varsayılan hedef: tarayıcının arayüz dili (listede yoksa İngilizce)
  function defaultTarget() {
    let ui = 'en';
    try { ui = chrome.i18n.getUILanguage() || 'en'; } catch (e) {}
    if (LANGS.includes(ui)) return ui;
    const [base, region = ''] = ui.split(/[-_]/);
    if (base === 'zh') return /^(TW|HK|MO|Hant)$/i.test(region) ? 'zh-TW' : 'zh-CN';
    if (base === 'nb' || base === 'nn') return 'no';
    return LANGS.includes(base) ? base : 'en';
  }

  const valid = (c) => (LANGS.includes(c) ? c : defaultTarget());

  // Dil kodu -> arayüz dilinde ad ("İngilizce", "English")
  function namer(locale) {
    let dn = null;
    try { dn = new Intl.DisplayNames([locale], { type: 'language' }); } catch (e) {}
    return (c) => { try { return (c && dn && dn.of(c)) || c; } catch (e) { return c; } };
  }

  // Seçim kutusu için [kod, ad] listesi, ada göre sıralı
  function options(locale) {
    const name = namer(locale);
    return LANGS.map((c) => [c, name(c)]).sort((a, b) => a[1].localeCompare(b[1], locale));
  }

  // Google bazı dilleri eski kodla bildirir (iw = he)
  const norm = (c) => String(c || '').toLowerCase().replace(/^iw\b/, 'he').replace(/^jw\b/, 'jv');
  const same = (a, b) => !!a && norm(a) === norm(b);

  return { LANGS, defaultTarget, valid, namer, options, same };
})();
