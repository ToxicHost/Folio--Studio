import asyncio, json, struct
from playwright.async_api import async_playwright
from harness import SP, OUT, ok, watch, finish, open_blank
from pixels import SANS, HELPERS, PAL, near
# Phase 5.6: rulers, guides pulled from them, and margins and bleed. Real mouse for the guides; real downloads for the bleed.
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    await pg.evaluate("showTab('pages'); zoomAt(.25)")
    return pg,pg.evaluate,pg.keyboard.press
GUIDES="folio.P.pages[0].guides || null"
OVER="[...document.querySelectorAll('#overlay .pgd')].map(l => [+l.getAttribute('x1'), +l.getAttribute('y1')].map(v => Math.round(v * 100) / 100))"
async def pull(pg,E,ruler,to_page,release_on_ruler=False):
    """Drag from a ruler to a page point (or, with release_on_ruler, back onto the ruler)."""
    box=await pg.locator('#'+ruler).bounding_box()
    a=[box['x']+box['width']/2,box['y']+box['height']/2]; e=await E("__scr(%s, %s)"%tuple(to_page))
    await pg.mouse.move(*a); await pg.mouse.down()
    for i in range(1,9): await pg.mouse.move(a[0]+(e[0]-a[0])*i/8,a[1]+(e[1]-a[1])*i/8)
    if release_on_ruler: await pg.mouse.move(*a)
    await pg.mouse.up(); await pg.wait_for_timeout(150)
async def png_size(path):
    d=open(path,'rb').read(24); return struct.unpack('>II',d[16:24])

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)
        z=await E("folio.S.zoom")

        # ---- rulers
        ok(await E("document.getElementById('rulerTop').classList.contains('hidden')"),'rulers are off to begin with')
        await pg.click('#zoomPct'); await pg.click('.menu-pop >> text=Show rulers'); await pg.wait_for_timeout(300)
        ok(not await E("document.getElementById('rulerTop').classList.contains('hidden')") and await E("document.getElementById('board').classList.contains('rulers')"),'the zoom menu\'s "Show rulers" turns them on')
        sr=await E("(() => { const r = document.getElementById('scroller').getBoundingClientRect(), b = document.getElementById('board').getBoundingClientRect(); return [r.left - b.left, r.top - b.top]; })()")
        ok(sr==[20,20],'the page area moved over to make room: %s'%sr)
        ink=await E("""(() => { const out = {}; for (const id of ['rulerTop', 'rulerLeft']) { const c = document.getElementById(id).firstChild, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; out[id] = n; } return out; })()""")
        ok(ink['rulerTop']>300 and ink['rulerLeft']>300,'both rulers have ticks and numbers drawn: %s'%ink)
        # the 0 tick sits where the page's edge is
        edge=await E("""(() => { const r = document.getElementById('stage').getBoundingClientRect(), s = document.getElementById('scroller').getBoundingClientRect(), c = document.getElementById('rulerTop').firstChild, x = Math.round(r.left - s.left), d = c.getContext('2d').getImageData(x, 19 * (window.devicePixelRatio || 1), 1, 1).data; return d[3] > 0; })()""")
        ok(edge,'a long tick marks the page\'s left edge')
        await pg.click('#rulerCorner'); await pg.wait_for_timeout(100)
        ok(await E("document.getElementById('rulerCorner').textContent")=='mm' and 'millimetres' in await E("document.getElementById('toast').textContent"),'the corner box changes the units (now mm)')
        await pg.click('#rulerCorner'); await pg.click('#rulerCorner')
        ok(await E("document.getElementById('rulerCorner').textContent")=='in','and round again to inches')
        ok(await E("localStorage.getItem('folio-rulers')")=='1','your choice is remembered')
        await pg.screenshot(path=SP+'p5_rulers.png')

        # ---- guides
        await pull(pg,E,'rulerLeft',[1000,1200])
        g=await E(GUIDES)
        ok(g=={'v':[1000],'h':[]} or g=={'v':[1000]},'pulling from the left ruler onto the page makes a vertical guide at the drop point: %s'%g)
        await pull(pg,E,'rulerTop',[1000,1500])
        g=await E(GUIDES)
        ok(g['v']==[1000] and g['h']==[1500],'and from the top ruler a horizontal one: %s'%g)
        ok(sorted(await E(OVER))==[[-4000,375.0],[250.0,-4000]],'both are drawn on the page: %s'%await E(OVER))
        hist=await E("HIST.undo.length")
        await pull(pg,E,'rulerLeft',[300,300],release_on_ruler=True)
        ok(await E(GUIDES)==g and await E("HIST.undo.length")==hist,'pulling one and dropping it back on the ruler makes nothing, and leaves no undo step')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        g=await E(GUIDES)
        ok(g['v']==[1000] and not g.get('h'),'undo takes the last guide away: %s'%g)
        await E("folio.redo()"); await pg.wait_for_timeout(200)
        ok((await E(GUIDES))['h']==[1500],'redo brings it back')
        # moving a guide
        a=await E("__scr(1000, 2000)")
        await pg.mouse.move(*a); await pg.wait_for_timeout(100)
        ok(await E("document.getElementById('scroller').style.cursor")=='col-resize','the pointer turns into a resize arrow over a guide')
        await pg.mouse.down(); e=await E("__scr(1400, 2000)")
        for i in range(1,7): await pg.mouse.move(a[0]+(e[0]-a[0])*i/6,a[1])
        await pg.mouse.up(); await pg.wait_for_timeout(150)
        ok((await E(GUIDES))['v']==[1400] and await E("folio.S.sel.length")==0,'dragging a guide moves it (and doesn\'t select what\'s under it): %s'%(await E(GUIDES)))
        # things catch on guides
        r=await E("__rect(1500, 2200, 300, 200, '#FF0000')")
        await pg.wait_for_selector('#stage [data-id="%s"]'%r)
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",r); await pg.wait_for_timeout(200)
        a=await E("__scr(1650, 2300)"); e=await E("__scr(1650-90, 2300)")   # left edge to 1410: near the guide at 1400
        await pg.mouse.move(*a); await pg.mouse.down()
        for i in range(1,9): await pg.mouse.move(a[0]+(e[0]-a[0])*i/8,a[1])
        await pg.mouse.up(); await pg.wait_for_timeout(150)
        ok(await E("__el('%s').x"%r)==1400,'a box dragged near a guide catches on it: x %s'%await E("__el('%s').x"%r))
        # removing: drag it back to the ruler
        n=len((await E(GUIDES))['v'])
        a=await E("__scr(1400, 3000)"); box=await pg.locator('#rulerLeft').bounding_box()
        await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move(box['x']+10,a[1],steps=8)
        dim=await E("document.querySelectorAll('#overlay .pgd.rm').length")
        await pg.mouse.up(); await pg.wait_for_timeout(150)
        ok(dim==1 and not (await E(GUIDES)).get('v'),'a guide dragged back onto the ruler fades, then goes when you let go')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        ok((await E(GUIDES))['v']==[1400],'and undo gives it back')
        # double-click removes
        a=await E("__scr(1400, 3000)"); await pg.mouse.dblclick(*a); await pg.wait_for_timeout(200)
        ok(not (await E(GUIDES)).get('v'),'double-clicking a guide removes it')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        # hide, clear, per page
        await pg.click('#zoomPct'); await pg.click('.menu-pop >> text=Hide guides'); await pg.wait_for_timeout(150)
        ok(await E("document.querySelectorAll('#overlay .pgd').length")==0 and await E("(folio.P.pages[0].guides.v || []).length")==1,'"Hide guides" hides them without losing them')
        await pg.click('#zoomPct'); await pg.click('.menu-pop >> text=Show guides'); await pg.wait_for_timeout(150)
        await E("addPage(newPage({ w: 2400, h: 3200 }))"); await pg.wait_for_timeout(300)
        ok(await E("document.querySelectorAll('#overlay .pgd').length")==0,'guides belong to their page: a new page has none')
        await E("goPage(0)"); await pg.wait_for_timeout(250)
        ok(await E("document.querySelectorAll('#overlay .pgd').length")==2,'(and the first page still has its two)')
        # saved with the project
        await E("folio.saveNow()"); await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate(HELPERS)
        ok(await E("document.getElementById('board').classList.contains('rulers')") and (await E(GUIDES)) is not None and (await E(GUIDES))['h']==[1500],'rulers and guides come back after a reload')
        z=await E("folio.S.zoom")   # the reload fitted the page afresh
        await pg.click('#zoomPct'); await pg.click('.menu-pop >> text=Clear guides on this page'); await pg.wait_for_timeout(200)
        ok(await E(GUIDES) is None,'"Clear guides on this page" clears them')

        # ---- margins and bleed
        await E("folio.S.sel = []; selectionChanged(); showTab('pages')"); await pg.wait_for_timeout(250)
        ok('Margins & bleed' in await E("[...document.querySelectorAll('#inspector .isecHead')].map(b => b.textContent)"),'the page settings have "Margins & bleed"')
        await pg.click('#inspector .row:has-text("Margin") button:text-is("½ in")'); await pg.wait_for_timeout(250)
        ok(await E("folio.P.pages[0].margin")==150 and 'Margin 0.5 in' in await E("[...document.querySelectorAll('#inspector .note')].map(n => n.textContent).join(' ')"),'½ in sets a 150-point margin (0.5 in at 300 ppi)')
        mg=await E("(() => { const r = document.querySelector('#overlay .mg'); return r && [+r.getAttribute('x'), +r.getAttribute('y'), +r.getAttribute('width'), +r.getAttribute('height')]; })()")
        ok(mg==[150*z,150*z,(2400-300)*z,(3200-300)*z],'a dashed line marks the margin on the page: %s'%mg)
        await pg.click('#inspector .row:has-text("Bleed") button:text-is("⅛ in")'); await pg.wait_for_timeout(250)
        ok(await E("folio.P.pages[0].bleed")==37.5,'⅛ in sets a bleed of 37.5 points')
        tr=await E("(() => { const r = document.querySelector('#overlay .trim'); return r && [+r.getAttribute('x'), +r.getAttribute('y'), +r.getAttribute('width')]; })()")
        ok(tr==[37.5*z,37.5*z,(2400-75)*z],'the trim line is drawn that far in from the edge, inside a tinted strip: %s'%tr)
        mg=await E("(() => { const r = document.querySelector('#overlay .mg'); return r && [+r.getAttribute('x'), +r.getAttribute('width')]; })()")
        ok(mg==[187.5*z,(2400-375)*z],'the margin now counts from the trim line: %s'%mg)
        # things catch on the trim line and the margin
        r=await E("__rect(900, 1400, 300, 200, '#0000FF')")
        await pg.wait_for_selector('#stage [data-id="%s"]'%r)
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",r); await pg.wait_for_timeout(200)
        a=await E("__scr(1050, 1500)"); e=await E("__scr(1050-690, 1500)")    # left edge to 210: near the margin at 187.5
        await pg.mouse.move(*a); await pg.mouse.down()
        for i in range(1,9): await pg.mouse.move(a[0]+(e[0]-a[0])*i/8,a[1])
        await pg.mouse.up(); await pg.wait_for_timeout(150)
        ok(await E("__el('%s').x"%r)==187.5,'a box dragged near the margin catches on it: x %s'%await E("__el('%s').x"%r))
        # none of it is exported
        px=await E("__px(0, [[187, 800], [37, 800], [1000, 188]], .5)")
        ok(all(near(q,PAL)=='white' for q in px),'the margin, trim and bleed marks never show in the export: %s'%[q[:3] for q in px])
        # export: with the bleed, and trimmed
        for trim,want in [(False,(2400,3200)),(True,(2325,3125))]:
            await pg.click('#exportBtn'); await pg.wait_for_timeout(300)
            ok(not await E("document.querySelector('#dlg input[type=checkbox]:not([checked]), #dlg label:has-text(\"Trim the bleed\")') === null") if False else await pg.locator('#dlg label:has-text("Trim the bleed")').is_visible(),'Export offers to trim the bleed once a page has one')
            if trim: await pg.locator('#dlg label:has-text("Trim the bleed") input').check()
            async with pg.expect_download() as d:
                await pg.click('#dlg button:text-is("Export")')
            dl=await d.value; path=OUT/('bleed_%s.png'%('trim' if trim else 'full')); await dl.save_as(str(path))
            size=await png_size(path)
            ok(size==want,'PNG %s: %s'%('trimmed' if trim else 'with the bleed',size))
            await pg.wait_for_timeout(300)
            if await E("document.getElementById('dlg').open"): await pg.keyboard.press('Escape')
        svg=await E("folio.exportSVGString(folio.P.pages[0],{pixels:true,trim:true})")
        ok('viewBox="37.5 37.5 2325 3125"' in svg and 'width="2325"' in svg,'a trimmed SVG looks through a smaller window onto the same page')
        # a layout keeps the page's margins, bleed and guides
        await E("folio.mutate(() => { folio.P.pages[0].guides = { v: [700], h: [900] }; })")
        L=await E("layoutFromPage(page(), 'Setup', false)")
        ok(L['margin']==150 and L['bleed']==37.5 and L['guides']=={'v':[700],'h':[900]},'a saved layout keeps them: margin %s, bleed %s, guides %s'%(L['margin'],L['bleed'],L['guides']))
        np=await E("(L => { const q = pageFromLayout(L, true); return [q.margin, q.bleed, q.guides]; })",L)
        ok(np==[150,37.5,{'v':[700],'h':[900]}],'and a page made from it has them')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
