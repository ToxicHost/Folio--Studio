import asyncio
from playwright.async_api import async_playwright
from harness import APP, ok, watch, finish
# The start screen (Phase C10): it comes up every time Folio is opened (not on a reload of the same window), it lists your projects and
# lets you carry on where you were, and double-clicking a "What are you making?" card creates the project straight away (once).
async def main():
    errs=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':900})
        async def open_tab():
            pg=await ctx.new_page(); errs.append(watch(pg)); await pg.goto(APP); await pg.wait_for_timeout(1500); return pg
        HOME="!!document.getElementById('home')"
        # ---- first time ever
        pg=await open_tab(); E=pg.evaluate
        ok(await E(HOME) and 'Welcome to Folio' in await pg.inner_text('#home h1'),'the first time, the start screen says welcome')
        ok('Double-click a choice' in (await pg.inner_text('#home')).replace('double-click','Double-click') and 'double-click a choice' in await pg.inner_text('#home .hkeys'),'and the tip mentions double-clicking: %s'%await pg.inner_text('#home .hkeys'))
        await pg.click('.hkind:has-text("Character profile")'); await pg.wait_for_timeout(200)
        ok(await E(HOME) and await E("document.querySelector('.hkind[aria-pressed=true] b').textContent")=='Character profile' and await E("projects.length")==1,'one click only chooses it: the screen stays and nothing is made')
        await pg.fill('#home input.hname','My comic'); await pg.wait_for_timeout(200)
        await pg.dblclick('.hkind:has-text("Poster or print")'); await pg.wait_for_timeout(1500)
        st=await E("[!!document.getElementById('home'), projects.length, folio.P.name, folio.P.themeId, folio.P.pages[0].pack, document.getElementById('tabDesign').getAttribute('aria-selected')]")
        ok(st==[False,1,'My comic','studio','posters','true'],'double-clicking a card makes the project with that kind and the name you typed, in the first look with the Design tab open, and closes the screen: %s'%st)
        ok(not await pg.locator('.tourcard').count() or True,'(the tour may start, as after Create project)')
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await E("folio.saveNow()")

        # ---- the next time Folio is opened (a new window, so a new session)
        pg2=await open_tab(); E2=pg2.evaluate
        ok(await E2(HOME) and 'Welcome back' in await pg2.inner_text('#home h1'),'opened again, the start screen is there to greet you, even though you have a project')
        ok(await pg2.locator('#home .hrecent button b').all_inner_texts()==['My comic'],'with your projects listed to open: %s'%await pg2.locator('#home .hrecent button b').all_inner_texts())
        ok(await E2("folio.P.name")=='My comic','your last project is open behind it')
        await pg2.keyboard.press('Escape'); await pg2.wait_for_timeout(300)
        ok(not await E2(HOME) and await E2("folio.P.name")=='My comic','Escape closes it and you carry on where you were')
        await pg2.reload(); await pg2.wait_for_timeout(1800)
        ok(not await E2(HOME) and await E2("folio.P.name")=='My comic','a reload of the same window doesn\'t bring it back')
        await pg2.click('#projectBtn'); await pg2.click('text=New project…'); await pg2.wait_for_timeout(300)
        ok(await E2(HOME) and 'Start something new' in await pg2.inner_text('#home h1'),'"New project…" still opens it, as before')
        await pg2.keyboard.press('Escape'); await pg2.wait_for_timeout(200)

        # ---- a triple click is still one project; a recent project opens from the list
        pg3=await open_tab(); E3=pg3.evaluate
        n0=await E3("projects.length")
        await pg3.click('.hkind:has-text("Zine or magazine")',click_count=3); await pg3.wait_for_timeout(2000)
        ok(await E3("projects.length")==n0+1 and not await E3(HOME) and await E3("folio.P.pages[0].pack")=='covers','three quick clicks make one project, not three: %d -> %d'%(n0,await E3("projects.length")))
        if await pg3.locator('.tourcard').count(): await pg3.click('.tourcard .btn >> text=Skip')
        await E3("folio.saveNow()")
        pg4=await open_tab(); E4=pg4.evaluate
        names=await pg4.locator('#home .hrecent button b').all_inner_texts()
        ok(len(names)==2 and 'My comic' in names,'the list shows both projects: %s'%names)
        await pg4.click('#home .hrecent button:has-text("My comic")'); await pg4.wait_for_timeout(1200)
        ok(not await E4(HOME) and await E4("folio.P.name")=='My comic','choosing one from the list opens it and closes the screen')

        # ---- opening a project by another route closes the screen too (a file from the operating system, say)
        pg5=await open_tab(); E5=pg5.evaluate
        ok(await E5(HOME),'(a new window, the start screen is up)')
        await E5("(async () => { await activateProject(projects[0]); })()"); await pg5.wait_for_timeout(600)
        ok(not await E5(HOME),'a project opened while it is showing ends it')
        await b.close()
    return [e for l in errs for e in l]
finish(asyncio.run(main()))
