"""QA for one platform page. Prints a JSON report.

usage (always through the shared Chrome lock, one Chrome at a time):
  lockf -t 900 /private/tmp/claude-501/s/859812120258/scratchpad/chrome.lock \
    taskpolicy -b /usr/bin/python3 qa.py "file:///Users/mistrba/MIKODES-BRAIN/DESIGN/mega-landings/chain/index.html"

Checks at 1440x900 and 390x844 (mobile): console errors, horizontal overflow, smallest text
outside mockups and inside mockups (.win, .phone, .term, [data-mock]), 3D on, scroll height,
required lines present, banned words in the HTML.
"""
import json
import re
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1]
BANNED = [r"€", r"19\.99", r"2,500", r"telegram", r"t\.me/", r"chatgpt", r"openai", r"gemini",
          r"certified", r"guarantee", r"hey@mikodes", r"\bcompliant\b", r"testimonial", r"\b\d(\.\d)? ?(stars?|★)"]
REQUIRED = ["Plans are announced at launch", "Claude and Claude Code are trademarks of Anthropic",
            "mikodes.team@gmail.com", "early access"]
MOCK = ".win, .phone, .term, [data-mock]"
MIN_FONT = """(mock) => { const out = {min: 99, text: ''};
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el) continue;
    if (el.closest('svg, .ask, .mnav, template, script, style, [aria-hidden="true"]')) continue;
    const inMock = !!el.closest(mock); if (inMock !== (arguments[0] === true)) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const fs = parseFloat(cs.fontSize); if (fs < out.min) { out.min = fs; out.text = t.slice(0, 48); }
  } return out; }"""


def check(p, w, h, mobile):
    b = p.chromium.launch(channel="chrome", headless=True,
                          args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--headless=new"])
    ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text[:160]) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(("pageerror " + str(e))[:160]))
    pg.goto(URL, wait_until="load", timeout=60000)
    try:
        pg.wait_for_function("document.documentElement.classList.contains('gl-on')"
                             " || document.documentElement.classList.contains('nogl')", timeout=20000)
    except Exception:
        pass
    pg.wait_for_timeout(1500)
    # walk the page so scroll-triggered content is laid out, then measure
    total = pg.evaluate("document.documentElement.scrollHeight - innerHeight")
    for y in range(0, total + 1, max(400, h)):
        pg.evaluate(f"window.__lenis ? window.__lenis.scrollTo({y},{{immediate:true}}) : scrollTo(0,{y})")
        pg.wait_for_timeout(120)
    res = {
        "viewport": f"{w}x{h}",
        "scroll_height": total + h,
        "overflow_x": pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"),
        "gl_on": pg.evaluate("document.documentElement.classList.contains('gl-on')"),
        "min_text_outside_mockups": pg.evaluate(MIN_FONT.replace("arguments[0] === true", "false"), MOCK),
        "min_text_inside_mockups": pg.evaluate(MIN_FONT.replace("arguments[0] === true", "true"), MOCK),
        "console_errors": errs,
    }
    if not mobile:
        html = pg.content()
        low = html.lower()
        res["banned_hits"] = sorted({m.group(0) for pat in BANNED for m in re.finditer(pat, low)})
        res["missing_required"] = [s for s in REQUIRED if s.lower() not in low]
    b.close()
    return res


with sync_playwright() as p:
    out = {"url": URL, "desktop": check(p, 1440, 900, False), "mobile": check(p, 390, 844, True)}
print(json.dumps(out, indent=1, ensure_ascii=False))
