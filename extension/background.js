// OCR Snip — service worker.
// Seçim: sayfaya snip.js enjekte edilir (activeTab). Enjekte edilemeyen sayfalarda
// (ör. Chrome PDF görüntüleyici) ekran görüntüsü capture.html sekmesinde açılır.
// OCR, offscreen.html içindeki Tesseract worker'ında yapılır; hiçbir veri dışarı gitmez.

const DEFAULTS = { langs: ['eng', 'tur'], autoCopy: true, keepLines: true };
const shots = new Map(); // id -> { dataUrl, time } (ekran görüntüsü / bekleyen iş)
const M = (k, s) => chrome.i18n.getMessage(k, s) || k;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'ocr-snip', title: M('menuSelect'), contexts: ['all'] });
  });
});

chrome.action.onClicked.addListener((tab) => start(tab));
chrome.commands.onCommand.addListener((cmd, tab) => { if (cmd === 'start-selection' && tab) start(tab); });
chrome.contextMenus.onClicked.addListener((info, tab) => { if (info.menuItemId === 'ocr-snip' && tab) start(tab); });

async function start(tab) {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['snip.js'] });
  } catch (e) {
    await openCapturePage(tab);
  }
}

async function openCapturePage(tab) {
  let dataUrl;
  try {
    dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  } catch (e) {
    // chrome:// sayfaları, Web Mağazası vb. — Chrome yakalamaya da izin vermiyor
    chrome.action.setBadgeBackgroundColor({ color: '#c0392b', tabId: tab.id });
    chrome.action.setBadgeText({ text: '×', tabId: tab.id });
    chrome.action.setTitle({ title: M('badgeBlocked'), tabId: tab.id });
    setTimeout(() => {
      chrome.action.setBadgeText({ text: '', tabId: tab.id }).catch(() => {});
      chrome.action.setTitle({ title: M('actionTitle'), tabId: tab.id }).catch(() => {});
    }, 4000);
    return;
  }
  const id = newId();
  shots.set(id, { dataUrl, time: Date.now() });
  await chrome.tabs.create({ url: 'capture.html#' + id, index: tab.index + 1, openerTabId: tab.id });
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function cleanupShots() {
  const now = Date.now();
  for (const [id, s] of shots) if (now - s.time > 10 * 60 * 1000) shots.delete(id);
}

// ---------------- offscreen (Tesseract) ----------------
let creating = null;
async function ensureOffscreen() {
  const ctx = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (ctx.length) return;
  if (!creating) {
    creating = chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['WORKERS', 'CLIPBOARD'],
      justification: 'Runs the Tesseract OCR worker locally and copies the recognized text to the clipboard.',
    }).finally(() => { creating = null; });
  }
  await creating;
}

async function runOcr(job) {
  await ensureOffscreen();
  const settings = await chrome.storage.sync.get(DEFAULTS);
  settings.uiLang = M('uiLocale'); // offscreen belgede chrome.i18n yok; dil sırası için
  const res = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'ocr', job, settings });
  return res || { ok: false, error: 'no response' };
}

// ---------------- mesajlar ----------------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target === 'offscreen') return false;

  // 1) İçerik betiği: seçim bitti, ekran görüntüsünü al (panel henüz görünmüyor)
  if (msg.type === 'capture-region') {
    cleanupShots();
    chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' })
      .then((dataUrl) => {
        const id = newId();
        shots.set(id, { dataUrl, time: Date.now(), rect: msg.rect, vw: msg.vw, vh: msg.vh, tabId: sender.tab.id });
        sendResponse({ ok: true, jobId: id });
      })
      .catch((e) => sendResponse({ ok: false, error: String(e.message || e) }));
    return true;
  }

  // 2) İçerik betiği: yakalanan bölgeyi oku
  if (msg.type === 'ocr-job') {
    const s = shots.get(msg.jobId);
    if (!s) { sendResponse({ ok: false, error: 'expired' }); return false; }
    shots.delete(msg.jobId);
    runOcr({ id: msg.jobId, tabId: s.tabId, dataUrl: s.dataUrl, rect: s.rect, vw: s.vw, vh: s.vh })
      .then(sendResponse)
      .catch((e) => sendResponse({ ok: false, error: String(e.message || e) }));
    return true;
  }

  // Yedek sayfa (capture.html): ekran görüntüsünü ver / görüntüdeki bölgeyi oku
  if (msg.type === 'get-shot') {
    const s = shots.get(msg.id);
    sendResponse(s ? { ok: true, dataUrl: s.dataUrl } : { ok: false });
    return false;
  }
  if (msg.type === 'ocr-image') {
    runOcr({ id: msg.jobId, tabId: null, dataUrl: msg.dataUrl, rect: msg.rect, vw: msg.vw, vh: msg.vh })
      .then(sendResponse)
      .catch((e) => sendResponse({ ok: false, error: String(e.message || e) }));
    return true;
  }

  // Offscreen'den gelen ilerleme bilgisini sekmedeki içerik betiğine ilet
  if (msg.type === 'ocr-progress' && msg.tabId != null) {
    chrome.tabs.sendMessage(msg.tabId, msg).catch(() => {});
    return false;
  }
  return false;
});
