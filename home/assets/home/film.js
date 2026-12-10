/* MIKODES home, round N2 (story + motion layer; built on round K): the DOM side of the film, calm and slow. GSAP + ScrollTrigger + Lenis.
   The M, the worlds and the ring live in assets/home/gl.js (one persistent WebGL scene).
   Here: loader, masked type reveals, scroll-typed terminal, the card-expand intro, section reveals,
   magnetic buttons, the label cursor, nav, and the three toys. */
(() => {
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const fine = matchMedia('(pointer:fine)').matches;
const G = window.gsap, ST = window.ScrollTrigger;
const hasG = !!(G && ST);
const film = hasG && !reduce;
if (hasG) { G.registerPlugin(ST); ST.config({ ignoreMobileResize: true }); }
if (!film) html.classList.add('rm');
const mob = () => innerWidth <= 760;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const map = (v, a, b) => clamp((v - a) / (b - a));

$$('main>section').forEach((s, i) => s.style.zIndex = 10 + i);

/* ---------- smooth scroll ---------- */
let lenis = null;
if (film && window.Lenis) {
  lenis = new Lenis({ lerp: .07, wheelMultiplier: .85 });
  lenis.on('scroll', ST.update);
  G.ticker.add(t => lenis.raf(t * 1000));
  G.ticker.lagSmoothing(0);
}
window.__lenis = lenis;
const menuBtn = $('.menu'), mnav = $('#mnav');
const setMenu = open => {
  menuBtn.setAttribute('aria-expanded', open); mnav.style.visibility = open ? 'visible' : 'hidden'; mnav.style.opacity = open ? 1 : 0;
  html.style.overflow = open ? 'hidden' : ''; open ? lenis && lenis.stop() : lenis && lenis.start();
  if (open) mnav.querySelector('a').focus();
};
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', e => { if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); } });
$$('[data-go]').forEach(a => a.addEventListener('click', e => {
  const t = $(a.dataset.go); if (!t) return; e.preventDefault();
  if (menuBtn.getAttribute('aria-expanded') === 'true') setMenu(false);
  const top = t.getBoundingClientRect().top + (lenis ? lenis.scroll : scrollY);
  lenis ? lenis.scrollTo(top, { duration: 2.2 }) : scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}));
$('.skip').addEventListener('click', e => { e.preventDefault(); const m = $('#main'); lenis ? lenis.scrollTo(0, { immediate: true }) : scrollTo(0, 0); m.focus({ preventScroll: true }); });

/* ---------- letter roll on links and buttons ---------- */
$$('[data-roll]').forEach(el => {
  const t = el.textContent.trim(); if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', t);
  const w = document.createElement('span'); w.className = 'rl'; w.setAttribute('aria-hidden', 'true');
  [...t].forEach((ch, i) => { const c = document.createElement('span'); c.className = 'c'; c.style.setProperty('--i', i); const s = ch === ' ' ? ' ' : ch; c.innerHTML = `<span>${s}</span><span>${s}</span>`; w.appendChild(c); });
  el.textContent = ''; el.appendChild(w);
});

/* ---------- character split (masked reveals) ---------- */
function splitChars(el) {
  if (el.dataset.split) return $$('.ch', el);
  el.dataset.split = '1';
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w';
          [...part].forEach(ch => { const c = document.createElement('span'); c.className = 'ch'; c.textContent = ch; w.appendChild(c); });
          frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(el);
  return $$('.ch', el);
}
const maskChars = el => $$('.mask>span', el).flatMap(splitChars);

/* ---------- cursor: a dot that grows into a ring with a label ---------- */
const cur = $('.cur'), curL = $('.cur b');
if (fine && !reduce) {
  let x = -50, y = -50, tx = -50, ty = -50, run = false;
  const step = () => { x += (tx - x) * .2; y += (ty - y) * .2; cur.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (Math.abs(tx - x) + Math.abs(ty - y) > .3) requestAnimationFrame(step); else run = false; };
  addEventListener('pointermove', e => { html.classList.add('moved'); tx = e.clientX; ty = e.clientY; if (!run) { run = true; requestAnimationFrame(step); } }, { passive: true });
  document.addEventListener('pointerover', e => {
    const el = e.target.closest('a,button,input,label,[role=tab],[data-cur]');
    cur.classList.toggle('big', !!el);
    cur.classList.toggle('lab', !!el && !el.matches('.btn,.fqb,.lnk,.menu,.dk-cta,.ncta,.nlinks a,a[data-roll],.mtab,.seg button,.tabs button,.models button,.qs button,.replay'));
    if (el) { const l = el.dataset.cur || (el.matches('input[type=range]') ? 'Drag' : el.matches('[role=tab]') ? 'View' : el.matches('a[href^="mailto"]') ? 'Write' : el.matches('a') ? 'Open' : 'Click'); curL.textContent = l; }
  });
}

/* ---------- magnetic buttons (subtle) ---------- */
if (fine && !reduce) {
  $$('.btn,.dk-cta,.menu,.dk-i,.ncta,.lnk').forEach(el => {
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); el.style.translate = `${(dx * .16).toFixed(1)}px ${(dy * .2).toFixed(1)}px`; });
    el.addEventListener('pointerleave', () => { el.style.translate = ''; });
  });
}

/* ---------- soft 3D tilt on cards that follow the pointer ---------- */
if (fine && !reduce && hasG) {
  $$('.gcard,.jc').forEach(el => {
    const k = el.classList.contains('jc') ? 2.2 : 1; G.set(el, { transformPerspective: 1000 });
    const qx = G.quickTo(el, 'rotationX', { duration: .9, ease: 'power3.out' }), qy = G.quickTo(el, 'rotationY', { duration: .9, ease: 'power3.out' });
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); qy(((e.clientX - r.left) / r.width - .5) * 5 * k); qx(-((e.clientY - r.top) / r.height - .5) * 4 * k); });
    el.addEventListener('pointerleave', () => { qx(0); qy(0); });
  });
  /* a soft light that follows the pointer inside cards */
  $$('.jc,.gcard').forEach(c => { const g = document.createElement('span'); g.className = 'glow'; g.setAttribute('aria-hidden', 'true'); c.appendChild(g);
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }); });
  $$('.spot').forEach(c => { const g = document.createElement('span'); g.className = 'glow'; g.setAttribute('aria-hidden', 'true'); c.appendChild(g);
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }); });
  /* dock: the icons swell toward the pointer */
  { const dk = $('#dock'), items = [...dk.children];
    dk.addEventListener('pointermove', e => items.forEach(it => { const r = it.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)); it.style.scale = (1 + Math.max(0, 1 - d / 110) * .16).toFixed(3); }));
    dk.addEventListener('pointerleave', () => items.forEach(it => { it.style.scale = ''; })); }
}

/* ---------- loader: a counter 0 → 100; the shards click into a small live M; then the M flies to its hero place ---------- */
const loader = $('#loader'), ldN = $('#ldN');
/* the hero headline: words in masks, one small mark between the words */
const GLY = '<svg viewBox="0 0 258 106"><polygon points="0,37 46,0 92,37 0,105" fill="#F4F4F5"/><polygon points="94,37 140,0 186,37 94,105" fill="#F4F4F5"/><polygon points="188,39 257,105 188,105" fill="#00B8FF"/></svg>';
{ const wm = $('#wm'); if (wm) { const rows = mob() ? ['Your own wallet,', 'store or AI', 'platform.', '~Running on your own server.'] : ['Your own wallet, store', 'or AI platform.', '~Running on your own server.'];
  wm.innerHTML = rows.map(r => { const sm = r[0] === '~'; const t = sm ? r.slice(1) : r; return `<span class="row${sm ? ' sm' : ''}">${t.split(' ').map(w => `<span class="wd2" style="display:inline-block;overflow:clip;padding-bottom:.12em;vertical-align:top">${[...w].map(c => `<span class="l" style="display:inline-block">${c}</span>`).join('')}</span>`).join(' ')}</span>`; }).join(''); } }
if (ldN) ldN.innerHTML = [0, 1, 2].map(() => `<span class="od"><b>${[...'0123456789'].map(d => `<i>${d}</i>`).join('')}</b></span>`).join('');
const odo = n => { if (!ldN) return; const s = String(n).padStart(3, '0'), cols = ldN.querySelectorAll('.od b');
  [...s].forEach((c, i) => { cols[i].parentNode.style.display = c === ' ' ? 'none' : ''; if (c !== ' ') cols[i].style.translate = `0 ${-+c * 10}%`; }); };
odo(0);
if (film) G.set('#wm .l', { yPercent: 115 });
function heroIntro() {
  window.__glIntroReq = true; window.__gl && window.__gl.intro();
  if (!film) return;
  G.fromTo('#wm .l', { yPercent: 108, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.8, ease: 'expo.out', stagger: .02, delay: .5 });
  G.fromTo(['#hbadge', '#hbody', '#gcard'], { autoAlpha: 0, y: 28, filter: 'blur(10px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 1.5, ease: 'expo.out', stagger: .14, delay: 1.1, clearProps: 'filter' });
  G.fromTo('#dock', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1.2, ease: 'expo.out', delay: 1.3 });
  G.fromTo(['.logo', '.nlinks', '.ncta'], { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.1, ease: 'power2.out', delay: 1.0 });
}
function runLoader() {
  if (!film || !loader) { loader && (loader.style.display = 'none'); heroIntro(); return; }
  lenis && lenis.stop();
  G.set(['#hbadge', '#hbody', '#gcard', '#dock'], { autoAlpha: 0 });
  /* the M outline draws itself with the count; three status lines follow the real load stages of gl.js */
  const outl = $$('#ldMk polygon:not(.fl)'), fills = $$('#ldMk .fl'), st = $$('#ldSt span'), bar = $('#ldBar');
  outl.forEach(p => { p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1'; });
  G.fromTo(['.ld-brand', '.ld-st', '.ld-pc'], { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: .08 });
  G.fromTo('#ldN', { autoAlpha: 0, yPercent: 30 }, { autoAlpha: 1, yPercent: 0, duration: 1.1, ease: 'expo.out' });
  const t0 = performance.now(); let shown = 0, done = false;
  const tick = () => {
    if (done) return;
    const el = performance.now() - t0;
    const gp = window.__glFail ? 1 : (window.__glP || 0), ready = !!(window.__glFail || window.__glAssembled || el > 3200);
    /* never stalls: the count moves on by time, but stays at most a little ahead of the real load */
    const cap = ready ? 100 : Math.min(97, 22 + gp * 100);
    const target = Math.min(cap, el / 2400 * 100);
    shown += (target - shown) * .085; if (Math.abs(target - shown) < .4) shown = target;
    const n = Math.min(100, Math.round(shown)), f = n / 100;
    if (ldN.dataset.n !== String(n)) { ldN.dataset.n = n; odo(n); }
    outl.forEach((p, i) => { p.style.strokeDashoffset = String(1 - clamp((f - i * .14) / .58)); });
    if (bar) bar.style.scale = `${f} 1`;
    st.forEach((s2, i) => { const lo = [0, .34, .67][i], hi = [.34, .67, 1.01][i]; s2.classList.toggle('on', f >= lo && f < hi); s2.classList.toggle('ok', f >= hi); });
    if (n >= 100 && ready && el > 1600) { done = true; finish(); return; }
    requestAnimationFrame(tick);
  };
  const finish = () => {
    const tl = G.timeline();
    if (document.documentElement.classList.contains('gl-ready')) {   // 3D is live: the M itself flies to its hero place, the page needs no wipe
      tl.to('#ldN .od', { yPercent: -110, duration: .75, stagger: .05, ease: 'expo.in' }, 0)
        .to(['.ld-pc', '.ld-st', '.ld-brand', '.ld-bar'], { autoAlpha: 0, duration: .5 }, 0)
        .add(() => heroIntro(), .35)
        .to(loader, { autoAlpha: 0, duration: .6 }, .7)
        .add(() => { lenis && lenis.start(); loader.style.display = 'none'; }, 1.3);
      return;
    }
    tl.to(fills, { opacity: 1, duration: .35, stagger: .07, ease: 'power2.out' }, 0)
      .to('#ldMk', { scale: 1.06, duration: .5, ease: 'power2.out' }, .1)
      .to('#ldN .od', { yPercent: -110, duration: .75, stagger: .05, ease: 'expo.in' }, .25)
      .to(['.ld-pc', '.ld-st', '.ld-brand', '.ld-bar'], { autoAlpha: 0, duration: .5 }, .25)
      .to('#ldMk', { autoAlpha: 0, scale: .9, duration: .5, ease: 'power2.in' }, .7)
      .add(() => heroIntro(), .75)
      .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, .8)
      .add(() => { lenis && lenis.start(); loader.style.display = 'none'; }, 1.95);
  };
  requestAnimationFrame(tick);
}

/* ---------- exits to the platform pages: the shard fills the screen, then we go ---------- */
const fill = $('#fill');
$$('a[href^="p1-"],a[href^="p2-"],a[href^="p3-"]').forEach(a => a.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const i = +a.getAttribute('href')[1] - 1, href = a.href;
  if (!film || !window.__gl || window.__glFail) return;
  e.preventDefault();
  window.__gl.exit(i);
  fill.style.setProperty('--fc', ['#1a1408', '#14121c', '#0b161d'][i]);
  G.fromTo(fill, { autoAlpha: 0 }, { autoAlpha: 1, duration: .5, delay: .5, ease: 'power2.in' });
  setTimeout(() => { location.href = href; }, 1050);
}));
addEventListener('pageshow', e => { if (e.persisted) { fill.style.visibility = 'hidden'; fill.style.opacity = 0; window.__gl && window.__gl.reset(); } });

/* ---------- odometer: digits roll like a counter ---------- */
function odometer(el, text) {
  if (!el) return [];
  el.setAttribute('aria-label', text); el.textContent = ''; const cols = [];
  [...text].forEach(ch => {
    const g = document.createElement('span'); g.className = 'og'; g.setAttribute('aria-hidden', 'true');
    if (/\d/.test(ch)) { g.classList.add('d'); const b = document.createElement('b'); b.innerHTML = [...'01234567890123456789'].map(d => `<i>${d}</i>`).join(''); g.appendChild(b); cols.push([b, +ch]); }
    else g.textContent = ch;
    el.appendChild(g);
  });
  return cols;
}
const odoStart = (cols, tl, at, dur = 2.2, ease = 'power3.out') => cols.forEach(([b, v], i) => {
  const to = -(10 + v) * 5; if (film) { G.set(b, { yPercent: 0 }); tl.to(b, { yPercent: to, duration: dur + i * .12, ease }, at + i * .06); } else G.set ? G.set(b, { yPercent: to }) : b.style.transform = `translateY(${to}%)`; });
const od36 = odometer($('#od36'), '36'), od2k = odometer($('#od2k'), '2,000+'), od10 = odometer($('#od10'), '10');
if (!film) { [od36, od2k, od10].forEach(c => c.forEach(([b, v]) => { b.style.transform = `translateY(${-(10 + v) * 5}%)`; })); }

/* products: five slim cards, the active one opens into a looping screen */
const pcs = $$('#acc5 .pc'); let wOn = -1, slideT = 0, slideI = 0;
const wSet = i => {
  if (i === wOn) return; wOn = i; slideI = 0;
  pcs.forEach((c, k) => { c.classList.toggle('on', k === i); c.setAttribute('aria-expanded', k === i); $$('.slides img', c).forEach((im, n) => im.classList.toggle('on', k === i && n === 0)); });
};
const slideTick = () => { const c = pcs[wOn]; if (!c) return; const ims = $$('.slides img', c); if (ims.length < 2) return; slideI = (slideI + 1) % ims.length; ims.forEach((im, n) => im.classList.toggle('on', n === slideI)); };
/* a click or key press wins over the scroll: scroll-driven cycling pauses until the scroll band changes */
let wLock = -2, wBand = -1, wPend = 0;
const wUser = k => { const pv0 = $('#pvw'); pv0 && pv0.classList.remove('on'); clearTimeout(wPend); wLock = wBand; wSet(k); };
const wBandSet = b => { wBand = b; if (wLock !== -2 && b !== wLock) wLock = -2; if (wLock !== -2 || b === wOn) { clearTimeout(wPend); return; } clearTimeout(wPend); wPend = setTimeout(() => wSet(b), 140); };
pcs.forEach((c, k) => { c.addEventListener('click', () => { if (k !== wOn) wUser(k); }); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (k !== wOn) wUser(k); } }); });
wSet(0);
if (!reduce) setInterval(() => { if (!document.hidden) slideTick(); }, 2400);


/* ---------- cursor-follow preview thumbnail over product names ---------- */
if (fine && !reduce) {
  const pv = $('#pvw'), pi = pv && $('img', pv); let px = -300, py = -300, tx = -300, ty = -300, run = false, cur0 = null;
  const loop = () => { px += (tx - px) * .16; py += (ty - py) * .16; const rot = clamp((tx - px) * .06, -7, 7); pv.style.transform = `translate(${(px + 26).toFixed(1)}px,${(py + 22).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`; if (pv.classList.contains('on')) requestAnimationFrame(loop); else run = false; };
  addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', e => {
    if (!pv) return; const t = e.target.closest('#acc5 .pc:not(.on),#acc5 .ptx a');
    if (!t) { pv.classList.remove('on'); cur0 = null; return; }
    const card = t.closest('.pc'), im = $('.slides img', card); if (!im) return;
    if (cur0 !== card) { cur0 = card; pi.src = im.currentSrc || im.src; }
    px = tx = e.clientX; py = ty = e.clientY; pv.classList.add('on'); if (!run) { run = true; requestAnimationFrame(loop); }
  });
  document.addEventListener('pointerleave', () => pv && pv.classList.remove('on'));
}

/* ---------- small labels scramble into place, once, softly ---------- */
const scramble = el => {
  const to = el.textContent, n = to.length, ch = 'abcdefghijklmnopqrstuvwxyz'; let t0 = 0; const dur = 480;
  el.style.minWidth = el.offsetWidth + 'px';
  const tick = now => { t0 = t0 || now; const p = clamp((now - t0) / dur); let s = '';
    for (let i = 0; i < n; i++) { const c = to[i]; s += (c === ' ' || p > (i / n) * .7 + .3) ? c : ch[(Math.random() * 26) | 0]; }
    el.textContent = p >= 1 ? to : s; if (p < 1) requestAnimationFrame(tick); else el.style.minWidth = ''; };
  requestAnimationFrame(tick);
};
if (film && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); scramble(en.target); } }), { threshold: 1 });
  $$('.label').forEach(el => { if (el.children.length === 0 && el.textContent.trim().length > 3) io.observe(el); });
}

/* ---------- image reveal masks: a wipe the first time a screen comes into view ---------- */
if ('IntersectionObserver' in window) {
  const rio = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); rio.unobserve(en.target); } }), { rootMargin: '0px 0px -10% 0px' });
  $$('.rv').forEach(el => rio.observe(el));
} else $$('.rv').forEach(el => el.classList.add('in'));

/* ---------- screen wall: three rows drift at their own speed, scroll pushes them, hover holds one still ---------- */
const wallRows = $$('#wall .wrow');
if (wallRows.length && !reduce) {
  const rs = wallRows.map((r, i) => { const set = $('.wset', r), cl = set.cloneNode(true); cl.setAttribute('aria-hidden', 'true'); r.appendChild(cl);
    const o = { r, set, x: i * 260, dir: i % 2 ? 1 : -1, drift: [26, 40, 18][i], mult: [.55, .9, 1.3][i], k: 1, hold: 0, W: 1 };
    r.addEventListener('pointerenter', () => { o.hold = 1; }); r.addEventListener('pointerleave', () => { o.hold = 0; }); return o; });
  const meas = () => rs.forEach(o => { o.W = o.set.offsetWidth || 1; }); meas(); addEventListener('resize', meas); addEventListener('load', meas);
  let vis = false, lastY = scrollY, sk = 0, last = performance.now();
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { rootMargin: '200px' }).observe($('#wall'));
  const wallTick = () => { requestAnimationFrame(wallTick); const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; const y = lenis ? lenis.scroll : scrollY, dy = y - lastY; lastY = y; if (!vis || document.hidden) return;
    sk += (clamp(-dy * .22, -6, 6) - sk) * .08;
    rs.forEach(o => { o.k += ((o.hold ? 0 : 1) - o.k) * .07; o.x += o.dir * (o.drift * o.k * dt + dy * o.mult * (o.hold ? .15 : 1));
      const x = ((o.x % o.W) + o.W) % o.W; o.r.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0) skewX(${sk.toFixed(2)}deg)`; }); };
  requestAnimationFrame(wallTick);
}

/* the glowing prompt box types the install line, platform by platform */
const PH = ['Set my swap fee to 0.3%', 'Turn on the AI support employee', 'Add an agent that sorts my inbox'];
{ const pt = $('#ptxt'), chips = $$('#p3 span'); let pi = 0, run = false;
  if (!film) { pt.textContent = PH[1]; chips[1].classList.add('on'); }
  else {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const loop = async () => { if (run) return; run = true;
      while (html.dataset.step === '0' || !html.dataset.step) {
        const t = PH[pi]; chips.forEach((c, k) => c.classList.toggle('on', k === pi));
        for (let n = 1; n <= t.length; n++) { pt.textContent = t.slice(0, n); await sleep(38); if (html.dataset.step && html.dataset.step !== '0') break; }
        await sleep(1500);
        while (pt.textContent.length > 0) { pt.textContent = pt.textContent.slice(0, -2); await sleep(14); }
        await sleep(250); pi = (pi + 1) % PH.length;
      }
      run = false; };
    window.__promptLoop = loop;
  } }

/* terminal (typed by scroll). Step 1 is the prompt box; steps 2 and 3 are the terminal. */
const T = [
  ['m', '◆ MIKODES setup · Connect kit downloaded\n\n', 1],
  ['p', 'You  ', 1], ['u', 'Set up Connect on my server.\n', 1],
  ['c', '  ● ', 1], ['', 'create the database on your server ', 1], ['g', 'ok\n', 1],
  ['c', '  ● ', 1], ['', 'store the keys in your vault ', 1], ['g', 'ok\n', 1],
  ['c', '  ● ', 1], ['', 'deploy to shop.example.com ', 1], ['g', 'ok\n', 1],
  ['g', '  ✓ Your store is online\n', 1],
  ['p', 'You  ', 2], ['u', 'Add a loyalty discount for returning customers.\n', 2],
  ['c', '  ● ', 2], ['', 'edit the checkout rules ', 2], ['g', 'ok\n', 2],
  ['c', '  ● ', 2], ['', 'test with a sample order ', 2], ['g', 'ok\n', 2],
  ['g', '  ✓ Live. Returning customers see the discount.\n', 2],
];
const TOTAL = T.reduce((n, s) => n + s[1].length, 0), S1 = T.filter(x => x[2] === 1).reduce((n, s) => n + s[1].length, 0);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let lastN = -1, lastStep = -1; const lis = $$('#ls li'), vws = $$('#stg .vw'), STT = ['Your Claude', 'your-shop · installing', 'your-shop · live'];
function setStep(k) {
  if (k === lastStep) return; lastStep = k; html.dataset.step = k;
  lis.forEach((l, i) => l.classList.toggle('on', i === k));
  vws.forEach((v, i) => { v.classList.toggle('on', i === k); v.classList.toggle('past', i < k); });
  $('#stgT').textContent = STT[k]; if (k === 0 && window.__promptLoop) window.__promptLoop();
}
function typeTo(n, pr) {
  if (n !== lastN) { lastN = n;
    let left = n, o1 = '', o2 = '', cursor = 1;
    for (const [c, t, st] of T) { if (left <= 0) break; const part = t.slice(0, left); left -= part.length; const h = c ? `<span class="${c}">${esc(part)}</span>` : esc(part); if (st === 1) o1 += h; else { o2 += h; cursor = 2; } }
    $('#term').innerHTML = o1 + (cursor === 1 ? '<span class="k"></span>' : ''); $('#term2').innerHTML = o2 + (cursor === 2 ? '<span class="k"></span>' : '');
    const sc = $('#shopc'); if (sc) sc.classList.toggle('on', n >= TOTAL - 2); }
  const k = pr < .28 ? 0 : (n <= S1 ? 1 : 2); setStep(film ? k : 2);
  /* the caption bars fill as each step plays */
  const b1 = .28, b2 = .28 + .64 * S1 / TOTAL, rg = [[0, b1], [b1, b2], [b2, 1]];
  lis.forEach((l, i) => l.style.setProperty('--p', clamp(map(pr, rg[i][0], rg[i][1])).toFixed(3)));
}
if (film) { setStep(0); typeTo(0, 0); } else { typeTo(TOTAL, 1); lis.forEach(l => l.style.setProperty('--p', 0)); }
if (film && !reduce) setTimeout(() => window.__promptLoop && window.__promptLoop(), 800);

/* faq: smooth-height accordion (CSS grid rows 0fr to 1fr); triggers refresh once the height has settled */
{ let rt = 0;
  $$('.fqi').forEach(it => { const b = $('.fqb', it);
    b.addEventListener('click', () => { const o = !it.classList.contains('open'); it.classList.toggle('open', o); b.setAttribute('aria-expanded', o);
      clearTimeout(rt); rt = setTimeout(() => ST && ST.refresh(), 900); }); }); }
/* a light sweep passes once over each card as it arrives */
{ const els = $$('.jc,.gcard,.own li,.stx'); els.forEach(el => el.classList.add('sheen'));
  if (!reduce && 'IntersectionObserver' in window) { const io = new IntersectionObserver(en => en.forEach(e => { if (e.isIntersecting) { e.target.classList.add('sw'); io.unobserve(e.target); } }), { threshold: .4 }); els.forEach(el => io.observe(el)); } }

/* modules: ten icons under one window, like a launcher */
const MODS = [
  ['Model gateway', 'Route every request to the right model.', '<path d="M4 7h6l4 10h6"/><path d="M4 17h6l4-10h6"/><circle cx="20" cy="7" r="1.5"/><circle cx="20" cy="17" r="1.5"/>',
    'rows', 'Requests', [['Quick chat question', 'Fast model', 'cy'], ['Long contract to review', 'Deep model', 'vio'], ['Question about a photo', 'Vision model', 'cy'], ['Every call uses', 'Your own key', 'ok']]],
  ['Agents and skills', 'Reusable skills, with steps you approve.', '<rect x="5" y="8" width="14" height="10" rx="3"/><path d="M12 8V5M9 13h.01M15 13h.01"/>',
    'rows', 'Skill: onboard a new hire', [['Find the leave policy', 'Done', 'ok'], ['Draft the welcome email', 'Done', 'ok'], ['Send the email', 'Waits for you', 'warn']]],
  ['Tool gateway', 'A vault that decides who may do what.', '<rect x="5" y="10" width="14" height="9" rx="2.5"/><path d="M8 10V8a4 4 0 0 1 8 0v2"/>',
    'rows', 'Vault', [['Email', 'Support agent only', 'cy'], ['Payments', 'Needs approval', 'warn'], ['Calendar', 'Allowed', 'ok'], ['Customer database', 'Read only', 'vio']]],
  ['Company memory', 'Answers from your own documents.', '<path d="M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3z"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
    'chat', 'Memory', [['q', 'What is our leave policy?'], ['a', 'Full-time staff get paid leave every year. Ask your manager at least two weeks ahead.'], ['src', 'From: HR handbook']]],
  ['Apps for people', 'Web, mobile, desktop and voice.', '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    'tiles', 'Your apps, your logo', [['Web', 'Your logo and colours'], ['Mobile', 'Your own app name'], ['Desktop', 'For your team'], ['Voice', 'Talk to your agents']]],
  ['Security and EU AI Act', 'Controls and compliance tooling.', '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.500-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    'rows', 'Controls', [['Access controls', 'On', 'ok'], ['Audit log', 'On', 'ok'], ['Risk register', 'Ready', 'ok'], ['Data stays on your servers', 'Yes', 'cy']]],
  ['Quality tests', 'Exam your agents and replay failures.', '<path d="M4 12l5 5L20 6"/>',
    'bars', 'Exam: support agent', [['Policy questions', '92%', 'Pass'], ['Refund requests', '85%', 'Pass'], ['Odd edge cases', '48%', 'Review']]],
  ['Resell', 'Sell it under your own brand.', '<path d="M4 8l2-4h12l2 4M4 8v11h16V8M4 8h16M10 13h4"/>',
    'rows', 'Your brand', [['Logo, colours and domain', 'Set', 'ok'], ['Sample customer A', 'Active', 'ok'], ['Sample customer B', 'Invited', 'warn']]],
  ['Marketplace', 'Share agents and skills.', '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    'tiles', 'Shared with your team', [['Support agent', 'Install'], ['Invoice skill', 'Install'], ['HR onboarding', 'Install'], ['Report writer', 'Install']]],
  ['Dashboards', 'Cost, usage, quality and security.', '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    'bars', 'This week', [['Cost', '40%', ''], ['Usage', '78%', ''], ['Quality', '90%', ''], ['Security', '66%', '']]],
];
if ($('#mpanes')) { const panes = $('#mpanes'), tabs = $('#mtabs'), cap = $('#mcap'), ttl = $('#mwT'); let cur = -1, user = false, timer = 0;
  MODS.forEach((m, i) => {
    const [name, line, ic, kind, head, rows] = m; let h = `<h4>${head}</h4>`;
    if (kind === 'rows') h += rows.map((r, k) => `<div class="mrow" style="--i:${k}"><span>${r[0]}</span><span class="chip ${r[2]}">${r[1]}</span></div>`).join('');
    else if (kind === 'chat') h += rows.map((r, k) => r[0] === 'src' ? `<div class="mbub" style="--i:${k}"><span class="chip cy">${r[1]}</span></div>` : `<div class="mbub ${r[0]}" style="--i:${k}">${r[1]}</div>`).join('');
    else if (kind === 'tiles') h += `<div class="mgridt">${rows.map((r, k) => `<div class="mtile" style="--i:${k}"><span>${r[0]}</span><small>${r[1]}</small></div>`).join('')}</div>`;
    else h += rows.map((r, k) => `<div class="mbar" style="--i:${k}"><span>${r[0]}</span><u><s style="--w:${r[1]}"></s></u></div>`).join('');
    const pn = document.createElement('div'); pn.className = 'mp'; pn.setAttribute('role', 'tabpanel'); pn.id = 'mp' + i; pn.innerHTML = h; panes.appendChild(pn);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mtab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', name); b.setAttribute('aria-controls', 'mp' + i); b.dataset.cur = name;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>`; tabs.appendChild(b);
    b.addEventListener('click', () => { user = true; set(i); }); b.addEventListener('pointerenter', () => { if (fine) { user = true; set(i); } });
  });
  function set(i) {
    if (i === cur) return; cur = i; const pp = $$('.mp', panes), tt = $$('.mtab', tabs);
    pp.forEach((p, k) => p.classList.toggle('on', k === i)); tt.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
    ttl.textContent = 'Agent · ' + MODS[i][0]; $('h3', cap).textContent = MODS[i][0]; $('p', cap).textContent = MODS[i][1];
    if (film && G) G.fromTo(cap, { autoAlpha: .2, y: 10 }, { autoAlpha: 1, y: 0, duration: .6, ease: 'power3.out', overwrite: true });
  }
  tabs.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); user = true; const n = (cur + d + MODS.length) % MODS.length; set(n); $$('.mtab', tabs)[n].focus(); });
  set(0);
  if (!reduce) { let vis = false; new IntersectionObserver(en => { vis = en[0].isIntersecting; }, { threshold: .35 }).observe($('#mwin'));
    setInterval(() => { if (vis && !user && !document.hidden) set((cur + 1) % MODS.length); }, 3400); }
}

/* ===================== the timelines ===================== */
function initFilm() {
  const logo = $('.logo');
  if (!film) {
    const chk0 = () => html.classList.toggle('navbg', scrollY > 64); chk0(); addEventListener('scroll', chk0, { passive: true });
    G && G.set(logo, { autoAlpha: 1 });
    if (!G) { logo.style.visibility = 'visible'; logo.style.opacity = 1; }
    return;
  }
  /* a pinned scene: scrubbed from the moment its top passes mid-screen to the end of its sticky range.
     The stage is CSS-sticky, so it releases with no layout jump. */
  const pin = (sec, tl, extra = {}) => ST.create(Object.assign({ trigger: sec, start: 'top 50%', end: 'bottom bottom', scrub: 1, animation: tl, invalidateOnRefresh: true }, extra));
  const TL = () => { const tl = G.timeline({ defaults: { ease: 'none' } }); tl.set({}, {}, 1); return tl; };
  const cIn = (chars, at, tl, d = .1, st = .004) => { const fr = { yPercent: 115, rotate: 4, rotationX: -70, transformPerspective: 700, transformOrigin: '50% 100% -.2em' }; G.set(chars, fr); return tl.fromTo(chars, fr, { yPercent: 0, rotate: 0, rotationX: 0, duration: d, stagger: st, ease: 'expo.out', immediateRender: false }, at); };
  const fIn = (t, at, tl, d = .08, v = { y: 24 }) => { const fr = Object.assign({ autoAlpha: 0 }, v); const toV = { autoAlpha: 1, duration: d, ease: 'power2.out', immediateRender: false }; for (const k in v) toV[k] = 0; G.set(t, fr); return tl.fromTo(t, fr, toV, at); };

  /* the nav arrives with the hero (see heroIntro) */

  /* 01 hero: the headline and the text lift away softly while the M turns */
  const tl1 = G.timeline({ defaults: { ease: 'none' } }); tl1.set({}, {}, 1);
  tl1.to(['#hbadge', '#hbody', '#gcard'], { autoAlpha: 0, y: -40, duration: .18, stagger: .025, ease: 'power2.inOut', immediateRender: false }, .03)
     .to('#wm .l', { yPercent: -125, rotate: -3, duration: .2, stagger: .0012, ease: 'power2.inOut', immediateRender: false }, .05)
     .to('#wm', { autoAlpha: 0, duration: .02, ease: 'none', immediateRender: false }, .37);
  ST.create({ trigger: '#top', start: 'top top', end: 'bottom bottom', scrub: 1, animation: tl1, invalidateOnRefresh: true });

  /* 02 how: sticky stage. The captions on the left, one big screen on the right that changes per step */
  const tl8 = TL();
  fIn('#how .hcol', 0, tl8, .14, { y: 40 });
  fIn('#how .hbx', .04, tl8, .16, { y: 70 });
  G.set('#ls li', { '--d': 0 }); G.set('#ls li strong,#ls li span>:last-child', { autoAlpha: 0, y: 14 });
  tl8.to('#ls li', { '--d': 1, duration: .09, stagger: .05, ease: 'power2.inOut' }, .02)
     .to('#ls li strong', { autoAlpha: 1, y: 0, duration: .07, stagger: .05, ease: 'power2.out' }, .05)
     .to('#ls li span>:last-child', { autoAlpha: 1, y: 0, duration: .07, stagger: .05, ease: 'power2.out' }, .07);
  tl8.to('#how .hcol,#how .hbx', { autoAlpha: 0, y: -26, duration: .07, ease: 'power2.in', immediateRender: false }, .925);
  G.set('.stgw', { rotateX: 14, rotateY: -12, scale: .9, transformPerspective: 1600, transformOrigin: '50% 60%' });
  tl8.to('.stgw', { rotateX: 0, rotateY: 0, scale: 1, duration: .2, ease: 'power3.out', immediateRender: false }, .04)
     .fromTo('.stgw .tb i', { scale: 0 }, { scale: 1, duration: .04, stagger: .015, ease: 'back.out(2)', immediateRender: false }, .16);
  pin('#how', tl8, { onUpdate: s => { const pr = map(s.progress, .16, .92); typeTo(Math.round(map(pr, .28, 1) * TOTAL), pr); } });

  /* 03 film: the headline rises, then the three live mini apps come up one by one */
  const tl2 = TL();
  const pkc = maskChars($('#pk'));
  cIn(pkc, .02, tl2, .14, { each: .0012, from: 'start' });
  G.set('#pick3 b', { '--f': 0 }); G.set('#pick3 a', { autoAlpha: 0, y: 90 });
  $$('#pick3 a').forEach((a, i) => {
    tl2.fromTo(a, { autoAlpha: 0, y: 90 }, { autoAlpha: 1, y: 0, duration: .2, ease: 'expo.out', immediateRender: false }, .12 + i * .07)
       .fromTo($(':scope>b', a), { '--f': 0 }, { '--f': 1, duration: .12, ease: 'power2.inOut', immediateRender: false }, .26 + i * .06); });
  tl2.to(['#pick3 a', '#pk .ch'], { autoAlpha: 0, y: -24, duration: .05, stagger: .0007, ease: 'power1.in', immediateRender: false }, .93);
  pin('#film', tl2);

  /* 04-06 platforms: the text rolls in, the card grows out of its shard, then a scrubbed demo plays beat by beat */
  const words = (el) => { const ws = el.textContent.trim().split(/\s+/); el.innerHTML = ws.map(w => `<span class="w" style="overflow:clip;padding-bottom:.12em;margin-bottom:-.12em;vertical-align:top"><span class="ch">${w}</span></span>`).join(' '); return $$('.ch', el); };
  const ACC = { chain: 'rgba(255,194,77,.85)', connect: 'rgba(164,140,255,.85)', agent: 'rgba(0,184,255,.85)' };
  $$('.plat').forEach(sec => {
    const h = $('h2', sec), ch = splitChars(h), lead = words($('.hl', sec)), rest = $$('.repl, .lead, .spine>div, .inside, .status, .pcta', $('.pt', sec)), card = $('.gcard', sec), tw = $('.toyw', sec);
    G.set(ch, { yPercent: 115, rotate: 4, rotationX: -70, transformPerspective: 700, transformOrigin: '50% 100% -.2em' }); G.set(lead, { yPercent: 115 }); const VAR = { chain: { x: -44, y: 0 }, connect: { x: 0, y: 38 }, agent: { x: 44, y: 0 } }[sec.id], idx = $$('.plat').indexOf(sec);
    G.set(rest, Object.assign({ autoAlpha: 0, filter: 'blur(8px)' }, VAR)); G.set(h, { '--f': 0 });
    const tin = G.timeline({ scrollTrigger: mob() ? { trigger: h, start: 'top 68%' } : { trigger: sec, start: 'top 78%' } });
    tin.to(ch, { yPercent: 0, rotate: 0, rotationX: 0, duration: 1.5, ease: 'expo.out', stagger: .03 }, 0)
       .to(h, { '--f': 1, duration: 1.3, ease: 'power2.inOut' }, .55)
       .to(lead, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .05 }, .3)
       .to(rest, { autoAlpha: 1, x: 0, y: 0, filter: 'blur(0px)', duration: 1.2, ease: 'power3.out', stagger: .07, clearProps: 'filter' }, .5);
    const opw = $('.op', sec), opc = splitChars($('.op .mask', sec));
    G.set(opc, { yPercent: 110 });
    G.timeline({ scrollTrigger: { trigger: sec, start: 'top 75%' } }).to(opc, { yPercent: 0, duration: 1.6, ease: 'expo.out', stagger: .07 });
    G.fromTo(opw, { x: '-3vw' }, { x: '3vw', ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 1 } });
    const desk = innerWidth > 760;
    const bts = $$('.bt', card), dim = .48, acc = ACC[sec.id];
    G.set(bts, { opacity: .14, y: 22 }); const chips = $$('.cn', card); G.set(chips, { autoAlpha: 0, scale: .6, y: 8, transformOrigin: '90% 50%' });
    /* the card grows out of its shard: from the shard's screen rect when gl.js reports it, else from the side where the shard sits */
    const startClip = () => {
      const cw = card.offsetWidth, chh = card.offsetHeight, cr = card.getBoundingClientRect();
      let fx = desk ? -.04 : .5, fy = desk ? .5 : -.06;
      const r = window.__gl && typeof window.__gl.shardRect === 'function' ? window.__gl.shardRect(idx) : null;
      if (r) { const l = r.left ?? r.x, t = r.top ?? r.y, w = r.width ?? r.w ?? 0, h = r.height ?? r.h ?? 0;
        if ([l, t, w, h].every(Number.isFinite) && cr.width > 0) { fx = (l + w / 2 - cr.left) / cr.width; fy = (t + h / 2 - cr.top) / cr.height; } }
      fx = clamp(fx); fy = clamp(fy);
      const hw = Math.min(cw, chh) * .05, px = fx * cw, py = fy * chh;
      return `inset(${Math.max(0, py - hw).toFixed(1)}px ${Math.max(0, cw - px - hw).toFixed(1)}px ${Math.max(0, chh - py - hw).toFixed(1)}px ${Math.max(0, px - hw).toFixed(1)}px round 40px)`; };
    /* the window itself is not animated here: gl.js writes --assembled (0..1) and CSS maps it to opacity */
    G.set($$('.ui-head', card), { autoAlpha: 0 });
    /* the card stays flat and at scale 1 while the tiles hand off to it (a < 1), so tile and card never show twice;
       the callout zoom is driven by a proxy and only applied once the card is fully assembled */
    const Z = { v: 0, s: 1.1 };
    G.ticker.add(() => { const ga = window.__gl && window.__gl.assembled; let a = ga && ga[idx] !== undefined ? +ga[idx] : parseFloat(card.style.getPropertyValue('--assembled')); if (!isFinite(a)) a = 1;
      const ag = clamp((a - .94) / .06); G.set(card, { scale: 1 + Z.v * (Z.s - 1) * ag }); });
    /* a card taller than the screen is scaled down a little so it always fits with a margin (never below .84) */
    const fit = () => { tw.style.zoom = ''; if (!desk) return; const avail = innerHeight - 84 - 24, h = card.offsetHeight; if (h > avail) tw.style.zoom = Math.max(.84, avail / h).toFixed(3); };
    fit(); ST.addEventListener('refreshInit', fit);
    const tl = G.timeline({ defaults: { ease: 'none' }, scrollTrigger: desk ? { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: .8, invalidateOnRefresh: true } : { trigger: tw, start: 'top 38%', end: 'bottom 40%', scrub: .8, invalidateOnRefresh: true } });
    tl.to(bts, { opacity: dim, y: 0, duration: .08, stagger: .035, ease: 'power2.out' }, .08)
      .to($$('.ui-head', card), { autoAlpha: 1, duration: .05 }, .14);
    const on = (i, at, d = .05) => { // beat i lights up; the previous one settles back
      tl.to(bts[i], { opacity: 1, borderColor: acc, duration: d }, at);
      if (i > 0) tl.to(bts[i - 1], { opacity: .62, borderColor: 'rgba(255,255,255,.1)', duration: d }, at);
    };
    const offIn = (el, root) => { let x = 0, y = 0; for (let e = el; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x + el.offsetWidth / 2, y + el.offsetHeight / 2]; };
    /* callout: the card zooms onto the key detail while a numbered chip pops in; the rest stays dim */
    const zoom = (i, at, k = 0, sc = 1.1, hold = .05) => { const bt = bts[i], c = chips[k]; if (!bt) return;
      if (sc > 1) { tl.set(card, { transformOrigin: () => { const [x, y] = offIn(bt, card); return `${x}px ${y}px`; } }, at - .005)
        .set(Z, { s: sc }, at - .005).to(Z, { v: 1, duration: .05, ease: 'power2.inOut' }, at).to(Z, { v: 0, duration: .06, ease: 'power2.inOut' }, at + .05 + hold); }
      if (c) tl.to(c, { autoAlpha: 1, scale: 1, y: 0, duration: .05, ease: 'back.out(2.2)' }, at + .02); };
    const rise = (t, at, d = .05, v = { y: 12 }) => { const fr = Object.assign({ autoAlpha: 0 }, v), to = { autoAlpha: 1, duration: d }; for (const k in v) to[k] = 0; G.set(t, fr); tl.to(t, to, at); };
    if (sec.id === 'chain') {
      /* four beats, evenly spaced; the earnings panel lands on its own beat at mid-scroll, then holds */
      on(0, .18); tl.to('#chSwap', { scale: .92, duration: .02 }, .27).to('#chSwap', { scale: 1, duration: .02 }, .29);
      on(1, .31); zoom(1, .33, 0, 1); on(2, .43);
      G.set('#chEarn', { y: 34 });
      tl.to('#chEarn', { y: 0, duration: .07, ease: 'power3.out' }, .54);
      rise('#chEarn .fee', .56, .05, { x: 40 }); on(3, .54, .06); zoom(3, .58, 1, 1.07, .02);
      tl.to('#chEarn', { scale: 1.035, boxShadow: '0 0 0 6px rgba(255,194,77,.25)', duration: .04 }, .62).to('#chEarn', { scale: 1, boxShadow: '0 0 0 0 rgba(255,194,77,0)', duration: .05 }, .66);
    } else if (sec.id === 'connect') {
      const nds = $$('#coPipe .nd'), od = $('#coPipe .od');
      G.set(nds.map(n => $('small', n)), { autoAlpha: 0 });
      on(0, .2); zoom(0, .46, 0, 1.08);
      tl.fromTo(od, { x: () => nds[0].offsetLeft + nds[0].offsetWidth / 2 - 8 }, { x: () => nds[3].offsetLeft + nds[3].offsetWidth / 2 - 8, duration: .26, ease: 'power1.inOut', immediateRender: false }, .22);
      nds.forEach((n, i) => {
        const at = .24 + i * .08;
        tl.to(n, { borderColor: 'rgba(164,140,255,.9)', backgroundColor: 'rgba(164,140,255,.16)', duration: .03 }, at).to($('small', n), { autoAlpha: 1, duration: .03 }, at + .01)
          .to(n, { borderColor: 'rgba(62,230,160,.45)', backgroundColor: 'rgba(18,18,20,.95)', duration: .03 }, at + .08);
      });
      on(1, .54); zoom(1, .66, 1, 1.08); rise('.bub', .55, .04, { x: -30 }); rise('.ai2', .6, .05); G.set('.stk .s2', { autoAlpha: 0 });
      tl.to('#coOk', { scale: 1.08, boxShadow: '0 0 0 6px rgba(164,140,255,.35)', duration: .03 }, .72).to('#coOk', { scale: 1, duration: .02 }, .75)
        .to('.stk .s1', { autoAlpha: 0, duration: .02 }, .76).to('.stk .s2', { autoAlpha: 1, duration: .02 }, .76);
      on(2, .84, .06);
    } else {
      const st = $$('.stn', card), dot = $('.dot', card), tops = i => () => st[i].offsetTop + st[i].offsetHeight / 2 - 8;
      G.set(dot, { y: tops(0) });
      st.forEach((s, i) => {
        const at = .2 + i * .14; on(i, at);
        if (i > 0) tl.to(dot, { y: tops(i), duration: .12, ease: 'power2.inOut' }, at - .04);
      });
      const ticks = $$('.ticks li', card); G.set(ticks, { autoAlpha: 0, x: -14 });
      ticks.forEach((t, i) => tl.to(t, { autoAlpha: 1, x: 0, duration: .03 }, .48 + i * .03));
      zoom(3, .56, 0, 1.1); zoom(4, .8, 1, 1.07);
      tl.to('#agOk', { scale: 1.1, boxShadow: '0 0 0 6px rgba(0,184,255,.4)', duration: .03 }, .74).to('#agOk', { scale: 1, duration: .03 }, .78);
      $('#agReplay').addEventListener('click', () => { const t = sec.offsetTop; lenis ? lenis.scrollTo(t, { duration: 2 }) : scrollTo({ top: t, behavior: 'smooth' }); });
    }
  });

  /* modules: the window rises in, the icons pop one by one, the 10 rolls */
  if ($('#modules')) { const t = G.timeline({ scrollTrigger: { trigger: '#modules', start: 'top 82%' } });
    t.from('#modules .mh>*', { autoAlpha: 0, y: 34, duration: 1.1, ease: 'power3.out', stagger: .1 }, 0)
     .fromTo('#mwin', { autoAlpha: 0, y: 90, rotateX: 16, scale: .94, transformPerspective: 1400, transformOrigin: '50% 100%' }, { autoAlpha: 1, y: 0, rotateX: 0, scale: 1, duration: 1.5, ease: 'expo.out' }, .3)
     .from('.mtab', { autoAlpha: 0, y: 24, scale: .6, duration: .9, ease: 'back.out(1.8)', stagger: .06 }, .7)
     .from('#mcap', { autoAlpha: 0, y: 20, duration: 1, ease: 'power3.out' }, 1.1);
    odoStart(od10, t, .15, 1.1, 'power3.out'); }

  /* generic reveals: masked words and blur-to-sharp lines */
  const heads = (el, trig, start = 'top 80%') => { const ws = words(el); G.set(ws, { yPercent: 115 }); G.timeline({ scrollTrigger: { trigger: trig || el, start } }).to(ws, { yPercent: 0, duration: 1.4, ease: 'expo.out', stagger: .05 }); };
  const blurIn = (els, trig, start = 'top 80%', st = .14) => { G.set(els, { autoAlpha: 0, y: 24, filter: 'blur(10px)' }); G.timeline({ scrollTrigger: { trigger: trig, start } }).to(els, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 1.4, ease: 'expo.out', stagger: st, clearProps: 'filter' }, 0); };
  /* section dividers draw themselves in */
  $$('#strip,#modules,#proof,#work,#join,#faq').forEach(sec => { const d = document.createElement('i'); d.className = 'dvl'; d.setAttribute('aria-hidden', 'true'); sec.prepend(d);
    G.fromTo(d, { scaleX: 0 }, { scaleX: 1, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: sec, start: 'top 88%' } }); });

  /* 01b proof strip: two numbers roll like an odometer */
  { const t = G.timeline({ scrollTrigger: { trigger: '#strip', start: 'top 64%' } });
    G.set('.stx b', { autoAlpha: 0 }); t.to('.stx b', { autoAlpha: 1, duration: .5, ease: 'power2.out', stagger: .1 }, 0);
    G.set('.stx', { '--d': 0 }); t.to('.stx', { '--d': 1, duration: 1.8, ease: 'power3.inOut', stagger: .16 }, .4);
    t.from('.stx .cap', { autoAlpha: 0, y: 20, filter: 'blur(8px)', duration: 1.2, ease: 'expo.out', stagger: .14, clearProps: 'filter' }, .6);
    odoStart(od36, t, .1, 1.5, 'power3.out'); odoStart(od2k, t, .2, 1.8, 'power3.out'); }

  /* 05 you own it */
  if ($('#proof')) { G.from('#proof .label', { autoAlpha: 0, y: 16, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#proof', start: 'top 68%' } });
    heads($('#prH'), '#proof', 'top 68%');
    G.set('.own li', { '--d': 0, '--b': '8px', autoAlpha: 0, y: 30 });
    G.timeline({ scrollTrigger: { trigger: '.own ol', start: 'top 82%' } }).to('.own li', { '--d': 1, '--b': '0px', autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: .16 }, 0); }


  /* 04b more-of-it rails: pinned and slid sideways with a soft 3D tilt and parallax (swipeable on phones) */
  const railOn = !mob();
  $$('section.more').forEach(sec => {
    const track = $('.mtrack', sec), cards = $$('.rc', sec); let travel = 0, l0 = 0;
    G.from($$('.mhd>*', sec), { autoAlpha: 0, y: 26, filter: 'blur(8px)', duration: 1.3, ease: 'expo.out', stagger: .12, clearProps: 'filter', scrollTrigger: { trigger: sec, start: 'top 70%' } });
    if (!railOn) return;
    const apply = p => { const x = -p * travel; track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; const vw = innerWidth;
      cards.forEach(c => { const cx = l0 + (c.offsetLeft - track.offsetLeft) + c.offsetWidth / 2 + x, n = (cx - vw / 2) / vw, a = Math.abs(n);
        if (a < .8) $('.rim', c).classList.add('in');
        c.style.setProperty('--ry', (-n * 24).toFixed(2) + 'deg'); c.style.setProperty('--tz', (-a * 230).toFixed(1) + 'px'); c.style.setProperty('--sc', (1 - a * .07).toFixed(3));
        if (c.classList.contains('zm')) c.style.setProperty('--z', (1 + 1.1 * clamp(1 - a * 3.2)).toFixed(3)); }); };
    const meas = () => { track.style.transform = ''; l0 = track.getBoundingClientRect().left; travel = Math.max(0, track.scrollWidth + l0 - innerWidth + 40); };
    ST.create({ trigger: sec, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true, onRefresh: s => { meas(); apply(s.progress); }, onUpdate: s => apply(s.progress) });
  });
  /* 05 you own it: the three points stack like cards; the ones behind sink and dim */
  { const lis = $$('.own li'); lis.forEach((li, i) => { li.style.setProperty('--i', i); li.style.setProperty('--br', 1); });
    lis.slice(0, -1).forEach((li, i) => G.to(li, { scale: .94, '--br': .55, ease: 'none', scrollTrigger: { trigger: lis[i + 1], start: 'top 75%', end: 'top 30%', scrub: true } })); }

  /* 06b faq */
  heads($('#fqH'), '#faq', 'top 75%');
  blurIn('.fqi', '.fql', 'top 85%', .12);

  /* 09 products: the accordion follows the scroll; each card opens into its looping screen */
  const tlW = TL();
  fIn('.wkh', 0, tlW, .05, { y: 14 });
  G.set('.pc', { autoAlpha: 0, y: 90, rotateX: -32, rotateY: i => (i - 1.5) * 9, transformPerspective: 1200, transformOrigin: '50% 100%' });
  tlW.to('.pc', { autoAlpha: 1, y: 0, rotateX: 0, rotateY: 0, duration: .1, stagger: .02, ease: 'power3.out', immediateRender: false }, .02);
  if (fine) pcs.forEach(c => { const qx = G.quickTo(c, 'rotationX', { duration: .8, ease: 'power3.out' }), qy = G.quickTo(c, 'rotationY', { duration: .8, ease: 'power3.out' });
    c.addEventListener('pointermove', e => { if (!c.classList.contains('on')) return; const r = c.getBoundingClientRect(); qy(((e.clientX - r.left) / r.width - .5) * 7); qx(-((e.clientY - r.top) / r.height - .5) * 5); });
    c.addEventListener('pointerleave', () => { qx(0); qy(0); }); });
  ST.create({ trigger: '#work', start: 'top top', end: 'bottom bottom', onUpdate: s => wBandSet(Math.min(pcs.length - 1, Math.floor(clamp((s.progress - .08) / .84) * pcs.length))) });
  pin('#work', tlW);

  /* 10 two ways in */
  if ($('#join')) { const t = G.timeline({ scrollTrigger: { trigger: '#join', start: 'top 86%' } });
    t.from('#join .shead>*', { autoAlpha: 0, y: 26, duration: .9, ease: 'power3.out', stagger: .09 }, 0)
     .from('.jc', { autoAlpha: 0, x: i => mob() ? 0 : (i ? 40 : -40), y: mob() ? 20 : 40, duration: .8, ease: 'power3.out', stagger: .12, onComplete: () => G.set('.jc', { clearProps: 'x,y' }) }, .2); }

  /* 11 end: the M clicks back together (gl.js), the line writes in */
  { const chs = maskChars($('.et h2')), fr = { yPercent: 115, rotate: 3 }; G.set(chs, fr); G.set(['.et p', '.et .ctas', '.et .mail'], { autoAlpha: 0, y: 22 });
    const tE = G.timeline({ paused: true });
    tE.to(chs, { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: { each: .018, from: 'center' } }, 0)
      .to(['.et p', '.et .ctas', '.et .mail'], { autoAlpha: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .1 }, .45);
    let shown = false;
    const endCheck = () => { const sec = $('#end'), r = sec.getBoundingClientRect(); const gl = window.__gl && !window.__glFail && !html.classList.contains('nogl');
      const want = gl ? (window.__gl.ret >= .85 && r.top < innerHeight * .1) : r.top < -innerHeight * .25; if (want !== shown) { shown = want; want ? tE.play() : tE.reverse(); } };
    G.ticker.add(endCheck); }

  /* chrome: scroll thumb, nav backing over flowing sections */
  G.to('.thumb i', { y: () => innerHeight * .34 * .8, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true, invalidateOnRefresh: true } });
  { const y0 = () => lenis ? lenis.scroll : scrollY; let on = false;
    const chk = () => { const w = y0() > 64; if (w !== on) { on = w; html.classList.toggle('navbg', w); } };
    chk(); addEventListener('scroll', chk, { passive: true }); lenis && lenis.on('scroll', chk);
    const groups = { '#how': ['#how'], '#film': ['#film', '#chain', '#connect', '#agent'], '#work': ['#wall', '#work'], '#faq': ['#faq'] };
    Object.entries(groups).forEach(([k, ids]) => { const a = $(`.nlinks a[href="${k}"]`); if (!a) return; const act = new Set();
      ids.filter(id => $(id)).forEach(id => ST.create({ trigger: id, start: 'top 55%', end: 'bottom 55%', onToggle: s => { s.isActive ? act.add(id) : act.delete(id); act.size ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); } })); }); }

  /* ===== round O2: richer motion layer (transform / opacity only) ===== */
  /* scene handoff: the outgoing stage sinks back and dims while the next section slides over it */
  ['#top', '#how', '#film'].forEach(id => { const sec = $(id), st = $('.stage', sec); if (!sec || !st || !sec.nextElementSibling) return;
    G.set(st, { transformOrigin: '50% 100%' });
    G.fromTo(st, { scale: 1, opacity: 1 }, { scale: .93, opacity: id === '#film' ? 1 : .35, ease: 'power1.in', immediateRender: false,
      scrollTrigger: { trigger: sec.nextElementSibling, start: 'top 95%', end: 'top 15%', scrub: .6 } }); });
  /* parallax depth: the wall headline drifts slower than the rows; rail headers lag their cards */
  if ($('#wall')) G.fromTo('#wall .wlh', { y: 50 }, { y: -50, ease: 'none', scrollTrigger: { trigger: '#wall', start: 'top bottom', end: 'bottom top', scrub: 1 } });
  if ($('#wall')) G.fromTo('#wall .wrows', { y: 40 }, { y: -40, ease: 'none', scrollTrigger: { trigger: '#wall', start: 'top bottom', end: 'bottom top', scrub: 1.4 } });
  $$('.more .mhd').forEach(h => G.fromTo(h, { y: 40 }, { y: -30, ease: 'none', scrollTrigger: { trigger: h.closest('.more'), start: 'top bottom', end: 'top top', scrub: 1 } }));
  /* staggered list reveal with a light sweep */
  $$('.own li').forEach((li, i) => { const sw = document.createElement('span'); sw.className = 'swp'; sw.setAttribute('aria-hidden', 'true'); li.appendChild(sw);
    ST.create({ trigger: li, start: 'top 82%', once: true, onEnter: () => G.fromTo(sw, { xPercent: -120, opacity: 1 }, { xPercent: 120, opacity: 0, duration: 1.6, delay: .25 + i * .12, ease: 'power3.inOut' }) }); });
  /* buttons: ripple from the click point */
  if (!reduce) $$('.btn,.dk-cta,.ncta').forEach(b => { b.addEventListener('pointerdown', e => { const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, sp = document.createElement('span');
    sp.className = 'rip'; sp.setAttribute('aria-hidden', 'true'); sp.style.cssText = `left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px;width:${d}px;height:${d}px`; b.appendChild(sp);
    G.fromTo(sp, { scale: 0, opacity: .35 }, { scale: 1, opacity: 0, duration: .9, ease: 'expo.out', onComplete: () => sp.remove() }); }); });
  /* headings: a soft light that follows the pointer while it is over them */
  if (fine && !reduce) $$('.fq h2,.wlh h2,.mh h2,.shead h2,.et h2,.more h2').forEach(h => { h.classList.add('lt');
    h.addEventListener('pointermove', e => { const r = h.getBoundingClientRect(); h.style.setProperty('--sx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); h.style.setProperty('--sy', ((e.clientY - r.top) / r.height - .5).toFixed(3)); h.classList.add('on'); });
    h.addEventListener('pointerleave', () => h.classList.remove('on')); });

  ST.sort(); ST.refresh();
  addEventListener('load', () => ST.refresh());
  document.fonts && document.fonts.ready.then(() => ST.refresh());
}
initFilm();
/* ---------- nav: collapse into the top-right Menu button after the first screen; the panel opens from that corner ---------- */
{
  const nb = $('.nmenu'), np = $('#npanel');
  if (nb && np) {
    let navc = null;
    const chkN = () => { const c = scrollY > Math.min(160, innerHeight * .22); if (c !== navc) { navc = c; html.classList.toggle('navc', c); if (!c) setP(false); } };
    const setP = open => { np.classList.toggle('open', open); nb.setAttribute('aria-expanded', open); nb.setAttribute('aria-label', open ? 'Close the menu' : 'Open the menu'); };
    nb.addEventListener('click', e => { e.stopPropagation(); setP(!np.classList.contains('open')); });
    np.addEventListener('click', e => { if (e.target.closest('a')) setP(false); });
    addEventListener('click', e => { if (np.classList.contains('open') && !np.contains(e.target)) setP(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && np.classList.contains('open')) { setP(false); nb.focus(); } });
    addEventListener('scroll', () => { chkN(); if (np.classList.contains('open') && Math.abs(scrollY - (np._y ?? scrollY)) > 240) setP(false); }, { passive: true });
    new MutationObserver(() => { if (np.classList.contains('open')) np._y = scrollY; }).observe(np, { attributes: true, attributeFilter: ['class'] });
    /* keep the current section marked in the panel too */
    new MutationObserver(() => $$('.nlinks a').forEach(a => { const t = $(`.np-l a[href="${a.getAttribute('href')}"]`); if (t) t.setAttribute('aria-current', a.getAttribute('aria-current') === 'true' ? 'true' : 'false'); }))
      .observe($('.nlinks'), { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    chkN();
  }
}

runLoader();
})();
