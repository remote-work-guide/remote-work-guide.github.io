/* Extract images — pulls the pictures embedded in a PDF out as separate PNG files. */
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

  /* Set the ZIP UTF-8 name flag (bit 11) on every entry, local header and
     central directory, so Arabic file names do not decode as mojibake. */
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

  var drop = T.$('#drop'), input = T.$('#file'), panel = T.$('#panel');
  var info = T.$('#fileinfo'), runBtn = T.$('#run'), resetBtn = T.$('#reset');
  var minSel = T.$('#minsize'), nameEl = T.$('#outname');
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

  function objOf(page, id) {
    return new Promise(function (res, rej) {
      try {
        page.objs.get(id, function (o) { o ? res(o) : rej(new Error('missing')); });
      } catch (e) { rej(e); }
    });
  }

  function canvasOf(img) {
    if (!img) return null;
    var w = img.width | 0, h = img.height | 0, c, g, src;
    if (!w || !h) return null;
    src = img.bitmap || img.image;
    if (!src) {
      if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) src = img;
      else if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) src = img;
    }
    c = document.createElement('canvas');
    c.width = w; c.height = h;
    g = c.getContext('2d');
    if (src) { g.drawImage(src, 0, 0, w, h); return c; }
    var d = img.data;
    if (!d) return null;
    if (d.length === w * h * 4) {
      var copy = new Uint8ClampedArray(d.length);
      copy.set(d);
      g.putImageData(new ImageData(copy, w, h), 0, 0);
      return c;
    }
    var out = g.createImageData(w, h), o = out.data, i, p;
    if (d.length === w * h * 3) {
      for (i = 0, p = 0; p < o.length; i += 3, p += 4) {
        o[p] = d[i]; o[p + 1] = d[i + 1]; o[p + 2] = d[i + 2]; o[p + 3] = 255;
      }
    } else if (d.length === w * h) {
      for (i = 0, p = 0; p < o.length; i++, p += 4) {
        o[p] = o[p + 1] = o[p + 2] = d[i]; o[p + 3] = 255;
      }
    } else {
      return null;
    }
    g.putImageData(out, 0, 0);
    return c;
  }

  function pngOf(canvas) {
    return new Promise(function (res) {
      canvas.toBlob(function (b) { res(b); }, 'image/png');
    });
  }

  function run() {
    if (busy || !doc) return;
    var min = parseInt(minSel.value, 10) || 64;
    var OPS = window.pdfjsLib.OPS;
    var base = (name || 'document').replace(/[\\/:*?"<>|]+/g, '_');
    var files = [], skipped = 0, seq = 0;
    busy = true; runBtn.disabled = true; T.clearResult(); T.progress(0);

    function pageImages(p) {
      return doc.getPage(p).then(function (page) {
        return page.getOperatorList().then(function (ops) {
          var items = [], seen = {};
          for (var i = 0; i < ops.fnArray.length; i++) {
            var fn = ops.fnArray[i], a = ops.argsArray[i] || [];
            if (fn === OPS.paintInlineImageXObject) { items.push({ inline: a[0] }); continue; }
            if (fn !== OPS.paintImageXObject && fn !== OPS.paintJpegXObject) continue;
            var id = a[0];
            if (!id || seen[id]) continue;
            seen[id] = 1;
            items.push({ id: id });
          }
          var k = 0, imgNo = 0;
          function next() {
            if (k >= items.length) return Promise.resolve();
            var item = items[k++];
            var get = item.inline ? Promise.resolve(item.inline) : objOf(page, item.id);
            return get.catch(function () { return null; }).then(function (img) {
              var c = canvasOf(img);
              if (!c || c.width < min || c.height < min) { skipped++; return next(); }
              return pngOf(c).then(function (b) {
                if (!b) { skipped++; return next(); }
                return b.arrayBuffer().then(function (ab) {
                  imgNo++; seq++;
                  files.push({ name: base + '-p' + p + '-' + imgNo + '.png', data: new Uint8Array(ab) });
                  return next();
                });
              });
            });
          }
          return next();
        });
      });
    }

    function step(p) {
      if (p > count) return Promise.resolve();
      T.status('info', tr('status.page', { i: p, n: count }));
      return pageImages(p).then(function () {
        T.progress(p / count);
        return step(p + 1);
      });
    }

    step(1).then(function () {
      if (!files.length) throw new Error(tr('err.none'));
      return zipUtf8(T.zip(files));
    }).then(function (blob) {
      var fn = ((nameEl.value || base + '-images').replace(/\.zip$/i, '')) + '.zip';
      T.progress(null); T.status('ok', tr('status.done'));
      T.result('<h2>' + tr('result.title') + '</h2><p class="big">' +
        tr('result.zip', { name: bdi(fn), files: bdi(files.length), size: bdi(T.humanBytes(blob.size)) }) +
        '</p><p class="hint">' + tr('result.skipped', { n: bdi(skipped) }) + '</p>' +
        '<div class="row"><button class="btn btn-primary" type="button" id="dlz">' + tr('result.downloadZip') + '</button></div>');
      T.$('#dlz').addEventListener('click', function () { T.download(blob, fn); });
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
