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
    /* one frame for sleep: two different poses at 1fps read as a twitch, not as
       breathing, and the blanket pose belongs to the rest ladder, not to step one */
    SLEEP: seq('rest', ['sleep']),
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

  function perches() {
    var out = [], vh = global.innerHeight;
    var els = document.querySelectorAll(CARD_SEL);
    for (var i = 0; i < els.length; i++) {
      var b = els[i].getBoundingClientRect();
      if (b.width < 60 || b.height < 40) continue;
      if (b.top < 4 || b.top > vh - 8) continue;
      out.push({ y: b.top, x0: b.left, x1: b.right, kind: 'card' });
    }
    /* the rail is a container, not a drawn thing: its box runs past its last card
       and its top is 26px above the cards themselves, so it is not a perch. Only
       the cards are, and their own edges are what a visitor sees under his feet. */
    return out;
  }

  /* the edge he stands on: the nearest one to the middle of the screen that is
     drawn under him, otherwise the bottom of the viewport */
  function perchFor(sz) {
    var list = perches(), vh = global.innerHeight, mid = vh * 0.55, best = null, bestD = 1e9;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.x1 - p.x0 < sz.w + 8) continue;          /* too short to hold him */
      var d = Math.abs(p.y - mid);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function start() {
    if (!global.CharacterEngine) return;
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
    var engine = new global.CharacterEngine({
      width: sz.w, height: sz.h,
      sprites: SPRITES,
      surface: function () {
        if (onPhone()) return { y: pinFor(sz).y + sz.h };
        var p = perchFor(sz);
        return p ? { y: p.y } : { y: global.innerHeight };
      },
      onFrame: function (f) {
        var x = f.x, y = f.y;
        if (onPhone()) { var p = pinFor(sz); x = p.x; y = p.y; }
        else {
          /* he stands inside the painted stretch of the edge, never past its end */
          var pp = perchFor(sz);
          if (pp && Math.abs(f.y + sz.h - pp.y) < 3) {
            var lo = pp.x0 + 4, hi = pp.x1 - sz.w - 4;
            if (hi >= lo) x = Math.max(lo, Math.min(hi, x));
            y = pp.y - sz.h;
          }
        }
        wrap.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
        /* the crossfade: the state he came from fades out while the new one fades in */
        if (f.src && f.src !== last.src) {
          a.src = b.src || f.src;
          b.src = f.src;
          last.src = f.src;
        }
        if (!b.src && f.src) b.src = f.src;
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
          src: f.src, pin: onPhone()
        };
      }
    });
    try { engine.mount(); } catch (e) {
      document.documentElement.classList.remove('phys-on');
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      return;
    }
    global.__physEngine = engine;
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
