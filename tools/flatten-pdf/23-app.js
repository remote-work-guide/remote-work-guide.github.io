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
  var NAME_DEFAULT = nameEl ? nameEl.value : '';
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
      if (nameEl && nameEl.value === NAME_DEFAULT) nameEl.value = name + '-flattened';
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


  var AR_FONT = '400 100px system-ui, -apple-system, "Segoe UI", "Noto Sans Arabic", Arial, sans-serif';

  /* A field with no appearance stream: draw its value on a canvas so Arabic survives,
     then the field is removed instead of being re-rendered with a Latin-only font. */
  function rasterizeValue(doc, page, r, value, fieldSize) {
    var fs = fieldSize > 0 ? fieldSize : Math.min(r.height * 0.62, 14);
    var scale = 4;
    var c = document.createElement('canvas');
    c.width = Math.max(8, Math.round(r.width * scale));
    c.height = Math.max(8, Math.round(r.height * scale));
    var g = c.getContext('2d');
    g.font = '400 ' + Math.round(fs * scale) + 'px system-ui, -apple-system, "Segoe UI", "Noto Sans Arabic", Arial, sans-serif';
    g.fillStyle = '#000';
    g.textBaseline = 'alphabetic';
    g.fillText(value, 2 * scale, ((r.height - fs) / 2 + fs * 0.82) * scale);
    return doc.embedPng(c.toDataURL('image/png')).then(function (img) {
      page.drawImage(img, { x: r.x, y: r.y, width: r.width, height: r.height });
    });
  }

  /* pdf-lib's flatten deletes the widget object but leaves it in the page /Annots array.
     Reloading the saved bytes gives a context where that reference is genuinely absent,
     so it can be dropped and the file stops carrying a pointer to nothing. */
  function cleanAnnots(out) {
    return PDFLib.PDFDocument.load(out, { updateMetadata: false }).then(function (d2) {
      d2.getPages().forEach(function (page) {
        var annots = page.node.Annots();
        if (!annots) return;
        var keep = [];
        annots.asArray().forEach(function (item) {
          var v = null;
          try { v = d2.context.lookup(item); } catch (e) { v = null; }
          if (v === undefined || v === null) return;
          keep.push(item);
        });
        if (keep.length === annots.size()) return;
        if (keep.length) {
          var arr = PDFLib.PDFArray.withContext(d2.context);
          keep.forEach(function (r) { arr.push(r); });
          page.node.set(PDFLib.PDFName.of('Annots'), arr);
        } else {
          page.node.delete(PDFLib.PDFName.of('Annots'));
        }
      });
      return d2.save({ useObjectStreams: true });
    });
  }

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
      if (!fieldCount) return doc.save({ useObjectStreams: true });
      T.status('info', tr('status.working'));
      var pages = doc.getPages(), jobs = [];
      function pageOf(w) {
        var ref = w.P ? w.P() : null;
        for (var i = 0; i < pages.length; i++) if (ref && pages[i].ref === ref) return pages[i];
        return null;
      }
      fields.forEach(function (f) {
        if (!(f instanceof PDFLib.PDFTextField)) return;
        var val = '';
        try { val = f.getText() || ''; } catch (e) { return; }
        if (!val || /^[\x09\x0A\x0D\x20-\x7E]*$/.test(val)) return;
        var size = 0;
        try { size = f.getFontSize() || 0; } catch (e) { size = 0; }
        f.acroField.getWidgets().forEach(function (w) {
          var pg = pageOf(w);
          if (pg) jobs.push({ page: pg, rect: w.getRectangle(), value: val, size: size });
        });
        /* Empty the value so flatten paints nothing over the drawn text. */
        try { f.setText(''); } catch (e) {}
      });
      try { form.flatten(); } catch (e) {}
      /* Draw after flattening, otherwise the field's white appearance covers the text. */
      return Promise.all(jobs.map(function (j) {
        return rasterizeValue(doc, j.page, j.rect, j.value, j.size);
      })).then(function () { return doc.save({ useObjectStreams: true }); });
    }).then(function (out) {
      return cleanAnnots(out);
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
