/* Redact a PDF — draw black boxes, and the pages that carry them are rebuilt
   as images so the text underneath is gone, not just covered. */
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
  var prev = T.$('#preview'), canvas = T.$('#page');
  var prevBtn = T.$('#prev'), nextBtn = T.$('#next'), pageLbl = T.$('#pageLbl');
  var countLbl = T.$('#count'), clearBtn = T.$('#clearboxes'), dpiSel = T.$('#dpi');
  var nameEl = T.$('#outname');

  var bytes = null, doc = null, count = 0, name = '', busy = false;
  var pageIndex = 0, pageW = 0, pageH = 0, boxes = {}, drag = null;

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    boxes = {};
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return window.ToolsThumbs.loadPdfJs().then(function (pdfjs) {
        return pdfjs.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
      });
    }).then(function (d) {
      doc = d; count = d.numPages; pageIndex = 0;
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      T.status('', '');
      return drawPage();
    }).catch(function (err) {
      panel.hidden = true; doc = null; bytes = null;
      T.status('err', T.pdfFail(err));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function paintBoxes() {
    Array.prototype.slice.call(prev.querySelectorAll('.box,.tmp')).forEach(function (el) { el.remove(); });
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    var sx = rect.width / pageW, sy = rect.height / pageH;
    (boxes[pageIndex] || []).forEach(function (b) {
      var el = document.createElement('div');
      el.className = 'box';
      el.style.left = (b.x * sx) + 'px';
      el.style.top = (b.y * sy) + 'px';
      el.style.width = (b.w * sx) + 'px';
      el.style.height = (b.h * sy) + 'px';
      prev.appendChild(el);
    });
    if (drag && drag.tmp) {
      var t = drag.tmp;
      var el2 = document.createElement('div');
      el2.className = 'tmp';
      el2.style.left = (Math.min(t.x, t.x + t.w) * sx) + 'px';
      el2.style.top = (Math.min(t.y, t.y + t.h) * sy) + 'px';
      el2.style.width = (Math.abs(t.w) * sx) + 'px';
      el2.style.height = (Math.abs(t.h) * sy) + 'px';
      prev.appendChild(el2);
    }
  }

  function paintCount() {
    var total = 0;
    Object.keys(boxes).forEach(function (k) { total += boxes[k].length; });
    countLbl.innerHTML = tr('boxes.count', { n: bdi(total) });
    clearBtn.disabled = !(boxes[pageIndex] && boxes[pageIndex].length);
  }

  function drawPage() {
    if (!doc) return Promise.resolve();
    pageLbl.innerHTML = tr('page.of', { i: bdi(pageIndex + 1), n: bdi(count) });
    prevBtn.disabled = pageIndex === 0;
    nextBtn.disabled = pageIndex >= count - 1;
    var width = Math.max(240, Math.min(680, prev.clientWidth || 320));
    return window.ToolsThumbs.render(name + ':' + (bytes ? bytes.length : 0), bytes, pageIndex, canvas, width)
      .then(function () { return doc.getPage(pageIndex + 1); })
      .then(function (page) {
        var vp = page.getViewport({ scale: 1 });
        pageW = vp.width; pageH = vp.height;
        paintBoxes(); paintCount();
      }).catch(function () {});
  }

  function toPdfPoint(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * pageW,
      y: (e.clientY - rect.top) / rect.height * pageH
    };
  }

  prev.addEventListener('pointerdown', function (e) {
    if (!doc) return;
    var p = toPdfPoint(e);
    drag = { sx: p.x, sy: p.y, tmp: { x: p.x, y: p.y, w: 0, h: 0 } };
    try { prev.setPointerCapture(e.pointerId); } catch (err) {}
    paintBoxes();
  });
  prev.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var p = toPdfPoint(e);
    drag.tmp = { x: drag.sx, y: drag.sy, w: p.x - drag.sx, h: p.y - drag.sy };
    paintBoxes();
  });
  prev.addEventListener('pointerup', function (e) {
    if (!drag) return;
    var p = toPdfPoint(e);
    var x = Math.min(drag.sx, p.x), y = Math.min(drag.sy, p.y);
    var w = Math.abs(p.x - drag.sx), h = Math.abs(p.y - drag.sy);
    drag = null;
    if (w >= 4 && h >= 4) {
      if (!boxes[pageIndex]) boxes[pageIndex] = [];
      boxes[pageIndex].push({ x: x, y: y, w: w, h: h });
    }
    paintBoxes(); paintCount();
  });

  prevBtn.addEventListener('click', function () { if (pageIndex > 0) { pageIndex--; drawPage(); } });
  nextBtn.addEventListener('click', function () { if (pageIndex < count - 1) { pageIndex++; drawPage(); } });
  clearBtn.addEventListener('click', function () {
    boxes[pageIndex] = [];
    paintBoxes(); paintCount();
  });

  function renderWithBoxes(index, scale) {
    return doc.getPage(index + 1).then(function (page) {
      var vp1 = page.getViewport({ scale: 1 });
      var px = vp1.width * scale * vp1.height * scale, s = scale;
      if (px > 30e6) s = scale * Math.sqrt(30e6 / px);
      var vp = page.getViewport({ scale: s });
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(vp.width));
      c.height = Math.max(1, Math.round(vp.height));
      var g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      return page.render({ canvasContext: g, viewport: vp, background: '#fff' }).promise.then(function () {
        g.fillStyle = '#000';
        (boxes[index] || []).forEach(function (b) {
          g.fillRect(Math.round(b.x * s), Math.round(b.y * s), Math.ceil(b.w * s), Math.ceil(b.h * s));
        });
        return new Promise(function (res, rej) {
          c.toBlob(function (blob) { blob ? res(blob) : rej(new Error('encode failed')); }, 'image/png');
        });
      }).then(function (blob) {
        return blob.arrayBuffer().then(function (ab) {
          return { png: new Uint8Array(ab), w: vp1.width, h: vp1.height };
        });
      });
    });
  }

  function run() {
    if (busy || !doc) return;
    var marked = Object.keys(boxes).filter(function (k) { return boxes[k] && boxes[k].length; });
    if (!marked.length) { T.status('err', tr('err.nobox')); return; }
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var scale = (parseInt(dpiSel.value, 10) || 150) / 72;

    PDFLib.PDFDocument.load(bytes, { updateMetadata: false }).then(function (src) {
      return PDFLib.PDFDocument.create().then(function (out) {
        var i = 0;
        function step() {
          if (i >= count) return out.save({ useObjectStreams: true });
          var idx = i++;
          T.status('info', tr('status.page', { i: idx + 1, n: count }));
          if (boxes[idx] && boxes[idx].length) {
            return renderWithBoxes(idx, scale).then(function (img) {
              return out.embedPng(img.png).then(function (emb) {
                var page = out.addPage([img.w, img.h]);
                page.drawImage(emb, { x: 0, y: 0, width: img.w, height: img.h });
                T.progress(i / count);
                return step();
              });
            });
          }
          return out.copyPages(src, [idx]).then(function (pages) {
            out.addPage(pages[0]);
            T.progress(i / count);
            return step();
          });
        }
        return step();
      });
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-redacted').replace(/\.pdf$/i, '')) + '.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.pages', { n: bdi(marked.length) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; doc = null; count = 0; name = ''; boxes = {}; drag = null;
    panel.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
