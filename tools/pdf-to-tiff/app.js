/* PDF to TIFF — every page rendered and written as a real TIFF, in the browser. */
(function () {
  'use strict';
  var T = window.Tools;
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
  var dpiSel = T.$('#dpi'), rangeEl = T.$('#range'), nameEl = T.$('#outname'), modeSel = T.$('#mode');
  var doc = null, bytes = null, count = 0, name = '', busy = false, vendorReady = false;

  function loadVendor() {
    if (window.UTIF) { vendorReady = true; return Promise.resolve(); }
    return new Promise(function (res, rej) {
      T.status('info', tr('status.vendor'));
      var s = document.createElement('script');
      s.src = 'vendor/UTIF.js'; s.async = true;
      s.onload = function () { window.UTIF ? (vendorReady = true, res()) : rej(new Error(tr('err.vendor'))); };
      s.onerror = function () { rej(new Error(tr('err.vendor'))); };
      document.head.appendChild(s);
    });
  }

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

  /* PackBits, one row at a time: TIFF 6.0 packs each row separately. */
  function packBitsRow(src, start, len) {
    var out = [], i = 0;
    while (i < len) {
      var run = 1;
      while (i + run < len && run < 128 && src[start + i + run] === src[start + i]) run++;
      if (run >= 2) {
        out.push((257 - run) & 0xff, src[start + i]);
        i += run;
      } else {
        var s0 = i, lit = 0;
        while (i < len && lit < 128) {
          if (i + 2 < len && src[start + i] === src[start + i + 1] && src[start + i] === src[start + i + 2]) break;
          i++; lit++;
        }
        if (lit === 0) { lit = 1; i = s0 + 1; }
        out.push(lit - 1);
        for (var m = 0; m < lit; m++) out.push(src[start + s0 + m]);
      }
    }
    return out;
  }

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
        var w = c.width, h = c.height, data = g.getImageData(0, 0, w, h).data;
        var rgb = new Uint8Array(w * h * 3);
        for (var i = 0, j = 0; i < data.length; i += 4) { rgb[j++] = data[i]; rgb[j++] = data[i + 1]; rgb[j++] = data[i + 2]; }
        var stride = w * 3, rows = [], byteLen = 0;
        for (var y = 0; y < h; y++) {
          var packed = packBitsRow(rgb, y * stride, stride);
          var arr = new Uint8Array(packed.length);
          arr.set(packed);
          rows.push(arr); byteLen += arr.length;
        }
        return { w: w, h: h, rows: rows, byteLen: byteLen };
      });
    });
  }

  /* One TIFF, one IFD per page, strip offsets patched after the header length is known. */
  function buildTiff(pages, dpi) {
    var UTIF = window.UTIF;
    function ifds(offsets) {
      return pages.map(function (p, ix) {
        return { 't256': [p.w], 't257': [p.h], 't258': [8, 8, 8], 't259': [32773], 't262': [2],
                 't273': [offsets ? offsets[ix] : 0], 't277': [3], 't278': [p.h], 't279': [p.byteLen],
                 't282': [Math.round(dpi)], 't283': [Math.round(dpi)], 't284': [1], 't296': [2],
                 't305': ['browser tools (UTIF.js)'] };
      });
    }
    var probe = new Uint8Array(UTIF.encode(ifds(null)));
    var L = probe.length, pos = L + (L % 2), offsets = [];
    pages.forEach(function (p) {
      offsets.push(pos);
      pos += p.byteLen + (p.byteLen % 2);
    });
    var head = new Uint8Array(UTIF.encode(ifds(offsets)));
    if (head.length !== L) throw new Error('layout');
    var buf = new Uint8Array(pos);
    buf.set(head, 0);
    pages.forEach(function (p, ix) {
      var at = offsets[ix];
      for (var r = 0; r < p.rows.length; r++) { buf.set(p.rows[r], at); at += p.rows[r].length; }
    });
    return buf;
  }

  function run() {
    if (busy || !doc) return;
    var pages;
    try { pages = parseRange(rangeEl.value, count); } catch (e) { T.status('err', tr('err.range')); return; }
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var dpi = parseInt(dpiSel.value, 10) || 150;
    var scale = dpi / 72;
    var base = (name || 'document').replace(/[\\/:*?"<>|]+/g, '_');
    var multi = modeSel.value === 'one';
    var out = [], i = 0;
    loadVendor().then(function () {
      function step() {
        if (i >= pages.length) return Promise.resolve();
        var idx = pages[i];
        T.status('info', tr('status.page', { i: i + 1, n: pages.length }));
        return renderPage(idx, scale).then(function (p) {
          if (multi) out.push(p);
          else out.push({ page: idx, tif: buildTiff([p], dpi) });
          i++; T.progress(i / pages.length);
          return step();
        });
      }
      return step();
    }).then(function () {
      if (multi) {
        var tif = buildTiff(out, dpi);
        var fn = ((nameEl.value || base + '-tiff').replace(/\.(zip|tif|tiff)$/i, '')) + '.tif';
        var blob = new Blob([tif], { type: 'image/tiff' });
        T.progress(null); T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
          tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
          '<p class="hint">' + tr('result.multi', { n: bdi(pages.length) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
        T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
        return null;
      }
      var files = out.map(function (o) {
        return { name: base + '-p' + (o.page + 1) + '.tif', data: o.tif };
      });
      return zipUtf8(T.zip(files)).then(function (blob) {
        var fn = ((nameEl.value || base + '-tiff').replace(/\.zip$/i, '')) + '.zip';
        T.progress(null); T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
          tr('result.zip', { name: bdi(fn), files: bdi(files.length), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dlz">' + tr('result.downloadZip') + '</button></div>');
        T.$('#dlz').addEventListener('click', function () { T.download(blob, fn); });
      });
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
