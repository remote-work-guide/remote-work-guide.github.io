/* Rearrange — put the pages of a PDF in a different order, in the browser. */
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

  var MAXTHUMB = 200;
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), grid = T.$('#grid'), orderEl = T.$('#order');
  var runBtn = T.$('#run'), revBtn = T.$('#rev'), resetBtn = T.$('#reset'), nameEl = T.$('#outname');
  var bytes = null, count = 0, name = '', busy = false, order = [], thumbs = [];

  function paintOrder() {
    orderEl.value = order.join(', ');
    thumbs.forEach(function (el) {
      var at = order.indexOf(el.dataset.page | 0);
      el.classList.toggle('on', at >= 0);
      el.querySelector('i').textContent = at >= 0 ? at + 1 : '';
    });
  }

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    order = []; thumbs = []; grid.innerHTML = '';
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    }).then(function (d) {
      count = d.getPageCount();
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      T.status('', '');
      var shown = Math.min(count, MAXTHUMB);
      var i = 0;
      function step() {
        if (i >= shown) {
          if (shown < count) {
            var m = document.createElement('p');
            m.className = 'more';
            m.textContent = tr('more.thumbs', { n: bdi(shown), total: bdi(count) });
            grid.appendChild(m);
          }
          T.progress(null); T.status('', '');
          return;
        }
        var n = i++;
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'pg';
        el.dataset.page = n + 1;
        el.setAttribute('aria-label', tr('thumb.label', { n: n + 1 }));
        var c = document.createElement('canvas');
        var b = document.createElement('b');
        b.textContent = n + 1;
        var badge = document.createElement('i');
        el.appendChild(c); el.appendChild(b); el.appendChild(badge);
        grid.appendChild(el);
        thumbs.push(el);
        el.addEventListener('click', function () {
          order.push(n + 1);
          paintOrder();
        });
        T.progress((n + 1) / shown);
        return window.ToolsThumbs.render(name + ':' + file.size, bytes, n, c, 160).then(step).catch(function () { return step(); });
      }
      step();
    }).catch(function (err) {
      panel.hidden = true; bytes = null; count = 0;
      T.status('err', T.pdfFail(err));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function parseOrder(text) {
    if (!text || !text.trim()) return null;
    var out = [], parts = text.split(/[,\s]+/);
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      var n = parseInt(parts[i], 10);
      if (!isFinite(n) || String(n) !== parts[i].replace(/^0+/, '') && String(n) !== parts[i]) {
        if (!isFinite(n)) throw new Error('order');
      }
      if (n < 1 || n > count) throw new Error('order');
      out.push(n - 1);
    }
    if (!out.length) throw new Error('order');
    return out;
  }

  function run() {
    if (busy || !bytes) return;
    var idx;
    try {
      idx = parseOrder(orderEl.value);
    } catch (e) {
      T.status('err', tr('err.order', { n: bdi(count) }));
      return;
    }
    if (!idx) {
      idx = [];
      for (var i = 0; i < count; i++) idx.push(i);
    }
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(null);
    T.status('info', tr('status.working'));

    PDFLib.PDFDocument.load(bytes, { updateMetadata: false }).then(function (src) {
      return PDFLib.PDFDocument.create().then(function (out) {
        return out.copyPages(src, idx).then(function (pages) {
          pages.forEach(function (p) { out.addPage(p); });
          return out.save({ useObjectStreams: true });
        });
      });
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-reordered').replace(/\.pdf$/i, '')) + '.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.count', { n: bdi(idx.length) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }

  runBtn.addEventListener('click', run);
  revBtn.addEventListener('click', function () {
    var cur = null;
    try { cur = parseOrder(orderEl.value); } catch (e) { cur = null; }
    if (!cur) {
      cur = [];
      for (var i = 0; i < count; i++) cur.push(i);
    }
    order = cur.slice().reverse().map(function (x) { return x + 1; });
    paintOrder();
  });
  resetBtn.addEventListener('click', function () {
    bytes = null; count = 0; name = ''; order = []; thumbs = [];
    grid.innerHTML = ''; orderEl.value = '';
    panel.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
