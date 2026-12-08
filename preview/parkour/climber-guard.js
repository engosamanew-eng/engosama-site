/* the climber guard, lifted out of index.html by the publish so it can be
   fixed and reviewed as a real file. It is one self-contained IIFE: it looks
   up its own elements and shares nothing with the page scope. */
(function () {
  var wrap = document.getElementById('climberWrap');
  var cl = document.getElementById('climber');
  var hit = document.getElementById('climberHit');
  var web = document.getElementById('climberWeb');
  var ledgeEl = document.getElementById('climberLedge');
  /* the web layer sits above the page, so a heading cannot occlude it by stacking.
     This mask is the heading's own rect punched out of the strand, which makes the
     line disappear behind the words instead of ending in the air above them. */
  var holeEl = document.getElementById('cwHole');
  var say = document.getElementById('climberSay');

  /* ---------- he never covers a word or a control ----------
     The perch resolver picks a ledge; this decides where on it he may stand.
     Every word and every control on screen is measured, and a spot that would
     put any part of him over one is not a spot. He steps aside along the ledge
     first; if the whole ledge is covered he is not drawn, so the page is never
     reading through him. */
  var textBoxes = [], textBoxesAt = -1;
  function collectTextBoxes() {
    textBoxes = [];
    var sel = 'a,button,h1,h2,h3,h4,p,li,.chip,[role="button"],input,textarea,label';
    /* copy is any box that carries words. A label built from spans, or a line that
       is a bare div, is still a line of words: the figure and his strand have to
       treat it as covered ground, or he lies across it and the web crosses it. */
    var extra = [];
    var wordy = document.querySelectorAll('div,span,b,em,strong,small,time,figcaption');
    for (var wi = 0; wi < wordy.length; wi++) {
      var we = wordy[wi], hasWord = false;
      for (var wn = 0; wn < we.childNodes.length; wn++) {
        var wc = we.childNodes[wn];
        if (wc.nodeType === 3 && wc.nodeValue && wc.nodeValue.replace(/\s+/g, '')) { hasWord = true; break; }
      }
      if (hasWord) extra.push(we);
    }
    var els = document.querySelectorAll(sel);
    for (var pass = 0; pass < 2; pass++) {
    var list = pass ? extra : els;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e === hit) continue;
      var isSay = (say && (e === say || (e.closest && e.closest('#climberSay'))));
      if (!isSay && e.closest && e.closest('#climberWrap')) continue;
      var b = e.getBoundingClientRect();
      if (b.width < 4 || b.height < 4) continue;
      if (b.bottom < -30 || b.top > window.innerHeight + 30) continue;
      /* the bubble he talks in is a box of words like any other */
      if (isSay && say && (say.style.visibility === 'hidden' || say.style.opacity === '0')) continue;
      textBoxes.push([b.left, b.top, b.right, b.bottom]);
    }
    }
    textBoxesAt = Date.now();
  }
  function boxHitsText(x, y, w, h) {
    for (var i = 0; i < textBoxes.length; i++) {
      var t = textBoxes[i];
      if (x + w > t[0] + 1 && x < t[2] - 1 && y + h > t[1] + 1 && y < t[3] - 1) return true;
    }
    return false;
  }
  /* a ledge whose target box only grazes a word is not a covered ledge: slide him
     along the same ledge (and a few pixels off it) until the box is truly clear,
     so a perch that is nearly free is used instead of fading him out */
  function nudgeClear(x, y, w, h) {
    var dys = [0, -4, 4, -8, 8, -12, 12], dxs = [0, 8, -8, 16, -16, 24, -24, 32, -32, 40, -40, 48, -48, 56, -56, 64, -64, 72, -72, 80, -80];
    for (var a = 0; a < dys.length; a++) {
      for (var b = 0; b < dxs.length; b++) {
        var nx = x + dxs[b], ny = y + dys[a];
        if (nx < 2 || nx + w > window.innerWidth - 2) continue;
        if (ny < TOPMIN || ny > window.innerHeight - BOTMAX) continue;
        if (boxHitsText(nx, ny, w, h)) continue;
        return { x: nx, y: ny };
      }
    }
    return null;
  }
  /* nothing to stand on: a phone hero is one block of copy from top to bottom, and
     a 92x172 figure cannot fit beside it. Rather than hide him, he takes the first
     band below the copy that is clear end to end - he stays on screen, and he
     still covers nothing. */
  function clearBand(w, h) {
    var bottom = 0;
    for (var i = 0; i < textBoxes.length; i++) {
      if (textBoxes[i][3] > bottom) bottom = textBoxes[i][3];
    }
    var vw = window.innerWidth, vh2 = window.innerHeight;
    for (var y = Math.round(bottom) + 8; y <= vh2 - BOTMAX; y += 8) {
      for (var x = 2; x + w <= vw - 2; x += 8) {
        if (!boxHitsText(x, y, w, h)) return { x: x, y: y };
      }
    }
    return null;
  }
  /* where his box may start: below the sticky header, whatever its height is at
     this width, and never under it. A character whose head slides behind the bar
     reads as a broken page, so the limit is measured, not assumed. */
  function topLimit() {
    var h = document.querySelector('header');
    if (!h) return TOPMIN;
    var cs = getComputedStyle(h);
    if (cs.position !== 'sticky' && cs.position !== 'fixed') return TOPMIN;
    var b = h.getBoundingClientRect();
    if (b.height <= 0) return TOPMIN;
    return Math.max(TOPMIN, Math.round(b.bottom) + 4);
  }
  /* perches by geometry: a perch is a real element edge, not a coordinate. Feet
     sit exactly on the edge, the x is the closest clear spot inside that edge,
     and the pose, the strand and the bubble all read from this one target. */
  function edgePerches(w, h) {
    var sel = '#work [data-wk-rail], #work .wcard, .shot, hr, footer, .srv, section';
    var els = document.querySelectorAll(sel), out = [], top = topLimit(), vh = window.innerHeight;
    for (var i = 0; i < els.length; i++) {
      var b = els[i].getBoundingClientRect();
      if (b.width < w + 60) continue;
      var isRail = !!(els[i].matches && els[i].matches('#work [data-wk-rail]'));
      var cands = [b.top, b.bottom];
      for (var c = 0; c < cands.length; c++) {
        var edge = cands[c];
        if (edge > vh - BOTMAX) continue;
        /* he scales to fit the perch he is on, down to a floor of 0.75; an edge
           that cannot hold him even at the floor is not a perch at all */
        /* ONE SIZE. He is never scaled to fit a space: an edge holds him whole
           at his own size or it is not a perch for him. */
        var s = 1;
        if (edge - top < h) continue;
        out.push({ x: b.left, x2: b.right, y: edge - h, edge: edge, s: s, rail: isRail });
      }
    }
    out.sort(function (a, b2) { return (b2.rail ? 1 : 0) - (a.rail ? 1 : 0) || a.y - b2.y; });
    return out;
  }
  function clearPerch(pose, w, h, curX, curY) {
    var best = null, bestD = 1e9, i, k, e, x, d;
    var edges = edgePerches(w, h);
    for (i = 0; i < edges.length; i++) {
      e = edges[i];
      var from = Math.max(2, e.x), to = Math.min(window.innerWidth - 2 - w, e.x2 - w);
      if (to < from) continue;
      /* the clear run sets the scale as well as the height: an edge that holds him
         only at full size but has no clear width is not a perch. Take the tallest
         scale the height allows, step down to the floor, and use the first that
         has a clear run for his box; below the floor the edge is not a perch. */
      var hit = null, useS = 0, cy = 0;
      for (var sc = 1; sc >= 1 - 1e-6; sc -= 0.02) {   /* one size only */
        var sw2 = Math.round(w * sc), sh2 = Math.round(h * sc), cy2 = e.edge - sh2;
        var to2 = Math.min(window.innerWidth - 2 - sw2, e.x2 - sw2);
        if (to2 < from) continue;
        var cx2 = Math.min(Math.max(curX, from), to2);
        for (var step = 0; step <= to2 - from; step += 8) {
          x = cx2 + step;
          if (x > to2) x = cx2 - step;
          if (x < from || x > to2) continue;
          if (boxHitsText(x, cy2, sw2, sh2)) continue;
          hit = x; useS = sc; cy = cy2;
          break;
        }
        if (hit !== null) break;
      }
      if (hit === null) continue;
      d = Math.abs(cy - curY) + Math.abs(hit - curX) * 0.3;
      if (d < bestD) { bestD = d; best = { x: hit, y: e.edge - h, s: useS, rail: !!e.rail }; }
      if (e.rail) return best;      /* the lip wins whenever it fits */
    }
    if (best) return best;
    for (k = 0; k < perches.length; k++) {
      var t;
      try { t = resolveTarget(k, pose); } catch (err) { continue; }
      if (!t || t.text > 900 || t.badge > 0) continue;
      var nb = nudgeClear(t.x, t.y, w, h);
      if (!nb) continue;
      t = { x: nb.x, y: nb.y };
      if (t.y < topLimit() || t.y > window.innerHeight - BOTMAX) continue;
      if (t.x < 0 || t.x + w > window.innerWidth) continue;
      if (boxHitsText(t.x, t.y, w, h)) continue;
      var dd = Math.abs(t.y - curY) + Math.abs(t.x - curX) * 0.3;
      if (dd < bestD) { bestD = dd; best = t; }
    }
    return best;
  }

  /* is a real edge directly under his feet right now? Read from what is drawn,
     not from what was intended: his feet on an element edge, his box inside that
     edge's span, and the scale he is drawn at one the edge can hold. A clear run
     of empty space is not a perch. */
  /* the rail is a hairline: a man lying flat across it reads as floating, so on the
     rail he sits rather than lies. No artwork is redrawn. */
  function railPerch() {
    return !!(lastPerch && lastPerch.rail);
  }

  function onRealEdge(x, y, w, h, sc) {
    var edges = edgePerches(w, h), feet = y + h, tol = 3, i;
    for (i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (Math.abs(feet - e.edge) > tol) continue;
      if (e.s + 0.001 < sc) continue;
      var from = Math.max(2, e.x), to = Math.min(window.innerWidth - 2, e.x2);
      if (x + w * sc < from - 2 || x > to + 2) continue;
      return true;
    }
    /* the perch list is a placement hint, not an edge: read the element's own rect */
    for (i = 0; i < perches.length; i++) {
      var pp = perches[i];
      if (!pp || !pp.node || !pp.node.getBoundingClientRect) continue;
      var nb = pp.node.getBoundingClientRect();
      if (Math.abs(feet - nb.top) > tol && Math.abs(feet - nb.bottom) > tol) continue;
      if (x + w * sc < nb.left - 2 || x > nb.right + 2) continue;
      return true;
    }
    return false;
  }

  function clearSpot(x, y, w, h) {
    if (!boxHitsText(x, y, w, h)) return x;
    var vw = window.innerWidth;
    for (var d = 10; d <= vw; d += 10) {
      if (x + d + w <= vw - 2 && !boxHitsText(x + d, y, w, h)) return x + d;
      if (x - d >= 2 && !boxHitsText(x - d, y, w, h)) return x - d;
    }
    return null;
  }
  if (!wrap || !cl || !hit) return;

  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var CANVAS = 1083, CANVASW = 580;
  var W = 92, H = 172, TOPMIN = 72, BOTMAX = 86;
  var fitScale = 1;   /* how much he shrinks to fit the perch he is on */
  /* the unit gate: pose, strand and bubble are one thing, on or off together */
  var stageOn = false, stageMissAt = 0;
  /* the last edge he actually stood on: the idle poses keep him there instead of
     drifting to the margin when a pose change finds no clear spot */
  var lastPerch = null;
  /* he is the only way into the chat, so he has to read as a person at a glance:
     twice the old size on a phone, larger again on desktop */
  function sizeUp() {
    W = (window.innerWidth >= 900) ? 118 : 92;
    H = Math.round(W * CANVAS / CANVASW);
    TOPMIN = Math.round(H * 0.42);
    BOTMAX = Math.round(H * 0.5);
  }
  sizeUp();
  var SIT_AFTER = 900, SETTLE_AFTER = 520, MOVING_AFTER = 220;
  var TEXT = 'h1,h2,h3,h4,p,.btn,.chip,.shead,.fcta,.talkcap,.vcard .vmeta,.pcard .pt,.hint,.wk-count,.wk-track,.wk-nav';
  var LINES = [
    'هنا في الأعمال، اسألني عن أي حاجة',
    'الفيديو ده أنا اللي عملته، اسألني عنه',
    'عايز تعرف عني أكتر؟ اسألني'
  ];
  var POOL = { work: [0, 2, 1], video: [1, 0, 2], person: [2, 0, 1] };

  /* off = the canvas line that sits on the card edge, in element pixels.
     traverse/dropoff grip at canvas y=60, pullup f01 grips at 60 and f02 seats at 550,
     the webshoot set stands on its soles at canvas y=1000. */
  /* c = the canvas line that sits on the card edge (canvas is 580x1083) */
  var P = {
    up:       { dir: 'up', n: 8, fps: 12, c: 12 * CANVAS / 86 },
    down:     { dir: 'down', n: 8, fps: 12, c: 12 * CANVAS / 86 },
    sit:      { dir: 'rest', n: 1, fps: 1, c: 560, files: ['sit'] },
    traverse: { dir: 'traverse', n: 6, fps: 12, c: 60, scale: 1.1 },
    pullup:   { dir: 'pullup', n: 2, fps: 4, c: [60, 550] },
    dropoff:  { dir: 'dropoff', n: 1, fps: 8, c: 60 },
    webL:     { dir: 'webshoot', n: 3, fps: 12, c: 1000, files: ['l1', 'l2', 'l3'] },
    webR:     { dir: 'webshoot', n: 3, fps: 12, c: 1000, files: ['r1', 'r2', 'r3'] },
    idleL:    { dir: 'webshoot', n: 1, fps: 1, c: 1000, files: ['il'] },
    idleR:    { dir: 'webshoot', n: 1, fps: 1, c: 1000, files: ['ir'] }
  };
  /* every set has its own canvas, so the box and the edge offset come from the pose */
  function poseBox(p) {
    var bw = Math.round(W * (p.k || 1));
    return [bw, Math.round(bw * (p.ch || CANVAS) / (p.cw || CANVASW))];
  }
  function poseOff(p, i) {
    var c = p.c;
    if (c && c.length) c = c[Math.min(i, c.length - 1)];
    return c * poseBox(p)[1] / (p.ch || CANVAS);
  }
  function anchorOff(p, i) {
    var c = p.c;
    if (c && c.length) c = c[Math.min(i, c.length - 1)];
    return c * H / CANVAS;
  }
  /* the extended fingertip, in canvas pixels */
  var TIP = { L: [58, 287], R: [521, 287] };
  function tipPt(face) {
    var t = TIP[face] || TIP.R;
    return [t[0] * W / CANVASW, t[1] * H / CANVAS];
  }

  /* the web set: one canvas each. hang/swing/descend grip at canvas (134,70) - the same
     fist that shoots in the webshoot set - so the strand leaves his hand and the body
     turns about that point. land/explain stand on the ground line y=1000, axis x=290.
     A frame set that arrives later only needs img/climber-frames/<name>/manifest.json
     ({n, fps, c, files, ref}); nothing here has to change. */
  P.hang    = { dir: 'web', n: 1, fps: 1, c: 70, files: ['web-hang'], ref: 'grip' };
  P.swing   = { dir: 'web', n: 1, fps: 1, c: 70, files: ['web-swing'], ref: 'grip' };
  P.descend = { dir: 'web', n: 1, fps: 1, c: 70, files: ['web-descend'], ref: 'grip' };
  P.land    = { dir: 'web', n: 1, fps: 1, c: 1000, files: ['web-land'] };
  P.explain = { dir: 'web', n: 1, fps: 1, c: 1000, files: ['web-explain'] };
  /* the rest set: seat point (290,560) fixed across sit / sit-relax / blanket so the card
     edge does not move; sleep has its own horizontal canvas, card edge at y=300 */
  P.sitR    = { dir: 'rest', n: 1, fps: 1, c: 560, files: ['sit-relax'] };
  P.blanket = { dir: 'rest', n: 1, fps: 1, c: 560, files: ['blanket'] };
  P.sleep   = { dir: 'rest', n: 1, fps: 1, c: 300, files: ['sleep'], cw: 1020, ch: 452, k: 1.6 };
  var GRIP = { x: 134 / CANVASW, y: 70 / CANVAS };
  var LEAN = { swing: 16.9, descend: 8.5, hang: 7.6 };
  var clRot = 0, st = 'idle', overhead = false;
  var SLEEP_AFTER = 10000;

  function pad(i) { return (i < 10 ? '0' : '') + i; }
  function srcOf(name, i) {
    var p = P[name];
    var f = p.files ? p.files[i] : 'f' + pad(i + 1);
    return '/engosama-site/img/climber-frames/' + p.dir + '/' + f + '.webp';
  }

  var cache = {};
  Object.keys(P).forEach(function (k) {
    cache[k] = [];
    for (var i = 0; i < P[k].n; i++) { var im = new Image(); im.src = srcOf(k, i); cache[k].push(im); }
  });

  var cur = 'sit', idx = 0, lastFrameAt = 0, raf = 0, still = false;
  var rx = null, ry = null, posX = 0, posY = 0;
  var perches = [], texts = [], actIdx = -1, attached = false, facing = 'R', idleHome = -1;
  var wantX = 0, wantY = 0, wantAtt = false, wantIdx = -1;
  var lastSaid = -1, said = { work: 0, video: 0, person: 0 };
  var sayTimer = 0, sayShown = false, sayPlaced = true;
  var lastScrollAt = 0, lastY = window.pageYOffset, sitTimer = 0;
  var oncePose = null, onceUntil = 0, arrivedAt = -1, strandBox = null;

  function nowMs() { return (window.performance || Date).now(); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function onCardLedge() {
    var p = perches[actIdx];
    if (!p) return false;
    return !p.rail && p.node && p.node.tagName !== 'SECTION';
  }

  function onSectionLedge() {
    var p = perches[actIdx];
    return !!(p && p.node && p.node.tagName === 'SECTION');
  }
  /* lying is only honest where a surface is under him: on a wide card or a section
     rule yes, in the margin over a rail no */
  function onRailLedge() {
    var p = perches[actIdx];
    return !!(p && p.rail);
  }
  function lieOK() {
    /* a surface is anything with something under his body: a wide card edge, a
       section rule, the works rail, or any width above 900 where the cards are
       wide enough. The bug was him lying over empty space, not on a card. */
    if (window.innerWidth >= 900) return true;
    return onSectionLedge() || onCardLedge() || onRailLedge();
  }

  function kindOf(p) {
    var n = p.node;
    if (n.classList.contains('frame')) return 'person';
    if (n.classList.contains('vcard') || n.classList.contains('shot')) return 'video';
    return 'work';
  }

  /* ---------- perches: the real top edge of a card, in document coordinates ---------- */
  function collect() {
    perches = []; idleHome = -1;
    /* a 92px body does not fit between the number and the duration badge on a
       full-width phone card, so at this width the cards are not his to stand on */
    var sel = window.innerWidth < 720
      ? 'section'
      : '.vcard, .pcard, .frame, .shot';
    var nodes = document.querySelectorAll(sel);
    /* a section rule with a card row right under it is not a ledge at this
       width: his body lands on the number and the duration badge, and no x
       clears both ends of a full-width phone card */
    var narrow = window.innerWidth < 720, cardTops = [];
    if (narrow) {
      var cs = document.querySelectorAll('.vcard, .pcard, .frame, .shot, .wcard, .wcard-frame');
      for (var c = 0; c < cs.length; c++) {
        var cb = cs[c].getBoundingClientRect();
        if (cb.width < 100 || cb.height < 60) continue;
        cardTops.push(cb.top + window.pageYOffset);
      }
    }
    for (var i = 0; i < nodes.length; i++) {
      var b = nodes[i].getBoundingClientRect();
      if (b.width < 140 || b.height < 110) continue;
      /* the ticker is a moving line of words: standing on it is standing on text */
      if (nodes[i].closest && (nodes[i].closest('.marq') || nodes[i].closest('[class*="marq"]'))) continue;
      if (nodes[i].tagName === 'SECTION' && (b.width < 200 || b.height < 320)) continue;
      var guard = null;
      if (narrow && nodes[i].tagName === 'SECTION') {
        var top = b.top + window.pageYOffset, blocked = false;
        for (var ct = 0; ct < cardTops.length; ct++) {
          var gap2 = cardTops[ct] - top;
          if (gap2 > -8 && gap2 < 150) { blocked = true; break; }
        }
        if (blocked) continue;
        /* the paragraph that introduces this section sits above its top edge,
           and standing on the edge plants his body across it. That paragraph is
           a keep-out as hard as a badge, so the margin wins over the middle */
        guard = [];
        var gsib = nodes[i].previousElementSibling, gsteps = 0;
        while (gsib && gsteps < 2 && guard.length < 4) {
          if (gsib.querySelectorAll) {
            var gps = gsib.querySelectorAll('p');
            for (var gp = 0; gp < gps.length; gp++) {
              var gb = gps[gp].getBoundingClientRect();
              if (gb.width < 60 || gb.height < 8) continue;
              guard.push({ l: gb.left + window.pageXOffset, t: gb.top + window.pageYOffset,
                           r: gb.right + window.pageXOffset, b: gb.bottom + window.pageYOffset });
            }
          }
          gsib = gsib.previousElementSibling; gsteps++;
        }
        /* the eyebrow is not unreadable copy, but a label sliced by a leg reads as
           a rendering fault: he is fully in front of it or fully beside it */
        var ownSel = nodes[i].querySelectorAll('p, .eyebrow, .shead, [class*="eyebrow"]');
        for (var oi = 0; oi < ownSel.length && oi < 4; oi++) {
          var ob = ownSel[oi].getBoundingClientRect();
          if (ob.width < 40 || ob.height < 6) continue;
          guard.push({ l: ob.left + window.pageXOffset, t: ob.top + window.pageYOffset,
                       r: ob.right + window.pageXOffset, b: ob.bottom + window.pageYOffset });
        }
      }
      perches.push({
        node: nodes[i],
        top: b.top + window.pageYOffset, bottom: b.bottom + window.pageYOffset,
        left: b.left + window.pageXOffset, right: b.right + window.pageXOffset,
        guard: guard
      });
    }
    /* his own copy is a ledge too. A heading, an act label, the quote link and
       the buttons are the parts a visitor actually reads, and the parkour needs
       steps between the big section rules. Client cards, numbers, duration
       badges, play badges and captions stay out: those are read as a set, not
       stood on. */
    var copyNodes = document.querySelectorAll('h2, h3, .ch-n, .shead, .btn, .cta a, .fcta');
    for (var ci = 0; ci < copyNodes.length; ci++) {
      var cnode = copyNodes[ci], cbb = cnode.getBoundingClientRect();
      if (cbb.width < 110 || cbb.height < 14 || cbb.height > 220) continue;
      perches.push({
        node: cnode, copy: true,
        top: cbb.top + window.pageYOffset, bottom: cbb.bottom + window.pageYOffset,
        left: cbb.left + window.pageXOffset, right: cbb.right + window.pageXOffset,
        guard: []
      });
    }
    /* at phone widths the cards are not perches the resolver may use: there is
       no x between the number and the duration badge. They are still real
       surfaces, so they go in as idle-only ledges that only the hop reaches.
       The resolver skips them, so he is never resolved onto a card while
       scrolling; they exist so that a still visitor's character can move
       himself onto a real edge and sleep on something. */
    if (narrow) {
      var wcs = document.querySelectorAll('#work .wcard, #work .frame, #work .shot');
      for (var wc = 0; wc < wcs.length; wc++) {
        var wb = wcs[wc].getBoundingClientRect();
        if (wb.width < 200 || wb.height < 90) continue;
        perches.push({
          node: wcs[wc], idle: true,
          top: wb.top + window.pageYOffset, bottom: wb.bottom + window.pageYOffset,
          left: wb.left + window.pageXOffset, right: wb.right + window.pageXOffset
        });
      }
    }
    /* the works rail is his last ledge: it is always inside the viewport even
       when the arc has pushed every card edge off to one side */
    var railEl = document.querySelector('#work [data-wk-rail]');
    if (railEl) {
      var rb = railEl.getBoundingClientRect();
      /* the counter and the arrows are controls, and he was standing on them:
         trim the ledge so his feet land clear of them at every width */
      var rl = rb.left + window.pageXOffset, rr = rb.right + window.pageXOffset;
      var cnt = document.querySelector('#work .wk-count');
      if (cnt) {
        var cb = cnt.getBoundingClientRect();
        var cl = cb.left + window.pageXOffset, cr = cb.right + window.pageXOffset;
        if (cr >= rr - 6) rr = Math.min(rr, cl - 12);
        else if (cl <= rl + 6) rl = Math.max(rl, cr + 12);
        else {
          /* the counter is mid-rail: keep the wider clear half of the ledge */
          if ((cr - rl) >= (rr - cl)) rr = Math.min(rr, cl - 12);
          else rl = Math.max(rl, cr + 12);
        }
      }
      if (rr - rl > 140 && rb.height > 60) {
        perches.push({
          node: railEl, rail: true,
          top: rb.top + window.pageYOffset, bottom: rb.bottom + window.pageYOffset,
          left: rl, right: rr
        });
      }
    }
    perches.sort(function (a, b) { return a.top - b.top; });
    actIdx = -1; arrivedAt = -1;
  }

  var faces = [], facesAt = 0;
  function collectFaces() {
    faces = [];
    var ns = document.querySelectorAll('.wcard-frame, .pcard');
    for (var i = 0; i < ns.length; i++) {
      var b = ns[i].getBoundingClientRect();
      if (b.width < 40 || b.height < 40) continue;
      faces.push({ l: b.left + window.pageXOffset, t: b.top + window.pageYOffset,
                   r: b.right + window.pageXOffset, b: b.bottom + window.pageYOffset });
    }
  }
  var badges = [];
  function collectBadges() {
    badges = [];
    var ns = document.querySelectorAll('.wcard-num, .wcard-dur, .wcard-play, .wcard-meta, .wcard-meta b, .wcard-meta i');
    for (var i = 0; i < ns.length; i++) {
      var b = ns[i].getBoundingClientRect();
      if (b.width < 4 || b.height < 4) continue;
      badges.push({ l: b.left + window.pageXOffset, t: b.top + window.pageYOffset,
                    r: b.right + window.pageXOffset, b: b.bottom + window.pageYOffset });
    }
  }
  function badgeOverlap(x, y, w, h, scroll) {
    var n = 0;
    for (var i = 0; i < badges.length; i++) {
      var f = badges[i], ft = f.t - scroll, fb = f.b - scroll;
      if (f.l < x + w && f.r > x && ft < y + h && fb > y) {
        n += (Math.min(f.r, x + w) - Math.max(f.l, x)) * (Math.min(fb, y + h) - Math.max(ft, y));
      }
    }
    return n;
  }

  function guardOverlap(x, y, w, h, scroll, g) {
    var n = 0;
    if (!g) return 0;
    for (var i = 0; i < g.length; i++) {
      var f = g[i], ft = f.t - scroll, fb = f.b - scroll;
      if (f.l < x + w && f.r > x && ft < y + h && fb > y) {
        n += (Math.min(f.r, x + w) - Math.max(f.l, x)) * (Math.min(fb, y + h) - Math.max(ft, y));
      }
    }
    return n;
  }

  function faceOverlap(x, y, w, h, scroll) {
    var n = 0;
    for (var i = 0; i < faces.length; i++) {
      var f = faces[i], ft = f.t - scroll, fb = f.b - scroll;
      if (f.l < x + w && f.r > x && ft < y + h && fb > y) {
        n += (Math.min(f.r, x + w) - Math.max(f.l, x)) * (Math.min(fb, y + h) - Math.max(ft, y));
      }
    }
    return n;
  }

  function collectText() {
    texts = [];
    var ns = document.querySelectorAll(TEXT);
    for (var i = 0; i < ns.length; i++) {
      var b = ns[i].getBoundingClientRect();
      if (b.width < 10 || b.height < 10) continue;
      texts.push({ t: b.top + window.pageYOffset, b: b.bottom + window.pageYOffset,
                   l: b.left + window.pageXOffset, r: b.right + window.pageXOffset });
    }
  }

  function textOverlap(x, y, w, h, scroll) {
    var n = 0;
    for (var i = 0; i < texts.length; i++) {
      var t = texts[i], ty = t.t - scroll, tb = t.b - scroll;
      if (t.l < x + w && t.r > x && ty < y + h && tb > y) {
        n += Math.min(t.r, x + w) - Math.max(t.l, x);
      }
    }
    return n;
  }

  function endX(i, p) {
    var x = (i % 2 === 0) ? (p.left + 6) : (p.right - W - 6);
    return clamp(x, 2, window.innerWidth - W - 2);
  }
  function otherX(i, p) {
    var x = (i % 2 === 0) ? (p.right - W - 6) : (p.left + 6);
    return clamp(x, 2, window.innerWidth - W - 2);
  }

  /* ---------- where he stands: one resolver, so paint and every travel mode agree ---------- */
  /* small steps only: he sits on the edge. Pushing him down the face of a card
     put him over duration badges and poster ribbons, which are what a viewer
     reads to decide whether to click */
  var CLEAR = [0, 8, 16, 26];
  /* the whole ledge, not just its two ends: a card edge is often clear in the
     middle while a headline sits over both corners */
  function edgeXs(i, p, bw) {
    var lo = 2, hi = window.innerWidth - bw - 2;
    var out = [endX(i, p), otherX(i, p)];
    var l = Math.max(p.left, 2), r = Math.min(p.right, window.innerWidth - 2);
    /* he may stand with part of his body past the end of the ledge, which is
       what lets him clear a caption as wide as the card itself */
    var over = Math.round(bw * 0.38);
    var span = (r + over) - (l - over) - bw;
    if (span > 12) {
      for (var k = 0; k <= 5; k++) out.push(clamp((l - over) + span * k / 5, lo, hi));
    }
    return out;
  }
  function resolveTarget(i, pose) {
    var p = perches[i];
    if (!p) return null;
    var y = window.pageYOffset, vh = window.innerHeight;
    var pp = pose || P[cur];
    var PB2 = poseBox(pp), bw = PB2[0], bh = PB2[1];
    var edgeY = p.top - y;
    var baseY = clamp(edgeY - poseOff(pp, 0), TOPMIN, vh - BOTMAX);
    var sides = edgeXs(i, p, bw);
    var best = null, bestCost = 1e9;
    for (var s2 = 0; s2 < sides.length; s2++) {
      for (var k = 0; k < CLEAR.length; k++) {
        var tx = clamp(sides[s2], 2, window.innerWidth - bw - 2);
        var ty = clamp(baseY + CLEAR[k], TOPMIN, vh - BOTMAX);
        /* he is decoration that talks: a control always wins the space, and a
           figure planted on a paragraph reads as a broken layout in a still */
        var tov = textOverlap(tx, ty, bw, bh, y);
        /* the poster face is not his: badges, ribbons and captions live there */
        /* legs over the artwork are fine; the number, the duration, the play
           badge and the caption are what a viewer reads, so those are absolute */
        var bdg = badgeOverlap(tx, ty, bw, bh, y);
        var inA = faceOverlap(tx, ty, bw, bh, y);
        /* a badge or a caption is a hard stop: no amount of text overlap
           buys a spot that covers what a viewer reads */
        /* the section's own intro paragraph is the hard stop this perch exists
           under: any spot that covers it loses to a margin that does not */
        var gv = guardOverlap(tx, ty, bw, bh, y, p.guard);
        var cost = obsArea(tx, ty, bw, bh) * 60 + tov * 90 + inA * 6 + bdg * 4000 + gv * 20000;
        if (cost < bestCost) { bestCost = cost; best = { x: tx, y: ty, edgeY: edgeY, idx: i, text: tov, badge: bdg }; }
        if (cost === 0) return best;
      }
    }
    return best;
  }

  /* debug hook, only on a page opened with ?perchdbg=1: prints every perch and
     its best candidate costs so a placement is read, not guessed */
  window.__perchDbg = function () {
    if (location.search.indexOf('perchdbg') < 0) return {off: true};
    var y = window.pageYOffset, vh = window.innerHeight, vw = window.innerWidth;
    var pp = P[cur], PB2 = poseBox(pp), bw = PB2[0], bh = PB2[1];
    var rows = [];
    for (var i = 0; i < perches.length; i++) {
      var p = perches[i], st = p.top - y;
      var baseY = clamp(st - poseOff(pp, 0), TOPMIN, vh - BOTMAX);
      var sides = edgeXs(i, p, bw), cands = [];
      for (var s2 = 0; s2 < sides.length; s2++) {
        for (var k = 0; k < CLEAR.length; k++) {
          var tx = clamp(sides[s2], 2, vw - bw - 2), ty = clamp(baseY + CLEAR[k], TOPMIN, vh - BOTMAX);
          var tov = textOverlap(tx, ty, bw, bh, y), bdg = badgeOverlap(tx, ty, bw, bh, y), fa = faceOverlap(tx, ty, bw, bh, y);
          cands.push({ x: Math.round(tx), y: Math.round(ty), text: Math.round(tov), badge: Math.round(bdg), face: Math.round(fa), cost: Math.round(tov * 90 + fa * 6 + bdg * 4000) });
        }
      }
      cands.sort(function (a, b) { return a.cost - b.cost; });
      var vx = window.pageXOffset, ov = Math.min(p.right, vx + vw) - Math.max(p.left, vx), wd = p.right - p.left;
      rows.push({ i: i, kind: p.rail ? 'rail' : (p.node.tagName === 'SECTION' ? 'section' : String(p.node.className).split(' ')[0]),
                  top: Math.round(p.top), screenTop: Math.round(st), inView: (st >= 44 && st <= vh - 60),
                  visX: wd > 0 ? Math.round(100 * Math.max(0, ov) / wd) / 100 : 0, best: cands.slice(0, 2) });
    }
    return { vw: vw, vh: vh, scrollY: y, pose: cur, box: [bw, bh], line: Math.round(vh * 0.42),
             actIdx: actIdx, attached: attached, pos: [posX, posY], want: [wantX, wantY], perchCount: rows.length, perches: rows };
  };

  /* ---------- where he is ---------- */
  function paint() {
    if (!perches.length) { collect(); collectText(); collectFaces(); }
    /* the rail is rendered by another script after this one runs, so the face
       list has to be refreshed or it is empty for the whole session */
    if (!faces.length || nowMs() - facesAt > 500) { collectFaces(); collectBadges(); facesAt = nowMs(); }
    var y = window.pageYOffset, vh = window.innerHeight;
    var line = Math.round(vh * 0.42);
    var visMin = 44, visMax = vh - 60;
    var tx = 0, ty = 0, op = 1, isAttached = false, ai = -1;

    /* how much of this edge is on screen horizontally */
    function visX(p) {
      var vx = window.pageXOffset, vw = window.innerWidth;
      var ov = Math.min(p.right, vx + vw) - Math.max(p.left, vx);
      var w = p.right - p.left;
      return w > 0 ? Math.max(0, ov) / w : 0;
    }
    var bestD = 1e9, best = -1, bestVisD = 1e9, bestVis = -1;
    for (var k = 0; k < perches.length; k++) {
      /* the rail is a real ledge with a drawn edge under it, and below 720 it is
         the only one that is reliably on screen: it competes on its own instead of
         waiting to be a fallback for a card perch that is never found at this width */
      if (perches[k].rail && window.innerWidth >= 720) continue;
      /* idle-only ledges are reachable by the hop alone, never by the resolver */
      if (perches[k].idle && k !== idleHome) continue;
      var st = perches[k].top - y;
      if (st < visMin || st > visMax) continue;
      var d = Math.abs(st - line);
      if (d < bestD) { bestD = d; best = k; }
      if (visX(perches[k]) >= 0.6 && d < bestVisD) { bestVisD = d; bestVis = k; }
    }
    /* a card edge half off the side is not an edge he can stand on: take the
       nearest card a visitor can see, and if there is none, the rail itself */
    if (best >= 0 && visX(perches[best]) < 0.6) {
      if (bestVis >= 0) best = bestVis;
      else { for (var r0 = 0; r0 < perches.length; r0++) { if (perches[r0].rail) { best = r0; break; } } }
    }

    var curPose = P[cur], off = anchorOff(P.down, 0);
    var PB = poseBox(curPose), bw = PB[0], bh = PB[1];
    if (best >= 0) {
      var p = perches[best];
      isAttached = true; ai = best;
      var nearLeft = Math.abs(posX - (p.left - window.pageXOffset)) < Math.abs((p.right - window.pageXOffset) - (posX + W));
      facing = nearLeft ? 'R' : 'L';
      var tgt = resolveTarget(best, curPose);
      /* text outranks distance: if the nearest edge has no clear spot, take a
         neighbouring visible edge that does, as long as it is close enough
         that the move still reads as a step rather than a jump */
      if (tgt && (tgt.text > 0 || tgt.badge > 0)) {
        var altB = -1, altD = 1e9;
        for (var q = 0; q < perches.length; q++) {
          if (q === best || perches[q].rail) continue;
          var stq = perches[q].top - y;
          if (stq < visMin || stq > visMax || visX(perches[q]) < 0.6) continue;
          var dq = Math.abs(stq - line);
          if (dq > bestD + 340 || dq >= altD) continue;
          var tq = resolveTarget(q, curPose);
          if (tq && tq.text === 0 && tq.badge === 0) { altD = dq; altB = q; }
        }
        if (altB >= 0) { best = altB; tgt = resolveTarget(best, curPose); }
      }
      tx = tgt.x; ty = tgt.y;
    } else if (rx !== null) {
      /* nothing the resolver may stand on is in view. If he has been still long
         enough and a card edge is genuinely on screen, he hops to it himself:
         leave the margin, land on the edge, settle, and the resting ladder runs
         there. A hop, not a teleport, so the same move serves the parkour work. */
      if (idleHome < 0 && !travel && !sayShown && window.innerWidth < 720
          && nowMs() - lastScrollAt > 3500) {
        var pick = -1, pickD = 1e9;
        for (var q2 = 0; q2 < perches.length; q2++) {
          var pq = perches[q2];
          if (!pq.idle || pq.rail) continue;
          var stq2 = pq.top - y;
          if (stq2 < visMin + 20 || stq2 > visMax - 20 || visX(pq) < 0.85) continue;
          var tq2 = resolveTarget(q2, P.land);
          if (!tq2 || tq2.badge > 0 || tq2.text > 0) continue;
          var dq2 = Math.abs(stq2 - line);
          if (dq2 < pickD) { pickD = dq2; pick = q2; }
        }
        /* no card edge will take him: the rail will, and it is the one ledge
           that is reliably on screen at this width. Without this the hop had
           nothing it was allowed to land on and never fired. */
        if (pick < 0) {
          for (var q3 = 0; q3 < perches.length; q3++) {
            var pr3 = perches[q3];
            if (!pr3.rail) continue;
            var st3 = pr3.top - y;
            if (st3 < visMin + 20 || st3 > visMax - 20 || visX(pr3) < 0.85) continue;
            var t3 = resolveTarget(q3, P.land);
            if (!t3 || t3.badge > 0 || t3.text > 0) continue;
            pick = q3; break;
          }
        }
        if (pick >= 0) { idleHome = pick; startTravel(pick); }
      }
      /* no ledge he can stand on is in view: he is never moved to an edge that
         is off screen. He stays where he is and only slides as far as it takes
         to keep off a badge or a control that scrolls under him */
      var hx = clamp(posX, 4, window.innerWidth - W - 4), hy = clamp(posY, TOPMIN, vh - BOTMAX);
      var hbx = hx, hby = hy, hbest = 1e18;
      var hxs = [hx, 4, window.innerWidth - W - 4];
      for (var hi = 0; hi < hxs.length; hi++) {
        for (var hy2 = TOPMIN; hy2 <= vh - BOTMAX; hy2 += 20) {
          var hcost = badgeOverlap(hxs[hi], hy2, bw, bh, y) * 4000
                    + faceOverlap(hxs[hi], hy2, bw, bh, y) * 2
                    + textOverlap(hxs[hi], hy2, bw, bh, y) * 40
                    + Math.abs(hy2 - hy) * 0.6 + Math.abs(hxs[hi] - hx) * 0.6;
          if (hcost < hbest) { hbest = hcost; hbx = hxs[hi]; hby = hy2; }
        }
      }
      tx = hbx; ty = hby; op = 1;
    } else {
      var a = -1, b = -1;
      for (var k2 = 0; k2 < perches.length; k2++) {
        var st2 = perches[k2].top - y;
        if (st2 < visMin) a = k2;
        else if (st2 > visMax && b < 0) b = k2;
      }
      if (a >= 0 && b >= 0) {
        var yA = perches[a].top - visMin, yB = perches[b].top - visMax;
        var t = (yB > yA) ? clamp((y - yA) / (yB - yA), 0, 1) : (y >= yB ? 1 : 0);
        ty = TOPMIN + t * ((vh - BOTMAX) - TOPMIN);
        var xa = endX(a, perches[a]), xb = endX(b, perches[b]);
        tx = xa + (xb - xa) * t;
        op = 0.6;
      } else if (b >= 0) {
        ty = vh - BOTMAX; tx = endX(b, perches[b]); op = 0.6;
      } else if (a >= 0) {
        ty = TOPMIN; tx = endX(a, perches[a]); op = 0.6;
      } else {
        /* no ledge in view: stay in the page margin and pick the height that
           touches the fewest badges rather than dropping onto a card */
        var bx = 4, by = Math.round(vh * 0.55), bc = 1e18;
        var xs2 = [4, window.innerWidth - W - 4];
        for (var xi = 0; xi < 2; xi++) {
          for (var yi = TOPMIN; yi <= vh - BOTMAX; yi += 60) {
            var cc = badgeOverlap(xs2[xi], yi, bw, bh, y) * 4000 + faceOverlap(xs2[xi], yi, bw, bh, y) * 2;
            if (cc < bc) { bc = cc; bx = xs2[xi]; by = yi; }
          }
        }
        ty = by; tx = bx; op = 0.6;
      }
    }

    var topLim = topLimit();
    tx = clamp(tx, 2, window.innerWidth - bw - 2);
    ty = clamp(ty, topLim, vh - BOTMAX);
    /* a perch is a real element edge, and it must fit: whole box below the sticky
       header, above the fold edge. The rail lip wins when it fits, otherwise the
       next real edge down. Pose, strand and bubble all read from this target, so
       they move with him as one unit. */
    /* every pose that stands or sits keeps the edge: a pose change must not lift
       him off the rail while a visitor is reading */
    var pin = phonePin();
    if (pin) {
      /* one spot, one size, no perch search and no scaling */
      tx = pin.x; ty = pin.y; fitScale = 1;
    } else if (!travel && (cur === 'rest' || cur === 'sit' || cur === 'sitR' || cur === 'blanket' || cur === 'land' || cur === 'sleep')) {
      var snapE = clearPerch(curPose, bw, bh, tx, ty);
      if (snapE) { tx = snapE.x; ty = snapE.y; fitScale = snapE.s || 1; lastPerch = { x: tx, y: ty, s: fitScale, rail: !!(snapE && snapE.rail) }; }
      else if (lastPerch) { tx = lastPerch.x; ty = lastPerch.y; fitScale = lastPerch.s; }
      else { fitScale = 1; }
    }

    wantX = tx; wantY = ty; wantAtt = isAttached; wantIdx = ai;
    if (!travel) {
      if (rx === null || reduce.matches) { rx = tx; ry = ty; }
      else {
        rx += (tx - rx) * 0.34; ry += (ty - ry) * 0.34;
        if (Math.abs(tx - rx) < 0.4) rx = tx;
        if (Math.abs(ty - ry) < 0.4) ry = ty;
      }
      posX = Math.round(rx); posY = Math.round(ry);
    }
    /* while the page moves the words move under him: a list that is 400ms old is a
       list of where the words used to be, and the cut then misses them */
    if (Date.now() - textBoxesAt > 400 || (Date.now() - lastScrollAt) < 400) collectTextBoxes();
    var drawX = posX, drawY = posY, drawOp = op;
    /* the pin is a place, not a search: nothing shifts him off it and nothing
       fades him out of it */
    var clearX = pin ? posX : clearSpot(posX, posY, bw, bh);
    if (pin) {
      drawX = posX; drawY = posY;
    } else if (clearX === null) {
      /* his ledge is covered end to end: he takes the nearest ledge that is not,
         so he keeps standing on something real instead of lying on the words */
      var alt = clearPerch(curPose, bw, bh, posX, posY);
      if (!alt) alt = clearBand(bw, bh);
      /* still nothing: hold the last edge rather than sliding off it */
      if (!alt && lastPerch) alt = { x: lastPerch.x, y: lastPerch.y };
      if (alt) { drawX = alt.x; drawY = alt.y; }
      else { drawOp = 0; }
    } else {
      drawX = clearX;
    }
    /* ONE condition for the unit: he is drawn and his box is inside the usable
       band, or nothing of his renders at all. When no perch takes him the guard
       already stops drawing him; the bubble and the strand follow that same
       switch, because a bubble with no speaker under it reads as a bug. */
    var bandTop = topLimit(), bandBot = window.innerHeight;
    var gateX = travel ? posX : drawX, gateY = travel ? posY : drawY;
    /* the box he is drawn in is scaled about his feet, so the top that has to
       clear the header is the scaled one, not the raw box top */
    var gateTop = gateY + bh * (1 - (fitScale || 1));
    /* hysteresis, not a threshold: once he is on stage a single false frame does not
       take him off. A visitor reads a one-frame gap as a blink, and the line and the
       web are switched by this same gate, so a blink costs all three. He leaves the
       stage only when the miss holds. */
    var stageNow = drawOp > 0 && gateTop >= bandTop - 1 && gateY + bh <= bandBot + 1
              && gateX + bw > 0 && gateX < window.innerWidth
              && (!!pin || onRealEdge(gateX, gateY, bw, bh, fitScale || 1));
    if (stageNow) { stageOn = true; stageMissAt = 0; }
    else if (stageOn) {
      if (!stageMissAt) stageMissAt = nowMs();
      if (nowMs() - stageMissAt > 450) { stageOn = false; stageMissAt = 0; }
    }
    if (!stageOn) {
      drawOp = 0;
      /* the portrait speaks on a phone: the bubble stays even though he is not drawn */
      if (!pin && !phoneAnchor()) {
        if (sayShown) sayHide();
        if (strands[0] && strands[0].on) webClear();
      }
    }
    lastDrawOp = drawOp;
    window.__climberGuard = { stage: !!stageOn, boxes: textBoxes.length, pos: [Math.round(drawX), Math.round(drawY), bw, bh],
                              moved: (drawX !== posX || drawY !== posY), hidden: drawOp === 0,
                              hits: boxHitsText(drawX, drawY, bw, bh) };
    hit.style.width = bw + 'px';
    hit.style.height = bh + 'px';
    hit.style.transform = 'translate3d(' + Math.round(drawX) + 'px,' + Math.round(drawY) + 'px,0)';
    /* the hit button never carries the artwork's visibility */
    /* the traverse frames read about 15% smaller at the same box, so hold his size */
    var tf = '';
    if (curPose.scale) tf += 'scale(' + curPose.scale + ') ';
    if (fitScale !== 1) tf += 'scale(' + fitScale.toFixed(3) + ') ';
    if (Math.abs(clRot) > 0.05) tf += 'rotate(' + clRot.toFixed(2) + 'deg)';
    if (tf) {
      if (fitScale !== 1) {
        /* shrink about his feet so the perch he is standing on does not move */
        cl.style.transformOrigin = '50% 100%';
      } else {
        cl.style.transformOrigin = (curPose.ref === 'grip')
          ? (W * GRIP.x).toFixed(1) + 'px ' + (H * GRIP.y).toFixed(1) + 'px'
          : Math.round(W * 290 / CANVASW) + 'px ' + Math.round(off) + 'px';
      }
      cl.style.transform = tf;
    } else {
      cl.style.transform = 'none';
    }
    attached = travel ? false : isAttached;
    actIdx = travel ? actIdx : ai;
    /* the ledge is drawn only while a lying frame is on a section edge, sized to
       his body and sitting exactly under it */
    if (ledgeEl) {
      var lying = !travel && (cur === 'sleep' || cur === 'blanket') && onSectionLedge() && stageOn;
      if (lying) {
        var lw = Math.round(bw * 0.92);
        ledgeEl.style.width = lw + 'px';
        ledgeEl.style.transform = 'translate3d(' + Math.round(drawX + (bw - lw) / 2) + 'px,' + Math.round(posY + bh - 1) + 'px,0)';
        ledgeEl.style.opacity = '1';
      } else {
        ledgeEl.style.opacity = '0';
      }
    }
  }

  /* ---------- his web: a glowing strand, a burst where it lands, and the swing ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.getElementById('climberWeb');
  var strands = [], patchG = null, patchLines = [], patchRings = [], lastDrawOp = 1;

  function mk(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }

  function buildWeb() {
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var defs = mk('defs', {});
    var fl = mk('filter', { id: 'cwGlow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    mk('feGaussianBlur', { stdDeviation: '2.4', result: 'b' }, fl);
    var mg = mk('feMerge', {}, fl);
    mk('feMergeNode', { 'in': 'b' }, mg);
    mk('feMergeNode', { 'in': 'SourceGraphic' }, mg);
    /* a heading punches a hole in the strand, so a line that runs into it is cut
       off behind the words instead of leaving its glow hanging in the air above
       them. The mask is built here because buildWeb() owns this svg. */
    var msk = mk('mask', { id: 'cwMask', maskUnits: 'userSpaceOnUse', x: '0', y: '0', width: '100%', height: '100%' }, defs);
    mk('rect', { x: '0', y: '0', width: '100%', height: '100%', fill: '#fff' }, msk);
    holeEl = mk('rect', { id: 'cwHole', x: '0', y: '0', width: '0', height: '0', fill: '#000' }, msk);

    /* the faint web that lies over the card while he explains it */
    patchG = mk('g', { opacity: '0' });
    for (var i = 0; i < 8; i++) {
      var a2 = i * Math.PI / 4;
      patchLines.push(mk('line', { x1: 0, y1: 0, x2: Math.cos(a2), y2: Math.sin(a2),
        stroke: 'rgba(226,240,255,.5)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }, patchG));
    }
    patchRings.push(mk('rect', { x: -0.55, y: -0.55, width: 1.1, height: 1.1, rx: 0.16,
      fill: 'none', stroke: 'rgba(226,240,255,.35)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }, patchG));
    patchRings.push(mk('rect', { x: -0.86, y: -0.86, width: 1.72, height: 1.72, rx: 0.26,
      fill: 'none', stroke: 'rgba(226,240,255,.22)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }, patchG));

    for (var k = 0; k < 3; k++) {
      var g = mk('g', { opacity: '0', mask: 'url(#cwMask)' });
      var glow = mk('path', { fill: 'none', stroke: 'rgba(190,232,255,.55)', 'stroke-width': '4.2',
        'stroke-linecap': 'round', filter: 'url(#cwGlow)' }, g);
      var core = mk('path', { fill: 'none', stroke: 'rgba(246,250,255,.95)', 'stroke-width': '1.3',
        'stroke-linecap': 'round' }, g);
      var burst = mk('g', { opacity: '0' }, g);
      var sp = [];
      for (var j = 0; j < 8; j++) {
        sp.push(mk('line', { stroke: 'rgba(236,246,255,.9)', 'stroke-width': '1', 'stroke-linecap': 'round' }, burst));
      }
      var r1 = mk('circle', { fill: 'none', stroke: 'rgba(236,246,255,.8)', 'stroke-width': '1' }, burst);
      var r2 = mk('circle', { fill: 'none', stroke: 'rgba(236,246,255,.45)', 'stroke-width': '1' }, burst);
      strands.push({ g: g, glow: glow, core: core, burst: burst, sp: sp, r1: r1, r2: r2, at: 0, on: false });
    }
  }
  buildWeb();

  function burstAt(s, x, y, now, size) {
    s.burst.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')');
    var r = size || 13;
    for (var i = 0; i < s.sp.length; i++) {
      var a = i * Math.PI / 4;
      s.sp[i].setAttribute('x1', (Math.cos(a) * 3).toFixed(1));
      s.sp[i].setAttribute('y1', (Math.sin(a) * 3).toFixed(1));
      s.sp[i].setAttribute('x2', (Math.cos(a) * r).toFixed(1));
      s.sp[i].setAttribute('y2', (Math.sin(a) * r).toFixed(1));
    }
    s.r1.setAttribute('r', (r * 0.42).toFixed(1));
    s.r2.setAttribute('r', (r * 0.76).toFixed(1));
    s.at = now;
  }

  function ptInTextBox(x, y) {
    for (var i = 0; i < textBoxes.length; i++) {
      var t = textBoxes[i];
      if (x > t[0] - 6 && x < t[2] + 6 && y > t[1] - 6 && y < t[3] + 6) return true;
    }
    return false;
  }
  function strandPath(s, hx, hy, tx, ty, bow) {
    var mx = (hx + tx) / 2 + (ty - hy) * (bow || 0), my = (hy + ty) / 2 - (tx - hx) * (bow || 0);
    /* the strand is his: it must not run over copy or a control either. Walk the
       curve from his hand and stop it at the first box it would enter, so the web
       ends at the edge of the words instead of crossing them. */
    var keep = 1;
    /* 0.02, not 0.1: a thin label can sit between coarse steps and the line
       would pass straight over it while reporting no cut */
    for (var st2 = 0.02; st2 <= 1.0001; st2 += 0.02) {
      var it = 1 - st2;
      var qx = it * it * hx + 2 * it * st2 * mx + st2 * st2 * tx;
      var qy = it * it * hy + 2 * it * st2 * my + st2 * st2 * ty;
      if (ptInTextBox(qx, qy)) { keep = Math.max(0, st2 - 0.02); break; }
      keep = st2;
    }
    s.cutKeep = keep;
    if (keep < 1) {
      var itk = 1 - keep;
      tx = itk * itk * hx + 2 * itk * keep * mx + keep * keep * tx;
      ty = itk * itk * hy + 2 * itk * keep * my + keep * keep * ty;
      mx = (hx + tx) / 2 + (ty - hy) * (bow || 0); my = (hy + ty) / 2 - (tx - hx) * (bow || 0);
    }
    var d = 'M' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) +
            ' ' + tx.toFixed(1) + ' ' + ty.toFixed(1);
    s.glow.setAttribute('d', d);
    s.core.setAttribute('d', d);
  }

  function showStrand(s, on) {
    /* a strand cut back to a stub points at nothing: better no web than a web over words */
    if (on && !stageOn) { on = false; }
    /* no painted box, no origin: a strand from a box that is not there is a strand
       from empty air */
    if (on && !paintedBox()) { on = false; }
    if (on && typeof s.cutKeep === 'number' && s.cutKeep < 0.35) { on = false; s.blocked = true; } else if (on) { s.blocked = false; }
    if (s === strands[0]) { window.__strandOn = on; window.__strandCut = s.cutKeep; }
    if (!on && holeEl && s === strands[0]) holeEl.setAttribute('width', 0);
    s.on = on;
    s.g.style.opacity = on ? '1' : '0';
  }

  /* what he is allowed to point at: a card, a frame, the rail, the portrait. Never
     a line of words. A target only counts if the line from his hand reaches it
     without crossing copy. */
  function legalTarget() {
    var hp = handPt();
    if (!hp) return null;
    var hx = hp[0], hy = hp[1];
    var vw = window.innerWidth, vh = window.innerHeight;
    var cands = document.querySelectorAll('.vcard, .pcard, .frame, .shot, .wcard, .wcard-frame, #heroPoster, .portrait');
    var best = null, bestD = 1e9;
    /* his own hand may sit over copy: the strand leaves him from there anyway */
    var handInCopy = ptInTextBox(hx, hy);
    for (var i = 0; i < cands.length; i++) {
      var b = cands[i].getBoundingClientRect();
      if (b.width < 60 || b.height < 60) continue;
      if (b.bottom < 8 || b.top > vh - 8 || b.right < 8 || b.left > vw - 8) continue;
      /* three points along its top edge: the middle nearest to his hand, and both
         ends. The run that stays clear of copy longest wins, so the strand reaches
         the card instead of dying in the words between them. */
      var xs = [clamp(hx, b.left + 10, b.right - 10), b.left + 12, b.right - 12];
      var bestPt = null, bestKeep = -1;
      for (var xi = 0; xi < xs.length; xi++) {
        var px = xs[xi], py = b.top + 4;
        var mx = (hx + px) / 2 + (py - hy) * 0.02, my = (hy + py) / 2 - (px - hx) * 0.02;
        var keep = 1;
        for (var t = 0.06; t <= 0.94; t += 0.02) {
          var it = 1 - t;
          var qx = it * it * hx + 2 * it * t * mx + t * t * px;
          var qy = it * it * hy + 2 * it * t * my + t * t * py;
          if (ptInTextBox(qx, qy)) { keep = Math.max(0, t - 0.02); break; }
          keep = t;
        }
        if (keep > bestKeep) { bestKeep = keep; bestPt = { x: px, y: py }; }
      }
      /* only a run that reaches the card counts: anything shorter lands on words */
      if (bestKeep < 0.90) continue;
      var d = Math.abs(bestPt.x - hx) + Math.abs(bestPt.y - hy);
      /* a card on his own side of the page first: the run stays short and does not
         have to cross the middle column */
      var cardRight = (b.left + b.width * 0.5) > vw * 0.5;
      if (cardRight !== (hx > vw * 0.5)) d += 400;
      if (d > 1800) continue;
      if (d < bestD) { bestD = d; best = { x: bestPt.x, y: bestPt.y, node: cands[i].className || cands[i].id, edge: 'top', crossings: 0, keep: bestKeep }; }
    }
    return best;
  }
  /* the box he is actually painted in, read live on the frame the strand draws.
     A stored position is where he used to be, and a strand that starts there starts
     in empty air, which is worse than no strand at all. */
  function paintedBox() {
    if (!cl || !cl.getBoundingClientRect) return null;
    var cs = window.getComputedStyle ? window.getComputedStyle(cl) : null;
    if (cs && (cs.visibility === 'hidden' || cs.display === 'none')) return null;
    if (cs && parseFloat(cs.opacity || '1') < 0.06) return null;
    var r = cl.getBoundingClientRect();
    if (!r || r.width < 24 || r.height < 40) return null;
    return r;
  }
  /* a point given in his own pose space, mapped onto the box he is painted in */
  function ptFromPose(px, py) {
    var r = paintedBox();
    if (!r) return null;
    return [r.left + (px / W) * r.width, r.top + (py / H) * r.height];
  }
  function handPt() {
    if (P[cur] && P[cur].ref === 'grip') return ptFromPose(W * GRIP.x, H * GRIP.y);
    var t = tipPt(facing);
    return ptFromPose(t[0], t[1]);
  }

  /* ---------- travel: shoot the strand, then swing on it to the next perch ---------- */
  var travel = null, lastAtt = -1, patchUntil = 0;
  var FLY_ON = 2.2, FLY_OFF = 1.2, fastAt = 0;

  /* the mode comes from the distance and from where the target sits on screen */
  function pickMode(t) {
    var vh = window.innerHeight;
    var dx = t.x - posX, dy = t.y - posY;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (t.idx === actIdx && d < 120) return 'shuffle';
    if (t.edgeY > vh) return 'descend';
    if (d < 260 && Math.abs(dy) < vh * 0.6) return 'walk';
    if (d < 800 && t.edgeY >= 0) return 'hop';
    return 'web';
  }

  function startTravel(ti) {
    var t = resolveTarget(ti, P.land);
    if (!t) return;
    var y = window.pageYOffset;
    var mode = pickMode(t);
    travel = { idx: ti, mode: mode, x0: posX, y0: posY, x1: t.x, y1: t.y,
               edgeY: t.edgeY, t0: nowMs() };
    webClear();
    if (mode === 'web') {
      var ax = t.x + W * GRIP.x;
      var ay = Math.max(10, t.edgeY - Math.max(16, H * 0.09));   /* never off the top edge */
      var g0x = posX + W * GRIP.x, g0y = posY + H * GRIP.y;
      travel.ax = ax; travel.ayDoc = ay + y;
      travel.r0 = Math.max(70, Math.sqrt((g0x - ax) * (g0x - ax) + (g0y - ay) * (g0y - ay)));
      travel.r1 = Math.max(40, (t.y + H * GRIP.y) - ay);
      travel.th0 = Math.atan2(g0x - ax, g0y - ay);
      pose('swing');
      showStrand(strands[0], true);
      burstAt(strands[0], ax, ay, nowMs(), 14);
    } else if (mode === 'descend') {
      pose('descend');
      clRot = -LEAN.descend;
    } else if (mode === 'walk') {
      pose('traverse');
      clRot = 0;
      travel.walkY = t.edgeY - poseOff(P.traverse, 0);
    } else if (mode === 'hop') {
      pose('land');
      clRot = 0;
    } else {
      clRot = 0;                       /* the shuffle keeps the pose he is already in */
    }
  }

  function endTravel(tr) {
    posX = Math.round(tr.x1); posY = Math.round(tr.y1);
    showStrand(strands[0], false);
    clRot = 0;
    travel = null;
    lastAtt = tr.idx;
    arrivedAt = tr.idx;
    /* the landing holds its frame for a beat: without this a travelled arrival
       snaps from land to sit on the next frame and reads as a jump cut */
    if (tr.mode !== 'shuffle') playOnce('land', 150, 'sit');
    return false;
  }

  function stepTravel(now) {
    var tr = travel;
    if (!tr) return false;
    if (!perches[tr.idx]) { travel = null; webClear(); clRot = 0; return false; }
    var t = now - tr.t0, k, e, gx, gy;

    if (tr.mode === 'web') {
      var ay = tr.ayDoc - window.pageYOffset, ax = tr.ax;
      var SHOOT = 160, SWING = 470, SETTLE = 150;
      if (t < SHOOT) {
        var kk = t / SHOOT, hp = handPt();
        if (hp) strandPath(strands[0], hp[0], hp[1], hp[0] + (ax - hp[0]) * kk, hp[1] + (ay - hp[1]) * kk, 0.04);
        else showStrand(strands[0], false);
        return true;
      }
      k = clamp((t - SHOOT) / SWING, 0, 1);
      e = 1 - Math.pow(1 - k, 3);
      var th = tr.th0 * (1 - e);
      var r = tr.r0 + (tr.r1 - tr.r0) * e;
      gx = ax + Math.sin(th) * r; gy = ay + Math.cos(th) * r;
      posX = Math.round(gx - W * GRIP.x);
      posY = Math.round(gy - H * GRIP.y);
      clRot = th * 180 / Math.PI - LEAN.swing * (1 - e);
      strandPath(strands[0], gx, gy, ax, ay, 0.015);
      if (t > SHOOT + SWING + SETTLE) return endTravel(tr);
      return true;
    }

    if (tr.mode === 'descend') {
      k = clamp(t / 400, 0, 1);
      e = 1 - Math.pow(1 - k, 3);
      posX = Math.round(tr.x0 + (tr.x1 - tr.x0) * e);
      posY = Math.round(tr.y0 + (tr.y1 - tr.y0) * e);
      gx = posX + W * GRIP.x; gy = posY + H * GRIP.y;
      strandPath(strands[0], gx, gy, gx + 12, 0, 0.02);   /* the line ends at the screen edge */
      showStrand(strands[0], true);
      if (t > 440) return endTravel(tr);
      return true;
    }

    if (tr.mode === 'walk') {
      var dur = clamp(Math.abs(tr.x1 - tr.x0) * 1.8, 220, 520);
      var crawl = Math.max(60, dur - 150);
      k = clamp(t / crawl, 0, 1);
      posX = Math.round(tr.x0 + (tr.x1 - tr.x0) * k);
      posY = Math.round(tr.walkY + (tr.y0 - tr.walkY) * 0);
      if (t > crawl) {
        /* the last 150ms pulls him up onto the edge from the crawl line */
        var k3 = clamp((t - crawl) / 150, 0, 1);
        var e3 = 1 - Math.pow(1 - k3, 3);
        posY = Math.round(tr.walkY + (tr.y1 - tr.walkY) * e3);
        posX = Math.round(tr.x1);
        if (k3 >= 1) return endTravel(tr);
      }
      return true;
    }

    if (tr.mode === 'hop') {
      k = clamp(t / 280, 0, 1);
      e = 1 - Math.pow(1 - k, 2);
      var bulge = Math.min(60, Math.abs(tr.x1 - tr.x0) * 0.22 + 18);
      posX = Math.round(tr.x0 + (tr.x1 - tr.x0) * e);
      posY = Math.round(tr.y0 + (tr.y1 - tr.y0) * e - Math.sin(k * Math.PI) * bulge);
      if (t > 300) return endTravel(tr);
      return true;
    }

    /* shuffle: the target is right next to him, so he just shifts */
    k = clamp(t / 140, 0, 1);
    posX = Math.round(tr.x0 + (tr.x1 - tr.x0) * k);
    posY = Math.round(tr.y0 + (tr.y1 - tr.y0) * k);
    if (t > 160) return endTravel(tr);
    return true;
  }

  /* ---------- the explain: three strands onto the card and a faint web over it ---------- */
  function explain(now) {
    var p = perches[actIdx];
    if (!p) return;
    /* faded out means he is not there: a web with no spider is a glitch */
    if (lastDrawOp === 0) { showStrand(strands[0], false); showStrand(strands[1], false); showStrand(strands[2], false); return; }
    var LT = legalTarget();
    window.__strandAim = LT ? { at: LT.node, x: Math.round(LT.x), y: Math.round(LT.y), edge: LT.edge, crossings: LT.crossings } : null;
    if (LT) {
      /* one strand, from his hand to the nearest piece of work: the run is short and
         it crosses nothing, which is the whole point of it */
      var hpE = handPt();
      if (hpE) {
        var wasOnE = strands[0].on;
        strandPath(strands[0], hpE[0], hpE[1], LT.x, LT.y, 0.02);
        if (!wasOnE) burstAt(strands[0], LT.x, LT.y, now, 11);
        showStrand(strands[0], true);
        showStrand(strands[1], false);
        showStrand(strands[2], false);
        if (patchG) patchG.setAttribute('opacity', '0');
        strandBox = { l: Math.min(LT.x, hpE[0]), t: Math.min(LT.y, hpE[1]),
                      r: Math.max(LT.x, hpE[0]), b: Math.max(LT.y, hpE[1]) };
        return;
      }
    }
    var y = window.pageYOffset;
    var cl2 = p.left - window.pageXOffset, cr = p.right - window.pageXOffset;
    var cw = cr - cl2, edgeY = p.top - y, chh = p.bottom - p.top;
    if (actIdx === 0) {
      /* the hero: one strand from his feet to the portrait, nothing across his face */
      var PB3 = poseBox(P[cur]);
      var o3 = ptFromPose(PB3[0] * 0.5, PB3[1] * 0.97);
      if (!o3) { showStrand(strands[0], false); return; }
      var fx = o3[0], fy = o3[1];
      var tx0 = cl2 + cw * 0.5, ty0 = edgeY + Math.min(20, chh * 0.04);
      if (LT) { tx0 = LT.x; ty0 = LT.y; }
      var wasOn = strands[0].on;
      strandPath(strands[0], fx, fy, tx0, ty0, 0.02);
      if (!wasOn) burstAt(strands[0], tx0, ty0, now, 10);
      showStrand(strands[0], true);
      showStrand(strands[1], false);
      showStrand(strands[2], false);
      if (patchG) patchG.setAttribute('opacity', '0');
      strandBox = { l: cl2, t: edgeY, r: cr, b: edgeY + chh };
      return;
    }
    if (p.node && p.node.tagName === 'SECTION') {
      var PBh = poseBox(P[cur]);
      var oh = ptFromPose(PBh[0] * 0.9, PBh[1] * 0.3);
      if (!oh) { showStrand(strands[0], false); return; }
      var hhx = oh[0], hhy = oh[1];
      var hd = p.node.querySelector('h2, h3');
      var hr = hd ? hd.getBoundingClientRect() : null;
      var htx, hty;
      /* land on the heading edge nearest his hand, so the line approaches it
         from outside and never runs through the words */
      if (hr && hr.width > 40) {
        /* the tip runs on past the heading's edge and is masked away by the heading
           block, so it reads as anchored behind the word with no cap in the air */
        var into = Math.max(10, Math.round(hr.height * 0.45));
        /* land on the end of the heading nearest his hand, so the line comes in
           from his side and does not cross the kicker that sits above the heading */
        /* aim at the left third of the heading. The kicker sits at the start of the
           label block on the right in Arabic, so a thread that dives to the far end
           of the heading clears the word without widening the mask. */
        htx = hr.left + hr.width * 0.33;
        hty = (hhy <= hr.top) ? hr.top + into : hr.bottom - into;
        if (holeEl) {
          holeEl.setAttribute('x', hr.left); holeEl.setAttribute('y', hr.top);
          holeEl.setAttribute('width', hr.width); holeEl.setAttribute('height', hr.height);
        }
      } else {
        htx = Math.max(8, p.left - window.pageXOffset + 10); hty = p.top - y;
        if (holeEl) holeEl.setAttribute('width', 0);
      }
      strandPath(strands[0], hhx, hhy, htx, hty, 0.02);
      showStrand(strands[0], true);
      showStrand(strands[1], false);
      showStrand(strands[2], false);
      if (patchG) patchG.setAttribute('opacity', '0');
      strandBox = { l: Math.min(htx, p.left - window.pageXOffset), t: hty, r: Math.max(htx, p.right - window.pageXOffset), b: p.bottom - y };
      return;
    }
    var PB2 = poseBox(P[cur]);
    var hp = (P[cur].ref === 'grip') ? handPt()
           : ptFromPose(PB2[0] * 0.93, PB2[1] * 0.25);
    if (!hp) { for (var qq = 0; qq < 3; qq++) showStrand(strands[qq], false); return; }
    var pts = [[0.18, 0.34], [0.55, 0.22], [0.84, 0.5]];
    for (var i = 0; i < 3; i++) {
      var s = strands[i];
      var tx = cl2 + cw * pts[i][0], ty = edgeY + chh * pts[i][1];
      strandPath(s, hp[0], hp[1], tx, ty, 0.05);
      burstAt(s, tx, ty, now, 12);
      showStrand(s, true);
    }
    if (patchG) {
      patchG.setAttribute('transform', 'translate(' + ((cl2 + cr) / 2).toFixed(1) + ',' +
        (edgeY + chh * 0.45).toFixed(1) + ') scale(' + (cw / 2).toFixed(1) + ',' + (chh * 0.55).toFixed(1) + ')');
      patchUntil = now + 5600;
    }
    strandBox = { l: cl2, t: edgeY, r: cr, b: edgeY + chh };
  }

  function fadeWeb(now) {
    for (var i = 0; i < strands.length; i++) {
      var s = strands[i];
      if (!s.on || !s.at) continue;
      var k = clamp((now - s.at) / 420, 0, 1);
      s.burst.setAttribute('opacity', String((1 - k) * 0.95 + 0.05));
      s.glow.setAttribute('opacity', String(1 - k * 0.35));
    }
    if (patchG) {
      var left = patchUntil - now;
      var op = left <= 0 ? 0 : (left > 5200 ? (5600 - left) / 400 : Math.min(1, left / 700));
      patchG.setAttribute('opacity', String((op * 0.26).toFixed(3)));
    }
  }

  function webClear() {
    for (var i = 0; i < strands.length; i++) showStrand(strands[i], false);
    patchUntil = 0;
    if (patchG) patchG.setAttribute('opacity', '0');
  }

  /* ---------- the line he says ---------- */
  function area(ax, ay, aw, ah, bx, by, bw2, bh2) {
    var w = Math.min(ax + aw, bx + bw2) - Math.max(ax, bx);
    var h = Math.min(ay + ah, by + bh2) - Math.max(ay, by);
    return (w > 0 && h > 0) ? w * h : 0;
  }

  var obstacles = [], topSafe = 62;
  function scanObstacles() {
    obstacles = [];
    var hs = document.querySelector('header,.hdr');
    topSafe = hs ? Math.max(62, Math.round(hs.getBoundingClientRect().bottom) + 8) : 62;
    var ns = document.querySelectorAll('button,a.btn,.btn,h1,h2,h3,h4,header a,[role=button],.chip,.vcard,.pcard,.shot');
    for (var i = 0; i < ns.length; i++) {
      var b = ns[i].getBoundingClientRect();
      if (b.width < 6 || b.height < 6 || b.bottom < 0 || b.top > window.innerHeight) continue;
      obstacles.push({ l: b.left, t: b.top, r: b.right, b: b.bottom });
    }
  }
  function obsArea(x, y, w, h) {
    var n = 0;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      var w2 = Math.min(x + w, o.r) - Math.max(x, o.l);
      var h2 = Math.min(y + h, o.b) - Math.max(y, o.t);
      if (w2 > 0 && h2 > 0) n += w2 * h2;
    }
    return n;
  }

  /* ---------- the phone pin ----------
     On a phone there is no legal perch: he stands at one spot at one size, and the
     body and the line both read their place from this one function. Nothing else
     may place him or his line there. */
  function onPhone() { return window.innerWidth <= 600; }
  function phonePin() {
    if (!onPhone()) return null;
    var vw = window.innerWidth, vh = window.innerHeight;
    /* clear of the mic and send row, which sit at the bottom right on a phone */
    return { x: Math.max(8, vw - W - 12), y: Math.max(TOPMIN, vh - 96 - H), w: W, h: H };
  }
  /* on a phone he has no ledge, so the portrait speaks for him: the bubble
     anchors to the portrait instead of floating with nobody under it */
  function phoneAnchor() {
    if (window.innerWidth >= 900) return null;
    var el = document.querySelector('#fposter') || document.querySelector('#heroPoster') || document.querySelector('.portrait');
    if (!el) return null;
    var b = el.getBoundingClientRect();
    if (b.width < 80 || b.height < 80) return null;
    if (b.bottom < 60 || b.top > window.innerHeight - 40) return null;
    return { x: b.left, y: b.top, w: b.width, h: b.height };
  }
  /* the portrait is the speaker on a phone: the bubble sits on the portrait, at
     its lower edge, and needs no clear strip of page to live in */
  function placeSayPhone(pa) {
    if (!say) return;
    var bw = say.offsetWidth || 170, bh = say.offsetHeight || 30;
    var vw = window.innerWidth, vh = window.innerHeight;
    var px = clamp(pa.x + pa.w / 2 - bw / 2, 8, vw - bw - 8);
    /* above his head, travelling with him, never on the portrait */
    var py = clamp(pa.y - bh - 8, topSafe, vh - bh - 10);
    say.style.left = Math.round(px) + 'px';
    say.style.top = Math.round(py) + 'px';
    sayPlaced = true;
  }
  function placeSay(X, Y) {
    if (!say) return;
    var bw = say.offsetWidth || 170, bh = say.offsetHeight || 30;
    var vh = window.innerHeight, vw = window.innerWidth, y = window.pageYOffset;
    var p = perches[actIdx];
    var card = p ? { l: p.left - window.pageXOffset, r: p.right - window.pageXOffset,
                     t: p.top - y, b: p.bottom - y } : null;
    var curB = poseBox(P[cur]);
    /* away from the strand first, then above him: the work must stay visible */
    var up = Y - bh - 14, dn = Y + curB[1] + 12;
    var mid = X + curB[0] / 2 - bw / 2;
    var cand = [
      [mid, up], [mid - bw * 0.6, up], [mid + bw * 0.6, up],
      [X - bw - 12, Y + 8], [X + curB[0] + 12, Y + 8],
      [mid, dn], [mid - bw * 0.5, dn], [mid + bw * 0.5, dn],
      [mid, topSafe], [8, topSafe], [vw - bw - 8, topSafe],
      [8, dn], [vw - bw - 8, dn], [8, vh - bh - 12], [vw - bw - 8, vh - bh - 12]
    ];
    /* the rail's counter and arrows are controls too, and the obstacle list is
       scanned once at load, when the work bar is off screen: read them live */
    var live = [];
    var bar = document.querySelector('#work .wk-bar');
    if (bar) {
      var bb = bar.getBoundingClientRect();
      if (bb.width > 4 && bb.bottom > 0 && bb.top < vh) live.push({ l: bb.left, t: bb.top, r: bb.right, b: bb.bottom });
    }
    /* the intro paragraph is scanned as plain text at load; at 390 the bubble
       was choosing it as the lesser evil and covering the first line */
    var introEl = document.querySelector('#work .wk-intro');
    if (introEl) {
      var ib = introEl.getBoundingClientRect();
      if (ib.width > 4 && ib.bottom > 0 && ib.top < vh) live.push({ l: ib.left, t: ib.top, r: ib.right, b: ib.bottom });
    }
    /* any paragraph on screen is a hard stop for the bubble: a bubble over copy
       is worse than no bubble, so it waits instead of covering the sentence */
    var pvAll = document.querySelectorAll('p');
    for (var pv = 0; pv < pvAll.length; pv++) {
      var pbr = pvAll[pv].getBoundingClientRect();
      if (pbr.width < 40 || pbr.height < 6 || pbr.bottom < 0 || pbr.top > vh) continue;
      live.push({ l: pbr.left, t: pbr.top, r: pbr.right, b: pbr.bottom });
    }
    var best = null, bestCost = 1e9, bestFree = null, bestFreeCost = 1e9;
    for (var i = 0; i < cand.length; i++) {
      var cx = clamp(cand[i][0], 8, vw - bw - 8);
      var cy = clamp(cand[i][1], topSafe, vh - bh - 10);
      var hardA = obsArea(cx, cy, bw, bh);            /* never over a control or a poster */
      var hardB = 0;
      var cost = hardA * 900;
      for (var li = 0; li < live.length; li++) {
        hardB += area(cx, cy, bw, bh, live[li].l, live[li].t, live[li].r - live[li].l, live[li].b - live[li].t);
      }
      cost += hardB * 900;
      cost += textOverlap(cx, cy, bw, bh, y) * 30;
      if (strandBox) cost += area(cx, cy, bw, bh, strandBox.l, strandBox.t,
                                  strandBox.r - strandBox.l, strandBox.b - strandBox.t) * 2;
      if (card) cost += area(cx, cy, bw, bh, card.l, card.t, card.r - card.l, card.b - card.t);
      /* a bubble far from his head reads as a bug: keep it near the speaker */
      var dy = Math.abs((cy + bh) - Y);
      /* a far spot that covers nothing still beats a near one that covers the copy:
         distance costs, but it no longer disqualifies a clear place to stand */
      var freeCost = cost + Math.max(0, dy - 90) * 60;
      cost += (dy > 140 ? 1e9 : 0) + Math.max(0, dy - 90) * 60;
      if (cost < bestCost) { bestCost = cost; best = [cx, cy]; }
      /* a spot that touches nothing beats a nearer one that covers the counter */
      if (hardA === 0 && hardB === 0 && freeCost < bestFreeCost) { bestFreeCost = freeCost; bestFree = [cx, cy]; }
    }
    if (bestFree) best = bestFree;
    /* no spot clear of the copy on screen: the bubble waits, the sentence stays readable */
    if (!bestFree) { sayPlaced = false; window.__sayNoSpot = (window.__sayNoSpot || 0) + 1; sayHide(); return; }
    say.style.left = Math.round(best[0]) + 'px';
    say.style.top = Math.round(best[1]) + 'px';
    /* clamp on every side, twice, re-reading between passes: one pass with a
       stale rect leaves the bubble flush to the edge and clipping */
    for (var pass = 0; pass < 2; pass++) {
      var rr = say.getBoundingClientRect();
      var dx = 0, dy2 = 0;
      if (rr.right > vw - 12) dx = vw - 12 - rr.right;
      if (rr.left + dx < 12) dx = 12 - rr.left;
      if (rr.top < topSafe) dy2 = topSafe - rr.top;
      if (rr.bottom + dy2 > vh - 12) dy2 = vh - 12 - rr.bottom;
      if (!dx && !dy2) break;
      say.style.left = Math.round(best[0] + dx) + 'px';
      say.style.top = Math.round(best[1] + dy2) + 'px';
      best[0] += dx; best[1] += dy2;
    }
    /* the headline is the loudest thing on the page, so the bubble keeps a real
       gap above it. Measured at 390 it landed flush: bubble bottom 158, h1 top
       158, zero gap, and the first line read as pinched under it. */
    /* the client-name band is content, not background: his words stay off it
       the same way they stay off the headline */
    var bandEl = document.querySelector('.marq');
    if (bandEl) {
      var bb = say.getBoundingClientRect(), mb = bandEl.getBoundingClientRect();
      var bOver = Math.min(bb.right, mb.right) - Math.max(bb.left, mb.left);
      if (bOver > 0 && bb.bottom > mb.top - 10 && bb.top - (bb.bottom - (mb.top - 10)) >= topSafe) {
        var bUp = bb.bottom - (mb.top - 10);
        best[1] -= bUp;
        say.style.top = Math.round(best[1]) + 'px';
      }
    }
    var h1El = document.querySelector('.hero h1');
    if (h1El) {
      var sb = say.getBoundingClientRect(), hb = h1El.getBoundingClientRect();
      var hOver = Math.min(sb.right, hb.right) - Math.max(sb.left, hb.left);
      if (hOver > 0 && hb.top - sb.bottom < 16 && sb.top - (16 - (hb.top - sb.bottom)) >= topSafe) {
        var up = 16 - (hb.top - sb.bottom);
        best[1] -= up;
        say.style.top = Math.round(best[1]) + 'px';
      }
    }
    sayPlaced = true;
  }

  function sayHide() {
    window.__sayHideN = (window.__sayHideN || 0) + 1;
    sayShown = false;
    webClear();
    clearTimeout(sayTimer);
    if (say) { say.style.opacity = '0'; say.style.visibility = 'hidden'; }
  }

  function pose(name) {
    if (!P[name] || name === cur) return;
    cur = name; idx = 0;
    cl.src = cache[name][0].src;
  }

  function playOnce(name, ms, after) {
    pose(name);
    oncePose = after || null;
    onceUntil = nowMs() + ms;
  }

  /* the line has to match the section the visitor is looking at: at the hero the
     works line was firing before anyone had reached the works. A section with no
     line of its own gets the neutral stop line, never another section's line. */
  function lineForSection() {
    var els = document.elementsFromPoint ? document.elementsFromPoint(window.innerWidth / 2, window.innerHeight * 0.5) : [];
    for (var i = 0; i < els.length; i++) {
      var sec = els[i].closest ? els[i].closest('section') : null;
      if (!sec) continue;
      var id = sec.id || '';
      if (id === 'top' || id === 'serv') return L.stop || null;
      return null;   /* a section with its own line keeps the pool it has now */
    }
    return null;
  }
  function settle() {
    var p = perches[actIdx];
    if (!p) return;
    lastSaid = actIdx;
    var kind = kindOf(p), pool = POOL[kind] || POOL.work, n = said[kind]++;
    pose('explain');
    explain(nowMs());
    var forced = lineForSection();
    if (forced) { showLine(forced, 'explain'); return; }
    var pick = pool[n % pool.length];
    showLine(L[LINEKEY[pick]] || LINES[pick], 'explain');
  }

  /* ---------- he reacts to the visitor: one line per state, once per visit ---------- */
  var L = {}, fired = {}, pendingKey = null, engaged = false, sayPose = null, wasAsleep = false;
  var LINEKEY = ['work', 'video', 'person'];
  var REST6 = 6000, REST10 = 10000, BLANKET_AT = 10000, SLEEP_AT = 11200;
  var restTimer = 0, r6Timer = 0, r10Timer = 0;

  try {
    fetch('/engosama-site/img/climber-lines.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { if (m) L = m; }).catch(function () {});
  } catch (e) {}

  function chatOpen() {
    var a = document.getElementById('asst');
    if (!a) return false;
    var cs = a.className || '';
    return /(^|\s)(on|open|show|is-open)(\s|$)/.test(cs) || a.getAttribute('aria-hidden') === 'false';
  }

  function react(key) {
    if (!engaged || fired[key] || !L[key]) return;
    fired[key] = 1;
    pendingKey = key;
    pump();
  }

  /* one at a time, never over a swing, never into an open chat */
  function pump() {
    if (!pendingKey || travel || sayShown || !say || !L[pendingKey]) return;
    if (chatOpen()) { pendingKey = null; return; }
    var k = pendingKey;
    pendingKey = null;
    if (k === 'card' && actIdx >= 0) explain(nowMs());
    sayPose = (k === 'card') ? null : null;
    showLine(L[k], null);
  }

  function showLine(text, poseName) {
    if (!say || !text) return;
    /* the bubble needs a speaker: him, or the portrait on a phone */
    if (!stageOn && !phoneAnchor() && !onPhone()) return;
    scanObstacles();
    sayPose = poseName || null;
    say.textContent = text;
    say.style.visibility = 'hidden';
    say.style.opacity = '0';
    var paS = stageOn ? null : phoneAnchor();
    var pinS = phonePin();
    if (pinS) placeSayPhone(pinS);
    else if (paS) placeSayPhone(paS); else placeSay(posX, posY);
    /* if no spot cleared the copy, the bubble stays hidden: showing it at the old
       position would put it straight back over the sentence */
    if (!sayPlaced) { return; }
    say.style.visibility = 'visible';
    say.style.opacity = '1';
    sayShown = true;
    window.__sayShowN = (window.__sayShowN || 0) + 1;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { sayHide(); pump(); }, 5200);
  }

  function frame(t) {
    if (document.hidden) { raf = requestAnimationFrame(frame); return; }
    var now = nowMs();
    /* a throw inside paint must not kill the loop and leave him frozen mid-page */
    try { paint(); } catch (eP) {}
    if (!onPhone() && !travel && wantAtt && wantIdx >= 0 && wantIdx !== lastAtt && lastAtt !== -2) {
      startTravel(wantIdx);
    }
    if (travel) {
      stepTravel(now);
      hit.style.transform = 'translate3d(' + posX + 'px,' + posY + 'px,0)';
    }
    fadeWeb(now);
    if (oncePose && now >= onceUntil) { pose(oncePose); oncePose = null; }

    /* the pin is his arrival: he has nowhere to travel from, so every frame is a
       frame he is standing where he belongs */
    if (onPhone() && !travel) arrivedAt = actIdx;
    var moving = (now - lastScrollAt) < MOVING_AFTER;
    var idleFor = now - lastScrollAt;
    if (travel) { st = 'travel'; }
    else if (!onPhone() && now - fastAt < 260 && vel > FLY_OFF) {
      /* too fast to land: he lets go of the perch and rides the page */
      pose('descend');
      clRot = -LEAN.descend;
      var gf = handPt();
      if (gf) { strandPath(strands[0], gf[0], gf[1], gf[0] + 12, 0, 0.02); showStrand(strands[0], true); }
      else showStrand(strands[0], false);
      overhead = true;
      st = 'fly';
    }
    else if (attached) {
      if (overhead) { webClear(); overhead = false; }
      if (oncePose) { /* a one-shot owns the pose */ }
      /* the lying frame is wide and flat: at narrow widths there is no ledge
         under it and a figure in mid-air reads as a bug in a still */
      /* the lying frame is wide and flat. On a card it lands across the poster
         faces next to him, so on a card he sits; on a section rule or the rail
         it has a real surface under it and he sleeps. */
      /* a lying frame needs a surface under it. At narrow widths he lies on a
         section rule; on the rail or in the margin there is nothing under him, and
         a figure lying in mid-air reads as a broken still. Sleep is never removed:
         where there is no surface he sleeps sitting, and the rest of the ladder
         (rest, sit-relax, blanket) keeps its own timings either way. */
      else if (idleFor > SLEEP_AT) { pose((lieOK() && !railPerch()) ? 'sleep' : 'sit'); wasAsleep = true; }
      else if (idleFor > BLANKET_AT) { pose((lieOK() && !railPerch()) ? 'blanket' : 'sitR'); }
      else if (idleFor > REST6) { pose(window.innerWidth >= 900 ? 'sitR' : 'sit'); }
      else if (sayShown) { if (sayPose) pose(sayPose); }
      else if (moving) { pose('land'); clRot = 0; }
      else if (arrivedAt !== actIdx) { arrivedAt = actIdx; playOnce('land', 150, 'sit'); }
      else { pose('sit'); clRot = 0; }
      if (!sayShown && lastSaid !== actIdx && idleFor > SETTLE_AFTER && arrivedAt === actIdx && !oncePose) settle();
      /* the web exists only while he is shooting it or riding it - never a leftover */
      if (sayShown && sayPose === 'explain') explain(now);
      else if (!travel && !overhead && strands[0].on) webClear();
      if (sayShown) {
        var pin2 = phonePin();
        var pa2 = stageOn ? null : phoneAnchor();
        if (pin2) placeSayPhone(pin2);
        else if (pa2) placeSayPhone(pa2); else placeSay(posX, posY);
      }
      st = travel ? 'travel' : (sayShown ? 'talk' : (moving ? 'land' : (idleFor > SLEEP_AT ? 'sleep' : (idleFor > BLANKET_AT ? 'blanket' : (idleFor > REST6 ? 'rest' : 'sit')))));
    } else {
      if (lastSaid !== -1 || sayShown) { lastSaid = -1; webClear(); if (!onPhone() && !phoneAnchor()) sayHide(); }
      if (onPhone()) {
        /* pinned: the page moving past him does not move him or drop his line */
        pose(idleFor > REST6 ? 'sitR' : 'sit');
        clRot = 0;
        if (!sayShown && lastSaid !== actIdx && idleFor > SETTLE_AFTER && !oncePose) settle();
        if (sayShown) placeSayPhone(phonePin());
      } else if (!oncePose) {
        if (moving) {
          /* off the cards he travels on his own line, hanging from above the viewport */
          pose('descend');
          clRot = -LEAN.descend;
          var g2 = handPt();
          if (g2) { strandPath(strands[0], g2[0], g2[1], g2[0] + 16, -30, 0.02); showStrand(strands[0], true); }
          else showStrand(strands[0], false);
          overhead = true;
        } else {
          if (overhead) { webClear(); overhead = false; }
          /* the page margin is not a surface: with no edge under him he sits,
             and the lying frame only plays where a real ledge is beneath it */
          pose(idleFor > REST6 ? 'sitR' : 'sit');
          clRot = 0;
        }
      }
      arrivedAt = -1;
      st = travel ? 'travel' : (moving ? 'travel' : 'sit');
    }
    if (!travel) pump();
    if (cl.classList) {
      if (attached && now - lastScrollAt > SIT_AFTER) cl.classList.add('idle');
      else cl.classList.remove('idle');
    }
    var step = 1000 / P[cur].fps;
    if (!reduce.matches && t - lastFrameAt > step && P[cur].n > 1) {
      lastFrameAt = t;
      idx = (idx + 1) % P[cur].n;
      cl.src = cache[cur][idx].src;
    }
    raf = requestAnimationFrame(frame);
  }

  var revs = [], lastDir = 0, vel = 0, fastSince = 0, lastObsAt = 0;
  function arm() {
    clearTimeout(restTimer); clearTimeout(r6Timer); clearTimeout(r10Timer);
    restTimer = setTimeout(function () { react('stop'); }, 500);
    r6Timer = setTimeout(function () { react('rest6'); }, REST6);
    r10Timer = setTimeout(function () { react('sleep10'); }, REST10);
  }
  window.addEventListener('scroll', function () {
    var y = window.pageYOffset, d = y - lastY, t = nowMs();
    var dt = Math.max(8, t - lastScrollAt);
    lastY = y; lastScrollAt = t; idleHome = -1;
    if (Math.abs(d) > 0.5) window.__climberDir = d > 0 ? 'down' : 'up';
    engaged = true;
    if (wasAsleep) { wasAsleep = false; react('woke'); }
    vel = vel * 0.6 + (Math.abs(d) / dt) * 0.4;
    if (vel > FLY_ON) {
      fastAt = t;
      if (travel) { travel = null; showStrand(strands[0], false); clRot = 0; }
      if (!fastSince) fastSince = t; else if (t - fastSince > 320) react('fast');
    }
    else fastSince = 0;
    if (d > 2 && lastDir === -1) revs.push(t);
    if (d < -2 && lastDir === 1) revs.push(t);
    if (Math.abs(d) > 2) lastDir = d > 0 ? 1 : -1;
    while (revs.length && t - revs[0] > 2000) revs.shift();
    if (revs.length >= 4) react('shake');
    if (y + window.innerHeight >= document.documentElement.scrollHeight - 6) react('bottom');
    /* the browser already delivers about one scroll event per frame, so a rAF
       gate changed nothing (measured: 2049 rect reads with it, 2070 without).
       The cost is ~90 rect reads per frame while scrolling, so the scan is
       rate-limited in time instead; placeSay reads its own live rects. */
    var obsNow = Date.now();
    if (obsNow - lastObsAt > 120) { lastObsAt = obsNow; scanObstacles(); arm(); }
  }, { passive: true });

  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget && !e.toElement) react('away');
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) react('away'); });
  document.addEventListener('pointerdown', function () { engaged = true; }, { passive: true });
  document.addEventListener('click', function (e) {
    engaged = true;
    var c = e.target && e.target.closest ? e.target.closest('.vcard,.pcard,.shot,.frame') : null;
    if (c) react('card');
  }, true);

  window.addEventListener('resize', function () { sizeUp(); collect(); collectText(); collectFaces(); scanObstacles(); webClear(); });
  window.addEventListener('load', function () { collect(); collectText(); collectFaces(); });

  hit.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (window.__openAsst) window.__openAsst();
    else if (window.__openAsstWith) window.__openAsstWith('');
  });

  function registerFrames(name, spec) {
    if (!spec || !spec.n) return;
    P[name] = { dir: spec.dir || name, n: spec.n, fps: spec.fps || 6,
                c: (spec.c == null ? 1000 : spec.c), files: spec.files, ref: spec.ref };
    cache[name] = [];
    for (var i = 0; i < P[name].n; i++) { var im2 = new Image(); im2.src = srcOf(name, i); cache[name].push(im2); }
  }
  /* sit, blanket and sleep arrive as frame sets: drop the folder + a manifest.json
     ({n, fps, c, files}) into img/climber-frames/<name>/ and it takes over */
  ['sleep', 'sit'].forEach(function (nm) {
    try {
      fetch('/engosama-site/img/climber-frames/' + nm + '/manifest.json').then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (m) { if (m) registerFrames(nm, m); }).catch(function () {});
    } catch (e) {}
  });

  sizeUp();
  collect(); collectText(); collectFaces();
  cl.src = cache.sit[0].src;
  paint();
  lastScrollAt = nowMs() - 900;
  raf = requestAnimationFrame(frame);

  window.__climber = {
    get perches() { return perches.length; },
    get perchList() { return perches.map(function (p) { return Math.round(p.top); }); },
    get index() { return actIdx; },
    get attached() { return attached; },
    get x() { return posX; }, get y() { return posY; },
    get pose() { return cur; }, get frameIdx() { return idx; }, get facing() { return facing; },
    get size() { var r = hit.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; },
    get web() { return strands[0].on ? strands[0].core.getAttribute('d') : null; },
    get strands() { return strands.filter(function (x) { return x.on; }).length; },
    get travelling() { return !!travel; },
    get state() { return st; }, get rot() { return clRot; },
    get said() { return Object.keys(fired); }, get pending() { return pendingKey; },
    get sayText() { return sayShown ? say.textContent : null; },
    get sleeping() { return cur === 'sleep'; },
    setFrames: registerFrames,
    get line() { return sayShown ? say.textContent : null; }
  };
  /* measurement only: put him in the state where the strand fires, so a probe can
     count how often it draws and where it lands */
  window.__previewExplain = function () { try { settle(); } catch (e) {} };
})();
