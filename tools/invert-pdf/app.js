/* Invert PDF colours — pages rendered and rebuilt as images in the browser. */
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

  var MODE = 'invert';
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var dpiSel = T.$('#dpi'), rangeEl = T.$('#range'), nameEl = T.$('#outname'), modeSel = T.$('#mode');
  var doc = null, bytes = null, count = 0, name = '', busy = false;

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

  function transform(data, bw) {
    for (var i = 0; i < data.length; i += 4) {
      var r = data[i], g = data[i + 1], b = data[i + 2];
      if (MODE === 'gray') {
        var v = 0.299 * r + 0.587 * g + 0.114 * b;
        if (bw) v = v < 160 ? 0 : 255;
        data[i] = data[i + 1] = data[i + 2] = v;
      } else if (MODE === 'invert') {
        data[i] = 255 - r; data[i + 1] = 255 - g; data[i + 2] = 255 - b;
      }
    }
  }

  function renderPage(index, scale, bw) {
    return doc.getPage(index + 1).then(function (page) {
      var vp1 = page.getViewport({ scale: 1 });
      var px = vp1.width * scale * vp1.height * scale;
      var s = scale;
      if (px > 36e6) s = scale * Math.sqrt(36e6 / px);
      var vp = page.getViewport({ scale: s });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      var g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      return page.render({ canvasContext: g, viewport: vp, background: '#fff' }).promise.then(function () {
        if (MODE !== 'raster') {
          var img = g.getImageData(0, 0, canvas.width, canvas.height);
          transform(img.data, bw);
          g.putImageData(img, 0, 0);
        }
        return new Promise(function (resolve, reject) {
          canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('encode failed')); }, 'image/png');
        });
      }).then(function (blob) {
        return blob.arrayBuffer().then(function (ab) {
          return { png: new Uint8Array(ab), w: vp1.width, h: vp1.height };
        });
      });
    });
  }

  function run() {
    if (busy || !doc) return;
    var pages;
    try { pages = parseRange(rangeEl.value, count); }
    catch (e) { T.status('err', tr('err.range')); return; }

    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var scale = (parseInt(dpiSel.value, 10) || 150) / 72;
    var bw = modeSel && modeSel.value === 'bw';

    PDFLib.PDFDocument.create().then(function (out) {
      var i = 0;
      function step() {
        if (i >= pages.length) return out.save({ useObjectStreams: true });
        var idx = pages[i];
        T.status('info', tr('status.working', { i: i + 1, n: pages.length }));
        return renderPage(idx, scale, bw).then(function (img) {
          return out.embedPng(img.png).then(function (embedded) {
            var page = out.addPage([img.w, img.h]);
            page.drawImage(embedded, { x: 0, y: 0, width: img.w, height: img.h });
            i++; T.progress(i / pages.length);
            return step();
          });
        });
      }
      return step();
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-inverted').replace(/\.pdf$/i, '')) + '.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    doc = null; bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = ''; rangeEl.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
