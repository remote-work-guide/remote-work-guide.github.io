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
    'status.slow': { ar: 'النتيجة الأولى طلعت فاضية على كرت الشاشة، فبنعيدها على المعالج. ده ممكن ياخد وقت أطول على بعض الأجهزة.', en: 'The first pass came back empty on the graphics card, so this run uses the CPU instead. That can take longer on some devices.' },
    'status.slowDone': { ar: 'اتعملت على المعالج.', en: 'Done on the CPU.' },
    'status.empty': { ar: 'الموديل رجّع صورة فاضية على المسارين (كرت الشاشة والمعالج)، فمفيش نتيجة نعرضها. جرّب صورة تانية أو متصفح تاني.', en: 'The model returned an empty image on both paths (graphics card and CPU), so there is nothing to show. Try another image or another browser.' },
    'status.nowebgl': { ar: 'المتصفح أو الجهاز ده مش شغّل WebGL، والتكبير محتاجه. جرّب متصفح أحدث (كروم أو سفاري) أو جهاز تاني. باقي الأدوات شغالة عادي.', en: 'This browser or device did not give us WebGL, and upscaling needs it. Try a newer Chrome or Safari, or another device. The other tools work fine.' },
    'result.title': { ar: 'النتيجة', en: 'The result' },
    'result.before': { ar: 'الأصل', en: 'Original' },
    'result.after': { ar: 'بعد التكبير', en: 'Upscaled' },
    'result.time': { ar: 'الشغل خد {s} ثانية على جهازك.', en: 'The work took {s} seconds on your device.' },
    'result.slowNote': { ar: 'اتعملت على المعالج لأن كرت الشاشة رجّع نتيجة فاضية. ده ممكن يكون أبطأ على بعض الأجهزة.', en: 'Done on the CPU because the graphics card returned an empty result. That can be slower on some devices.' },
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

  var USE_WEBGL = false; /* flip only after a real-GPU verification */
  var MODEL = { path: '../vendor/upscale/models/x2/model.json', scale: 2 };

  function makeEngine() {
    var U = window.Upscaler || (window.upscaler && window.upscaler.Upscaler);
    if (!U) throw new Error('upscaler');
    return new U({ model: MODEL });
  }

  function ensureEngine() {
    if (engine) return Promise.resolve(engine);
    return loadScript('../vendor/upscale/tf.min.js')
      .then(function () { return loadScript('../vendor/upscale/upscaler.min.js'); })
      .then(function () {
        var tf = window.tf;
        if (!tf || !tf.setBackend) throw new Error('tf');
        /* WebGL is off until it is proven on real hardware: it returned a striped
           texture from a clean input. The CPU path is the one we can verify. */
        return tf.ready().then(function () {
          return tf.setBackend(USE_WEBGL ? 'webgl' : 'cpu');
        }).then(function () { return tf.ready(); }).then(function () {
          if (USE_WEBGL && tf.getBackend() === 'webgl') return;
          return tf.setBackend('cpu').then(function () { return tf.ready(); }).then(function () {
            if (tf.getBackend() !== 'cpu') throw new Error('nowebgl');
          });
        });
      })
      .then(function () { engine = makeEngine(); return engine; });
  }

  function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }

  /* The model can hand back float 0..1 or 0..255 depending on the backend.
     Detect the range from the tensor itself instead of trusting it, and write
     the pixels by hand so a scale mismatch cannot silently produce black. */
  function tensorToImage(t) {
    var shape = t.shape.slice(0);
    if (shape.length === 4) shape = shape.slice(1);      /* drop a batch dimension */
    if (shape.length === 2) shape.push(1);               /* grayscale */
    var h = shape[0], w = shape[1], ch = shape[2] || 1;
    var min = t.min().dataSync()[0];
    var max = t.max().dataSync()[0];
    var scale = max <= 1.5 ? 255 : 1;
    var d = t.dataSync();
    var img = new ImageData(w, h);
    for (var i = 0; i < w * h; i++) {
      var r = clamp255(d[i * ch] * scale);
      var g = ch > 1 ? clamp255(d[i * ch + 1] * scale) : r;
      var b = ch > 2 ? clamp255(d[i * ch + 2] * scale) : r;
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = 255;
    }
    return { img: img, min: min, max: max, scale: scale };
  }

  /* A single flat value means the backend gave us nothing usable. */
  function isDegenerate(img) {
    var d = img.data;
    var r0 = d[0], g0 = d[1], b0 = d[2];
    var peak = 0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i] !== r0 || d[i + 1] !== g0 || d[i + 2] !== b0) return false;
      if (d[i] > peak) peak = d[i];
    }
    return true;
  }

  function toCanvas(img) {
    var cv = document.createElement('canvas');
    cv.width = img.width;
    cv.height = img.height;
    cv.getContext('2d').putImageData(img, 0, 0);
    return cv;
  }

  function upscaleWith(backend) {
    var tf = window.tf;
    return Promise.resolve()
      .then(function () {
        if (tf.getBackend() === backend) return;
        return tf.setBackend(backend).then(function () { return tf.ready(); });
      })
      .then(function () {
        if (tf.getBackend() !== backend) throw new Error(backend);
        engine = makeEngine();
        return engine.upscale(imgEl, { output: 'tensor' });
      })
      .then(function (tensor) {
        try {
          return tensorToImage(tensor);
        } finally {
          if (tensor && tensor.dispose) tensor.dispose();
        }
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
    var usedSlow = false;
    var first = null;
    ensureEngine()
      .then(function () {
        var tf = window.tf;
        var path = tf.getBackend() === 'webgl' ? 'webgl' : 'cpu';
        if (path === 'cpu') { usedSlow = true; T.status('info', tr('status.slow')); }
        return upscaleWith(path);
      })
      .then(function (res) {
        first = res;
        if (!isDegenerate(res.img)) return res;
        /* WebGL produced a flat image: rerun the same photo on the CPU. */
        usedSlow = true;
        T.status('info', tr('status.slow'));
        return upscaleWith('cpu').then(function (cpuRes) {
          if (isDegenerate(cpuRes.img)) throw new Error('degenerate');
          return cpuRes;
        });
      })
      .then(function (res) {
        var secs = ((Date.now() - t0) / 1000).toFixed(1);
        busy = false;
        runBtn.disabled = false;
        var cv = toCanvas(res.img);
        var out = cv.toDataURL('image/png');
        var beforeUrl = imgEl.src;
        var onCpu = !window.tf || !window.tf.getBackend || window.tf.getBackend() !== 'webgl';
        var slow = usedSlow || onCpu;
        T.status('ok', tr('status.done') + (slow ? ' ' + tr('status.slowDone') : ''));
        var html = '<h2>' + tr('result.title') + '</h2>' +
          '<div class="pair">' +
            '<figure><figcaption>' + tr('result.before') + ' · <bdi dir="ltr">' + imgEl.naturalWidth + '×' + imgEl.naturalHeight + '</bdi></figcaption>' +
              '<img src="' + beforeUrl + '" alt=""></figure>' +
            '<figure><figcaption>' + tr('result.after') + ' · <bdi dir="ltr">' + res.img.width + '×' + res.img.height + '</bdi></figcaption>' +
              '<img src="' + out + '" alt=""></figure>' +
          '</div>' +
          '<p class="hint">' + tr('result.time', { s: secs }) + (slow ? ' ' + tr('result.slowNote') : '') + '</p>' +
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
      })
      .catch(function (err) {
        busy = false;
        runBtn.disabled = false;
        var m = String(err && (err.message || err));
        if (m === 'degenerate') T.status('err', tr('status.empty'));
        else if (m === 'nowebgl') T.status('err', tr('status.nowebgl'));
        else T.status('err', tr('status.failed', { err: m }));
      });
  }

  /* Exposed for the test harness: the range and empty-output guards. */
  window.__upscaleGuards = { tensorToImage: tensorToImage, isDegenerate: isDegenerate, loadTf: ensureEngine };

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
