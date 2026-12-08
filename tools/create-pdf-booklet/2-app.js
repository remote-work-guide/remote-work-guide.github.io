/* PDF booklet — saddle-stitch imposition: two pages per side, in the order a folded stack needs. */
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
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var sizeSel = T.$('#sheet'), nameEl = T.$('#outname');
  var bytes = null, count = 0, name = '', busy = false;

  var SHEETS = { a4: [841.89, 595.28], a3: [1190.55, 841.89], letter: [792, 612] };

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false });
    }).then(function (d) {
      count = d.getPageCount();
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      T.status('', '');
    }).catch(function (err) {
      panel.hidden = true; bytes = null;
      T.status('err', T.pdfFail(err));
    });
  }
  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  /* Saddle stitch: sheet i (0-based) front = [n-2i, 1+2i], back = [2+2i, n-2i-1]. */
  function imposition(n) {
    var sides = [];
    for (var i = 0; i < n / 4; i++) {
      sides.push([n - 2 * i, 1 + 2 * i]);
      sides.push([2 + 2 * i, n - 2 * i - 1]);
    }
    return sides;
  }

  function run() {
    if (busy || !bytes) return;
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    T.status('info', tr('status.working'));
    var sheet = SHEETS[sizeSel.value] || SHEETS.a4;
    var padded = Math.ceil(count / 4) * 4;
    var sides = imposition(padded);
    var src = null, out = null, embedded = [];
    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (d) {
      src = d;
      return PDFLib.PDFDocument.create();
    }).then(function (o) {
      out = o;
      return out.embedPages(src.getPages());
    }).then(function (pages) {
      embedded = pages;
      var half = sheet[0] / 2;
      sides.forEach(function (side, si) {
        var pg = out.addPage([sheet[0], sheet[1]]);
        side.forEach(function (num, k) {
          if (num < 1 || num > count) return;
          var e = embedded[num - 1];
          var scale = Math.min(half / e.width, sheet[1] / e.height);
          var w = e.width * scale, h = e.height * scale;
          var x = k === 0 ? (half - w) / 2 : half + (half - w) / 2;
          pg.drawPage(e, { x: x, y: (sheet[1] - h) / 2, width: w, height: h });
        });
        T.progress((si + 1) / sides.length);
      });
      return out.save({ useObjectStreams: false });
    }).then(function (buf) {
      var fn = ((nameEl.value || (name || 'document') + '-booklet').replace(/\.pdf$/i, '')) + '.pdf';
      var blob = new Blob([buf], { type: 'application/pdf' });
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.info', { n: bdi(count), sheets: bdi(sides.length / 2), sides: bdi(sides.length), padded: bdi(padded - count) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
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
