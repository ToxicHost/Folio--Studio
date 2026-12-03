import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, KIT_CARD, fill_copy, ok, watch, finish
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':900})
        pg=await ctx.new_page(); errs=watch(pg)
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        await pg.click(KIT_CARD); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await pg.click('#tabPages'); await pg.wait_for_timeout(200)
        await fill_copy(pg,200)
        # select body text to view text inspector
        await pg.evaluate("peachStudio.S.sel=[peachStudio.P.pages[0].elements.find(e=>e.role==='body').id];peachStudio.changed({nosave:true})"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SP+'d0.png')
        await pg.evaluate("document.getElementById('inspector').scrollTop=700"); await pg.wait_for_timeout(100)
        await pg.screenshot(path=SP+'d0b.png')
        await pg.click('#themeBtn'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("document.getElementById('tabDesign').getAttribute('aria-selected')==='true'"),'Design button opens the Design tab')
        await pg.screenshot(path=SP+'d1.png')
        for btn,shot in [('#fontsBtn','d2'),('#exportBtn','d3')]:
            await pg.click(btn); await pg.wait_for_timeout(300)
            ok(await pg.evaluate("document.getElementById('dlg').open"),btn+' opens a dialog')
            await pg.screenshot(path=SP+shot+'.png'); await pg.keyboard.press('Escape')
        await pg.click('#projectBtn'); await pg.click('text=New project…'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("!!document.getElementById('home')"),'New project… opens the start screen')
        await pg.screenshot(path=SP+'d4.png'); await pg.keyboard.press('Escape')
        await pg.set_viewport_size({'width':390,'height':844}); await pg.wait_for_timeout(400); await pg.screenshot(path=SP+'d5.png')
        await b.close()
        return errs
finish(asyncio.run(main()))
