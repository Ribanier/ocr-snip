const DEFAULTS = { langs: ['eng', 'tur'], autoCopy: true, keepLines: true };
const M = (k, s) => chrome.i18n.getMessage(k, s) || k;
for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = M(el.dataset.i18n);
document.documentElement.lang = M('uiLocale');
document.title = M('optTitle');
// Proje sayfası, sayfanın gösterildiği dile göre (ribanier.com/tr veya /en)
document.getElementById('site').href = `https://ribanier.com/${M('uiLocale') === 'tr' ? 'tr' : 'en'}/projects/ocr-snip`;

const langBoxes = [...document.querySelectorAll('input[name=lang]')];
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
});

for (const b of langBoxes) {
  b.onchange = () => {
    let langs = langBoxes.filter((x) => x.checked).map((x) => x.value);
    if (!langs.length) { b.checked = true; langs = [b.value]; } // en az bir dil
    chrome.storage.sync.set({ langs }, saved);
  };
}
for (const id of ['autoCopy', 'keepLines']) {
  document.getElementById(id).onchange = (e) => chrome.storage.sync.set({ [id]: e.target.checked }, saved);
}

chrome.commands.getAll((cmds) => {
  const c = cmds.find((x) => x.name === 'start-selection');
  document.getElementById('shortcut').textContent = (c && c.shortcut) || M('optShortcutNone');
});
document.getElementById('changeShortcut').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
