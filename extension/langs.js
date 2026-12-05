// OCR Snip — translation target languages (Google Translate codes). Shared by background.js, snip.js and options.js.
// It is injected again with snip.js on every selection, so it is assigned to globalThis instead of a top-level const.
globalThis.OCRSNIP_TL = (() => {
  const LANGS = ['en', 'tr', 'de', 'fr', 'es', 'it', 'pt', 'ru', 'ar', 'ja', 'ko', 'zh-CN', 'zh-TW', 'nl', 'pl', 'sv',
    'no', 'da', 'fi', 'el', 'he', 'hi', 'id', 'ms', 'vi', 'th', 'uk', 'fa', 'az', 'ro', 'cs', 'sk', 'hu', 'bg', 'hr', 'sr'];

  // Default target: the browser's UI language (English if it is not in the list)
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

  // Language code -> name in the UI language ("İngilizce", "English")
  function namer(locale) {
    let dn = null;
    try { dn = new Intl.DisplayNames([locale], { type: 'language' }); } catch (e) {}
    return (c) => { try { return (c && dn && dn.of(c)) || c; } catch (e) { return c; } };
  }

  // [code, name] list for the select box, sorted by name
  function options(locale) {
    const name = namer(locale);
    return LANGS.map((c) => [c, name(c)]).sort((a, b) => a[1].localeCompare(b[1], locale));
  }

  // Google reports some languages with old codes (iw = he)
  const norm = (c) => String(c || '').toLowerCase().replace(/^iw\b/, 'he').replace(/^jw\b/, 'jv');
  const same = (a, b) => !!a && norm(a) === norm(b);

  return { LANGS, defaultTarget, valid, namer, options, same };
})();
