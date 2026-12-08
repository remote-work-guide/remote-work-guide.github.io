/* Watermark a PDF — text layer on each page, in the browser. */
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

  var COLORS = {
    gray: PDFLib.rgb(0.45, 0.47, 0.5),
    red: PDFLib.rgb(0.72, 0.2, 0.14),
    blue: PDFLib.rgb(0.15, 0.32, 0.6)
  };

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var textEl = T.$('#text'), layoutEl = T.$('#layout'), angleEl = T.$('#angle');
  var opacityEl = T.$('#opacity'), colorEl = T.$('#color'), sizeEl = T.$('#size');
  var rangeEl = T.$('#range'), nameEl = T.$('#outname');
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
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      T.status('', '');
    }).catch(function () {
      panel.hidden = true; bytes = null;
      T.status('err', tr('status.badfile'));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function stamp(page, font, text, opts) {
    var W = page.getWidth(), H = page.getHeight();
    var size = opts.size || Math.min(96, Math.max(18, W / Math.max(6, text.length) * 1.15));
    var tw = font.widthOfTextAtSize(text, size);
    var color = COLORS[opts.color] || COLORS.gray;

    if (opts.layout === 'tile') {
      var stepX = Math.max(tw + 40, 120), stepY = Math.max(size * 3, 90);
      for (var y = H - stepY / 2; y > -stepY; y -= stepY) {
        for (var x = -stepX / 2; x < W + stepX; x += stepX) {
          page.drawText(text, {
            x: x, y: y, size: size, font: font, color: color, opacity: opts.opacity,
            rotate: PDFLib.degrees(opts.angle)
          });
        }
      }
      return;
    }
    page.drawText(text, {
      x: (W - tw * Math.cos(Math.PI * opts.angle / 180)) / 2,
      y: (H - tw * Math.sin(Math.PI * opts.angle / 180)) / 2 - size * 0.35,
      size: size, font: font, color: color, opacity: opts.opacity,
      rotate: PDFLib.degrees(opts.angle)
    });
  }

  function run() {
    if (busy || !bytes) return;
    var text = (textEl.value || '').trim();
    if (!text) { T.status('err', tr('warn.latin')); return; }
    if (!/^[\x20-\x7E]+$/.test(text)) { T.status('err', tr('warn.latin')); return; }

    var pages;
    try { pages = parseRange(rangeEl.value, count); }
    catch (e) { T.status('err', tr('err.range')); return; }

    busy = true; runBtn.disabled = true; T.clearResult();
    T.status('info', tr('status.working')); T.progress(0.3);

    var opts = {
      layout: layoutEl.value,
      angle: parseInt(angleEl.value, 10) || 0,
      opacity: parseFloat(opacityEl.value) || 0.15,
      color: colorEl.value,
      size: parseInt(sizeEl.value, 10) || 0
    };

    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (doc) {
      return doc.embedFont(PDFLib.StandardFonts.HelveticaBold).then(function (font) {
        var list = doc.getPages();
        pages.forEach(function (i) { stamp(list[i], font, text, opts); });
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
