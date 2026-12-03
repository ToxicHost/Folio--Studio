import asyncio,json
from playwright.async_api import async_playwright
from harness import SP, APP, ART, ok, watch, finish
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':900})
        pg=await ctx.new_page(); errs=watch(pg)
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        E=pg.evaluate
        await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1000)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        info=await E("[folio.P.themeId, folio.P.pages.length, folio.P.pages[0].grain, document.querySelector('#stage [data-bg] rect').getAttribute('fill')]")
        ok(info==['studio',1,False,'#FFFFFF'],'blank project: white Studio page %s'%info)
        await pg.screenshot(path=SP+'n0.png')
        # basics project
        await pg.click('#projectBtn'); await pg.click('text=New project…'); await pg.wait_for_timeout(300)
        await pg.click('.hkind:has-text("Zine or magazine")'); await pg.fill('.hname','Zine test'); await pg.click('text=Create project'); await pg.wait_for_timeout(1000)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await E("folio.mutate(()=>{folio.P.pages.push(instantiateBasic(4),instantiateBasic(5))},null,{structure:true})")
        ok(await E("folio.P.pages.length")==6,'zine + extra layouts = 6 pages')
        await E("folio.goPage(1)"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SP+'n1.png')
        # place art in feature page
        art=await E("folio.P.pages[1].elements.find(e=>e.role==='art').id")
        await E(f"folio.S.sel=['{art}'];folio.changed({{nosave:true}})"); await pg.wait_for_timeout(200)
        async with pg.expect_file_chooser() as fc: await pg.click('.dropzone')
        await (await fc.value).set_files(ART); await pg.wait_for_timeout(1200)
        chips=await E("document.querySelectorAll('.artChip').length"); ok(chips>=3,'palette extracted: %d colours'%chips)
        await pg.click('text=Use as dark page'); await pg.wait_for_timeout(300)
        pal=await E("[folio.P.pages[1].ownColors, folio.P.pages[1].palette]"); ok(pal[0] and pal[1]['paper']<'#5','dark page palette applied %s'%pal[1])
        await E("folio.S.sel=[];folio.changed({nosave:true})"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SP+'n2.png')
        # swatch via picker on headline colour
        hd=await E("folio.P.pages[1].elements.find(e=>e.role==='headline').id")
        await E(f"folio.S.sel=['{hd}'];folio.changed({{nosave:true}})"); await pg.wait_for_timeout(300)
        btn=pg.locator('#inspector .sw.custom').first
        await btn.click(); await pg.wait_for_timeout(200)
        sv=await E("(()=>{const r=document.querySelector('.pk-sv').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        await pg.mouse.click(sv[0]+sv[2]*.9, sv[1]+sv[3]*.1); await pg.wait_for_timeout(200)
        c=await E(f"folio.P.pages[1].elements.find(e=>e.id==='{hd}').color"); ok(c.startswith('#'),'picker sets custom colour %s'%c)
        await pg.screenshot(path=SP+'n3.png')
        await pg.click('text=Save as project swatch'); await pg.fill('.pk-add input','Hot pink'); await pg.click('.pk-add .btn'); await pg.wait_for_timeout(300)
        c2=await E(f"folio.P.pages[1].elements.find(e=>e.id==='{hd}').color"); sw=await E("folio.P.swatches")
        ok(c2.startswith('$') and sw[0]['name']=='Hot pink','swatch saved and applied %s'%c2)
        # edit swatch -> element follows
        await E("folio.mutate(()=>{folio.P.swatches[0].color='#00AA55'},null,{all:true})"); await pg.wait_for_timeout(300)
        fill=await E(f"document.querySelector(`#stage [data-id='{hd}'] text:last-of-type`).getAttribute('fill')")
        ok(fill=='#00AA55','element follows swatch edit (%s)'%fill)
        rec=await E("folio.P.recent"); ok(len(rec)>=1,'recent colours recorded %s'%rec[:2])
        # theme switch on basics page 0 to pop
        await E("folio.goPage(0)"); await E("setTheme('pop')"); await pg.wait_for_timeout(300)
        await E("folio.goPage(3)"); await pg.wait_for_timeout(300); await pg.screenshot(path=SP+'n4.png')
        await E("setTheme('neon')"); await pg.wait_for_timeout(300); await pg.screenshot(path=SP+'n5.png')
        # save to file (stubbed handle)
        await E("""window.__writes=[];window.showSaveFilePicker=async()=>({name:'zine.folio.json',queryPermission:async()=>'granted',requestPermission:async()=>'granted',createWritable:async()=>{const c=[];return{write:async b=>c.push(b),close:async()=>window.__writes.push(c)}}})""")
        await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(800)
        st=await E("[window.__writes.length, document.getElementById('saveState').textContent]"); ok(st==[1,'Saved to zine.folio.json'],'Ctrl+S writes file: %s'%st)
        blob=await E("window.__writes[0][0].text()"); j=json.loads(blob); ok(j['format']=='FOLIO-1' and len(j['assets'])==1,'file has project + image')
        await E("folio.mutate(()=>{folio.P.name='Zine test 2'})"); await pg.wait_for_timeout(300)
        ok(await E("document.getElementById('saveState').textContent")=='Unsaved changes','edit marks file dirty')
        await pg.wait_for_timeout(4800)
        ok(await E("window.__writes.length")==2,'autosave writes the file after a pause')
        pers=await E("navigator.storage.persisted()"); print('persisted:',pers)
        await b.close()
        return errs
finish(asyncio.run(main()))
