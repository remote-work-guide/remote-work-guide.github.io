/* Remove PDF pages — mark pages, keep the rest, in the browser. */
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
  var runBtn = T.$('#run'), resetBtn = T.$('#reset'), rangeEl = T.$('#range');
  var bytes = null, count = 0, name = '', cut = {}, busy = false;

  function cutCount() {
    var n = 0;
    for (var i = 0; i < count; i++) if (cut[i]) n++;
    return n;
  }

  function paint() {
    T.$$('.pcell', grid).forEach(function (b) {
      var i = parseInt(b.getAttribute('data-i'), 10);
      b.setAttribute('data-on', cut[i] ? '2' : '0');
      b.setAttribute('aria-pressed', cut[i] ? 'true' : 'false');
    });
    var n = cutCount();
    info.innerHTML = tr('info.count', { n: bdi(n), left: bdi(count - n) });
    runBtn.disabled = n === 0 || n >= count;
  }

  function build() {
    grid.innerHTML = '';
    for (var i = 0; i < count; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pcell';
      b.setAttribute('data-i', String(i));
      b.textContent = String(i + 1);
      b.addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-i'), 10);
        if (cut[idx]) delete cut[idx]; else cut[idx] = 1;
        paint();
      });
      grid.appendChild(b);
    }
    paint();
  }

  function parseRange(text) {
    var out = [];
    text.split(',').forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
      if (!m) throw new Error('range');
      var a = parseInt(m[1], 10), b = m[2] ? parseInt(m[2], 10) : a;
      if (a > b) { var t = a; a = b; b = t; }
      for (var n = a; n <= b; n++) if (n >= 1 && n <= count) out.push(n - 1);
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
      cut = {};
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
    var n = cutCount();
    if (n === 0) { T.status('err', tr('err.nopages')); return; }
    if (n >= count) { T.status('err', tr('err.allpages')); return; }

    busy = true; runBtn.disabled = true; T.clearResult();
    T.status('info', tr('status.working')); T.progress(0.25);

    var keep = [];
    for (var i = 0; i < count; i++) if (!cut[i]) keep.push(i);

    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (src) {
      return PDFLib.PDFDocument.create().then(function (out) {
        return out.copyPages(src, keep).then(function (pages) {
          pages.forEach(function (p) { out.addPage(p); });
          return out.save({ useObjectStreams: true });
        });
      });
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var fn = name + '-trimmed.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () {
      busy = false; runBtn.disabled = cutCount() === 0 || cutCount() >= count;
    });
  }

  T.$('#apply').addEventListener('click', function () {
    var list;
    try { list = parseRange(rangeEl.value); }
    catch (e) { T.status('err', tr('err.range')); return; }
    list.forEach(function (i) { cut[i] = 1; });
    paint(); T.status('', '');
  });
  T.$('#none').addEventListener('click', function () { cut = {}; paint(); });

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; count = 0; cut = {}; name = '';
    panel.hidden = true; grid.innerHTML = ''; input.value = ''; rangeEl.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
