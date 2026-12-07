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
        var sub = dict.get(PDFLib.PDFName.of('Subtype'));
        if (!sub || sub.toString() !== '/Image') return;
        var mask = dict.get(PDFLib.PDFName.of('ImageMask'));
        if (mask && mask.toString() === 'true') return;
        var filt = dict.get(PDFLib.PDFName.of('Filter'));
        if (!filt || filt.toString() !== '/DCTDecode') return;
        var cs = dict.get(PDFLib.PDFName.of('ColorSpace'));
        if (cs && (cs.toString() === '/DeviceCMYK' || cs.toString().indexOf('[') === 0)) return;
        jobs.push({ ref: ref, dict: dict, bytes: obj.contents });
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
