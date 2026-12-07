const AR_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

const els = {
  drop: document.getElementById('drop'),
  file: document.getElementById('file'),
  work: document.getElementById('work'),
  fileName: document.getElementById('fileName'),
  fileMeta: document.getElementById('fileMeta'),
  status: document.getElementById('status'),
  pages: document.getElementById('pages'),
  signPanel: document.getElementById('signPanel'),
  tabDraw: document.getElementById('tabDraw'),
  tabType: document.getElementById('tabType'),
  paneDraw: document.getElementById('paneDraw'),
  paneType: document.getElementById('paneType'),
  sigCanvas: document.getElementById('sigCanvas'),
  sigText: document.getElementById('sigText'),
  btnUseSig: document.getElementById('btnUseSig'),
  btnSigClear: document.getElementById('btnSigClear'),
  btnSign: document.getElementById('btnSign'),
  btnClear: document.getElementById('btnClear'),
  btnReset: document.getElementById('btnReset'),
  btnDownload: document.getElementById('btnDownload'),
  flatten: document.getElementById('flatten'),
  overFields: document.getElementById('overFields'),
  resultBox: document.getElementById('resultBox'),
  resultPages: document.getElementById('resultPages'),
  tools: document.getElementById('tools'),
  textSettings: document.getElementById('textSettings'),
  markText: document.getElementById('markText'),
  markSize: document.getElementById('markSize'),
  markColor: document.getElementById('markColor'),
  markImage: document.getElementById('markImage'),
};

const state = {
  name: '',
  size: 0,
  bytes: null,
  doc: null,
  sigs: [],
  marks: [],
  mode: null,
  pendingImage: null,
  pending: null,
  arabicFont: null,
};

let pdfjsLib = null;
let PDFLib = null;

/* ---------------------------------------------------------------- libraries */

async function loadPdfjs() {
  if (pdfjsLib) return pdfjsLib;
  pdfjsLib = await import('./vendor/pdf.min.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';
  return pdfjsLib;
}

function loadPdfLib() {
  if (PDFLib) return Promise.resolve(PDFLib);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = './vendor/pdf-lib.min.js';
    s.onload = () => { PDFLib = window.PDFLib; resolve(PDFLib); };
    s.onerror = () => reject(new Error('pdf-lib failed to load'));
    document.head.appendChild(s);
  });
}

function loadScript(src, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve(window[globalName]);
    s.onerror = () => reject(new Error(src + ' failed to load'));
    document.head.appendChild(s);
  });
}

async function embedCustomFont(doc, bytes) {
  try {
    return await doc.embedFont(bytes, { subset: true });
  } catch (err) {
    if (!/fontkit/i.test(String(err && err.message))) throw err;
    const fk = await loadScript('./vendor/fontkit.umd.min.js', 'fontkit');
    doc.registerFontkit(fk);
    return await doc.embedFont(bytes, { subset: true });
  }
}

async function getArabicFont() {
  if (state.arabicFont) return state.arabicFont;
  const res = await fetch('./vendor/DejaVuSans.ttf');
  if (!res.ok) throw new Error('font');
  state.arabicFont = new Uint8Array(await res.arrayBuffer());
  return state.arabicFont;
}

/* ------------------------------------------------------------------ helpers */

function setStatus(msg, isErr) {
  els.status.textContent = msg || '';
  els.status.classList.toggle('is-err', !!isErr);
}

function fmtSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

function t(ar, en) {
  return document.documentElement.lang === 'en' ? en : ar;
}

/* --------------------------------------------------------------- rendering */

async function renderInto(container, doc, interactive) {
  container.innerHTML = '';
  const width = container.clientWidth || (container.parentElement && container.parentElement.clientWidth) || 720;
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const v1 = page.getViewport({ scale: 1 });
    const scale = Math.min(width / v1.width, 2.2);
    const vp = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const wrap = document.createElement('div');
    wrap.className = 'pf-page';
    wrap.dataset.page = String(i - 1);
    wrap.dataset.pw = String(v1.width);
    wrap.style.width = Math.round(vp.width) + 'px';

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width * dpr);
    canvas.height = Math.floor(vp.height * dpr);
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    wrap.appendChild(canvas);

    const overlay = document.createElement('div');
    overlay.className = 'pf-overlay';
    wrap.appendChild(overlay);

    container.appendChild(wrap);

    await page.render({
      canvasContext: canvas.getContext('2d'),
      viewport: vp,
      transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null,
    }).promise;

    if (interactive) {
      await buildWidgets(page, vp, overlay);
      overlay.addEventListener('click', (ev) => onOverlayClick(ev, overlay, wrap));
      // "place anyway": with the toggle on, a point mark can sit on top of a form field
      overlay.addEventListener('click', (ev) => {
        const m = state.mode;
        if (!m || ['highlight', 'whiteout', 'redact'].includes(m)) return;
        if (!els.overFields || !els.overFields.checked) return;
        if (!ev.target.closest('.pf-widget')) return;
        ev.preventDefault();
        ev.stopPropagation();
        onOverlayClick(ev, overlay, wrap, true);
      }, true);
      initRectDrag(overlay, wrap);
    }
  }
}

async function buildWidgets(page, vp, overlay) {
  let annots = [];
  try {
    annots = await page.getAnnotations({ intent: 'display' });
  } catch (e) {
    return;
  }
  let count = 0;
  for (const a of annots) {
    if (!a.fieldType || !a.rect) continue;
    const r = vp.convertToViewportRectangle(a.rect);
    const left = Math.min(r[0], r[2]);
    const top = Math.min(r[1], r[3]);
    const w = Math.abs(r[2] - r[0]);
    const h = Math.abs(r[3] - r[1]);
    if (w < 4 || h < 4) continue;

    let el = null;
    if (a.fieldType === 'Tx') {
      el = document.createElement(a.multiLine ? 'textarea' : 'input');
      if (!a.multiLine) el.type = 'text';
      el.dataset.kind = 'tx';
      if (a.maxLen) el.maxLength = a.maxLen;
    } else if (a.fieldType === 'Btn' && a.radioButton) {
      el = document.createElement('input');
      el.type = 'radio';
      el.name = 'rg-' + a.fieldName;
      el.value = a.buttonValue || '';
      el.dataset.kind = 'radio';
      el.className = 'pf-widget-cb';
    } else if (a.fieldType === 'Btn') {
      el = document.createElement('input');
      el.type = 'checkbox';
      el.value = a.buttonValue || 'Yes';
      el.dataset.kind = 'cb';
      el.className = 'pf-widget-cb';
    } else if (a.fieldType === 'Ch') {
      el = document.createElement('select');
      el.dataset.kind = 'ch';
      const blank = document.createElement('option');
      blank.value = '';
      blank.textContent = '';
      el.appendChild(blank);
      for (const o of a.options || []) {
        const opt = document.createElement('option');
        opt.value = o.exportValue;
        opt.textContent = o.displayValue || o.exportValue;
        el.appendChild(opt);
      }
    }
    if (!el) continue;

    el.dataset.field = a.fieldName;
    if (el.dataset.kind !== 'cb' && el.dataset.kind !== 'radio') el.classList.add('pf-widget');
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    if (el.dataset.kind === 'cb' || el.dataset.kind === 'radio') {
      const s = Math.min(w, h);
      el.style.width = s + 'px';
      el.style.height = s + 'px';
    } else {
      el.style.width = Math.max(w, 12) + 'px';
      el.style.height = Math.max(h, 14) + 'px';
    }
    if (el.dataset.kind === 'tx' && a.multiLine) el.style.fontSize = '12px';
    if (el.dataset.kind === 'tx' || el.dataset.kind === 'ch') {
      const fs = Math.max(9, Math.min(15, Math.round(h * 0.62)));
      el.style.fontSize = fs + 'px';
    }
    overlay.appendChild(el);
    count++;
  }
  if (!count && page.pageNumber === 1) {
    const note = document.createElement('p');
    note.className = 'pf-empty-note';
    note.textContent = t(
      'هذا الملف لا يحتوي على حقول نموذج قابلة للتعبئة، وربما يكون صورة ممسوحة ضوئيًا. يمكنك إضافة توقيع فقط.',
      'This file has no fillable form fields, so it may be a scanned image. You can still add a signature.'
    );
    els.pages.appendChild(note);
  }
}

/* ---------------------------------------------------------------- signatures */

const sig = { drawing: false, dirty: false, ctx: null };

function initSigCanvas() {
  const c = els.sigCanvas;
  const ctx = c.getContext('2d');
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#101418';
  sig.ctx = ctx;
  clearSigCanvas();

  const pos = (ev) => {
    const r = c.getBoundingClientRect();
    const p = ev.touches ? ev.touches[0] : ev;
    return {
      x: (p.clientX - r.left) * (c.width / r.width),
      y: (p.clientY - r.top) * (c.height / r.height),
    };
  };
  const start = (ev) => {
    ev.preventDefault();
    sig.drawing = true;
    sig.dirty = true;
    const p = pos(ev);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = (ev) => {
    if (!sig.drawing) return;
    ev.preventDefault();
    const p = pos(ev);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  const end = () => { sig.drawing = false; };

  c.addEventListener('pointerdown', start);
  c.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  c.addEventListener('touchstart', start, { passive: false });
  c.addEventListener('touchmove', move, { passive: false });
  c.addEventListener('touchend', end);
}

function clearSigCanvas() {
  const c = els.sigCanvas;
  sig.ctx.clearRect(0, 0, c.width, c.height);
  sig.dirty = false;
}

/** Crop transparent margins so the placed signature hugs the strokes. */
function trimCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const pad = 6;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

function typedSignatureCanvas() {
  const text = els.sigText.value.trim();
  if (!text) return null;
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#101418';
  const arabic = AR_RE.test(text);
  ctx.font = arabic
    ? 'italic 110px "Noto Naskh Arabic", "Noto Sans Arabic", serif'
    : 'italic 108px "Segoe Script", "Brush Script MT", "Snell Roundhand", cursive, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2);
  return trimCanvas(c);
}

function useSignature() {
  let canvas = null;
  if (!els.paneType.hidden) {
    canvas = typedSignatureCanvas();
    if (!canvas) { setStatus(t('اكتب اسمك أولًا.', 'Type your name first.'), true); return; }
  } else {
    if (!sig.dirty) { setStatus(t('ارسم توقيعك أولًا.', 'Draw your signature first.'), true); return; }
    canvas = trimCanvas(els.sigCanvas);
    if (!canvas) { setStatus(t('ارسم توقيعك أولًا.', 'Draw your signature first.'), true); return; }
  }
  const dataUrl = canvas.toDataURL('image/png');
  state.pending = { dataUrl, imgW: canvas.width, imgH: canvas.height };
  els.signPanel.hidden = true;
  els.pages.classList.add('pf-placing');
  setStatus(t('اضغط على المكان الذي تريد أن يظهر فيه التوقيع.', 'Click where the signature should go.'));
}

function onOverlayClick(ev, overlay, wrap, forceOverField) {
  if (!forceOverField && ev.target.closest('.pf-widget')) return;
  if (state.pending) {
    const r = overlay.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width;
    const y = (ev.clientY - r.top) / r.height;
    const wFrac = 0.30;
    const hFrac = (wFrac * r.width * (state.pending.imgH / state.pending.imgW)) / r.height;
    const item = {
      page: parseInt(wrap.dataset.page, 10),
      x, y, w: wFrac, h: hFrac,
      dataUrl: state.pending.dataUrl,
      imgW: state.pending.imgW,
      imgH: state.pending.imgH,
    };
    state.sigs.push(item);
    drawSignature(overlay, item);
    state.pending = null;
    els.pages.classList.remove('pf-placing');
    setStatus(t('التوقيع في مكانه. يمكنك إضافة آخر أو تنزيل الملف.', 'Signature placed. Add another or download the file.'));
    return;
  }
  if (state.mode && !['highlight', 'whiteout', 'redact'].includes(state.mode)) {
    placePointMark(overlay, wrap, ev);
  }
}

function drawSignature(overlay, item) {
  const img = document.createElement('img');
  img.src = item.dataUrl;
  img.className = 'pf-sig-img';
  img.alt = 'signature';
  img.dataset.sig = String(state.sigs.indexOf(item));
  img.style.left = item.x * 100 + '%';
  img.style.top = item.y * 100 + '%';
  img.style.width = item.w * 100 + '%';
  overlay.appendChild(img);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'pf-sig-del';
  del.textContent = '×';
  del.title = t('إزالة التوقيع', 'Remove signature');
  del.style.left = `calc(${(item.x + item.w) * 100}% - 22px)`;
  del.style.top = `calc(${item.y * 100}% - 24px)`;
  del.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const idx = state.sigs.indexOf(item);
    if (idx > -1) state.sigs.splice(idx, 1);
    img.remove();
    del.remove();
  });
  overlay.appendChild(del);
}

/* ------------------------------------------------------------------ values */

function collectValues() {
  const out = [];
  for (const el of els.pages.querySelectorAll('[data-field]')) {
    const name = el.dataset.field;
    const kind = el.dataset.kind;
    if (kind === 'tx') {
      const v = el.value;
      if (v.trim() !== '') out.push({ kind, name, value: v });
    } else if (kind === 'cb') {
      if (el.checked) out.push({ kind, name, value: el.value });
    } else if (kind === 'radio') {
      if (el.checked) out.push({ kind, name, value: el.value });
    } else if (kind === 'ch') {
      if (el.value !== '') out.push({ kind, name, value: el.value });
    }
  }
  return out;
}

/* ---------------------------------------------------------------- download */

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}

function hexToRgb(hex) {
  const h = String(hex || '#111111').replace('#', '');
  return PDFLib.rgb(
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255
  );
}

async function fillAndDownload() {
  if (!state.bytes) return;
  els.btnDownload.disabled = true;
  setStatus(t('جارٍ بناء الملف…', 'Building the file…'));
  try {
    await loadPdfLib();
    const doc = await PDFLib.PDFDocument.load(state.bytes, { updateMetadata: false });
    const form = doc.getForm();
    const values = collectValues();
    const needsArabicFont = values.some((v) => AR_RE.test(v.value)) || state.marks.some((m) => AR_RE.test(m.text || ''));

    let font;
    if (needsArabicFont) {
      font = await embedCustomFont(doc, await getArabicFont());
    } else {
      font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    }

    for (const v of values) {
      try {
        if (v.kind === 'tx') {
          form.getTextField(v.name).setText(v.value);
        } else if (v.kind === 'cb') {
          form.getCheckBox(v.name).check();
        } else if (v.kind === 'radio') {
          form.getRadioGroup(v.name).select(v.value);
        } else if (v.kind === 'ch') {
          const f = form.getField(v.name);
          if (f && typeof f.select === 'function') f.select(v.value);
        }
      } catch (err) {
        console.warn('field', v.name, err);
      }
    }

    try {
      for (const v of values) {
        if (v.kind !== 'tx') continue;
        const f = form.getTextField(v.name);
        let size = 11;
        if (typeof f.isMultiline === 'function' && f.isMultiline()) size = 10;
        else if (v.value.length > 28) size = 9;
        f.setFontSize(size);
      }
    } catch (err) {
      console.warn('font size', err);
    }

    try {
      form.updateFieldAppearances(font);
    } catch (err) {
      console.warn('appearances', err);
    }

    if (els.flatten.checked) {
      try { form.flatten(); } catch (err) { console.warn('flatten', err); }
    }

    for (const s of state.sigs) {
      const png = await doc.embedPng(s.dataUrl);
      const page = doc.getPage(s.page);
      const pw = page.getWidth();
      const ph = page.getHeight();
      const wPt = s.w * pw;
      const hPt = wPt * (s.imgH / s.imgW);
      page.drawImage(png, {
        x: s.x * pw,
        y: ph - s.y * ph - hPt,
        width: wPt,
        height: hPt,
      });
    }

    for (const m of state.marks) {
      const page = doc.getPage(m.page);
      const pw = page.getWidth();
      const ph = page.getHeight();
      const x = m.x * pw;
      const w = m.w * pw;
      const h = m.h * ph;
      const yb = ph - m.y * ph - h;
      if (m.type === 'text' || m.type === 'date') {
        page.drawText(m.text, {
          x,
          y: yb + h * 0.18,
          size: m.size,
          font,
          color: hexToRgb(m.color),
        });
      } else if (m.type === 'check' || m.type === 'cross') {
        const th = Math.max(1, h * 0.13);
        const col = m.type === 'check' ? PDFLib.rgb(0.04, 0.42, 0.23) : PDFLib.rgb(0.64, 0.14, 0.12);
        if (m.type === 'check') {
          page.drawLine({ start: { x: x + w * 0.1, y: yb + h * 0.45 }, end: { x: x + w * 0.4, y: yb + h * 0.1 }, thickness: th, color: col });
          page.drawLine({ start: { x: x + w * 0.4, y: yb + h * 0.1 }, end: { x: x + w * 0.95, y: yb + h * 0.9 }, thickness: th, color: col });
        } else {
          page.drawLine({ start: { x, y: yb }, end: { x: x + w, y: yb + h }, thickness: th, color: col });
          page.drawLine({ start: { x, y: yb + h }, end: { x: x + w, y: yb }, thickness: th, color: col });
        }
      } else if (m.type === 'highlight') {
        page.drawRectangle({ x, y: yb, width: w, height: h, color: PDFLib.rgb(1, 0.88, 0.25), opacity: 0.35 });
      } else if (m.type === 'whiteout') {
        page.drawRectangle({ x, y: yb, width: w, height: h, color: PDFLib.rgb(1, 1, 1) });
      } else if (m.type === 'redact') {
        page.drawRectangle({ x, y: yb, width: w, height: h, color: PDFLib.rgb(0, 0, 0) });
      } else if (m.type === 'image') {
        const img = m.dataUrl.startsWith('data:image/jpeg') ? await doc.embedJpg(m.dataUrl) : await doc.embedPng(m.dataUrl);
        page.drawImage(img, { x, y: yb, width: w, height: h });
      }
    }

    const out = await doc.save({ useObjectStreams: true, updateFieldAppearances: false });
    const name = (state.name || 'document') + '-filled.pdf';
    downloadBlob(new Blob([out], { type: 'application/pdf' }), name);

    els.resultBox.hidden = false;
    const outDoc = await pdfjsLib.getDocument({ data: out.slice(0), isEvalSupported: false }).promise;
    await renderInto(els.resultPages, outDoc, false);
    setStatus(t('تم. نُزّل الملف إلى جهازك.', 'Done. The file was downloaded to your device.'));
  } catch (err) {
    console.error(err);
    setStatus(t('تعذّر بناء الملف: ', 'Could not build the file: ') + (err && err.message ? err.message : err), true);
  } finally {
    els.btnDownload.disabled = false;
  }
}

/* ------------------------------------------------------------------ events */

function updateMeta() {
  if (!state.doc) return;
  const en = document.documentElement.lang === 'en';
  els.fileMeta.innerHTML = en
    ? `<bdi>${state.doc.numPages} page(s)</bdi> · <bdi>${fmtSize(state.size)}</bdi>`
    : `<bdi>${fmtSize(state.size)}</bdi> · <bdi>${state.doc.numPages} صفحة</bdi>`;
}

async function openFile(file) {
  if (!file) return;
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    setStatus(t('هذا ليس ملف PDF.', 'That is not a PDF file.'), true);
    return;
  }
  setStatus(t('جارٍ فتح الملف…', 'Opening the file…'));
  try {
    state.bytes = new Uint8Array(await file.arrayBuffer());
    state.name = file.name.replace(/\.pdf$/i, '');
    await loadPdfjs();
    state.doc = await pdfjsLib.getDocument({ data: state.bytes.slice(0), isEvalSupported: false }).promise;
  } catch (err) {
    console.error(err);
    const msg = /password/i.test(String(err && err.message))
      ? t('الملف محمي بكلمة مرور ولا يمكن فتحه هنا.', 'This file is password protected and cannot be opened here.')
      : t('تعذّر فتح الملف. تأكد أنه ملف PDF سليم.', 'Could not open the file. Check that it is a valid PDF.');
    setStatus(msg, true);
    return;
  }
  els.fileName.textContent = file.name;
  state.size = file.size;
  updateMeta();
  els.drop.hidden = true;
  els.work.hidden = false;
  els.resultBox.hidden = true;
  state.sigs = [];
  state.marks = [];
  state.pendingImage = null;
  setMode(null);
  setStatus('');
  await renderInto(els.pages, state.doc, true);
  const fields = els.pages.querySelectorAll('[data-field]').length;
  setStatus(fields
    ? t(`${fields} حقلًا جاهزًا للتعبئة.`, `${fields} field(s) ready to fill.`)
    : t('لا توجد حقول في هذا الملف. يمكنك إضافة توقيع فقط.', 'No fields in this file. You can still add a signature.'));
}

els.file.addEventListener('change', (ev) => openFile(ev.target.files[0]));

['dragenter', 'dragover'].forEach((e) => els.drop.addEventListener(e, (ev) => {
  ev.preventDefault(); els.drop.classList.add('is-over');
}));
['dragleave', 'drop'].forEach((e) => els.drop.addEventListener(e, (ev) => {
  ev.preventDefault(); els.drop.classList.remove('is-over');
}));
els.drop.addEventListener('drop', (ev) => {
  const f = ev.dataTransfer.files && ev.dataTransfer.files[0];
  if (f) openFile(f);
});

els.btnSign.addEventListener('click', () => {
  els.signPanel.hidden = !els.signPanel.hidden;
  if (!els.signPanel.hidden) els.sigCanvas.scrollIntoView({ block: 'center', behavior: 'smooth' });
});

els.tabDraw.addEventListener('click', () => {
  els.tabDraw.classList.add('is-on'); els.tabType.classList.remove('is-on');
  els.paneDraw.hidden = false; els.paneType.hidden = true;
});
els.tabType.addEventListener('click', () => {
  els.tabType.classList.add('is-on'); els.tabDraw.classList.remove('is-on');
  els.paneType.hidden = false; els.paneDraw.hidden = true;
  els.sigText.focus();
});

els.btnUseSig.addEventListener('click', useSignature);
els.btnSigClear.addEventListener('click', () => { clearSigCanvas(); els.sigText.value = ''; setStatus(''); });

els.btnClear.addEventListener('click', () => {
  for (const el of els.pages.querySelectorAll('[data-field]')) {
    if (el.dataset.kind === 'cb' || el.dataset.kind === 'radio') el.checked = false;
    else el.value = '';
  }
  setStatus(t('تم مسح الحقول.', 'Fields cleared.'));
});

els.btnReset.addEventListener('click', () => {
  state.bytes = null; state.doc = null; state.sigs = []; state.pending = null;
  els.pages.innerHTML = '';
  els.resultPages.innerHTML = '';
  els.resultBox.hidden = true;
  els.work.hidden = true;
  els.drop.hidden = false;
  els.file.value = '';
  els.signPanel.hidden = true;
  setStatus('');
});

els.btnDownload.addEventListener('click', fillAndDownload);

for (const b of document.querySelectorAll('.pf-tool-btn[data-tool]')) {
  b.addEventListener('click', () => {
    const tool = b.dataset.tool;
    if (tool === 'image') { els.markImage.click(); return; }
    setMode(state.mode === tool ? null : tool);
  });
}
document.getElementById('btnSign2').addEventListener('click', () => els.btnSign.click());

els.markImage.addEventListener('change', (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      state.pendingImage = { dataUrl: reader.result, w: img.width, h: img.height };
      setMode('image');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(f);
  ev.target.value = '';
});

/* ------------------------------------------------------------------ markup */

const TOOL_HINTS = {
  text: ['اضغط على المكان الذي تريد كتابة النص فيه.', 'Click where the text should go.'],
  date: ['اضغط على المكان الذي تريد وضع التاريخ فيه.', 'Click where the date should go.'],
  check: ['اضغط على المكان الذي تريد وضع علامة الصح فيه.', 'Click where the check should go.'],
  cross: ['اضغط على المكان الذي تريد وضع علامة الخطأ فيه.', 'Click where the cross should go.'],
  image: ['اضغط على المكان الذي تريد وضع الصورة فيه.', 'Click where the image should go.'],
  highlight: ['اسحب على النص لتظليله.', 'Drag over the text to highlight it.'],
  whiteout: ['اسحب على المنطقة التي تريد محوها.', 'Drag over the area to white out.'],
  redact: ['اسحب لرسم شريط أسود.', 'Drag to draw a black bar.'],
};

function setMode(mode) {
  state.mode = mode;
  for (const b of document.querySelectorAll('.pf-tool-btn[data-tool]')) {
    b.classList.toggle('is-on', b.dataset.tool === mode);
  }
  els.pages.classList.toggle('pf-placing', !!mode);
  els.textSettings.hidden = mode !== 'text';
  if (mode) {
    const h = TOOL_HINTS[mode];
    setStatus(t(h[0], h[1]));
    if (mode === 'text') els.markText.focus();
  } else {
    setStatus('');
  }
}

function pagePoint(overlay, ev) {
  const r = overlay.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) / r.width,
    y: (ev.clientY - r.top) / r.height,
    rect: r,
  };
}

function addMark(mark, overlay, wrap) {
  state.marks.push(mark);
  drawMark(overlay, wrap, mark);
}

function drawMark(overlay, wrap, mark) {
  const rect = overlay.getBoundingClientRect();
  const pw = Number(wrap.dataset.pw) || 595;
  const pxPerPt = rect.width / pw;
  let el;
  if (mark.type === 'image') {
    el = document.createElement('img');
    el.src = mark.dataUrl;
  } else {
    el = document.createElement('div');
    if (mark.type === 'text' || mark.type === 'date') {
      el.textContent = mark.text;
      el.style.fontSize = (mark.size * pxPerPt).toFixed(2) + 'px';
      el.style.color = mark.color || '#111111';
      el.style.whiteSpace = 'pre';
    } else if (mark.type === 'check') {
      el.textContent = '✓';
      el.style.fontSize = (mark.h * rect.height * 1.15).toFixed(1) + 'px';
      el.style.color = '#0b6b3a';
      el.style.lineHeight = '1';
    } else if (mark.type === 'cross') {
      el.textContent = '✕';
      el.style.fontSize = (mark.h * rect.height * 1.15).toFixed(1) + 'px';
      el.style.color = '#a4231f';
      el.style.lineHeight = '1';
    }
  }
  el.className = 'pf-mark pf-mark-' + mark.type;
  el.dataset.mark = mark.id;
  el.style.left = mark.x * 100 + '%';
  el.style.top = mark.y * 100 + '%';
  el.style.width = mark.w * 100 + '%';
  el.style.height = mark.h * 100 + '%';
  overlay.appendChild(el);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'pf-mark-del';
  del.textContent = '×';
  del.title = t('حذف', 'Remove');
  del.style.left = `calc(${(mark.x + mark.w) * 100}% - 10px)`;
  del.style.top = `calc(${mark.y * 100}% - 10px)`;
  del.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const i = state.marks.indexOf(mark);
    if (i > -1) state.marks.splice(i, 1);
    el.remove();
    del.remove();
  });
  overlay.appendChild(del);
}

function placePointMark(overlay, wrap, ev) {
  const p = pagePoint(overlay, ev);
  const rect = p.rect;
  const pw = Number(wrap.dataset.pw) || 595;
  const pxPerPt = rect.width / pw;
  const mode = state.mode;
  const id = 'm' + Math.random().toString(16).slice(2, 9);
  const page = parseInt(wrap.dataset.page, 10);

  if (mode === 'text') {
    const txt = els.markText.value.trim();
    if (!txt) { setStatus(t('اكتب النص أولًا في المربع أعلى الصفحة.', 'Type the text in the box above the page first.'), true); return; }
    const size = Number(els.markSize.value);
    const hFrac = (size * 1.25 * pxPerPt) / rect.height;
    addMark({ id, type: 'text', page, x: p.x, y: p.y, w: Math.max(0.05, (txt.length * size * 0.52 * pxPerPt) / rect.width), h: hFrac, text: txt, size, color: els.markColor.value }, overlay, wrap);
  } else if (mode === 'date') {
    const size = 12;
    const d = new Date();
    const txt = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const hFrac = (size * 1.25 * pxPerPt) / rect.height;
    addMark({ id, type: 'date', page, x: p.x, y: p.y, w: 0.12, h: hFrac, text: txt, size, color: '#111111' }, overlay, wrap);
  } else if (mode === 'check' || mode === 'cross') {
    const s = 0.035;
    const hFrac = (s * rect.width) / rect.height;
    addMark({ id, type: mode, page, x: p.x, y: p.y, w: s, h: hFrac }, overlay, wrap);
  } else if (mode === 'image') {
    if (!state.pendingImage) { setStatus(t('اختر صورة أولًا.', 'Choose an image first.'), true); return; }
    const img = state.pendingImage;
    const w = 0.22;
    const hFrac = (w * rect.width * (img.h / img.w)) / rect.height;
    addMark({ id, type: 'image', page, x: p.x, y: p.y, w, h: hFrac, dataUrl: img.dataUrl }, overlay, wrap);
  }
  setMode(null);
}

function initRectDrag(overlay, wrap) {
  let start = null;
  let box = null;
  overlay.addEventListener('pointerdown', (ev) => {
    const m = state.mode;
    if (!m || !['highlight', 'whiteout', 'redact'].includes(m)) return;
    if (ev.target.closest('.pf-widget') && !(els.overFields && els.overFields.checked)) return;
    ev.preventDefault();
    start = pagePoint(overlay, ev);
    box = document.createElement('div');
    box.className = 'pf-mark pf-dragging';
    overlay.appendChild(box);
  });
  overlay.addEventListener('pointermove', (ev) => {
    if (!start || !box) return;
    const p = pagePoint(overlay, ev);
    const x = Math.min(start.x, p.x);
    const y = Math.min(start.y, p.y);
    const w = Math.abs(p.x - start.x);
    const h = Math.abs(p.y - start.y);
    box.style.left = x * 100 + '%';
    box.style.top = y * 100 + '%';
    box.style.width = w * 100 + '%';
    box.style.height = h * 100 + '%';
  });
  window.addEventListener('pointerup', (ev) => {
    if (!start || !box) return;
    const p = pagePoint(overlay, ev);
    const x = Math.min(start.x, p.x);
    const y = Math.min(start.y, p.y);
    const w = Math.abs(p.x - start.x);
    const h = Math.abs(p.y - start.y);
    box.remove();
    const mode = state.mode;
    start = null;
    box = null;
    if (w < 0.01 || h < 0.005) { setMode(null); return; }
    addMark({ id: 'm' + Math.random().toString(16).slice(2, 9), type: mode, page: parseInt(wrap.dataset.page, 10), x, y, w, h }, overlay, wrap);
    setMode(null);
  });
}

/* ------------------------------------------------------------------ language */

function applyLang(lang) {
  const en = lang === 'en';
  document.documentElement.lang = en ? 'en' : 'ar';
  document.documentElement.dir = en ? 'ltr' : 'rtl';
  document.getElementById('article-ar').hidden = en;
  document.getElementById('article-en').hidden = !en;
  document.getElementById('lang-ar').classList.toggle('is-on', !en);
  document.getElementById('lang-en').classList.toggle('is-on', en);
  for (const el of document.querySelectorAll('[data-ar]')) {
    el.textContent = en ? el.dataset.en : el.dataset.ar;
  }
  for (const el of document.querySelectorAll('[data-ph-ar]')) {
    el.placeholder = en ? el.dataset.phEn : el.dataset.phAr;
  }
  try { localStorage.setItem('pf-lang', lang); } catch (e) { /* ignore */ }
  updateMeta();
  setStatus('');
}

document.getElementById('lang-ar').addEventListener('click', () => applyLang('ar'));
document.getElementById('lang-en').addEventListener('click', () => applyLang('en'));

initSigCanvas();
const urlLang = new URLSearchParams(location.search).get('lang');
if (urlLang === 'en') applyLang('en');
