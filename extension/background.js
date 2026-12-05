// OCR Snip — service worker.
// Selection: snip.js is injected into the page (activeTab). On pages where injection is not allowed
// (e.g. Chrome's PDF viewer) the screenshot opens in a capture.html tab instead.
// OCR runs in a Tesseract worker inside offscreen.html; the screenshot never leaves the browser.
// Translation is optional: the recognized text is sent to Google Translate only when the user turns it on.

importScripts('langs.js');
const TL = self.OCRSNIP_TL;
const DEFAULTS = { langs: ['eng', 'tur'], autoCopy: true, keepLines: true, translate: false, target: TL.defaultTarget() };
const shots = new Map(); // id -> { dataUrl, time } (screenshot / pending job)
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
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['langs.js', 'snip.js'] });
  } catch (e) {
    await openCapturePage(tab);
  }
}

async function openCapturePage(tab) {
  let dataUrl;
  try {
    dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  } catch (e) {
    // chrome:// pages, the Web Store etc. — Chrome does not allow capturing them either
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
  settings.uiLang = M('uiLocale'); // chrome.i18n is not available in the offscreen document; used for language order
  const res = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'ocr', job, settings });
  if (!res) return { ok: false, error: 'no response' };
  if (res.ok) { // the panel requests the translation itself (text shows at once, translation follows)
    res.tl = TL.valid(settings.target);
    res.autoTranslate = !!settings.translate;
  }
  return res;
}

// ---------------- translation (Google Translate) ----------------
// Both endpoints allow CORS (Access-Control-Allow-Origin: *), so no host permission is needed.
// If one refuses (it may return 429 "Sorry…" after many requests) the other is tried; the one that works moves first.
class RateLimited extends Error {}
const ENDPOINTS = [
  { // client of Chrome's dictionary extension: [[translation, sourceLang]]
    url: 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=',
    parse: (d) => {
      const x = Array.isArray(d) ? d[0] : null;
      return Array.isArray(x) ? { text: String(x[0] || ''), src: x[1] || '' } : { text: String(x || ''), src: '' };
    },
  },
  { // translate.googleapis.com (gtx): [[[chunk, source], …], null, sourceLang]
    url: 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=',
    parse: (d) => ({ text: (d[0] || []).map((s) => (s && s[0]) || '').join(''), src: d[2] || '' }),
  },
];
let preferred = 0;

async function translateChunk(text, tl) {
  let rate = false, last = null;
  for (const i of [preferred, 1 - preferred]) {
    try {
      const res = await fetch(ENDPOINTS[i].url + encodeURIComponent(tl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'q=' + encodeURIComponent(text),
        credentials: 'omit',
      });
      if (res.status === 429) { rate = true; throw new Error('HTTP 429'); }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const out = ENDPOINTS[i].parse(await res.json());
      if (!out.text) throw new Error('empty response');
      preferred = i;
      return out;
    } catch (e) {
      last = e;
    }
  }
  throw rate ? new RateLimited('HTTP 429') : last;
}

// Translates long text in order, split at line breaks into chunks of ~4000 characters
async function translateText(text, tl) {
  const parts = [];
  let cur = '';
  for (const line of text.split('\n')) {
    if (cur && cur.length + line.length + 1 > 4000) { parts.push(cur); cur = line; }
    else cur = cur ? cur + '\n' + line : line;
  }
  if (cur) parts.push(cur);
  const out = [];
  let src = '';
  for (const p of parts) {
    if (!p.trim()) { out.push(p); continue; }
    const r = await translateChunk(p, tl);
    out.push(r.text.replace(/\s+$/, ''));
    src = src || r.src;
  }
  return { text: out.join('\n').trim(), src };
}

// ---------------- messages ----------------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target === 'offscreen') return false;

  // 1) Content script: selection finished, take the screenshot (the panel is not shown yet)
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

  // 2) Content script: read the captured region
  if (msg.type === 'ocr-job') {
    const s = shots.get(msg.jobId);
    if (!s) { sendResponse({ ok: false, error: 'expired' }); return false; }
    shots.delete(msg.jobId);
    runOcr({ id: msg.jobId, tabId: s.tabId, dataUrl: s.dataUrl, rect: s.rect, vw: s.vw, vh: s.vh })
      .then(sendResponse)
      .catch((e) => sendResponse({ ok: false, error: String(e.message || e) }));
    return true;
  }

  // Panel: translate the recognized text
  if (msg.type === 'translate') {
    const text = String(msg.text || '').trim();
    if (!text) { sendResponse({ ok: true, text: '', src: '' }); return false; }
    translateText(text, TL.valid(msg.tl))
      .then((r) => sendResponse({ ok: true, ...r }))
      .catch((e) => sendResponse({ ok: false, rate: e instanceof RateLimited, error: String((e && e.message) || e) }));
    return true;
  }

  // Fallback page (capture.html): return the screenshot / read a region of it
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

  // Forward progress updates from the offscreen document to the tab's content script
  if (msg.type === 'ocr-progress' && msg.tabId != null) {
    chrome.tabs.sendMessage(msg.tabId, msg).catch(() => {});
    return false;
  }
  return false;
});
