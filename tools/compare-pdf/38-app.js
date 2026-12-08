/* Compare two PDFs — page by page on the words each page actually contains. */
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
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  var runBtn = T.$('#run'), resetBtn = T.$('#reset'), out = T.$('#result');

  var sides = { a: { bytes: null, doc: null, name: '' }, b: { bytes: null, doc: null, name: '' } };

  function setup(side) {
    var dropEl = T.$('#drop' + side.toUpperCase());
    var inputEl = T.$('#file' + side.toUpperCase());
    var box = T.$('#box' + side.toUpperCase());
    T.dropzone(dropEl, inputEl, function (files) {
      var file = files[0];
      if (!file) return;
      T.clearResult(); T.progress(null); T.status('info', tr('status.reading'));
      T.readArrayBuffer(file).then(function (buf) {
        var bytes = new Uint8Array(buf);
        return window.ToolsThumbs.loadPdfJs().then(function (pdfjs) {
          return pdfjs.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
        }).then(function (doc) {
          sides[side] = { bytes: bytes, doc: doc, name: file.name };
          box.classList.add('on');
          box.querySelector('span').textContent = file.name + ' — ' + doc.numPages + ' ' + T.t('unit.pages');
          T.status('', '');
        });
      }).catch(function (err) {
        T.status('err', T.pdfFail(err));
      });
    }, { filter: function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; } });
  }
  setup('a'); setup('b');

  function pageWords(doc, index) {
    return doc.getPage(index + 1).then(function (page) {
      return page.getTextContent({ includeMarkedContent: false });
    }).then(function (tc) {
      var text = tc.items.map(function (i) { return i.str; }).join(' ');
      var words = norm(text).split(' ').filter(Boolean);
      var counts = {};
      words.forEach(function (w) { counts[w] = (counts[w] || 0) + 1; });
      return { text: norm(text), counts: counts };
    });
  }

  function diffWords(a, b) {
    var removed = [], added = [], w;
    for (w in a.counts) if (!b.counts[w]) removed.push(w);
    for (w in b.counts) if (!a.counts[w]) added.push(w);
    return { removed: removed, added: added };
  }

  function run() {
    var A = sides.a, B = sides.b;
    if (!A.doc || !B.doc) { T.status('err', tr('err.two')); return; }
    runBtn.disabled = true; T.clearResult(); T.progress(0);
    T.status('info', tr('status.comparing'));
    var rows = [], pages = Math.max(A.doc.numPages, B.doc.numPages), i = 0;

    function step() {
      if (i >= pages) return Promise.resolve();
      var idx = i++;
      var pa = idx < A.doc.numPages ? pageWords(A.doc, idx) : Promise.resolve(null);
      var pb = idx < B.doc.numPages ? pageWords(B.doc, idx) : Promise.resolve(null);
      return Promise.all([pa, pb]).then(function (r) {
        var a = r[0], b = r[1], row = { page: idx + 1 };
        if (a && b) {
          if (a.text === b.text) row.status = 'same';
          else {
            row.status = 'diff';
            row.d = diffWords(a, b);
          }
        } else row.status = a ? 'onlyA' : 'onlyB';
        rows.push(row);
        T.progress(idx / pages);
        return step();
      });
    }

    step().then(function () {
      T.progress(null); T.status('', '');
      var same = rows.filter(function (r) { return r.status === 'same'; }).length;
      var diff = rows.filter(function (r) { return r.status === 'diff'; }).length;
      var onlyA = rows.filter(function (r) { return r.status === 'onlyA'; }).length;
      var onlyB = rows.filter(function (r) { return r.status === 'onlyB'; }).length;
      var head = (same === rows.length && !diff && !onlyA && !onlyB)
        ? tr('summary.same')
        : tr('summary', { same: bdi(same), diff: bdi(diff), onlyA: bdi(onlyA), onlyB: bdi(onlyB), total: bdi(rows.length) });

      var html = '<h2>' + tr('result.title') + '</h2><p class="big">' + head + '</p>' +
        '<p class="small">' + tr('result.files', { a: bdi(A.name), b: bdi(B.name) }) + '</p>';
      html += '<div class="tbl-wrap"><table class="cmp"><thead><tr><th>' + tr('col.page') + '</th><th>' +
        tr('col.status') + '</th><th>' + tr('col.what') + '</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        var tag = r.status === 'same' ? '<span class="tag same">' + tr('tag.same') + '</span>'
          : r.status === 'diff' ? '<span class="tag diff">' + tr('tag.diff') + '</span>'
          : '<span class="tag only">' + tr(r.status === 'onlyA' ? 'tag.onlyA' : 'tag.onlyB') + '</span>';
        var what = '';
        if (r.status === 'diff') {
          var bits = [];
          if (r.d.removed.length) bits.push(tr('what.gone', { n: bdi(r.d.removed.length), w: esc(r.d.removed.slice(0, 6).join(', ')) }));
          if (r.d.added.length) bits.push(tr('what.new', { n: bdi(r.d.added.length), w: esc(r.d.added.slice(0, 6).join(', ')) }));
          what = bits.join('<br>');
        } else if (r.status === 'same') what = '<span class="small">' + tr('what.same') + '</span>';
        else what = '<span class="small">' + tr('what.only') + '</span>';
        html += '<tr><td>' + bdi(r.page) + '</td><td>' + tag + '</td><td>' + what + '</td></tr>';
      });
      html += '</tbody></table></div>';
      out.hidden = false;
      out.innerHTML = html;
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { runBtn.disabled = false; });
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    sides.a = { bytes: null, doc: null, name: '' };
    sides.b = { bytes: null, doc: null, name: '' };
    ['A', 'B'].forEach(function (s) {
      var box = T.$('#box' + s);
      box.classList.remove('on');
      box.querySelector('span').textContent = T.t('pick.none');
      T.$('#file' + s).value = '';
    });
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
