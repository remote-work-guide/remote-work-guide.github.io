/* Change page size — rebuild every page at a new paper size. */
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
  var MM = 2.834645669;
  var SIZES = {
    a4: [595.28, 841.89], a4l: [841.89, 595.28],
    letter: [612, 792], letterl: [792, 612],
    a5: [419.53, 595.28], a3: [841.89, 1190.55]
  };

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var sizeSel = T.$('#size'), modeSel = T.$('#mode'), wEl = T.$('#w'), hEl = T.$('#h'), nameEl = T.$('#outname');
  var bytes = null, count = 0, name = '', busy = false;

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    }).then(function (doc) {
      count = doc.getPageCount();
      var sz = doc.getPage(0).getSize();
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) }) +
        ' · ' + tr('info.first', { w: bdi(Math.round(sz.width / MM)), h: bdi(Math.round(sz.height / MM)) });
      T.status('', '');
    }).catch(function (err) {
      panel.hidden = true; bytes = null;
      T.status('err', T.pdfFail(err));
    });
  }
  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function target() {
    var k = sizeSel.value;
    if (k === 'custom') {
      var w = parseFloat(wEl.value) * MM, h = parseFloat(hEl.value) * MM;
      if (!(w > 20 && h > 20)) return null;
      return [w, h];
    }
    return SIZES[k] || SIZES.a4;
  }

  function place(sheet, emb, pw, ph, rot, W, H, stretch) {
    var r = ((rot % 360) + 360) % 360, s, w, h, x, y;
    if (stretch && r === 0) {
      sheet.drawPage(emb, { x: 0, y: 0, width: W, height: H });
      return;
    }
    if (r === 0 || r === 180) {
      s = Math.min(W / pw, H / ph); w = pw * s; h = ph * s;
      x = (W - w) / 2; y = (H - h) / 2;
      if (r === 180) { x += w; y += h; }
      sheet.drawPage(emb, { x: x, y: y, width: w, height: h, rotate: PDFLib.degrees(r) });
    } else if (r === 90) {
      s = Math.min(W / ph, H / pw); w = pw * s; h = ph * s;
      sheet.drawPage(emb, { x: (W - h) / 2 + h, y: (H - w) / 2, width: w, height: h, rotate: PDFLib.degrees(90) });
    } else {
      s = Math.min(W / ph, H / pw); w = pw * s; h = ph * s;
      sheet.drawPage(emb, { x: (W - h) / 2, y: (H - w) / 2 + w, width: w, height: h, rotate: PDFLib.degrees(270) });
    }
  }

  function run() {
    if (busy || !bytes) return;
    var t = target();
    if (!t) { T.status('err', tr('err.size')); return; }
    var W = t[0], H = t[1], stretch = modeSel.value === 'stretch';
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);

    PDFLib.PDFDocument.load(bytes, { updateMetadata: false }).then(function (src) {
      return PDFLib.PDFDocument.create().then(function (out) {
        var i = 0;
        function step() {
          if (i >= count) return out.save({ useObjectStreams: true });
          var idx = i++;
          T.status('info', tr('status.page', { i: idx + 1, n: count }));
          var srcPage = src.getPage(idx);
          return out.embedPage(srcPage).then(function (emb) {
            var sheet = out.addPage([W, H]);
            var sz = srcPage.getSize(), rot = srcPage.getRotation().angle;
            place(sheet, emb, sz.width, sz.height, rot, W, H, stretch);
            T.progress(i / count);
            return step();
          });
        }
        return step();
      });
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-resized').replace(/\.pdf$/i, '')) + '.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.size', { w: bdi(Math.round(W / MM)), h: bdi(Math.round(H / MM)) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }
  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
