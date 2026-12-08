/* Images to PDF — built in the browser with pdf-lib, no upload. */
(function () {
  'use strict';
  var T = window.Tools;
  var PDFLib = window.PDFLib;

  var DICT = {
    'meta.title': { ar: 'تحويل الصور إلى PDF أونلاين مجانًا — بدون رفع الصور', en: 'Images to PDF free — no upload, runs in your browser' },
    'meta.description': {
      ar: 'حوّل صور JPG وPNG وWebP إلى ملف PDF واحد في متصفحك. رتّب الصور، اختار مقاس الصفحة والهامش، ونزّل الملف. مفيش رفع ولا تسجيل ولا علامة مائية.',
      en: 'Turn JPG, PNG and WebP images into one PDF in your browser. Reorder, pick the page size and margin, download. No upload, no sign-up, no watermark.'
    },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'head.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'h1': { ar: 'تحويل الصور إلى PDF', en: 'Convert images to PDF' },
    'lede': {
      ar: 'حوّل صور الموبايل أو الكمبيوتر لملف PDF واحد: رتّب الصور، اختار مقاس الصفحة، ونزّل الملف. كله بيحصل في متصفحك، والصور ما بتترفعش على أي سيرفر.',
      en: 'Turn phone or computer images into one PDF: reorder them, choose a page size, download. Everything happens in your browser and nothing is uploaded.'
    },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.noaccount': { ar: 'بدون تسجيل', en: 'No sign-up' },
    'chip.quality': { ar: 'جودة الصورة كما هي', en: 'Original image quality' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'tool.heading': { ar: 'أداة التحويل', en: 'Converter' },
    'drop.title': { ar: 'اسحب الصور هنا', en: 'Drop images here' },
    'drop.sub': { ar: 'أو اضغط لاختيار الصور — JPG وPNG وWebP', en: 'or click to pick images — JPG, PNG, WebP' },
    'drop.pick': { ar: 'اختار صور', en: 'Choose images' },
    'opt.size': { ar: 'مقاس الصفحة', en: 'Page size' },
    'opt.size.a4': { ar: 'A4 (21 × 29.7 سم)', en: 'A4 (21 × 29.7 cm)' },
    'opt.size.letter': { ar: 'Letter (8.5 × 11 بوصة)', en: 'Letter (8.5 × 11 in)' },
    'opt.size.fit': { ar: 'بمقاس الصورة', en: "The image's own size" },
    'opt.orient': { ar: 'اتجاه الصفحة', en: 'Page orientation' },
    'opt.orient.auto': { ar: 'تلقائي (حسب الصورة)', en: 'Automatic (follows the image)' },
    'opt.orient.portrait': { ar: 'طولي', en: 'Portrait' },
    'opt.orient.landscape': { ar: 'عرضي', en: 'Landscape' },
    'opt.margin': { ar: 'الهامش', en: 'Margin' },
    'opt.margin.none': { ar: 'بدون هامش', en: 'No margin' },
    'opt.margin.small': { ar: 'صغير', en: 'Small' },
    'opt.margin.medium': { ar: 'متوسط', en: 'Medium' },
    'opt.name': { ar: 'اسم الملف الناتج', en: 'Output file name' },
    'opt.name.hint': { ar: 'من غير .pdf، هيتضاف لوحده.', en: 'Without .pdf; it is added for you.' },
    'run': { ar: 'حوّل إلى PDF', en: 'Convert to PDF' },
    'reset': { ar: 'ابدأ من جديد', en: 'Start over' },
    'hint': {
      ar: 'صورة واحدة على الأقل. الصور بتتضمن بجودتها الأصلية، فحجم الملف قريب من مجموع أحجام الصور.',
      en: 'At least one image. Images keep their original quality, so the file is about the size of the images together.'
    },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.merge': { ar: 'دمج ملفات PDF', en: 'Merge PDF' },
    'related.merge.sub': { ar: 'اجمع أكتر من PDF في ملف واحد', en: 'Join several PDFs into one' },
    'related.compress': { ar: 'ضغط الصور', en: 'Compress images' },
    'related.compress.sub': { ar: 'قلّل حجم الصورة بدون ما تخسرها', en: 'Make images smaller' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.contact': { ar: 'للتواصل:', en: 'Contact:' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
    'file.page': { ar: 'صفحة', en: 'page' },
    'file.up': { ar: 'حرّك لأعلى', en: 'Move up' },
    'file.down': { ar: 'حرّك لأسفل', en: 'Move down' },
    'file.remove': { ar: 'شيل الصورة', en: 'Remove image' },
    'status.reading': { ar: 'بنقرا الصور…', en: 'Reading images…' },
    'status.working': { ar: 'بنعمل الـPDF…', en: 'Building the PDF…' },
    'status.dupe': { ar: 'الصورة «{name}» مضافة بالفعل.', en: '«{name}» is already in the list.' },
    'status.badimg': { ar: '«{name}» مش صورة كاملة: الملف ناقص أو تالف، فمش هنحطه في الـPDF.', en: '"{name}" is not a complete image: the file is truncated or damaged, so it was not added to the PDF.' },
    'status.bad': { ar: 'الصورة «{name}» مش مقروءة في المتصفح ده.', en: '«{name}» cannot be read in this browser.' },
    'status.heic': {
      ar: 'صورة «{name}» بصيغة HEIC من الآيفون، والمتصفح ده مش بيفكها. من إعدادات الكاميرا اختار «أكثر توافقًا» عشان تتخزن JPG، أو حوّلها من تطبيق الصور.',
      en: '«{name}» is a HEIC photo from an iPhone and this browser cannot decode it. Set the camera to "Most Compatible" so it saves JPG, or export it from Photos first.'
    },
    'status.done': { ar: 'الملف جاهز.', en: 'The file is ready.' },
    'status.loaded': { ar: '{files} صور جاهزة', en: '{files} images ready' },
    'status.failed': { ar: 'حصلت مشكلة: {err}', en: 'Something went wrong: {err}' },
    'status.memory': {
      ar: 'الصور كبيرة على ذاكرة المتصفح. جرّب عدد أقل من الصور أو اشتغل على الكمبيوتر.',
      en: 'The images are too big for browser memory. Try fewer images or use a computer.'
    },
    'status.big': {
      ar: 'إجمالي الصور كبير ({size}). ممكن يشتغل، لكن لو المتصفح اتعلّق جرّب على الكمبيوتر.',
      en: 'These images add up to {size}. It may work, but if the browser stalls, try a computer.'
    },
    'result.title': { ar: 'الملف جاهز', en: 'Your file is ready' },
    'result.summary': { ar: '{pages} صفحة · {size}', en: '{pages} pages · {size}' },
    'result.download': { ar: 'نزّل الملف', en: 'Download the file' },
    'result.note': { ar: 'الملف اتعمل في متصفحك ولسه ما اتحفظش. اضغط التنزيل.', en: 'The file was built in your browser and is not saved yet. Press download.' }
  };

  T.init({ dict: DICT });

  var items = [];
  var busy = false;
  var drop = T.$('#drop'), input = T.$('#file'), list = T.$('#files'), opts = T.$('#opts');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset'), outname = T.$('#outname');
  var pageSize = T.$('#pagesize'), orient = T.$('#orient'), margin = T.$('#margin');

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function extOf(name) {
    var m = /\.([a-z0-9]+)$/i.exec(name || '');
    return m ? m[1].toLowerCase() : '';
  }

  /* Read the EXIF orientation of a JPEG so phone photos are not sideways. */
  function exifOrientation(buf) {
    try {
      var view = new DataView(buf);
      if (view.byteLength < 4 || view.getUint16(0, false) !== 0xFFD8) return 1;
      var offset = 2, len = view.byteLength;
      while (offset < len - 4) {
        var marker = view.getUint16(offset, false);
        if ((marker & 0xFF00) !== 0xFF00) return 1;
        var size = view.getUint16(offset + 2, false);
        if (marker === 0xFFE1 && offset + 10 < len && view.getUint32(offset + 4, false) === 0x45786966) {
          var tiff = offset + 10;
          var little = view.getUint16(tiff, false) === 0x4949;
          var ifd = view.getUint32(tiff + 4, little);
          var entries = view.getUint16(tiff + ifd, little);
          for (var i = 0; i < entries; i++) {
            var e = tiff + ifd + 2 + i * 12;
            if (e + 10 > len) break;
            if (view.getUint16(e, little) === 0x0112) return view.getUint16(e + 8, little) || 1;
          }
          return 1;
        }
        if (size < 2) return 1;
        offset += 2 + size;
      }
    } catch (err) {}
    return 1;
  }

  function canvasToJpeg(canvas, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) { reject(new Error('canvas encode failed')); return; }
        T.readArrayBuffer(blob).then(resolve, reject);
      }, 'image/jpeg', quality);
    });
  }

  /* A truncated JPEG can still parse far enough for embedJpg to accept it, and
     then the page comes out grey. Make the browser decode it first. */
  async function assertDecodes(file) {
    var url = URL.createObjectURL(file);
    try {
      var img = await T.loadImage(url);
      if (!img.naturalWidth || !img.naturalHeight) throw new Error('badimg');
    } catch (e) {
      throw new Error('badimg');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* A truncated JPEG can decode far enough to draw a grey page, so check the
     file really ends with the JPEG end-of-image marker. */
  function jpegEndsClean(buf) {
    var a = new Uint8Array(buf);
    var i = a.length - 1;
    while (i > 0 && (a[i] === 0 || a[i] === 0x0A || a[i] === 0x0D || a[i] === 0x20)) i--;
    return i > 1 && a[i] === 0xD9 && a[i - 1] === 0xFF;
  }

  async function prepare(file) {
    var buf = await T.readArrayBuffer(file);
    var ext = extOf(file.name);
    var type = (file.type || '').toLowerCase();
    var isJpeg = type === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg';
    var isPng = type === 'image/png' || ext === 'png';

    if (isJpeg) {
      if (!jpegEndsClean(buf)) throw new Error('badimg');
      var o = exifOrientation(buf);
      if (o === 1) {
        await assertDecodes(file);
        var holder = await PDFLib.PDFDocument.create();
        var jpg = await holder.embedJpg(buf);
        return { buf: buf, w: jpg.width, h: jpg.height, how: 'jpeg' };
      }
      return decodeAndEncode(file);
    }
    if (isPng) {
      try {
        var holder2 = await PDFLib.PDFDocument.create();
        var png = await holder2.embedPng(buf);
        return { buf: buf, w: png.width, h: png.height, how: 'png' };
      } catch (err) {
        return decodeAndEncode(file);
      }
    }
    return decodeAndEncode(file);
  }

  async function decodeAndEncode(file) {
    var url = URL.createObjectURL(file);
    try {
      var img = null;
      try { img = await T.loadImage(url); } catch (e) { throw new Error('badimg'); }
      if (!img.naturalWidth || !img.naturalHeight) throw new Error('badimg');
      var canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      var bytes = await canvasToJpeg(canvas, 0.92);
      var holder = await PDFLib.PDFDocument.create();
      var jpg = await holder.embedJpg(bytes);
      return { buf: bytes, w: jpg.width, h: jpg.height, how: 'reencoded' };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function refresh() {
    list.innerHTML = '';
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'file';

      var thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.alt = '';
      thumb.src = it.thumb;
      thumb.loading = 'lazy';

      var meta = document.createElement('span');
      meta.className = 'meta';
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = it.file.name;
      name.title = it.file.name;
      var sub = document.createElement('span');
      sub.className = 'sub';
      sub.textContent = it.w + ' × ' + it.h + ' · ' + T.humanBytes(it.file.size);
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
      rm.addEventListener('click', function () {
        URL.revokeObjectURL(it.thumb);
        items.splice(i, 1);
        T.clearResult(); refresh();
      });

      li.appendChild(thumb);
      li.appendChild(meta);
      li.appendChild(up);
      li.appendChild(down);
      li.appendChild(rm);
      list.appendChild(li);
    });

    opts.hidden = items.length === 0;
    runBtn.disabled = items.length === 0 || busy;
    resetBtn.hidden = items.length === 0;
    if (!items.length) T.status('', '');
  }

  function swap(a, b) {
    var tmp = items[a]; items[a] = items[b]; items[b] = tmp; refresh();
  }

  function addFiles(files) {
    if (busy) return;
    var queue = [];
    files.forEach(function (f) {
      if (items.some(function (it) { return it.file.name === f.name && it.file.size === f.size; })) {
        T.status('info', tr('status.dupe', { name: f.name }));
        return;
      }
      queue.push(f);
    });
    if (!queue.length) return;
    T.status('info', tr('status.reading'));
    var problems = [];
    var chain = Promise.resolve();
    queue.forEach(function (f) {
      chain = chain.then(function () {
        return prepare(f).then(function (res) {
          items.push({ file: f, buf: res.buf, w: res.w, h: res.h, how: res.how, thumb: URL.createObjectURL(f) });
        }).catch(function (err) {
          var ext = extOf(f.name);
          if (String(err && err.message) === 'badimg') problems.push(tr('status.badimg', { name: f.name }));
          else if (ext === 'heic' || ext === 'heif') problems.push(tr('status.heic', { name: f.name }));
          else problems.push(tr('status.bad', { name: f.name }));
        });
      });
    });
    chain.then(function () {
      refresh();
      var total = items.reduce(function (s, it) { return s + it.file.size; }, 0);
      if (problems.length) T.status('warn', problems.join(' '));
      else if (total > 120 * 1024 * 1024) T.status('warn', tr('status.big', { size: T.humanBytes(total) }));
      else if (items.length) T.status('ok', tr('status.loaded', { files: items.length }));
    });
  }

  T.dropzone(drop, input, addFiles);

  async function build() {
    if (!items.length) return;
    busy = true;
    T.clearResult();
    T.status('info', tr('status.working'));
    T.progress(0);
    refresh();

    var mode = pageSize.value, orientMode = orient.value, m = parseInt(margin.value, 10) || 0;

    try {
      var doc = await PDFLib.PDFDocument.create();
      var done = 0;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var img = it.how === 'png' ? await doc.embedPng(it.buf) : await doc.embedJpg(it.buf);
        var pw, ph, inset = m;
        if (mode === 'fit') {
          var pt = 0.75; // 96dpi CSS pixel expressed in PDF points
          pw = it.w * pt + inset * 2;
          ph = it.h * pt + inset * 2;
          var cap = 1440; // 20 inches, so a huge photo does not make an absurd page
          var over = Math.max(pw, ph) / cap;
          if (over > 1) { pw /= over; ph /= over; inset = inset / over; }
        } else {
          var size = mode === 'letter' ? [612, 792] : [595.28, 841.89];
          var landscape = orientMode === 'landscape' || (orientMode === 'auto' && it.w > it.h);
          pw = landscape ? size[1] : size[0];
          ph = landscape ? size[0] : size[1];
        }
        var page = doc.addPage([pw, ph]);
        var availW = Math.max(1, pw - inset * 2);
        var availH = Math.max(1, ph - inset * 2);
        var scale = Math.min(availW / it.w, availH / it.h);
        var w = it.w * scale, h = it.h * scale;
        page.drawImage(img, { x: inset + (availW - w) / 2, y: inset + (availH - h) / 2, width: w, height: h });
        done++;
        T.progress(done / items.length);
      }
      var bytes = await doc.save({ useObjectStreams: true });
      var blob = new Blob([bytes], { type: 'application/pdf' });
      var base = (outname.value || 'images').replace(/\.pdf$/i, '').trim() || 'images';
      var filename = base + '.pdf';
      T.progress(null);
      T.status('ok', tr('status.done'));
      T.result(
        '<h2>' + tr('result.title') + '</h2>' +
        '<p class="big">' + filename + ' — ' + tr('result.summary', { pages: doc.getPageCount(), size: T.humanBytes(blob.size) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>' +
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

  runBtn.addEventListener('click', build);
  resetBtn.addEventListener('click', function () {
    items.forEach(function (it) { URL.revokeObjectURL(it.thumb); });
    items = [];
    T.clearResult(); T.progress(null); refresh();
  });
  document.addEventListener('langchange', refresh);
  refresh();
})();
