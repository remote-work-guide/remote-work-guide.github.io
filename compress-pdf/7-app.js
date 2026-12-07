/* Compress PDF — re-encode the images inside a PDF, or rasterize scanned pages.
   Everything runs in the browser; nothing is uploaded. */
(function () {
  'use strict';
  var T = window.Tools, PDFLib = window.PDFLib;

  var DICT = {
    'meta.title': { ar: 'ضغط PDF وتقليل حجم الملف — مجانًا وبدون رفع', en: 'Compress a PDF — free, no upload' },
    'meta.description': { ar: 'قلّل حجم ملف PDF في متصفحك: إعادة ترميز الصور بجودة أقل، أو ضغط أقوى للملفات الممسوحة. الحجم قبل وبعد، والملف ما بيترفعش.', en: 'Shrink a PDF in your browser: re-encode the images at a lower quality, or rasterize scanned pages. You see the size before and after, and nothing is uploaded.' },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'head.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'h1': { ar: 'ضغط PDF وتقليل حجم الملف', en: 'Compress a PDF' },
    'lede': { ar: 'قلّل حجم ملف PDF جوه متصفحك: بنعيد ترميز الصور اللي جوه الملف بجودة أقل، أو نحوّل الصفحات لصور مضغوطة لو الملف ممسوح ضوئيًا. بتشوف الحجم قبل وبعد، والملف ما بيطلعش من جهازك.', en: 'Shrink a PDF inside your browser: the images inside the file are re-encoded at a lower quality, or each page is turned into a compressed image for scanned files. You see the size before and after, and the file never leaves your device.' },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.beforeafter': { ar: 'الحجم قبل وبعد', en: 'Size before and after' },
    'chip.keep': { ar: 'النص يفضل قابل للتحديد', en: 'Text stays selectable' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'tool.heading': { ar: 'أداة ضغط PDF', en: 'Compress tool' },
    'drop.title': { ar: 'اسحب ملف PDF هنا', en: 'Drop a PDF here' },
    'drop.sub': { ar: 'أو اضغط لاختيار ملف واحد', en: 'or click to pick one file' },
    'drop.pick': { ar: 'اختار ملف', en: 'Choose a file' },
    'opt.mode': { ar: 'طريقة الضغط', en: 'Compression method' },
    'opt.mode.images': { ar: 'إعادة ترميز الصور (النص يفضل قابل للتحديد)', en: 'Re-encode the images (text stays selectable)' },
    'opt.mode.raster': { ar: 'ضغط أقوى للملفات الممسوحة (النص مبقاش قابل للتحديد)', en: 'Stronger compression for scans (text stops being selectable)' },
    'opt.quality': { ar: 'مستوى الضغط', en: 'Compression level' },
    'opt.q.low': { ar: 'خفيف: أصغر حجم', en: 'Light: smallest file' },
    'opt.q.mid': { ar: 'متوازن', en: 'Balanced' },
    'opt.q.high': { ar: 'جودة أعلى', en: 'Higher quality' },
    'opt.name': { ar: 'اسم الملف الناتج', en: 'Output file name' },
    'run': { ar: 'اضغط الملف', en: 'Compress the file' },
    'reset': { ar: 'ابدأ من جديد', en: 'Start over' },
    'hint': { ar: 'الضغط في المتصفح بيعيد ترميز الصور، فهو ضغط بفقدان. في وضع المسح الضوئي الصفحة بتتحوّل لصورة، فالنص مبقاش قابل للتحديد ولا للبحث.', en: 'Compression in the browser re-encodes images, so it is lossy. In scan mode each page becomes an image, so the text stops being selectable or searchable.' },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.merge': { ar: 'دمج ملفات PDF', en: 'Merge PDF' },
    'related.merge.sub': { ar: 'اجمع أكتر من PDF في ملف واحد', en: 'Join several PDFs into one' },
    'related.split': { ar: 'تقسيم PDF', en: 'Split PDF' },
    'related.split.sub': { ar: 'استخرج صفحات أو قسّم الملف', en: 'Extract pages or split the file' },
    'related.cimg': { ar: 'ضغط الصور', en: 'Compress images' },
    'related.cimg.sub': { ar: 'حجم أصغر بجودة تختارها', en: 'Smaller files, quality you choose' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
    'unit.pages': { ar: 'صفحة', en: 'pages' },
    'info.file': { ar: '{pages} صفحة · {size}', en: '{pages} pages · {size}' },
    'status.reading': { ar: 'بنفتح الملف…', en: 'Opening the file…' },
    'status.working': { ar: 'بنضغط…', en: 'Compressing…' },
    'status.encrypted': { ar: 'الملف محمي بكلمة سر. افتحه في قارئ PDF وشيل الحماية، وبعدين جرّب تاني.', en: 'The file is password-protected. Remove the protection in a PDF reader, then try again.' },
    'status.broken': { ar: 'الملف تالف أو مش PDF صالح.', en: 'The file is damaged or not a valid PDF.' },
    'status.done': { ar: 'تم.', en: 'Done.' },
    'status.failed': { ar: 'حصلت مشكلة: {err}', en: 'Something went wrong: {err}' },
    'status.noimages': { ar: 'مفيش صور JPEG في الملف ده نقدر نعيد ترميزها. جرّب وضع «ضغط أقوى للملفات الممسوحة».', en: 'There are no JPEG images in this file for us to re-encode. Try "stronger compression for scans".' },
    'result.title': { ar: 'الملف جاهز', en: 'Your file is ready' },
    'result.before': { ar: 'قبل', en: 'Before' },
    'result.after': { ar: 'بعد', en: 'After' },
    'result.saved': { ar: 'أصغر بـ <bdi>{pct}%</bdi>', en: '{pct}% smaller' },
    'result.nosave': { ar: 'مفيش مكسب في الحجم في الملف ده، فالأفضل تسيبه زي ما هو.', en: 'This file did not get smaller, so it is better left as it is.' },
    'result.images': { ar: 'اتعاد ترميز {n} صورة من {total}.', en: '{n} of {total} images re-encoded.' },
    'result.download': { ar: 'نزّل الملف', en: 'Download the file' },
    'result.downloadOriginal': { ar: 'نزّل الأصلي', en: 'Download the original' }
  };

  T.init({ dict: DICT });

  var srcBytes = null, srcName = '', srcPages = 0, busy = false;
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel'), info = T.$('#fileinfo');
  var modeSel = T.$('#mode'), quality = T.$('#quality'), outname = T.$('#outname');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset');

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function baseName(n) {
    return String(n || 'file').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '-');
  }

  /* ---------------- reading the file ---------------- */
  function loadFile(file) {
    if (!file) return;
    T.clearResult();
    T.progress(null);
    T.status('info', tr('status.reading'));
    T.readArrayBuffer(file).then(function (buf) {
      srcBytes = new Uint8Array(buf);
      srcName = file.name || 'file.pdf';
      return PDFLib.PDFDocument.load(srcBytes.slice(), { updateMetadata: false });
    }).then(function (doc) {
      srcPages = doc.getPageCount();
      info.innerHTML = '<bdi>' + esc(srcName) + '</bdi><br>' +
        '<bdi>' + tr('info.file', { pages: srcPages, size: T.humanBytes(srcBytes.length) }) + '</bdi>';
      outname.value = baseName(srcName) + '-compressed';
      panel.hidden = false;
      runBtn.disabled = false;
      T.status('', '');
    }).catch(function (err) {
      var m = String(err && (err.message || err));
      T.status('err', /encrypt/i.test(m) ? tr('status.encrypted') : tr('status.broken'));
      srcBytes = null;
    });
  }

  /* ---------------- method 1: re-encode the images inside the PDF ---------------- */
  function compressImages(bytes, q, onStep) {
    return window.PDFCompress.images(bytes, q, onStep);
  }

  /* ---------------- method 2: rasterize each page ---------------- */
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = '../vendor/pdf.min.js';
      s.onload = function () {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = '../vendor/pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      s.onerror = function () { reject(new Error('pdf.js failed to load')); };
      document.head.appendChild(s);
    });
  }

  function rasterize(bytes, q, onStep) {
    return loadPdfJs().then(function (pdfjs) {
      var task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false });
      return task.promise.then(function (pdf) {
        return PDFLib.PDFDocument.create().then(function (out) {
          var pageNo = 0;
          function next() {
            if (pageNo >= pdf.numPages) {
              return out.save({ useObjectStreams: true, addDefaultPage: false }).then(function (res) {
                return { bytes: res, images: pdf.numPages, total: pdf.numPages, raster: true };
              });
            }
            var n = ++pageNo;
            onStep(n, pdf.numPages);
            return pdf.getPage(n).then(function (page) {
              var base = page.getViewport({ scale: 1 });
              /* 1.6x on a phone-sized screen keeps small print readable without
                 turning a 30-page scan into a memory problem. */
              var scale = Math.min(2, Math.max(1, 1400 / Math.max(base.width, base.height)) * 1.4);
              var vp = page.getViewport({ scale: scale });
              var c = document.createElement('canvas');
              c.width = Math.round(vp.width);
              c.height = Math.round(vp.height);
              var g = c.getContext('2d');
              g.fillStyle = '#fff';
              g.fillRect(0, 0, c.width, c.height);
              return page.render({ canvasContext: g, viewport: vp }).promise.then(function () {
                return new Promise(function (res) { c.toBlob(res, 'image/jpeg', q); });
              }).then(function (blob) {
                return blob.arrayBuffer();
              }).then(function (ab) {
                return out.embedJpg(new Uint8Array(ab));
              }).then(function (jpg) {
                var p = out.addPage([base.width, base.height]);
                p.drawImage(jpg, { x: 0, y: 0, width: base.width, height: base.height });
                return next();
              });
            });
          }
          return next();
        });
      });
    });
  }

  /* ---------------- result ---------------- */
  function showResult(outBytes, before, meta) {
    var after = outBytes.length;
    var pct = before > 0 ? Math.round((1 - after / before) * 100) : 0;
    var smaller = after < before * 0.98;
    var name = (outname.value.trim() || 'compressed') + '.pdf';
    var html = '<h2>' + tr('result.title') + '</h2>' +
      '<div class="cmp-box">' +
        '<div><div class="k">' + tr('result.before') + '</div><div class="v">' + T.humanBytes(before) + '</div></div>' +
        '<div class="arrow">' + T.icon('arrow') + '</div>' +
        '<div><div class="k">' + tr('result.after') + '</div><div class="v ' + (smaller ? 'good' : 'bad') + '">' + T.humanBytes(after) + '</div></div>' +
      '</div>';
    if (smaller) {
      html += '<p class="big">' + tr('result.saved', { pct: pct }) + '</p>';
    } else {
      html += '<p class="big">' + tr('result.nosave') + '</p>';
    }
    if (!meta.raster) html += '<p class="hint">' + tr('result.images', { n: meta.images, total: meta.total }) + '</p>';
    html += '<div class="row">';
    if (smaller) html += '<button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button>';
    html += '<button class="btn btn-ghost" type="button" id="dl0">' + tr('result.downloadOriginal') + '</button></div>';
    T.result(html);
    var blob = new Blob([outBytes], { type: 'application/pdf' });
    var dl = T.$('#dl');
    if (dl) dl.addEventListener('click', function () { T.download(blob, name); });
    T.$('#dl0').addEventListener('click', function () {
      T.download(new Blob([srcBytes], { type: 'application/pdf' }), srcName);
    });
  }

  /* ---------------- wiring ---------------- */
  T.dropzone(drop, input, function (files) { loadFile(files[0]); });

  runBtn.addEventListener('click', function () {
    if (busy || !srcBytes) return;
    busy = true;
    runBtn.disabled = true;
    T.clearResult();
    T.status('info', tr('status.working'));
    T.progress(0);
    var q = parseFloat(quality.value) || 0.7;
    var before = srcBytes.length;
    var work = modeSel.value === 'raster'
      ? rasterize(srcBytes, q, function (i, n) { T.progress(i / n); })
      : compressImages(srcBytes.slice(), q, function (i, n) { T.progress(i / n); });

    work.then(function (res) {
      T.progress(null);
      busy = false;
      runBtn.disabled = false;
      if (res && res.empty) { T.status('warn', tr('status.noimages')); return; }
      T.status('ok', tr('status.done'));
      showResult(res.bytes, before, res);
    }).catch(function (err) {
      T.progress(null);
      busy = false;
      runBtn.disabled = false;
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    });
  });

  resetBtn.addEventListener('click', function () {
    srcBytes = null; srcName = ''; srcPages = 0;
    input.value = '';
    panel.hidden = true;
    T.clearResult(); T.progress(null); T.status('', '');
  });

  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
