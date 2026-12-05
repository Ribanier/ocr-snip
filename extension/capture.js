// OCR Snip — fallback page: shows a screenshot of a page the extension cannot access
// (e.g. the PDF viewer) and lets the user select on it.
window.__OCRSNIP_PAGE__ = true;
const M = (k, s) => chrome.i18n.getMessage(k, s) || k;
for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = M(el.dataset.i18n);
document.documentElement.lang = M('uiLocale');
document.title = M('captureTitle');

const img = document.getElementById('shot');
let dataUrl = null;

chrome.runtime.sendMessage({ type: 'get-shot', id: location.hash.slice(1) }, (res) => {
  if (!res || !res.ok) { document.getElementById('missing').hidden = false; img.remove(); return; }
  dataUrl = res.dataUrl;
  img.onload = () => {
    img.style.width = img.naturalWidth / devicePixelRatio + 'px'; // show it at the same size as on the page
    window.__ocrSnip.setOnClose(() => window.__ocrSnip.start(onRegion)); // ready for a new selection once the panel closes
    window.__ocrSnip.start(onRegion);
  };
  img.src = dataUrl;
});

async function onRegion(rect) {
  const r = img.getBoundingClientRect();
  const k = img.naturalWidth / r.width;
  const x = Math.max(0, rect.x - r.left), y = Math.max(0, rect.y - r.top);
  const box = {
    x: x * k, y: y * k,
    w: Math.min(rect.x + rect.w, r.right) - Math.max(rect.x, r.left),
    h: Math.min(rect.y + rect.h, r.bottom) - Math.max(rect.y, r.top),
  };
  box.w *= k; box.h *= k;
  const jobId = Date.now().toString(36);
  window.__ocrSnip.setJob(jobId);
  window.__ocrSnip.showPanel({ loading: true });
  if (box.w < 4 || box.h < 4) { window.__ocrSnip.showPanel({ ok: true, text: '' }); return; }
  let res;
  try {
    res = await chrome.runtime.sendMessage({ type: 'ocr-image', jobId, dataUrl, rect: box, vw: img.naturalWidth, vh: img.naturalHeight });
  } catch (e) {
    res = { ok: false, error: String(e.message || e) };
  }
  window.__ocrSnip.showPanel(res);
}
