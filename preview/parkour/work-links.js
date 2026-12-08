/* ==========================================================================
   work-links.js — a real address for every piece in the works gallery
   --------------------------------------------------------------------------
   Drop-in module. One <script> tag, no dependencies, no change to the markup.

   What it does
   1. Gives every work a stable slug taken from its own media file, and writes
      it onto the card as data-slug (so a slug can be pinned by hand later).
   2. Opens the right piece when the page is loaded with #/work/<slug>,
      #/design/<slug> or #/portrait.
   3. Updates the address bar as the visitor moves through the gallery
      (videos, the certificate set, the two posters, the portrait).
   4. Keeps the back button honest: back closes the piece and returns to the
      page exactly where the visitor was; forward reopens it.

   It never touches the player itself. It clicks the same cards a visitor
   clicks, and watches the modal's class to know what is open, so if the
   player is ever rewritten this module still works as long as the cards keep
   their data-video / data-shot / data-portrait attributes.
   ========================================================================== */
(function () {
  'use strict';

  var modal = document.getElementById('modal');
  if (!modal || !window.history || !history.pushState) return;

  var ROUTE = /^#\/(.+)$/;
  var items = [];          // [{slug, el, label, kind}]
  var bySlug = {};         // slug -> item
  var byMedia = {};        // media path (no origin) -> slug
  var openSlug = null;     // what the player is showing right now
  var pushed = 0;          // history entries this module added (0 or 1)
  var applying = false;    // we are driving the player from a URL change
  var closing = false;     // we just called history.back() ourselves

  /* ---------------------------------------------------------------- slugs */
  function fileName(p) {
    return String(p || '').replace(/[?#].*$/, '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  }
  /* the media files carry a content hash (-5927fdaa). Strip it: it is not part
     of the name and it changes if the file is ever re-encoded. */
  function bareHash(p) { return p.replace(/-[0-9a-f]{8}$/i, ''); }

  function slugFor(el) {
    var fixed = el.getAttribute('data-slug');
    if (fixed) return fixed;
    if (el.hasAttribute('data-video')) return 'work/' + bareHash(fileName(el.getAttribute('data-video')));
    if (el.hasAttribute('data-shot')) return 'design/' + bareHash(fileName(el.getAttribute('data-shot')));
    if (el.hasAttribute('data-portrait')) return 'portrait';
    return '';
  }
  function labelFor(el) {
    return el.getAttribute('data-title') || el.getAttribute('data-cap') || 'البورتريه التفاعلي';
  }
  function kindFor(el) {
    if (el.hasAttribute('data-video')) return 'video';
    if (el.hasAttribute('data-shot')) return 'design';
    return 'portrait';
  }

  function collect() {
    items = []; bySlug = {}; byMedia = {};
    var els = document.querySelectorAll('[data-video],[data-shot],[data-portrait]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (modal.contains(el)) continue;
      var slug = slugFor(el);
      if (!slug || bySlug[slug]) continue;
      el.setAttribute('data-slug', slug);
      var it = { slug: slug, el: el, label: labelFor(el), kind: kindFor(el) };
      items.push(it); bySlug[slug] = it;
      var media = el.getAttribute('data-video') || el.getAttribute('data-shot');
      if (media) byMedia[norm(media)] = slug;
      if (it.kind === 'portrait') byMedia.__portrait = slug;
    }
  }

  /* --------------------------------------------------------------- routing */
  function hrefFor(slug) { return '#/' + slug; }
  function baseUrl() { return location.pathname + location.search; }
  function norm(u) { return String(u || '').replace(/^https?:\/\/[^/]+/i, '').replace(/^\//, ''); }

  function writeUrl(slug, mode) {
    var url = baseUrl() + (slug ? hrefFor(slug) : '');
    try {
      if (mode === 'push') { history.pushState({ workLink: slug }, '', url); pushed = 1; }
      else { history.replaceState({ workLink: slug || null }, '', url); }
    } catch (e) { /* file:// or a blocked history API: the player still works */ }
  }

  function isOpen() { return modal.classList.contains('on'); }

  function slugFromModal() {
    if (modal.querySelector('#mbox .portrait')) return byMedia.__portrait || null;
    var v = modal.querySelector('#mbox video');
    if (v) { var s = byMedia[norm(v.getAttribute('src'))]; if (s) return s; }
    var img = modal.querySelector('#mbox img');
    if (img) { var t = byMedia[norm(img.getAttribute('src'))]; if (t) return t; }
    return null;
  }

  function closeModal() {
    var btn = modal.querySelector('.mclose');
    if (btn) btn.click();
  }

  /* make sure the card is on screen before it is opened, so the player's own
     open animation starts from a sensible place */
  function reveal(el) {
    var filter = document.getElementById('wfilter');
    if (filter && !filter.hidden) {
      var reset = document.getElementById('wfReset');
      if (reset) reset.click();
    }
    var r = el.getBoundingClientRect();
    var top = r.top + window.pageYOffset;
    if (r.top >= 0 && r.bottom <= window.innerHeight) return;
    var target = top - Math.max(24, (window.innerHeight - r.height) / 2);
    window.scrollTo(0, Math.max(0, target));
  }

  function openSlugNow(slug) {
    var it = bySlug[slug];
    if (!it) return false;
    applying = true;
    openSlug = slug;
    reveal(it.el);
    it.el.click();
    setTimeout(function () { applying = false; }, 500);
    return true;
  }

  function openFromHash() {
    var m = ROUTE.exec(location.hash || '');
    if (!m) return false;
    var slug = m[1];
    try { slug = decodeURIComponent(slug); } catch (e) {}
    if (!bySlug[slug]) return false;
    return openSlugNow(slug);
  }

  /* --------------------------------------------------------- what is open */
  var mo = new MutationObserver(function () {
    var open = isOpen();
    if (open) {
      if (applying) return;
      var slug = slugFromModal();
      if (!slug || slug === openSlug) return;
      openSlug = slug;
      writeUrl(slug, pushed ? 'replace' : 'push');
      return;
    }
    /* the player just closed */
    if (!openSlug) return;
    openSlug = null;
    if (applying) return;
    if (pushed) { closing = true; pushed = 0; history.back(); }
    else if (ROUTE.test(location.hash || '')) { writeUrl(null, 'replace'); }
  });
  mo.observe(modal, { attributes: true, attributeFilter: ['class'] });

  /* ------------------------------------------------------------- listening */
  document.addEventListener('click', function (ev) {
    if (applying) return;
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-video],[data-shot],[data-portrait]') : null;
    if (t && !modal.contains(t)) {
      var slug = t.getAttribute('data-slug') || slugFor(t);
      if (!slug) return;
      openSlug = slug;
      if (location.hash !== hrefFor(slug)) writeUrl(slug, 'push');
      return;
    }
    /* the certificate set steps through images inside the player */
    if (ev.target.closest && ev.target.closest('[data-nav]')) {
      setTimeout(function () {
        var s = slugFromModal();
        if (s && s !== openSlug) { openSlug = s; writeUrl(s, 'replace'); }
      }, 0);
    }
  }, false);

  document.addEventListener('keydown', function (ev) {
    if (!isOpen() || applying) return;
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    setTimeout(function () {
      var s = slugFromModal();
      if (s && s !== openSlug) { openSlug = s; writeUrl(s, 'replace'); }
    }, 0);
  }, false);

  function onHistory() {
    if (closing) { closing = false; return; }
    var m = ROUTE.exec(location.hash || '');
    var slug = null;
    if (m) { try { slug = decodeURIComponent(m[1]); } catch (e) { slug = m[1]; } }
    if (slug && bySlug[slug]) {
      if (isOpen() && slug === openSlug) return;
      if (isOpen()) {
        applying = true;
        openSlug = null;
        closeModal();
        setTimeout(function () { applying = false; openSlugNow(slug); }, 340);
      } else {
        openSlugNow(slug);
      }
      return;
    }
    if (isOpen()) { openSlug = null; closeModal(); }
  }
  window.addEventListener('popstate', onHistory);
  window.addEventListener('hashchange', onHistory);

  /* ----------------------------------------------------------------- start */
  function start() {
    collect();
    if (location.hash && ROUTE.test(location.hash)) openFromHash();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  /* a small public list, so the site's own assistant (or anything else) can
     hand a client the right link without hard-coding it */
  window.workLinks = {
    list: function () {
      return items.map(function (it) {
        return { slug: it.slug, title: it.label, kind: it.kind, href: baseUrl() + hrefFor(it.slug) };
      });
    },
    open: function (slug) {
      if (!bySlug[slug]) return false;
      if (isOpen()) closeModal();
      setTimeout(function () { openSlugNow(slug); }, 340);
      return true;
    }
  };
})();
