/* Print PDF as poster — cut each page into tiles that print on normal paper. */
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
  var gridSel = T.$('#grid'), paperSel = T.$('#paper'), ovSel = T.$('#overlap'), nameEl = T.$('#outname');
  var bytes = null, count = 0, name = '', busy = false;

  var PAPER = { a4: [595.28, 841.89], a3: [841.89, 1190.55], letter: [612, 792] };
  var GRID = { '2x2': [2, 2], '3x3': [3, 3], '2x3': [2, 3], '3x2': [3, 2], '4x4': [4, 4] };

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

  function run() {
    if (busy || !bytes) return;
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    T.status('info', tr('status.working'));
    var paper = PAPER[paperSel.value] || PAPER.a4;
    var g = GRID[gridSel.value] || GRID['2x2'];
    var cols = g[0], rows = g[1];
    var ov = (parseFloat(ovSel.value) || 0) * 2.83465;
    var src = null, out = null, tiles = 0;
    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (d) {
      src = d;
      return PDFLib.PDFDocument.create();
    }).then(function (o) {
      out = o;
      return out.embedPages(src.getPages());
    }).then(function (pages) {
      pages.forEach(function (e, pi) {
        var scale = paper[0] / (e.width / cols);
        var tw = e.width / cols * scale, th = e.height / rows * scale, H = e.height * scale;
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            var pg = out.addPage([tw + ov, th + ov]);
            pg.drawPage(e, { x: -c * tw, y: -(H - (r + 1) * th), width: e.width * scale, height: H });
            tiles++;
          }
        }
        T.progress((pi + 1) / pages.length);
      });
      return out.save({ useObjectStreams: false });
    }).then(function (buf) {
      var fn = ((nameEl.value || (name || 'document') + '-poster').replace(/\.pdf$/i, '')) + '.pdf';
      var blob = new Blob([buf], { type: 'application/pdf' });
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.tiles', { n: bdi(count), tiles: bdi(tiles), grid: bdi(cols + '×' + rows) }) + '</p>' +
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
