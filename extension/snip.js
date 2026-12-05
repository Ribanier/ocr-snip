// OCR Snip — area selection and result panel.
// Injected into pages with chrome.scripting; capture.html uses the same UI
// (there window.__OCRSNIP_PAGE__ = true and capture.js starts the selection).
(() => {
  const api = window.__ocrSnip || (window.__ocrSnip = create());
  if (!window.__OCRSNIP_PAGE__) api.start();

  function create() {
    const M = (k, s) => { try { return chrome.i18n.getMessage(k, s) || k; } catch (e) { return k; } };
    const TLX = globalThis.OCRSNIP_TL; // langs.js
    const langName = TLX.namer(M('uiLocale'));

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
      .tr { margin-top: 10px; }
      .trhead { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; min-height: 24px; }
      .trhead .lbl { color: #aab0c2; font-size: 12px; font-weight: 600; }
      select { background: #2a2f3e; color: #fff; border: 1px solid #3c4255; border-radius: 6px; padding: 2px 4px;
        font: 12px system-ui, sans-serif; outline: none; max-width: 150px; cursor: pointer; }
      select:focus { border-color: #e0b84a; }
      .trstatus { flex: 1; min-width: 0; color: #8b90a3; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .trstatus.err { color: #ff8a80; white-space: normal; }
      .panel.has-tr textarea { min-height: 80px; max-height: 32vh; }
      textarea.out { background: #262b38; }
      .btn { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .btn:disabled { opacity: .5; cursor: default; }
      .btn:disabled:hover { background: #3a4156; }
      .timer { height: 2px; background: #e0b84a; transform-origin: left; transform: scaleX(0); }
      .timer.run { animation: shrink var(--hide-ms) linear forwards; }
      @keyframes shrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }
      .hidden { display: none !important; }
    `;
    const HIDE_MS = 3000; // the result panel closes after this time unless hovered
    const HIDE_TR_MS = 8000; // longer when a translation is shown, to allow reading

    let host = null, root = null, overlay = null, panel = null, handler = null, jobId = null;
    let hideTimer = 0, hovering = false, loading = false, onClose = null, hideMs = HIDE_MS;
    // Translation: tl target language, trOn section open, trBusy request in flight, trSeq tells stale responses apart
    let tl = null, trOn = false, trBusy = false, trFailed = false, trSeq = 0, trDebounce = 0;

    function ensureHost() {
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      // Not visible unless added inside the fullscreen element (video player)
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

    // ---------------- selection ----------------
    function start(onRegion) {
      handler = onRegion || defaultHandler;
      closePanel(true); // quietly: a new selection is starting anyway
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
        // Keep the selection overlay out of the screenshot: wait two frames after removing it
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
        <div class="body"><textarea class="src" spellcheck="false"></textarea>
          <div class="tr hidden"><div class="trhead"><span class="lbl"></span><select></select><span class="spin hidden"></span><span class="trstatus"></span></div>
            <textarea class="out hidden" spellcheck="false"></textarea></div>
          <div class="row"><button class="btn primary copy" type="button"></button><button class="btn trbtn" type="button"></button><button class="btn again" type="button"></button></div>
        </div><div class="timer"></div>`;
      panel.querySelector('b').textContent = M('panelTitle');
      panel.querySelector('.x').title = M('btnClose');
      panel.querySelector('.copy').textContent = M('btnCopy');
      panel.querySelector('.again').textContent = M('btnNew');
      panel.querySelector('.trhead .lbl').textContent = M('trTitle');
      const sel = panel.querySelector('select');
      sel.title = M('optTarget');
      for (const [c, n] of TLX.options(M('uiLocale'))) sel.append(new Option(n, c));
      sel.onchange = () => {
        tl = sel.value;
        try { chrome.storage.sync.set({ target: tl }).catch(() => {}); } catch (e) {}
        translateNow();
      };
      panel.querySelector('.x').onclick = () => closePanel();
      panel.querySelector('.again').onclick = () => start(handler);
      panel.querySelector('.copy').onclick = () => copyFromPanel('.src');
      panel.querySelector('.trbtn').onclick = () => {
        if (!trOn) showTranslation(true);
        else if (trFailed) translateNow(); // retry
        else copyFromPanel('.out');
      };
      // Re-translate when the text is corrected
      panel.querySelector('.src').addEventListener('input', () => {
        if (!trOn) return;
        clearTimeout(trDebounce);
        trDebounce = setTimeout(translateNow, 700);
      });
      // Do not trigger the page's keyboard shortcuts while typing in the panel
      panel.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
      // Stay open while hovered or clicked; restart the countdown on leave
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
      if (!panel || loading || trBusy || hovering || panel.matches(':focus-within')) return;
      panel.style.setProperty('--hide-ms', hideMs + 'ms');
      const bar = panel.querySelector('.timer');
      void bar.offsetWidth; // restart the animation
      bar.classList.add('run');
      hideTimer = setTimeout(() => {
        if (panel && !hovering && !panel.matches(':focus-within')) closePanel();
      }, hideMs);
    }

    function setStatus(text, cls, spinning) {
      if (!panel) return;
      const s = panel.querySelector('.status');
      s.textContent = text;
      s.className = 'status' + (cls ? ' ' + cls : '');
      panel.querySelector('.head .spin').classList.toggle('hidden', !spinning);
    }

    function setTrStatus(text, cls, spinning) {
      if (!panel) return;
      const s = panel.querySelector('.trstatus');
      s.textContent = text;
      s.className = 'trstatus' + (cls ? ' ' + cls : '');
      panel.querySelector('.trhead .spin').classList.toggle('hidden', !spinning);
    }

    function showPanel(state) {
      if (!panel) buildPanel();
      const ta = panel.querySelector('.src');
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
      tl = TLX.valid(state.tl || tl);
      showTranslation(!!state.autoTranslate);
      armHide();
    }

    // ---------------- translation ----------------
    function showTranslation(on) {
      trOn = on;
      panel.classList.toggle('has-tr', on);
      panel.querySelector('.tr').classList.toggle('hidden', !on);
      if (on) {
        panel.querySelector('select').value = tl;
        translateNow();
      } else {
        updateTrButton();
      }
    }

    function updateTrButton() {
      const b = panel.querySelector('.trbtn');
      const copyMode = trOn && !(trFailed && !trBusy); // after an error the button goes back to "Translate"
      b.textContent = M(copyMode ? 'btnCopyTr' : 'btnTranslate');
      const out = panel.querySelector('.out');
      b.disabled = copyMode && (trBusy || !out.value || out.classList.contains('hidden'));
    }

    async function translateNow() {
      if (!panel || !trOn) return;
      clearTimeout(trDebounce);
      const text = panel.querySelector('.src').value.trim();
      const out = panel.querySelector('.out');
      const seq = ++trSeq;
      trFailed = false;
      if (!text) {
        trBusy = false;
        out.value = '';
        out.classList.add('hidden');
        setTrStatus('', '', false);
        updateTrButton();
        armHide();
        return;
      }
      trBusy = true;
      stopHide();
      setTrStatus(M('trWorking'), '', true);
      updateTrButton();
      let res;
      try {
        res = await chrome.runtime.sendMessage({ type: 'translate', text, tl });
      } catch (e) {
        res = { ok: false, error: String((e && e.message) || e) };
      }
      if (!panel || seq !== trSeq) return; // the panel closed or a newer request exists
      trBusy = false;
      const ok = !!(res && res.ok && res.text);
      trFailed = !ok;
      const same = ok && TLX.same(res.src, tl); // the text is already in the target language
      out.value = ok ? res.text : '';
      out.classList.toggle('hidden', !ok || same);
      out.scrollTop = 0;
      if (ok) setTrStatus(same ? M('trSame', langName(tl)) : res.src ? M('trFrom', langName(res.src)) : '', '', false);
      else setTrStatus(res && res.rate ? M('trBlocked') : M('trError', (res && res.error) || ''), 'err', false);
      updateTrButton();
      if (ok && !same) hideMs = HIDE_TR_MS;
      armHide();
    }

    async function copyFromPanel(selector) {
      const ta = panel.querySelector(selector);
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
      clearTimeout(trDebounce);
      trSeq++; // keep a pending translation response out of the new panel
      hovering = false;
      loading = false;
      trOn = false;
      trBusy = false;
      trFailed = false;
      hideMs = HIDE_MS;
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
