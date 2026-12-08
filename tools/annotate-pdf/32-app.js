/* Annotate PDF — draw on the page, then bake the drawing into the PDF as a transparent layer. */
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
  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel'), wrap = T.$('#anno');
  var cv = T.$('#cv'), ov = T.$('#ov'), g2 = ov.getContext('2d');
  var info = T.$('#fileinfo'), pager = T.$('#pager'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var nameEl = T.$('#outname');
  var pdfjsDoc = null, srcBytes = null, pageNo = 0, total = 0, name = '', busy = false;
  var mode = 'text', color = '#e11d48', lw = 3;
  var anns = {}, drag = null, scaleRef = 1;

  function pageAnns(i) { return anns[i] || (anns[i] = []); }
  function anyAnns() { var n = 0; Object.keys(anns).forEach(function (k) { n += anns[k].length; }); return n; }

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    T.readArrayBuffer(file).then(function (buf) {
      srcBytes = new Uint8Array(buf);
      return window.ToolsThumbs.loadPdfJs().then(function (pdfjs) {
        return pdfjs.getDocument({ data: srcBytes.slice(0), isEvalSupported: false }).promise;
      });
    }).then(function (d) {
      pdfjsDoc = d; total = d.numPages; pageNo = 0; anns = {};
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false; wrap.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(total), size: bdi(T.humanBytes(file.size)) });
      return drawPage();
    }).catch(function (err) {
      panel.hidden = true; wrap.hidden = true; pdfjsDoc = null;
      T.status('err', T.pdfFail(err));
    });
  }
  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function drawPage() {
    if (!pdfjsDoc) return Promise.resolve();
    pager.textContent = tr('pager', { i: pageNo + 1, n: total });
    return pdfjsDoc.getPage(pageNo + 1).then(function (page) {
      var maxW = Math.min(900, wrap.clientWidth || 700);
      var vp1 = page.getViewport({ scale: 1 });
      var scale = maxW / vp1.width;
      var vp = page.getViewport({ scale: scale });
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      ov.width = cv.width; ov.height = cv.height;
      scaleRef = cv.width;
      var g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      return page.render({ canvasContext: g, viewport: vp, background: '#fff' }).promise.then(redraw);
    });
  }

  function redraw() {
    g2.clearRect(0, 0, ov.width, ov.height);
    var W = ov.width, H = ov.height;
    pageAnns(pageNo).forEach(function (a) {
      g2.save();
      if (a.t === 'hl') {
        g2.globalAlpha = 0.35; g2.fillStyle = a.c;
        g2.fillRect(a.x * W, a.y * H, a.w * W, a.h * H);
      } else if (a.t === 'box') {
        g2.strokeStyle = a.c; g2.lineWidth = Math.max(1, a.lw * W); g2.strokeRect(a.x * W, a.y * H, a.w * W, a.h * H);
      } else if (a.t === 'pen') {
        g2.strokeStyle = a.c; g2.lineWidth = Math.max(1, a.lw * W); g2.lineJoin = 'round'; g2.lineCap = 'round';
        g2.beginPath();
        a.pts.forEach(function (p, i) { i ? g2.lineTo(p[0] * W, p[1] * H) : g2.moveTo(p[0] * W, p[1] * H); });
        g2.stroke();
      } else if (a.t === 'text') {
        g2.fillStyle = a.c; g2.font = '600 ' + (a.s * W) + 'px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
        g2.textBaseline = 'top';
        a.txt.split('\n').forEach(function (line, i) { g2.fillText(line, a.x * W, a.y * H + i * a.s * W * 1.25); });
      }
      g2.restore();
    });
  }

  function pos(e) {
    var r = ov.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }

  function textInput(p) {
    var old = wrap.querySelector('.anno-input');
    if (old) old.remove();
    var el = document.createElement('input');
    el.className = 'anno-input'; el.type = 'text';
    el.setAttribute('aria-label', tr('mode.text'));
    var r = ov.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    el.style.left = Math.round(r.left - wr.left + p.x * r.width) + 'px';
    el.style.top = Math.round(r.top - wr.top + p.y * r.height) + 'px';
    el.style.color = color; el.style.borderColor = color;
    wrap.appendChild(el); el.focus();
    function commit() {
      if (el.__done) return;
      el.__done = true;
      var v = el.value.trim();
      if (el.parentNode) el.parentNode.removeChild(el);
      if (!v) return;
      pageAnns(pageNo).push({ t: 'text', x: p.x, y: p.y, txt: v, s: 0.022, c: color });
      redraw(); T.clearResult();
    }
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      if (e.key === 'Escape') { el.__done = true; if (el.parentNode) el.parentNode.removeChild(el); }
    });
    el.addEventListener('blur', commit);
  }

  ov.addEventListener('pointerdown', function (e) {
    if (!pdfjsDoc) return;
    e.preventDefault();
    try { ov.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or already released pointer */ }
    var p = pos(e);
    if (mode === 'text') { textInput(p); return; }
    if (mode === 'pen') drag = { t: 'pen', pts: [[p.x, p.y]], c: color, lw: lw / 400 };
    else drag = { t: mode, x: p.x, y: p.y, w: 0, h: 0, c: color, lw: lw / 400 };
    drag.start = p; drag.tmp = true;
    pageAnns(pageNo).push(drag); redraw();
  });
  ov.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var p = pos(e);
    if (drag.t === 'pen') drag.pts.push([p.x, p.y]);
    else {
      drag.x = Math.min(drag.start.x, p.x); drag.y = Math.min(drag.start.y, p.y);
      drag.w = Math.abs(p.x - drag.start.x); drag.h = Math.abs(p.y - drag.start.y);
    }
    redraw();
  });
  ov.addEventListener('pointerup', function (e) {
    if (!drag) return;
    if (drag.t !== 'pen') {
      var q = pos(e);
      drag.x = Math.min(drag.start.x, q.x); drag.y = Math.min(drag.start.y, q.y);
      drag.w = Math.abs(q.x - drag.start.x); drag.h = Math.abs(q.y - drag.start.y);
    }
    if (drag.t !== 'pen' && drag.w < 0.01 && drag.h < 0.01) {
      var list = pageAnns(pageNo), k = list.indexOf(drag);
      if (k >= 0) list.splice(k, 1);
    }
    drag = null; redraw();
  });

  function setMode(m) {
    mode = m;
    Array.prototype.forEach.call(document.querySelectorAll('#modes button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mode') === m ? 'true' : 'false');
    });
  }
  document.querySelectorAll('#modes button').forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });
  document.querySelectorAll('#colors button').forEach(function (b) {
    b.addEventListener('click', function () {
      color = b.getAttribute('data-color');
      document.querySelectorAll('#colors button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    });
  });
  T.$('#size').addEventListener('input', function (e) { lw = parseInt(e.target.value, 10) || 3; });
  T.$('#undo').addEventListener('click', function () { pageAnns(pageNo).pop(); redraw(); T.clearResult(); });
  T.$('#clear').addEventListener('click', function () { anns[pageNo] = []; redraw(); T.clearResult(); });
  T.$('#prev').addEventListener('click', function () { if (pageNo > 0) { pageNo--; drawPage(); } });
  T.$('#next').addEventListener('click', function () { if (pageNo < total - 1) { pageNo++; drawPage(); } });

  function overlayPng(pageIdx) {
    return pdfjsDoc.getPage(pageIdx + 1).then(function (page) {
      var vp1 = page.getViewport({ scale: 1 });
      var scale = Math.min(3, Math.max(1.5, 1600 / vp1.width));
      var vp = page.getViewport({ scale: scale });
      var W = Math.round(vp.width), H = Math.round(vp.height);
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var g = c.getContext('2d');
      pageAnns(pageIdx).forEach(function (a) {
        g.save();
        if (a.t === 'hl') { g.globalAlpha = 0.35; g.fillStyle = a.c; g.fillRect(a.x * W, a.y * H, a.w * W, a.h * H); }
        else if (a.t === 'box') { g.strokeStyle = a.c; g.lineWidth = Math.max(1, a.lw * W); g.strokeRect(a.x * W, a.y * H, a.w * W, a.h * H); }
        else if (a.t === 'pen') {
          g.strokeStyle = a.c; g.lineWidth = Math.max(1, a.lw * W); g.lineJoin = 'round'; g.lineCap = 'round';
          g.beginPath(); a.pts.forEach(function (p, i) { i ? g.lineTo(p[0] * W, p[1] * H) : g.moveTo(p[0] * W, p[1] * H); }); g.stroke();
        } else if (a.t === 'text') {
          g.fillStyle = a.c; g.font = '600 ' + (a.s * W) + 'px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
          g.textBaseline = 'top';
          a.txt.split('\n').forEach(function (line, i) { g.fillText(line, a.x * W, a.y * H + i * a.s * W * 1.25); });
        }
        g.restore();
      });
      return new Promise(function (res, rej) {
        c.toBlob(function (b) { b ? b.arrayBuffer().then(function (ab) { res(new Uint8Array(ab)); }) : rej(new Error('png')); }, 'image/png');
      });
    });
  }

  function run() {
    if (busy || !pdfjsDoc) return;
    if (!anyAnns()) { T.status('err', tr('err.empty')); return; }
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var pages = Object.keys(anns).filter(function (k) { return anns[k] && anns[k].length; }).map(Number).sort(function (a, b) { return a - b; });
    var doc = null, i = 0;
    PDFLib.PDFDocument.load(srcBytes, { ignoreEncryption: false }).then(function (d) {
      doc = d;
      function step() {
        if (i >= pages.length) return Promise.resolve();
        T.status('info', tr('status.page', { i: i + 1, n: pages.length }));
        var idx = pages[i];
        return overlayPng(idx).then(function (png) {
          return doc.embedPng(png).then(function (img) {
            var pg = doc.getPage(idx);
            var sz = pg.getSize();
            pg.drawImage(img, { x: 0, y: 0, width: sz.width, height: sz.height });
            i++; T.progress(i / pages.length);
            return step();
          });
        });
      }
      return step();
    }).then(function () {
      return doc.save({ useObjectStreams: false });
    }).then(function (out) {
      var fn = ((nameEl.value || (name || 'document') + '-annotated').replace(/\.pdf$/i, '')) + '.pdf';
      var blob = new Blob([out], { type: 'application/pdf' });
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.pages', { n: bdi(pages.length) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }
  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    pdfjsDoc = null; srcBytes = null; anns = {}; pageNo = 0; total = 0; name = '';
    panel.hidden = true; wrap.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
  setMode('text');
})();
