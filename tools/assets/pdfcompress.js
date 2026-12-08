/* Shared PDF image compression. Re-encodes the JPEG images already inside a PDF
   at a lower quality and leaves everything else (text, vectors, links) alone.
   Runs in the browser; needs pdf-lib loaded first. */
(function () {
  'use strict';

  function reencode(data, q) {
    return new Promise(function (resolve) {
      var blob = new Blob([data], { type: 'image/jpeg' });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          var g = c.getContext('2d');
          g.fillStyle = '#fff';
          g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, 0, 0);
          c.toBlob(function (out) {
            URL.revokeObjectURL(url);
            if (!out) { resolve(null); return; }
            out.arrayBuffer().then(function (ab) {
              var bytes = new Uint8Array(ab);
              resolve(bytes.length < data.length * 0.94 ? bytes : null);
            }).catch(function () { resolve(null); });
          }, 'image/jpeg', q);
        } catch (e) {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  /* Values can be indirect references: resolve them before reading. */
  function deref(v, ctx) {
    try {
      if (v && typeof v.objectNumber === 'number' && ctx && typeof ctx.lookup === 'function') return ctx.lookup(v);
    } catch (e) {}
    return v;
  }

  /* Filter can be a name, an array of names, or a reference to either. */
  function filterNames(f, ctx) {
    f = deref(f, ctx);
    if (!f) return [];
    try {
      if (typeof f.asArray === 'function') return f.asArray().map(function (x) { return String(deref(x, ctx)); });
    } catch (e) {}
    return [String(f)];
  }

  /* PDF ASCII85 (with ~> end marker, z for four zero bytes). */
  function ascii85Decode(u8) {
    var chars = [], i, c;
    for (i = 0; i < u8.length; i++) {
      c = u8[i];
      if (c === 0x7E) break;                       /* ~> */
      if (c === 0x3C && chars.length === 0 && u8[i + 1] === 0x7E) { i++; continue; }  /* <~ */
      if (c <= 0x20) continue;                     /* whitespace */
      chars.push(c);
    }
    var out = new Uint8Array(Math.ceil(chars.length * 4 / 5) + 4), o = 0, val = 0, group = 0, k, ch;
    for (k = 0; k < chars.length; k++) {
      ch = chars[k];
      if (ch === 0x7A) {                            /* z */
        out[o++] = 0; out[o++] = 0; out[o++] = 0; out[o++] = 0;
        val = 0; group = 0; continue;
      }
      val = (val * 85 + (ch - 33)) >>> 0;
      group++;
      if (group === 5) {
        out[o++] = (val >>> 24) & 255; out[o++] = (val >>> 16) & 255;
        out[o++] = (val >>> 8) & 255; out[o++] = val & 255;
        val = 0; group = 0;
      }
    }
    if (group) {
      var pad = 5 - group;
      for (k = 0; k < pad; k++) val = (val * 85 + 84) >>> 0;
      var tail = [(val >>> 24) & 255, (val >>> 16) & 255, (val >>> 8) & 255, val & 255];
      for (k = 0; k < 4 - pad; k++) out[o++] = tail[k];
    }
    return out.slice(0, o);
  }

  /* Resolves { bytes, images, total } or { empty: true } when there was nothing to do. */
  function images(bytes, q, onStep) {
    var PDFLib = window.PDFLib;
    q = q || 0.7;
    return PDFLib.PDFDocument.load(bytes, { updateMetadata: false }).then(function (doc) {
      var ctx = doc.context;
      var entries = ctx.enumerateIndirectObjects();
      var jobs = [];
      entries.forEach(function (pair) {
        var ref = pair[0], obj = pair[1];
        if (!obj || !obj.dict || !(obj instanceof PDFLib.PDFRawStream)) return;
        var dict = obj.dict;
        var sub = deref(dict.get(PDFLib.PDFName.of('Subtype')), ctx);
        if (!sub || sub.toString() !== '/Image') return;
        var mask = deref(dict.get(PDFLib.PDFName.of('ImageMask')), ctx);
        if (mask && mask.toString() === 'true') return;
        var fnames = filterNames(dict.get(PDFLib.PDFName.of('Filter')), ctx);
        if (!fnames.length || fnames[fnames.length - 1] !== '/DCTDecode') return;
        /* A JPEG wrapped in ASCII85 is still a JPEG: scanners and some exporters
           write it that way. Any other extra filter we leave alone. */
        if (fnames.length > 2) return;
        if (fnames.length === 2 && fnames[0] !== '/ASCII85Decode') return;
        var cs = deref(dict.get(PDFLib.PDFName.of('ColorSpace')), ctx);
        if (cs && (cs.toString() === '/DeviceCMYK' || cs.toString().indexOf('[') === 0)) return;
        var data = obj.contents;
        if (fnames.length === 2) {
          data = ascii85Decode(data);
          if (data.length < 4 || data[0] !== 0xFF || data[1] !== 0xD8) return;
        }
        jobs.push({ ref: ref, dict: dict, bytes: data });
      });
      if (!jobs.length) return { empty: true };

      var done = 0, changed = 0;
      function step() {
        if (done >= jobs.length) {
          return doc.save({ useObjectStreams: true, addDefaultPage: false }).then(function (out) {
            return { bytes: out, images: changed, total: jobs.length };
          });
        }
        var job = jobs[done++];
        if (onStep) onStep(done, jobs.length);
        return reencode(job.bytes, q).then(function (smaller) {
          if (smaller) {
            var nd = job.dict;
            nd.set(PDFLib.PDFName.of('Length'), PDFLib.PDFNumber.of(smaller.length));
            nd.set(PDFLib.PDFName.of('Filter'), PDFLib.PDFName.of('DCTDecode'));
            try { nd.delete(PDFLib.PDFName.of('DecodeParms')); } catch (e) {}
            ctx.assign(job.ref, PDFLib.PDFRawStream.of(nd, smaller));
            changed++;
          }
          return step();
        });
      }
      return step();
    });
  }

  window.PDFCompress = { images: images };
})();
