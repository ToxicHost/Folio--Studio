import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, ok, watch, finish
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page()
        errs=watch(pg)
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("!!document.getElementById('home')"),'first run opens start screen')
        await pg.screenshot(path=SP+'h0.png')
        await pg.click('.hkind:has-text("Zine or magazine")'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SP+'h1.png')
        await pg.fill('.hname','Night Market'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        st=await pg.evaluate("[folio.P.name, folio.P.pages.length, folio.P.themeId, projects.length, !!document.querySelector('.tour')]")
        ok(st[:4]==['Night Market',4,'studio',1],'zine created in the first look, placeholder removed: %s'%st); ok(st[4],'tour starts')
        await pg.screenshot(path=SP+'h2.png')
        await pg.click('.tourcard .btn >> text=Skip'); await pg.wait_for_timeout(200)
        await pg.click('#designPanel .tcard[title="Riso Print"]'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("folio.P.themeId")=='riso','a look is chosen in the Design tab, right after creating the project')
        await pg.click('text=Customize'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("!theme().builtin && folio.P.themeId!=='riso'"),'Customize creates an editable theme')
        await pg.select_option('.frow select >> nth=0','Impact, Haettenschweiler, Arial Narrow'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("theme().fonts.headline.startsWith('Impact')"),'font change applies')
        await pg.click('text=Light ↔ dark'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SP+'h3.png')
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('folio-themes')).length")==1,'theme saved to shared library')
        await pg.click('text=All themes'); await pg.wait_for_timeout(300); await pg.screenshot(path=SP+'h4.png')
        # empty page hint
        await pg.evaluate("folio.mutate(()=>{folio.P.pages.push(newPage());folio.S.pageIdx=4},null,{structure:true})"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("!document.getElementById('emptyHint').classList.contains('hidden')"),'empty page shows guidance')
        await pg.click('#emptyHint >> text=Use a layout'); await pg.wait_for_timeout(500)
        await pg.click('.tpl:has-text("Cover")'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("folio.P.pages.length==5 && folio.P.pages[4].elements.length>0"),'layout fills the empty page')
        await b.close()
        return errs
finish(asyncio.run(main()))
