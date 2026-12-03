import asyncio, json
from playwright.async_api import async_playwright
from harness import ok, watch, finish, open_blank
# Your own comic layouts (Phase C5): the page's gutter setting, the Panel grid dialog (rows, row heights, gutter, margin, a live preview, bad input),
# splitting with that gutter, saving the page as a layout and making pages from it, and a layout file with a nonsense gutter.
TOAST="document.getElementById('toast') ? document.getElementById('toast').textContent : ''"
PANELS="(pg => pg.elements.filter(e => e.type === 'image').map(e => ({ n: e.name, x: e.x, y: e.y, w: e.w, h: e.h, a: e.asset || null })))"
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched); E=pg.evaluate; K=pg.keyboard.press
        # ---- the gutter setting on the page
        ok(await E("pageGutter(folio.P.pages[0])")==48,'a page 2400 wide has a 48 px gutter until you say otherwise')
        await pg.click('#tabPages'); await pg.wait_for_timeout(200); await E("folio.S.sel = []; folio.changed({ all: true })"); await pg.wait_for_timeout(300)
        g=pg.locator('#inspector input[aria-label=Gutter]')
        ok(await g.count()==1 and await g.input_value()=='48','the page settings have a Gutter field next to Margin and Bleed: %s'%await g.input_value())
        await g.fill('60'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[0].gutter")==60 and await E("pageGutter(folio.P.pages[0])")==60,'changing it sets the page\'s gutter')
        await E("folio.mutate(() => { delete folio.P.pages[0].gutter; })")

        # ---- the Panel grid dialog
        await pg.click('#addPageBtn'); await pg.click('.menu-pop >> text="Panel grid…"'); await pg.wait_for_timeout(400)
        ok('Panel grid' in await pg.inner_text('#dlg') and await pg.locator('#dlg .gridprev svg rect').count()>=7,'it opens from the Add page menu, with a preview of the panels (a white page and six panels to begin with)')
        ok(await pg.locator('#dlg select[aria-label=Where]').input_value()=='here','on an empty page it adds the panels there')
        await pg.fill('#dlg input[aria-label="Panels in each row"]','2, 1, 3'); await pg.fill('#dlg input[aria-label=Gutter]','40'); await pg.fill('#dlg input[aria-label=Margin]','100'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#dlg .gridprev svg rect').count()==1+6 and '6 panels in 3 rows' in await pg.inner_text('#dlg'),'the preview and the count follow what you type: 6 panels in 3 rows')
        await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(500)
        pn=await E(PANELS+"(folio.P.pages[0])")
        rows=sorted({round(q['y']) for q in pn})
        ok(len(pn)==6 and len(rows)==3 and [sum(1 for q in pn if round(q['y'])==r) for r in rows]==[2,1,3],'two, one and three panels in three rows: %s'%[(q['n'],round(q['x']),round(q['y'])) for q in pn])
        W=await E("folio.P.pages[0].w"); H=await E("folio.P.pages[0].h")
        first=[q for q in pn if round(q['y'])==rows[0]]; last=[q for q in pn if round(q['y'])==rows[2]]
        ok(first[0]['x']==100 and rows[0]==100 and abs((first[1]['x']-(first[0]['x']+first[0]['w']))-40)<=1 and abs(W-100-(last[2]['x']+last[2]['w']))<=1 and abs(H-100-(last[0]['y']+last[0]['h']))<=1,'a margin of 100 all round and a 40 px gutter between panels')
        hs=[pn[0]['h'],pn[2]['h'],pn[3]['h']]; ok(max(hs)-min(hs)<=1 and abs((rows[1]-rows[0]-hs[0])-40)<=1,'the rows are equal in height, a gutter apart: %s'%hs)
        ok(await E("folio.P.pages[0].gutter")==40 and [q['n'] for q in pn]==['Panel %d'%i for i in range(1,7)],'the page remembers the gutter, and the panels are numbered across each row')
        ok(await E("localStorage.getItem('folio-grid-rows')")=='2, 1, 3' and await E("emptyPanels(folio.P.pages[0]).map(e => e.name).join()")=='Panel 1,Panel 2,Panel 3,Panel 4,Panel 5,Panel 6','and they read in that order for Fill panels')
        await K('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[0].elements.filter(e => e.type === 'image').length")==0,'one undo takes them all back out')
        await K('Control+Shift+z'); await pg.wait_for_timeout(300)

        # ---- row heights, a new page, and clearing empty panels
        await pg.click('#addPageBtn'); await pg.click('.menu-pop >> text="Panel grid…"'); await pg.wait_for_timeout(400)
        ok(await pg.locator('#dlg select[aria-label=Where]').input_value()=='new' and await pg.locator('#dlg input[aria-label="Panels in each row"]').input_value()=='2, 1, 3','with something on the page it offers a new page, and remembers your rows')
        await pg.fill('#dlg input[aria-label="Panels in each row"]','1, 1, 1'); await pg.fill('#dlg input[aria-label="Row heights"]','1, 2, 1'); await pg.wait_for_timeout(200)
        n0=await E("folio.P.pages.length"); await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(600)
        pn=await E(PANELS+"(folio.P.pages[folio.S.pageIdx])")
        ok(await E("folio.P.pages.length")==n0+1 and await E("folio.S.pageIdx")==1 and len(pn)==3 and abs(pn[1]['h']/pn[0]['h']-2)<.02 and abs(pn[2]['h']-pn[0]['h'])<=1,'on a new page, rows of 1 : 2 : 1 in height: %s'%[round(q['h']) for q in pn])
        ok(await E("folio.P.pages[1].w")==2400 and await E("folio.P.pages[1].name")=='Comic page','same size as the page it came from')
        await pg.click('#addPageBtn'); await pg.click('.menu-pop >> text="Panel grid…"'); await pg.wait_for_timeout(400)
        await pg.select_option('#dlg select[aria-label=Where]','here'); await pg.check('#dlg label:has-text("Take out this page") input'); await pg.fill('#dlg input[aria-label="Panels in each row"]','2'); await pg.fill('#dlg input[aria-label="Row heights"]','')
        await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(500)
        pn=await E(PANELS+"(folio.P.pages[1])")
        ok(len(pn)==2 and [q['n'] for q in pn]==['Panel 1','Panel 2'],'"take out the empty panels first" replaces them instead of piling on more: %s'%[q['n'] for q in pn])

        # ---- what it refuses
        await pg.click('#addPageBtn'); await pg.click('.menu-pop >> text="Panel grid…"'); await pg.wait_for_timeout(400); n0=await E("folio.P.pages.length")
        for text,why in [('0','a row of no panels'),('2, x','not a number'),('7','seven in a row'),('1,1,1,1,1,1,1,1,1','nine rows'),('','nothing')]:
            await pg.fill('#dlg input[aria-label="Panels in each row"]',text); await pg.wait_for_timeout(100)
            ok('how many panels each row has' in await pg.inner_text('#dlg') and await pg.locator('#dlg .gridprev svg').count()==0,'%s is refused with an explanation'%why)
        await pg.fill('#dlg input[aria-label="Panels in each row"]','2, 2'); await pg.fill('#dlg input[aria-label="Row heights"]','1, 2, 3'); await pg.wait_for_timeout(100)
        ok('one number for each of the 2 rows' in await pg.inner_text('#dlg'),'row heights that don\'t match the rows are refused')
        await pg.fill('#dlg input[aria-label="Row heights"]',''); await pg.fill('#dlg input[aria-label=Gutter]','2000'); await pg.wait_for_timeout(100)
        ok('no room' in await pg.inner_text('#dlg'),'a gutter too big for the page is refused')
        await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#dlg').is_visible() and await E("folio.P.pages.length")==n0,'and pressing Add panels then leaves the dialog open and the pages alone')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)

        # ---- splitting uses the page's gutter
        await E("folio.goPage(0)"); await pg.wait_for_timeout(200)
        await E("(() => { const pg0 = folio.P.pages[0]; folio.mutate(() => { pg0.gutter = 90; }); splitPanel(pg0.elements[0], 'across'); })()")
        a,c=await E("[folio.P.pages[0].elements[0], folio.P.pages[0].elements[1]]")
        ok(abs(c['x']-(a['x']+a['w'])-90)<.02,'Split panel leaves the page\'s gutter between the two halves: %s'%round(c['x']-(a['x']+a['w']),2))

        # ---- your own layout, saved, then used for pages
        await E("folio.goPage(1)"); await pg.wait_for_timeout(200)
        await E("folio.mutate(() => { folio.P.pages[1].gutter = 40; })")
        await E("(() => { saveLayoutDialog(folio.P.pages[1]); })()"); await pg.wait_for_timeout(300)   # not awaited in the page: it only finishes when the dialog closes
        await pg.fill('#dlg input[aria-label="Layout name"]','My two panels'); await pg.click('#dlg .dfoot .primary'); await pg.wait_for_function('userLayouts.length > 0'); await pg.wait_for_timeout(200)
        saved=await E("(() => { const L = userLayouts.at(-1); return { name: L.name, gutter: L.gutter, frames: L.elements.filter(e => e.type === 'image').length, assets: L.elements.filter(e => e.asset).length }; })()")
        ok(saved=={'name':'My two panels','gutter':40,'frames':2,'assets':0},'a page saved as a layout keeps its panels, the gutter and no pictures: %s'%saved)
        ok(await E("pageFromLayout(userLayouts.at(-1), true).gutter")==40,'a page made from it has that gutter')
        await pg.click('#tabImages'); await E("(async () => { const mk = i => new Promise(res => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d').fillRect(0, 0, 300, 200); c.toBlob(b => res({ file: new File([b], 'p' + i + '.png', { type: 'image/png' }) })); }); await addToTray(await Promise.all([1, 2, 3, 4, 5].map(mk))); })()"); await pg.wait_for_timeout(600)
        await pg.click('#imagesPanel button:text-is("Make pages…")'); await pg.wait_for_timeout(400)
        groups=await E("[...document.querySelectorAll('#dlg select[aria-label=Layout] optgroup')].map(g => [g.label, g.children.length])")
        ok(groups==[['Comic pages',13],['Your layouts',1]],'Make pages lists your saved layouts after the built-in ones: %s'%groups)
        await pg.select_option('#dlg select[aria-label=Layout]',label='My two panels (2 panels)'); await pg.wait_for_timeout(200)
        ok('5 pictures makes 3 pages of 2 panels, the last with 1 empty panel' in await pg.inner_text('#dlg'),'it counts your layout\'s panels: %s'%[l for l in (await pg.inner_text('#dlg')).split('\n') if 'makes' in l])
        n0=await E("folio.P.pages.length"); await pg.click('#dlg .dfoot .primary'); await pg.wait_for_timeout(600)
        made=await E("folio.P.pages.slice(folio.S.pageIdx, folio.S.pageIdx + 3).map(p => p.elements.filter(e => e.type === 'image').map(e => e.asset ? 1 : 0).join(''))")
        ok(await E("folio.P.pages.length")==n0+3 and made==['11','11','10'],'and fills pages made from it, in order: %s'%made)
        ok(await E("folio.P.pages[folio.S.pageIdx].gutter")==40,'with its gutter')

        # ---- layout files from other people
        bad=await E("""(() => { const out = []; for (const g of ['abc', -5, null, 12, '30']) out.push(layoutFromFile({ name: 'x', w: 100, h: 100, elements: [], gutter: g }).gutter); return out; })()""")
        ok(bad==[None,None,None,12,30],'a layout file\'s gutter is only kept if it is a sensible number: %s'%bad)
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
