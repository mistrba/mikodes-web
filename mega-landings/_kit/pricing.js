/* MIKODES platform pages: pricing renderer (2026-12-08). The owner sets prices: every figure lives in the page's own
   pricing.json, never in HTML. Markup: <div data-pricing="pricing.json"></div>. A plan with "price": null shows
   "On request". An optional "draft": true shows a "Draft" note above the plans.
   pricing.json:
   { "currency": "EUR", "draft": true, "note": "…",
     "plans": [ { "id": "monthly", "name": "Monthly", "price": 19.99, "period": "month" | "once" | "quote",
                  "lead": "one line", "features": ["…"], "cta": { "label": "…", "href": "mailto:…" }, "featured": true } ],
     "compare": { "rows": [ ["Feature", true, "text", false] ] },
     "included": ["what you pay yourself, e.g. your own Claude and hosting"] } */
(function () {
  'use strict';
  var SYM = { EUR: '€', USD: '$', GBP: '£' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(v, cur) {
    var s = SYM[cur] || (cur + ' ');
    var n = Number(v), whole = Math.round(n) === n;
    return s + n.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  }
  function render(box, d) {
    box.textContent = '';
    if (d.draft) { var dr = el('p', 'pr-draft'); dr.appendChild(el('b', null, 'Draft. ')); dr.appendChild(document.createTextNode(d.note || 'Prices may change.')); box.appendChild(dr); }
    var grid = el('div', 'pr-grid');
    (d.plans || []).forEach(function (p) {
      var c = el('article', 'pr-card' + (p.featured ? ' on' : ''));
      c.appendChild(el('h3', 'pr-name', p.name));
      var pr = el('p', 'pr-price');
      if (p.price == null) pr.appendChild(el('b', null, 'On request'));
      else { pr.appendChild(el('b', null, money(p.price, d.currency || 'EUR'))); pr.appendChild(el('small', null, p.period === 'month' ? ' / month' : p.period === 'user' ? ' / user / month' : p.period === 'year' ? ' / year' : p.period === 'once' ? ' once' : '')); }
      c.appendChild(pr);
      if (p.lead) c.appendChild(el('p', 'pr-lead', p.lead));
      if (p.features && p.features.length) { var ul = el('ul', 'pr-f'); p.features.forEach(function (f) { ul.appendChild(el('li', null, f)); }); c.appendChild(ul); }
      if (p.cta) { var a = el('a', 'btn ' + (p.featured ? 'solid' : 'line')); a.href = p.cta.href; a.setAttribute('data-roll', ''); a.appendChild(el('span', 't', p.cta.label)); c.appendChild(a); }
      grid.appendChild(c);
    });
    box.appendChild(grid);
    if (d.compare && d.compare.rows && d.compare.rows.length) {
      var t = el('table', 'pr-cmp'), th = el('thead'), hr = el('tr');
      hr.appendChild(el('th', null, ''));
      (d.plans || []).forEach(function (p) { hr.appendChild(el('th', null, p.name)); });
      th.appendChild(hr); t.appendChild(th);
      var tb = el('tbody');
      d.compare.rows.forEach(function (r) {
        var tr = el('tr'); tr.appendChild(el('th', null, r[0]));
        r.slice(1).forEach(function (v) { tr.appendChild(el('td', v === true ? 'y' : v === false ? 'n' : '', v === true ? '✓' : v === false ? '—' : String(v))); });
        tb.appendChild(tr);
      });
      t.appendChild(tb); box.appendChild(t);
    }
    if (d.example && d.example.rows) {
      var ex = el('div', 'pr-ex'); ex.appendChild(el('h4', null, d.example.title || 'Example month'));
      var tbl = el('table', 'pr-ext'), tb2 = el('tbody');
      d.example.rows.forEach(function (r, i) { var tr = el('tr', i === d.example.rows.length - 1 ? 'tot' : null); tr.appendChild(el('th', null, r[0])); tr.appendChild(el('td', null, r[1])); tb2.appendChild(tr); });
      tbl.appendChild(tb2); ex.appendChild(tbl); if (d.example.note) ex.appendChild(el('p', 'pr-exn', d.example.note)); box.appendChild(ex);
    }
    if (d.included && d.included.length) {
      var inc = el('div', 'pr-inc'); inc.appendChild(el('h4', null, 'You pay these yourself'));
      var ul2 = el('ul'); d.included.forEach(function (f) { ul2.appendChild(el('li', null, f)); }); inc.appendChild(ul2); box.appendChild(inc);
    }
  }
  function load(box) {
    var src = box.getAttribute('data-pricing');
    if (window.MK_PRICING) { render(box, window.MK_PRICING); return; }   // file:// fallback: a pricing.js next to the page can set window.MK_PRICING
    fetch(src, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { render(box, d); })
      .catch(function () { box.textContent = 'Plans could not load. Write to mikodes.team@gmail.com.'; });
  }
  function go() { Array.prototype.forEach.call(document.querySelectorAll('[data-pricing]'), load); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
