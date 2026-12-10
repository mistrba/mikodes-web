/* MIKODES platform pages, v5 hooks (2026-12-08). Load with defer after mk.js. Each hook is opt-in by attribute.
     data-spot            a grid: the tile under the cursor lights up (.x-t, .x-x)
     data-iso="A,B,C"     builds 3D wireframe layers with a numbered legend (bottom layer first)
     data-spark="3,5,4"   draws a sparkline into an <svg viewBox="0 0 120 34">; data-c="var(--bad)" for a falling one
     data-tick="47"       a sample number that drifts (data-tick-r range, data-pre, data-suf). Sample data only.
     data-cycle="A|B"     text that changes every few seconds; data-cycle-c="run|ok" swaps classes with it
     data-tabs            a block with buttons[data-tab] and [data-pane] panels
     data-lines           children appear one by one when the block comes into view
     data-rise            a console that tilts up into place as you scroll (GSAP)
   It also sets html.onpaper while the top bar sits over a light sheet (.x-sheet). */
(function () {
  'use strict';
  var html = document.documentElement;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var io = ('IntersectionObserver' in window) && !RM ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' }) : null;
  function watch(el) { if (io) io.observe(el); else el.classList.add('on'); }

  /* spotlight */
  $$('[data-spot]').forEach(function (g) {
    g.addEventListener('pointermove', function (e) {
      var t = e.target.closest ? e.target.closest('.x-t,.x-x') : null; if (!t || !g.contains(t)) return;
      var r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  });

  /* sparklines */
  var sid = 0;
  $$('svg[data-spark]').forEach(function (s) {
    var v = s.getAttribute('data-spark').split(',').map(Number).filter(function (x) { return !isNaN(x); }), n = v.length; if (n < 2) return;
    var vb = (s.getAttribute('viewBox') || '0 0 120 34').split(/[\s,]+/).map(Number), W = vb[2] || 120, H = vb[3] || 34;
    var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), rg = (mx - mn) || 1;
    var pts = v.map(function (y, i) { return [(i / (n - 1)) * W, H - 3 - ((y - mn) / rg) * (H - 6)]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var id = 'xsg' + (++sid);
    s.setAttribute('viewBox', '0 0 ' + W + ' ' + H); s.setAttribute('aria-hidden', 'true');
    if (s.getAttribute('data-c')) s.style.color = s.getAttribute('data-c');
    s.innerHTML = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' +
      '<path class="ar" d="' + d + ' L' + W + ' ' + H + ' L0 ' + H + 'Z" fill="url(#' + id + ')"/>' +
      '<path class="ln" d="' + d + '" pathLength="1"/>' +
      '<circle class="dt" cx="' + pts[n - 1][0].toFixed(1) + '" cy="' + pts[n - 1][1].toFixed(1) + '" r="2.4"/>';
    watch(s);
  });

  /* sample numbers that drift */
  if (!RM) $$('[data-tick]').forEach(function (el) {
    var raw = el.getAttribute('data-tick'), base = parseFloat(raw), r = parseFloat(el.getAttribute('data-tick-r') || '2');
    var dec = (raw.split('.')[1] || '').length, pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
    if (isNaN(base)) return;
    setInterval(function () {
      if (document.hidden) return;
      var v = base + (Math.random() * 2 - 1) * r;
      el.textContent = pre + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    }, 2400 + Math.random() * 2200);
  });

  /* statuses that move on */
  if (!RM) $$('[data-cycle]').forEach(function (el) {
    var t = el.getAttribute('data-cycle').split('|'), c = (el.getAttribute('data-cycle-c') || '').split('|'), i = 0;
    if (t.length < 2) return;
    setInterval(function () {
      if (document.hidden) return;
      i = (i + 1) % t.length; el.textContent = t[i];
      if (c.length === t.length) { c.forEach(function (k) { if (k) el.classList.remove(k); }); if (c[i]) el.classList.add(c[i]); }
    }, parseInt(el.getAttribute('data-cycle-ms') || '3400', 10) + Math.random() * 1200);
  });

  /* tabs */
  $$('[data-tabs]').forEach(function (b) {
    var tabs = $$('[data-tab]', b), panes = $$('[data-pane]', b);
    function show(k) {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', t.getAttribute('data-tab') === k ? 'true' : 'false'); });
      panes.forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== k; });
    }
    tabs.forEach(function (t) { t.setAttribute('role', 'tab'); t.addEventListener('click', function () { show(t.getAttribute('data-tab')); }); });
    var first = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0];
    if (first) show(first.getAttribute('data-tab'));
  });

  /* lines one by one */
  $$('[data-lines]').forEach(function (b) { Array.prototype.forEach.call(b.children, function (c, i) { c.style.setProperty('--k', i); }); watch(b); });

  /* 3D wireframe layers */
  $$('[data-iso]').forEach(function (el) {
    var L = el.getAttribute('data-iso').split(',').map(function (s) { return s.trim(); }).filter(Boolean), n = L.length; if (!n) return;
    el.classList.add('x-iso');
    var v = document.createElement('div'); v.className = 'x-iso-v'; v.setAttribute('aria-hidden', 'true');
    var s = document.createElement('div'); s.className = 'x-iso-s';
    L.forEach(function (_, i) { var p = document.createElement('i'); p.className = 'x-iso-p'; p.style.setProperty('--i', i); s.appendChild(p); });
    v.appendChild(s);
    var ol = document.createElement('ol'); ol.className = 'x-iso-l';
    L.forEach(function (t, i) {
      var li = document.createElement('li'); li.textContent = t;
      li.addEventListener('pointerenter', function () { s.children[i].classList.add('hi'); el.classList.add('hov'); });
      li.addEventListener('pointerleave', function () { s.children[i].classList.remove('hi'); el.classList.remove('hov'); });
      ol.appendChild(li);
    });
    el.appendChild(v); el.appendChild(ol); watch(el);
  });

  /* top bar over paper */
  var sheets = $$('.x-sheet'), ticking = false;
  function paper() {
    ticking = false; var on = false;
    for (var i = 0; i < sheets.length; i++) { var r = sheets[i].getBoundingClientRect(); if (r.top <= 40 && r.bottom >= 40) { on = true; break; } }
    html.classList.toggle('onpaper', on && html.getAttribute('data-sheet') !== 'dark'); // v7: dark sheets keep the dark bar
  }
  if (sheets.length) {
    addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(paper); } }, { passive: true });
    addEventListener('resize', paper); paper();
  }

  /* consoles tilt up into place */
  function rise() {
    var G = window.gsap, ST = window.ScrollTrigger; if (!G || !ST || RM) return;
    $$('[data-rise]:not([data-shatter])').forEach(function (el) {
      G.fromTo(el, { rotateX: 20, y: 70, scale: .93, transformPerspective: 1800, transformOrigin: '50% 0%' },
        { rotateX: 0, y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 28%', scrub: .7 } });
    });
    ST.refresh();
  }
  if (document.readyState === 'complete') rise(); else addEventListener('load', rise);
})();
