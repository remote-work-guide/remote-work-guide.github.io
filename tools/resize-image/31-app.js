/* Crop, resize and convert one image — canvas in the browser, no upload. */
(function () {
  'use strict';
  var T = window.Tools;

  var DICT = {
    'meta.title': { ar: 'قص الصورة وتغيير مقاسها وتحويل الصيغة — بدون رفع', en: 'Crop, resize and convert an image — no upload' },
    'meta.description': { ar: 'اقصص أي جزء من الصورة، غيّر المقاس بالبكسل أو بمقاس جاهز، وحوّل بين JPG وPNG وWebP في متصفحك.', en: 'Crop any part of an image, resize in pixels or with a preset, convert between JPG, PNG and WebP in your browser.' },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'head.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'h1': { ar: 'قص الصورة وتغيير مقاسها', en: 'Crop and resize an image' },
    'lede': { ar: 'حدد الجزء اللي عايزه من الصورة بإصبعك أو بالماوس، غيّر المقاس بالبكسل أو بمقاس جاهز، وحوّل الصيغة بين JPG وPNG وWebP. كله في متصفحك.', en: 'Drag across the image to pick the part you want, set the size in pixels or with a preset, and convert between JPG, PNG and WebP. All in your browser.' },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.presets': { ar: 'مقاسات جاهزة', en: 'Size presets' },
    'chip.convert': { ar: 'تحويل صيغة', en: 'Format conversion' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'tool.heading': { ar: 'أداة القص والمقاس', en: 'Crop and resize' },
    'drop.title': { ar: 'اسحب صورة هنا', en: 'Drop an image here' },
    'drop.sub': { ar: 'أو اضغط لاختيار صورة — JPG وPNG وWebP', en: 'or click to pick one — JPG, PNG, WebP' },
    'drop.pick': { ar: 'اختار صورة', en: 'Choose an image' },
    'crop.hint': { ar: 'اسحب على الصورة عشان تحدد الجزء المطلوب. من غير سحب، الصورة كلها بتتحول.', en: 'Drag across the image to pick the area. With no drag, the whole image is used.' },
    'crop.reset': { ar: 'الصورة كلها', en: 'Whole image' },
    'crop.square': { ar: 'مربع من النص', en: 'Centred square' },
    'opt.preset': { ar: 'مقاس جاهز', en: 'Size preset' },
    'opt.preset.none': { ar: 'من غير مقاس جاهز', en: 'No preset' },
    'opt.w': { ar: 'العرض (بكسل)', en: 'Width (px)' },
    'opt.h': { ar: 'الارتفاع (بكسل)', en: 'Height (px)' },
    'opt.lock': { ar: 'حفظ النسبة', en: 'Keep proportions' },
    'opt.lock.label': { ar: 'لما أكتب عرض، الارتفاع يتظبط لوحده', en: 'Fill in the other side for me' },
    'opt.format': { ar: 'صيغة الناتج', en: 'Output format' },
    'opt.quality': { ar: 'الجودة', en: 'Quality' },
    'run': { ar: 'اعمل الصورة', en: 'Make the image' },
    'reset': { ar: 'صورة تانية', en: 'Another image' },
    'hint': { ar: 'صورة واحدة في المرة. بيانات التصوير (المكان والتاريخ) بتتشال من الناتج.', en: 'One image at a time. Photo metadata (location, date) is stripped from the output.' },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.compress': { ar: 'ضغط الصور', en: 'Compress images' },
    'related.compress.sub': { ar: 'قلّل حجم الصورة بدون ما تخسرها', en: 'Make images smaller' },
    'related.img2pdf': { ar: 'صور إلى PDF', en: 'Images to PDF' },
    'related.img2pdf.sub': { ar: 'حوّل صور الموبايل لمستند', en: 'Turn phone photos into a document' },
    'related.split': { ar: 'تقسيم PDF', en: 'Split PDF' },
    'related.split.sub': { ar: 'استخرج صفحات أو قسّم الملف', en: 'Extract pages or split a file' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.contact': { ar: 'للتواصل:', en: 'Contact:' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
    'info.file': { ar: '{name} · {w} × {h} · {size}', en: '{name} · {w} × {h} · {size}' },
    'crop.kept': { ar: 'الجزء المختار {w} × {h}', en: 'selected area {w} × {h}' },
    'status.reading': { ar: 'بنفتح الصورة…', en: 'Opening the image…' },
    'status.bad': { ar: 'الصورة مش مقروءة في المتصفح ده. جرّب JPG أو PNG.', en: 'This browser cannot read that image. Try JPG or PNG.' },
    'status.working': { ar: 'بنعمل الصورة…', en: 'Making the image…' },
    'status.done': { ar: 'جاهزة.', en: 'Done.' },
    'status.failed': { ar: 'حصلت مشكلة: {err}', en: 'Something went wrong: {err}' },
    'result.title': { ar: 'الصورة جاهزة', en: 'Your image is ready' },
    'result.summary': { ar: '{w} × {h} · {size}', en: '{w} × {h} · {size}' },
    'result.download': { ar: 'نزّل الصورة', en: 'Download the image' }
  };

  T.init({ dict: DICT });

  var img = T.$('#prev'), stage = T.$('#stage'), box = T.$('#cropBox');
  var panel = T.$('#panel'), info = T.$('#fileinfo'), drop = T.$('#drop'), input = T.$('#file');
  var preset = T.$('#preset'), wIn = T.$('#w'), hIn = T.$('#h'), lock = T.$('#lock');
  var format = T.$('#format'), quality = T.$('#quality'), qval = T.$('#qval');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var file = null, url = null, natW = 0, natH = 0, crop = null, busy = false, drag = null;

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function paintCrop() {
    if (!crop) { box.hidden = true; return; }
    box.hidden = false;
    box.style.left = (crop.x * 100) + '%';
    box.style.top = (crop.y * 100) + '%';
    box.style.width = (crop.w * 100) + '%';
    box.style.height = (crop.h * 100) + '%';
  }

  function refreshInfo() {
    if (!file) return;
    info.textContent = tr('info.file', { name: file.name, w: natW, h: natH, size: T.humanBytes(file.size) }) +
      (crop ? ' · ' + tr('crop.kept', { w: Math.round(crop.w * natW), h: Math.round(crop.h * natH) }) : '');
  }

  function relPoint(ev) {
    var r = stage.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))
    };
  }

  stage.addEventListener('pointerdown', function (ev) {
    if (!file || busy) return;
    stage.setPointerCapture(ev.pointerId);
    drag = { start: relPoint(ev) };
    crop = { x: drag.start.x, y: drag.start.y, w: 0, h: 0 };
    paintCrop();
  });
  stage.addEventListener('pointermove', function (ev) {
    if (!drag) return;
    var p = relPoint(ev);
    var x = Math.min(drag.start.x, p.x), y = Math.min(drag.start.y, p.y);
    var w = Math.abs(p.x - drag.start.x), h = Math.abs(p.y - drag.start.y);
    crop = { x: x, y: y, w: w, h: h };
    paintCrop();
  });
  stage.addEventListener('pointerup', function () {
    if (!drag) return;
    drag = null;
    if (!crop || crop.w < 0.03 || crop.h < 0.03) { crop = null; }
    paintCrop();
    refreshInfo();
  });
  stage.addEventListener('pointercancel', function () { drag = null; });

  function loadFile(f) {
    if (busy) return;
    T.status('info', tr('status.reading'));
    T.clearResult();
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(f);
    T.loadImage(url).then(function (im) {
      file = f; natW = im.naturalWidth; natH = im.naturalHeight; crop = null;
      img.src = url;
      panel.hidden = false;
      paintCrop();
      refreshInfo();
      T.status('', '');
    }).catch(function () {
      T.status('err', tr('status.bad'));
      panel.hidden = true;
    });
  }

  T.dropzone(drop, input, function (files) { loadFile(files[0]); });

  T.$('#resetCrop').addEventListener('click', function () { crop = null; paintCrop(); refreshInfo(); });

  function centerCropFor(aspect) {
    if (!natW || !natH) return;
    var imgAspect = natW / natH;
    var w = 1, h = 1;
    if (imgAspect > aspect) { w = aspect / imgAspect; } else { h = imgAspect / aspect; }
    crop = { x: (1 - w) / 2, y: (1 - h) / 2, w: w, h: h };
    paintCrop();
    refreshInfo();
  }

  T.$('#centerSquare').addEventListener('click', function () { centerCropFor(1); });

  preset.addEventListener('change', function () {
    var v = preset.value;
    if (!v) return;
    var parts = v.split('x');
    wIn.value = parts[0];
    hIn.value = parts[1];
    centerCropFor(parseInt(parts[0], 10) / parseInt(parts[1], 10));
  });

  wIn.addEventListener('input', function () {
    if (!lock.checked || !natW) return;
    var w = parseInt(wIn.value, 10);
    if (!w) { hIn.value = ''; return; }
    var srcAspect = crop ? (crop.w * natW) / (crop.h * natH) : natW / natH;
    hIn.value = String(Math.max(1, Math.round(w / srcAspect)));
  });
  hIn.addEventListener('input', function () {
    if (!lock.checked || !natW) return;
    var h = parseInt(hIn.value, 10);
    if (!h) { wIn.value = ''; return; }
    var srcAspect = crop ? (crop.w * natW) / (crop.h * natH) : natW / natH;
    wIn.value = String(Math.max(1, Math.round(h * srcAspect)));
  });
  quality.addEventListener('input', function () { qval.textContent = quality.value + '%'; });

  function run() {
    if (!file || busy) return;
    busy = true; runBtn.disabled = true;
    T.clearResult(); T.status('info', tr('status.working'));
    var sx = crop ? Math.round(crop.x * natW) : 0;
    var sy = crop ? Math.round(crop.y * natH) : 0;
    var sw = crop ? Math.max(1, Math.round(crop.w * natW)) : natW;
    var sh = crop ? Math.max(1, Math.round(crop.h * natH)) : natH;
    var tw = parseInt(wIn.value, 10) || 0;
    var th = parseInt(hIn.value, 10) || 0;
    if (tw && !th) th = Math.round(tw * sh / sw);
    if (th && !tw) tw = Math.round(th * sw / sh);
    if (!tw || !th) { tw = sw; th = sh; }
    tw = Math.min(tw, 20000); th = Math.min(th, 20000);

    var fmt = format.value;
    var mime = fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg';
    var canvas = document.createElement('canvas');
    canvas.width = tw; canvas.height = th;
    var ctx = canvas.getContext('2d');
    if (fmt !== 'png') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, tw, th); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);

    canvas.toBlob(function (blob) {
      if (!blob) {
        busy = false; runBtn.disabled = false;
        T.status('err', tr('status.failed', { err: 'encode' }));
        return;
      }
      var ext = /png/.test(blob.type) ? 'png' : /webp/.test(blob.type) ? 'webp' : 'jpg';
      var base = file.name.replace(/\.[^.]+$/, '');
      var name = base + '-' + tw + 'x' + th + '.' + ext;
      var previewUrl = URL.createObjectURL(blob);
      T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2>' +
        '<p class="big">' + name + ' — ' + tr('result.summary', { w: tw, h: th, size: T.humanBytes(blob.size) }) + '</p>' +
        '<img src="' + previewUrl + '" alt="" style="max-width:100%;border:1px solid var(--line);border-radius:8px;margin-bottom:12px">' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, name); });
      busy = false; runBtn.disabled = false;
    }, mime, parseInt(quality.value, 10) / 100);
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    file = null; crop = null; natW = natH = 0;
    if (url) { URL.revokeObjectURL(url); url = null; }
    img.removeAttribute('src');
    panel.hidden = true; box.hidden = true;
    wIn.value = ''; hIn.value = ''; preset.value = '';
    T.clearResult(); T.status('', '');
    input.value = '';
  });
  document.addEventListener('langchange', function () { if (file) refreshInfo(); });
  qval.textContent = quality.value + '%';
})();
