/* MIKODES platform pages, v6 motion pack (2026-12-08). Load with defer after mk5.js. It needs no page markup.
   data-nomo on an element switches these effects off for it and everything inside it.
     - eyebrows (.x-eye) decode from random letters when they come into view (the hero one on load)
     - section headings (.x-h2, h2.h2 without data-split) rise word by word; section leads (.x-p) blur in
     - tiles (.x-bento > .x-t, .x-frame > .x-x, .x-stats > *) rise in 3D in a stagger, then lean toward a mouse cursor
     - light sheets (.x-sheet) grow to full width as they slide over the dark page (desktop)
     - the console the shard builds (.x-con[data-shatter]) boots each time it lands: scan line, glow, rows, numbers;
       then it leans a little with the cursor
     - the 3D layers ([data-iso]) spread apart as they cross the screen
     - a scroll progress line at the top and a scroll cue in the hero
   Reduced motion: nothing here runs. */
(function () {
  'use strict';
  var html = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function off(el) { return !!(el.closest && el.closest('[data-nomo]')); }
  var GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>';
  var hero = $('.hero');

  /* decode: letters turn into random glyphs and settle from left to right */
  function decode(el, dur, digits) {
    if (el.__dec) return; var nodes = [];
    (function walk(n) {
      Array.prototype.forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) { if (c.textContent.trim()) nodes.push(c); }
        else if (c.nodeType === 1 && c.tagName !== 'I' && c.tagName.toLowerCase() !== 'svg') walk(c);
      });
    })(el);
    if (!nodes.length) return;
    el.__dec = true;
    var fin = nodes.map(function (n) { return n.textContent; }), total = fin.join('').length, t0 = performance.now();
    // the box keeps its size while the glyphs churn (wider glyphs are clipped, nothing around it moves)
    if (!digits) { var r = el.getBoundingClientRect(); el.style.width = r.width + 'px'; el.style.height = r.height + 'px'; el.classList.add('x-dec'); }
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur), done = Math.floor(p * total * 1.08), k = 0;
      nodes.forEach(function (n, i) {
        var s = fin[i], o = '';
        for (var j = 0; j < s.length; j++, k++) {
          var ch = s.charAt(j);
          if (k < done || /[\s·.,:;'’()$%+\-]/.test(ch) || (digits && !/\d/.test(ch))) o += ch;
          else o += digits ? String(Math.floor(Math.random() * 10)) : GL.charAt(Math.floor(Math.random() * GL.length));
        }
        n.textContent = o;
      });
      if (p < 1) { requestAnimationFrame(step); return; }
      nodes.forEach(function (n, i) { n.textContent = fin[i]; });
      el.style.width = ''; el.style.height = ''; el.classList.remove('x-dec'); el.__dec = false;
    })(t0);
  }

  function once(el, fn, margin) {
    if (!('IntersectionObserver' in window)) { fn(el); return; }
    var o = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { o.disconnect(); fn(el); } },
      { rootMargin: margin || '0px 0px -12% 0px' });
    o.observe(el);
  }

  /* masked words, keeping inline elements inside the heading */
  function split(el) {
    var out = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'), i = document.createElement('span');
            w.className = 'w6'; i.textContent = p; w.appendChild(i); frag.appendChild(w); out.push(i);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR' && !n.classList.contains('w6')) walk(n);
      });
    })(el);
    return out;
  }

  /* ---------- no GSAP needed ---------- */
  // scroll progress and the hero's scroll cue
  var prog = document.createElement('div'); prog.className = 'x-prog'; prog.setAttribute('aria-hidden', 'true'); document.body.appendChild(prog);
  var hx = $('.hero.x-hero');
  if (hx) { var cue = document.createElement('div'); cue.className = 'x-cue'; cue.setAttribute('aria-hidden', 'true'); cue.innerHTML = '<i></i><span>Scroll</span>'; hx.appendChild(cue); }
  var tk = false;
  function sc() {
    tk = false; var y = window.scrollY || 0, max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    prog.style.setProperty('--p', Math.min(1, y / max).toFixed(4)); html.classList.toggle('scrolled', y > 40);
  }
  addEventListener('scroll', function () { if (!tk) { tk = true; requestAnimationFrame(sc); } }, { passive: true }); sc();

  // eyebrows
  $$('.x-eye').forEach(function (el) {
    if (off(el)) return;
    if (hero && hero.contains(el)) { setTimeout(function () { decode(el, 950); }, 380); return; }
    once(el, function () { decode(el, 700); });
  });

  // the console the shard builds: boot each time it lands, lean with the cursor
  var con = $('.x-con[data-shatter]');
  if (con && !off(con)) {
    $$('.x-tr:not(.th)', con).forEach(function (r, i) { r.style.setProperty('--k6', i % 12); });
    var bootT = 0;
    var boot = function () {
      con.classList.remove('boot'); void con.offsetWidth; con.classList.add('boot');
      $$('.x-kpi b', con).forEach(function (b) { decode(b, 700, true); });
      clearTimeout(bootT); bootT = setTimeout(function () { con.classList.remove('boot'); }, 1900);
    };
    var was = con.classList.contains('on');
    new MutationObserver(function () {
      var on = con.classList.contains('on');
      if (on && !was) setTimeout(boot, 120);
      was = on;
    }).observe(con, { attributes: true, attributeFilter: ['class'] });
    // no shatter (no WebGL, ?noshatter): boot once when it comes into view
    once(con, function () { setTimeout(function () { if (!html.classList.contains('shatter')) boot(); }, 350); }, '0px 0px -30% 0px');
    if (fine) {
      var stage = con.closest('.x-shot') || con.parentNode, tx = 0, ty = 0, lx = 0, ly = 0, raf = 0;
      con.style.transformOrigin = '50% 50%';
      var tick = function () {
        raf = 0;
        var ok = con.classList.contains('on') || !html.classList.contains('shatter'), gx = ok ? tx : 0, gy = ok ? ty : 0;
        lx += (gx - lx) * .1; ly += (gy - ly) * .1;
        con.style.transform = Math.abs(lx) + Math.abs(ly) < .001 ? '' : 'perspective(2400px) rotateX(' + (-ly * 2).toFixed(3) + 'deg) rotateY(' + (lx * 2.6).toFixed(3) + 'deg)';
        if (Math.abs(gx - lx) + Math.abs(gy - ly) > .002) raf = requestAnimationFrame(tick);
      };
      stage.addEventListener('pointermove', function (e) {
        var r = con.getBoundingClientRect();
        tx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)); ty = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1));
        if (!raf) raf = requestAnimationFrame(tick);
      }, { passive: true });
      stage.addEventListener('pointerleave', function () { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(tick); });
      new MutationObserver(function () { if (!con.classList.contains('on') && !raf) { tx = 0; ty = 0; raf = requestAnimationFrame(tick); } })
        .observe(con, { attributes: true, attributeFilter: ['class'] });
    }
  }

  // tiles lean toward a mouse cursor once they have risen in
  if (fine) {
    var cur = null;
    document.addEventListener('pointermove', function (e) {
      var t = e.target.closest ? e.target.closest('.x-tilt') : null;
      if (t !== cur) { if (cur) { cur.classList.remove('tilting'); cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); } cur = t; }
      if (!t) return;
      var r = t.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width * 2 - 1, ny = (e.clientY - r.top) / r.height * 2 - 1;
      var k = Math.min(1, 560 / Math.max(r.width, r.height));
      t.classList.add('tilting'); t.style.setProperty('--rx', (-ny * 4 * k).toFixed(2) + 'deg'); t.style.setProperty('--ry', (nx * 5 * k).toFixed(2) + 'deg');
    }, { passive: true });
  }

  /* ---------- GSAP (after mk.js has set up its own motion) ---------- */
  function go() {
    var G = window.gsap, ST = window.ScrollTrigger; if (!G || !ST) return;
    G.registerPlugin(ST);

    // hero eyebrow fades in with the rest of the hero intro
    if (hero) $$('.x-eye', hero).forEach(function (el) { if (!off(el)) G.from(el, { y: 16, opacity: 0, duration: 1, ease: 'expo.out', delay: .3 }); });

    // headings rise word by word
    $$('.x-h2:not([data-split]), h2.h2:not([data-split])').forEach(function (h) {
      if (off(h) || (hero && hero.contains(h)) || h.closest('[data-bright]')) return;
      G.from(split(h), { yPercent: 118, rotate: 4, duration: 1.05, ease: 'expo.out', stagger: .05, scrollTrigger: { trigger: h, start: 'top 90%', once: true } });
    });

    // section leads blur in
    $$('.x-p').forEach(function (p) {
      if (off(p) || p.closest('[data-r]') || p.closest('.x-t,.x-x,.x-con') || (hero && hero.contains(p))) return;
      G.from(p, { y: 18, opacity: 0, filter: 'blur(8px)', duration: .95, ease: 'power3.out', clearProps: 'filter',
        scrollTrigger: { trigger: p, start: 'top 92%', once: true } });
    });

    // tiles: take over from the plain fade-up (data-r) so nothing animates twice, then rise in 3D
    var tiles = $$('.x-bento > .x-t, .x-frame > .x-x, .x-stats > *').filter(function (el) { return !off(el); });
    tiles.forEach(function (el) {
      G.getTweensOf(el).forEach(function (t) { var tg = t.targets(); if (t.scrollTrigger) t.scrollTrigger.kill(); t.kill(); G.set(tg, { clearProps: 'opacity,transform' }); });
    });
    if (tiles.length) {
      G.set(tiles, { opacity: 0 });
      ST.batch(tiles, {
        start: 'top 94%', once: true,
        onEnter: function (b) {
          G.fromTo(b, { y: 70, rotateX: 13, scale: .95, opacity: 0, transformPerspective: 1100, transformOrigin: '50% 100%' },
            { y: 0, rotateX: 0, scale: 1, opacity: 1, duration: .95, ease: 'expo.out', stagger: .075, overwrite: true,
              onComplete: function () { G.set(b, { clearProps: 'transform,opacity' }); b.forEach(function (el) { el.classList.add('x-tilt'); }); } });
        }
      });
    }

    // light sheets grow to full width as they slide over the dark page
    G.matchMedia().add('(min-width: 901px)', function () {
      $$('.x-sheet').forEach(function (s) {
        if (off(s)) return;
        G.fromTo(s, { scale: .935, y: 36 }, { scale: 1, y: 0, ease: 'none', transformOrigin: '50% 0%', scrollTrigger: { trigger: s, start: 'top bottom', end: 'top 28%', scrub: .6 } });
      });
    });

    // 3D layers spread apart as they cross the screen
    $$('[data-iso]').forEach(function (el) {
      if (off(el)) return;
      ST.create({ trigger: el, start: 'top bottom', end: 'center 40%', scrub: .5, onUpdate: function (s) { el.style.setProperty('--sp', s.progress.toFixed(3)); } });
    });

    ST.refresh();
  }
  var tries = 0;
  (function wait() {
    if ((window.MK && window.MK.motion) || tries > 80) { go(); return; }
    tries++; setTimeout(wait, 50);
  })();
})();
