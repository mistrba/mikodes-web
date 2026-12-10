"""Capture the three platform demo cards as flat textures for the shard-to-screen assembly in gl.js."""
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True, args=["--headless=new"])
        ctx = await b.new_context(viewport={"width": 1900, "height": 1100}, device_scale_factor=2)
        pg = await ctx.new_page()
        await pg.goto("http://localhost:9217/final.html", wait_until="domcontentloaded")
        await pg.wait_for_timeout(8000)
        await pg.add_style_tag(content="#gl{display:none!important} .toyw,.pb,.pin{transform:none!important;rotate:none!important;scale:none!important;translate:none!important;opacity:1!important;visibility:visible!important;clip-path:none!important} .gcard.dm{width:821px!important;max-width:none!important;clip-path:none!important;transform:none!important;rotate:none!important;translate:none!important;scale:none!important} html,body,main{background:transparent!important} body>*:not(main){visibility:hidden!important} .plat .pin>*:not(.pb){visibility:hidden!important} html{--assembled:1} .gcard.dm, .gcard.dm *{opacity:1!important;visibility:visible!important;transform:none!important;filter:none!important;animation:none!important;transition:none!important} .gcard.dm{background:#121214!important;backdrop-filter:none!important;box-shadow:none!important} .gcard.dm .glow,.gcard.dm::after{display:none!important}")
        for k, sel in [("chain", "#chD"), ("connect", "#coD"), ("agent", "#agD")]:
            await pg.evaluate("s=>{for(let e=document.querySelector(s);e&&e!==document.documentElement;e=e.parentElement){e.style.setProperty('opacity','1','important');e.style.setProperty('visibility','visible','important');e.style.setProperty('filter','none','important');e.style.setProperty('clip-path','none','important');e.style.setProperty('transform','none','important')}}", sel)
            el = pg.locator(sel)
            await el.scroll_into_view_if_needed()
            await pg.wait_for_timeout(600)
            bb = await el.bounding_box(); print(k, bb, await pg.evaluate("s=>getComputedStyle(document.querySelector(s)).transform+\"|\"+getComputedStyle(document.querySelector(s).parentElement).transform", sel))
            await el.screenshot(path=f"/tmp/_card_{k}.png", animations="disabled", omit_background=True)
        await b.close()
asyncio.run(main())
