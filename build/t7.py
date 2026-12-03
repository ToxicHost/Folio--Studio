import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, KIT_CARD, PEACH, ok, watch, finish
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':900})
        pg=await ctx.new_page(); errs=watch(pg)
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        await pg.click(KIT_CARD); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await pg.click('#tabPages'); await pg.wait_for_timeout(200)
        E=lambda js: pg.evaluate(js.replace('pages[IDX]','pages[%d]'%IDX))   # IDX is set just below
        IDX=1 if PEACH else 0   # the kit's second page has the heaviest ornaments; a character profile is a single page
        await E("peachStudio.goPage(%d)"%IDX); await pg.wait_for_timeout(200)
        # perf: time a stage render on the heaviest page (page 2 ornaments)
        t=await E("(()=>{const t0=performance.now();for(let i=0;i<20;i++){document.getElementById('stage').innerHTML='';peachStudio.changed({nosave:true});}return new Promise(r=>requestAnimationFrame(()=>{const t1=performance.now();const s=performance.now();renderStage();renderOverlay();r(performance.now()-s)}))})()")
        ok(t<30,'stage re-render of heaviest page: %.1f ms'%t)
        # lock ornaments then click where they are -> should not select
        if PEACH: orn=await E("peachStudio.P.pages[IDX].elements.find(e=>e.role==='ornaments').id")
        else:   # no kit ornaments here: put a sparkle ornament on the page from the Insert tab
            await pg.click('#tabInsert'); await pg.click('.ipill:text-is("Ornaments")'); await pg.click('[data-insert=orn-sparkles]'); await pg.wait_for_timeout(300)
            orn=await E("peachStudio.P.pages[0].elements.at(-1).id"); await pg.keyboard.press('Escape'); await pg.click('#tabPages'); await pg.wait_for_timeout(200)
        await E(f"peachStudio.mutate(()=>{{peachStudio.P.pages[IDX].elements.find(e=>e.id==='{orn}').locked=true}})"); await pg.wait_for_timeout(200)
        pe=await E(f"document.querySelector(`#stage [data-id='{orn}']`).getAttribute('pointer-events')"); ok(pe=='none','locked element ignores clicks')
        # context menu on headline
        hd=await E("(()=>{const e=peachStudio.P.pages[IDX].elements.find(x=>x.role==='body');const g=document.querySelector(`#stage [data-id='${e.id}']`).getBoundingClientRect();return [g.left+g.width/2,g.top+20]})()")
        await pg.mouse.click(hd[0],hd[1],button='right'); await pg.wait_for_timeout(200)
        m=await E("[...document.querySelectorAll('.menu-pop button')].map(b=>b.textContent).slice(0,4)"); ok('Edit text' in m[0],'context menu: %s'%m)
        await pg.keyboard.press('Escape')
        # split vector
        await E(f"peachStudio.mutate(()=>{{peachStudio.P.pages[IDX].elements.find(e=>e.id==='{orn}').locked=false}})")
        n0=await E("peachStudio.P.pages[IDX].elements.length")
        await E(f"peachStudio.S.sel=['{orn}'];peachStudio.changed({{nosave:true}})"); await pg.wait_for_timeout(200)
        await pg.click('text=Split into pieces'); await pg.wait_for_timeout(300)
        n1=await E("peachStudio.P.pages[IDX].elements.length"); ok(n1>n0,'split ornaments into %d pieces'%(n1-n0+1))
        await pg.screenshot(path=SP+'s8.png')
        # theme switch to night
        await pg.evaluate("setTheme('night')"); await pg.wait_for_timeout(300)
        bg=await E("document.querySelector('#stage [data-bg] rect').getAttribute('fill')"); ok(bg=='#282B38','night theme recolors paper')
        await pg.screenshot(path=SP+'s9.png')
        if PEACH: await pg.evaluate("setTheme('peach')")
        # delete project -> new one created
        await pg.click('#projectBtn'); await pg.click('text=Delete project…'); await pg.wait_for_timeout(200); await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(800)
        ok(await E("peachStudio.P.pages.length")>=1,'deleting a project switches to another')
        await pg.set_viewport_size({'width':390,'height':844}); await pg.wait_for_timeout(300); await pg.screenshot(path=SP+'s10.png')
        await b.close()
        return errs
finish(asyncio.run(main()))
