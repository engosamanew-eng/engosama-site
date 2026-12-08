/* The bridge: the engine moves him, his own drawn frames are what you see.
   Step one of the swap, on the preview only: CLIMB, SIT and SLEEP, with the gaze
   spring, one size per viewport, and the phone pin we already agreed.
   The guard's own character is hidden while this runs (html.phys-on), so there is
   never a second figure on the page. Nothing else of the guard is touched. */
(function (global) {
  'use strict';
  var BASE = global.SITE_ASSET_BASE || '/engosama-site/';
  var F = BASE + 'img/climber-frames/';
  function seq(dir, names) {
    return names.map(function (n) { return F + dir + '/' + n + '.webp'; });
  }

  /* his artwork, mapped onto the engine's states */
  var SPRITES = {
    CLIMB: seq('traverse', ['f01', 'f02', 'f03', 'f04', 'f05', 'f06']),
    SIT: seq('sit', ['f01', 'f02', 'f03']),
    /* the blanket frame is the narrow one: 236x441 fills the 92x172 pin and the
       118x220 card box exactly, where the wide 300x133 lying frame letterboxed
       into both and left no room for it on most cards */
    SLEEP: seq('rest', ['blanket']),
    LOOK: seq('sit', ['f01', 'f02', 'f03']),
    HANG: seq('webshoot', ['l1', 'l2', 'l3']),
    FLIP: seq('up', ['f01', 'f02', 'f03', 'f04']),
    SLIP: seq('down', ['f01', 'f02', 'f03', 'f04']),
    REGRAB: seq('webshoot', ['r1', 'r2', 'r3'])
  };

  var CANVAS_W = 580, CANVAS_H = 1083;
  function sizeFor(vw) { var w = vw >= 900 ? 118 : 92; return { w: w, h: Math.round(w * CANVAS_H / CANVAS_W) }; }
  function onPhone() { return global.innerWidth <= 600; }
  /* the pin we already agreed: one spot, one size, clear of the mic and send row */
  function pinFor(sz) {
    return { x: Math.max(8, global.innerWidth - sz.w - 12), y: Math.max(72, global.innerHeight - 96 - sz.h) };
  }

  /* ---------- perches: a real edge that is drawn where his feet are ----------
     A container's box is not an edge: the works rail's box runs on past its last
     card, and standing on that stretch is standing on air. So a container edge is
     clipped to the painted extent of its children, and if nothing of it is drawn
     where he is, it is not a perch at all. */
  var CARD_SEL = '.vcard, .pcard, .frame, .shot, .wcard, .wcard-frame, #heroPoster, .portrait';

  function paintedSpan(el) {
    var kids = el.children, minL = 1e9, maxR = -1e9, any = false;
    for (var i = 0; i < kids.length; i++) {
      var kb = kids[i].getBoundingClientRect();
      if (kb.width < 40 || kb.height < 40) continue;
      if (kb.bottom < 0 || kb.top > global.innerHeight) continue;
      minL = Math.min(minL, kb.left); maxR = Math.max(maxR, kb.right); any = true;
    }
    return any ? { l: minL, r: maxR } : null;
  }

  function perches(sz) {
    var out = [], vh = global.innerHeight, vw = global.innerWidth;
    var need = (sz ? sz.w : 118) + 8;
    var els = document.querySelectorAll(CARD_SEL);
    for (var i = 0; i < els.length; i++) {
      var b = els[i].getBoundingClientRect();
      if (b.width < 60 || b.height < 40) continue;
      if (b.top < 4 || b.top > vh - 8) continue;
      /* only the part of the edge that is actually on screen is an edge: a card
         half scrolled off the left side used to park him at x=-202 */
      var x0 = Math.max(b.left, 0), x1 = Math.min(b.right, vw);
      if (x1 - x0 < need) continue;
      out.push({ y: b.top, x0: x0, x1: x1, kind: 'card' });
    }
    /* the rail is a container, not a drawn thing: its box runs past its last card
       and its top is 26px above the cards themselves, so it is not a perch. Only
       the cards are, and their own edges are what a visitor sees under his feet. */
    return out;
  }

  /* the edge he stands on: the nearest one to the middle of the screen that is
     drawn under him, otherwise the bottom of the viewport */
  function perchFor(sz) {
    var list = perches(sz), vh = global.innerHeight, mid = vh * 0.55, best = null, bestD = 1e9;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.x1 - p.x0 < sz.w + 8) continue;          /* too short to hold him */
      var d = Math.abs(p.y - mid);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }


  /* ---------- what his frames actually paint ----------
     A sprite box is not his body. sit/f01 paints nothing below 80% of its height,
     so a box whose bottom sits on the card top leaves his boots 44px in the air:
     that is the gap. And rest/sleep is a 300x133 image, which object-fit:contain
     letterboxes into a tall box. So each frame is measured once, as fractions of
     its own image, and turned into box pixels for the size in use. */
  var METRICS = {};
  /* the engine reports an image's resolved src, while the sprite list holds the
     path we wrote, so every lookup goes through one key or none of them match */
  function key(src) { try { return new URL(src, global.location.href).href; } catch (e) { return String(src); } }
  function containFit(sz, iw, ih) {
    var s = Math.min(sz.w / iw, sz.h / ih);
    return { s: s, ox: (sz.w - iw * s) / 2, oy: (sz.h - ih * s) / 2, w: iw * s, h: ih * s };
  }
  function measure(src) {
    src = key(src);
    if (src in METRICS) return;
    METRICS[src] = null;
    var im = new Image();
    im.onload = function () {
      var iw = im.naturalWidth, ih = im.naturalHeight;
      if (!iw || !ih) return;
      var sw = Math.min(iw, 180), sh = Math.max(1, Math.round(ih * sw / iw));
      var c = document.createElement('canvas');
      c.width = sw; c.height = sh;
      var g = c.getContext('2d');
      g.drawImage(im, 0, 0, sw, sh);
      var d;
      try { d = g.getImageData(0, 0, sw, sh).data; } catch (e) { return; }
      var minX = sw, maxX = -1, minY = sh, maxY = -1;
      for (var y = 0; y < sh; y++) {
        for (var x = 0; x < sw; x++) {
          if (d[(y * sw + x) * 4 + 3] > 16) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return;
      METRICS[src] = { fl: minX / sw, fr: (maxX + 1) / sw, ft: minY / sh, fb: (maxY + 1) / sh, iw: iw, ih: ih };
    };
    im.src = src;
  }
  /* his painted rectangle, in box pixels, for a box whose bottom-left corner is (x, y+sz.h) */
  function paintedRect(src, x, y, sz, face) {
    var m = METRICS[key(src)];
    if (!m) return { l: x, r: x + sz.w, t: y, b: y + sz.h };
    var cf = containFit(sz, m.iw, m.ih);
    var l = x + cf.ox + m.fl * cf.w, r = x + cf.ox + m.fr * cf.w;
    /* he is drawn mirrored when he faces left, so the painted pixels are the
       mirrored ones: measuring the unflipped frame would be 7px out on sit */
    if (face < 0) { var nl = 2 * x + sz.w - r; r = 2 * x + sz.w - l; l = nl; }
    return { l: l, r: r, t: y + cf.oy + m.ft * cf.h, b: y + cf.oy + m.fb * cf.h };
  }

  /* ---------- copy: his painted body never lands on words ---------- */
  var COPY_SEL = 'a,button,h1,h2,h3,h4,h5,h6,p,li,label,input,textarea,figcaption,blockquote,td,th,' +
    '[role=button],.chip,.tag,.kicker,.meta,.num,.eyebrow,.title,.sub,.txt,.lead,.cap,.desc';
  var copyCache = { key: '', at: 0, rects: [] };
  function copyRects() {
    var key = Math.round(global.scrollY) + 'x' + global.innerWidth + 'x' + global.innerHeight;
    var now = Date.now();
    if (copyCache.key === key && now - copyCache.at < 400) return copyCache.rects.concat(uiRects());
    var out = [], vh = global.innerHeight, vw = global.innerWidth;
    var els = document.querySelectorAll(COPY_SEL + ',div,span');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.id === 'physWrap') continue;
      if (el.closest && el.closest('#physWrap,#climberHit,#climber')) continue;
      var tag = el.tagName;
      if (tag === 'IMG' || tag === 'VIDEO' || tag === 'CANVAS' || tag === 'svg') continue;
      var b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) continue;
      if (b.bottom < -30 || b.top > vh + 30 || b.right < 0 || b.left > vw) continue;
      var txt = '';
      for (var n = 0; n < el.childNodes.length; n++) {
        var k = el.childNodes[n];
        if (k.nodeType === 3) txt += k.nodeValue;
      }
      if (!/[^\s\u200b\u00a0]/.test(txt)) continue;
      out.push({ l: b.left, t: b.top, r: b.right, b: b.bottom });
    }
    copyCache = { key: key, at: now, rects: out };
    return out.concat(uiRects());
  }
  /* fixed UI is not page copy and it does not scroll with the page: the sound
     control sat still at the right edge while the card under him moved, so a
     check made at placement time passed and the control arrived afterwards. It
     gets its own no-go rect, read fresh every placement, with a 12px margin. */
  var UI_SEL = 'button,a,[role=button],input,textarea,.snd,.asst';
  function uiRects() {
    var out = [], vh = global.innerHeight;
    var els = document.querySelectorAll(UI_SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest('#physWrap,#climberHit,#climber')) continue;
      /* a control inside a fixed panel is still fixed: the talk button is a
         static button inside the assistant panel, so the climb decides it */
      var fixed = false, n = el;
      for (var up = 0; up < 6 && n && n !== document.body; up++) {
        var cs = global.getComputedStyle(n);
        if (cs.position === 'fixed' || cs.position === 'sticky') { fixed = true; break; }
        n = n.parentElement;
      }
      if (!fixed) continue;
      var cs = global.getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      var b = el.getBoundingClientRect();
      if (b.width < 8 || b.height < 8) continue;
      if (b.bottom < -20 || b.top > vh + 20) continue;
      out.push({ l: b.left - 12, t: b.top - 12, r: b.right + 12, b: b.bottom + 12, ui: true });
    }
    return out;
  }
  function hitsCopy(rect, copy) {
    for (var i = 0; i < copy.length; i++) {
      var c = copy[i];
      var ox = Math.min(rect.r, c.r) - Math.max(rect.l, c.l);
      var oy = Math.min(rect.b, c.b) - Math.max(rect.t, c.t);
      /* a 4px clearance, not a zero-touch test: a sliver of overlap still reads
         as a body on a word */
      if (ox > -4 && oy > -4) return c;
    }
    return null;
  }
  /* the closest x on this edge where his painted body clears every word */
  function clearSpot(pp, sz, src, wantX, copy, face) {
    var lo = Math.max(pp.x0 + 4, 0), hi = Math.min(pp.x1 - sz.w - 4, global.innerWidth - sz.w);
    if (hi < lo) return null;
    var w0 = Math.max(lo, Math.min(hi, wantX));
    var y = pp.y - paintedRect(src, 0, 0, sz).b;
    /* the whole edge, both ways out from where he wants to be: a 260px reach only
       ever found the middle of the page, never the empty gutters at the sides */
    var span = Math.max(w0 - lo, hi - w0);
    for (var d = 0; d <= span; d += 10) {
      for (var k = 0; k < (d ? 2 : 1); k++) {
        var x = Math.max(lo, Math.min(hi, k ? w0 - d : w0 + d));
        if (!hitsCopy(paintedRect(src, x, y, sz, face), copy)) return { x: x, y: y };
      }
    }
    return null;
  }
  /* the page content is centred and leaves real empty space at both sides. Those
     strips are as much a place to stand as the bottom edge is on the phone, so
     they are perches of their own, and they are read from the copy itself: the
     gutter ends where the widest thing in the row begins. */
  function gutterPerches(sz, copy) {
    var vw = global.innerWidth, vh = global.innerHeight, out = [];
    var minL = vw, maxR = 0;
    for (var i = 0; i < copy.length; i++) {
      if (copy[i].ui) continue;
      if (copy[i].b < 0 || copy[i].t > vh) continue;
      if (copy[i].l < minL) minL = copy[i].l;
      if (copy[i].r > maxR) maxR = copy[i].r;
    }
    if (minL > sz.w + 8) out.push({ y: vh, x0: 0, x1: Math.min(minL, vw), kind: 'gutter' });
    if (vw - maxR > sz.w + 8) out.push({ y: vh, x0: Math.max(maxR, 0), x1: vw, kind: 'gutter' });
    return out;
  }
  function safeSpot(sz, src, wantX, wantY, copy, face) {
    var list = perches(sz), vh = global.innerHeight, mid = vh * 0.55;
    list.sort(function (a, b) {
      var da = Math.abs(a.y - wantY) + Math.abs(a.y - mid) * 0.25;
      var db = Math.abs(b.y - wantY) + Math.abs(b.y - mid) * 0.25;
      return da - db;
    });
    for (var i = 0; i < list.length; i++) {
      if (list[i].x1 - list[i].x0 < sz.w + 8) continue;
      var s = clearSpot(list[i], sz, src, wantX, copy, face);
      if (s) return s;
    }
    var gut = gutterPerches(sz, copy);
    for (var j = 0; j < gut.length; j++) {
      var g = clearSpot(gut[j], sz, src, wantX, copy, face);
      if (g) return g;
    }
    return null;
  }

  function start() {
    if (!global.CharacterEngine) return;
    for (var st in SPRITES) {
      if (!SPRITES.hasOwnProperty(st)) continue;
      for (var fi = 0; fi < SPRITES[st].length; fi++) measure(SPRITES[st][fi]);
    }
    var sz = sizeFor(global.innerWidth);
    var wrap = document.createElement('div');
    wrap.id = 'physWrap';
    wrap.style.cssText = 'position:fixed;left:0;top:0;width:' + sz.w + 'px;height:' + sz.h + 'px;' +
      'pointer-events:none;z-index:95;will-change:transform;';
    var a = document.createElement('img');   /* the state he came from */
    var b = document.createElement('img');   /* the state he is in */
    [a, b].forEach(function (im) {
      im.alt = ''; im.draggable = false;
      im.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;' +
        'opacity:0;transition:none;';
      wrap.appendChild(im);
    });
    document.body.appendChild(wrap);
    /* the guard's figure is hidden only once the engine has actually drawn a frame:
       if the engine never starts, the guard's character stays on the stage */
    var started = false;

    var last = { src: null, prevSrc: null };
    var lastGood = null, blocked = null;
    var engine = new global.CharacterEngine({
      width: sz.w, height: sz.h,
      sprites: SPRITES,
      surface: function () {
        if (onPhone()) return { y: pinFor(sz).y + sz.h };
        var p = perchFor(sz);
        return p ? { y: p.y } : { y: global.innerHeight };
      },
      onFrame: function (f) {
        var x = f.x, y = f.y, src = f.src;
        if (onPhone()) {
          var p = pinFor(sz);
          /* the pin holds his painted feet on the pin's own bottom line, not the
             empty 20% of the frame, and that line is raised above the site's own
             controls: a pinned companion may pass over page copy, never over the
             buttons a visitor has to press */
          var pb = p.y + sz.h, ui = uiRects();
          for (var q = 0; q < ui.length; q++) {
            var u = ui[q];
            if (u.r < p.x - 8 || u.l > p.x + sz.w + 8) continue;
            if (u.b < 240) continue;
            if (u.t < pb) pb = Math.min(pb, u.t - 4);
          }
          x = p.x;
          y = pb - paintedRect(src, 0, 0, sz).b;
        }
        else {
          /* his painted feet are what meet the edge, and his painted body is what
             stays off the words: a box that touches is not the same as boots that
             touch, and a lying pose that covers a heading is the defect we removed */
          var pp = perchFor(sz);
          /* no card under him means he stands on the bottom edge of the screen,
             and that edge runs straight through the sound control: it is a place
             to stand, so it gets the same clear-spot search as a card */
          if (!pp) pp = { y: global.innerHeight, x0: 0, x1: global.innerWidth, kind: 'floor' };
          if (pp && (!perchFor(sz) || Math.abs(f.y + sz.h - pp.y) < 3)) {
            var copy = copyRects();
            var spot = null;
            if (METRICS[key(src)]) spot = safeSpot(sz, src, x, pp.y, copy, f.face);
            if (!spot) {
              /* the wide pose has nowhere clear to land: draw the sitting frame
                 instead of a body on top of words */
              var alt = SPRITES.SIT[0];
              if (METRICS[key(alt)] && !hitsCopy(paintedRect(alt, x, pp.y - paintedRect(alt, 0, 0, sz).b, sz, f.face), copy)) {
                spot = { x: Math.max(pp.x0 + 4, Math.min(pp.x1 - sz.w - 4, x)), y: pp.y - paintedRect(alt, 0, 0, sz).b };
                src = alt;
              } else if (METRICS[key(alt)]) {
                spot = safeSpot(sz, alt, x, pp.y, copy, f.face);
                if (spot) src = alt;
              }
            }
            if (spot) {
              x = spot.x; y = spot.y;
              lastGood = { x: x, y: y, src: src };
              blocked = null;
            } else {
              /* nothing clear anywhere: do not draw that pose, and do not leave
                 him parked where the page has since scrolled copy under him */
              blocked = f.state;
              var floorAnchor = { y: global.innerHeight, x0: 0, x1: global.innerWidth, kind: 'floor' };
              /* he keeps breathing while he waits: the three sitting frames have
                 the same painted extent within 2px, so cycling them cannot move
                 him onto anything the clear-spot test approved */
              var still = SPRITES.SIT[Math.floor(Date.now() / 450) % SPRITES.SIT.length];
              var fb = clearSpot(floorAnchor, sz, still, lastGood ? lastGood.x : x, copy, f.face);
              if (fb) { x = fb.x; y = fb.y; src = still; }
              else if (lastGood) { x = lastGood.x; y = lastGood.y; src = lastGood.src; }
              else { x = Math.max(0, Math.min(global.innerWidth - sz.w, Math.max(pp.x0 + 4, Math.min(pp.x1 - sz.w - 4, x)))); y = pp.y - sz.h; }
            }
          }
        }
        wrap.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
        /* the crossfade: the state he came from fades out while the new one fades in */
        if (src && src !== last.src) {
          a.src = b.src || src;
          b.src = src;
          last.src = src;
        }
        if (!b.src && src) b.src = src;
        var k = f.blend;
        b.style.opacity = String(k);
        a.style.opacity = String(Math.max(0, 1 - k));
        /* his frames have no look variants, so the gaze shows as him turning to the
           cursor: the same artwork mirrored, driven by the engine's face value */
        var flip = f.face < 0 ? 'scaleX(-1)' : 'none';
        b.style.transform = flip;
        a.style.transform = flip;
        if (!started) { started = true; document.documentElement.classList.add('phys-on'); }
        global.__phys = {
          state: f.state, prevState: f.prevState, blend: Math.round(f.blend * 100) / 100,
          pos: [x, y], size: [sz.w, sz.h], face: f.face, gaze: f.gaze, rot: f.rot,
          src: f.src, drawn: src, blocked: blocked, pin: onPhone(),
          dbg: {
            pp: pp ? [Math.round(pp.x0), Math.round(pp.y), Math.round(pp.x1)] : null,
            mSrc: !!(METRICS[key(f.src)]), mAlt: !!(METRICS[key(SPRITES.SIT[0])]),
            keys: Object.keys(METRICS).length,
            pbAlt: METRICS[key(SPRITES.SIT[0])] ? Math.round(paintedRect(SPRITES.SIT[0], 0, 0, sz).b) : -1,
            hit: !!(pp && METRICS[key(src)] && hitsCopy(paintedRect(src, x, y, sz, f.face), copyRects()))
          }
        };
      }
    });
    try { engine.mount(); } catch (e) {
      document.documentElement.classList.remove('phys-on');
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      return;
    }
    global.__physEngine = engine;
    global.__copyDbg = { rects: copyRects, painted: paintedRect, metrics: METRICS };
    global.addEventListener('resize', function () {
      var s2 = sizeFor(global.innerWidth);
      sz = s2;
      wrap.style.width = s2.w + 'px'; wrap.style.height = s2.h + 'px';
      engine.cfg.width = s2.w; engine.cfg.height = s2.h;
    });
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') start();
  else document.addEventListener('DOMContentLoaded', start);
})(window);
