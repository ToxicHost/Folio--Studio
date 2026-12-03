import asyncio, re
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank
from pixels import HELPERS, near
# Master pages: making one (page menu), choosing it on a page and on every page, its elements drawn under the page's own in the
# page's colours and with the page's own number, not clickable in the editing view, its pictures and fonts in the export, left out of
# numbering, the Pages panel, the Export dialog's count and the spread view, thumbnails following it, and turning it back.
PIC="""(async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#00AA00'; x.fillRect(0, 0, 64, 64);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'm' }); return a.id; })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate
        aid=await E(PIC+"()")
        # page 1 becomes the master: a red frame round the edge, a page number and a small picture
        await E("""(aid => folio.mutate(() => { const P = folio.P; P.pages.push(newPage(), newPage(), newPage()); P.pages.forEach(p => { p.bg = '#FFFFFF'; });
          const m = P.pages[0]; m.name = 'Master A';
          const fr = newShape('rect', 40, 40, 2320, 3120); fr.fill = 'none'; fr.stroke = '#FF0000'; fr.strokeW = 40; m.elements.push(fr);
          m.elements.push(newText(1000, 3000, { text: 'p{page} of {pages}', size: 60, color: '#000000', name: 'Folio' }));
          m.elements.push(newImage(100, 100, 200, 200, { asset: aid, name: 'Logo' })); }, null, { structure: true }))""",aid)
        await E("folio.goPage(0)"); await pg.wait_for_timeout(300)
        await pg.click('#tabPages'); await pg.locator('.pcard').nth(0).click(button='right'); await pg.wait_for_timeout(200)
        await pg.locator('.menu-pop >> text=Make this a master page').click(); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[0].isMaster")==True,'“Make this a master page” in the page menu marks it')
        nums=await E("[...document.querySelectorAll('.pcard .num')].map(n => n.textContent)")
        ok(nums==['M','1','2','3'],'the Pages panel calls it M and numbers the others from 1: %s'%nums)
        await E("folio.goPage(1); folio.S.sel = []; selectionChanged()"); await pg.wait_for_timeout(300)
        ms=pg.locator('#inspector select[aria-label="Show under this page"]')
        ok(await ms.count()==1,'a page’s settings offer the master')
        mid=await E("folio.P.pages[0].id")
        await ms.select_option(mid); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[1].master")==mid,'choosing it sets the page’s master')
        px=await E("__px(1, [[40, 1600], [1200, 1600]], .25)")
        ok([near(v,('red','white')) for v in px]==['red','white'],'the master’s frame is drawn on the page')
        svg=await E("folio.exportSVGString(folio.P.pages[1], { pixels: true })")
        ok('p01 of 3' in svg,'its {page} and {pages} are this page’s own, not counting the master: p01 of 3')
        ok(svg.count('data:image/png;base64')>=2 and 'Master: Master A' in svg,'its picture goes into the export (and the master is its own labelled group)')
        # not clickable while editing
        x,y=await E("__scr(40, 1600)")
        hit=await E("(a => { const t = document.elementFromPoint(a[0], a[1]); return t && t.closest('[data-id]') ? t.closest('[data-id]').getAttribute('data-id') : null; })",[x,y])
        ok(hit is None,'its elements can’t be clicked on the page that shows it')
        # on every page
        await pg.locator('#inspector button:has-text("Use on every page")').click(); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages.slice(1).every(p => p.master === folio.P.pages[0].id) && !folio.P.pages[0].master"),'“Use on every page” gives it to every page but itself')
        svg=await E("folio.exportSVGString(folio.P.pages[3], { pixels: true })")
        ok('p03 of 3' in svg,'page 3 says p03 of 3')
        # exports, spreads
        await pg.keyboard.press('Control+e'); await pg.wait_for_timeout(500)
        txt=await E("document.getElementById('dlg').textContent")
        ok('All 3 pages' in txt,'the Export dialog counts 3 pages, not the master')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await E("folio.S.spread = true")
        sp=await E("[1, 2, 3, 0].map(i => { const s = spreadOf(folio.P.pages[i]); return s ? s.mateIdx : 'off'; })")
        ok(sp[0] is None and sp[1]==3 and sp[2]==2 and sp[3] is None,'in the spread view the first real page is the cover and 2|3 face each other; the master faces nothing: %s'%sp)
        await E("folio.S.spread = false")
        # thumbnails follow the master
        await E("folio.goPage(0)"); await pg.wait_for_timeout(200)
        await E("folio.mutate(() => { folio.P.pages[0].elements[0].stroke = '#0000FF'; })"); await pg.wait_for_timeout(900)
        th=await E("document.querySelectorAll('.pcard .thumb')[2].innerHTML")
        ok('#0000FF' in th,'changing the master redraws the thumbnails of the pages that show it')
        # the master's own settings, and turning it back
        await E("folio.S.sel = []; selectionChanged()"); await pg.wait_for_timeout(200)
        ok('3 pages show it' in await E("document.getElementById('inspector').textContent"),'the master’s settings say how many pages show it')
        await pg.locator('#inspector button:has-text("Make this a normal page")').click(); await pg.wait_for_timeout(300)
        ok(await E("!folio.P.pages[0].isMaster && folio.P.pages.every(p => !p.master)"),'making it a normal page again lets every page go')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[0].isMaster && folio.P.pages[2].master === folio.P.pages[0].id"),'and undo brings it all back')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
