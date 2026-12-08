/* Crop PDF margins — automatic white trim or fixed margins, in the browser. */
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

  var MM = 72 / 25.4;
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var modeSel = T.$('#mode'), rangeEl = T.$('#range'), nameEl = T.$('#outname');
  var NAME_DEFAULT = nameEl ? nameEl.value : '';
  var bytes = null, count = 0, name = '', busy = false, doc = null;

  function showManual() {
    var manual = modeSel.value === 'manual';
    ['top', 'right', 'bottom', 'left'].forEach(function (id) {
      T.$('#f-' + id).hidden = !manual;
    });
  }

  function parseRange(text, total) {
    if (!text || !text.trim()) {
      var all = [];
      for (var i = 0; i < total; i++) all.push(i);
      return all;
    }
    var out = [], seen = {};
    text.split(',').forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
      if (!m) throw new Error('range');
      var a = parseInt(m[1], 10), b = m[2] ? parseInt(m[2], 10) : a;
      if (a > b) { var t = a; a = b; b = t; }
      for (var n = a; n <= b; n++) if (n >= 1 && n <= total && !seen[n]) { seen[n] = 1; out.push(n - 1); }
    });
    if (!out.length) throw new Error('range');
    return out;
  }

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
      if (nameEl && nameEl.value === NAME_DEFAULT) nameEl.value = name + '-cropped';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      T.status('', '');
    }).catch(function (err) {
      panel.hidden = true; doc = null; bytes = null;
      T.status('err', T.pdfFail(err));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/.test(f.name) || f.type === 'application/pdf'; }
  });
  modeSel.addEventListener('change', showManual);

  /* Bounding box of non-white pixels, in page fractions. */
  function contentBox(index) {
    return doc.getPage(index + 1).then(function (page) {
      var vp = page.getViewport({ scale: 0.6 });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      var g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      return page.render({ canvasContext: g, viewport: vp, background: '#fff' }).promise.then(function () {
        var d = g.getImageData(0, 0, canvas.width, canvas.height).data;
        var W = canvas.width, H = canvas.height;
        var minX = W, minY = H, maxX = -1, maxY = -1;
        for (var y = 0; y < H; y++) {
          for (var x = 0; x < W; x++) {
            var o = (y * W + x) * 4;
            if (d[o] < 244 || d[o + 1] < 244 || d[o + 2] < 244) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX < 0) return null;
        return { l: minX / W, r: 1 - (maxX + 1) / W, t: minY / H, b: 1 - (maxY + 1) / H };
      });
    });
  }

  function run() {
    if (busy || !doc) return;
    var pages;
    try { pages = parseRange(rangeEl.value, count); }
    catch (e) { T.status('err', tr('err.range')); return; }

    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var auto = modeSel.value === 'auto';
    var pad = 3 * MM;

    var boxes = {};
    var i = 0;

    function next() {
      if (i >= pages.length) return apply();
      var idx = pages[i];
      T.status('info', tr('status.scan', { i: i + 1, n: pages.length }));
      contentBox(idx).then(function (b) {
        if (b) boxes[idx] = b;
        i++; T.progress(0.7 * i / pages.length);
        next();
      }).catch(function (err) {
        busy = false; runBtn.disabled = false; T.progress(null);
        T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
      });
    }

    function apply() {
      T.status('info', tr('status.working'));
      PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (out) {
        var list = out.getPages();
        pages.forEach(function (idx) {
          var page = list[idx];
          var W = page.getWidth(), H = page.getHeight();
          var left, right, top, bottom;
          if (auto) {
            var b = boxes[idx];
            if (!b) { return; }
            left = b.l * W - pad; right = b.r * W - pad; top = b.t * H - pad; bottom = b.b * H - pad;
            if (left < 0) left = 0;
            if (right < 0) right = 0;
            if (top < 0) top = 0;
            if (bottom < 0) bottom = 0;
          } else {
            left = (parseFloat(T.$('#left').value) || 0) * MM;
            right = (parseFloat(T.$('#right').value) || 0) * MM;
            top = (parseFloat(T.$('#top').value) || 0) * MM;
            bottom = (parseFloat(T.$('#bottom').value) || 0) * MM;
          }
          var w = W - left - right, h = H - top - bottom;
          if (w < 20 || h < 20) return;
          page.setCropBox(left, bottom, w, h);
        });
        return out.save({ useObjectStreams: true });
      }).then(function (outBytes) {
        var blob = new Blob([outBytes], { type: 'application/pdf' });
        var fn = ((nameEl.value || name + '-cropped').replace(/\.pdf$/i, '')) + '.pdf';
        T.progress(null); T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
        T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
      }).catch(function (err) {
        T.progress(null);
        T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
      }).then(function () { busy = false; runBtn.disabled = false; });
    }

    next();
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; doc = null; count = 0; name = '';
    panel.hidden = true; input.value = ''; rangeEl.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
