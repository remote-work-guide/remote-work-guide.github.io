/* Rotate PDF pages — all or a chosen set, written into the file, in the browser. */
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
  var grid = T.$('#grid'), info = T.$('#fileinfo');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset'), angleSel = T.$('#angle');
  var bytes = null, count = 0, name = '', sel = {}, busy = false;

  function selected() {
    var out = [];
    for (var i = 0; i < count; i++) if (sel[i]) out.push(i);
    return out;
  }

  function paint() {
    T.$$('.pcell', grid).forEach(function (b) {
      var i = parseInt(b.getAttribute('data-i'), 10);
      b.setAttribute('data-on', sel[i] ? '1' : '0');
      b.setAttribute('aria-pressed', sel[i] ? 'true' : 'false');
    });
    info.innerHTML = tr('info.count', { n: bdi(selected().length), total: bdi(count) });
    runBtn.disabled = selected().length === 0;
  }

  function build() {
    grid.innerHTML = '';
    for (var i = 0; i < count; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pcell';
      b.setAttribute('data-i', String(i));
      b.setAttribute('data-on', '0');
      b.setAttribute('aria-pressed', 'false');
      b.textContent = String(i + 1);
      b.addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-i'), 10);
        if (sel[idx]) delete sel[idx]; else sel[idx] = 1;
        paint();
      });
      grid.appendChild(b);
    }
    paint();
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
      sel = {};
      for (var i = 0; i < count; i++) sel[i] = 1;
      panel.hidden = false;
      build();
      T.status('', '');
    }).catch(function () {
      panel.hidden = true; bytes = null;
      T.status('err', tr('status.badfile'));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function run() {
    if (busy || !bytes) return;
    var pages = selected();
    if (!pages.length) { T.status('err', tr('err.nopages')); return; }
    busy = true; runBtn.disabled = true; T.clearResult();
    T.status('info', tr('status.working')); T.progress(0.3);

    var delta = parseInt(angleSel.value, 10) || 90;
    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (doc) {
      var list = doc.getPages();
      pages.forEach(function (i) {
        var page = list[i];
        var cur = page.getRotation().angle || 0;
        var next = ((cur + delta) % 360 + 360) % 360;
        page.setRotation(PDFLib.degrees(next));
      });
      return doc.save({ useObjectStreams: true });
    }).then(function (out) {
      var blob = new Blob([out], { type: 'application/pdf' });
      var fn = name + '-rotated.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () {
      busy = false; runBtn.disabled = selected().length === 0;
    });
  }

  T.$('#all').addEventListener('click', function () {
    for (var i = 0; i < count; i++) sel[i] = 1;
    paint();
  });
  T.$('#none').addEventListener('click', function () { sel = {}; paint(); });

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; count = 0; sel = {}; name = '';
    panel.hidden = true; grid.innerHTML = ''; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
