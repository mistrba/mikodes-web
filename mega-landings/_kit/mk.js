/* MIKODES platform pages kit: chrome, motion and the FAQ-only "Ask" panel.
   Needs (defer): gsap 3.12.5 + ScrollTrigger, lenis 1.1.13. Works without them (everything stays visible).
   Hooks used in the pages:
     [data-split]        heading: masked word reveal on scroll (hero headings play on load)
     [data-r]            fade-up on scroll; [data-r="kids"] staggers the element's children
     [data-tilt]         3D tilt-in, scrubbed (wrap it in .stage3d)
     [data-par="0.12"]   parallax (fraction of the viewport)
     [data-count="2000"] count up once (data-suffix="+", data-sep=",")
     [data-bright]       words brighten as you scroll through
     [data-steps]        steps + terminal: pinned and scrubbed on desktop, timed on mobile
     [data-roll]         letter roll on hover (buttons)
     [data-cur="Label"]  dot cursor grows and shows the label
     [data-ask]          opens the Ask panel; [data-menu] opens the menu
*/
(function () {
  'use strict';
  var html = document.documentElement;
  html.classList.add('js');
  /* v7: dark graphite sheets are the default (data-sheet="dark" in the page); ?sheet=paper shows the v5 light sheets to compare */
  if (/[?&]sheet=paper\b/.test(location.search)) html.setAttribute('data-sheet', 'paper');
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (RM) html.classList.add('rm');
  var fine = matchMedia('(pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  /* file:// has no directory index: make relative "../chain/" links open index.html */
  if (location.protocol === 'file:') {
    $$('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (/^[^:#?]*\/(#.*)?$/.test(h)) a.setAttribute('href', h.replace(/\/(#.*)?$/, '/index.html$1'));
    });
  }

  /* ---------- page veil: fade in, fade out to sibling pages ---------- */
  function ready() { html.classList.add('ready'); }
  if (document.readyState !== 'loading') requestAnimationFrame(ready); else document.addEventListener('DOMContentLoaded', function () { requestAnimationFrame(ready); });
  setTimeout(ready, 1500);
  addEventListener('pageshow', function (e) { if (e.persisted) { html.classList.remove('leaving'); ready(); } });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(href)) return;
    var url; try { url = new URL(href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin && location.protocol !== 'file:') return;
    if (url.pathname === location.pathname && url.hash) return;
    if (RM) return;
    e.preventDefault(); html.classList.add('leaving');
    setTimeout(function () { location.href = url.href; }, 430);
  });

  /* ---------- split text into masked words ---------- */
  function splitWords(el) {
    if (el.__split) return el.__split; var out = [];
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            var i = document.createElement('span'); i.className = 'wi'; i.textContent = p;
            w.appendChild(i); frag.appendChild(w); out.push(i);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR' && !n.classList.contains('w')) walk(n);
      });
    })(el);
    el.__split = out; return out;
  }
  $$('[data-split],[data-bright]').forEach(splitWords);

  /* ---------- letter roll ---------- */
  $$('[data-roll]').forEach(function (el) {
    var t = el.querySelector('.t') || el; if (t.querySelector('.rl')) return;
    var txt = t.textContent.trim(); if (!txt) return;
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', txt);
    var rl = document.createElement('span'); rl.className = 'rl'; rl.setAttribute('aria-hidden', 'true');
    txt.split('').forEach(function (ch, i) {
      var c = document.createElement('span'); c.className = 'c'; c.style.setProperty('--i', i);
      var s = document.createElement('span'); s.textContent = ch === ' ' ? ' ' : ch; c.appendChild(s); rl.appendChild(c);
    });
    t.textContent = ''; t.appendChild(rl);
  });

  /* ---------- nav background, scroll thumb ---------- */
  var thumb = $('.thumb i');
  function onScroll() {
    var y = window.scrollY || 0;
    html.classList.toggle('navbg', y > 40);
    html.classList.toggle('pasthero', y > innerHeight * .55);
    if (thumb) {
      var max = Math.max(1, document.documentElement.scrollHeight - innerHeight), tr = thumb.parentNode.clientHeight, th = thumb.clientHeight;
      thumb.style.transform = 'translateY(' + ((tr - th) * Math.min(1, y / max)) + 'px)';
    }
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- menu ---------- */
  var mnav = $('.mnav'), mbtn = $('[data-menu]');
  function menu(open) {
    if (!mnav || !mbtn) return;
    if (open === undefined) open = !mnav.classList.contains('open');
    mnav.classList.toggle('open', open); mbtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { ask(false); var f = mnav.querySelector('a'); f && f.focus({ preventScroll: true }); }
    if (MK.lenis) open ? MK.lenis.stop() : MK.lenis.start();
  }
  mbtn && mbtn.addEventListener('click', function () { menu(); });
  mnav && mnav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });

  /* ---------- Ask: answers only from this page's FAQ ---------- */
  var askEl = $('.ask'), askBtns = $$('[data-ask]'), askBtn = askBtns[0]; // v7: one in the top bar (desktop), one in the dock (phone)
  var faq = $$('.faq details').map(function (d) {
    var q = d.querySelector('summary').textContent.trim(), a = d.querySelector('.a');
    return { q: q, html: a ? a.innerHTML.trim() : '', text: (q + ' ' + (a ? a.textContent : '')).toLowerCase() };
  });
  var STOP = 'a an the and or of to in on for is are be it its this that do does i we you your my our me us with can will what how who when where which why there their at as by from not no yes if so'.split(' ');
  var SYN = { cost: 'price', costs: 'price', pricing: 'price', prices: 'price', pay: 'price', paid: 'price', money: 'price', eur: 'price', euro: 'price', subscription: 'price', monthly: 'price', plan: 'price', plans: 'price',
    install: 'setup', installs: 'setup', installed: 'setup', host: 'hosting', server: 'hosting', servers: 'hosting', hosted: 'hosting', key: 'keys', wallet: 'keys', custody: 'keys', custodial: 'keys',
    launch: 'when', release: 'when', ready: 'when', available: 'when', ai: 'claude', model: 'claude', models: 'claude', code: 'own', source: 'own', owns: 'own', ownership: 'own' };
  function toks(s) { return s.toLowerCase().replace(/[^a-z0-9áäčďéíĺľňóôŕšťúýž€ ]+/g, ' ').split(/\s+/).filter(function (w) { return w && w.length > 1 && STOP.indexOf(w) < 0; }).map(function (w) { return SYN[w] || w; }); }
  faq.forEach(function (f) { f.qt = toks(f.q); f.at = toks(f.text); });
  function answer(q) {
    var qt = toks(q), best = null, bs = 0;
    faq.forEach(function (f) {
      var s = 0; qt.forEach(function (w) { if (f.qt.indexOf(w) >= 0) s += 3; else if (f.at.indexOf(w) >= 0) s += 1; });
      if (s > bs) { bs = s; best = f; }
    });
    return bs >= 3 ? best : null;
  }
  var log = askEl && askEl.querySelector('.ask-log'), inp = askEl && askEl.querySelector('input'), sg = askEl && askEl.querySelector('.ask-sg');
  function say(cls, h) { var m = document.createElement('div'); m.className = 'm ' + cls; m.innerHTML = h; log.appendChild(m); log.scrollTop = log.scrollHeight; }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function respond(q) {
    if (!q.trim()) return; say('q', esc(q));
    var f = answer(q), mail = (askEl.getAttribute('data-mail') || 'mikodes.team@gmail.com');
    setTimeout(function () {
      say('r', f ? f.html : 'I only answer from this page, and I did not find that here. Write to <a href="mailto:' + mail + '">' + mail + '</a> and a person will reply.');
    }, 380);
  }
  if (askEl && log) {
    if (sg) faq.slice(0, 3).forEach(function (f) { var b = document.createElement('button'); b.type = 'button'; b.textContent = f.q; b.addEventListener('click', function () { respond(f.q); }); sg.appendChild(b); });
    askEl.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); respond(inp.value); inp.value = ''; });
    askEl.querySelector('.ask-x').addEventListener('click', function () { ask(false); });
  }
  function ask(open) {
    if (!askEl || !askBtn) return;
    if (open === undefined) open = !askEl.classList.contains('open');
    askEl.classList.toggle('open', open); askBtns.forEach(function (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); });
    if (open) { menu(false); setTimeout(function () { inp && inp.focus({ preventScroll: true }); }, 60); }
  }
  askBtns.forEach(function (b) { b.addEventListener('click', function () { ask(); }); });
  $$('[data-open-ask]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); ask(true); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { menu(false); ask(false); } });

  /* ---------- dot cursor + magnetic buttons ---------- */
  var cur = $('.cur');
  if (cur && fine && !RM) {
    var ci = cur.querySelector('b'), cx = 0, cy = 0, tx = 0, ty = 0;
    addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; html.classList.add('moved'); }, { passive: true });
    (function loop() { cx += (tx - cx) * .22; cy += (ty - cy) * .22; cur.style.transform = 'translate(' + cx + 'px,' + cy + 'px)'; requestAnimationFrame(loop); })();
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest && e.target.closest('[data-cur]');
      cur.classList.toggle('big', !!t); if (t && ci) ci.textContent = t.getAttribute('data-cur');
    });
    $$('.btn,.dk-cta').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.translate = ((e.clientX - r.left - r.width / 2) * .18) + 'px ' + ((e.clientY - r.top - r.height / 2) * .28) + 'px'; });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
  }

  /* ---------- steps fallback (no GSAP / mobile / reduced motion) ---------- */
  function stepsTimed(sec) {
    var lis = $$('.ls li', sec), ps = $$('.term-b p', sec), done = false;
    var io = new IntersectionObserver(function (es) {
      if (done || !es[0].isIntersecting) return; done = true; io.disconnect();
      var i = 0, tot = ps.length;
      (function tick() {
        if (i < tot) { ps[i].classList.add('on'); var k = Math.min(lis.length - 1, Math.floor(i / Math.max(1, tot / lis.length))); lis.forEach(function (l, j) { l.classList.toggle('on', j <= k); }); i++; setTimeout(tick, RM ? 0 : 420); }
        else lis.forEach(function (l) { l.classList.add('on'); });
      })();
    }, { threshold: .3 });
    io.observe(sec);
  }

  /* ---------- motion (GSAP + Lenis) ---------- */
  var MK = window.MK = { lenis: null, vel: 0 };
  function noMotion() {
    $$('[data-steps]').forEach(stepsTimed);
    $$('[data-count]').forEach(function (el) { el.textContent = fmt(+el.getAttribute('data-count'), el); });
    $$('[data-bright] .wi').forEach(function (w) { w.style.color = 'var(--ink)'; });
  }
  function fmt(n, el) { var s = String(Math.round(n)); if (el.getAttribute('data-sep') !== null) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, el.getAttribute('data-sep') || ','); return s + (el.getAttribute('data-suffix') || ''); }

  function motion() {
    var G = window.gsap, ST = window.ScrollTrigger;
    if (!G || !ST || RM) { noMotion(); return; }
    G.registerPlugin(ST);
    if (window.Lenis) {
      var lenis = new window.Lenis({ lerp: .07, smoothWheel: true, wheelMultiplier: .95 });
      MK.lenis = window.__lenis = lenis;
      lenis.on('scroll', function (e) { MK.vel = e.velocity || 0; ST.update(); onScroll(); });
      G.ticker.add(function (t) { lenis.raf(t * 1000); }); G.ticker.lagSmoothing(0);
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
        var id = a.getAttribute('href'); if (id.length < 2) { e.preventDefault(); lenis.scrollTo(0, { duration: 1.6 }); return; }
        var t = document.querySelector(id); if (!t) return; e.preventDefault(); lenis.scrollTo(t, { offset: -10, duration: 1.6 });
      });
    }
    var visible = document.visibilityState === 'visible';

    // hero intro (skipped when the tab loads hidden, so nothing waits on a paused clock)
    var hero = $('.hero');
    if (hero && visible) {
      var tl = G.timeline({ delay: .25, defaults: { ease: 'expo.out' } });
      var add = function (els, from, at) { if (els.length) tl.from(els, from, at); }; // empty targets only make GSAP warn
      var hw = []; $$('[data-split]', hero).forEach(function (h) { hw = hw.concat(splitWords(h)); });
      add($$('.chip,.label', hero), { y: 18, opacity: 0, duration: 1, stagger: .08 }, 0);
      add(hw, { yPercent: 112, duration: 1.3, stagger: .055 }, .1);
      add($$('.lead,.btns,.hero-foot', hero), { y: 26, opacity: 0, duration: 1.2, stagger: .1 }, .55);
    }
    // headings
    $$('[data-split]').forEach(function (h) {
      if (hero && hero.contains(h)) return;
      G.from(splitWords(h), { yPercent: 112, duration: 1.25, ease: 'expo.out', stagger: .045, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    });
    // fade-ups
    $$('[data-r]').forEach(function (el) {
      if (hero && hero.contains(el)) return;
      var kids = el.getAttribute('data-r') === 'kids';
      G.from(kids ? el.children : el, { y: 46, opacity: 0, duration: 1.15, ease: 'power3.out', stagger: kids ? .09 : 0, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    // 3D tilt-in
    $$('[data-tilt]').forEach(function (el) {
      G.fromTo(el, { rotateX: 26, y: 120, scale: .86, opacity: .35 }, { rotateX: 0, y: 0, scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 28%', scrub: 1.2 } });
    });
    // parallax
    $$('[data-par]').forEach(function (el) {
      var f = parseFloat(el.getAttribute('data-par')) || .1;
      G.fromTo(el, { y: innerHeight * f }, { y: -innerHeight * f, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // counters
    $$('[data-count]').forEach(function (el) {
      var o = { v: 0 }, n = +el.getAttribute('data-count'); el.textContent = fmt(0, el);
      G.to(o, { v: n, duration: 2.2, ease: 'power3.out', onUpdate: function () { el.textContent = fmt(o.v, el); }, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
    });
    // word brightness
    $$('[data-bright]').forEach(function (el) {
      var ws = splitWords(el);
      // v5: brighten to this block's own ink, so it also works on the light .x-sheet chapters
      var ink = (getComputedStyle(el).getPropertyValue('--ink') || '').trim() || '#F1F0FA';
      G.to(ws, { color: ink, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
    });
    // steps + terminal
    var mm = G.matchMedia();
    mm.add('(min-width: 901px)', function () {
      $$('[data-steps]').forEach(function (sec) {
        var lis = $$('.ls li', sec), ps = $$('.term-b p', sec), pin = sec.querySelector('[data-pin]') || sec;
        ST.create({ trigger: pin, start: 'center center', end: '+=' + Math.round(innerHeight * 1.5), pin: true, scrub: true, anticipatePin: 1,
          onUpdate: function (s) {
            var p = s.progress, k = Math.min(lis.length - 1, Math.floor(p * lis.length * .999));
            lis.forEach(function (l, j) { l.classList.toggle('on', j <= k); });
            var n = Math.round(p * ps.length * 1.05); ps.forEach(function (q, j) { q.classList.toggle('on', j < n); });
          } });
      });
    });
    mm.add('(max-width: 900px)', function () { $$('[data-steps]').forEach(stepsTimed); });
    addEventListener('load', function () { ST.refresh(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
    MK.motion = true; // mk6.js waits for this before it takes over the tiles
  }
  var tries = 0;
  (function waitLibs() {
    if ((window.gsap && window.ScrollTrigger) || RM || tries > 60) { motion(); return; }
    tries++; setTimeout(waitLibs, 50);
  })();
})();

/* v11 (owner 2026-12-09): the home's nav on every subpage. After the first scroll the bar folds into a logo pill + a Menu/Get started pill; the Menu panel lists this platform's pages and the three platforms */
(function () {
  var nav = document.querySelector('header.nav'), act = nav && nav.querySelector('.nact');
  if (!nav || !act || document.querySelector('.nmenu')) return;
  var html = document.documentElement, here = location.pathname.split('/').pop() || 'index.html';
  var b = document.createElement('button'); b.className = 'nmenu'; b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'npanel'); b.setAttribute('aria-label', 'Open the menu');
  b.innerHTML = '<span class="nm-i" aria-hidden="true"><i></i><i></i><i></i></span><span>Menu</span>';
  act.insertBefore(b, act.querySelector('.ncta'));
  var seen = {}, pages = [];
  Array.prototype.forEach.call(document.querySelectorAll('footer a[href], .mnav a[href]'), function (a) {
    var h = a.getAttribute('href'); if (!h || /^(https?:|mailto:|#|\.\.\/)/.test(h) || h.indexOf('/') > -1 && h.indexOf('../') !== 0 && !/^[\w-]+\.html$/.test(h)) return;
    if (!/^[\w-]+\.html$/.test(h) || seen[h]) return; seen[h] = 1;
    var t = (a.textContent || '').trim().replace(/^(Chain|Connect|Agent)\s+/, ''); if (!t || t.length > 24) return; pages.push([h, t.charAt(0).toUpperCase() + t.slice(1)]);
  });
  var plats = [['chain', 'Chain', 'Crypto wallet', '#FFC24D'], ['connect', 'Connect', 'Online store', '#A48CFF'], ['agent', 'Agent', 'AI agents', '#00B8FF']];
  var inPlat = /\/(chain|connect|agent|dashboard)\//.test(location.pathname), pre = inPlat ? '../' : '', cur = (location.pathname.match(/\/(chain|connect|agent|dashboard)\//) || [])[1];
  var p = document.createElement('div'); p.className = 'npanel'; p.id = 'npanel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Menu');
  var s = '<nav class="np-l" aria-label="Pages">';
  pages.slice(0, 7).forEach(function (x, i) { s += '<a href="' + x[0] + '" style="--i:' + i + '"' + (x[0] === here ? ' aria-current="page"' : '') + '>' + x[1] + '</a>'; });
  s += '</nav><p class="np-h" style="--i:7">The three platforms</p><div class="np-p" style="--i:8">';
  plats.forEach(function (x) { s += '<a href="' + pre + x[0] + '/index.html" style="--c:' + x[3] + '"' + (cur === x[0] ? ' aria-current="true"' : '') + '><i></i>' + x[1] + '<small>' + x[2] + '</small></a>'; });
  s += '</div><a class="np-l-dash" href="' + pre + 'dashboard/index.html" style="--i:9;display:flex;justify-content:space-between;margin-top:6px;padding:14px 16px;border-radius:18px;background:rgba(244,244,245,.04);border:1px solid rgba(241,240,250,.08);font:500 15px var(--sans);color:var(--ink)">MIKODES Dashboard<span style="color:var(--dim)">&rarr;</span></a>';
  p.innerHTML = s; document.body.appendChild(p);
  var navc = null, setP = function (o) { p.classList.toggle('open', o); b.setAttribute('aria-expanded', o); b.setAttribute('aria-label', o ? 'Close the menu' : 'Open the menu'); };
  var chk = function () { var c = scrollY > Math.min(160, innerHeight * .22); if (c !== navc) { navc = c; html.classList.toggle('navc', c); if (!c) setP(false); } };
  b.addEventListener('click', function (e) { e.stopPropagation(); setP(!p.classList.contains('open')); });
  addEventListener('click', function (e) { if (p.classList.contains('open') && !p.contains(e.target)) setP(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && p.classList.contains('open')) { setP(false); b.focus(); } });
  addEventListener('scroll', chk, { passive: true }); chk();
})();
