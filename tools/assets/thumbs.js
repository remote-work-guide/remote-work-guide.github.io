/* Page thumbnails on demand. pdf.js is fetched the first time a thumbnail is
   actually needed, so the tool pages stay light for anyone who never looks. */
(function () {
  'use strict';

  var loading = null;
  var docs = {};

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var link = document.querySelector('link[rel="stylesheet"][href$="base.css"]');
      var href = link ? link.getAttribute('href') : 'assets/base.css';
      var root = href.replace(/assets\/base\.css.*$/, '');   // '' on the hub, '../' inside a tool folder
      s.src = root + 'vendor/pdf.min.js';
      s.onload = function () {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = root + 'vendor/pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      s.onerror = function () { reject(new Error('pdf.js did not load')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  /* One parsed document per file, kept so scrolling through 50 pages does not
     re-parse the file 50 times. */
  function getDoc(key, bytes) {
    if (docs[key]) return docs[key];
    docs[key] = loadPdfJs().then(function (pdfjs) {
      return pdfjs.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
    });
    return docs[key];
  }

  function forget(key) { delete docs[key]; }

  /* Draws page `index` (0-based) into `canvas` at `width` CSS pixels wide. */
  function render(key, bytes, index, canvas, width) {
    return getDoc(key, bytes).then(function (pdf) {
      return pdf.getPage(index + 1);
    }).then(function (page) {
      var vp1 = page.getViewport({ scale: 1 });
      var scale = width / vp1.width;
      var vp = page.getViewport({ scale: scale });
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(vp.width * dpr);
      canvas.height = Math.round(vp.height * dpr);
      canvas.style.width = 'auto';
      canvas.style.height = 'auto';
      var g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      return page.render({
        canvasContext: g,
        viewport: vp,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null
      }).promise;
    });
  }

  window.ToolsThumbs = { render: render, forget: forget, loadPdfJs: loadPdfJs };
})();
