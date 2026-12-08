/* Compress images — canvas re-encode in the browser, batch, optional target size. */
(function () {
  'use strict';
  var T = window.Tools;

  var DICT = {
    'meta.title': { ar: 'ضغط الصور أونلاين مجانًا — تقليل حجم JPG وPNG بدون رفع', en: 'Compress images free — smaller JPG and PNG, no upload' },
    'meta.description': {
      ar: 'اضغط صور JPG وPNG وWebP في متصفحك: اختار الجودة أو حدّد حجم معيّن، ونزّل الصور الأصغر. مفيش رفع ولا تسجيل، وبيانات التصوير بتتشال.',
      en: 'Compress JPG, PNG and WebP in your browser: pick a quality or a target size, download smaller images. No upload, no sign-up, metadata stripped.'
    },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'head.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'h1': { ar: 'ضغط الصور وتقليل حجمها', en: 'Compress images' },
    'lede': {
      ar: 'قلّل حجم صور JPG وPNG وWebP من غير ما ترفعها على أي سيرفر. اختار الجودة بنفسك، أو حدّد الحجم اللي محتاجه والأداة تدور عليه. صور كتير مرة واحدة.',
      en: 'Make JPG, PNG and WebP files smaller without uploading them anywhere. Set the quality yourself, or give a target size and let the tool find it. Many images at once.'
    },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.batch': { ar: 'دفعة واحدة', en: 'Batch' },
    'chip.exif': { ar: 'بيشيل بيانات الموقع من الصورة', en: 'Strips location metadata' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'tool.heading': { ar: 'أداة الضغط', en: 'Compressor' },
    'drop.title': { ar: 'اسحب الصور هنا', en: 'Drop images here' },
    'drop.sub': { ar: 'أو اضغط لاختيار الصور — JPG وPNG وWebP، صور كتير مرة واحدة', en: 'or click to pick images — JPG, PNG, WebP, as many as you like' },
    'drop.pick': { ar: 'اختار صور', en: 'Choose images' },
    'opt.mode': { ar: 'طريقة الضغط', en: 'Compression mode' },
    'opt.mode.quality': { ar: 'بجودة محددة', en: 'Set the quality' },
    'opt.mode.size': { ar: 'بحجم محدد', en: 'Set the size' },
    'opt.quality': { ar: 'الجودة', en: 'Quality' },
    'opt.quality.hint': { ar: '78% مناسبة لأغلب الصور. أقل = حجم أصغر وجودة أقل.', en: '78% suits most photos. Lower means smaller and softer.' },
    'opt.target': { ar: 'الحجم المطلوب لكل صورة (كيلوبايت)', en: 'Target size per image (KB)' },
    'opt.target.hint': {
      ar: 'الأداة تدور على أعلى جودة توصل للحجم ده. لو مش ممكن، بتعطيك أصغر حجم تقدر عليه.',
      en: 'The tool finds the highest quality that fits. If it cannot, you get the smallest it can do.'
    },
    'opt.maxdim': { ar: 'أطول ضلع', en: 'Longest edge' },
    'opt.maxdim.keep': { ar: 'من غير تصغير', en: 'Keep original size' },
    'opt.maxdim.hint': { ar: 'تصغير الأبعاد بيقلل الحجم أكتر، ومفيد لصور الويب.', en: 'Downscaling saves more, and suits web images.' },
    'opt.format': { ar: 'صيغة الناتج', en: 'Output format' },
    'opt.format.auto': { ar: 'نفس الصيغة (PNG يفضل PNG)', en: 'Same as input (PNG stays PNG)' },
    'opt.format.jpeg': { ar: 'JPG (أصغر حجم، بدون شفافية)', en: 'JPG (smallest, no transparency)' },
    'opt.format.webp': { ar: 'WebP (أصغر من JPG غالبًا)', en: 'WebP (usually smaller than JPG)' },
    'run': { ar: 'اضغط الصور', en: 'Compress images' },
    'reset': { ar: 'ابدأ من جديد', en: 'Start over' },
    'hint': {
      ar: 'الصور بتتعاد ترميزها في متصفحك، فبيانات التصوير (المكان والتاريخ) بتتشال من الناتج.',
      en: 'Images are re-encoded in your browser, so photo metadata (location, date) is stripped from the output.'
    },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.img2pdf': { ar: 'صور إلى PDF', en: 'Images to PDF' },
    'related.img2pdf.sub': { ar: 'حوّل صور الموبايل لمستند', en: 'Turn phone photos into a document' },
    'related.merge': { ar: 'دمج ملفات PDF', en: 'Merge PDF' },
    'related.merge.sub': { ar: 'اجمع أكتر من PDF في ملف واحد', en: 'Join several PDFs into one' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.contact': { ar: 'للتواصل:', en: 'Contact:' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
    'file.remove': { ar: 'شيل الصورة', en: 'Remove image' },
    'status.reading': { ar: 'بنقرا الصور…', en: 'Reading images…' },
    'status.working': { ar: 'بنضغط…', en: 'Compressing…' },
    'status.unsupported': { ar: 'الملفات دي مش من نوع نقدر نقراه: {names}. المسموح JPG وPNG وWEBP. صور iPhone (HEIC) صدّرها من تطبيق Photos كـJPG الأول، وملفات GIF حوّلها لصورة ثابتة.', en: 'We cannot read: {names}. Allowed are JPG, PNG and WEBP. iPhone photos (HEIC) need exporting as JPG from the Photos app first, and GIFs need converting to a still image.' },
    'status.bad': { ar: 'الصورة «{name}» مش مقروءة في المتصفح ده.', en: '«{name}» cannot be read in this browser.' },
    'status.dupe': { ar: 'الصورة «{name}» مضافة بالفعل.', en: '«{name}» is already in the list.' },
    'status.done': { ar: 'خلصنا. راجع النتايج تحت.', en: 'Done. Check the results below.' },
    'status.loaded': { ar: '{files} صور جاهزة', en: '{files} images ready' },
    'status.noSaving': { ar: '«{name}» ماوفّرش مساحة: جرّب JPG أو صغّر أطول ضلع.', en: '«{name}» did not get smaller: try JPG or limit the longest edge.' },
    'status.keptSome': { ar: '{n} صورة كانت أصغر من نسخة الضغط فاتسابت زي ما هي.', en: '{n} image(s) were smaller than the re-encode, so the original was kept.' },
    'status.failed': { ar: 'حصلت مشكلة: {err}', en: 'Something went wrong: {err}' },
    'status.failedSome': { ar: '{n} صورة ما اتعالجتش (أولها «{name}»). جرّبها لوحدها أو بصيغة تانية.', en: '{n} image(s) could not be processed (first: «{name}»). Try it on its own or in another format.' },
    'result.title': { ar: 'النتيجة', en: 'Results' },
    'result.total': { ar: '{files} صورة · من {before} لـ {after} (وفّرت {saved})', en: '{files} images · {before} to {after} (saved {saved})' },
    'result.downloadAll': { ar: 'نزّل الكل (ZIP)', en: 'Download all (ZIP)' },
    'result.download': { ar: 'نزّل', en: 'Download' },
    'result.note': { ar: 'الملفات اتعملت في متصفحك ولسه ما اتحفظتش. اضغط تنزيل.', en: 'The files were built in your browser and are not saved yet. Press download.' },
    'row.saving': { ar: 'أصغر بـ {pct}', en: '{pct} smaller' },
    'row.bigger': { ar: 'أكبر بـ {pct}', en: '{pct} bigger' },
    'row.same': { ar: 'نفس الحجم تقريبًا', en: 'about the same size' },
    'row.kept': { ar: 'الأصل أصغر، فاتساب زي ما هو', en: 'original was smaller, kept as it is' }
  };

  T.init({ dict: DICT });

  var items = [];
  var results = [];
  var busy = false;
  var drop = T.$('#drop'), input = T.$('#file'), list = T.$('#files'), opts = T.$('#opts');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var quality = T.$('#quality'), target = T.$('#target');
  var maxdim = T.$('#maxdim'), format = T.$('#format');
  var modeQ = T.$('#mode-q'), modeS = T.$('#mode-s');
  var fQuality = T.$('#f-quality'), fTarget = T.$('#f-target');
  var mode = 'quality';

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function toBlob(canvas, mime, q) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('encode failed')); }, mime, q);
    });
  }

  function refreshQualityLabel() { var el = T.$('#qval'); if (el) el.textContent = quality.value + '%'; }

  function setMode(next) {
    mode = next;
    modeQ.setAttribute('aria-pressed', String(next === 'quality'));
    modeS.setAttribute('aria-pressed', String(next === 'size'));
    fQuality.hidden = next !== 'quality';
    fTarget.hidden = next !== 'size';
  }

  function refresh() {
    list.innerHTML = '';
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'file';

      var thumb = document.createElement('img');
      thumb.className = 'thumb'; thumb.alt = ''; thumb.src = it.url; thumb.loading = 'lazy';

      var meta = document.createElement('span');
      meta.className = 'meta';
      var name = document.createElement('span');
      name.className = 'name'; name.textContent = it.file.name; name.title = it.file.name;
      var sub = document.createElement('span');
      sub.className = 'sub';
      sub.textContent = it.w + ' × ' + it.h + ' · ' + T.humanBytes(it.file.size);
      meta.appendChild(name); meta.appendChild(sub);

      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'icon-btn danger'; rm.innerHTML = T.icon('close');
      rm.setAttribute('aria-label', tr('file.remove') + ' — ' + it.file.name);
      rm.disabled = busy;
      rm.addEventListener('click', function () {
        URL.revokeObjectURL(it.url);
        items.splice(i, 1);
        T.clearResult(); refresh();
      });

      li.appendChild(thumb); li.appendChild(meta); li.appendChild(rm);
      list.appendChild(li);
    });

    opts.hidden = items.length === 0;
    runBtn.disabled = items.length === 0 || busy;
    resetBtn.hidden = items.length === 0;
    if (!items.length) T.status('', '');
  }

  function addFiles(files) {
    if (busy) return;
    var rejected = [];
    var queue = files.filter(function (f) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) && !/\.(jpe?g|png|webp)$/i.test(f.name)) {
        rejected.push(f.name);
        return false;
      }
      if (items.some(function (it) { return it.file.name === f.name && it.file.size === f.size; })) {
        T.status('info', tr('status.dupe', { name: f.name }));
        return false;
      }
      return true;
    });
    if (!queue.length) {
      if (rejected.length) T.status('warn', tr('status.unsupported', { names: rejected.join(', ') }));
      return;
    }
    T.status('info', tr('status.reading'));
    var bad = [];
    var chain = Promise.resolve();
    queue.forEach(function (f) {
      chain = chain.then(function () {
        var url = URL.createObjectURL(f);
        return T.loadImage(url).then(function (img) {
          items.push({ file: f, url: url, w: img.naturalWidth, h: img.naturalHeight });
        }).catch(function () {
          URL.revokeObjectURL(url);
          bad.push(tr('status.bad', { name: f.name }));
        });
      });
    });
    chain.then(function () {
      refresh();
      var notes = bad.slice();
      if (rejected.length) notes.push(tr('status.unsupported', { names: rejected.join(', ') }));
      if (notes.length) T.status('warn', notes.join(' '));
      else if (items.length) T.status('ok', tr('status.loaded', { files: items.length }));
    });
  }

  T.dropzone(drop, input, addFiles);

  function targetBytes() {
    var kb = Math.max(10, parseInt(target.value, 10) || 200);
    return kb * 1024;
  }

  function compressOne(it) {
    return T.loadImage(it.url).then(function (img) {
      var w = img.naturalWidth, h = img.naturalHeight;
      var cap = parseInt(maxdim.value, 10) || 0;
      if (cap && Math.max(w, h) > cap) {
        var s = cap / Math.max(w, h);
        w = Math.max(1, Math.round(w * s));
        h = Math.max(1, Math.round(h * s));
      }
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d');
      var fmt = format.value;
      if (fmt === 'auto') fmt = it.file.type === 'image/png' ? 'png' : (it.file.type === 'image/webp' ? 'webp' : 'jpeg');
      var mime = fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg';
      if (fmt !== 'png') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);

      if (mode === 'size' && fmt !== 'png') {
        var goal = targetBytes();
        var lo = 0.25, hi = 0.95, best = null, bestQ = 0.25;
        var steps = [0.72, 0.85, 0.6, 0.5, 0.4, 0.9, 0.3, 0.25];
        return steps.reduce(function (chain, q) {
          return chain.then(function () {
            if (best && best.size <= goal) return null; // already good enough
            return toBlob(canvas, mime, q).then(function (b) {
              if (!best || (b.size <= goal && b.size > best.size) || (best.size > goal && b.size < best.size)) {
                best = b; bestQ = q;
              }
            });
          });
        }, Promise.resolve()).then(function () {
          return { blob: best, w: w, h: h, mime: best.type || mime, q: bestQ };
        });
      }

      var q = parseInt(quality.value, 10) / 100;
      return toBlob(canvas, mime, q).then(function (b) {
        return { blob: b, w: w, h: h, mime: b.type || mime, q: q };
      });
    });
  }

  function extFor(mime, name) {
    if (/png/.test(mime)) return 'png';
    if (/webp/.test(mime)) return 'webp';
    if (/jpeg/.test(mime)) return 'jpg';
    var m = /\.([a-z0-9]+)$/i.exec(name);
    return m ? m[1].toLowerCase() : 'jpg';
  }

  function baseName(name) {
    return name.replace(/\.[^.]+$/, '');
  }

  function showResults() {
    var before = results.reduce(function (s, r) { return s + r.before; }, 0);
    var after = results.reduce(function (s, r) { return s + r.after; }, 0);
    var saved = before > after ? Math.round((1 - after / before) * 100) + '%' : '0%';
    var rows = results.map(function (r, i) {
      var pct = r.before > 0 ? Math.round((1 - r.after / r.before) * 100) : 0;
      var label = r.kept ? tr('row.kept') : (pct > 0 ? tr('row.saving', { pct: pct + '%' }) : (pct < 0 ? tr('row.bigger', { pct: Math.abs(pct) + '%' }) : tr('row.same')));
      return '<li class="file">' +
        '<span class="idx">' + (i + 1) + '</span>' +
        '<span class="meta"><span class="name">' + escapeHtml(r.name) + '</span>' +
        '<span class="sub">' + T.humanBytes(r.before) + ' → ' + T.humanBytes(r.after) + ' · ' + label + ' · ' + r.w + ' × ' + r.h + '</span></span>' +
        '<button class="btn btn-ghost" type="button" style="min-height:38px;padding:8px 14px;font-size:14px" data-dl="' + i + '">' + tr('result.download') + '</button>' +
        '</li>';
    }).join('');

    T.result(
      '<h2>' + tr('result.title') + '</h2>' +
      '<p class="big">' + tr('result.total', { files: results.length, before: T.humanBytes(before), after: T.humanBytes(after), saved: T.humanBytes(Math.max(0, before - after)) }) + '</p>' +
      '<ol class="files">' + rows + '</ol>' +
      '<div class="row" style="margin-top:14px"><button class="btn btn-primary" type="button" id="dl-all">' + tr('result.downloadAll') + '</button></div>' +
      '<p class="hint">' + tr('result.note') + '</p>'
    );

    T.$$('[data-dl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var r = results[parseInt(btn.getAttribute('data-dl'), 10)];
        T.download(r.blob, r.outName);
      });
    });
    T.$('#dl-all').addEventListener('click', function () {
      var files = [];
      var chain = Promise.resolve();
      results.forEach(function (r) {
        chain = chain.then(function () {
          return T.readArrayBuffer(r.blob).then(function (buf) { files.push({ name: r.outName, data: new Uint8Array(buf) }); });
        });
      });
      chain.then(function () {
        T.download(T.zip(files), 'compressed-images.zip');
      });
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var failures = [];

  function run() {
    if (!items.length) return;
    busy = true;
    results = [];
    failures = [];
    T.clearResult();
    T.status('info', tr('status.working'));
    T.progress(0);
    refresh();

    var done = 0;
    items.reduce(function (chain, it) {
      return chain.then(function () {
        return compressOne(it).then(function (res) {
          var keep = res.blob.size >= it.file.size;
          if (keep) {
            return T.readArrayBuffer(it.file).then(function (buf) {
              var m = /\.([a-z0-9]+)$/i.exec(it.file.name);
              results.push({
                name: it.file.name,
                outName: baseName(it.file.name) + '-compressed.' + (m ? m[1].toLowerCase() : extFor(res.mime, it.file.name)),
                before: it.file.size,
                after: it.file.size,
                blob: new Blob([buf], { type: it.file.type || 'application/octet-stream' }),
                w: res.w, h: res.h,
                kept: true
              });
            });
          }
          results.push({
            name: it.file.name,
            outName: baseName(it.file.name) + '-compressed.' + extFor(res.mime, it.file.name),
            before: it.file.size,
            after: res.blob.size,
            blob: res.blob,
            w: res.w, h: res.h
          });
        }).catch(function (err) {
          failures.push({ name: it.file.name, err: String(err && (err.message || err)) });
          if (window.console) console.warn('compress failed', it.file.name, err && (err.message || err));
        });
      }).then(function () {
        done++;
        T.progress(done / items.length);
      });
    }, Promise.resolve()).then(function () {
      T.progress(null);
      busy = false;
      refresh();
      if (!results.length) { T.status('err', tr('status.failed', { err: 'no output' })); return; }
      var kept = results.filter(function (r) { return r.kept; }).length;
      T.status('ok', tr('status.done') + (kept ? ' ' + tr('status.keptSome', { n: kept }) : ''));
      if (failures.length) {
        T.status('warn', tr('status.failedSome', { n: failures.length, name: failures[0].name }));
      }
      showResults();
    });
  }

  modeQ.addEventListener('click', function () { setMode('quality'); });
  modeS.addEventListener('click', function () { setMode('size'); });
  quality.addEventListener('input', refreshQualityLabel);
  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    items.forEach(function (it) { URL.revokeObjectURL(it.url); });
    items = []; results = [];
    T.clearResult(); T.progress(null); refresh();
  });
  document.addEventListener('langchange', function () { refreshQualityLabel(); refresh(); if (results.length) showResults(); });
  refreshQualityLabel();
  setMode('quality');
  refresh();
})();
