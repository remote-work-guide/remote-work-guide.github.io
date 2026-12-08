/* HEIC to JPG — decode on the visitor's device with heic2any, re-encode at a chosen quality. */
(function () {
  'use strict';
  var T = window.Tools;

  var DICT = {
    'meta.title': { ar: 'تحويل صور HEIC إلى JPG أونلاين مجانًا — بدون رفع', en: 'HEIC to JPG free — convert iPhone photos in your browser' },
    'meta.description': {
      ar: 'حوّل صور الآيفون من HEIC إلى JPG في متصفحك: نفس الدقة، جودة تختارها، ومفيش رفع على أي سيرفر.',
      en: 'Convert iPhone HEIC photos to JPG in your browser: same resolution, quality you choose, nothing uploaded.'
    },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'h1': { ar: 'تحويل صور HEIC إلى JPG', en: 'Convert HEIC to JPG' },
    'lede': {
      ar: 'صور الآيفون بصيغة HEIC مش بتفتح على ويندوز وفي مواقع كتير. حوّلها JPG في متصفحك: نفس الدقة، جودة تختارها، ومن غير ما ترفعها على أي سيرفر.',
      en: 'iPhone photos arrive as HEIC and will not open on Windows or on many sites. Convert them to JPG in your browser: same resolution, a quality you choose, nothing uploaded.'
    },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.batch': { ar: 'دفعة واحدة', en: 'Batch' },
    'chip.res': { ar: 'نفس الدقة', en: 'Same resolution' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'tool.heading': { ar: 'أداة التحويل', en: 'Converter' },
    'drop.title': { ar: 'اسحب صور HEIC هنا', en: 'Drop HEIC photos here' },
    'drop.sub': { ar: 'أو اضغط لاختيار الصور — HEIC وHEIF، صور كتير مرة واحدة', en: 'or click to pick photos — HEIC and HEIF, as many as you like' },
    'drop.pick': { ar: 'اختار صور', en: 'Choose photos' },
    'opt.quality': { ar: 'الجودة', en: 'Quality' },
    'opt.quality.hint': { ar: '88% بتخلي الصورة شبه الأصلية. أقل = ملف أصغر وجودة أقل.', en: '88% keeps it close to the original. Lower means a smaller, softer file.' },
    'run': { ar: 'حوّل إلى JPG', en: 'Convert to JPG' },
    'reset': { ar: 'ابدأ من جديد', en: 'Start over' },
    'hint': {
      ar: 'التحويل بيحصل جوه متصفحك. أول تحويل بينزّل مكتبة فك الترميز (حوالي 330 ك.ب) مرة واحدة، وبعد كده بتفضل محفوظة.',
      en: 'The conversion happens in your browser. The first one downloads the decoder (about 330 KB) once, then it stays cached.'
    },
    'file.remove': { ar: 'شيل الصورة', en: 'Remove photo' },
    'status.loading': { ar: 'بنحمّل مكتبة فك الترميز…', en: 'Loading the decoder…' },
    'status.checking': { ar: 'بنقرا الملفات…', en: 'Reading the files…' },
    'status.badfile': { ar: '«{name}» مش صورة HEIC سليمة. الملف ممكن يكون تالف أو اسمه متغيّر.', en: '«{name}» is not a valid HEIC photo. The file may be damaged or renamed.' },
    'status.working': { ar: 'بنحوّل… {done} من {total}', en: 'Converting… {done} of {total}' },
    'status.done': { ar: 'خلصنا. نزّل الصور من تحت.', en: 'Done. Download the photos below.' },
    'status.loaded': { ar: '{files} صور جاهزة', en: '{files} photos ready' },
    'status.notheic': { ar: '«{name}» مش صورة HEIC. الصفحة دي بتحوّل HEIC وHEIF بس.', en: '«{name}» is not a HEIC photo. This page converts HEIC and HEIF only.' },
    'status.dupe': { ar: '«{name}» مضافة بالفعل.', en: '«{name}» is already in the list.' },
    'status.libfail': { ar: 'مكتبة فك الترميز ما اتحمّلتش. اتأكد إن النت شغال وجرّب تاني.', en: 'The decoder did not load. Check your connection and try again.' },
    'status.fail': { ar: '«{name}» ما اتحولتش: {err}', en: '«{name}» did not convert: {err}' },
    'status.allfailed': { ar: 'مفيش صورة اتحولت. جرّب صورة تانية.', en: 'Nothing converted. Try another photo.' },
    'result.title': { ar: 'النتيجة', en: 'Results' },
    'result.row': { ar: '{w}×{h} بكسل · {size}', en: '{w}×{h} px · {size}' },
    'result.download': { ar: 'نزّل JPG', en: 'Download JPG' },
    'result.note': { ar: 'الملفات اتعملت في متصفحك ولسه ما اتحفظتش. اضغط تنزيل.', en: 'The files were built in your browser and are not saved yet. Press download.' },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.compress': { ar: 'ضغط الصور', en: 'Compress images' },
    'related.compress.sub': { ar: 'قلّل حجم الصور بعد التحويل', en: 'Shrink the JPGs afterwards' },
    'related.resize': { ar: 'قص الصورة وتغيير مقاسها', en: 'Crop and resize an image' },
    'related.resize.sub': { ar: 'قص، مقاس جاهز، وتحويل صيغة', en: 'Crop, presets, format conversion' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' }
  };

  T.init({ dict: DICT });

  var drop = T.$('#drop'), input = T.$('#file'), list = T.$('#files'), opts = T.$('#opts');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset'), quality = T.$('#quality'), qval = T.$('#qval');
  var items = [], results = [], busy = false, libPromise = null;

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  /* The decoder is only fetched when a HEIC is actually queued, never on page load. */
  function loadLib() {
    if (libPromise) return libPromise;
    libPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = '../vendor/heic/heic2any.min.js';
      s.onload = function () {
        if (typeof window.heic2any === 'function') resolve(window.heic2any);
        else reject(new Error('heic2any missing'));
      };
      s.onerror = function () { reject(new Error('library')); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  function refreshQuality() { qval.textContent = quality.value + '%'; }

  function refresh() {
    list.innerHTML = '';
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'file';
      var idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(i + 1);
      var meta = document.createElement('span');
      meta.className = 'meta';
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = it.file.name;
      name.title = it.file.name;
      var sub = document.createElement('span');
      sub.className = 'sub';
      sub.innerHTML = '<bdi dir="ltr" style="white-space:nowrap">' + T.humanBytes(it.file.size) + '</bdi>';
      meta.appendChild(name);
      meta.appendChild(sub);
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'icon-btn danger';
      rm.innerHTML = T.icon('close');
      rm.setAttribute('aria-label', tr('file.remove') + ' — ' + it.file.name);
      rm.disabled = busy;
      rm.addEventListener('click', function () { items.splice(i, 1); T.clearResult(); refresh(); });
      li.appendChild(idx);
      li.appendChild(meta);
      li.appendChild(rm);
      list.appendChild(li);
    });
    var n = items.length;
    opts.hidden = n === 0;
    runBtn.disabled = n === 0 || busy;
    resetBtn.hidden = n === 0;
    if (!n) T.status('', '');
  }

  /* A HEIC/HEIF file is an ISO-BMFF box: bytes 4-8 say "ftyp" and 8-12 carry the brand.
     Checking that here means a renamed PDF or a 0-byte file is refused with a reason
     instead of being queued as "ready" and failing later. */
  function looksHeic(f) {
    if (!f.size) return Promise.resolve(false);
    return f.slice(0, 12).arrayBuffer().then(function (ab) {
      var b = new Uint8Array(ab);
      if (b.length < 12) return false;
      var tag = String.fromCharCode(b[4], b[5], b[6], b[7]);
      var brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
      if (tag !== 'ftyp') return false;
      return /^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1|heif)$/.test(brand);
    }).catch(function () { return false; });
  }

  function addFiles(files) {
    if (busy) return;
    var problems = [];
    var queue = [];
    files.forEach(function (f) {
      var isHeic = /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]$/i.test(f.type || '');
      if (!isHeic) { problems.push(tr('status.notheic', { name: f.name })); return; }
      if (items.some(function (it) { return it.file.name === f.name && it.file.size === f.size; })) {
        problems.push(tr('status.dupe', { name: f.name }));
        return;
      }
      queue.push(f);
    });
    if (!queue.length) {
      refresh();
      if (problems.length) T.status('warn', problems.join(' '));
      return;
    }
    T.status('info', tr('status.checking'));
    Promise.all(queue.map(function (f) {
      return looksHeic(f).then(function (ok) {
        if (ok) items.push({ file: f });
        else problems.push(tr('status.badfile', { name: f.name }));
      });
    })).then(function () {
      refresh();
      if (problems.length) T.status('warn', problems.join(' '));
      else if (items.length) T.status('ok', tr('status.loaded', { files: items.length }));
      if (items.length) {
        loadLib().then(function () {
          if (!problems.length) T.status('ok', tr('status.loaded', { files: items.length }));
        }).catch(function () { T.status('err', tr('status.libfail')); });
      }
    });
  }

  function outName(name) { return String(name || 'photo').replace(/\.[^.]+$/, '') + '.jpg'; }

  function run() {
    if (busy || !items.length) return;
    busy = true;
    runBtn.disabled = true;
    T.clearResult();
    results = [];
    var q = Number(quality.value) / 100;
    T.status('info', tr('status.loading'));
    T.progress(0);
    loadLib().then(function (heic2any) {
      var chain = Promise.resolve();
      items.forEach(function (it, i) {
        chain = chain.then(function () {
          T.status('info', tr('status.working', { done: i, total: items.length }));
          return heic2any({ blob: it.file, toType: 'image/jpeg', quality: q }).then(function (out) {
            var blob = Array.isArray(out) ? out[0] : out;
            if (!blob) throw new Error('empty output');
            var url = URL.createObjectURL(blob);
            return T.loadImage(url).then(function (img) {
              results.push({ name: outName(it.file.name), blob: blob, url: url, w: img.naturalWidth, h: img.naturalHeight, before: it.file.size });
            });
          }).catch(function (err) {
            results.push({ name: it.file.name, error: String(err && (err.message || err)) });
          }).then(function () { T.progress((i + 1) / items.length); });
        });
      });
      return chain;
    }).then(function () {
      busy = false;
      T.progress(null);
      refresh();
      var ok = results.filter(function (r) { return !r.error; });
      var bad = results.filter(function (r) { return r.error; });
      if (!ok.length) {
        T.status('err', bad.length ? tr('status.fail', { name: bad[0].name, err: bad[0].error }) : tr('status.allfailed'));
        showResults();
        return;
      }
      T.status('ok', tr('status.done') + (bad.length ? ' ' + tr('status.fail', { name: bad[0].name, err: bad[0].error }) : ''));
      showResults();
    }).catch(function () {
      busy = false;
      T.progress(null);
      refresh();
      T.status('err', tr('status.libfail'));
    });
  }

  function showResults() {
    var html = '<h2>' + tr('result.title') + '</h2><ol class="files">';
    results.forEach(function (r, i) {
      if (r.error) {
        html += '<li class="file"><span class="idx">' + (i + 1) + '</span><span class="meta"><span class="name">' +
          r.name.replace(/[&<>"]/g, '') + '</span><span class="sub">' + tr('status.fail', { name: r.name, err: r.error }).replace(/[&<>"]/g, '') + '</span></span></li>';
        return;
      }
      html += '<li class="file"><span class="idx">' + (i + 1) + '</span><span class="meta"><span class="name">' + r.name.replace(/[&<>"]/g, '') +
        '</span><span class="sub"><bdi dir="ltr" style="white-space:nowrap">' + r.w + '×' + r.h + '</bdi> · <bdi dir="ltr" style="white-space:nowrap">' +
        T.humanBytes(r.blob.size) + '</bdi></span></span>' +
        '<button type="button" class="btn btn-ghost" data-dl="' + i + '">' + tr('result.download') + '</button></li>';
    });
    html += '</ol><p class="hint">' + tr('result.note') + '</p>';
    T.result(html);
    Array.prototype.forEach.call(document.querySelectorAll('[data-dl]'), function (btn) {
      btn.addEventListener('click', function () {
        var r = results[Number(btn.getAttribute('data-dl'))];
        if (r && !r.error) T.download(r.blob, r.name);
      });
    });
  }

  T.dropzone(drop, input, addFiles);
  quality.addEventListener('input', refreshQuality);
  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    items = [];
    results.forEach(function (r) { if (r.url) URL.revokeObjectURL(r.url); });
    results = [];
    input.value = '';
    T.clearResult();
    T.progress(null);
    refresh();
  });
  document.addEventListener('langchange', function () { refresh(); if (results.length) showResults(); });

  refreshQuality();
  refresh();
})();
