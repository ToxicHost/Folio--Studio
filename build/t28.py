import asyncio
from playwright.async_api import async_playwright
from harness import APP, ok, watch, finish
# Comic assembly (Phase C1): the Comic pages layouts, panels in reading order, filling panels from the Images tab, ticking and
# reordering pictures, "Make pages…", and that each of those is one undo step.
MAKE_PICS="""(async n => {
  const files = [];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('canvas'); c.width = 300 + 20 * i; c.height = 200; const x = c.getContext('2d');
    x.fillStyle = `hsl(${i * 70}, 70%, 50%)`; x.fillRect(0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); files.push({ file: new File([blob], `pic${i + 1}.png`, { type: 'image/png' }) });
  }
  return addToTray(files);
})"""
TOAST="document.getElementById('toast') ? document.getElementById('toast').textContent : ''"
NAMES="(pg => emptyPanels(pg, %s).map(e => e.name))"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':900}); pg=await ctx.new_page(); errs=watch(pg); E=pg.evaluate; K=pg.keyboard.press
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.click('.hkind:has-text("Comic or manga")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        st=await E("[folio.P.pages.length, folio.P.pages.map(p => p.pack).join(), folio.P.pages.map(p => p.elements.filter(e => e.type === 'image').length).join(), folio.P.pages[0].w, folio.P.pages[0].h]")
        ok(st==[3,'comics,comics,comics','3,4,6',2400,3600],'the Comic or manga kind starts with three panel pages (3, 4 and 6 panels): %s'%st)

        # ---- reading order
        ok(await E("(pg => emptyPanels(pg).map(e => e.name).join())",await E("folio.P.pages[2]"))=='Panel 1,Panel 2,Panel 3,Panel 4,Panel 5,Panel 6','six panels read row by row from the top, left to right')
        ok(await E("(pg => emptyPanels(pg, true).map(e => e.name).join())",await E("folio.P.pages[1]"))=='Panel 2,Panel 1,Panel 4,Panel 3','and right to left for manga: each row from its right-hand panel')
        order=await E("""(() => { const pg = instantiateLayout(...findLayout('Comic: Tall left, three right')); return [readingOrder([...pg.elements].reverse()).map(e => e.name).join(), readingOrder([...pg.elements].reverse(), true).map(e => e.name).join()]; })()""")
        ok(order==['Panel 1,Panel 2,Panel 3,Panel 4','Panel 2,Panel 1,Panel 3,Panel 4'],'a tall panel beside a stack reads first, then down the stack (and the top row flips for manga): %s'%order)
        ok(await E("""(() => { const pg = instantiateLayout(...findLayout('Comic: Six panels')); pg.elements[1].y += 40; pg.elements[2].y -= 30; return readingOrder([...pg.elements].reverse()).map(e => e.name).join(); })()""")=='Panel 1,Panel 2,Panel 3,Panel 4,Panel 5,Panel 6','panels nudged a little out of line still count as one row')
        ok(await E("""(() => { const pg = instantiateLayout(...findLayout('Comic: Six panels')), r = pg.elements.map(e => [e.x, e.y, e.x + e.w, e.y + e.h]); const m = 120, g = 48; return [Math.min(...r.map(a => a[0])), Math.min(...r.map(a => a[1])), 2400 - Math.max(...r.map(a => a[2])), 3600 - Math.max(...r.map(a => a[3])), r[1][0] - r[0][2], r[2][1] - r[0][3]].join(); })()""")=='120,120,120,120,48,48','a grid has even margins (120) and gutters (48) all round')

        # ---- the Images tab: bring pictures in, fill panels
        await pg.click('#tabImages'); await pg.wait_for_timeout(200)
        ok(await E(MAKE_PICS,5)==5 and await pg.locator('#imagesPanel .imgcell').count()==5,'five pictures in the Images tab')
        ok(await pg.locator('#imagesPanel button:text-is("Fill panels")').count()==1 and await pg.locator('#imagesPanel button:text-is("Make pages…")').count()==1 and 'None chosen' in await pg.inner_text('#imagesPanel'),'with the comic tools and a chosen count at the top')
        await E("folio.goPage(0)"); await pg.wait_for_timeout(300)
        await pg.click('#imagesPanel button:text-is("Fill panels")'); await pg.wait_for_timeout(400)
        got=await E("folio.P.pages[0].elements.filter(e => e.type === 'image').map(e => e.asset)"); tray=await E("folio.P.tray.map(t => t.asset)")
        ok(got==tray[:3],'Fill panels puts the first pictures into the page\'s panels in reading order')
        ok('Filled 3 panels' in await E(TOAST) and '2 pictures left over' in await E(TOAST),'and says what happened: %s'%await E(TOAST))
        ok(await E("folio.P.pages[0].elements.filter(e => e.type === 'image').every(e => e.fit === 'cover' && e.zoom === 1)"),'(pictures fill their panels, cropped)')
        await pg.locator('#stage').click(position={'x':3,'y':3}); await K('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[0].elements.filter(e => e.type === 'image' && e.asset).length")==0,'one undo takes all three back out')
        await K('Control+Shift+z'); await pg.wait_for_timeout(300)
        await E("folio.goPage(1)"); await pg.wait_for_timeout(300)
        await pg.click('#imagesPanel button:text-is("Fill panels")'); await pg.wait_for_timeout(400)
        got=await E("folio.P.pages[1].elements.filter(e => e.type === 'image').map(e => e.asset || null)")
        ok(got==[tray[3],tray[4],None,None] and '2 panels still empty' in await E(TOAST),'on the next page it carries on with pictures not used yet, and leaves the rest empty: %s'%await E(TOAST))
        await pg.click('#imagesPanel button:text-is("Fill panels")'); await pg.wait_for_timeout(300)
        ok('Every picture is already on a page' in await E(TOAST),'with nothing new left it says so instead of reusing pictures')
        # choose some: they're used again, even if they're already on a page
        await E("folio.goPage(2)"); await pg.wait_for_timeout(300)
        await pg.hover('#imagesPanel .imgcell >> nth=2'); await pg.check('#imagesPanel .imgcell >> nth=2 >> .imgsel'); await pg.hover('#imagesPanel .imgcell >> nth=0'); await pg.check('#imagesPanel .imgcell >> nth=0 >> .imgsel')
        ok('2 chosen' in await pg.inner_text('#imagesPanel'),'ticking pictures counts them: %s'%(await pg.inner_text('#imagesPanel')).split('\n')[2:4])
        await pg.click('#imagesPanel button:text-is("Fill panels")'); await pg.wait_for_timeout(400)
        got=await E("folio.P.pages[2].elements.filter(e => e.type === 'image').map(e => e.asset || null)")
        ok(got==[tray[0],tray[2],None,None,None,None],'the ticked pictures are used, in the order of the list (not the order they were ticked)')
        await pg.click('#imagesPanel button:text-is("None")'); await pg.wait_for_timeout(200)
        await E("folio.goPage(0)"); await pg.wait_for_timeout(200)
        await pg.click('#imagesPanel button:text-is("Fill panels")'); await pg.wait_for_timeout(300)
        ok('no empty picture frames' in await E(TOAST),'a page without empty frames says to use a comic layout: %s'%await E(TOAST))

        # ---- putting them in order
        await pg.hover('#imagesPanel .imgcell >> nth=4')
        await pg.drag_and_drop('#imagesPanel .imgcell >> nth=4 >> .imgplace','#imagesPanel .imgcell >> nth=0 >> .imgplace',target_position={'x':4,'y':30}); await pg.wait_for_timeout(300)
        names=await E("folio.P.tray.map(t => t.name).join()")
        ok(names=='pic5,pic1,pic2,pic3,pic4','dragging a picture to the left half of another puts it before: %s'%names)
        await pg.drag_and_drop('#imagesPanel .imgcell >> nth=0 >> .imgplace','#imagesPanel .imgcell >> nth=2 >> .imgplace',target_position={'x':105,'y':75}); await pg.wait_for_timeout(300)
        names=await E("folio.P.tray.map(t => t.name).join()")
        ok(names=='pic1,pic2,pic5,pic3,pic4','and to the right half puts it after: %s'%names)
        ok(await pg.locator('#imagesPanel .imgname').all_inner_texts()==['pic1','pic2','pic5','pic3','pic4'],'the tab shows the new order')

        # ---- make pages
        await E("folio.goPage(2)"); await pg.wait_for_timeout(200); n0=await E("folio.P.pages.length")
        await pg.click('#imagesPanel button:text-is("Make pages…")'); await pg.wait_for_timeout(400)
        ok('Make comic pages' in await pg.inner_text('#dlg') and await E("document.querySelector('#dlg select[aria-label=Layout]').selectedOptions[0].textContent")=='Four panels (4 panels)','the dialog opens on four panels')
        ok(await E("[...document.querySelectorAll('#dlg select[aria-label=Layout] option')].length")==13,'with all thirteen layouts to choose from')
        ok('5 pictures makes 2 pages of 4 panels, the last with 3 empty panels' in await pg.inner_text('#dlg'),'and says what it will make: %s'%[l for l in (await pg.inner_text('#dlg')).split('\n') if 'makes' in l])
        await pg.select_option('#dlg select[aria-label="Reading direction"]','rtl')
        await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(600)
        ok(await E("folio.P.pages.length")==n0+2 and await E("folio.S.pageIdx")==3,'two pages are added after the one you were on, and the first is showing: %s'%await E("[folio.P.pages.length, folio.S.pageIdx]"))
        a,bp=await E("[folio.P.pages[3], folio.P.pages[4]]")
        t=await E("folio.P.tray.map(t => t.asset)"); pan=lambda p:[(e['name'],e.get('asset')) for e in p['elements'] if e['type']=='image']
        ok(pan(a)==[('Panel 1',t[1]),('Panel 2',t[0]),('Panel 3',t[3]),('Panel 4',t[2])],'right to left: each row starts at its right-hand panel, pictures in the list\'s order: %s'%pan(a))
        ok(pan(bp)==[('Panel 1',None),('Panel 2',t[4]),('Panel 3',None),('Panel 4',None)] and await E("localStorage.getItem('folio-reading')")=='rtl','the last page has the one picture left, in the first panel of the reading order (and the choice is remembered)')
        await pg.locator('#stage').click(position={'x':3,'y':3}); await K('Control+z'); await pg.wait_for_timeout(400)
        ok(await E("folio.P.pages.length")==n0,'one undo takes both pages away')
        # an empty page is replaced rather than left behind
        await K('Control+Shift+z'); await pg.wait_for_timeout(300)
        await E("folio.mutate(() => { folio.P.pages[folio.S.pageIdx].elements.length = 0; }, null, { structure: true })"); n1=await E("folio.P.pages.length"); idx=await E("folio.S.pageIdx")
        await pg.click('#imagesPanel button:text-is("Make pages…")'); await pg.wait_for_timeout(400)
        await pg.select_option('#dlg select[aria-label=Layout]',label='Splash page (1 panel)'); await pg.select_option('#dlg select[aria-label="Pictures to use"]',label='All 5')
        await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(600)
        ok(await E("folio.P.pages.length")==n1+4 and await E("folio.P.pages[%d].elements.length"%idx)==1,'with an empty page showing, the first new page takes its place: %s'%await E("[folio.P.pages.length, folio.S.pageIdx]"))
        await b.close()
        return errs
finish(asyncio.run(main()))
