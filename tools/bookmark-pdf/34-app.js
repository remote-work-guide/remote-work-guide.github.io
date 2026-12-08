/* Bookmark PDF — write a real PDF outline (the panel on the left in any reader). */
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
  var modeSel = T.$('#mode'), patEl = T.$('#pattern'), listEl = T.$('#list'), nameEl = T.$('#outname');
  var wrapPat = T.$('#wrap-pat'), wrapList = T.$('#wrap-list');
  var bytes = null, count = 0, name = '', busy = false;

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
    T.readArrayBuffer(file).then(function (buf) {
      bytes = new Uint8Array(buf);
      return PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false });
    }).then(function (d) {
      count = d.getPageCount();
      name = file.name.replace(/\.pdf$/i, '') || 'document';
      panel.hidden = false;
      info.innerHTML = tr('info.file', { name: bdi(file.name), pages: bdi(count), size: bdi(T.humanBytes(file.size)) });
      if (!listEl.value.trim()) {
        listEl.value = tr('list.sample', { n: '1' }) + '\n';
      }
      T.status('', '');
    }).catch(function (err) {
      panel.hidden = true; bytes = null;
      T.status('err', T.pdfFail(err));
    });
  }
  T.dropzone(drop, input, function (files) { open(files[0]); }, {
    filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; }
  });

  function syncMode() {
    var m = modeSel.value;
    wrapPat.hidden = m !== 'pattern';
    wrapList.hidden = m !== 'list';
  }
  modeSel.addEventListener('change', syncMode);

  function fromPattern(pat) {
    var out = [];
    for (var i = 0; i < count; i++) out.push({ page: i, title: pat.replace(/\{n\}/g, String(i + 1)) });
    return out;
  }
  function fromList(text) {
    var out = [];
    text.split('\n').forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var m = line.match(/^(\d+)\s*[:：\-–]\s*(.+)$/);
      if (!m) throw new Error(tr('err.line', { line: bdi(line) }));
      var p = parseInt(m[1], 10);
      if (p < 1 || p > count) throw new Error(tr('err.page', { p: bdi(p), n: bdi(count) }));
      out.push({ page: p - 1, title: m[2].trim() });
    });
    if (!out.length) throw new Error(tr('err.empty'));
    return out;
  }

  function buildOutline(doc, list) {
    var ctx = doc.context, PDFName = PDFLib.PDFName, PDFHexString = PDFLib.PDFHexString;
    var outlinesRef = ctx.nextRef();
    var refs = list.map(function () { return ctx.nextRef(); });
    list.forEach(function (b, i) {
      var dict = {
        Title: PDFHexString.fromText(b.title),
        Parent: outlinesRef,
        Dest: [doc.getPage(b.page).ref, PDFName.of('Fit')]
      };
      if (i > 0) dict.Prev = refs[i - 1];
      if (i < list.length - 1) dict.Next = refs[i + 1];
      ctx.assign(refs[i], ctx.obj(dict));
    });
    ctx.assign(outlinesRef, ctx.obj({
      Type: PDFName.of('Outlines'),
      First: refs[0],
      Last: refs[refs.length - 1],
      Count: list.length
    }));
    doc.catalog.set(PDFName.of('Outlines'), outlinesRef);
    doc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
  }

  function run() {
    if (busy || !bytes) return;
    var list;
    try {
      list = modeSel.value === 'pattern' ? fromPattern(patEl.value || tr('pat.default')) : fromList(listEl.value);
    } catch (e) {
      T.status('err', String(e.message || e)); return;
    }
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    T.status('info', tr('status.working'));
    PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }).then(function (doc) {
      buildOutline(doc, list);
      T.progress(0.6);
      return doc.save({ useObjectStreams: false });
    }).then(function (out) {
      var fn = ((nameEl.value || (name || 'document') + '-bookmarks').replace(/\.pdf$/i, '')) + '.pdf';
      var blob = new Blob([out], { type: 'application/pdf' });
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.n', { n: bdi(list.length) }) + '</p>' +
        '<ul class="toc">' + list.slice(0, 40).map(function (b) {
          return '<li>' + bdi(b.title) + ' — ' + bdi(b.page + 1) + '</li>';
        }).join('') + '</ul>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }
  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    bytes = null; count = 0; name = ''; listEl.value = '';
    panel.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
  syncMode();
})();
