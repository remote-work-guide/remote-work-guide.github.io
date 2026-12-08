/* PDF to Word — text layer to DOCX, built in the browser. */
(function () {
  'use strict';
  var T = window.Tools;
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
  var rangeEl = T.$('#range'), nameEl = T.$('#outname'), breaksEl = T.$('#breaks');
  var doc = null, bytes = null, count = 0, name = '', busy = false, libPromise = null;

  function loadDocx() {
    if (window.docx) return Promise.resolve(window.docx);
    if (libPromise) return libPromise;
    libPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'vendor/docx.min.js';
      s.onload = function () { resolve(window.docx); };
      s.onerror = function () { reject(new Error('docx did not load')); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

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
    T.clearResult(); T.status('info', tr('status.reading', { i: 1, n: 1 })); T.progress(null);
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

  /* Words to lines: a jump in the baseline y starts a new line. */
  function pageLines(index) {
    return doc.getPage(index + 1).then(function (page) {
      return page.getTextContent().then(function (tc) {
        var lines = [], cur = '', lastY = null, lastX = null;
        tc.items.forEach(function (item) {
          var str = item.str;
          if (!str) return;
          var y = item.transform ? item.transform[5] : null;
          var x = item.transform ? item.transform[4] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 2.2) {
            if (cur.trim()) lines.push(cur.trim());
            cur = '';
          } else if (lastX !== null && x !== null && x - lastX > 1 && cur && !/\s$/.test(cur)) {
            cur += ' ';
          }
          cur += str;
          if (y !== null) lastY = y;
          if (x !== null && str) lastX = x + (item.width || 0);
        });
        if (cur.trim()) lines.push(cur.trim());
        return lines;
      });
    });
  }

  function run() {
    if (busy || !doc) return;
    var pages;
    try { pages = parseRange(rangeEl.value, count); }
    catch (e) { T.status('err', tr('err.range')); return; }

    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    T.status('info', tr('status.lib'));

    var collected = [], i = 0, wordCount = 0;

    function step() {
      if (i >= pages.length) return build();
      T.status('info', tr('status.reading', { i: i + 1, n: pages.length }));
      pageLines(pages[i]).then(function (lines) {
        collected.push({ index: pages[i], lines: lines });
        lines.forEach(function (l) { wordCount += l.split(/\s+/).filter(Boolean).length; });
        i++; T.progress(0.8 * i / pages.length);
        step();
      }).catch(function (err) {
        busy = false; runBtn.disabled = false; T.progress(null);
        T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
      });
    }

    function build() {
      if (!wordCount) {
        T.progress(null); busy = false; runBtn.disabled = false;
        T.status('warn', tr('status.empty'));
        return;
      }
      T.status('info', tr('status.building'));
      loadDocx().then(function (docx) {
        var kids = [];
        collected.forEach(function (page, k) {
          if (k > 0 && breaksEl.checked) {
            kids.push(new docx.Paragraph({ text: '', pageBreakBefore: true }));
          }
          page.lines.forEach(function (line) {
            kids.push(new docx.Paragraph({ children: [new docx.TextRun({ text: line })] }));
          });
        });
        var d = new docx.Document({ sections: [{ properties: {}, children: kids }] });
        return docx.Packer.toBlob(d);
      }).then(function (blob) {
        var fn = ((nameEl.value || name).replace(/\.(pdf|docx)$/i, '') || 'document') + '.docx';
        T.progress(null); T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), words: bdi(wordCount), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
        T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
      }).catch(function (err) {
        T.progress(null);
        T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
      }).then(function () { busy = false; runBtn.disabled = false; });
    }

    step();
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    doc = null; bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = ''; rangeEl.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
