const TL = globalThis.OCRSNIP_TL; // langs.js
const DEFAULTS = { langs: ['eng', 'tur'], autoCopy: true, keepLines: true, translate: false, target: TL.defaultTarget() };
const M = (k, s) => chrome.i18n.getMessage(k, s) || k;
for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = M(el.dataset.i18n);
document.documentElement.lang = M('uiLocale');
document.title = M('optTitle');
// Project page in the page's display language (ribanier.com/tr or /en)
document.getElementById('site').href = `https://ribanier.com/${M('uiLocale') === 'tr' ? 'tr' : 'en'}/projects/ocr-snip`;

const langBoxes = [...document.querySelectorAll('input[name=lang]')];
const target = document.getElementById('target');
for (const [c, n] of TL.options(M('uiLocale'))) target.append(new Option(n, c));
let timer = 0;
const saved = () => {
  const el = document.getElementById('saved');
  el.textContent = '✓ ' + M('optSaved');
  clearTimeout(timer);
  timer = setTimeout(() => { el.textContent = ''; }, 1500);
};

chrome.storage.sync.get(DEFAULTS, (s) => {
  for (const b of langBoxes) b.checked = s.langs.includes(b.value);
  document.getElementById('autoCopy').checked = s.autoCopy;
  document.getElementById('keepLines').checked = s.keepLines;
  document.getElementById('translate').checked = s.translate;
  target.value = TL.valid(s.target);
});
// The target language can also be changed from the result panel
chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'sync' && ch.target) target.value = TL.valid(ch.target.newValue);
});

for (const b of langBoxes) {
  b.onchange = () => {
    let langs = langBoxes.filter((x) => x.checked).map((x) => x.value);
    if (!langs.length) { b.checked = true; langs = [b.value]; } // at least one language
    chrome.storage.sync.set({ langs }, saved);
  };
}
for (const id of ['autoCopy', 'keepLines', 'translate']) {
  document.getElementById(id).onchange = (e) => chrome.storage.sync.set({ [id]: e.target.checked }, saved);
}
target.onchange = () => chrome.storage.sync.set({ target: target.value }, saved);

chrome.commands.getAll((cmds) => {
  const c = cmds.find((x) => x.name === 'start-selection');
  document.getElementById('shortcut').textContent = (c && c.shortcut) || M('optShortcutNone');
});
document.getElementById('changeShortcut').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
