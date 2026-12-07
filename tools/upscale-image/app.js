/* Upscale an image 2x with an ESRGAN model that runs in the browser.
   Everything is lazy: nothing but this file loads until the button is pressed. */
(function () {
  'use strict';
  var T = window.Tools;

  var DICT = {
    'meta.title': { ar: 'تكبير الصور وتحسين وضوح النص — مجانًا وبدون رفع', en: 'Upscale an image and sharpen its text — free, no upload' },
    'meta.description': { ar: 'كبّر صورة صغيرة مرتين وحسّن وضوح النص فيها جوه متصفحك. مفيد للسكرين شوت واللوجو وقصاصة المستند، والملف ما بيترفعش.', en: 'Upscale a small image 2x and sharpen its text inside your browser. Good for screenshots, logos and document crops, with nothing uploaded.' },
    'skip': { ar: 'تخطَّ إلى الأداة', en: 'Skip to the tool' },
    'brand': { ar: 'أدوات', en: 'Tools' },
    'h1': { ar: 'تكبير الصور وتحسين وضوح النص', en: 'Upscale an image and sharpen its text' },
    'lede': { ar: 'لو عندك سكرين شوت صغير، أو لوجو بحجم صغير، أو قصاصة مستند مش واضحة، الأداة دي بتكبّرها مرتين وبتوضّح النص والخطوط فيها بموديل بيشتغل جوه متصفحك. الصورة ما بتطلعش من جهازك.', en: 'For a small screenshot, a small logo, or a soft crop of a document, this tool doubles the size and sharpens the text and lines with a model that runs in your browser. The image never leaves your device.' },
    'chip.noupload': { ar: 'بدون رفع', en: 'No upload' },
    'chip.text': { ar: 'للنص والسكرين شوت', en: 'For text and screenshots' },
    'chip.twox': { ar: 'تكبير مرتين', en: '2x upscale' },
    'chip.free': { ar: 'مجاني بالكامل', en: 'Completely free' },
    'tool.heading': { ar: 'أداة التكبير', en: 'Upscale tool' },
    'drop.title': { ar: 'اسحب صورة هنا', en: 'Drop an image here' },
    'drop.sub': { ar: 'أو اضغط لاختيار صورة واحدة', en: 'or click to pick one image' },
    'drop.pick': { ar: 'اختار صورة', en: 'Choose an image' },
    'run': { ar: 'كبّر ووضّح', en: 'Upscale and sharpen' },
    'reset': { ar: 'ابدأ من جديد', en: 'Start over' },
    'hint': { ar: 'أول مرة بتاخد وقت أطول لأن المكتبة والموديل بيتحمّلوا (حوالي 2.3 ميجا، يعني نحو 1.2 ميجا على الشبكة)، وبعد كده بيبقوا محفوظين في المتصفح.', en: 'The first run takes longer: the library and model download once (about 2.3 MB, roughly 1.2 MB over the network), then they are cached.' },
    'related.title': { ar: 'أدوات تانية', en: 'Other tools' },
    'related.resize': { ar: 'تغيير مقاس الصورة', en: 'Resize image' },
    'related.resize.sub': { ar: 'قص وتحويل صيغة بمقاسات جاهزة', en: 'Crop and convert with presets' },
    'related.cimg': { ar: 'ضغط الصور', en: 'Compress images' },
    'related.cimg.sub': { ar: 'حجم أصغر بجودة تختارها', en: 'Smaller files, quality you choose' },
    'related.img2pdf': { ar: 'صور إلى PDF', en: 'Images to PDF' },
    'related.img2pdf.sub': { ar: 'حوّل صور الموبايل لمستند', en: 'Turn phone photos into a document' },
    'foot.line': { ar: 'أدوات مجانية تعمل في المتصفح. مفيش تسجيل، مفيش رفع، مفيش علامة مائية.', en: 'Free tools that run in your browser. No sign-up, no upload, no watermark.' },
    'foot.guide': { ar: 'دليل العمل عن بُعد', en: 'Remote Work Guide' },
    'foot.rights': { ar: 'جميع الحقوق محفوظة.', en: 'All rights reserved.' },
    'info.file': { ar: '{dims} بكسل · {size}', en: '{dims} px · {size}' },
    'status.loading': { ar: 'بنحمّل الموديل…', en: 'Loading the model…' },
    'status.working': { ar: 'بنكبّر… استنى شوية، الشغل بيحصل على جهازك.', en: 'Upscaling… give it a moment, the work happens on your device.' },
    'status.done': { ar: 'تم.', en: 'Done.' },
    'status.failed': { ar: 'حصلت مشكلة: {err}', en: 'Something went wrong: {err}' },
    'status.big': { ar: 'الصورة كبيرة على الموديل. جرّب صورة أقل من حوالي 1200 بكسل في العرض.', en: 'That image is too big for the model. Try one under about 1200 pixels wide.' },
    'status.notimage': { ar: 'الملف ده مش صورة نقدر نفتحها.', en: 'That file is not an image we can open.' },
    'status.nowebgl': { ar: 'المتصفح أو الجهاز ده مش شغّل WebGL، والتكبير محتاجه. جرّب متصفح أحدث (كروم أو سفاري) أو جهاز تاني. باقي الأدوات شغالة عادي.', en: 'This browser or device did not give us WebGL, and upscaling needs it. Try a newer Chrome or Safari, or another device. The other tools work fine.' },
    'result.title': { ar: 'النتيجة', en: 'The result' },
    'result.before': { ar: 'الأصل', en: 'Original' },
    'result.after': { ar: 'بعد التكبير', en: 'Upscaled' },
    'result.time': { ar: 'الشغل خد {s} ثانية على جهازك.', en: 'The work took {s} seconds on your device.' },
    'result.download': { ar: 'نزّل الصورة', en: 'Download the image' }
  };

  T.init({ dict: DICT });

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel'), info = T.$('#fileinfo');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var file = null, imgEl = null, busy = false, engine = null;

  function tr(key, vars) {
    var s = T.t(key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error(src)); };
      document.head.appendChild(s);
    });
  }

  function ensureEngine() {
    if (engine) return Promise.resolve(engine);
    return loadScript('../vendor/upscale/tf.min.js')
      .then(function () { return loadScript('../vendor/upscale/upscaler.min.js'); })
      .then(function () {
        var tf = window.tf;
        if (!tf || !tf.setBackend) throw new Error('tf');
        return tf.ready().then(function () {
          if (tf.getBackend && tf.getBackend() === 'webgl') return;
          return tf.setBackend('webgl');
        }).then(function () {
          if (tf.getBackend() !== 'webgl') throw new Error('nowebgl');
        });
      })
      .then(function () {
        var U = window.Upscaler || (window.upscaler && window.upscaler.Upscaler);
        if (!U) throw new Error('upscaler');
        engine = new U({ model: { path: '../vendor/upscale/models/x2/model.json', scale: 2 } });
        return engine;
      });
  }

  function pick(f) {
    if (!f) return;
    T.clearResult();
    T.progress(null);
    T.status('', '');
    var url = URL.createObjectURL(f);
    var img = new Image();
    img.onload = function () {
      file = f;
      imgEl = img;
      info.innerHTML = '<bdi>' + String(f.name || 'image').replace(/[&<>"]/g, '') + '</bdi><br><bdi>' +
        tr('info.file', { dims: '<bdi dir="ltr">' + img.naturalWidth + '×' + img.naturalHeight + '</bdi>', size: T.humanBytes(f.size) }) + '</bdi>';
      panel.hidden = false;
      runBtn.disabled = false;
      T.status('', '');
    };
    img.onerror = function () { T.status('err', tr('status.notimage')); };
    img.src = url;
  }

  function run() {
    if (busy || !imgEl) return;
    var w = imgEl.naturalWidth;
    if (w > 1200) { T.status('warn', tr('status.big')); return; }
    busy = true;
    runBtn.disabled = true;
    T.clearResult();
    T.status('info', engine ? tr('status.working') : tr('status.loading'));
    var t0 = Date.now();
    ensureEngine().then(function (up) {
      T.status('info', tr('status.working'));
      return up.upscale(imgEl, { output: 'base64' });
    }).then(function (out) {
      var secs = ((Date.now() - t0) / 1000).toFixed(1);
      busy = false;
      runBtn.disabled = false;
      T.status('ok', tr('status.done'));
      var beforeUrl = imgEl.src;
      var html = '<h2>' + tr('result.title') + '</h2>' +
        '<div class="pair">' +
          '<figure><figcaption>' + tr('result.before') + ' · <bdi dir="ltr">' + imgEl.naturalWidth + '×' + imgEl.naturalHeight + '</bdi>' + '</figcaption>' +
            '<img src="' + beforeUrl + '" alt=""></figure>' +
          '<figure><figcaption>' + tr('result.after') + ' · <bdi dir="ltr">' + (imgEl.naturalWidth * 2) + '×' + (imgEl.naturalHeight * 2) + '</bdi>' + '</figcaption>' +
            '<img src="' + out + '" alt=""></figure>' +
        '</div>' +
        '<p class="hint">' + tr('result.time', { s: secs }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>';
      T.result(html);
      T.$('#dl').addEventListener('click', function () {
        var a = document.createElement('a');
        a.href = out;
        a.download = (String(file.name || 'image').replace(/\.[^.]+$/, '') || 'image') + '-2x.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }).catch(function (err) {
      busy = false;
      runBtn.disabled = false;
      var m = String(err && (err.message || err));
      T.status('err', m === 'nowebgl' ? tr('status.nowebgl') : tr('status.failed', { err: m }));
    });
  }

  T.dropzone(drop, input, function (files) { pick(files[0]); });
  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    file = null; imgEl = null; input.value = '';
    panel.hidden = true;
    T.clearResult(); T.progress(null); T.status('', '');
  });

  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
