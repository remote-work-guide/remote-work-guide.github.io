/* Search a PDF — find a word or phrase and see the page with the hits marked. */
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
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function norm(s) { return String(s).replace(/\s+/g, ' '); }

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var qEl = T.$('#q'), hitsEl = T.$('#hits'), sumEl = T.$('#summary');
  var prev = T.$('#preview'), canvas = T.$('#page'), previewBox = T.$('#previewbox');
  var bytes = null, doc = null, count = 0, name = '', busy = false, hits = [], shown = -1;

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    hits = []; hitsEl.innerHTML = ''; sumEl.textContent = ''; previewBox.hidden = true;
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

  function pageText(page) {
    return page.getTextContent({ includeMarkedContent: false }).then(function (tc) {
      var parts = [], items = [], pos = 0;
      tc.items.forEach(function (it) {
        var s = it.str;
        if (!s) return;
        var m = it.transform || [1, 0, 0, 1, 0, 0];
        items.push({
          start: pos,
          end: pos + s.length,
          x: m[4], y: m[5],
          w: it.width || 0,
          h: Math.abs(m[3]) || it.height || 10
        });
        parts.push(s);
        pos += s.length;
      });
      return { text: parts.join(''), items: items };
    });
  }

  function findIn(pt, q) {
    var hay = pt.text.toLowerCase(), needle = q.toLowerCase();
    var out = [], at = 0, i;
    while (needle && (i = hay.indexOf(needle, at)) !== -1) {
      var end = i + needle.length;
      var rects = pt.items.filter(function (it) { return it.end > i && it.start < end; });
      out.push({
        start: i,
        snippet: norm(pt.text.slice(Math.max(0, i - 45), end + 45)),
        rects: rects.map(function (it) { return { x: it.x, y: it.y, w: it.w, h: it.h }; })
      });
      at = end;
      if (out.length > 400) break;
    }
    return out;
  }

  function showPage(pageIndex) {
    return doc.getPage(pageIndex + 1).then(function (page) {
      var vp1 = page.getViewport({ scale: 1 });
      var width = Math.max(240, Math.min(680, prev.clientWidth || 320));
      return window.ToolsThumbs.render(name + ':' + (bytes ? bytes.length : 0), bytes, pageIndex, canvas, width)
        .then(function () {
          previewBox.hidden = false;
          Array.prototype.slice.call(prev.querySelectorAll('.hl')).forEach(function (el) { el.remove(); });
          var rect = canvas.getBoundingClientRect();
          var sx = rect.width / vp1.width, sy = rect.height / vp1.height;
          hits.filter(function (h) { return h.page === pageIndex; }).forEach(function (h) {
            h.rects.forEach(function (r) {
              var el = document.createElement('div');
              el.className = 'hl';
              el.style.left = (r.x * sx) + 'px';
              el.style.top = ((vp1.height - r.y - r.h) * sy) + 'px';
              el.style.width = Math.max(2, r.w * sx) + 'px';
              el.style.height = Math.max(2, r.h * sy) + 'px';
              prev.appendChild(el);
            });
          });
          prev.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
    });
  }

  function run() {
    if (busy || !doc) return;
    var q = (qEl.value || '').trim();
    if (!q) { T.status('err', tr('err.noq')); return; }
    busy = true; runBtn.disabled = true; hits = []; hitsEl.innerHTML = '';
    T.status('info', tr('status.searching')); T.progress(0);
    var p = 0;
    function step() {
      if (p >= count) return Promise.resolve();
      var idx = p++;
      return doc.getPage(idx + 1).then(pageText).then(function (pt) {
        findIn(pt, q).forEach(function (h) { h.page = idx; hits.push(h); });
        T.progress(idx / count);
        return step();
      });
    }
    step().then(function () {
      T.progress(null);
      var pages = {};
      hits.forEach(function (h) { pages[h.page] = 1; });
      var nPages = Object.keys(pages).length;
      sumEl.innerHTML = hits.length
        ? tr('summary', { n: bdi(hits.length), pages: bdi(nPages) })
        : tr('summary.none', { q: bdi(q) });
      T.status('', '');
      hitsEl.innerHTML = '';
      hits.slice(0, 200).forEach(function (h, i) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = '<span class="pg">' + tr('page.short', { n: bdi(h.page + 1) }) + '</span>' + esc(h.snippet);
        b.addEventListener('click', function () { showPage(h.page); });
        li.appendChild(b);
        hitsEl.appendChild(li);
      });
      if (hits.length) showPage(hits[0].page);
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }

  runBtn.addEventListener('click', run);
  qEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  resetBtn.addEventListener('click', function () {
    bytes = null; doc = null; count = 0; name = ''; hits = [];
    panel.hidden = true; input.value = ''; qEl.value = ''; hitsEl.innerHTML = ''; sumEl.textContent = '';
    previewBox.hidden = true;
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
