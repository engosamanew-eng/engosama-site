/* ============================================================
   lang.js  —  the Arabic / English switch for the site.
   ------------------------------------------------------------
   What it does, in order:
   1. turns the dead <div class="lang lat">EN</div> into a real
      button (keyboard, focus ring, aria, works on a phone);
   2. swaps every line of copy using copy-en.js, and puts the
      Arabic back when you switch the other way;
   3. flips <html lang dir> and lets the page's own layers
      re-measure, without touching scroll position, the guide,
      the grade system or the player;
   4. remembers the choice in localStorage, and honours ?lang=en
      (handy for sharing an English link).
   Nothing here writes to index.html. Load copy-en.js first.
   ============================================================ */
(function () {
  'use strict';

  var DICT  = window.SITE_EN || {};
  var TPL   = window.SITE_EN_TPL || {};
  var OVR   = window.SITE_EN_OVERRIDES || [];
  var QMAP  = window.SITE_EN_QUERIES || {};
  var STORE = 'osama-site-lang';
  var AR    = /[\u0600-\u06FF]/;

  /* which attributes carry copy. data-ask and data-q are deliberately absent:
     they are keys the page matches on, not text anybody reads. */
  var ATTRS = ['alt', 'title', 'aria-label', 'placeholder', 'data-title', 'data-tag', 'data-cap'];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };

  /* The works rail is works-module.js's territory. It renders every card, the
     counter, the hint and the arrow labels from its own data, and it reads the
     page language when it renders. This module must never write in there: one
     writer per line, or the two of us take turns overwriting each other. The
     rail element itself is not excluded, only what the module fills it with. */
  var SKIP_SEL = '[data-wk-rail] *, .wk-lightbox, .wk-lightbox *, [data-wk-hint],' +
                 ' [data-wk-hint] *, [data-wk-prev], [data-wk-next]';
  function inOwned(node) {
    var el = (node && node.nodeType === 3) ? node.parentNode : node;
    return !!(el && el.closest && el.closest(SKIP_SEL));
  }

  var lang = 'ar';
  var snapText = new Map();   // text node -> the Arabic it had
  var snapAttr = new Map();   // element  -> { attr: Arabic }
  var snapOvr  = new Map();   // element  -> original textContent
  var writing  = false;

  /* ---------------------------------------------------------- */
  /* the translator                                              */
  /* ---------------------------------------------------------- */

  /* Arabic on the page carries shaddas and hamzas: كُتّاب، عنّي، بحرّك.
     A key typed without them still has to work, so every entry also answers
     to a stripped spelling. Same meaning, same English. */
  var NORM = {};
  function normAr(s) {
    return s.replace(/[\u064B-\u0652\u0670\u0640]/g, '')
            .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
            .replace(/\u0649/g, '\u064A')
            .replace(/\u0629/g, '\u0647')
            .replace(/[\u0624\u0626]/g, '\u0621')
            .replace(/\s+/g, ' ')
            .trim();
  }
  (function buildIndex() {
    for (var k in DICT) {
      if (!Object.prototype.hasOwnProperty.call(DICT, k)) continue;
      var nk = normAr(k);
      if (!(nk in NORM)) NORM[nk] = DICT[k];
    }
  })();

  function rewrap(orig, core) {
    if (core == null) return orig;
    var lead = orig.match(/^\s*/)[0];
    var tail = orig.match(/\s*$/)[0];
    return lead + core + tail;
  }

  /* lines the page assembles out of pieces */
  function byRule(s) {
    var m;

    /* the line under a piece when it opens:
       «title» — tag. الفكرة والتنفيذ من أسامة: … */
    m = s.match(/^«([^»]+)»(?: — ([\s\S]+?))?\. الفكرة والتنفيذ من أسامة:[\s\S]*$/);
    if (m && TPL.explain) {
      return TPL.explain({ title: t(m[1]), tag: m[2] ? t(m[2]) : '' });
    }

    /* the filter bar: بتشوف: A + B — الإجمالي N عمل في M أقسام */
    /* the page writes the singular as words («عمل واحد», «قسم واحد»), so a
       digits-only pattern silently stops matching on a one-section filter */
    m = s.match(/^بتشوف: ([\s\S]+) — الإجمالي (?:(\d+) أعمال|عمل واحد) في (?:(\d+) أقسام|قسم واحد)$/);
    if (m && TPL.showing) {
      var cats = m[1].split(' + ').map(t).join(' + ');
      return TPL.showing({ cats: cats, n: m[2] ? +m[2] : 1, m: m[3] ? +m[3] : 1 });
    }

    /* the chip note: «name» — the answer that chip belongs to */
    m = s.match(/^«([^»]+)» — ([\s\S]+)$/);
    if (m) {
      var a = t(m[2]);
      if (a !== m[2]) return '«' + t(m[1]) + '» — ' + a;
    }

    /* how many frames the interactive portrait has */
    m = s.match(/^(\d+) فريم لكل اتجاه$/);
    if (m && TPL.frames) return TPL.frames({ n: +m[1] });

    /* the voice button and its notes */
    m = s.match(/^صوت: ([\s\S]+)$/);
    if (m) return 'Voice: ' + m[1];
    m = s.match(/^الصوت: ([\s\S]+)$/);
    if (m) return 'Voice: ' + m[1];

    return null;
  }

  function t(str) {
    if (!str) return str;
    var s = str.trim();
    if (!s || !AR.test(s)) return str;
    if (Object.prototype.hasOwnProperty.call(DICT, s)) return rewrap(str, DICT[s]);
    var nk = normAr(s);
    if (Object.prototype.hasOwnProperty.call(NORM, nk)) return rewrap(str, NORM[nk]);
    var r = byRule(s);
    return r == null ? str : rewrap(str, r);
  }

  /* ---------------------------------------------------------- */
  /* applying and putting back                                   */
  /* ---------------------------------------------------------- */

  function walkText(root, fn) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      var p = n.parentNode;
      if (!p || SKIP_TAGS[p.nodeName]) continue;
      if (p.hasAttribute && p.hasAttribute('data-i18n-skip')) continue;
      if (inOwned(p)) continue;
      fn(n);
    }
  }

  function toEnglish(root) {
    walkText(root, function (n) {
      var v = n.nodeValue;
      if (!v || !AR.test(v)) return;
      var en = t(v);
      if (en === v) return;
      if (snapText.get(n) !== v) snapText.set(n, v);
      n.nodeValue = en;
    });

    var els = root.querySelectorAll ? root.querySelectorAll('[alt],[title],[aria-label],[placeholder],[data-title],[data-tag],[data-cap]') : [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (inOwned(el)) continue;
      var store = snapAttr.get(el);
      for (var k = 0; k < ATTRS.length; k++) {
        var a = ATTRS[k];
        var v = el.getAttribute(a);
        if (!v || !AR.test(v)) continue;
        var en = t(v);
        if (en === v) continue;
        if (!store) { store = {}; snapAttr.set(el, store); }
        if (store[a] === undefined) store[a] = v;
        el.setAttribute(a, en);
      }
    }
  }

  function toArabic(root) {
    snapText.forEach(function (ar, n) {
      if (!n.isConnected) { snapText.delete(n); return; }
      if (root && root !== document.body && !root.contains(n)) return;
      if (n.nodeValue !== ar) n.nodeValue = ar;
    });
    snapAttr.forEach(function (store, el) {
      if (!el.isConnected) { snapAttr.delete(el); return; }
      if (root && root !== document.body && !root.contains(el)) return;
      for (var a in store) {
        if (Object.prototype.hasOwnProperty.call(store, a)) el.setAttribute(a, store[a]);
      }
    });
    snapOvr.forEach(function (txt, el) {
      if (!el.isConnected) { snapOvr.delete(el); return; }
      el.textContent = txt;
    });
  }

  function applyOverrides() {
    for (var i = 0; i < OVR.length; i++) {
      var o = OVR[i];
      if (!o || !o.sel) continue;
      var el = document.querySelector(o.sel);
      if (!el) continue;
      if (!snapOvr.has(el)) snapOvr.set(el, el.textContent);
      if (el.textContent !== o.text) el.textContent = o.text;
    }
  }

  /* ---------------------------------------------------------- */
  /* the switch itself                                           */
  /* ---------------------------------------------------------- */

  function anchorNow() {
    if (window.pageYOffset < 40) return null;
    var vh = window.innerHeight, want = vh * 0.35;
    var els = document.querySelectorAll('.vcard,.shot,.pcard,.row,.chapter,.shead h2,.quote,.fmeta,.fcta h2,.setnote');
    var best = null, bestD = 1e9;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.height < 24) continue;
      var d = Math.abs(r.top - want);
      if (d < bestD) { bestD = d; best = els[i]; }
    }
    if (!best) return null;
    return { el: best, top: best.getBoundingClientRect().top };
  }

  function anchorBack(a) {
    if (!a || !a.el || !a.el.isConnected) return;
    var dy = a.el.getBoundingClientRect().top - a.top;
    if (Math.abs(dy) > 2) window.scrollTo(0, Math.max(0, window.pageYOffset + dy));
  }

  function paint() {
    var btn = document.querySelector('.lang');
    if (btn) {
      btn.textContent = lang === 'en' ? 'AR' : 'EN';
      btn.setAttribute('aria-label', lang === 'en' ? 'Switch to Arabic' : 'Switch to English');
      btn.setAttribute('title', lang === 'en' ? 'Switch to Arabic' : 'Switch to English');
      btn.setAttribute('aria-pressed', lang === 'en' ? 'true' : 'false');
    }
    var titleKey = 'أسامة عبدالناصر — موشن ديزاينر';
    document.title = lang === 'en' ? (DICT[titleKey] || document.title) : titleKey;
  }

  function setLang(next, quiet) {
    next = (next === 'en') ? 'en' : 'ar';
    if (next === lang) { paint(); return; }
    var a = anchorNow();

    /* which piece the rail is showing, so flipping direction does not send it back
       to the first card: scrollLeft means something different in LTR and RTL */
    var railIdx = null;
    try { if (window.WORKS && window.WORKS.current) railIdx = window.WORKS.current().index; } catch (e) {}

    writing = true;
    if (obs) obs.disconnect();
    lang = next;

    var root = document.documentElement;
    root.setAttribute('lang', lang === 'en' ? 'en' : 'ar');
    root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');

    if (lang === 'en') { toEnglish(document.body); applyOverrides(); }
    else { toArabic(document.body); }

    paint();
    writing = false;
    if (obs) obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

    if (!quiet) { try { localStorage.setItem(STORE, lang); } catch (e) {} }
    anchorBack(a);

    /* the film re-measures: the guide re-collects the card edges it hangs from,
       the atmosphere re-reads where the acts start, the strip re-measures its
       width. Scroll position, grade layer and the guide's state are untouched. */
    window.dispatchEvent(new Event('resize'));
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));

    /* the rail renders once, in whichever language the page was in at that moment.
       Give the module a beat to notice the change itself, then make sure. */
    setTimeout(refreshWorks, 120);
    if (railIdx !== null) setTimeout(function () {
      try { if (window.WORKS && window.WORKS.goTo) window.WORKS.goTo(railIdx); } catch (e) {}
    }, 500);
  }

  /* works-module.js renders its cards once, from its own data, reading
     document.documentElement.lang at that moment. It has no public re-render, so
     the honest options are: it listens for the langchange event above, or we ask
     it to run its own boot again. We do the second, only when the rail is still
     showing the other language, so a module that learns to listen costs nothing. */
  function refreshWorks() {
    var rail = document.querySelector('[data-wk-rail]');
    var W = window.WORKS;
    if (!rail || !W || !W.data || !W.data.length) return;
    var first = W.data[0] || {};
    var want = (lang === 'en' && first.title_en) ? first.title_en : first.title;
    var card = rail.querySelector('.wcard b');
    if (!card || !want) return;
    if (card.textContent.trim() === String(want).trim()) return;   /* already right */

    /* if the module ever grows a way to render itself again, use it instead of
       loading the file a second time */
    if (W.remount && typeof W.remount === 'function') { W.remount(); return; }
    if (W.setLang && typeof W.setLang === 'function') { W.setLang(lang); return; }

    var src = null, scripts = document.querySelectorAll('script[src]');
    for (var i = 0; i < scripts.length; i++) {
      var s = scripts[i].getAttribute('src') || '';
      if (/works-module\.js/.test(s)) { src = s; break; }
    }
    if (!src) return;

    var again = document.createElement('script');
    again.src = src;
    document.body.appendChild(again);
  }

  /* ---------------------------------------------------------- */
  /* things the page adds after load                             */
  /* ---------------------------------------------------------- */

  function translateBubble(b) {
    writing = true;
    toEnglish(b);
    writing = false;
    b.style.visibility = '';
  }

  /* the assistant types its answer a character at a time, so the English can only
     go in once the typing stops. Each bubble is watched on its own, which keeps
     this independent of any other mutation on the page. */
  function watchBubble(b) {
    if (b.__watching) return;
    b.__watching = true;
    b.style.visibility = 'hidden';
    var last = null, stable = 0, ticks = 0;
    var iv = setInterval(function () {
      ticks++;
      var now = b.textContent;
      if (now === last) stable++; else { stable = 0; last = now; }
      if (!b.isConnected) { clearInterval(iv); return; }
      if (stable >= 2 || ticks > 70) {
        clearInterval(iv);
        translateBubble(b);
      }
    }, 90);
  }

  function inBubble(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    return (el && el.closest) ? el.closest('.msg.a') : null;
  }

  function translateNode(n) {
    if (!n) return;
    writing = true;
    if (n.nodeType === 1) toEnglish(n);
    else if (n.nodeType === 3 && AR.test(n.nodeValue || '')) {
      var en = t(n.nodeValue);
      if (en !== n.nodeValue) {
        if (snapText.get(n) !== n.nodeValue) snapText.set(n, n.nodeValue);
        n.nodeValue = en;
      }
    }
    writing = false;
  }

  var obs = null;
  function startObserver() {
    if (!('MutationObserver' in window)) return;
    obs = new MutationObserver(function (records) {
      if (lang !== 'en' || writing) return;
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === 'characterData') {
          var b0 = inBubble(r.target);
          if (b0) continue;                 // the typewriter owns it for now
          translateNode(r.target);
          continue;
        }
        if (r.type === 'attributes') { translateNode(r.target); continue; }
        var added = r.addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          var b = inBubble(n);
          if (b) { watchBubble(b); continue; }
          translateNode(n);
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  /* ---------------------------------------------------------- */
  /* he speaks English too                                       */
  /* ---------------------------------------------------------- */

  var enVoice = null, voiceTried = false;
  function englishVoice() {
    var ss = window.speechSynthesis;
    if (!ss || typeof ss.getVoices !== 'function') return null;
    if (voiceTried && enVoice) return enVoice;
    voiceTried = true;
    var vs = ss.getVoices() || [];
    var best = null, bestScore = -1;
    for (var i = 0; i < vs.length; i++) {
      var v = vs[i];
      if (!/^en([-_]|$)/i.test(v.lang || '') && !/english/i.test(v.name || '')) continue;
      var s = 0;
      if (/en[-_]GB/i.test(v.lang)) s += 12;
      if (/en[-_]US/i.test(v.lang)) s += 10;
      if (/male|daniel|arthur|george|oliver|guy|ryan|alex/i.test(v.name || '')) s += 6;
      if (/female|woman|samantha|victoria|karen|moira|serena|zira|aria|jenny/i.test(v.name || '')) s -= 4;
      if (/neural|natural|enhanced|premium/i.test(v.name || '')) s += 3;
      if (s > bestScore) { bestScore = s; best = v; }
    }
    enVoice = best;
    return enVoice;
  }

  function hookSpeech() {
    var ss = window.speechSynthesis;
    if (!ss || typeof ss.speak !== 'function') return;
    var orig = ss.speak;
    ss.speak = function (u) {
      try {
        if (lang === 'en' && u && typeof u.text === 'string' && AR.test(u.text)) {
          var en = t(u.text);
          if (en && en !== u.text) {
            u.text = en;
            u.lang = 'en-GB';
            var v = englishVoice();
            if (v) u.voice = v;
          }
        }
      } catch (e) {}
      return orig.apply(ss, arguments);
    };
    if (ss.addEventListener) ss.addEventListener('voiceschanged', function () { voiceTried = false; englishVoice(); });
  }

  /* ---------------------------------------------------------- */
  /* English typed into the assistant                            */
  /* ---------------------------------------------------------- */
  /* The assistant matches Egyptian Arabic keywords. When the visitor types
     English, we hand it the Arabic question that means the same thing, and
     then put the visitor's own words back in their bubble. */

  var pendingSay = null;
  function mapQuery(q) {
    var s = (q || '').toLowerCase().trim();
    if (!s) return null;
    for (var k in QMAP) {
      if (!Object.prototype.hasOwnProperty.call(QMAP, k)) continue;
      var words = k.split('|');
      for (var i = 0; i < words.length; i++) {
        if (s.indexOf(words[i]) !== -1) return QMAP[k];
      }
    }
    return null;
  }

  function hookInput() {
    var input = document.getElementById('asstIn');
    var sendBtn = document.getElementById('asstSend');
    if (!input) return;
    function grab() {
      if (lang !== 'en') return;
      var mapped = mapQuery(input.value);
      if (!mapped) { pendingSay = null; return; }
      pendingSay = { from: mapped, to: input.value.trim() };
      input.value = mapped;
    }
    document.addEventListener('click', function (e) {
      if (sendBtn && e.target === sendBtn) grab();
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.target === input && e.key === 'Enter') grab();
    }, true);
    /* the visitor's own words go back into their bubble */
    var put = function () {
      if (!pendingSay) return;
      var list = document.querySelectorAll('#asstLog .msg.u');
      var last = list[list.length - 1];
      if (last && last.textContent.trim() === pendingSay.from) {
        last.textContent = pendingSay.to;
        last.setAttribute('data-i18n-skip', '');
        pendingSay = null;
      }
    };
    if ('MutationObserver' in window) {
      new MutationObserver(put).observe(document.getElementById('asstLog') || document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  /* ---------------------------------------------------------- */
  /* one broken attribute in index.html                          */
  /* ---------------------------------------------------------- */
  /* The first card carries
       data-tag="إعلان كرتوني <bdi dir="ltr">3D</bdi> · 2026"
     A quote inside a quote ends the attribute early, so the browser prints the
     rest of it on the card as text: 3D · 2026">
     This puts the tag back together and removes the leaked text. It only runs
     on the broken shape, so once index.html is fixed it does nothing. */
  function repairMarkup() {
    var cards = document.querySelectorAll('.vcard[data-tag]');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var tag = card.getAttribute('data-tag') || '';
      if (tag.indexOf('<bdi dir=') === -1) continue;
      card.setAttribute('data-tag', 'إعلان كرتوني <bdi dir="ltr">3D</bdi> · 2026');
      var kids = card.childNodes;
      for (var k = kids.length - 1; k >= 0; k--) {
        var n = kids[k];
        if (n.nodeType === 3 && n.nodeValue.indexOf('· 2026">') !== -1) {
          n.nodeValue = n.nodeValue.replace(/3D · 2026">\s*/, '');
        }
      }
    }
  }

  /* ---------------------------------------------------------- */
  /* the control                                                 */
  /* ---------------------------------------------------------- */

  function buildControl() {
    var btn = document.querySelector('.lang');
    if (!btn) return null;
    btn.classList.add('lang-btn');
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.removeAttribute('aria-hidden');
    function go(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      setLang(lang === 'en' ? 'ar' : 'en');
      try { btn.blur(); } catch (err) {}
    }
    btn.addEventListener('click', go);
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') go(e);
    });
    return btn;
  }

  /* ---------------------------------------------------------- */
  /* boot                                                        */
  /* ---------------------------------------------------------- */

  function boot() {
    repairMarkup();
    buildControl();
    hookSpeech();
    hookInput();

    var q = null;
    try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    var want = (q === 'en' || q === 'ar') ? q : null;
    if (!want) { try { want = localStorage.getItem(STORE); } catch (e) {} }

    /* Arabic is the site's own language: it is what you get if nobody asked. */
    if (want === 'en') {
      lang = 'ar';                 // force the switch to run
      setLang('en', q === 'en');
    } else {
      paint();
    }
    startObserver();
    window.__siteLang = {
      get: function () { return lang; },
      set: function (l) { setLang(l); },
      toggle: function () { setLang(lang === 'en' ? 'ar' : 'en'); },
      translate: t
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* the eight head tags a shared link reads follow the page language. The Arabic
   originals are captured once and put back byte for byte, so flipping back to
   Arabic leaves the head exactly as it shipped. */
(function () {
  'use strict';
  var M = window.SITE_EN_META;
  if (!M) return;
  var nodes = {}, orig = {}, k;
  function findTag(key) {
    return document.querySelector('meta[name="' + key + '"]') ||
           document.querySelector('meta[property="' + key + '"]');
  }
  for (k in M) {
    if (!Object.prototype.hasOwnProperty.call(M, k)) continue;
    var el = findTag(k);
    if (!el) continue;
    nodes[k] = el;
    orig[k] = el.getAttribute('content') || '';
  }
  function sync() {
    var en = document.documentElement.lang === 'en';
    for (var key in nodes) {
      var v = en ? M[key] : orig[key];
      if (nodes[key].getAttribute('content') !== v) nodes[key].setAttribute('content', v);
    }
  }
  sync();
  try { new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
  document.addEventListener('click', function () { setTimeout(sync, 0); }, true);
})();
