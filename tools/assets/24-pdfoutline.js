/* Carries the outline tree (bookmarks) and the internal link targets from a
   source PDF into the document being built. pdf-lib copies pages but not the
   outline, and it leaves link annotations pointing at a duplicate page that is
   not in the page tree, so both are repaired here.

   Usage:
     PDFOutline.copyInto(srcDoc, outDoc, pageMap, state)   // state shared across documents
     PDFOutline.remapLinks(srcDoc, outDoc, [[srcPage, outPage], ...], pageMap)
   pageMap: Map of "src page ref" -> out PDFRef for the pages that were kept. */
(function () {
  'use strict';

  function lib() { return window.PDFLib; }

  function copyInto(src, out, pageMap, state, opts) {
    var PDFLib = lib();
    var PDFName = PDFLib.PDFName, PDFNumber = PDFLib.PDFNumber, PDFArray = PDFLib.PDFArray,
        PDFDict = PDFLib.PDFDict;
    var dropUnmapped = !!(opts && opts.dropUnmapped);
    state = state || {};

    var srcOutlinesRef = src.catalog.get(PDFName.of('Outlines'));
    if (!srcOutlinesRef) return 0;
    var srcOutlines = src.context.lookup(srcOutlinesRef, PDFDict);
    if (!srcOutlines) return 0;
    var first = srcOutlines.get(PDFName.of('First'));
    if (!first) return 0;

    if (!state.root) {
      state.root = out.context.obj({ Type: 'Outlines' });
      state.ref = out.context.register(state.root);
      out.catalog.set(PDFName.of('Outlines'), state.ref);
      out.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
    }
    var root = state.root, rootRef = state.ref;
    var count = 0;

    function remapDest(item) {
      var dest = item.get(PDFName.of('Dest'));
      if (!dest) {
        var actRef = item.get(PDFName.of('A'));
        var act = actRef ? src.context.lookup(actRef, PDFDict) : null;
        if (act && String(act.get(PDFName.of('S'))) === '/GoTo') dest = act.get(PDFName.of('D'));
      }
      if (!dest) return undefined;                       // no destination at all: keep the item
      var arr = src.context.lookup(dest, PDFArray);
      if (!arr) return undefined;
      var mapped = pageMap.get(arr.get(0).toString());
      if (!mapped) return null;                          // destination page was not kept
      var kind = arr.size() > 1 ? arr.get(1) : PDFName.of('Fit');
      return out.context.obj([mapped, kind]);
    }

    function buildSiblings(srcFirstRef, parentRef) {
      var items = [];
      var cur = srcFirstRef;
      while (cur) {
        var item = src.context.lookup(cur, PDFDict);
        if (!item) break;
        var next = item.get(PDFName.of('Next'));
        var d = remapDest(item);
        if (!(dropUnmapped && d === null)) {
          var dict = out.context.obj({});
          var title = item.get(PDFName.of('Title'));
          if (title) dict.set(PDFName.of('Title'), title);
          dict.set(PDFName.of('Parent'), parentRef);
          if (d) dict.set(PDFName.of('Dest'), d);
          items.push({ ref: out.context.register(dict), dict: dict, src: item });
          count++;
        }
        cur = next || null;
      }
      items.forEach(function (r, i) {
        if (i > 0) r.dict.set(PDFName.of('Prev'), items[i - 1].ref);
        if (i < items.length - 1) r.dict.set(PDFName.of('Next'), items[i + 1].ref);
        var kidsFirst = r.src.get(PDFName.of('First'));
        if (kidsFirst) {
          var kids = buildSiblings(kidsFirst, r.ref);
          if (kids.length) {
            r.dict.set(PDFName.of('First'), kids[0].ref);
            r.dict.set(PDFName.of('Last'), kids[kids.length - 1].ref);
            r.dict.set(PDFName.of('Count'), PDFNumber.of(kids.length));
          }
        }
      });
      return items;
    }

    var top = buildSiblings(first, rootRef);
    if (!top.length) return 0;
    var prevLast = root.get(PDFName.of('Last'));
    if (prevLast) {
      var lastDict = out.context.lookup(prevLast, PDFDict);
      if (lastDict) lastDict.set(PDFName.of('Next'), top[0].ref);
      top[0].dict.set(PDFName.of('Prev'), prevLast);
      root.set(PDFName.of('Last'), top[top.length - 1].ref);
    } else {
      root.set(PDFName.of('First'), top[0].ref);
      root.set(PDFName.of('Last'), top[top.length - 1].ref);
    }
    state.count = (state.count || 0) + count;
    root.set(PDFName.of('Count'), PDFNumber.of(state.count));
    return count;
  }

  /* Link annotations survive page copying but keep pointing at a copy of the
     source page that never made it into the page tree. Rewrite each one to the
     real new page, matching annots by position on the page. */
  function remapLinks(src, out, pairs, pageMap, opts) {
    var dropUnmapped = !!(opts && opts.dropUnmapped);
    var PDFLib = lib();
    var PDFName = PDFLib.PDFName, PDFArray = PDFLib.PDFArray, PDFDict = PDFLib.PDFDict;
    var fixed = 0;
    for (var i = 0; i < pairs.length; i++) {
      var srcAnnotsRef = pairs[i][0].node.get(PDFName.of('Annots'));
      var outAnnotsRef = pairs[i][1].node.get(PDFName.of('Annots'));
      if (!srcAnnotsRef || !outAnnotsRef) continue;
      var srcAnnots = src.context.lookup(srcAnnotsRef, PDFArray);
      var outAnnots = out.context.lookup(outAnnotsRef, PDFArray);
      if (!srcAnnots || !outAnnots) continue;
      var n = Math.min(srcAnnots.size(), outAnnots.size());
      var doomed = [];
      for (var j = 0; j < n; j++) {
        var sa = src.context.lookup(srcAnnots.get(j), PDFDict);
        var oa = out.context.lookup(outAnnots.get(j), PDFDict);
        if (!sa || !oa) continue;
        if (String(sa.get(PDFName.of('Subtype'))) !== '/Link') continue;
        var sDest = sa.get(PDFName.of('Dest'));
        if (!sDest) {
          var aRef = sa.get(PDFName.of('A'));
          var act = aRef ? src.context.lookup(aRef, PDFDict) : null;
          if (act && String(act.get(PDFName.of('S'))) === '/GoTo') sDest = act.get(PDFName.of('D'));
        }
        if (!sDest) continue;
        var sArr = src.context.lookup(sDest, PDFArray);
        if (!sArr) continue;
        var mapped = pageMap.get(sArr.get(0).toString());
        if (!mapped) { if (dropUnmapped) doomed.push(j); continue; }
        var kind = sArr.size() > 1 ? sArr.get(1) : PDFName.of('Fit');
        var newArr = out.context.obj([mapped, kind]);
        if (oa.get(PDFName.of('Dest'))) {
          oa.set(PDFName.of('Dest'), newArr);
        } else {
          var oaRef = oa.get(PDFName.of('A'));
          var oact = oaRef ? out.context.lookup(oaRef, PDFDict) : null;
          if (oact) oact.set(PDFName.of('D'), newArr);
        }
        fixed++;
      }
      /* a link whose target page was dropped would jump nowhere: remove it */
      for (var d = doomed.length - 1; d >= 0; d--) outAnnots.remove(doomed[d]);
    }
    return fixed;
  }

  window.PDFOutline = { copyInto: copyInto, remapLinks: remapLinks };
})();
