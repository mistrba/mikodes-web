/* MIKODES platform pages, v8 depth pack (2026-12-08, "menej textu, viac 3D"). Load with defer after mk6.js.
   Transform / opacity only, all off under prefers-reduced-motion, all optional (missing markup = skipped):
     - the dark kit band (.x-frame) lies back like a table and stands up as it scrolls in (scrubbed)
     - the console (.x-con) and the code card (.x-code) tilt in from depth as they arrive
     - "Tell your Claude": the plain result (.x-res) writes itself in, word by word, on every request
     - the who-holds-what table (.hold) and FAQ rows flip in from below, one by one
     - the closing headline grows out of the dark as the end comes up
   Needs gsap + ScrollTrigger (loaded by the page); without them nothing happens. */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function go() {
    var G = window.gsap, ST = window.ScrollTrigger; if (!G || !ST) return;
    G.registerPlugin(ST);
    var desk = matchMedia('(min-width: 901px)').matches;

    /* 1. kit band: a table that stands up */
    $$('.x-frame').forEach(function (fr) {
      G.fromTo(fr, { rotateX: desk ? 28 : 14, scale: .9, y: 60, transformPerspective: 1800, transformOrigin: '50% 0%' },
        { rotateX: 0, scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: fr, start: 'top 98%', end: 'top 30%', scrub: 1 } });
    });

    /* 2. code card: swings in from the side, in depth */
    $$('.x-split .x-code').forEach(function (c) {
      G.fromTo(c, { rotateY: desk ? -24 : 0, rotateX: 8, z: -160, autoAlpha: .2, transformPerspective: 1600, transformOrigin: '100% 50%' },
        { rotateY: 0, rotateX: 0, z: 0, autoAlpha: 1, ease: 'none', scrollTrigger: { trigger: c, start: 'top 95%', end: 'top 45%', scrub: 1 } });
    });

    /* 3. the plain result writes itself in */
    function words(el) {
      if (!el.__w) {
        el.__w = true; var parts = el.textContent.split(/(\s+)/); el.textContent = '';
        parts.forEach(function (w) { if (!w) return; if (/^\s+$/.test(w)) { el.appendChild(document.createTextNode(w)); return; } var sp = document.createElement('span'); sp.className = 'x-w'; sp.textContent = w; el.appendChild(sp); });
      }
      return $$('.x-w', el);
    }
    function play() {
      var r = $$('.x-res').filter(function (e) { return !e.hidden; }); if (!r.length) return;
      r.forEach(function (el) {
        G.fromTo(words(el), { autoAlpha: 0, y: 18, rotateX: -60, filter: 'blur(6px)', transformPerspective: 600, transformOrigin: '50% 100%' },
          { autoAlpha: 1, y: 0, rotateX: 0, filter: 'blur(0px)', duration: .7, ease: 'expo.out', stagger: .045, overwrite: true, clearProps: 'filter' });
      });
    }
    $$('[data-tab]').forEach(function (t) { t.addEventListener('click', function () { setTimeout(play, 0); }); });
    var first = $('.x-res'); if (first) ST.create({ trigger: first, start: 'top 80%', once: true, onEnter: play });

    /* 4. rows flip in */
    function flip(sel, trig) {
      var els = $$(sel); if (!els.length) return;
      G.set(els, { transformPerspective: 900, transformOrigin: '50% 0%' });
      G.from(els, { rotateX: -75, autoAlpha: 0, y: 24, duration: .9, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: trig || els[0], start: 'top 85%' } });
    }
    flip('.hold tbody tr', '.hold');
    $$('.faq').forEach(function (f) { flip('.faq details', f); });

    /* 5. the closing headline grows out of the dark */
    var end = $('section.end h2');
    if (end) G.fromTo(end, { scale: .82, z: -200, transformPerspective: 1200 }, { scale: 1, z: 0, ease: 'none', scrollTrigger: { trigger: 'section.end', start: 'top bottom', end: 'top 25%', scrub: 1 } });

    ST.refresh();
  }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
