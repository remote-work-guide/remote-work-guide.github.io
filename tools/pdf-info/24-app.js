/* PDF info — read the file's own data, in the browser. */
(function () {
  'use strict';
  var T = window.Tools, PDFLib = window.PDFLib;
  T.init({ dict: window.__TOOL_DICT });

  function tr(k, v) {
    var s = T.t(k);
    if (v) Object.keys(v).forEach(function (x) { s = s.replace('{' + x + '}', v[x]); });
    return s;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function bdi(s) {
    return '<bdi>' + esc(s) + '</bdi>';
  }
  function pretty(s) {
    return String(s).replace(/\((https?:\/\/[^)\s]+)\)/g, function (m, u) {
      try { return '(' + new URL(u).hostname.replace(/^www\./, '') + ')'; } catch (e) { return m; }
    });
  }

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var bytes = null, file = null, busy = false;

  function open(f) {
    if (!f) return;
    T.clearResult(); T.progress(null); T.status('', '');
    T.readArrayBuffer(f).then(function (buf) {
      bytes = new Uint8Array(buf);
      file = f;
      return PDFLib.PDFDocument.load(bytes.slice(), { updateMetadata: false }).then(function () {
        panel.hidden = false;
      });
    }).catch(function (err) {
      panel.hidden = true; bytes = null; file = null;
      T.status('err', T.pdfFail(err));
    });
  }

  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function dateStr(d) {
    if (!d) return null;
    try {
      var dt = d instanceof Date ? d : new Date(d);
      if (isNaN(dt.getTime())) return String(d);
      return dt.toISOString().slice(0, 16).replace('T', ' ');
    } catch (e) { return null; }
  }

  function rowsHtml(pairs) {
    return '<dl id="info-list">' + pairs.map(function (p) {
      return '<div><dt>' + esc(p[0]) + '</dt><dd>' + p[1] + '</dd></div>';
    }).join('') + '</dl>';
  }

  function run() {
    if (busy || !bytes) return;
    busy = true; runBtn.disabled = true; T.clearResult();
    T.status('info', tr('status.reading'));

    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }).then(function (doc) {
      var pages = doc.getPages();
      var sizes = {};
      pages.forEach(function (p) {
        var w = Math.round(p.getWidth()), h = Math.round(p.getHeight());
        var key = Math.min(w, h) + ' x ' + Math.max(w, h) + ' pt';
        sizes[key] = (sizes[key] || 0) + 1;
      });
      var sizeList = Object.keys(sizes).map(function (k) { return bdi(k) + ' (' + sizes[k] + ')'; }).join('، ');

      var fields = 0;
      try { fields = doc.getForm().getFields().length; } catch (e) { fields = 0; }

      var pairs = [
        [tr('row.file'), bdi(file.name)],
        [tr('row.size'), bdi(T.humanBytes(file.size))],
        [tr('row.pages'), bdi(pages.length)],
        [tr('row.sizes'), sizeList || esc(tr('val.none'))],
        [tr('row.title'), doc.getTitle() ? bdi(pretty(doc.getTitle())) : esc(tr('val.none'))],
        [tr('row.author'), doc.getAuthor() ? bdi(pretty(doc.getAuthor())) : esc(tr('val.none'))],
        [tr('row.subject'), doc.getSubject() ? bdi(pretty(doc.getSubject())) : esc(tr('val.none'))],
        [tr('row.creator'), doc.getCreator() ? bdi(pretty(doc.getCreator())) : esc(tr('val.none'))],
        [tr('row.producer'), doc.getProducer() ? bdi(pretty(doc.getProducer())) : esc(tr('val.none'))],
        [tr('row.created'), doc.getCreationDate() ? bdi(dateStr(doc.getCreationDate())) : esc(tr('val.none'))],
        [tr('row.modified'), doc.getModificationDate() ? bdi(dateStr(doc.getModificationDate())) : esc(tr('val.none'))],
        [tr('row.fields'), fields ? bdi(fields) : esc(tr('val.none'))],
        [tr('row.encrypted'), esc(tr('val.no'))]
      ];
      var kw = doc.getKeywords();
      if (kw) pairs.push([tr('row.keywords'), bdi(kw)]);

      T.progress(null);
      T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2>' + rowsHtml(pairs));
    }).catch(function (err) {
      T.progress(null);
      var msg = String(err && (err.message || err));
      T.status('err', T.pdfFail(err));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; file = null;
    panel.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
