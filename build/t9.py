import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, ok, watch, finish
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page()
        errs=watch(pg)
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.click('.hkind:has-text("Zine or magazine")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200); await pg.evaluate("setTheme('riso')"); await pg.wait_for_timeout(300)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await pg.evaluate("folio.goPage(1)"); await pg.wait_for_timeout(200)
        await pg.evaluate("(()=>{const e=folio.P.pages[1].elements.find(x=>x.role==='headline');e.text='Juniper';const b=folio.P.pages[1].elements.find(x=>x.role==='body');b.text='Body copy sits here in the theme ink, with a deck above and the pull quote below.\\n\\nA second paragraph keeps the column honest.';const q=folio.P.pages[1].elements.find(x=>x.role==='accent');q.text='“Bright enough to read across the room.”';folio.S.sel=[e.id];folio.changed()})()"); await pg.wait_for_timeout(300)
        await pg.locator('#inspector .sw.custom').first.click(); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("!!document.querySelector('.pk-sv')"),'colour picker opens on the headline colour')
        await pg.screenshot(path=SP+'n6.png'); await b.close()
        return errs
finish(asyncio.run(main()))
