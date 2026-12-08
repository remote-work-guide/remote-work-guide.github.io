/* Extract text from a PDF — pdf.js text layer, assembled in the page. */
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
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var modeSel = T.$('#mode'), rangeEl = T.$('#range'), nameEl = T.$('#outname');
  var doc = null, bytes = null, count = 0, name = '', busy = false;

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
    }).catch(function () {
      panel.hidden = true; doc = null; bytes = null;
      T.status('err', tr('status.badfile'));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  /* Words to lines: a jump in the baseline y means a new line. */
  function pageText(index) {
    return doc.getPage(index + 1).then(function (page) {
      return page.getTextContent().then(function (tc) {
        var out = '', lastY = null, lastX = null;
        tc.items.forEach(function (item) {
          var str = item.str;
          if (!str) return;
          var y = item.transform ? item.transform[5] : null;
          var x = item.transform ? item.transform[4] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 2.2) {
            out += '\n';
          } else if (lastX !== null && x !== null && x - lastX > 1 && out && !/\s$/.test(out)) {
            out += ' ';
          }
          out += str;
          if (y !== null) lastY = y;
          if (x !== null && str) lastX = x + (item.width || 0);
        });
        return out.replace(/[ \t]+\n/g, '\n').trim();
      });
    });
  }

  function run() {
    if (busy || !doc) return;
    var pages;
    try { pages = parseRange(rangeEl.value, count); }
    catch (e) { T.status('err', tr('err.range')); return; }

    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var texts = [], i = 0;

    function step() {
      if (i >= pages.length) return done();
      T.status('info', tr('status.reading', { i: i + 1, n: pages.length }));
      pageText(pages[i]).then(function (t) {
        texts.push({ index: pages[i], text: t });
        i++; T.progress(i / pages.length);
        step();
      }).catch(function (err) {
        busy = false; runBtn.disabled = false; T.progress(null);
        T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
      });
    }

    function done() {
      T.progress(null); busy = false; runBtn.disabled = false;
      var base = (nameEl.value || name).replace(/\.(pdf|txt)$/i, '') || 'text';
      var empty = texts.filter(function (t) { return !t.text; }).length;
      var note = empty ? '<p class="hint">' + esc(tr('status.empty', { i: texts.filter(function (t) { return !t.text; }).map(function (t) { return t.index + 1; }).join(', ') })) + '</p>' : '';

      if (modeSel.value === 'each') {
        var files = texts.map(function (t) {
          return { name: base + '-p' + (t.index + 1) + '.txt', data: new TextEncoder().encode(t.text + '\n') };
        });
        var zip = T.zip(files);
        var zn = base + '-text.zip';
        T.status('ok', tr('status.done'));
        T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.zip', { name: bdi(zn), files: bdi(files.length), size: bdi(T.humanBytes(zip.size)) }) + '</p>' +
          '<div class="row"><button class="btn btn-primary" type="button" id="dlz">' + tr('result.downloadZip') + '</button></div>' + note);
        T.$('#dlz').addEventListener('click', function () { T.download(zip, zn); });
        return;
      }

      var all = texts.map(function (t) {
        return '--- صفحة ' + (t.index + 1) + ' ---\n' + t.text;
      }).join('\n\n');
      var bytesOut = new TextEncoder().encode(all + '\n');
      var blob = new Blob([bytesOut], { type: 'text/plain;charset=utf-8' });
      var fn = base + '.txt';
      T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), chars: bdi(all.length), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>' +
        '<p class="hint" style="margin-top:12px">' + tr('result.preview') + '</p><div id="preview" dir="auto">' + esc(all.slice(0, 900)) + '</div>' + note);
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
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
