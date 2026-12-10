"""Headless scroll-film screenshots for the MIKODES home designs.

usage: /usr/bin/python3 tools/shoot.py <url> <out_prefix> [--w 1440 --h 900] [--stops 0,10,20,...] [--wait 1.2]
  --stops are percentages of the total scroll height. Each stop writes <out_prefix>-<pct>.jpg.
  Console errors are printed at the end. Uses software WebGL, so 3D renders (slowly) without a GPU.
"""
import sys, argparse, asyncio
from playwright.async_api import async_playwright

ap = argparse.ArgumentParser()
ap.add_argument("url"); ap.add_argument("out")
ap.add_argument("--w", type=int, default=1440); ap.add_argument("--h", type=int, default=900)
ap.add_argument("--stops", default="0,8,16,25,33,42,50,58,66,75,83,92,100")
ap.add_argument("--wait", type=float, default=1.4)
ap.add_argument("--mobile", action="store_true")
a = ap.parse_args()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--headless=new"])
        ctx = await b.new_context(viewport={"width": a.w, "height": a.h}, device_scale_factor=1,
                                  is_mobile=a.mobile, has_touch=a.mobile)
        pg = await ctx.new_page()
        errs = []
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        try:
            await pg.goto(a.url, wait_until="domcontentloaded", timeout=45000)
        except Exception as e:
            errs.append(f"goto: {e}".splitlines()[0])
        await pg.wait_for_timeout(12000)
        total = await pg.evaluate("document.documentElement.scrollHeight - innerHeight")
        for s in [float(x) for x in a.stops.split(",")]:
            y = int(total * s / 100)
            await pg.evaluate(f"window.__lenis ? window.__lenis.scrollTo({y},{{immediate:true}}) : window.scrollTo(0,{y})")
            await pg.wait_for_timeout(int(a.wait * 1000))
            await pg.screenshot(path=f"{a.out}-{int(s):03d}.jpg", type="jpeg", quality=72)
        print("total scroll px:", total)
        print("\n".join(errs) or "no console errors")
        await b.close()

asyncio.run(main())
