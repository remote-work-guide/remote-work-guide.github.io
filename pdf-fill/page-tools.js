/* Page tools: rotate, delete, reorder pages and merge another PDF in.
 * Drop-in module for /pdf-fill/. Mounts into any element, styles are scoped to .pt-*.
 *
 *   import { mountPageTools } from './page-tools.js';
 *   const pt = mountPageTools(document.getElementById('pt-root'), { lang: 'ar' });
 *   pt.setLang('en');
 *
 * Options: lang, pdfLibUrl, pdfjsUrl, pdfjsWorkerUrl, fileName, onBuilt(bytes, name)
 */
const DICT = {
  ar: {
    'drop.title': 'اسحب ملف PDF هنا',
    'drop.sub': 'أو اضغط لاختيار ملف من جهازك — ملف واحد في المرة',
    'drop.pick': 'اختر ملف PDF',
    'bar.download': 'أنشئ الملف',
    'bar.add': 'أضف ملف PDF آخر',
    'bar.reset': 'ابدأ من جديد',
    'meta.pages': '{n} صفحة',
    'meta.kept': 'المتبقي بعد الحذف: {n}',
    'card.rotate': 'تدوير',
    'card.delete': 'حذف',
    'card.undo': 'استرجاع',
    'card.up': 'قدّم',
    'card.down': 'أخّر',
    'msg.loading': 'جارٍ قراءة الملف وإنشاء الصور المصغّرة…',
    'msg.encrypted': 'الملف مشفّر بكلمة سر. أزِل الحماية أولًا من أي قارئ PDF ثم افتحه هنا.',
    'msg.bad': 'الملف «{name}» ليس ملف PDF مقروءًا.',
    'msg.added': 'أُضيفت {n} صفحة من «{name}». اسحبها إلى موضعها إن أردت.',
    'msg.empty': 'كل الصفحات محذوفة. أرجِع صفحة واحدة على الأقل قبل التنزيل.',
    'msg.building': 'جارٍ إنشاء الملف…',
    'msg.done': 'الملف جاهز.',
    'msg.failed': 'حدثت مشكلة: {err}',
    'result.title': 'الملف الناتج',
    'result.pages': '{n} صفحة · {size}',
    'result.download': 'تنزيل',
    'hint': 'اسحب الصفحة لتغيير ترتيبها، أو استخدم الأسهم. الحذف والتدوير يطبَّقان على النسخة التي تنزّلها، والملف الأصلي لا يتغيّر.'
  },
  en: {
    'drop.title': 'Drop a PDF here',
    'drop.sub': 'or click to pick one from your device — one file at a time',
    'drop.pick': 'Choose a PDF',
    'bar.download': 'Build the file',
    'bar.add': 'Add another PDF',
    'bar.reset': 'Start over',
    'meta.pages': '{n} pages',
    'meta.kept': 'kept after deletes: {n}',
    'card.rotate': 'Rotate',
    'card.delete': 'Delete',
    'card.undo': 'Restore',
    'card.up': 'Move earlier',
    'card.down': 'Move later',
    'msg.loading': 'Reading the file and building thumbnails…',
    'msg.encrypted': 'This PDF is password-protected. Remove the protection in a PDF reader first, then open it here.',
    'msg.bad': '" {name} " is not a readable PDF.',
    'msg.added': 'Added {n} pages from " {name} ". Drag them where you need them.',
    'msg.empty': 'Every page is deleted. Restore at least one before downloading.',
    'msg.building': 'Building the file…',
    'msg.done': 'Your file is ready.',
    'msg.failed': 'Something went wrong: {err}',
    'result.title': 'Result',
    'result.pages': '{n} pages · {size}',
    'result.download': 'Download',
    'hint': 'Drag a page to reorder it, or use the arrows. Deletes and rotations apply to the copy you download; the original file is untouched.'
  }
};

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function mountPageTools(root, opts = {}) {
  if (!root) throw new Error('mountPageTools needs a root element');
  const o = Object.assign({
    lang: (document.documentElement.getAttribute('lang') || 'ar').slice(0, 2),
    pdfLibUrl: './vendor/pdf-lib.min.js',
    pdfjsUrl: './vendor/pdf.min.mjs',
    pdfjsWorkerUrl: './vendor/pdf.worker.min.mjs',
    fileName: 'document',
    onBuilt: null
  }, opts);

  let lang = DICT[o.lang] ? o.lang : 'ar';
  const t = (k, vars) => {
    let s = (DICT[lang] && DICT[lang][k]) || DICT.ar[k] || k;
    if (vars) Object.keys(vars).forEach((key) => { s = s.split('{' + key + '}').join(vars[key]); });
    return s;
  };

  /* ---------- lazy loaders (reuse what the host page already ships) ---------- */
  let PDFLibP = null, pdfjsP = null;
  function loadPdfLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (PDFLibP) return PDFLibP;
    PDFLibP = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL(o.pdfLibUrl, document.baseURI).href;
      s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(new Error('pdf-lib missing')));
      s.onerror = () => reject(new Error('pdf-lib failed to load'));
      document.head.appendChild(s);
    });
    return PDFLibP;
  }
  function loadPdfjs() {
    if (pdfjsP) return pdfjsP;
    pdfjsP = import(new URL(o.pdfjsUrl, document.baseURI).href).then((lib) => {
      const worker = new URL(o.pdfjsWorkerUrl, document.baseURI).href;
      if (lib.GlobalWorkerOptions) lib.GlobalWorkerOptions.workerSrc = worker;
      return lib;
    });
    return pdfjsP;
  }

  /* ---------- state ---------- */
  const docs = [];   // {name, pdfDoc (pdf-lib), jsDoc (pdf.js), bytes}
  let pages = [];    // {doc, idx, rot, del, li, canvas, rendered}
  let busy = false;
  let lastBuilt = null;

  /* ---------- shell ---------- */
  root.innerHTML = '';
  const wrap = el('div', 'pt');
  root.appendChild(wrap);

  const drop = el('div', 'pt-drop');
  drop.setAttribute('role', 'button');
  drop.setAttribute('tabindex', '0');
  const dropTitle = el('strong', null, t('drop.title'));
  const dropSub = el('span', null, t('drop.sub'));
  const pick = el('span', 'pt-pick');
  pick.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16.4V4.6M7.9 8.6 12 4.5l4.1 4.1M4.2 15.3v3a1.5 1.5 0 0 0 1.5 1.5h12.6a1.5 1.5 0 0 0 1.5-1.5v-3"/></svg>';
  const pickTxt = el('span', null, t('drop.pick'));
  pick.appendChild(pickTxt);
  drop.appendChild(dropTitle); drop.appendChild(dropSub); drop.appendChild(pick);
  const input = el('input');
  input.type = 'file';
  input.accept = 'application/pdf,.pdf';
  input.hidden = true;
  drop.appendChild(input);

  const bar = el('div', 'pt-bar');
  const addBtn = el('button', 'pt-btn', t('bar.add'));
  addBtn.type = 'button';
  const dlBtn = el('button', 'pt-btn pt-btn--primary', t('bar.download'));
  dlBtn.type = 'button';
  const resetBtn = el('button', 'pt-btn', t('bar.reset'));
  resetBtn.type = 'button';
  const meta = el('span', 'pt-meta');
  bar.appendChild(addBtn); bar.appendChild(dlBtn); bar.appendChild(resetBtn); bar.appendChild(meta);

  const statusBox = el('div');
  statusBox.setAttribute('role', 'status');
  statusBox.setAttribute('aria-live', 'polite');
  const prog = el('div', 'pt-progress');
  prog.hidden = true;
  prog.innerHTML = '<i></i>';
  const grid = el('ul', 'pt-grid');
  const resultBox = el('div', 'pt-result');
  resultBox.hidden = true;
  const hint = el('p', null, t('hint'));
  hint.style.cssText = 'font-size:12.5px;color:var(--pt-muted);line-height:1.6;margin:10px 0 0';

  wrap.appendChild(drop);
  wrap.appendChild(bar);
  wrap.appendChild(statusBox);
  wrap.appendChild(prog);
  wrap.appendChild(grid);
  wrap.appendChild(resultBox);
  wrap.appendChild(hint);
  bar.hidden = true;

  function say(kind, text) {
    statusBox.innerHTML = '';
    if (!text) return;
    statusBox.appendChild(el('div', 'pt-msg' + (kind ? ' pt-msg--' + kind : ''), text));
  }
  function setProgress(r) {
    if (r == null) { prog.hidden = true; prog.querySelector('i').style.width = '0%'; return; }
    prog.hidden = false;
    prog.querySelector('i').style.width = Math.round(Math.max(0, Math.min(1, r)) * 100) + '%';
  }
  function human(n) {
    if (n < 1024) return n + ' B';
    const u = ['KB', 'MB', 'GB'];
    let v = n / 1024, i = 0;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return (v >= 100 ? Math.round(v) : v.toFixed(v >= 10 ? 1 : 2)) + ' ' + u[i];
  }

  /* ---------- thumbnails ---------- */
  const io = ('IntersectionObserver' in window) ? new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        const card = e.target;
        io.unobserve(card);
        const entry = pages.find((p) => p.li === card);
        if (entry) renderThumb(entry);
      }
    });
  }, { rootMargin: '400px' }) : null;

  async function renderThumb(entry) {
    const doc = docs[entry.doc];
    if (!doc || !doc.jsDoc) return;
    try {
      const page = await doc.jsDoc.getPage(entry.idx + 1);
      const base = page.getViewport({ scale: 1 });
      const rotation = (base.rotation + entry.rot) % 360;
      const vp1 = page.getViewport({ scale: 1, rotation });
      const scale = 220 / Math.max(vp1.width, 1);
      const vp = page.getViewport({ scale, rotation });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = entry.canvas || el('canvas');
      canvas.width = Math.round(vp.width * dpr);
      canvas.height = Math.round(vp.height * dpr);
      // CSS keeps it inside the card and preserves the ratio (max-width/max-height only)
      canvas.style.width = '';
      canvas.style.height = '';
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      if (!entry.canvas) {
        entry.canvas = canvas;
        const holder = entry.li.querySelector('.pt-thumb');
        holder.insertBefore(canvas, holder.firstChild);
      }
      entry.rendered = true;
    } catch (e) {
      /* a thumbnail that fails must not break the tool */
    }
  }

  /* ---------- cards ---------- */
  function cardFor(entry) {
    const li = el('li', 'pt-card');
    li.dataset.deleted = entry.del ? '1' : '0';
    li.draggable = true;

    const thumb = el('div', 'pt-thumb');
    const num = el('span', 'pt-num');
    thumb.appendChild(num);
    thumb.title = t('hint');

    const ops = el('div', 'pt-ops');
    const rot = el('button', null, t('card.rotate'));
    rot.type = 'button';
    const del = el('button', null, entry.del ? t('card.undo') : t('card.delete'));
    del.type = 'button';
    del.setAttribute('aria-pressed', entry.del ? 'true' : 'false');
    const up = el('button', null, '↑');
    up.type = 'button';
    up.setAttribute('aria-label', t('card.up'));
    const down = el('button', null, '↓');
    down.type = 'button';
    down.setAttribute('aria-label', t('card.down'));
    ops.appendChild(up); ops.appendChild(down); ops.appendChild(rot); ops.appendChild(del);

    rot.addEventListener('click', () => {
      entry.rot = (entry.rot + 90) % 360;
      if (entry.canvas) { entry.canvas.remove(); entry.canvas = null; }
      renderThumb(entry);
    });
    del.addEventListener('click', () => {
      entry.del = !entry.del;
      li.dataset.deleted = entry.del ? '1' : '0';
      del.textContent = entry.del ? t('card.undo') : t('card.delete');
      del.setAttribute('aria-pressed', entry.del ? 'true' : 'false');
      updateMeta();
    });
    up.addEventListener('click', () => move(entry, -1));
    down.addEventListener('click', () => move(entry, 1));

    li.addEventListener('dragstart', (e) => {
      if (busy) { e.preventDefault(); return; }
      li.dataset.drag = '1';
      try { e.dataTransfer.setData('text/plain', String(pages.indexOf(entry))); } catch (err) {}
      e.dataTransfer.effectAllowed = 'move';
    });
    li.addEventListener('dragend', () => { delete li.dataset.drag; });
    li.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      const from = Number(e.dataTransfer.getData('text/plain'));
      const fromEntry = pages[from];
      if (!fromEntry || fromEntry === entry) return;
      pages.splice(from, 1);
      pages.splice(pages.indexOf(entry), 0, fromEntry);
      reorderDom();
    });

    li.appendChild(thumb);
    li.appendChild(ops);
    entry.li = li;
    entry.numEl = num;
    entry.opsEls = { rot, del, up, down };
    return li;
  }

  function move(entry, delta) {
    const i = pages.indexOf(entry);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= pages.length) return;
    pages.splice(i, 1);
    pages.splice(j, 0, entry);
    reorderDom();
  }

  function reorderDom() {
    pages.forEach((p) => grid.appendChild(p.li));
    pages.forEach((p, i) => { p.numEl.textContent = String(i + 1); });
    updateMeta();
  }

  function updateMeta() {
    const kept = pages.filter((p) => !p.del).length;
    meta.textContent = t('meta.pages', { n: pages.length }) + ' · ' + t('meta.kept', { n: kept });
    dlBtn.disabled = busy || kept === 0;
    addBtn.disabled = busy;
  }

  /* ---------- files ---------- */
  async function addFile(file, { append = false } = {}) {
    if (busy) return;
    busy = true;
    say('', t('msg.loading'));
    setProgress(0.15);
    try {
      const PDFLib = await loadPdfLib();
      const pdfjs = await loadPdfjs();
      const bytes = new Uint8Array(await file.arrayBuffer());
      let pdfDoc;
      try {
        pdfDoc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
      } catch (err) {
        const encrypted = /encrypt/i.test(String(err && err.message));
        say('err', encrypted ? t('msg.encrypted') : t('msg.bad', { name: file.name }));
        busy = false; setProgress(null); updateMeta();
        return;
      }
      const jsDoc = await pdfjs.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
      const docIndex = docs.length;
      docs.push({ name: file.name, pdfDoc, jsDoc, bytes });

      if (!append) { pages = []; grid.innerHTML = ''; lastBuilt = null; resultBox.hidden = true; }

      const count = pdfDoc.getPageCount();
      const added = [];
      for (let i = 0; i < count; i++) {
        const entry = { doc: docIndex, idx: i, rot: 0, del: false };
        added.push(entry);
        grid.appendChild(cardFor(entry));
      }
      pages = pages.concat(added);
      reorderDom();
      added.forEach((p) => { if (io) io.observe(p.li); else renderThumb(p); });

      drop.hidden = true;
      bar.hidden = false;
      setProgress(1);
      setTimeout(() => setProgress(null), 250);
      say('', append ? t('msg.added', { n: count, name: file.name }) : '');
      if (!append && !o.fileNameSet) { o.fileName = file.name.replace(/\.pdf$/i, ''); o.fileNameSet = true; }
      updateMeta();
    } catch (err) {
      say('err', t('msg.failed', { err: err.message }));
      setProgress(null);
    } finally {
      busy = false;
      updateMeta();
    }
  }

  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => {
    e.preventDefault(); drop.classList.add('is-over');
  }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => {
    e.preventDefault(); drop.classList.remove('is-over');
  }));
  drop.addEventListener('drop', (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) addFile(f, { append: pages.length > 0 });
  });
  input.addEventListener('change', () => {
    const f = input.files && input.files[0];
    if (f) addFile(f, { append: pages.length > 0 });
    input.value = '';
  });

  addBtn.addEventListener('click', () => {
    const picker = el('input');
    picker.type = 'file';
    picker.accept = 'application/pdf,.pdf';
    picker.addEventListener('change', () => {
      const f = picker.files && picker.files[0];
      if (f) addFile(f, { append: true });
    });
    picker.click();
  });

  resetBtn.addEventListener('click', () => reset());

  function reset() {
    pages = []; docs.length = 0; lastBuilt = null;
    grid.innerHTML = '';
    resultBox.hidden = true; resultBox.innerHTML = '';
    bar.hidden = true; drop.hidden = false;
    say('', '');
    setProgress(null);
    o.fileNameSet = false;
  }

  /* ---------- build ---------- */
  dlBtn.addEventListener('click', async () => {
    const kept = pages.filter((p) => !p.del);
    if (!kept.length) { say('err', t('msg.empty')); return; }
    busy = true; updateMeta();
    say('', t('msg.building'));
    setProgress(0.3);
    try {
      const PDFLib = await loadPdfLib();
      const out = await PDFLib.PDFDocument.create();
      for (let i = 0; i < kept.length; i++) {
        const p = kept[i];
        const [copied] = await out.copyPages(docs[p.doc].pdfDoc, [p.idx]);
        if (p.rot) {
          const cur = copied.getRotation().angle || 0;
          copied.setRotation(PDFLib.degrees((cur + p.rot) % 360));
        }
        out.addPage(copied);
        if (i % 8 === 0) setProgress(0.3 + 0.6 * (i / kept.length));
      }
      const bytes = await out.save();
      const name = (o.fileName || 'document') + '-pages.pdf';
      const blob = new Blob([bytes], { type: 'application/pdf' });
      lastBuilt = { bytes, name, blob, count: kept.length };
      showResult();
      setProgress(null);
      say('ok', t('msg.done'));
      if (typeof o.onBuilt === 'function') o.onBuilt(bytes, name);
    } catch (err) {
      setProgress(null);
      say('err', t('msg.failed', { err: err.message }));
    } finally {
      busy = false; updateMeta();
    }
  });

  function showResult() {
    resultBox.innerHTML = '';
    const row = el('div', 'pt-file');
    const info = el('div');
    info.style.cssText = 'flex:1 1 200px;min-width:0';
    info.appendChild(el('b', null, lastBuilt.name));
    info.appendChild(el('span', null, t('result.pages', { n: lastBuilt.count, size: human(lastBuilt.blob.size) })));
    const a = el('a', 'pt-btn pt-btn--primary', t('result.download'));
    a.href = URL.createObjectURL(lastBuilt.blob);
    a.download = lastBuilt.name;
    a.rel = 'noopener';
    row.appendChild(info); row.appendChild(a);
    resultBox.appendChild(row);
    resultBox.hidden = false;
  }

  /* ---------- language ---------- */
  function setLang(next) {
    if (!DICT[next]) return;
    lang = next;
    dropTitle.textContent = t('drop.title');
    dropSub.textContent = t('drop.sub');
    pickTxt.textContent = t('drop.pick');
    addBtn.textContent = t('bar.add');
    dlBtn.textContent = t('bar.download');
    resetBtn.textContent = t('bar.reset');
    hint.textContent = t('hint');
    pages.forEach((p) => {
      p.opsEls.rot.textContent = t('card.rotate');
      p.opsEls.del.textContent = p.del ? t('card.undo') : t('card.delete');
      p.opsEls.up.setAttribute('aria-label', t('card.up'));
      p.opsEls.down.setAttribute('aria-label', t('card.down'));
    });
    updateMeta();
    if (lastBuilt) showResult();
  }

  updateMeta();
  return {
    setLang,
    reset,
    getPageCount: () => pages.length,
    getKeptCount: () => pages.filter((p) => !p.del).length,
    loadFile: addFile
  };
}

export default mountPageTools;
