import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, ok, watch, finish
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':900})
        pg=await ctx.new_page()
        errs=watch(pg)
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("typeof folio==='object' && !!document.getElementById('stage')"),'app boots')
        await pg.screenshot(path=SP+'s1.png')
        await b.close()
        return errs
finish(asyncio.run(main()))
