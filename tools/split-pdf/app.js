/* Split PDF — pick pages, rotate them, download one file or a ZIP. Runs in the browser. */
(function () {
  'use strict';
  var T = window.Tools, PDFLib = window.PDFLib;

  var DICT = {
    'meta.title': { ar: 'تقسيم PDF واستخراج صفحات — مجانًا وبدون رفع', en: 'Split PDF and extract pages — free, no upload' },
    'meta.description': { ar: 'اختار صفحات من ملف PDF واستخرجها في ملف جديد، أو قسّم الملف لملف لكل صفحة، أو لنطاقات. كله في متصفحك.', en: 'Pick pages from a PDF and extract them, split into one file per page, or into chunks. All in your browser.' },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'head.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'h1': { ar: 'تقسيم PDF واستخراج صفحات', en: 'Split PDF and extract pages' },
    'lede': { ar: 'اختار الصفحات اللي محتاجها واستخرجها في ملف جديد، أو قسّم الملف لملف لكل صفحة، أو لنطاقات بعدد تحدده. الملف ما بيترفعش على أي سيرفر.', en: 'Pick the pages you need and pull them into a new file, split into one file per page, or into chunks. Nothing is uploaded.' },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.rotate': { ar: 'تدوير الصفحات', en: 'Rotate pages' },
    'chip.zip': { ar: 'تنزيل الكل في ZIP', en: 'Download all as ZIP' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'tool.heading': { ar: 'أداة التقسيم', en: 'Split tool' },
    'drop.title': { ar: 'اسحب ملف PDF هنا', en: 'Drop a PDF here' },
    'drop.sub': { ar: 'أو اضغط لاختيار ملف واحد', en: 'or click to pick one file' },
    'drop.pick': { ar: 'اختار ملف', en: 'Choose a file' },
    'bar.all': { ar: 'اختار الكل', en: 'Select all' },
    'bar.none': { ar: 'امسح الاختيار', en: 'Clear selection' },
    'bar.apply': { ar: 'طبّق النطاق', en: 'Apply range' },
    'bar.range': { ar: 'نطاق الصفحات', en: 'Page range' },
    'opt.mode': { ar: 'طريقة التقسيم', en: 'Split mode' },
    'opt.mode.single': { ar: 'ملف واحد بالصفحات المختارة', en: 'One file with the selected pages' },
    'opt.mode.each': { ar: 'ملف لكل صفحة (ZIP)', en: 'One file per page (ZIP)' },
    'opt.mode.chunks': { ar: 'نطاقات بعدد صفحات محدد (ZIP)', en: 'Chunks of a set size (ZIP)' },
    'opt.chunk': { ar: 'عدد الصفحات في كل ملف', en: 'Pages per file' },
    'opt.name': { ar: 'اسم الملف الناتج', en: 'Output file name' },
    'opt.shrink': { ar: 'اضغط الصور في الناتج (ملف أصغر، جودة أقل)', en: 'Compress the images in the result (smaller file, lower quality)' },
    'status.shrinking': { ar: 'بنضغط الصور…', en: 'Compressing the images…' },
    'opt.name.hint': { ar: 'في وضع ZIP، الاسم بيتضاف قبله رقم الجزء.', en: 'In ZIP mode the part number is added to the name.' },
    'run': { ar: 'قسّم الملف', en: 'Split the file' },
    'reset': { ar: 'ابدأ من جديد', en: 'Start over' },
    'hint': { ar: 'الصفحات بتتنقل كما هي بدون إعادة ضغط. لو الملف فيه نماذج أو روابط، دول مش بيتنقلوا للنسخة الجديدة.', en: 'Pages are copied without recompression. Form fields and links from the source do not carry over.' },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.merge': { ar: 'دمج ملفات PDF', en: 'Merge PDF' },
    'related.merge.sub': { ar: 'اجمع أكتر من PDF في ملف واحد', en: 'Join several PDFs into one' },
    'related.resize': { ar: 'تغيير مقاس الصورة', en: 'Resize image' },
    'related.resize.sub': { ar: 'قص وتحويل صيغة بمقاسات جاهزة', en: 'Crop and convert with presets' },
    'related.img2pdf': { ar: 'صور إلى PDF', en: 'Images to PDF' },
    'related.img2pdf.sub': { ar: 'حوّل صور الموبايل لمستند', en: 'Turn phone photos into a document' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.contact': { ar: 'للتواصل:', en: 'Contact:' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
    'info.file': { ar: '{name} · {pages} صفحة · {size}', en: '{name} · {pages} pages · {size}' },
    'info.none': { ar: 'مفيش صفحات مختارة.', en: 'No pages selected.' },
    'info.count': { ar: 'مختار {n} من {total}', en: '{n} of {total} selected' },
    'unit.pages': { ar: 'صفحة', en: 'pages' },
    'page.rot': { ar: 'دوّر', en: 'Rotate' },
    'status.reading': { ar: 'بنفتح الملف…', en: 'Opening the file…' },
    'status.working': { ar: 'بنقسّم…', en: 'Splitting…' },
    'status.encrypted': { ar: 'الملف محمي بكلمة سر. افتحه في قارئ PDF وشيل الحماية، وبعدين جرّب تاني.', en: 'The file is password-protected. Remove the protection in a PDF reader, then try again.' },
    'status.broken': { ar: 'الملف تالف أو مش PDF صالح.', en: 'The file is damaged or not a valid PDF.' },
    'status.noselect': { ar: 'اختار صفحة واحدة على الأقل.', en: 'Select at least one page.' },
    'status.done': { ar: 'تم.', en: 'Done.' },
    'status.rangeout': { ar: 'الملف فيه {n} صفحة بس. الصفحات دي مش موجودة فاتخطّت: {list}.', en: 'This file has only {n} pages, so these pages do not exist and were skipped: {list}.' },
    'status.badrange': { ar: 'النطاق مش مفهوم. اكتب زي 1-3, 5, 8-10.', en: 'That range is not clear. Try 1-3, 5, 8-10.' },
    'status.failed': { ar: 'حصلت مشكلة: {err}', en: 'Something went wrong: {err}' },
    'result.title': { ar: 'الملف جاهز', en: 'Your file is ready' },
    'result.summary': { ar: '{pages} صفحة · {size}', en: '{pages} pages · {size}' },
    'result.zip': { ar: '{files} ملف · {size}', en: '{files} files · {size}' },
    'result.download': { ar: 'نزّل', en: 'Download' },
    'result.downloadZip': { ar: 'نزّل الـZIP', en: 'Download the ZIP' }
  };

  T.init({ dict: DICT });

  var buf = null, pages = [], sel = {}, rot = {}, busy = false;
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel'), grid = T.$('#grid');
  var info = T.$('#fileinfo'), modeSel = T.$('#mode'), chunkField = T.$('#f-chunk'), chunk = T.$('#chunk');
  var outname = T.$('#outname'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var shrink = T.$('#shrink');

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function cm(w, h) {
    var a = Math.round(w * 0.0352778 * 10) / 10, b = Math.round(h * 0.0352778 * 10) / 10;
    return a + ' × ' + b + ' سم';
  }

  function selectedList() {
    return pages.filter(function (p) { return sel[p.i]; }).map(function (p) { return p.i; });
  }

  function refreshInfo() {
    var n = selectedList().length;
    info.innerHTML = '<bdi>' + (pages.name || '') + '</bdi><br>' +
      '<bdi>' + pages.length + ' ' + T.t('unit.pages') + ' · ' + T.humanBytes(pages.bytes || 0) + '</bdi> · ' +
      (n ? tr('info.count', { n: n, total: pages.length }) : tr('info.none'));
    runBtn.disabled = n === 0 || busy;
  }

  var io = null;
  function watchThumbs() {
    if (!window.ToolsThumbs) return;
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          var li = en.target;
          var cv = li.querySelector('canvas');
          if (!cv || !buf) return;
          window.ToolsThumbs.render('split', new Uint8Array(buf), Number(li.getAttribute('data-i')), cv, 150)
            .catch(function (err) {
              cv.width = 90; cv.height = 120;
              var g = cv.getContext('2d');
              if (g) {
                g.fillStyle = '#f6f6f4'; g.fillRect(0, 0, 90, 120);
                g.fillStyle = '#9a9a94'; g.font = '600 34px system-ui, sans-serif'; g.textAlign = 'center';
                g.fillText('?', 45, 74);
              }
              cv.setAttribute('title', T.t('thumb.failed'));
              if (window.console) console.warn('split thumbnail failed', err && (err.message || err));
            });
        });
      }, { rootMargin: '300px' });
    }
    Array.prototype.forEach.call(grid.children, function (li) { io.observe(li); });
  }

  function render() {
    grid.innerHTML = '';
    pages.forEach(function (p) {
      var li = document.createElement('li');
      li.className = 'pcard';
      li.setAttribute('data-on', sel[p.i] ? '1' : '0');
      li.setAttribute('role', 'checkbox');
      li.setAttribute('aria-checked', sel[p.i] ? 'true' : 'false');
      li.tabIndex = 0;

      var th = document.createElement('span'); th.className = 'th';
      var cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
      th.appendChild(cv);
      li.setAttribute('data-i', String(p.i));
      var tick = document.createElement('span'); tick.className = 'tick'; tick.innerHTML = T.icon('check');
      var n = document.createElement('span'); n.className = 'n'; n.textContent = String(p.i + 1);
      var sz = document.createElement('span'); sz.className = 'sz';
      sz.textContent = cm(p.w, p.h) + (rot[p.i] ? ' · ' + rot[p.i] + '°' : '');

      var ops = document.createElement('span'); ops.className = 'ops';
      var rb = document.createElement('button');
      rb.type = 'button'; rb.innerHTML = T.icon('rotate') + ' ' + tr('page.rot');
      rb.setAttribute('aria-label', tr('page.rot') + ' ' + (p.i + 1));
      rb.addEventListener('click', function (e) {
        e.stopPropagation();
        rot[p.i] = ((rot[p.i] || 0) + 90) % 360;
        render();
      });
      ops.appendChild(rb);

      function toggle() {
        sel[p.i] = !sel[p.i];
        li.setAttribute('data-on', sel[p.i] ? '1' : '0');
        li.setAttribute('aria-checked', sel[p.i] ? 'true' : 'false');
        refreshInfo();
      }
      li.addEventListener('click', toggle);
      li.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      });

      li.appendChild(th);
      li.appendChild(tick); li.appendChild(n); li.appendChild(sz); li.appendChild(ops);
      grid.appendChild(li);
    });
    watchThumbs();
    refreshInfo();
  }

  function loadFile(file) {
    if (busy) return;
    T.status('info', tr('status.reading'));
    T.clearResult();
    T.readArrayBuffer(file).then(function (b) {
      return PDFLib.PDFDocument.load(b, { updateMetadata: false }).then(function (doc) {
        buf = b;
        pages = doc.getPages().map(function (pg, i) {
          var s = pg.getSize();
          var r = (pg.getRotation() && pg.getRotation().angle) || 0;
          return { i: i, w: s.width, h: s.height, base: r };
        });
        pages.name = file.name;
        pages.bytes = file.size;
        sel = {}; rot = {};
        pages.forEach(function (p) { sel[p.i] = true; });
        panel.hidden = false;
        render();
        T.status('ok', tr('info.count', { n: pages.length, total: pages.length }));
      });
    }).catch(function (err) {
      var m = String(err && (err.message || err));
      panel.hidden = true;
      T.status('err', /encrypt/i.test(m) ? tr('status.encrypted') : tr('status.broken'));
    });
  }

  T.dropzone(drop, input, function (files) { loadFile(files[0]); });

  T.$('#all').addEventListener('click', function () { pages.forEach(function (p) { sel[p.i] = true; }); render(); });
  T.$('#none').addEventListener('click', function () { sel = {}; render(); });
  T.$('#apply').addEventListener('click', function () {
    var raw = T.$('#range').value.trim();
    if (!raw) return;
    var want = {};
    var ok = true;
    raw.split(/[,،]/).forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = /^(\d+)\s*-\s*(\d+)$/.exec(part);
      if (m) {
        var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
        if (a > b) { var t = a; a = b; b = t; }
        for (var i = a; i <= b; i++) want[i - 1] = true;
      } else if (/^\d+$/.test(part)) {
        want[parseInt(part, 10) - 1] = true;
      } else ok = false;
    });
    if (!ok) { T.status('warn', tr('status.badrange')); return; }
    var asked = Object.keys(want).map(Number).sort(function (a, b) { return a - b; });
    var missing = asked.filter(function (n) { return n < 0 || n >= pages.length; })
      .map(function (n) { return n + 1; });
    sel = {};
    pages.forEach(function (p) { if (want[p.i]) sel[p.i] = true; });
    render();
    if (missing.length) {
      T.status('warn', tr('status.rangeout', { n: pages.length, list: compressNums(missing) }));
    } else if (!Object.keys(sel).length) {
      T.status('warn', tr('status.badrange'));
    }
  });
  modeSel.addEventListener('change', function () { chunkField.hidden = modeSel.value !== 'chunks'; });

  /* 3,4,5,9,10 -> "3-5, 9-10" */
  function compressNums(nums) {
    var out = [], i = 0;
    while (i < nums.length) {
      var a = nums[i], b = a;
      while (i + 1 < nums.length && nums[i + 1] === b + 1) { i++; b = nums[i]; }
      out.push(a === b ? String(a) : a + '-' + b);
      i++;
    }
    return out.join(', ');
  }

  async function buildOne(indices) {
    var out = await PDFLib.PDFDocument.create();
    var src = await PDFLib.PDFDocument.load(buf, { updateMetadata: false });
    var copied = await out.copyPages(src, indices);
    var map = new Map();
    var pairs = [];
    copied.forEach(function (pg, k) {
      var extra = rot[indices[k]] || 0;
      var base = pages[indices[k]].base || 0;
      pg.setRotation(PDFLib.degrees(((base + extra) % 360 + 360) % 360));
      out.addPage(pg);
      map.set(src.getPage(indices[k]).ref.toString(), pg.ref);
      pairs.push([src.getPage(indices[k]), pg]);
    });
    if (window.PDFOutline) {
      try {
        window.PDFOutline.copyInto(src, out, map, {}, { dropUnmapped: true });
        window.PDFOutline.remapLinks(src, out, pairs, map, { dropUnmapped: true });
      } catch (e) { /* a broken outline must not break the split */ }
    }
    return out.save({ useObjectStreams: true });
  }

  async function run() {
    var idx = selectedList();
    if (!idx.length) { T.status('warn', tr('status.noselect')); return; }
    busy = true; runBtn.disabled = true;
    T.clearResult(); T.status('info', tr('status.working')); T.progress(0);
    var base = (outname.value || 'pages').replace(/\.pdf$/i, '').trim() || 'pages';
    try {
      if (modeSel.value === 'single') {
        var bytes = await buildOne(idx);
        if (shrink.checked) {
          T.status('info', tr('status.shrinking'));
          try {
            var shrunk = await window.PDFCompress.images(bytes, 0.7, function (i, n) { T.progress(i / n); });
            if (shrunk && !shrunk.empty) bytes = shrunk.bytes;
          } catch (e) {}
        }
        T.progress(null);
        var blob = new Blob([bytes], { type: 'application/pdf' });
        var fn = base + '.pdf';
        T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + fn + ' — ' + tr('result.summary', { pages: idx.length, size: T.humanBytes(blob.size) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
        T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
      } else {
        var groups = [];
        if (modeSel.value === 'each') {
          idx.forEach(function (i) { groups.push([i]); });
        } else {
          var size = Math.max(1, parseInt(chunk.value, 10) || 10);
          for (var i = 0; i < idx.length; i += size) groups.push(idx.slice(i, i + size));
        }
        var files = [];
        for (var g = 0; g < groups.length; g++) {
          var b2 = await buildOne(groups[g]);
          if (shrink.checked) {
            try {
              var sh = await window.PDFCompress.images(b2, 0.7, null);
              if (sh && !sh.empty) b2 = sh.bytes;
            } catch (e) {}
          }
          var name = modeSel.value === 'each'
            ? base + '-p' + (groups[g][0] + 1) + '.pdf'
            : base + '-' + (g + 1) + '.pdf';
          files.push({ name: name, data: new Uint8Array(b2) });
          T.progress((g + 1) / groups.length);
        }
        var zip = T.zip(files);
        T.progress(null); T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + base + '.zip — ' + tr('result.zip', { files: files.length, size: T.humanBytes(zip.size) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dlz">' + tr('result.downloadZip') + '</button></div>');
        T.$('#dlz').addEventListener('click', function () { T.download(zip, base + '.zip'); });
      }
    } catch (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    } finally {
      busy = false; runBtn.disabled = selectedList().length === 0;
    }
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    buf = null; pages = []; sel = {}; rot = {};
    panel.hidden = true; T.clearResult(); T.progress(null); T.status('', '');
    input.value = '';
  });
  document.addEventListener('langchange', function () { if (pages.length) render(); });
})();
