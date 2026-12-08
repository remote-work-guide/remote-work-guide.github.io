/* Merge PDF — runs entirely in the browser with pdf-lib. */
(function () {
  'use strict';
  var T = window.Tools;
  var PDFLib = window.PDFLib;

  var DICT = {
    'meta.title': { ar: 'دمج ملفات PDF أونلاين مجانًا — بدون رفع الملفات', en: 'Merge PDF files free — no upload, runs in your browser' },
    'meta.description': {
      ar: 'ادمج ملفات PDF في ملف واحد في متصفحك. رتّب الملفات، ونزّل الناتج بدون رفع أي ملف على سيرفر وبدون علامة مائية.',
      en: 'Merge PDF files into one in your browser. Reorder files, download the result. No upload, no sign-up, no watermark.'
    },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'head.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'h1': { ar: 'دمج ملفات PDF في ملف واحد', en: 'Merge PDF files into one' },
    'lede': {
      ar: 'اختار ملفين أو أكثر، رتّبهم بالترتيب اللي تحبه، ونزّل ملف واحد. كل حاجة بتحصل في متصفحك، والملفات ما بتترفعش على أي سيرفر.',
      en: 'Pick two or more files, put them in the order you want, and download one file. Everything happens in your browser; nothing is uploaded.'
    },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.noaccount': { ar: 'بدون تسجيل', en: 'No sign-up' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'chip.offline': { ar: 'بيشتغل بدون إنترنت بعد الفتح', en: 'Works offline once loaded' },
    'tool.heading': { ar: 'أداة الدمج', en: 'Merge tool' },
    'drop.title': { ar: 'اسحب ملفات PDF هنا', en: 'Drop PDF files here' },
    'drop.sub': { ar: 'أو اضغط لاختيار الملفات من جهازك — ملفات PDF فقط', en: 'or click to pick files from your device — PDF only' },
    'drop.pick': { ar: 'اختار ملفات', en: 'Choose files' },
    'opt.name': { ar: 'اسم الملف الناتج', en: 'Output file name' },
    'opt.shrink': { ar: 'اضغط الصور في الناتج (ملف أصغر، جودة أقل)', en: 'Compress the images in the result (smaller file, lower quality)' },
    'status.shrinking': { ar: 'بنضغط الصور…', en: 'Compressing the images…' },
    'opt.name.hint': { ar: 'من غير .pdf، هيتضاف لوحده.', en: 'Without .pdf; it is added for you.' },
    'run': { ar: 'ادمج الملفات', en: 'Merge files' },
    'reset': { ar: 'ابدأ من جديد', en: 'Start over' },
    'hint': {
      ar: 'مفيش رفع ولا انتظار: الدمج بيحصل على جهازك، فملف كبير ممكن ياخد ثانية أو ثانيتين.',
      en: 'No upload and no waiting: the merge runs on your device, so a large file may take a second or two.'
    },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.img2pdf': { ar: 'صور إلى PDF', en: 'Images to PDF' },
    'related.img2pdf.sub': { ar: 'حوّل صور الموبايل لمستند', en: 'Turn phone photos into a document' },
    'related.compress': { ar: 'ضغط الصور', en: 'Compress images' },
    'related.compress.sub': { ar: 'قلّل حجم الصورة بدون ما تخسرها', en: 'Make images smaller' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.contact': { ar: 'للتواصل:', en: 'Contact:' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
    'file.pages': { ar: 'صفحة', en: 'pages' },
    'file.pagesMany': { ar: 'صفحات', en: 'pages' },
    'thumb.failed': { ar: 'معاينة الصفحة الأولى مش متاحة', en: 'first-page preview unavailable' },
    'file.page1': { ar: 'صفحة واحدة', en: '1 page' },
    'file.up': { ar: 'حرّك لأعلى', en: 'Move up' },
    'file.down': { ar: 'حرّك لأسفل', en: 'Move down' },
    'file.remove': { ar: 'شيل الملف', en: 'Remove file' },
    'status.reading': { ar: 'بنجهّز الملفات…', en: 'Reading files…' },
    'status.working': { ar: 'بندمج…', en: 'Merging…' },
    'status.notpdf': { ar: 'الملف «{name}» مش PDF. اختار ملفات PDF بس.', en: '«{name}» is not a PDF. Pick PDF files only.' },
    'status.encrypted': {
      ar: 'الملف «{name}» محمي بكلمة سر. افتحه في أي قارئ PDF وشيل الحماية، وبعدين جرّب تاني.',
      en: '«{name}» is password-protected. Open it in a PDF reader, remove the protection, then try again.'
    },
    'status.broken': { ar: 'الملف «{name}» تالف أو مش مقروء. جرّب ملف تاني.', en: '«{name}» is damaged or unreadable. Try another file.' },
    'status.onefile': { ar: 'محتاج ملفين على الأقل عشان تعمل دمج.', en: 'You need at least two files to merge.' },
    'status.dupe': { ar: 'الملف «{name}» مضاف بالفعل.', en: '«{name}» is already in the list.' },
    'status.done': { ar: 'تم الدمج.', en: 'Merged.' },
    'status.loaded': { ar: '{files} ملفات · {pages} صفحة', en: '{files} files · {pages} pages' },
    'status.failed': { ar: 'حصلت مشكلة أثناء الدمج: {err}', en: 'Something went wrong while merging: {err}' },
    'status.memory': {
      ar: 'الملفات كبيرة على ذاكرة المتصفح. جرّب عدد أقل من الملفات أو دمج على الكمبيوتر.',
      en: 'The files are too big for browser memory. Try fewer files, or merge on a computer.'
    },
    'result.title': { ar: 'الملف جاهز', en: 'Your file is ready' },
    'result.summary': { ar: '{pages} صفحة · {size}', en: '{pages} pages · {size}' },
    'result.from': { ar: 'من {files} ملفات', en: 'from {files} files' },
    'result.download': { ar: 'نزّل الملف', en: 'Download the file' },
    'result.note': { ar: 'الملف اتعمل في متصفحك ولسه ما اتحفظش. اضغط التنزيل.', en: 'The file was built in your browser and is not saved yet. Press download.' },
    'result.bookmarks': { ar: '{n} علامة مرجعية اتنقلت.', en: '{n} bookmarks carried over.' }
  };

  T.init({ dict: DICT });

  var items = [];
  var busy = false;
  var drop = T.$('#drop');
  var input = T.$('#file');
  var list = T.$('#files');
  var opts = T.$('#opts');
  var shrink = T.$('#shrink');
  var runBtn = T.$('#run');
  var resetBtn = T.$('#reset');
  var outname = T.$('#outname');
  var lastBlob = null;

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function thumbKey(it) {
    return 'merge:' + it.file.name + ':' + it.file.size;
  }

  function markThumbFailed(cv, err) {
    cv.style.width = 'auto';
    cv.style.height = '44px';
    cv.setAttribute('title', T.t('thumb.failed'));
    cv.setAttribute('aria-label', T.t('thumb.failed'));
    var g = cv.getContext('2d');
    if (!g) return;
    cv.width = 68; cv.height = 88;
    g.fillStyle = '#f6f6f4';
    g.fillRect(0, 0, 68, 88);
    g.fillStyle = '#9a9a94';
    g.font = '600 34px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('?', 34, 56);
    if (window.console) console.warn('thumbnail failed', err && (err.message || err));
  }

  var thumbIO = null;
  function watchThumbs() {
    if (!window.ToolsThumbs) return;
    if (!thumbIO) {
      thumbIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          thumbIO.unobserve(en.target);
          var cv = en.target;
          var key = cv.getAttribute('data-k');
          var it = items.filter(function (x) { return thumbKey(x) === key; })[0];
          if (!it) return;
          it.file.arrayBuffer().then(function (ab) {
            return window.ToolsThumbs.render(key, new Uint8Array(ab), 0, cv, 68);
          }).then(function () {
            cv.style.width = 'auto';
            cv.style.height = '44px';
          }).catch(function (err) {
            markThumbFailed(cv, err);
          });
        });
      }, { rootMargin: '200px' });
    }
    Array.prototype.forEach.call(list.querySelectorAll('canvas.thumb'), function (cv) { thumbIO.observe(cv); });
  }

  function refresh() {
    list.innerHTML = '';
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'file';

      var idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(i + 1);

      var thumb = document.createElement('canvas');
      thumb.className = 'thumb';
      thumb.style.width = 'auto';
      thumb.style.height = '44px';
      thumb.style.flex = '0 0 auto';
      thumb.style.borderRadius = '4px';
      thumb.style.border = '1px solid var(--line)';
      thumb.setAttribute('aria-hidden', 'true');
      thumb.setAttribute('data-k', thumbKey(it));

      var meta = document.createElement('span');
      meta.className = 'meta';
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = it.file.name;
      name.title = it.file.name;
      var sub = document.createElement('span');
      sub.className = 'sub';
      var countLabel = it.pages === 1
        ? tr('file.page1')
        : it.pages + ' ' + tr(it.pages >= 3 && it.pages <= 10 ? 'file.pagesMany' : 'file.pages');
      sub.innerHTML = '<bdi style="white-space:nowrap">' + countLabel + '</bdi> · <bdi dir="ltr" style="white-space:nowrap">' + T.humanBytes(it.file.size) + '</bdi>';
      meta.appendChild(name);
      meta.appendChild(sub);

      var up = document.createElement('button');
      up.type = 'button'; up.className = 'icon-btn'; up.innerHTML = T.icon('up');
      up.setAttribute('aria-label', tr('file.up') + ' — ' + it.file.name);
      up.disabled = i === 0 || busy;
      up.addEventListener('click', function () { swap(i, i - 1); });

      var down = document.createElement('button');
      down.type = 'button'; down.className = 'icon-btn'; down.innerHTML = T.icon('down');
      down.setAttribute('aria-label', tr('file.down') + ' — ' + it.file.name);
      down.disabled = i === items.length - 1 || busy;
      down.addEventListener('click', function () { swap(i, i + 1); });

      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'icon-btn danger'; rm.innerHTML = T.icon('close');
      rm.setAttribute('aria-label', tr('file.remove') + ' — ' + it.file.name);
      rm.disabled = busy;
      rm.addEventListener('click', function () { items.splice(i, 1); lastBlob = null; T.clearResult(); refresh(); });

      li.appendChild(idx);
      li.appendChild(thumb);
      li.appendChild(meta);
      li.appendChild(up);
      li.appendChild(down);
      li.appendChild(rm);
      list.appendChild(li);
    });

    watchThumbs();
    var n = items.length;
    opts.hidden = n === 0;
    runBtn.disabled = n < 2 || busy;
    resetBtn.hidden = n === 0;
    if (n === 0) T.status('', '');
  }

  function swap(a, b) {
    var tmp = items[a];
    items[a] = items[b];
    items[b] = tmp;
    refresh();
  }

  function addFiles(files) {
    if (busy) return;
    var pdfs = [];
    files.forEach(function (f) {
      var isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
      if (!isPdf) { T.status('warn', tr('status.notpdf', { name: f.name })); return; }
      if (items.some(function (it) { return it.file.name === f.name && it.file.size === f.size; })) {
        T.status('info', tr('status.dupe', { name: f.name }));
        return;
      }
      pdfs.push(f);
    });
    if (!pdfs.length) return;

    T.status('info', tr('status.reading'));
    var problems = [];
    var chain = Promise.resolve();
    pdfs.forEach(function (f) {
      chain = chain.then(function () {
        return T.readArrayBuffer(f).then(function (buf) {
          return PDFLib.PDFDocument.load(buf, { updateMetadata: false }).then(function (doc) {
            items.push({ file: f, buf: buf, pages: doc.getPageCount() });
          });
        }).catch(function (err) {
          var msg = String(err && (err.message || err));
          if (/encrypt/i.test(msg)) problems.push(tr('status.encrypted', { name: f.name }));
          else problems.push(tr('status.broken', { name: f.name }));
        });
      });
    });
    chain.then(function () {
      refresh();
      if (problems.length) T.status('warn', problems.join(' '));
      else if (items.length) T.status('ok', tr('status.loaded', { files: items.length, pages: items.reduce(function (n, it) { return n + it.pages; }, 0) }));
    });
  }

  T.dropzone(drop, input, addFiles);

  async function mergeAll() {
    if (items.length < 2) { T.status('warn', tr('status.onefile')); return; }
    busy = true; lastBlob = null;
    T.clearResult();
    refresh();
    T.status('info', tr('status.working'));
    T.progress(0);

    try {
      var out = await PDFLib.PDFDocument.create();
      var outlineState = {};
      var bookmarks = 0;
      var done = 0;
      for (var i = 0; i < items.length; i++) {
        var src = await PDFLib.PDFDocument.load(items[i].buf, { updateMetadata: false });
        var map = new Map();
        var pairs = [];
        var pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach(function (p, k) {
          map.set(src.getPage(k).ref.toString(), p.ref);
          pairs.push([src.getPage(k), p]);
          out.addPage(p);
        });
        if (window.PDFOutline) {
          try {
            bookmarks += window.PDFOutline.copyInto(src, out, map, outlineState);
            window.PDFOutline.remapLinks(src, out, pairs, map);
          } catch (e) { /* a broken outline must not break the merge */ }
        }
        done++;
        T.progress(done / items.length);
      }
      var bytes = await out.save({ useObjectStreams: true });
      if (shrink.checked) {
        T.status('info', tr('status.shrinking'));
        try {
          var shrunk = await window.PDFCompress.images(bytes, 0.7, function (i, n) { T.progress(i / n); });
          if (shrunk && !shrunk.empty) bytes = shrunk.bytes;
        } catch (e) { /* keep the uncompressed result rather than failing the merge */ }
        T.progress(null);
      }
      var blob = new Blob([bytes], { type: 'application/pdf' });
      lastBlob = blob;
      var total = out.getPageCount();
      var raw = (outname.value || 'merged').replace(/\.pdf$/i, '').trim();
      var base = raw ? T.safeName(raw) : 'merged';
      var filename = base + '.pdf';
      T.progress(null);
      T.status('ok', tr('status.done'));
      T.result(
        '<h2>' + tr('result.title') + '</h2>' +
        '<p class="big">' + filename + ' — ' + tr('result.summary', { pages: total, size: T.humanBytes(blob.size) }) + '<br><span class="sub">' + tr('result.from', { files: items.length }) + '</span></p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>' +
        (bookmarks ? '<p class="hint">' + tr('result.bookmarks', { n: bookmarks }) + '</p>' : '') +
        '<p class="hint">' + tr('result.note') + '</p>'
      );
      T.$('#dl').addEventListener('click', function () { T.download(blob, filename); });
    } catch (err) {
      T.progress(null);
      var msg = String(err && (err.message || err));
      if (/memory|allocation/i.test(msg)) T.status('err', tr('status.memory'));
      else T.status('err', tr('status.failed', { err: msg }));
    } finally {
      busy = false;
      refresh();
    }
  }

  runBtn.addEventListener('click', mergeAll);
  resetBtn.addEventListener('click', function () {
    items = []; lastBlob = null;
    T.clearResult(); T.progress(null); refresh();
  });

  document.addEventListener('langchange', refresh);
  refresh();
})();
