/* PDF to PowerPoint — every page becomes a picture on its own slide. */
(function () {
  'use strict';
  var T = window.Tools, PDFLib = window.PDFLib;
  T.init({ dict: window.__TOOL_DICT });

  function tr(k, v) {
    var s = T.t(k);
    if (v) Object.keys(v).forEach(function (x) { s = s.replace('{' + x + '}', v[x]); });
    return s;
  }
  function bdi(s) {
    return '<bdi>' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</bdi>';
  }
  function inch(pt) { return pt / 72; }

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var dpiSel = T.$('#dpi'), nameEl = T.$('#outname');
  var doc = null, bytes = null, count = 0, name = '', busy = false;

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return window.ToolsThumbs.loadPdfJs().then(function (pdfjs) {
        return pdfjs.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
      });
    }).then(function (d) {
      doc = d; count = d.numPages;
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      T.status('', '');
    }).catch(function (err) {
      panel.hidden = true; doc = null; bytes = null;
      T.status('err', T.pdfFail(err));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function renderPage(index, scale) {
    return doc.getPage(index + 1).then(function (page) {
      var vp1 = page.getViewport({ scale: 1 });
      var px = vp1.width * scale * vp1.height * scale, s = scale;
      if (px > 30e6) s = scale * Math.sqrt(30e6 / px);
      var vp = page.getViewport({ scale: s });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      var g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      return page.render({ canvasContext: g, viewport: vp, background: '#fff' }).promise.then(function () {
        return { data: canvas.toDataURL('image/jpeg', 0.9), w: vp1.width, h: vp1.height };
      });
    });
  }

  function run() {
    if (busy || !doc) return;
    if (typeof window.PptxGenJS !== 'function') {
      T.status('err', tr('err.nolib'));
      return;
    }
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var scale = (parseInt(dpiSel.value, 10) || 150) / 72;
    var pages = Math.min(count, 60);

    renderPage(0, scale).then(function (first) {
      var W = inch(first.w), H = inch(first.h);
      var pptx = new window.PptxGenJS();
      pptx.defineLayout({ name: 'PAGE', width: W, height: H });
      pptx.layout = 'PAGE';
      var slide = pptx.addSlide();
      slide.addImage({ data: first.data, x: 0, y: 0, w: W, h: H });

      function step(i) {
        if (i >= pages) return Promise.resolve();
        T.status('info', tr('status.slide', { i: i + 1, n: pages }));
        return renderPage(i, scale).then(function (img) {
          var pw = inch(img.w), ph = inch(img.h);
          var k = Math.min(W / pw, H / ph);
          var w = pw * k, h = ph * k;
          var s = pptx.addSlide();
          s.addImage({ data: img.data, x: (W - w) / 2, y: (H - h) / 2, w: w, h: h });
          T.progress((i + 1) / pages);
          return step(i + 1);
        });
      }

      return step(1).then(function () {
        return pptx.write({ outputType: 'blob' });
      }).then(function (blob) {
        var fn = ((nameEl.value || name + '-slides').replace(/\.pptx$/i, '')) + '.pptx';
        T.progress(null); T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
          tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
          '<p class="hint">' + tr('result.count', { n: bdi(pages) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
        T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
      });
    }).catch(function (err) {
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () {
      T.progress(null); busy = false; runBtn.disabled = false;
    });
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    doc = null; bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
