/* Agent round 6 motion (agent6 2026-12-10): 4-step rail, pop-out lift, one approval moment. Off with prefers-reduced-motion. */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  var html = document.documentElement; html.classList.add('r6');
  var $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  /* rail: steps rise and the line draws as the section scrolls in */
  var fl = document.getElementById('rail'), steps = fl ? $$('#rail > .fl-s') : [], tk = 0;
  function rail() {
    tk = 0; if (!fl) return;
    var vh = innerHeight, multi = steps.length > 1 && Math.abs(steps[0].offsetTop - steps[1].offsetTop) < 4;
    if (multi) {
      var r = fl.getBoundingClientRect(), p = Math.max(0, Math.min(1, (vh * .9 - r.top) / Math.max(1, Math.min(r.height, vh) * .6))) * steps.length;
      steps.forEach(function (s, i) { if (p > i) s.classList.add('on'); if (p > i + .7) s.classList.add('ln'); });
    } else steps.forEach(function (s) { if (s.getBoundingClientRect().top < vh * .88) s.classList.add('on'); });
  }
  addEventListener('scroll', function () { if (!tk) tk = requestAnimationFrame(rail); }, { passive: true });
  addEventListener('resize', rail); rail();
  /* pop-out cards lift 150 ms after their device */
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -15% 0px' });
  $$('.ctl-stage, .fl-st, .cp-stage, .g-i, .uc-st').forEach(function (el) { if (el.querySelector('.upop')) { el.classList.add('pzr'); io.observe(el); } });
  /* approval moment: Approve pulses once, then the row flips to Done and the audit log gets the entry */
  var row = document.getElementById('ctlRow'), log = document.getElementById('ctlLog');
  if (row) {
    var io2 = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; io2.disconnect();
      var b = row.querySelector('.ctl-ok');
      setTimeout(function () { b.classList.add('pu'); }, 700);
      setTimeout(function () { row.classList.add('dn'); if (log) log.classList.add('dn'); }, 1900);
    }, { threshold: .6 });
    io2.observe(row);
  }
})();
