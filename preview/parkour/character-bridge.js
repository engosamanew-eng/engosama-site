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

  function railTop() {
    var r = document.querySelector('.wk-rail');
    if (!r) return null;
    var b = r.getBoundingClientRect();
    if (b.width < 60 || b.bottom < 40 || b.top > global.innerHeight) return null;
    return { y: Math.round(b.top) };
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
    document.documentElement.classList.add('phys-on');

    var last = { src: null, prevSrc: null };
    var engine = new global.CharacterEngine({
      width: sz.w, height: sz.h,
      sprites: SPRITES,
      surface: function () { return onPhone() ? { y: pinFor(sz).y + sz.h } : (railTop() || { y: global.innerHeight }); },
      onFrame: function (f) {
        var x = f.x, y = f.y;
        if (onPhone()) { var p = pinFor(sz); x = p.x; y = p.y; }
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
        global.__phys = {
          state: f.state, prevState: f.prevState, blend: Math.round(f.blend * 100) / 100,
          pos: [x, y], size: [sz.w, sz.h], face: f.face, gaze: f.gaze, rot: f.rot,
          src: f.src, pin: onPhone()
        };
      }
    });
    engine.mount();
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
