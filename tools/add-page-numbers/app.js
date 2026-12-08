/* Add page numbers — a text layer on each page, in the browser. */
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
  var posSel = T.$('#pos'), fmtSel = T.$('#fmt'), startEl = T.$('#start');
  var sizeSel = T.$('#size'), skipEl = T.$('#skip'), rangeEl = T.$('#range'), nameEl = T.$('#outname');
  var NAME_DEFAULT = nameEl ? nameEl.value : '';
  var bytes = null, count = 0, name = '', busy = false;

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
      return PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false });
    }).then(function (doc) {
      count = doc.getPageCount();
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      if (nameEl && nameEl.value === NAME_DEFAULT) nameEl.value = name + '-numbered';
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

  function label(fmt, n, total) {
    if (fmt === 'n/N') return n + ' / ' + total;
    if (fmt === '-n-') return '- ' + n + ' -';
    return String(n);
  }

  function run() {
    if (busy || !bytes) return;
    var pages;
    try { pages = parseRange(rangeEl.value, count); }
    catch (e) { T.status('err', tr('err.range')); return; }

    var skipFirst = skipEl.checked;
    var start = parseInt(startEl.value, 10);
    if (isNaN(start)) start = 1;
    var size = parseInt(sizeSel.value, 10) || 12;
    var pos = posSel.value, fmt = fmtSel.value;
    var margin = 28;

    busy = true; runBtn.disabled = true; T.clearResult();
    T.status('info', tr('status.working')); T.progress(0.3);

    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (doc) {
      return doc.embedFont(PDFLib.StandardFonts.Helvetica).then(function (font) {
        var list = doc.getPages();
        var total = pages.length;
        pages.forEach(function (i, k) {
          if (skipFirst && k === 0) return;
          var page = list[i];
          var text = label(fmt, start + k, start + total - 1);
          var w = font.widthOfTextAtSize(text, size);
          var W = page.getWidth(), H = page.getHeight();
          var x = pos === 'br' || pos === 'tr' ? W - margin - w : (pos === 'bl' ? margin : (W - w) / 2);
          var y = pos === 'tc' || pos === 'tr' ? H - margin - size : margin;
          page.drawText(text, { x: x, y: y, size: size, font: font, color: PDFLib.rgb(0.25, 0.27, 0.3) });
        });
        return doc.save({ useObjectStreams: true });
      });
    }).then(function (out) {
      var blob = new Blob([out], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-numbered').replace(/\.pdf$/i, '')) + '.pdf';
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
    bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = ''; rangeEl.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
