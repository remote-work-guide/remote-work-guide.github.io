/* Watermark a PDF — the text is drawn on a canvas (so Arabic and any other script
   shape correctly) and placed on each page as a transparent image. */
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

  var CSS_COLORS = { gray: '#737a80', red: '#b83324', blue: '#265299' };

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var textEl = T.$('#text'), layoutEl = T.$('#layout'), angleEl = T.$('#angle');
  var opacityEl = T.$('#opacity'), colorEl = T.$('#color'), sizeEl = T.$('#size');
  var rangeEl = T.$('#range'), nameEl = T.$('#outname');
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
      if (nameEl && nameEl.value === NAME_DEFAULT) nameEl.value = name + '-watermarked';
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

  var FONT_CSS = '700 100px system-ui, -apple-system, "Segoe UI", "Noto Sans Arabic", Arial, sans-serif';

  /* Text to a transparent PNG. The browser shapes Arabic, so no letter is lost. */
  function textCanvas(text, colorCss, pxWidth) {
    var probe = document.createElement('canvas').getContext('2d');
    probe.font = FONT_CSS;
    var w0 = Math.max(1, probe.measureText(text).width);
    var h0 = 150;
    var scale = Math.max(0.02, pxWidth / w0);
    var c = document.createElement('canvas');
    c.width = Math.max(8, Math.round(w0 * scale));
    c.height = Math.max(8, Math.round(h0 * scale));
    var g = c.getContext('2d');
    g.font = '700 ' + Math.round(100 * scale) + 'px system-ui, -apple-system, "Segoe UI", "Noto Sans Arabic", Arial, sans-serif';
    g.fillStyle = colorCss;
    g.textBaseline = 'middle';
    g.fillText(text, 0, c.height / 2);
    return c;
  }

  /* Longest run of text that still fits the page once rotated. */
  function fitLength(W, H, angle, ratio, cap) {
    var rad = Math.abs(angle * Math.PI / 180), c = Math.abs(Math.cos(rad)), s = Math.abs(Math.sin(rad));
    var L1 = W / (c + ratio * s + 1e-6);
    var L2 = H / (s + ratio * c + 1e-6);
    var L = Math.min(L1, L2) * 0.94;
    if (cap) L = Math.min(L, cap);
    return L;
  }

  function place(page, img, L, cx, cy, angle, opacity) {
    var h = L * (img.height / img.width);
    var rad = angle * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    page.drawImage(img, {
      x: cx - (L / 2) * cos + (h / 2) * sin,
      y: cy - (L / 2) * sin - (h / 2) * cos,
      width: L, height: h, rotate: PDFLib.degrees(angle), opacity: opacity
    });
  }

  function run() {
    if (busy || !bytes) return;
    var text = (textEl.value || '').trim();
    if (!text) { T.status('err', tr('warn.empty')); return; }

    var pages;
    try { pages = parseRange(rangeEl.value, count); }
    catch (e) { T.status('err', tr('err.range')); return; }

    busy = true; runBtn.disabled = true; T.clearResult();
    T.status('info', tr('status.working')); T.progress(0.2);

    var opts = {
      layout: layoutEl.value,
      angle: parseInt(angleEl.value, 10) || 0,
      opacity: parseFloat(opacityEl.value) || 0.15,
      color: colorEl.value,
      size: parseInt(sizeEl.value, 10) || 0
    };

    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (doc) {
      var list = doc.getPages();
      var first = list[pages[0]];
      var W = first.getWidth(), H = first.getHeight();
      var px = Math.min(2600, Math.max(600, Math.round((opts.size || W * 0.8) * 3)));
      var canvas = textCanvas(text, CSS_COLORS[opts.color] || CSS_COLORS.gray, px);
      var ratio = canvas.height / canvas.width;
      return doc.embedPng(canvas.toDataURL('image/png')).then(function (img) {
        pages.forEach(function (i) {
          var page = list[i], pw = page.getWidth(), ph = page.getHeight();
          if (opts.layout === 'tile') {
            var Lt = fitLength(pw, ph, opts.angle, ratio, opts.size || 0) / 2.6;
            var stepX = Lt * 1.25, stepY = Math.max(Lt * ratio * 4, 90);
            for (var y = ph - stepY / 2; y > -stepY; y -= stepY) {
              for (var x = 0; x < pw + stepX; x += stepX) place(page, img, Lt, x, y, opts.angle, opts.opacity);
            }
          } else {
            var Ls = fitLength(pw, ph, opts.angle, ratio, opts.size || 0);
            place(page, img, Ls, pw / 2, ph / 2, opts.angle, opts.opacity);
          }
        });
        T.progress(0.8);
        return doc.save({ useObjectStreams: true });
      });
    }).then(function (out) {
      var blob = new Blob([out], { type: 'application/pdf' });
      var base = (nameEl.value || name + '-watermarked').replace(/\.pdf$/i, '');
      var fn = base + '.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () {
      busy = false; runBtn.disabled = false;
    });
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = ''; rangeEl.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
