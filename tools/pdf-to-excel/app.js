/* PDF to Excel — reads the text on each page, lines it up into rows and
   columns, and writes a real .xlsx workbook in the browser. No library: an
   xlsx is a ZIP of XML parts, so the shell's ZIP writer is enough. */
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
  function zipUtf8(blob) {
    return blob.arrayBuffer().then(function (ab) {
      var u = new Uint8Array(ab), dv = new DataView(ab), i = 0, guard = 0;
      while (i + 4 <= u.length && guard++ < 400000) {
        if (u[i] === 0x50 && u[i + 1] === 0x4b && u[i + 2] === 0x03 && u[i + 3] === 0x04) {
          dv.setUint16(i + 6, dv.getUint16(i + 6, true) | 0x0800, true);
          var nl = dv.getUint16(i + 26, true), el = dv.getUint16(i + 28, true), cs = dv.getUint32(i + 18, true);
          i = i + 30 + nl + el + cs;
          continue;
        }
        if (u[i] === 0x50 && u[i + 1] === 0x4b && u[i + 2] === 0x01 && u[i + 3] === 0x02) {
          dv.setUint16(i + 8, dv.getUint16(i + 8, true) | 0x0800, true);
          var a = dv.getUint16(i + 28, true), b = dv.getUint16(i + 30, true), c = dv.getUint16(i + 32, true);
          i = i + 46 + a + b + c;
          continue;
        }
        i++;
      }
      return new Blob([u], { type: 'application/zip' });
    });
  }

  var enc = new TextEncoder();
  function xmlEsc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  }
  function colLetter(n) {
    var s = '', m;
    n = n + 1;
    while (n > 0) { m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function numOf(s) {
    var t = String(s).replace(/[\s,]/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
    var v = Number(t);
    if (!isFinite(v) || Math.abs(v) > 1e15) return null;
    return t;
  }

  var MAXCOL = 60, MAXROW = 5000;

  function sheetXml(rows) {
    var widths = [];
    rows.forEach(function (cells) {
      if (cells.length < 2) return;
      cells.forEach(function (cell, c) {
        if (cell === null || cell === undefined) return;
        var len = String(cell).length;
        if (!widths[c] || len > widths[c]) widths[c] = len;
      });
    });
    var cols = '';
    widths.forEach(function (w, c) {
      var width = Math.min(34, Math.max(8, (w || 8) + 2));
      cols += '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + width + '" customWidth="1"/>';
    });
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      (cols ? '<cols>' + cols + '</cols>' : '') + '<sheetData>';
    rows.forEach(function (cells, r) {
      var line = '';
      cells.forEach(function (cell, c) {
        if (cell === null || cell === undefined || cell === '') return;
        var ref = colLetter(c) + (r + 1);
        var num = numOf(cell);
        if (num !== null) line += '<c r="' + ref + '"><v>' + num + '</v></c>';
        else line += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(cell) + '</t></is></c>';
      });
      if (line) out += '<row r="' + (r + 1) + '">' + line + '</row>';
    });
    return out + '</sheetData></worksheet>';
  }

  function workbookXml(n) {
    var s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
    for (var i = 1; i <= n; i++) {
      s += '<sheet name="Page ' + i + '" sheetId="' + i + '" r:id="rId' + i + '"/>';
    }
    return s + '</sheets></workbook>';
  }

  function workbookRels(n) {
    var s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    for (var i = 1; i <= n; i++) {
      s += '<Relationship Id="rId' + i + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + i + '.xml"/>';
    }
    s += '<Relationship Id="rId' + (n + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
    return s + '</Relationships>';
  }

  var CONTENT_TYPES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '@SHEETOVERRIDES@' +
    '</Types>';
  var ROOT_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';


  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border/></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var nameEl = T.$('#outname');
  var doc = null, bytes = null, count = 0, name = '', busy = false;

  function open(file) {
    if (!file) return;
    T.clearResult(); T.status('info', tr('status.reading')); T.progress(null);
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

  /* Text items on a page, grouped into visual rows. */
  function rowsOfPage(page) {
    return page.getTextContent({ includeMarkedContent: false }).then(function (tc) {
      var items = [];
      tc.items.forEach(function (it) {
        var s = it.str;
        if (!s || !s.trim()) return;
        var m = it.transform || [1, 0, 0, 1, 0, 0];
        var h = Math.abs(m[3]) || it.height || 10;
        items.push({ x: m[4], y: m[5], w: it.width || 0, h: h, str: s });
      });
      items.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
      var rows = [], cur = null;
      items.forEach(function (it) {
        var tol = Math.max(2, it.h * 0.6);
        if (cur && Math.abs(cur.y - it.y) <= tol) cur.items.push(it);
        else { cur = { y: it.y, items: [it] }; rows.push(cur); }
      });
      return rows.map(function (r) {
        r.items.sort(function (a, b) { return a.x - b.x; });
        var cells = [], text = '', start = null, end = null;
        r.items.forEach(function (it) {
          if (start === null) { start = it.x; end = it.x + it.w; text = it.str; return; }
          var gap = it.x - end;
          if (gap > Math.max(3, it.h * 0.85)) {
            cells.push({ x: start, text: text });
            start = it.x; text = it.str;
          } else {
            if (gap > Math.max(1, it.h * 0.12) && !/\s$/.test(text)) text += ' ';
            text += it.str;
          }
          end = it.x + it.w;
        });
        if (start !== null) cells.push({ x: start, text: text });
        return cells;
      }).filter(function (c) { return c.length; });
    });
  }

  /* Cells from all rows are snapped to shared column anchors so the sheet
     lines up even when a row is missing a value. */
  function toGrid(rows) {
    var anchors = [];
    rows.forEach(function (cells) {
      cells.forEach(function (c) {
        var hit = null;
        for (var i = 0; i < anchors.length; i++) {
          if (Math.abs(anchors[i] - c.x) <= 9) { hit = i; break; }
        }
        if (hit === null) anchors.push(c.x);
      });
    });
    anchors.sort(function (a, b) { return a - b; });
    return rows.map(function (cells) {
      var line = [];
      cells.forEach(function (c) {
        var best = 0, bd = Infinity;
        for (var i = 0; i < anchors.length; i++) {
          var d = Math.abs(anchors[i] - c.x);
          if (d < bd) { bd = d; best = i; }
        }
        best = Math.min(best, MAXCOL - 1);
        if (line[best] === undefined) line[best] = c.text;
        else line[best] = line[best] + ' ' + c.text;
      });
      return line;
    }).slice(0, MAXROW);
  }

  function run() {
    if (busy || !doc) return;
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);
    var sheets = [], pages = Math.min(count, 50);

    function step(p) {
      if (p > pages) return Promise.resolve();
      T.status('info', tr('status.page', { i: p, n: pages }));
      return doc.getPage(p).then(function (page) {
        return rowsOfPage(page);
      }).then(function (rows) {
        sheets.push(toGrid(rows));
        T.progress(p / pages);
        return step(p + 1);
      });
    }

    step(1).then(function () {
      var files = [];
      var overrides = '';
      files.push({ name: '[Content_Types].xml', data: enc.encode(CONTENT_TYPES) });
      files.push({ name: '_rels/.rels', data: enc.encode(ROOT_RELS) });
      files.push({ name: 'xl/workbook.xml', data: enc.encode(workbookXml(sheets.length)) });
      files.push({ name: 'xl/_rels/workbook.xml.rels', data: enc.encode(workbookRels(sheets.length)) });
      files.push({ name: 'xl/styles.xml', data: enc.encode(STYLES) });
      for (var i = 1; i <= sheets.length; i++) {
        files.push({ name: 'xl/worksheets/sheet' + i + '.xml', data: enc.encode(sheetXml(sheets[i - 1])) });
        overrides += '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      }
      files[0].data = enc.encode(CONTENT_TYPES.replace('@SHEETOVERRIDES@', overrides));
      return zipUtf8(T.zip(files));
    }).then(function (blob) {
      var rowsTotal = sheets.reduce(function (s, sh) { return s + sh.length; }, 0);
      var fn = ((nameEl.value || name + '-tables').replace(/\.xlsx$/i, '')) + '.xlsx';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.one', { name: bdi(fn), size: bdi(T.humanBytes(blob.size)) }) + '</p>' +
        '<p class="hint">' + tr('result.count', { sheets: bdi(sheets.length), rows: bdi(rowsTotal) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dl">' + tr('result.download') + '</button></div>');
      T.$('#dl').addEventListener('click', function () { T.download(blob, fn); });
    }).catch(function (err) {
      T.progress(null);
      T.status('err', tr('status.failed', { err: String(err && (err.message || err)) }));
    }).then(function () { busy = false; runBtn.disabled = false; });
  }

  runBtn.addEventListener('click', run);
  resetBtn.addEventListener('click', function () {
    doc = null; bytes = null; count = 0; name = '';
    panel.hidden = true; input.value = '';
    T.clearResult(); T.progress(null); T.status('', '');
  });
})();
