// OCR Snip — offscreen belge: görüntüyü hazırlar, Tesseract ile okur, panoya kopyalar.
/* global Tesseract */

const VENDOR = chrome.runtime.getURL('vendor/tesseract/');
// Dil sırasına göre worker'lar ("eng+tur", "tur+eng"); en fazla iki tane tutulur.
const workers = new Map();
let currentJob = null;
let progressKey = ''; // ilerleme bilgisini yalnızca bu worker bildirir

function getWorker(langs) {
  const key = langs.join('+');
  if (!workers.has(key)) {
    for (const [k, w] of workers) { // ayarlarda diller değiştiyse eskileri kapat
      const same = k.split('+').sort().join('+') === [...langs].sort().join('+');
      if (!same) { workers.delete(k); w.then((x) => x.terminate()).catch(() => {}); }
    }
    const p = Tesseract.createWorker(langs, 1 /* OEM.LSTM_ONLY */, {
      workerPath: VENDOR + 'worker.min.js',
      corePath: VENDOR + 'core',
      langPath: VENDOR + 'lang',
      gzip: true,
      workerBlobURL: false, // eklenti CSP'si blob: worker'a izin vermez
      cacheMethod: 'none', // dil dosyaları zaten paketin içinde
      logger: (m) => { if (key === progressKey) progress(m); },
    });
    p.catch(() => workers.delete(key));
    workers.set(key, p);
  }
  return workers.get(key);
}

// Birden çok dil seçiliyse her dil önce olacak şekilde okur, güveni en yüksek sonucu seçer.
// Tesseract ilk dilin sözlüğüne daha çok güvenir: Türkçe önce "q"yu "g" okuyabiliyor,
// İngilizce önce kalın yazıda "ı"yı "i" okuyabiliyor. Paralel çalıştığı için ek süre küçük.
async function recognizeBest(langs, primary, canvas) {
  const orders = langs.length > 1
    ? [...new Set([primary, ...langs])].filter((l) => langs.includes(l)).map((first) => [first, ...langs.filter((l) => l !== first)])
    : [langs];
  progressKey = orders[0].join('+');
  const results = await Promise.all(orders.map(async (o) => (await (await getWorker(o)).recognize(canvas)).data));
  return results.reduce((best, d) => (d.confidence > best.confidence ? d : best)); // eşitlikte ilk (arayüz dili önce)
}

function progress(m) {
  if (!currentJob) return;
  chrome.runtime.sendMessage({
    type: 'ocr-progress',
    jobId: currentJob.id,
    tabId: currentJob.tabId,
    status: m.status,
    p: typeof m.progress === 'number' ? m.progress : null,
  }).catch(() => {});
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = src;
  });
}

// Seçilen bölgeyi kırp, gerekirse büyüt, gri tonlamaya çevir, koyu zeminse ters çevir.
async function prepare(job) {
  const img = await loadImage(job.dataUrl);
  // Ölçek yalnızca genişlikten: yakalanan görüntünün yüksekliği sayfanın bildirdiği
  // görünüm yüksekliğinden farklı olabiliyor (cihaz emülasyonu vb.); pikseller karedir.
  const sx = img.naturalWidth / job.vw;
  const sy = sx;
  const x = Math.max(0, Math.round(job.rect.x * sx));
  const y = Math.max(0, Math.round(job.rect.y * sy));
  const w = Math.min(img.naturalWidth - x, Math.round(job.rect.w * sx));
  const h = Math.min(img.naturalHeight - y, Math.round(job.rect.h * sy));
  if (w < 4 || h < 4) throw new Error('area too small');

  // Küçük seçimleri büyüt: Tesseract ~30px+ yükseklikteki harflerde en iyi sonucu verir
  // (Türkçe ı/i gibi ince farklar düşük çözünürlükte kayboluyor)
  const scale = Math.min(3, Math.max(1, 1500 / w, 120 / h));
  const cw = Math.round(w * scale), ch = Math.round(h * scale);
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, x, y, w, h, 0, 0, cw, ch);

  const data = g.getImageData(0, 0, cw, ch);
  const px = data.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) {
    const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    px[i] = px[i + 1] = px[i + 2] = l;
    sum += l;
  }
  if (sum / (px.length / 4) < 120) {
    for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = 255 - px[i];
  }
  g.putImageData(data, 0, 0);

  // Kenarlara beyaz boşluk: harfler kenara yapışıksa tanıma zayıflar
  const pad = 16;
  const out = document.createElement('canvas');
  out.width = cw + pad * 2; out.height = ch + pad * 2;
  const og = out.getContext('2d');
  og.fillStyle = '#fff';
  og.fillRect(0, 0, out.width, out.height);
  og.drawImage(c, pad, pad);
  return out;
}

// Madde işaretleri OCR'da çoğunlukla "e", "*", "°" gibi okunur
const BULLET = /^(?:[•·●○◦▪■□►▶‣⁃*°©®¢@]|[eo«»]) +(?=[\p{Lu}\p{N}])/gmu;

function tidy(text, keepLines) {
  let t = String(text || '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(BULLET, '• ')
    .trim();
  // Liste gibi: her paragraf tek satırsa aradaki boş satırları kaldır
  const paras = t.split(/\n\s*\n/);
  if (paras.length > 1 && paras.every((p) => !p.includes('\n'))) t = paras.join('\n');
  if (!keepLines) {
    t = t.split(/\n\s*\n/)
      .map((p) => p.replace(/-\n(?=\p{Ll})/gu, '').replace(/\s*\n\s*/g, ' '))
      .join('\n\n');
  }
  return t;
}

function copy(text) {
  const ta = document.getElementById('clip');
  ta.value = text;
  ta.select();
  return document.execCommand('copy');
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen' || msg.type !== 'ocr') return false;
  (async () => {
    const { job, settings } = msg;
    currentJob = job;
    try {
      const langs = (settings.langs && settings.langs.length ? settings.langs : ['eng']).filter((l) => /^[a-z_]+$/.test(l));
      const primary = settings.uiLang === 'tr' ? 'tur' : 'eng';
      const canvas = await prepare(job);
      const data = await recognizeBest(langs, primary, canvas);
      const text = tidy(data.text, settings.keepLines !== false);
      const copied = !!text && settings.autoCopy !== false && copy(text);
      sendResponse({ ok: true, text, copied, confidence: Math.round(data.confidence || 0) });
    } catch (e) {
      sendResponse({ ok: false, error: String((e && e.message) || e) });
    } finally {
      currentJob = null;
    }
  })();
  return true;
});
