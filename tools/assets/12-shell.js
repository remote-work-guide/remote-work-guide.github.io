/* Shared helpers for the browser tools: language, files, drop zone, status, download. */
(function () {
  'use strict';

  var state = { dict: {}, lang: 'ar' };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function pickLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'ar') return q;
      var saved = localStorage.getItem('tools-lang');
      if (saved === 'en' || saved === 'ar') return saved;
    } catch (e) {}
    return 'ar';
  }

  function t(key, fallback) {
    var entry = state.dict[key];
    if (!entry) return fallback != null ? fallback : key;
    return entry[state.lang] != null ? entry[state.lang] : entry.ar;
  }

  function applyLang(lang) {
    state.lang = lang;
    var html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('meta.title', document.title);
    var md = $('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta.description', md.getAttribute('content') || ''));

    $$('[data-i18n]').forEach(function (el) {
      var val = t(el.getAttribute('data-i18n'), el.textContent);
      if (el.hasAttribute('data-i18n-html')) el.innerHTML = val; else el.textContent = val;
    });
    $$('[data-i18n-attr]').forEach(function (el) {
      // format: "aria-label:key,title:key2"
      el.getAttribute('data-i18n-attr').split(',').forEach(function (pair) {
        var bits = pair.split(':');
        if (bits.length === 2) el.setAttribute(bits[0].trim(), t(bits[1].trim(), el.getAttribute(bits[0].trim()) || ''));
      });
    });
    $$('[data-lang-block]').forEach(function (el) {
      el.hidden = el.getAttribute('data-lang-block') !== lang;
    });
    $$('[data-lang-label]').forEach(function (el) {
      el.textContent = lang === 'ar' ? 'English' : 'العربية';
      el.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
    });
    try { localStorage.setItem('tools-lang', lang); } catch (e) {}
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  }

  /* Inline sprite icon. Sprite path is derived from the stylesheet link so the
     same helper works from the hub (assets/) and from a tool page (../assets/). */
  var SPRITE = (function () {
    var l = document.querySelector('link[rel="stylesheet"][href$="base.css"]');
    return l ? l.getAttribute('href').replace(/base\.css.*$/, '') + 'icons.svg' : 'assets/icons.svg';
  })();
  function icon(name, cls) {
    return '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="' +
      SPRITE + '#' + name + '"/></svg>';
  }

  function humanBytes(n) {
    if (n == null || isNaN(n)) return '';
    if (n < 1024) return n + ' B';
    var units = ['KB', 'MB', 'GB'];
    var v = n / 1024, i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return (v >= 100 ? Math.round(v) : v.toFixed(v >= 10 ? 1 : 2)) + ' ' + units[i];
  }

  function safeName(name) {
    var s = String(name == null ? '' : name)
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s-]+|[.\s-]+$/g, '')
      .slice(0, 96);
    return s || 'download';
  }

  function download(blob, filename) {
    filename = safeName(filename);
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
  }

  function readArrayBuffer(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error || new Error('read failed')); };
      fr.readAsArrayBuffer(file);
    });
  }

  function readDataURL(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error || new Error('read failed')); };
      fr.readAsDataURL(file);
    });
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image decode failed')); };
      img.src = url;
    });
  }

  /* Drop zone: click, keyboard, drag and drop. */
  function dropzone(zone, input, onFiles, opts) {
    opts = opts || {};
    function handle(list) {
      var files = Array.prototype.slice.call(list || []);
      if (opts.filter) files = files.filter(opts.filter);
      if (files.length) onFiles(files);
    }
    zone.addEventListener('click', function () { input.click(); });
    zone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });
    input.addEventListener('change', function () {
      handle(input.files);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('is-over'); });
    });
    zone.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files) handle(e.dataTransfer.files);
    });
  }

  /* A library that never arrived is not a broken file. pdf-lib is 202 KB and has
     to download before any PDF tool works, so a flaky connection is the most
     common way a first-time visitor meets it. */
  function libMissing() {
    if (document.querySelector('script[src*="pdf-lib"]') && !window.PDFLib) return 'pdf-lib';
    return null;
  }
  var LIB_MSG = {
    ar: 'الأداة نفسها ما اتحمّلتش: مكتبة الـPDF ما وصلتش من الشبكة، وده مش عيب في ملفك. اتأكد من الاتصال وجرّب تاني.',
    en: 'The tool itself did not load: the PDF library did not arrive over the network, and that is not a problem with your file. Check your connection and try again.'
  };
  var RETRY_LABEL = { ar: 'جرّب تاني', en: 'Try again' };

  /* One place decides what a failed load says, so no engine text ever reaches
     the page and a locked file is never called broken. */
  var PDF_FAIL = {
    encrypted: { ar: 'الملف ده محمي بكلمة سر. افتحه الأول في قارئ PDF وشيل الحماية، وبعدين جرّب تاني.',
                 en: 'This PDF is password-protected. Unlock it first in a PDF reader, then try again.' },
    broken: { ar: 'الملف تالف أو مش PDF صالح.',
              en: 'That file is not a valid PDF.' },
    build: { ar: 'حصلت مشكلة وإحنا بنجهّز الملف. جرّب تاني، ولو الملف كبير جرّب على دفعات أصغر.',
             en: 'Something went wrong while building the file. Try again, or use smaller batches if the file is large.' }
  };
  function pdfFail(err, kind) {
    var m = String((err && (err.message || err)) || '');
    var which = kind === 'build' ? 'build'
      : (/encrypt|password|passphrase/i.test(m) ? 'encrypted' : 'broken');
    return PDF_FAIL[which][state.lang] || PDF_FAIL[which].ar;
  }

  function showLibNotice(box) {
    box.innerHTML = '';
    var div = document.createElement('div');
    div.className = 'msg err';
    div.textContent = LIB_MSG[state.lang] || LIB_MSG.ar;
    box.appendChild(div);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost';
    btn.style.marginTop = '10px';
    btn.textContent = RETRY_LABEL[state.lang] || RETRY_LABEL.ar;
    btn.addEventListener('click', function () { location.reload(); });
    box.appendChild(btn);
  }

  function status(type, text) {
    var box = $('#status');
    if (!box) return;
    box.innerHTML = '';
    if (!text) return;
    if (type === 'err' && libMissing()) { showLibNotice(box); return; }
    var div = document.createElement('div');
    div.className = 'msg ' + (type || 'info');
    div.textContent = text;
    box.appendChild(div);
  }

  function progress(ratio) {
    var bar = $('#progress');
    if (!bar) return;
    if (ratio == null) { bar.hidden = true; bar.querySelector('i').style.width = '0%'; return; }
    bar.hidden = false;
    bar.querySelector('i').style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%';
  }

  function result(html) {
    var box = $('#result');
    if (!box) return;
    box.innerHTML = html;
    box.hidden = false;
  }

  function clearResult() {
    var box = $('#result');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }

  function init(cfg) {
    state.dict = cfg.dict || {};
    var lang = pickLang();
    applyLang(lang);
    $$('[data-lang-label]').forEach(function (btn) {
      btn.addEventListener('click', function () { applyLang(state.lang === 'ar' ? 'en' : 'ar'); });
    });
    var y = $('#year');
    if (y) y.textContent = String(new Date().getFullYear());
    /* Tell the visitor straight away, before they pick a file. */
    var sb = $('#status');
    if (sb && libMissing()) showLibNotice(sb);
  }


  /* Minimal store-only ZIP writer (no compression needed: the payloads are already compressed). */
  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function zipStore(files) {
    var enc = new TextEncoder();
    var parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var nameBytes = enc.encode(f.name);
      var crc = crc32(f.data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); /* bit 11: names are UTF-8 */
      lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, f.data.length, true); lh.setUint32(22, f.data.length, true);
      lh.setUint16(26, nameBytes.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nameBytes, f.data);
      var cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true);
      cd.setUint16(8, 0x0800, true); /* bit 11: names are UTF-8 */ cd.setUint16(10, 0, true); cd.setUint16(12, 0, true); cd.setUint16(14, 0x21, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, f.data.length, true); cd.setUint32(24, f.data.length, true);
      cd.setUint16(28, nameBytes.length, true); cd.setUint16(30, 0, true); cd.setUint16(32, 0, true);
      cd.setUint16(34, 0, true); cd.setUint16(36, 0, true); cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
      central.push(new Uint8Array(cd.buffer), nameBytes);
      offset += 30 + nameBytes.length + f.data.length;
    });
    var centralSize = central.reduce(function (s2, p2) { return s2 + p2.length; }, 0);
    var eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(4, 0, true); eocd.setUint16(6, 0, true);
    eocd.setUint16(8, files.length, true); eocd.setUint16(10, files.length, true);
    eocd.setUint32(12, centralSize, true); eocd.setUint32(16, offset, true); eocd.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [new Uint8Array(eocd.buffer)]), { type: 'application/zip' });
  }

  window.Tools = {
    $: $, $$: $$, t: t, init: init, lang: function () { return state.lang; },
    applyLang: applyLang, humanBytes: humanBytes, icon: icon, download: download,
    readArrayBuffer: readArrayBuffer, readDataURL: readDataURL, loadImage: loadImage,
    dropzone: dropzone, status: status, progress: progress, result: result, clearResult: clearResult, zip: zipStore, safeName: safeName, pdfFail: pdfFail
  };
})();
