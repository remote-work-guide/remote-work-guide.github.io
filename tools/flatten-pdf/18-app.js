/* Flatten PDF form fields — values baked into the page, in the browser. */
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
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset'), nameEl = T.$('#outname');
  var bytes = null, name = '', count = 0, busy = false;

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

  function run() {
    if (busy || !bytes) return;
    busy = true; runBtn.disabled = true; T.clearResult();
    T.status('info', tr('status.check')); T.progress(0.25);

    var fieldCount = 0;
    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (doc) {
      var form;
      try { form = doc.getForm(); } catch (e) { form = null; }
      var fields = form ? form.getFields() : [];
      fieldCount = fields.length;
      if (fieldCount) {
        T.status('info', tr('status.working'));
        try { form.flatten(); } catch (e) {}
      }
      return doc.save({ useObjectStreams: true });
    }).then(function (out) {
      var blob = new Blob([out], { type: 'application/pdf' });
      var fn = ((nameEl.value || name + '-flattened').replace(/\.pdf$/i, '')) + '.pdf';
      T.progress(null);
      T.status(fieldCount ? 'ok' : 'warn', fieldCount ? tr('status.fields', { n: fieldCount }) : tr('status.nofields'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' + tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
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
