/* Scales every .fit device (drawn at a fixed design size) to the width of its box. */
(function () {
  var els = [].slice.call(document.querySelectorAll('.fit'));
  function one(el) {
    var w = parseFloat(getComputedStyle(el).getPropertyValue('--w')) || 1;
    el.style.setProperty('--k', (el.clientWidth / w).toFixed(4));
  }
  function all() { els.forEach(one); }
  all();
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(all); els.forEach(function (e) { ro.observe(e); }); }
  addEventListener('resize', all);
  addEventListener('load', all);
})();
