/* The character engine, from the standalone demo he sent, with the procedural
   skeleton replaced by his own drawn frames: the physics, the state machine, the
   scroll impulse, the flip, the grip drag and the gaze spring are the demo's, kept
   verbatim, and the renderer blends between the previous state's frame set and the
   current one instead of stepping a webp sequence on a timer.
   States: CLIMB, HANG, FLIP, SLIP, REGRAB, SIT, SLEEP, LOOK. */
(function (global) {
  'use strict';

  var CFG = {
    anchorSelector: '.hero, #hero',
    gravity: 1800,          /* px/s^2 */
    scrollImpulse: 0.9,
    mouseSpring: 6,
    flipThreshold: 2.4,
    slipChance: 0.002,
    width: 118, height: 220,
    sitAfter: 3.0,          /* idle seconds before SIT (demo uses 8) */
    sleepAfter: 9.0,        /* idle seconds in SIT before SLEEP (demo uses 25) */
    sprites: {},            /* { CLIMB: [url], SIT: [url], SLEEP: [url], ... } */
    fps: { CLIMB: 12, SIT: 6, SLEEP: 1, LOOK: 6, HANG: 8, FLIP: 12, SLIP: 12, REGRAB: 12 },
    surface: null,          /* function () -> { y } in viewport px, or null */
    onFrame: null           /* function (f) with x, y, state, blend, src, prevSrc, face, gaze */
  };

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  function CharacterEngine(options) {
    this.cfg = Object.assign({}, CFG, options || {});
    this.state = 'CLIMB';
    this.prevState = null;
    this.blend = 1;
    this.pos = { x: 0, y: 0 };
    this.vel = { x: 0, y: 0 };
    this.face = 1;
    this.rot = 0;
    this.rotVel = 0;
    this.gaze = { x: 0, y: 0 };
    this.mouse = { x: -9999, y: -9999 };
    this.scrollV = 0;
    this.lastScrollY = global.scrollY || 0;
    this.lastTs = 0;
    this.t = 0;
    this.stateTimer = 0;
    this.frameT = 0;
    this.images = {};
    this.running = false;
    this._onScroll = this._onScroll.bind(this);
    this._onMove = this._onMove.bind(this);
    this._tick = this._tick.bind(this);
  }

  CharacterEngine.prototype.mount = function () {
    this._preload();
    this.pos.x = clamp(global.innerWidth - this.cfg.width - 24, 4, global.innerWidth - this.cfg.width - 4);
    this.pos.y = this._surfaceY();
    global.addEventListener('scroll', this._onScroll, { passive: true });
    global.addEventListener('mousemove', this._onMove, { passive: true });
    this.running = true;
    this._raf = global.requestAnimationFrame(this._tick);
    return this;
  };

  CharacterEngine.prototype.destroy = function () {
    this.running = false;
    global.cancelAnimationFrame(this._raf);
    global.removeEventListener('scroll', this._onScroll);
    global.removeEventListener('mousemove', this._onMove);
  };

  CharacterEngine.prototype._preload = function () {
    var s = this.cfg.sprites || {};
    for (var k in s) {
      this.images[k] = s[k].map(function (src) {
        var img = new Image();
        img.decoding = 'async';
        img.src = src;
        return img;
      });
    }
  };

  CharacterEngine.prototype._onScroll = function () {
    var y = global.scrollY || 0;
    var dy = y - this.lastScrollY;
    this.lastScrollY = y;
    this.scrollV = clamp(dy / 16, -6, 6);
    this.vel.y += dy * this.cfg.scrollImpulse * -0.4;
    if (Math.abs(this.scrollV) > this.cfg.flipThreshold && this.state !== 'FLIP') this._setState('FLIP');
    else if (this.state === 'SIT' || this.state === 'SLEEP') this._setState('CLIMB');
  };

  CharacterEngine.prototype._onMove = function (e) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    if (this.state === 'SLEEP') this._setState('LOOK');
    this._lastInput = this.t;
  };

  CharacterEngine.prototype._setState = function (next) {
    if (next === this.state) return;
    this.prevState = this.state;
    this.state = next;
    this.blend = 0;
    this.stateTimer = 0;
    this.frameT = 0;
  };

  CharacterEngine.prototype._surfaceY = function () {
    if (this.cfg.surface) {
      var s = this.cfg.surface();
      if (s && typeof s.y === 'number') return clamp(s.y - this.cfg.height, 0, global.innerHeight);
    }
    return global.innerHeight - this.cfg.height - 8;
  };

  CharacterEngine.prototype._updateStates = function (dt) {
    this.stateTimer += dt;
    var idle = this.t - (this._lastInput || 0);
    var grounded = Math.abs(this.pos.y - this._surfaceY()) < 2 && Math.abs(this.vel.y) < 20;
    switch (this.state) {
      case 'CLIMB':
        if (this.stateTimer > 3 + Math.random() * 3 && Math.random() < 0.02) this._setState('HANG');
        if (grounded && idle > this.cfg.sitAfter) this._setState('SIT');
        break;
      case 'HANG':
        if (Math.random() < this.cfg.slipChance) this._setState('SLIP');
        if (this.stateTimer > 2 + Math.random() * 2) this._setState('CLIMB');
        break;
      case 'FLIP':
        if (Math.abs(this.rot) < 0.05 && Math.abs(this.rotVel) < 0.2 && this.stateTimer > 0.4) this._setState('CLIMB');
        break;
      case 'SLIP':
        if (this.stateTimer > 0.35) this._setState('REGRAB');
        break;
      case 'REGRAB':
        if (this.stateTimer > 0.4) this._setState('HANG');
        break;
      case 'SIT':
        if (idle > this.cfg.sleepAfter) this._setState('SLEEP');
        if (this.mouse.x > -999 && this._mouseNear()) this._setState('LOOK');
        break;
      case 'SLEEP':
        break;
      case 'LOOK':
        if (idle > 4 && this.stateTimer > 2) this._setState(grounded ? 'SIT' : 'CLIMB');
        break;
    }
    if (this.blend < 1) this.blend = Math.min(1, this.blend + dt * 3);
  };

  CharacterEngine.prototype._mouseNear = function () {
    var cx = this.pos.x + this.cfg.width / 2, cy = this.pos.y + this.cfg.height / 2;
    return Math.hypot(this.mouse.x - cx, this.mouse.y - cy) < 260;
  };

  CharacterEngine.prototype._physics = function (dt) {
    var surfaceY = this._surfaceY();
    var grounded = this.pos.y >= surfaceY - 1 && this.state !== 'CLIMB' && this.state !== 'HANG';
    var hanging = this.state === 'HANG' || this.state === 'SLIP' || this.state === 'REGRAB';
    if (!grounded) this.vel.y += this.cfg.gravity * dt;
    if (hanging) this.vel.y *= Math.pow(0.02, dt);
    if (this.state === 'SLIP') this.vel.y += 500 * dt;
    this.vel.y *= Math.pow(0.6, dt);
    this.vel.x *= Math.pow(0.4, dt);
    if (this.state === 'LOOK') this.vel.x += (this.mouse.x - (this.pos.x + this.cfg.width / 2)) * 0.8 * dt;
    this.vel.x += Math.sin(this.t * 1.3) * 6 * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    if (this.pos.y > surfaceY) {
      this.pos.y = surfaceY;
      if (this.vel.y > 0) this.vel.y = -this.vel.y * 0.25;
      if (Math.abs(this.vel.y) < 10) this.vel.y = 0;
    }
    var maxX = global.innerWidth - this.cfg.width - 4;
    if (this.pos.x < 4) { this.pos.x = 4; this.vel.x = 0; }
    if (this.pos.x > maxX) { this.pos.x = maxX; this.vel.x = 0; }
    if (this.pos.y < 0) { this.pos.y = 0; this.vel.y = 0; }
    if (this.state === 'FLIP') this.rotVel += (Math.sign(this.scrollV || 1) * 14 - this.rotVel) * 4 * dt;
    this.rotVel += (-this.rot * 30 - this.rotVel * 6) * dt;
    this.rot += this.rotVel * dt;
    if (this.state !== 'FLIP') this.rot *= Math.pow(0.05, dt);
    if (Math.abs(this.vel.x) > 20) this.face = Math.sign(this.vel.x);
    if (this.state === 'LOOK') this.face = Math.sign(this.mouse.x - (this.pos.x + this.cfg.width / 2)) || this.face;
    /* the gaze spring: head follows the cursor, and it is off while he sleeps */
    var hx = this.pos.x + this.cfg.width * 0.5, hy = this.pos.y + 30;
    var tx = this.state === 'SLEEP' ? 0 : clamp((this.mouse.x - hx) / 400, -1, 1);
    var ty = this.state === 'SLEEP' ? 0 : clamp((this.mouse.y - hy) / 400, -1, 1);
    this.gaze.x += (tx - this.gaze.x) * this.cfg.mouseSpring * dt;
    this.gaze.y += (ty - this.gaze.y) * this.cfg.mouseSpring * dt;
    /* he turns to what he is looking at: with flat frames the gaze can only show as
       the artwork mirroring, so the face follows the gaze, not only the velocity */
    if (this.mouse.x > -999 && this.state !== 'SLEEP') {
      var dg = this.mouse.x - hx;
      /* a dead zone of 20px, so a cursor on his own centre line does not flip him */
      if (Math.abs(dg) > 20) this.face = dg > 0 ? 1 : -1;
    }
  };

  CharacterEngine.prototype._frameOf = function (state, seconds) {
    var set = this.images[state] || [];
    if (!set.length) return null;
    var fps = (this.cfg.fps && this.cfg.fps[state]) || 8;
    return set[Math.floor(seconds * fps) % set.length];
  };

  CharacterEngine.prototype._render = function (dt) {
    this.frameT += dt;
    var cur = this._frameOf(this.state, this.frameT);
    var prev = this.prevState ? this._frameOf(this.prevState, this.frameT) : null;
    if (!cur) {
      /* a state with no artwork keeps the last one: never a blank frame */
      cur = prev || (this.images.CLIMB && this.images.CLIMB[0]) || null;
    }
    if (this.cfg.onFrame) {
      this.cfg.onFrame({
        x: Math.round(this.pos.x), y: Math.round(this.pos.y),
        state: this.state, prevState: this.prevState, blend: this.blend,
        src: cur ? cur.src : null, prevSrc: prev ? prev.src : null,
        face: this.face, gaze: { x: Math.round(this.gaze.x * 100) / 100, y: Math.round(this.gaze.y * 100) / 100 },
        rot: Math.round(this.rot * 100) / 100
      });
    }
  };

  CharacterEngine.prototype._tick = function (ts) {
    if (!this.running) return;
    if (!this.lastTs) this.lastTs = ts;
    var dt = clamp((ts - this.lastTs) / 1000, 0, 1 / 30);
    this.lastTs = ts;
    this.t += dt;
    this._updateStates(dt);
    this._physics(dt);
    this._render(dt);
    this._raf = global.requestAnimationFrame(this._tick);
  };

  global.CharacterEngine = CharacterEngine;
})(typeof window !== 'undefined' ? window : globalThis);
