/* PDF to PNG — one PNG file per page, packed in a ZIP. */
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
  function zipUtf8(blob) {
    return blob.arrayBuffer().then(function (ab) {
      var u = new Uint8Array(ab), dv = new DataView(ab), i = 0, guard = 0;
      while (i + 4 <= u.length && guard++ < 400000) {
        if (u[i] === 0x50 && u[i + 1] === 0x4b && u[i + 2] === 0x03 && u[i + 3] === 0x04) {
          dv.setUint16(i + 6, dv.getUint16(i + 6, true) | 0x0800, true);
          var nl = dv.getUint16(i + 26, true), el = dv.getUint16(i + 28, true), cs = dv.getUint32(i + 18, true);
          i = i + 30 + nl + el + cs; continue;
        }
        if (u[i] === 0x50 && u[i + 1] === 0x4b && u[i + 2] === 0x01 && u[i + 3] === 0x02) {
          dv.setUint16(i + 8, dv.getUint16(i + 8, true) | 0x0800, true);
          var a = dv.getUint16(i + 28, true), b = dv.getUint16(i + 30, true), c = dv.getUint16(i + 32, true);
          i = i + 46 + a + b + c; continue;
        }
        i++;
      }
      return new Blob([u], { type: 'application/zip' });
    });
  }
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var dpiSel = T.$('#dpi'), rangeEl = T.$('#range'), nameEl = T.$('#outname');
  var doc = null, bytes = null, count = 0, name = '', busy = false;

  function parseRange(text, total) {
    if (!text || !text.trim()) { var all = []; for (var i = 0; i < total; i++) all.push(i); return all; }
    var out = [], seen = {};
    text.split(',').forEach(function (part) {
      part = part.trim(); if (!part) return;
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

  function renderPage(index, scale) {
    return doc.getPage(index + 1).then(function (page) {
      var vp1 = page.getViewport({ scale: 1 });
      var px = vp1.width * scale * vp1.height * scale, s = scale;
      if (px > 36e6) s = scale * Math.sqrt(36e6 / px);
      var vp = page.getViewport({ scale: s });
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(vp.width));
      c.height = Math.max(1, Math.round(vp.height));
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      return page.render({ canvasContext: g, viewport: vp, background: '#fff' }).promise.then(function () {
        return new Promise(function (res, rej) {
          c.toBlob(function (blob) { blob ? res(blob) : rej(new Error('encode failed')); }, 'image/png');
        });
      });
    });
  }

  function run() {
    if (busy || !doc) return;
    var pages;
    try { pages = parseRange(rangeEl.value, count); } catch (e) { T.status('err', tr('err.range')); return; }
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var scale = (parseInt(dpiSel.value, 10) || 150) / 72;
    var base = (name || 'document').replace(/[\\/:*?"<>|]+/g, '_');
    var files = [], i = 0;
    function step() {
      if (i >= pages.length) return Promise.resolve();
      var idx = pages[i];
      T.status('info', tr('status.page', { i: i + 1, n: pages.length }));
      return renderPage(idx, scale).then(function (blob) {
        return blob.arrayBuffer().then(function (ab) {
          files.push({ name: base + '-p' + (idx + 1) + '.png', data: new Uint8Array(ab) });
          i++; T.progress(i / pages.length);
          return step();
        });
      });
    }
    step().then(function () { return zipUtf8(T.zip(files)); }).then(function (blob) {
      var fn = ((nameEl.value || base + '-png').replace(/\.zip$/i, '')) + '.zip';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.zip', { name: bdi(fn), files: bdi(files.length), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dlz">' + tr('result.downloadZip') + '</button></div>');
      T.$('#dlz').addEventListener('click', function () { T.download(blob, fn); });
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
