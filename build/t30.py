import asyncio, io, zipfile, re
from playwright.async_api import async_playwright
from harness import SP, APP, ok, watch, finish
# Comic output (Phase C3, C4): reading right to left in the spread view, splitting a panel in two, and the CBZ file.
async def dl(pg, action):
    async with pg.expect_download(timeout=120000) as d:
        await action()
    v=await d.value; path=SP+'out_'+v.suggested_filename; await v.save_as(path); return path
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True); pg=await ctx.new_page(); errs=watch(pg); E=pg.evaluate; K=pg.keyboard.press
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.click('.hkind:has-text("Comic or manga")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await E("folio.mutate(() => { for (let i = 0; i < 2; i++) folio.P.pages.push(instantiateLayout(...findLayout('Comic: Four panels'))); }, null, { structure: true })")   # five pages in all
        TOAST="document.getElementById('toast') ? document.getElementById('toast').textContent : ''"

        # ---- reading direction and the spread view
        SP_OF="(() => folio.P.pages.map((p, i) => { const s = spreadOf(p); return [s.left, s.mateIdx]; }))()"
        await E("setSpread(true)"); await E("lsSet('folio-reading','ltr')")
        ltr=await E(SP_OF)
        ok(ltr==[[False,None],[True,2],[False,1],[True,4],[False,3]],'left to right: the cover stands alone on the right, then 2|3 and 4|5 with the odd pages on the left: %s'%ltr)
        await pg.click('#zoomPct'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.menu-pop >> text="Read right to left (manga)"').count()==1,'the zoom menu offers right to left')
        await pg.click('.menu-pop >> text="Read right to left (manga)"'); await pg.wait_for_timeout(300)
        ok(await E("localStorage.getItem('folio-reading')")=='rtl' and 'right to left' in await E(TOAST),'choosing it is remembered and says so: %s'%await E(TOAST))
        rtl=await E(SP_OF)
        ok(rtl==[[True,None],[False,2],[True,1],[False,4],[True,3]],'right to left: the cover stands alone on the left, then 3|2 and 5|4 with the odd pages on the right: %s'%rtl)
        await E("folio.goPage(1)"); await pg.wait_for_timeout(500)
        side=await E("(() => { const m = document.getElementById('mate').getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return [m.left < s.left, m.width > 0]; })()")
        ok(side==[True,True],'on page 2 the facing page is drawn on its left')
        await pg.screenshot(path=SP+'c4_rtl.png')
        await pg.click('#zoomPct'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.menu-pop >> text="Read left to right"').count()==1,'and the menu now offers the way back')
        await pg.click('.menu-pop >> text="Read left to right"'); await pg.wait_for_timeout(300)
        await E("folio.goPage(1)"); await pg.wait_for_timeout(400)
        ok(await E("(() => { const m = document.getElementById('mate').getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return m.left > s.left; })()"),'back to left to right, the facing page is on the right of page 2')
        await E("setSpread(false)")

        # ---- splitting a panel
        await E("folio.goPage(1)"); await pg.wait_for_timeout(300)
        z=await E("folio.S.zoom"); r=await E("(() => { const e = folio.P.pages[1].elements[0]; return { id: e.id, x: e.x, y: e.y, w: e.w, h: e.h }; })()")
        await E("(() => { const e = folio.P.pages[1].elements[0]; folio.S.sel = [e.id]; folio.changed({ all: true }); })()"); await pg.wait_for_timeout(300)
        st=await E("(() => { const q = document.getElementById('stage').getBoundingClientRect(); return [q.left, q.top]; })()")
        await pg.mouse.click(st[0]+(r['x']+r['w']/2)*z, st[1]+(r['y']+r['h']/2)*z, button='right'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.menu-pop >> text="Split panel side by side"').count()==1 and await pg.locator('.menu-pop >> text="Split panel top and bottom"').count()==1,'a picture frame\'s menu offers both splits')
        n0=await E("folio.P.pages[1].elements.length")
        await pg.click('.menu-pop >> text="Split panel side by side"'); await pg.wait_for_timeout(300)
        a,c=await E("[folio.P.pages[1].elements[0], folio.P.pages[1].elements[1]]")
        gut=48
        ok(await E("folio.P.pages[1].elements.length")==n0+1 and abs(a['w']+gut+c['w']-r['w'])<.02 and abs(c['x']-(a['x']+a['w']+gut))<.02 and a['h']==c['h']==r['h'] and a['y']==c['y'],'side by side: two panels with a 48 px gutter that together fill the old one: %s'%[a['w'],c['w']])
        ok(c['asset'] is None and c['name'].startswith('Panel') and await E("folio.S.sel.join()")==c['id'] and c['stroke']==a['stroke'],'the new panel is empty, keeps the border, and is selected')
        await K('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[1].elements.length")==n0 and await E("folio.P.pages[1].elements[0].w")==r['w'],'one undo puts the panel back')
        # a filled panel keeps its picture, cropped to the smaller frame
        await E("(async () => { const f = { file: await new Promise(res => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; c.getContext('2d').fillRect(0, 0, 400, 300); c.toBlob(b => res(new File([b], 'a.png', { type: 'image/png' }))); }) }; await addToTray([f]); const t = folio.P.tray[0]; const e = folio.P.pages[1].elements[0]; folio.mutate(() => { e.asset = t.asset; e.fit = 'cover'; }); folio.S.sel = [e.id]; folio.changed({ all: true }); })()"); await pg.wait_for_timeout(500)
        await E("splitPanel(folio.P.pages[1].elements[0], 'down')"); await pg.wait_for_timeout(300)
        a,c=await E("[folio.P.pages[1].elements[0], folio.P.pages[1].elements[1]]")
        ok(a['asset'] and c['asset'] is None and abs(a['h']+gut+c['h']-r['h'])<.02 and abs(c['y']-(a['y']+a['h']+gut))<.02 and a['w']==c['w'],'top and bottom: the top one keeps its picture, the new one below is empty: %s'%[a['h'],c['h']])
        await K('Control+z'); await pg.wait_for_timeout(200)
        # turned: it splits along its own edges
        await E("(() => { const e = folio.P.pages[1].elements[0]; folio.mutate(() => { e.rot = 30; }); })()")
        before=await E("(() => { const e = folio.P.pages[1].elements[0]; const w = toWorld(e, e.w / 2 + 24 + 0, 0); return { w: e.w, x: e.x, y: e.y }; })()")
        await E("splitPanel(folio.P.pages[1].elements[0], 'across')"); await pg.wait_for_timeout(300)
        a,c=await E("[folio.P.pages[1].elements[0], folio.P.pages[1].elements[1]]")
        d=(c['x']-a['x'])**2+(c['y']-a['y'])**2
        ok(a['rot']==30 and c['rot']==30 and abs(d**.5-(a['w']+gut))<.5 and abs((c['y']-a['y'])/(c['x']-a['x'])-3**.5/3)<.01,'a turned panel splits along its own edges: both stay turned and sit one gutter apart along that angle')
        await K('Control+z'); await K('Control+z'); await pg.wait_for_timeout(200)
        tiny=await E("(() => { const e = newImage(100, 100, 100, 400, { isArt: true }); folio.mutate(() => { folio.P.pages[1].elements.push(e); }); const n = folio.P.pages[1].elements.length; splitPanel(e, 'across'); return [n, folio.P.pages[1].elements.length]; })()")
        ok(tiny[0]==tiny[1] and 'too small' in await E(TOAST),'a panel too narrow to split says so and is left alone: %s'%await E(TOAST))

        # ---- CBZ
        await E("folio.mutate(() => { folio.P.name = 'Fish & Chips <1>'; })")
        async def export_cbz():
            await pg.click('#exportBtn'); await pg.wait_for_timeout(300)
            await pg.select_option('#dlg select.sel','cbz'); await pg.wait_for_timeout(200)
            return await dl(pg, lambda: pg.click('#dlg .dfoot .primary'))
        await E("lsSet('folio-reading','ltr')")
        await pg.click('#exportBtn'); await pg.wait_for_timeout(300); await pg.select_option('#dlg select.sel','cbz'); await pg.wait_for_timeout(200)
        ok(await pg.is_checked('#dlg input[name=rng][value=all]') and 'one JPEG per page' in await pg.inner_text('#dlg') and await pg.locator('#dlg input[type=range]').is_visible(),'choosing CBZ selects all pages, explains the file and offers a JPEG quality')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        path=await export_cbz()
        z=zipfile.ZipFile(path); names=z.namelist(); n=await E("folio.P.pages.length")
        ok(path.endswith('.cbz') and names==['%03d.jpg'%(i+1) for i in range(n)]+['ComicInfo.xml'] and z.testzip() is None,'the CBZ is a valid zip of numbered JPEGs and ComicInfo.xml: %s'%names)
        ok(all(z.read(nm)[:3]==b'\xff\xd8\xff' for nm in names[:-1]),'each page is a real JPEG')
        xml=z.read('ComicInfo.xml').decode('utf-8')
        ok('<PageCount>%d</PageCount>'%n in xml and '<Manga>No</Manga>' in xml and '<Title>Fish &amp; Chips &lt;1&gt;</Title>' in xml,'ComicInfo has the page count, the direction and the title (safely written): %s'%xml.replace('\n',' ')[170:330])
        await E("lsSet('folio-reading','rtl')")
        path=await export_cbz(); xml=zipfile.ZipFile(path).read('ComicInfo.xml').decode('utf-8')
        ok('<Manga>YesAndRightToLeft</Manga>' in xml,'read right to left, it says so for the reader app')
        # one page is still a comic file
        await pg.click('#exportBtn'); await pg.wait_for_timeout(300); await pg.select_option('#dlg select.sel','cbz'); await pg.check('#dlg input[name=rng][value=cur]')
        path=await dl(pg, lambda: pg.click('#dlg .dfoot .primary')); names=zipfile.ZipFile(path).namelist()
        ok(path.endswith('.cbz') and names==['001.jpg','ComicInfo.xml'],'a single page is still a CBZ, not a loose picture: %s'%names)
        await b.close()
        return errs
finish(asyncio.run(main()))
