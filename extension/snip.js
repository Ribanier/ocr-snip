// OCR Snip — alan seçimi ve sonuç paneli.
// Sayfalara chrome.scripting ile enjekte edilir; capture.html de aynı arayüzü kullanır
// (orada window.__OCRSNIP_PAGE__ = true olur ve seçim capture.js tarafından başlatılır).
(() => {
  const api = window.__ocrSnip || (window.__ocrSnip = create());
  if (!window.__OCRSNIP_PAGE__) api.start();

  function create() {
    const M = (k, s) => { try { return chrome.i18n.getMessage(k, s) || k; } catch (e) { return k; } };

    const CSS = `
      :host { all: initial; }
      * { box-sizing: border-box; }
      .overlay { position: fixed; inset: 0; cursor: crosshair; pointer-events: auto;
        background: rgba(10, 12, 20, .28); touch-action: none; }
      .overlay.dragging { background: transparent; }
      .box { position: fixed; border: 2px solid #ffd640; border-radius: 2px; display: none;
        box-shadow: 0 0 0 200vmax rgba(10, 12, 20, .38); }
      .hint { position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
        background: #1e222e; color: #f1f2f6; font: 600 13px/1.3 system-ui, sans-serif;
        padding: 8px 14px; border-radius: 20px; box-shadow: 0 4px 16px rgba(0,0,0,.35);
        pointer-events: none; white-space: nowrap; max-width: calc(100vw - 32px);
        overflow: hidden; text-overflow: ellipsis; }
      .panel { position: fixed; right: 16px; bottom: 16px; width: min(440px, calc(100vw - 32px));
        background: #1e222e; color: #e8e8ee; border-radius: 12px; pointer-events: auto;
        box-shadow: 0 12px 40px rgba(0,0,0,.45); font: 13px/1.4 system-ui, sans-serif; overflow: hidden; }
      .head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #2f3546; }
      .head b { font-size: 13px; color: #fff; }
      .status { flex: 1; color: #aab0c2; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .status.ok { color: #7bd88f; }
      .status.err { color: #ff8a80; white-space: normal; }
      .x { background: none; border: 0; color: #aab0c2; font-size: 18px; line-height: 1; cursor: pointer; padding: 2px 6px; border-radius: 6px; }
      .x:hover { background: #2f3546; color: #fff; }
      .body { padding: 10px 12px 12px; }
      textarea { width: 100%; min-height: 110px; max-height: 50vh; resize: vertical; display: block;
        background: #2a2f3e; color: #fff; border: 1px solid #3c4255; border-radius: 8px;
        padding: 8px 10px; font: 14px/1.45 system-ui, sans-serif; outline: none; }
      textarea:focus { border-color: #e0b84a; }
      .row { display: flex; gap: 8px; margin-top: 10px; }
      .btn { flex: 1; background: #3a4156; color: #fff; border: 0; border-radius: 8px; padding: 8px 10px;
        font: 600 13px system-ui, sans-serif; cursor: pointer; }
      .btn:hover { background: #4a5270; }
      .btn.primary { background: #e0b84a; color: #1e222e; }
      .btn.primary:hover { background: #f0c95a; }
      .spin { width: 14px; height: 14px; border: 2px solid #4a5270; border-top-color: #e0b84a; border-radius: 50%;
        animation: s .8s linear infinite; flex: none; }
      @keyframes s { to { transform: rotate(360deg); } }
      .timer { height: 2px; background: #e0b84a; transform-origin: left; transform: scaleX(0); }
      .timer.run { animation: shrink var(--hide-ms) linear forwards; }
      @keyframes shrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }
      .hidden { display: none !important; }
    `;
    const HIDE_MS = 3000; // sonuç paneli, üzerine gelinmezse bu süre sonunda kapanır

    let host = null, root = null, overlay = null, panel = null, handler = null, jobId = null;
    let hideTimer = 0, hovering = false, loading = false, onClose = null;

    function ensureHost() {
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      // Tam ekrandaki öğenin (video oynatıcı) içine eklenmezse görünmez
      const parent = fs && fs.tagName !== 'VIDEO' ? fs : document.documentElement;
      if (!host) {
        host = document.createElement('ocr-snip-root');
        host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
        root = host.attachShadow({ mode: 'closed' });
        const st = document.createElement('style');
        st.textContent = CSS;
        root.appendChild(st);
      }
      if (host.parentNode !== parent) parent.appendChild(host);
    }

    // ---------------- seçim ----------------
    function start(onRegion) {
      handler = onRegion || defaultHandler;
      closePanel(true); // sessizce: yeni seçim zaten başlıyor
      cancelSelection();
      ensureHost();
      overlay = document.createElement('div');
      overlay.className = 'overlay';
      const box = document.createElement('div');
      box.className = 'box';
      const hint = document.createElement('div');
      hint.className = 'hint';
      hint.textContent = M('hintSelect');
      overlay.append(box, hint);
      root.appendChild(overlay);

      let x0 = 0, y0 = 0, rect = null, down = false;
      overlay.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        down = true;
        x0 = e.clientX; y0 = e.clientY;
        overlay.setPointerCapture(e.pointerId);
        overlay.classList.add('dragging');
        hint.classList.add('hidden');
      });
      overlay.addEventListener('pointermove', (e) => {
        if (!down) return;
        const x = Math.min(x0, e.clientX), y = Math.min(y0, e.clientY);
        rect = { x, y, w: Math.abs(e.clientX - x0), h: Math.abs(e.clientY - y0) };
        Object.assign(box.style, { display: 'block', left: x + 'px', top: y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
      });
      overlay.addEventListener('pointerup', async () => {
        if (!down) return;
        down = false;
        cancelSelection();
        if (!rect || rect.w < 6 || rect.h < 6) return;
        // Seçim katmanı ekran görüntüsüne girmesin: kaldırıldıktan sonra iki kare bekle
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        handler(rect);
      });
      overlay.addEventListener('contextmenu', (e) => { e.preventDefault(); cancelSelection(); });
      window.addEventListener('keydown', onKey, true);
    }

    function onKey(e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (overlay) cancelSelection(); else closePanel();
    }

    function cancelSelection() {
      if (overlay) { overlay.remove(); overlay = null; }
      if (!panel) window.removeEventListener('keydown', onKey, true);
    }

    async function defaultHandler(rect) {
      let cap;
      try {
        cap = await chrome.runtime.sendMessage({ type: 'capture-region', rect, vw: innerWidth, vh: innerHeight });
      } catch (e) {
        cap = { ok: false, error: String(e.message || e) };
      }
      if (!cap || !cap.ok) { showPanel({ ok: false, error: (cap && cap.error) || 'capture failed' }); return; }
      jobId = cap.jobId;
      showPanel({ loading: true });
      let res;
      try {
        res = await chrome.runtime.sendMessage({ type: 'ocr-job', jobId: cap.jobId });
      } catch (e) {
        res = { ok: false, error: String(e.message || e) };
      }
      if (jobId === cap.jobId) showPanel(res);
    }

    // ---------------- panel ----------------
    function buildPanel() {
      ensureHost();
      panel = document.createElement('div');
      panel.className = 'panel';
      panel.innerHTML = `
        <div class="head"><b></b><span class="spin"></span><span class="status"></span><button class="x" type="button">×</button></div>
        <div class="body"><textarea spellcheck="false"></textarea>
          <div class="row"><button class="btn primary copy" type="button"></button><button class="btn again" type="button"></button></div>
        </div><div class="timer"></div>`;
      panel.style.setProperty('--hide-ms', HIDE_MS + 'ms');
      panel.querySelector('b').textContent = M('panelTitle');
      panel.querySelector('.x').title = M('btnClose');
      panel.querySelector('.copy').textContent = M('btnCopy');
      panel.querySelector('.again').textContent = M('btnNew');
      panel.querySelector('.x').onclick = () => closePanel();
      panel.querySelector('.again').onclick = () => start(handler);
      panel.querySelector('.copy').onclick = () => copyFromPanel();
      // Sayfanın klavye kısayolları panelde yazarken tetiklenmesin
      panel.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
      // Üzerine gelinirse veya içine tıklanırsa açık kal; ayrılınca yeniden say
      panel.addEventListener('pointerenter', () => { hovering = true; stopHide(); });
      panel.addEventListener('pointerleave', () => { hovering = false; armHide(); });
      panel.addEventListener('focusin', stopHide);
      panel.addEventListener('focusout', () => setTimeout(armHide, 0));
      root.appendChild(panel);
      window.addEventListener('keydown', onKey, true);
    }

    function stopHide() {
      clearTimeout(hideTimer);
      if (panel) panel.querySelector('.timer').classList.remove('run');
    }

    function armHide() {
      stopHide();
      if (!panel || loading || hovering || panel.matches(':focus-within')) return;
      const bar = panel.querySelector('.timer');
      void bar.offsetWidth; // animasyonu baştan başlat
      bar.classList.add('run');
      hideTimer = setTimeout(() => {
        if (panel && !hovering && !panel.matches(':focus-within')) closePanel();
      }, HIDE_MS);
    }

    function setStatus(text, cls, spinning) {
      if (!panel) return;
      const s = panel.querySelector('.status');
      s.textContent = text;
      s.className = 'status' + (cls ? ' ' + cls : '');
      panel.querySelector('.spin').classList.toggle('hidden', !spinning);
    }

    function showPanel(state) {
      if (!panel) buildPanel();
      const ta = panel.querySelector('textarea');
      const body = panel.querySelector('.body');
      loading = !!state.loading;
      if (state.loading) {
        stopHide();
        body.classList.add('hidden');
        setStatus(M('reading'), '', true);
        return;
      }
      armHide();
      if (!state.ok) {
        body.classList.add('hidden');
        setStatus(M('error', state.error || ''), 'err', false);
        return;
      }
      if (!state.text) {
        body.classList.add('hidden');
        setStatus(M('noText'), 'err', false);
        return;
      }
      body.classList.remove('hidden');
      ta.value = state.text;
      setStatus(state.copied ? '✓ ' + M('copied') : '', state.copied ? 'ok' : '', false);
      ta.scrollTop = 0;
    }

    async function copyFromPanel() {
      const ta = panel.querySelector('textarea');
      let ok = false;
      try { await navigator.clipboard.writeText(ta.value); ok = true; } catch (e) {
        ta.focus(); ta.select();
        try { ok = document.execCommand('copy'); } catch (e2) {}
      }
      if (ok) setStatus('✓ ' + M('copied'), 'ok', false);
    }

    function closePanel(silent = false) {
      jobId = null;
      clearTimeout(hideTimer);
      hovering = false;
      loading = false;
      const wasOpen = !!panel;
      if (panel) { panel.remove(); panel = null; }
      if (!overlay) window.removeEventListener('keydown', onKey, true);
      if (wasOpen && !silent && onClose) onClose();
    }

    function onProgress(msg) {
      if (!panel || !msg || msg.jobId !== jobId) return;
      if (msg.status === 'recognizing text' && msg.p != null) setStatus(M('readingPct', String(Math.round(msg.p * 100))), '', true);
      else if (/load|initializ/i.test(msg.status || '')) setStatus(M('loadingLang'), '', true);
    }

    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === 'ocr-progress') onProgress(msg);
    });

    return { start, showPanel, setJob: (id) => { jobId = id; }, onProgress, setOnClose: (fn) => { onClose = fn; } };
  }
})();
