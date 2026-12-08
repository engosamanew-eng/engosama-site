/* A visitor counter with no account and no backend.
   The number comes from a keyless public counter API. Nothing here is allowed to
   matter to the page: if the API is slow, down, or answers with junk, the element
   stays hidden exactly as the build left it, and no error reaches the console.
   The count is incremented once per browser session, not once per load, so a
   refresh does not add a visit. ?nocount=1 reads without incrementing (used by
   the measurement probes, which would otherwise inflate his own number). */
(function () {
  'use strict';
  var NS = 'engosamanew-eng.github.io';
  var KEY = 'portfolio-visits';
  var API = 'https://abacus.jasoncameron.dev/';
  var TIMEOUT = 2500;
  var state = 'idle';

  function el(id) { return document.getElementById(id); }
  function done(s) { state = s; try { window.__visitCounter = { state: state }; } catch (e) {} }

  function show(n) {
    var box = el('visitCount'), num = el('visitNum');
    if (!box || !num) return;
    num.textContent = String(n);
    box.hidden = false;
    done('ok');
  }

  function counted() {
    try { return sessionStorage.getItem('visitCounted') === '1'; } catch (e) { return false; }
  }
  function markCounted() {
    try { sessionStorage.setItem('visitCounted', '1'); } catch (e) {}
  }
  function quiet() {
    try { return /[?&]nocount=1/.test(location.search); } catch (e) { return false; }
  }

  function run() {
    if (!el('visitCount') || !el('visitNum')) { done('no-mount'); return; }
    var bump = !counted() && !quiet();
    var url = API + (bump ? 'hit' : 'get') + '/' + NS + '/' + KEY;
    var ctl = null, timer = null;
    try { ctl = new AbortController(); } catch (e) { ctl = null; }
    if (ctl) timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, TIMEOUT);

    var req;
    try {
      req = fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' });
    } catch (e) { done('fail'); return; }

    req.then(function (r) {
      if (!r || !r.ok) throw new Error('status');
      return r.json();
    }).then(function (j) {
      if (timer) clearTimeout(timer);
      /* the API answers {value: <number>}. Anything else is junk and is ignored:
         a string, a null, a NaN, a negative, or an absurd number. */
      var v = j && typeof j === 'object' ? j.value : null;
      if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 1e9) { done('bad'); return; }
      if (bump) markCounted();
      show(Math.floor(v));
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      done(err && err.name === 'AbortError' ? 'timeout' : 'fail');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
