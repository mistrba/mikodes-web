"""Capture the three demo cards at their natural layout for several viewports.
Writes assets/home/cards/<key>-<width>.webp and cards.json; gl.js picks the variant nearest the live card width,
so the tile texture has the live card's aspect (no crop, no squash)."""
import asyncio, json, subprocess, os
from playwright.async_api import async_playwright
OUT = "assets/home/cards"; VPS = [(1000,600),(1140,680),(1280,720),(1440,900),(1680,1000),(1920,1080)]
CSS = ("#gl{display:none!important} html{--assembled:1} .gcard.dm{opacity:1!important;visibility:visible!important;filter:none!important} .gcard.dm *{animation:none!important;transition:none!important}"
       ".gcard.dm{transform:none!important;rotate:none!important;translate:none!important;scale:none!important;background:#121214!important;backdrop-filter:none!important;box-shadow:none!important;clip-path:none!important}"
       ".gcard.dm .glow,.gcard.dm::after{display:none!important} .gcard.dm .cn{visibility:hidden!important}")
async def main():
    man = {"chain": [], "connect": [], "agent": []}
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True, args=["--headless=new"])
        for vw, vh in VPS:
            ctx = await b.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2)
            pg = await ctx.new_page(); await pg.goto("http://localhost:9217/final.html"); await pg.wait_for_timeout(7000)
            await pg.add_style_tag(content=CSS); warm_left = [1, 1, 1]
            for k, sel, sec in [("connect", "#coD", "#connect"), ("agent", "#agD", "#agent"), ("chain", "#chD", "#chain")] * 2:  # first pass warms every scrubbed timeline; the second pass is saved
                await pg.evaluate("s=>{for(let e=document.querySelector(s);e&&e!==document.documentElement;e=e.parentElement){e.style.setProperty('opacity','1','important');e.style.setProperty('visibility','visible','important');e.style.setProperty('filter','none','important');e.style.setProperty('clip-path','none','important')}}", sel)
                await pg.evaluate("s=>{const e=document.querySelector(s);const ts=(window.ScrollTrigger?ScrollTrigger.getAll():[]).filter(t=>t.trigger===e&&t.vars.start==='top top');const y=ts.length?ts[0].start+(ts[0].end-ts[0].start)*.97:e.getBoundingClientRect().top+scrollY+(e.offsetHeight-innerHeight)*.97; window.__lenis.scrollTo(y,{immediate:true})}", sec)
                await pg.wait_for_timeout(2200)
                w, h = await pg.evaluate("s=>{const e=document.querySelector(s);return [e.offsetWidth,e.offsetHeight]}", sel)
                warm = warm_left.pop(0) if warm_left else 0
                if warm or any(abs(v[0]-w) < 12 for v in man[k]): continue
                png = f"/private/tmp/claude-501/s/358036217363/scratchpad/_c_{k}_{w}.png"
                el = pg.locator(sel); await el.screenshot(path=png, animations="disabled")
                f = f"{k}-{w}.webp"
                subprocess.run(["/opt/homebrew/bin/cwebp", "-q", "86", "-quiet", png, "-o", f"{OUT}/{f}"], check=True)
                man[k].append([w, h, f]); print(vw, vh, k, w, h)
            await ctx.close()
        await b.close()
    json.dump(man, open(f"{OUT}/cards.json", "w"))
asyncio.run(main())
