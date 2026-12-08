/* ==========================================================================
   works-module.js — قسم الأعمال / Selected Work
   One data array, one render, no dependencies.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- data --
     كل الأعمال هنا. لتبديل الأسماء أو الترتيب أو الصور: عدّل هذا المصفوفة فقط.
     POSTER_BASE / MEDIA_BASE: جذر البوسترات وجذر الفيديو. جوه index.html خليهم '' الاتنين.
     في الصفحة التجريبية المستقلة بيشاور على الموقع المنشور عشان الصور تظهر.
     العناوين الحالية هي عناوين مؤقتة (نفس المسميات الموجودة في القسم المنشور)
     لحد ما أسامه يبعت الأسماء النهائية.

     mood: درجة الإضاءة اللي طبقة الجو السينمائي بتستخدمها للغرفة حوالين العمل
     (amber = أفلام، neon = إعلانات، ivory = تايبوغرافي، paper = ديزاين، studio = بورتريه 3D).
     الوحدة بتطلّعها كـ data-wk-mood على الكارت وعلى القسم، وبتبعت حدث wk:mood.
     الكارت نفسه محايد في اللون — الأكسنت الليموني بس.
  ------------------------------------------------------------------------ */
  /* في الصفحة التجريبية: البوسترات محلية (posters/) والفيديو من الموقع المنشور.
     جوه index.html خلي الاتنين '' — كده بيقروا مسارات نسبية من جذر الموقع. */
  /* مسار واحد لكل أصل بييجي من البيانات. الصفحة على الجذر مبتحددش
     SITE_ASSET_BASE فالقيمة فاضية والمسارات تفضل نسبية زي ما هي؛ النشر
     للمعاينة بيحددها مرة واحدة، فمفيش مسار في الداتا يقدر يقع في شجرة غلط. */
  var ASSET_BASE = (typeof window.SITE_ASSET_BASE === 'string') ? window.SITE_ASSET_BASE : '';
  var POSTER_BASE = ASSET_BASE;
  var MEDIA_BASE = (typeof window.WORKS_MEDIA_BASE === 'string' && window.WORKS_MEDIA_BASE)
    ? window.WORKS_MEDIA_BASE
    : (ASSET_BASE || 'https://instant-sequoia-tdx3s27-engosama.vercel.app/');

  /* ------------------------------------------------------------------ data --
     الأعمال مش هنا خلاص: هي في works.json جنب الكود، والصفحة بتقراه وبتتحقق
     منه قبل ما ترسم أي كارت. الفايدة إن المحرر يقدر يكتب الملف ده لوحده من غير
     ما يلمس الكود، والبناء بيفشل لو الملف غلط (validate-works.py).
     القواعد هنا هي نفس قواعد البناء بالحرف: مسار البوستر لازم يبدأ بـ posters/
     ومسار الفيديو بـ work/، ومفيش رابط خارجي ولا .. ولا / في الأول، فمفيش بيانات
     تقدر تسحب أصل من موقع تاني أو تقرأ ملف بره الشجرة.
  ------------------------------------------------------------------------ */
  var WORKS = [];
  var WORKS_SRC = 'works.json';
  var WORKS_CACHE = 'works-cache-v1';
  var MOODS = { amber: 1, neon: 1, ivory: 1, paper: 1, studio: 1 };

  function badWork(w, seen) {
    if (!w || typeof w !== 'object' || Object.prototype.toString.call(w) === '[object Array]') return 'not an object';
    if (typeof w.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,60}$/.test(w.id)) return 'bad id';
    if (seen[w.id]) return 'duplicate id';
    if (typeof w.title !== 'string' || !w.title.trim() || w.title.length > 120) return 'bad title';
    if (typeof w.tag !== 'string' || !w.tag.trim() || w.tag.length > 120) return 'bad tag';
    if (typeof w.dur !== 'string' || !/^[0-9]{1,3}:[0-5][0-9]$/.test(w.dur)) return 'bad dur';
    if (w.ratio !== '16/9' && w.ratio !== '9/16') return 'bad ratio';
    if (w.cat !== 1 && w.cat !== 2 && w.cat !== 3) return 'bad cat';
    if (w.mood && !MOODS[w.mood]) return 'bad mood';
    if (typeof w.poster !== 'string' || !/^posters\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)$/.test(w.poster)) return 'bad poster path';
    if (typeof w.video !== 'string' || !/^work\/[A-Za-z0-9._-]+\.mp4$/.test(w.video)) return 'bad video path';
    if (w.title_en != null && typeof w.title_en !== 'string') return 'bad title_en';
    if (w.tag_en != null && typeof w.tag_en !== 'string') return 'bad tag_en';
    return '';
  }

  function checkWorks(list) {
    if (Object.prototype.toString.call(list) !== '[object Array]') return { ok: false, errors: ['data is not an array'] };
    var errors = [], seen = {}, i, e;
    if (!list.length) errors.push('the data file has no works in it');
    for (i = 0; i < list.length; i++) {
      e = badWork(list[i], seen);
      if (e) errors.push('#' + (i + 1) + ': ' + e);
      else seen[list[i].id] = 1;
    }
    return { ok: !errors.length, errors: errors };
  }

  function readCache() {
    try {
      var raw = window.localStorage.getItem(WORKS_CACHE);
      if (!raw) return null;
      var d = JSON.parse(raw);
      return checkWorks(d).ok ? d : null;
    } catch (e) { return null; }
  }
  function writeCache(list) {
    try { window.localStorage.setItem(WORKS_CACHE, JSON.stringify(list)); } catch (e) {}
  }

  /* works.json بيوصل قبل الرسم: الصفحة مش بترسم كارت واحد قبل ما الملف يوصل
     ويتحقق. لو الشبكة قصرت: محاولة تانية، وبعدها آخر نسخة سليمة قريها المتصفح
     ده، وبعدها مفيش كروت خالص — ومفيش كارت غلط في أي حالة. */
  function loadWorks(done) {
    var settle = function (list, why) {
      WORKS = list;
      if (why && window.console) console.warn('works.json: ' + why);
      try { document.dispatchEvent(new Event('works:ready')); } catch (e) {}
      done();
    };
    var fallback = function (why) {
      var cached = readCache();
      if (cached) return settle(cached, why + ' — using the last copy this browser read');
      settle([], why + ' — no works to show');
    };
    if (!window.fetch) return fallback('fetch is not available');
    var attempt = 0;
    var go = function () {
      attempt++;
      window.fetch(WORKS_SRC + '?t=' + Date.now(), { cache: 'no-cache', credentials: 'same-origin' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (data) {
          var chk = checkWorks(data);
          if (!chk.ok) throw new Error('invalid data: ' + chk.errors.slice(0, 3).join('; '));
          writeCache(data);
          settle(data, '');
        })
        .catch(function (err) {
          if (attempt < 2) return go();
          fallback(String((err && err.message) || err));
        });
    };
    go();
  }

  /* نصوص الوحدة اللي بتتولد من الجافاسكريبت.
     للنسخة الإنجليزية: بدّل القيم دي + الحقول _en في المصفوفة (شوف INTEGRATION.md). */
  var STR = {
    play: 'شغّل',
    close: 'إغلاق',
    hint: 'اسحب تشوف الباقي',
    prev: 'العمل السابق',
    next: 'العمل التالي'
  };
  var STR_EN = {
    play: 'Play',
    close: 'Close',
    hint: 'Drag to see more',
    prev: 'Previous work',
    next: 'Next work'
  };
  function isEN() { return /^en/i.test(document.documentElement.lang || 'ar'); }
  function pick(w, k) { return (isEN() && w[k + '_en']) ? w[k + '_en'] : (w[k] || ''); }
  /* نصوص الوحدة نفسها. أي مفتاح ناقص في الإنجليزي بيرجع للعربي، مش لفراغ. */
  function S(k) { return (isEN() ? STR_EN[k] : '') || STR[k] || ''; }

  /* ------------------------------------------------------------- helpers -- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function url(p) { return /^https?:/.test(p) ? p : MEDIA_BASE + p; }
  function posterUrl(p) { return /^https?:/.test(p) ? p : POSTER_BASE + p; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function reduced() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function saveData() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return !!(c && (c.saveData || /2g/.test(c.effectiveType || '')));
  }

  /* ------------------------------------------------------------ mount -- */
  function mount(root) {
    var rail = root.querySelector('[data-wk-rail]');
    if (!rail) return;

    var nowEl = root.querySelector('[data-wk-now]');
    var totalEl = root.querySelector('[data-wk-total]');
    var barEl = root.querySelector('[data-wk-progress]');
    var hint = root.querySelector('[data-wk-hint]');
    var prevBtn = root.querySelector('[data-wk-prev]');
    var nextBtn = root.querySelector('[data-wk-next]');
    var cards = [];
    /* activeIdx is the ONE source of truth for where the rail is: goTo sets it,
       a manual scroll updates it, and the counter, the arrows and playback all
       read it. scrollLeft is only how the browser is told to move. */
    var activeIdx = 0, goTarget = null, goUntil = 0;

    /* ---- render: مسار واحد، كارت لكل عمل، والترتيب هو ترتيب الأقسام ----
       بيتنادى تاني لو الصفحة بدّلت لغتها (ar / en) من غير إعادة تحميل. */
    function cardHTML(w, i) {
      return '' +
        '<button class="vcard wcard" type="button"' +
        ' data-wk-id="' + w.id + '"' +
        ' data-video="' + w.video + '"' +
        ' data-poster="' + w.poster + '"' +
        ' data-ratio="' + w.ratio + '"' +
        ' data-title="' + pick(w, 'title') + '"' +
        ' data-tag="' + pick(w, 'tag') + '"' +
        ' data-title-ar="' + w.title + '"' +
        ' data-title-en="' + (w.title_en || w.title) + '"' +
        ' data-tag-ar="' + w.tag + '"' +
        ' data-tag-en="' + (w.tag_en || w.tag) + '"' +
        ' data-cat="' + w.cat + '"' +
        ' data-wk-mood="' + (w.mood || '') + '"' +
        ' aria-label="' + S('play') + ' ' + pick(w, 'title') + ' — ' + w.dur + '">' +
          '<span class="wcard-frame">' +
            '<img src="' + posterUrl(w.poster) + '" alt="' + pick(w, 'title') + '"' +
              ' loading="' + (i < 4 ? 'eager' : 'lazy') + '" decoding="async">' +
            '<video muted playsinline preload="none" loop></video>' +
            '<span class="wcard-num lat">' + pad(i + 1) + '</span>' +
            '<span class="wcard-dur lat">' + w.dur + '</span>' +
            '<span class="wcard-play" aria-hidden="true"></span>' +
          '</span>' +
          '<span class="wcard-meta">' +
            '<b dir="auto">' + pick(w, 'title') + '</b>' +
            '<i dir="auto">' + pick(w, 'tag') + '</i>' +
          '</span>' +
        '</button>';
    }

    /* a re-render can hand back an <img> that is already complete from cache,
       and the browser then leaves it unpainted behind the placeholder: decode
       it and mark it painted instead of trusting a load event */
    function paintPosters() {
      for (var i = 0; i < cards.length; i++) {
        (function (card) {
          var im = card.querySelector('.wcard-frame img');
          if (!im) return;
          im.loading = 'eager';
          var show = function () { im.classList.add('is-painted'); };
          if (im.complete && im.naturalWidth) {
            show();
            if (im.decode) im.decode().then(show, show);
          } else {
            im.addEventListener('load', function () {
              if (im.decode) im.decode().then(show, show); else show();
            });
            im.addEventListener('error', show);
            setTimeout(show, 1200);
          }
        })(cards[i]);
      }
    }

    function render() {
      rail.innerHTML = WORKS.map(cardHTML).join('');
      rail.setAttribute('role', 'list');
      cards = Array.prototype.slice.call(rail.querySelectorAll('.wcard'));
      cards.forEach(function (c) {
        c.addEventListener('click', function (ev) { openCard(c, ev); });
      });
      paintPosters();
      if (totalEl) totalEl.textContent = pad(WORKS.length);
      if (hint) setHint(S('hint'));
      if (prevBtn) prevBtn.setAttribute('aria-label', S('prev'));
      if (nextBtn) nextBtn.setAttribute('aria-label', S('next'));
    }
    render();

    /* الهينت في الموقع جواه أيقونة SVG + نص: بنبدّل النص بس عشان الأيقونة تفضل */
    function setHint(txt) {
      if (!hint) return;
      var t = hint.querySelector('.wk-hint-txt');
      if (!t) {
        t = document.createElement('span');
        t.className = 'wk-hint-txt';
        var kids = Array.prototype.slice.call(hint.childNodes);
        for (var i = 0; i < kids.length; i++) {
          var n = kids[i];
          if (n.nodeType === 3 && n.nodeValue && n.nodeValue.replace(/\s+/g, '')) hint.removeChild(n);
        }
        hint.appendChild(t);
      }
      t.textContent = txt;
    }

    /* ---- layout: arc on wide screens, flat rail everywhere else ---- */
    var qs = new URLSearchParams(location.search);
    var forced = qs.get('layout');
    var ARC = parseFloat(qs.get('arc')) || 12;   /* درجة القوس، للتجربة والضبط */
    function pickLayout() {
      if (forced === 'arc' || forced === 'flat') return forced;
      return window.matchMedia('(min-width: 1024px)').matches && !reduced() ? 'arc' : 'flat';
    }
    /* ---- arc end padding ------------------------------------------------
       so that every index can sit under the middle of the rail. In arc mode
       the reel is wider than the screen, so without this the first two cards
       could never be centred: "next" at the start moved nothing while the
       counter already said 02, and the last card stopped short of the middle.
       The rail needs (clientWidth - cardWidth) / 2 of empty space at each end.
       Flat mode already centres every card from its own padding, so it is
       left exactly as it was. */
    var PAD_MODE = 'both';
    function padEnds() {
      if (rail.getAttribute('data-wk-layout') !== 'arc' || !cards.length) {
        rail.style.paddingInlineStart = '';
        rail.style.paddingInlineEnd = '';
        return;
      }
      var cw = rail.clientWidth || 0, w = cards[0].offsetWidth || 0;
      if (!cw || !w) return;
      var want = Math.max(0, (cw - w) / 2);
      /* PAD_MODE: 'end' pads only the far end, so the reel is full at rest and
         the last card can still centre; 'both' centres every card. */
      var mode = new URLSearchParams(location.search).get('pad') || PAD_MODE;
      rail.style.paddingInlineStart = (mode === 'end' ? 0 : want).toFixed(1) + 'px';
      rail.style.paddingInlineEnd = want.toFixed(1) + 'px';
    }
    function applyLayout() {
      rail.setAttribute('data-wk-layout', pickLayout());
      padEnds();
      paint();
    }

    /* ---- arc transforms (desktop only) ---- */
    var ticking = false;
    function paint() {
      ticking = false;
      var arc = rail.getAttribute('data-wk-layout') === 'arc';
      var maxS = Math.max(0, rail.scrollWidth - rail.clientWidth);
      var box = rail.getBoundingClientRect();
      var mid = box.left + box.width / 2;
      var span = box.width / 2 || 1;
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        if (!arc) { c.style.transform = ''; continue; }
        var r = c.getBoundingClientRect();
        var d = clamp((r.left + r.width / 2 - mid) / span, -1, 1);
        var ad = Math.abs(d);
        var rot = d * ARC;                   /* الدرجة الأقصى على الطرفين */
        var y = ad * ad * 12;                /* slight rise at the edges */
        var sc = 1 - ad * .045;              /* depth بالحجم، مش بدفع الكارت لورا
                                                (الدفع لورا كان بيسيب فراغ على جنب الشاشة) */
        c.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)' +
          ' rotateY(' + rot.toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
        c.style.zIndex = String(100 - Math.round(ad * 100));
      }
      readPosition();
    }
    function requestPaint() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(paint);
    }

    /* ---- position: progress bar + counter + arrow state ---- */
    function scrollable() {
      return Math.max(0, rail.scrollWidth - rail.clientWidth);
    }
    function scrolled() {
      return Math.abs(rail.scrollLeft);
    }
    function currentIndex() {
      /* the counter reports the card that is actually in the middle of the rail.
         The old 3% shortcut reported card 1 while cards 3 to 5 were on screen */
      /* at either end the nearest-to-centre card is the second one in: the rail
         stops with the last card at the edge, not under the middle, and the RTL
         rail's real maximum can fall a few pixels short of scrollWidth minus
         clientWidth, so the end is a short tolerance rather than an equality */
      var max = scrollable(), sl = scrolled();
      if (cards.length && max > 0) {
        if (max - sl < 40) return cards.length - 1;
        if (sl < 40) return 0;
      }
      return centeredIndex();
    }
    function curIdx() {
      return (activeIdx >= 0 && activeIdx < cards.length) ? activeIdx : currentIndex();
    }
    function readPosition() {
      var max = scrollable();
      var p = max ? scrolled() / max : 0;
      if (barEl) barEl.style.width = (12 + p * 88).toFixed(2) + '%';
      var idx = curIdx();
      /* the arc leaves a few pixels of padding at each end, so a ratio test
         never fired and both arrows stayed live past the ends of the reel */
      if (prevBtn) prevBtn.disabled = idx <= 0 || p <= .001;
      if (nextBtn) nextBtn.disabled = idx >= cards.length - 1 || p >= .999;
      if (nowEl) nowEl.textContent = pad(idx + 1);
      syncPlayback();
      if (idx !== activeIdx) {
        activeIdx = idx;
        var w = WORKS[idx] || {};
        root.setAttribute('data-wk-mood', w.mood || '');
        try {
          root.dispatchEvent(new CustomEvent('wk:mood', {
            bubbles: true,
            detail: { index: idx, id: w.id, mood: w.mood, card: cards[idx] }
          }));
        } catch (e) {}
      }
      return idx;
    }
    /* الكارت اللي شايف منه أكتر حاجة هو "الحالي" — بيبان صح في RTL على الموبايل والديسكتوب */
    function centeredIndex() {
      /* the card nearest the middle of the rail. Counting the most-visible card
         instead put the counter two cards away from the one goTo() centred,
         which is what made Previous look dead at the end of the reel */
      var box = rail.getBoundingClientRect();
      var mid = box.left + box.width / 2;
      var best = 0, bestD = Infinity;
      for (var i = 0; i < cards.length; i++) {
        var r = cards[i].getBoundingClientRect();
        var d = Math.abs(r.left + r.width / 2 - mid);
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    /* ---- go to a card ---- */
    function goTo(i) {
      var idx = clamp(Math.round(i), 0, cards.length - 1);
      var c = cards[idx];
      if (!c) return;
      activeIdx = idx;
      /* scrollIntoView was fighting the arc: at desktop widths it snapped the
         rail back to zero and the arrows looked dead. Move the rail by the
         distance that centres this card, computed from live geometry, so it is
         correct in RTL and with the arc's padding. */
      var r = rail.getBoundingClientRect(), b = c.getBoundingClientRect();
      var delta = (b.left + b.width / 2) - (r.left + r.width / 2);
      var maxS = Math.max(0, rail.scrollWidth - rail.clientWidth);
      /* RTL rails scroll from 0 down to -maxS */
      var target = Math.max(-maxS, Math.min(0, rail.scrollLeft + delta));
      goTarget = target;
      goUntil = performance.now() + 2500;
      rail.scrollTo({ left: target, behavior: reduced() ? 'auto' : 'smooth' });
      paint();
    }

    /* ---- معاينة: الكارت اللي في نص المسار هو اللي بيشتغل ------------------
       واحد بس في نفس الوقت، صامت و loop، والباقي preload="none".
       البوستر فاضل تحت الفيديو، فلو الفيديو لسه مجاش أو اتوقف بيبان هو. */
    var canPlay = !reduced() && !saveData();
    var playingCard = null;
    var sectionVisible = true;

    function previewOn(card) {
      var v = card.querySelector('video');
      if (!v) return;
      var src = card.getAttribute('data-video');
      if (!src) return;
      if (!v.getAttribute('src')) v.setAttribute('src', url(src));
      v.muted = true;
      v.loop = true;
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
      /* الكلاس بيتحط لما الفيديو يبقى معاه فريم فعلاً — قبل كده البوستر باين */
      if (v.readyState >= 2) card.classList.add('is-playing');
      else v.addEventListener('loadeddata', function () { card.classList.add('is-playing'); }, { once: true });
    }
    function previewOff(card) {
      if (!card) return;
      var v = card.querySelector('video');
      card.classList.remove('is-playing');
      if (v) v.pause();
    }
    function syncPlayback() {
      if (!canPlay || !sectionVisible) {
        previewOff(playingCard);
        playingCard = null;
        return;
      }
      var next = cards[currentIndex()];
      if (next === playingCard) return;
      previewOff(playingCard);
      playingCard = next;
      if (playingCard) previewOn(playingCard);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        sectionVisible = entries[0].isIntersecting;
        syncPlayback();
      }, { threshold: .25 }).observe(rail);
    }

    /* ---- open: hand off to the site's player if it exists ------------ */
    var hasSiteModal = !!document.getElementById('modal');
    function openCard(card, ev) {
      if (hasSiteModal) {
        /* index.html's own delegated handler on .vcard opens the player */
        if (window.WORKS_OPEN) { ev.preventDefault(); window.WORKS_OPEN(card.dataset); }
        return;
      }
      ev.preventDefault();
      openLightbox(card);
    }
    /* ---- lightbox (standalone page only) ---- */
    var lb = null, lbVideo = null, lbTitle = null, lbTag = null, lastFocus = null;
    function buildLightbox() {
      lb = document.createElement('div');
      lb.className = 'wk-lightbox';
      lb.innerHTML = '<div class="wk-lightbox-box">' +
        '<button class="wk-lightbox-x" type="button" aria-label="' + S('close') + '">✕</button>' +
        '<video controls playsinline></video>' +
        '<div class="wk-lightbox-cap"><b dir="auto"></b><i dir="auto"></i></div>' +
        '</div>';
      document.body.appendChild(lb);
      lbVideo = lb.querySelector('video');
      lbTitle = lb.querySelector('.wk-lightbox-cap b');
      lbTag = lb.querySelector('.wk-lightbox-cap i');
      lb.querySelector('.wk-lightbox-x').addEventListener('click', closeLightbox);
      lb.addEventListener('click', function (e) { if (e.target === lb) closeLightbox(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && lb.classList.contains('on')) closeLightbox();
      });
    }
    function openLightbox(card) {
      if (!lb) buildLightbox();
      lastFocus = document.activeElement;
      lbVideo.src = url(card.getAttribute('data-video'));
      lbVideo.poster = posterUrl(card.getAttribute('data-poster'));
      var w = WORKS[currentIndex()] || {};
      lbTitle.textContent = card.getAttribute('data-title') || pick(w, 'title');
      lbTag.textContent = card.getAttribute('data-tag') || pick(w, 'tag');
      lb.classList.add('on');
      document.documentElement.style.overflow = 'hidden';
      var p = lbVideo.play();
      if (p && p.catch) p.catch(function () {});
      lb.querySelector('.wk-lightbox-x').focus();
    }
    function closeLightbox() {
      lb.classList.remove('on');
      lbVideo.pause();
      lbVideo.removeAttribute('src');
      lbVideo.load();
      document.documentElement.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    /* ---- controls ---- */
    if (prevBtn) prevBtn.addEventListener('click', function () { goTo(curIdx() - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goTo(curIdx() + 1); });

    rail.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var rtl = getComputedStyle(root).direction === 'rtl';
      var back = rtl ? 'ArrowRight' : 'ArrowLeft';
      e.preventDefault();
      goTo(curIdx() + (e.key === back ? -1 : 1));
    });

    rail.addEventListener('scroll', function () {
      /* a manual swipe or drag moves the index; a programmatic move owns it
         until its animation settles, so the counter never flickers mid-flight */
      if (goTarget !== null) {
        /* the index owns the rail until the move lands, so a slow animation
           cannot report the old card and pull the counter back */
        if (Math.abs(rail.scrollLeft - goTarget) < 2 || performance.now() > goUntil) goTarget = null;
      } else {
        var ci = currentIndex();
        if (ci !== activeIdx) { activeIdx = ci; requestPaint(); }
      }
      requestPaint();
      if (hint && scrolled() > 40) hint.classList.add('is-off');
    }, { passive: true });
    window.addEventListener('resize', applyLayout);
    window.addEventListener('orientationchange', applyLayout);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { previewOff(playingCard); playingCard = null; }
      else syncPlayback();
    });

    applyLayout();
    rail.scrollLeft = 0;   /* ابدأ من أول عمل، مش من نص المسار */

    /* لو الصفحة بتقلب اللغة وهي شغالة (بدون reload): أعد رسم الكروت باللغة الجديدة */
    var renderedEN = isEN();
    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (isEN() === renderedEN) return;
        renderedEN = isEN();
        var keep = activeIdx > 0 ? activeIdx : 0;
        render();
        goTo(keep);
        requestPaint();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
    }
    requestPaint();

    /* expose a tiny API for the rest of the page */
    window.WORKS = {
      data: WORKS,
      goTo: goTo,
      count: WORKS.length,
      current: function () {
        var i = currentIndex();
        var w = WORKS[i] || {};
        return { index: i, id: w.id, mood: w.mood, card: cards[i] };
      },
      onMood: function (fn) {
        root.addEventListener('wk:mood', function (e) { fn(e.detail); });
        var c = window.WORKS.current();
        if (c) fn({ index: c.index, id: c.id, mood: c.mood, card: c.card });
      },
      setLayout: function (mode) {
        forced = mode;
        applyLayout();
      }
    };
  }

  function boot() {
    loadWorks(function () {
      var roots = document.querySelectorAll('[data-wk]');
      for (var i = 0; i < roots.length; i++) mount(roots[i]);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
