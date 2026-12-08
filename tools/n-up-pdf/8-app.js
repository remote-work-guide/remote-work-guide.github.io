/* N-up — several PDF pages placed on each printed sheet. */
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
  var perSel = T.$('#per'), paperSel = T.$('#paper'), nameEl = T.$('#outname');
  var bytes = null, count = 0, name = '', busy = false;

  var PAPER = { a4: [595.28, 841.89], letter: [612, 792] };
  var LAYOUT = {
    "2": { cols: 2, rows: 1, landscape: true },
    "4": { cols: 2, rows: 2, landscape: false },
    "6": { cols: 3, rows: 2, landscape: true },
    "9": { cols: 3, rows: 3, landscape: false }
  };

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    }).then(function (d) {
      count = d.getPageCount();
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      T.status('', '');
    }).catch(function (err) {
      panel.hidden = true; bytes = null; count = 0;
      T.status('err', T.pdfFail(err));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function place(sheet, emb, pw, ph, rot, cx, cy, cw, ch) {
    var r = ((rot % 360) + 360) % 360, s, w, h, x, y;
    if (r === 0) {
      s = Math.min(cw / pw, ch / ph); w = pw * s; h = ph * s;
      sheet.drawPage(emb, { x: cx + (cw - w) / 2, y: cy + (ch - h) / 2, width: w, height: h });
    } else if (r === 180) {
      s = Math.min(cw / pw, ch / ph); w = pw * s; h = ph * s;
      x = cx + (cw - w) / 2 + w; y = cy + (ch - h) / 2 + h;
      sheet.drawPage(emb, { x: x, y: y, width: w, height: h, rotate: PDFLib.degrees(180) });
    } else if (r === 90) {
      s = Math.min(cw / ph, ch / pw); w = pw * s; h = ph * s;
      x = cx + (cw - h) / 2 + h; y = cy + (ch - w) / 2;
      sheet.drawPage(emb, { x: x, y: y, width: w, height: h, rotate: PDFLib.degrees(90) });
    } else {
      s = Math.min(cw / ph, ch / pw); w = pw * s; h = ph * s;
      x = cx + (cw - h) / 2; y = cy + (ch - w) / 2 + w;
      sheet.drawPage(emb, { x: x, y: y, width: w, height: h, rotate: PDFLib.degrees(270) });
    }
  }

  function run() {
    if (busy || !bytes) return;
    var per = perSel.value, lay = LAYOUT[per] || LAYOUT["2"];
    var paper = PAPER[paperSel.value] || PAPER.a4;
    var W = lay.landscape ? paper[1] : paper[0];
    var H = lay.landscape ? paper[0] : paper[1];
    var margin = 14, gap = 8;
    var cw = (W - 2 * margin - (lay.cols - 1) * gap) / lay.cols;
    var ch = (H - 2 * margin - (lay.rows - 1) * gap) / lay.rows;
    var slots = lay.cols * lay.rows;

    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);

    PDFLib.PDFDocument.load(bytes, { updateMetadata: false }).then(function (src) {
      return PDFLib.PDFDocument.create().then(function (out) {
        var i = 0;
        function sheetStep() {
          if (i >= count) return out.save({ useObjectStreams: true });
          var sheet = out.addPage([W, H]);
          var batch = [];
          for (var j = 0; j < slots && i + j < count; j++) batch.push(src.getPage(i + j));
          T.status('info', tr('status.sheet', { i: Math.floor(i / slots) + 1, n: Math.ceil(count / slots) }));
          return out.embedPages(batch).then(function (embs) {
            for (var j = 0; j < embs.length; j++) {
              var p = batch[j], sz = p.getSize(), rot = p.getRotation().angle;
              var col = j % lay.cols, row = Math.floor(j / lay.cols);
              var cx = margin + col * (cw + gap);
              var cy = H - margin - (row + 1) * ch - row * gap;
              place(sheet, embs[j], sz.width, sz.height, rot, cx, cy, cw, ch);
            }
            i += slots;
            T.progress(Math.min(1, i / count));
            return sheetStep();
          });
        }
        return sheetStep();
      });
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-' + per + 'up').replace(/\.pdf$/i, '')) + '.pdf';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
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
