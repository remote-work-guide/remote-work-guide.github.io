/* Remove metadata — clears the document information and the XMP packet. */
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
  var nameEl = T.$('#outname'), foundEl = T.$('#found');
  var bytes = null, count = 0, name = '', busy = false;

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null); foundEl.innerHTML = '';
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    }).then(function (doc) {
      count = doc.getPageCount();
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      var bits = [];
      function add(label, value) { if (value && String(value).trim()) bits.push('<bdi>' + label + '</bdi>: ' + String(value).replace(/</g, '&lt;')); }
      add(tr('m.author'), doc.getAuthor());
      add(tr('m.title'), doc.getTitle());
      add(tr('m.subject'), doc.getSubject());
      add(tr('m.creator'), doc.getCreator());
      add(tr('m.producer'), doc.getProducer());
      try {
        var kw = doc.getKeywords();
        add(tr('m.keywords'), kw);
      } catch (e) {}
      try {
        if (doc.catalog.get(PDFLib.PDFName.of('Metadata'))) bits.push(tr('m.xmp'));
      } catch (e) {}
      foundEl.innerHTML = bits.length ? tr('found.some', { list: bits.join(' · ') }) : tr('found.none');
      T.status('', '');
    }).catch(function (err) {
      panel.hidden = true; bytes = null;
      T.status('err', T.pdfFail(err));
    });
  }
  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function run() {
    if (busy || !bytes) return;
    busy = true; runBtn.disabled = true; T.clearResult(); T.status('info', tr('status.working'));
    PDFLib.PDFDocument.load(bytes, { updateMetadata: false }).then(function (doc) {
      doc.setTitle(''); doc.setAuthor(''); doc.setSubject('');
      doc.setCreator(''); doc.setProducer('');
      try { doc.setKeywords([]); } catch (e) {}
      try { doc.catalog.delete(PDFLib.PDFName.of('Metadata')); } catch (e) {}
      try {
        var info = doc.getInfoDict();
        ['Producer', 'Creator', 'CreationDate', 'ModDate', 'Author', 'Title', 'Subject', 'Keywords'].forEach(function (k) {
          try { info.delete(PDFLib.PDFName.of(k)); } catch (e) {}
        });
      } catch (e) {}
      return doc.save({ useObjectStreams: true, updateFieldAppearances: false });
    }).then(function (out) {
      /* pdf-lib stamps its own Producer into the file on save. Blank it in
         place with spaces of the same length so the xref offsets stay valid. */
      var src = out instanceof Uint8Array ? out : new Uint8Array(out);
      var needle = new TextEncoder().encode('pdf-lib (https://github.com/Hopding/pdf-lib)');
      for (var i = 0; i + needle.length <= src.length; i++) {
        var hit = true;
        for (var j = 0; j < needle.length; j++) if (src[i + j] !== needle[j]) { hit = false; break; }
        if (hit) for (var k = 0; k < needle.length; k++) src[i + k] = 0x20;
      }
      return src;
    }).then(function (out) {
      var blob = new Blob([out], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-clean').replace(/\.pdf$/i, '')) + '.pdf';
      T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.note') + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }
  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = ''; foundEl.innerHTML = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
