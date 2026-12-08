/* PDF to images — every page rendered to JPG/PNG in the browser. */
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

  /* Set the ZIP UTF-8 name flag (bit 11) on every entry, local header and
     central directory, so Arabic file names do not decode as mojibake in
     Windows Explorer, Finder or 7-Zip. Harmless once shell.js does it itself. */
  function zipUtf8(blob) {
    return blob.arrayBuffer().then(function (ab) {
      var u = new Uint8Array(ab), dv = new DataView(ab), i = 0, guard = 0;
      while (i + 4 <= u.length && guard++ < 200000) {
        if (u[i] === 0x50 && u[i + 1] === 0x4b && u[i + 2] === 0x03 && u[i + 3] === 0x04) {
          dv.setUint16(i + 6, dv.getUint16(i + 6, true) | 0x0800, true);
          var nl = dv.getUint16(i + 26, true), el = dv.getUint16(i + 28, true), cs = dv.getUint32(i + 18, true);
          i = i + 30 + nl + el + cs;
          continue;
        }
        if (u[i] === 0x50 && u[i + 1] === 0x4b && u[i + 2] === 0x01 && u[i + 3] === 0x02) {
          dv.setUint16(i + 8, dv.getUint16(i + 8, true) | 0x0800, true);
          var a = dv.getUint16(i + 28, true), b = dv.getUint16(i + 30, true), c = dv.getUint16(i + 32, true);
          i = i + 46 + a + b + c;
          continue;
        }
        i++;
      }
      return new Blob([u], { type: 'application/zip' });
    });
  }

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var fmt = T.$('#format'), dpiSel = T.$('#dpi'), quality = T.$('#quality');
  var rangeEl = T.$('#range'), nameEl = T.$('#outname');
  var doc = null, bytes = null, pageCount = 0, busy = false;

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
      for (var n = a; n <= b; n++) {
        if (n >= 1 && n <= total && !seen[n]) { seen[n] = 1; out.push(n - 1); }
      }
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
      doc = d; pageCount = d.numPages;
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(pageCount), size: bdi(T.humanBytes(file.size)) });
      if (nameEl && nameEl.value === 'page') nameEl.value = file.name.replace(/\.(pdf|jpe?g|png)$/i, '') || 'page';
      T.status('', '');
    }).catch(function (err) {
      doc = null; panel.hidden = true;
      T.status('err', T.pdfFail(err));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function renderPage(index, scale) {
    return doc.getPage(index + 1).then(function (page) {
      var base = page.getViewport({ scale: 1 });
      var px = base.width * scale * base.height * scale;
      var effScale = scale;
      if (px > 40e6) {
        effScale = scale * Math.sqrt(40e6 / px);
        T.status('warn', tr('status.toobig', { i: index + 1, dpi: Math.round(effScale * 72) }));
      }
      var vp = page.getViewport({ scale: effScale });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      var g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      return page.render({ canvasContext: g, viewport: vp, background: '#fff' }).promise.then(function () {
        return new Promise(function (resolve, reject) {
          canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('encode failed')); },
            fmt.value, parseFloat(quality.value));
        });
      });
    });
  }

  function blobBytes(b) {
    return new Promise(function (resolve) {
      var fr = new FileReader();
      fr.onload = function () { resolve(new Uint8Array(fr.result)); };
      fr.readAsArrayBuffer(b);
    });
  }

  function run() {
    if (busy || !doc) return;
    var pages;
    try { pages = parseRange(rangeEl.value, pageCount); }
    catch (e) { T.status('err', tr('err.range')); return; }
    if (!pages.length) { T.status('err', tr('err.nopages')); return; }

    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var scale = (parseInt(dpiSel.value, 10) || 150) / 72;
    var ext = fmt.value === 'image/png' ? 'png' : 'jpg';
    var base = (nameEl.value || 'page').replace(/\.(pdf|jpe?g|png)$/i, '').replace(/[\\/:*?"<>|]+/g, '-') || 'page';
    var out = [], i = 0;

    function step() {
      if (i >= pages.length) return done();
      var idx = pages[i];
      T.status('info', tr('status.rendering', { i: i + 1, n: pages.length }));
      renderPage(idx, scale).then(function (blob) {
        return blobBytes(blob).then(function (u8) {
          out.push({ name: base + '-p' + (idx + 1) + '.' + ext, data: u8, size: blob.size });
          i++; T.progress(i / pages.length);
          step();
        });
      }).catch(function (err) {
        busy = false; runBtn.disabled = false; T.progress(null);
        T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
      });
    }

    function done() {
      T.progress(null); busy = false; runBtn.disabled = false;
      if (out.length === 1) {
        var one = new Blob([out[0].data], { type: fmt.value });
        T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(out[0].name), size: bdi(T.humanBytes(one.size)) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
        T.$('#dl').addEventListener('click', function () { T.download(one, out[0].name); });
      } else {
        var zn = base + '-images.zip';
        zipUtf8(T.zip(out)).then(function (zip) {
          T.status('ok', tr('status.done'));
          T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.zip', { name: bdi(zn), files: bdi(out.length), size: bdi(T.humanBytes(zip.size)) }) + '</p>' +
            '<div class="row"><button class="btn btn-primary" type="button" id="dlz">' + tr('result.downloadZip') + '</button></div>');
          T.$('#dlz').addEventListener('click', function () { T.download(zip, zn); });
        });
      }
    }

    step();
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    doc = null; bytes = null; pageCount = 0;
    panel.hidden = true; input.value = ''; rangeEl.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
