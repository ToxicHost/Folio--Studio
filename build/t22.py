import asyncio
from playwright.async_api import async_playwright
from harness import SP, ok, watch, finish, open_blank
from pixels import SANS, HELPERS
# Phase 5.7: spread view. The page you're on with the one it faces, like an open zine: the cover alone on the right, then 2|3, 4|5.
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    await pg.evaluate("showTab('pages')")
    return pg,pg.evaluate,pg.keyboard.press
RECTS="""(() => { const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const m = document.getElementById('mate'); return { stage: r('stage'), mate: m.classList.contains('hidden') ? null : r('mate'), sc: r('scroller') }; })()"""
MATE_TEXT="[...document.querySelectorAll('#mate text')].map(t => t.textContent).join(' ')"
async def go(pg,E,i):
    await E("goPage(%d)"%i); await pg.wait_for_timeout(300)

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)
        # six pages, each with its own words
        await E("""(() => { for (let k = 1; k < 6; k++) addPage(newPage({ w: 2400, h: 3200 }), k);
          P.pages.forEach((q, k) => q.elements.push(newText(300, 400, { w: 1600, text: 'PAGE ' + (k + 1), size: 300, leading: 330, font: '%s', color: '#000000' })));
          goPage(0); changed({ all: true, structure: true }); })()"""%SANS); await pg.wait_for_timeout(500)
        ok(await E("folio.P.pages.length")==6,'six pages')
        zoom1=await E("folio.S.zoom")
        ok(await E("document.getElementById('mate').classList.contains('hidden')") and await E("document.getElementById('spreadBtn').getAttribute('aria-pressed')")=='false','spread view is off to begin with')

        # ---- on: the cover stands alone, on the right
        await pg.click('#spreadBtn'); await pg.wait_for_timeout(400)
        ok(await E("document.getElementById('spreadBtn').getAttribute('aria-pressed')")=='true','the Spread button is pressed')
        R=await E(RECTS)
        mid=(R['sc']['l']+R['sc']['r'])/2
        ok(R['mate'] is None and R['stage']['l']>=mid-2,'the cover is alone, on the right-hand side: stage starts at %d, middle is %d'%(R['stage']['l'],mid))
        zoom2=await E("folio.S.zoom")
        ok(zoom2<zoom1,'the view zooms out to fit the whole spread (%.3f to %.3f)'%(zoom1,zoom2))
        ok(await E("document.querySelectorAll('.pcard.mate').length")==0,'no facing page to mark in the pages panel')

        # ---- page 2 faces page 3: it is on the left
        await go(pg,E,1)
        R=await E(RECTS)
        ok(R['mate'] is not None and abs(R['stage']['r']-R['mate']['l'])<=1.5,'page 2 is the left-hand page: its facing page starts where it ends (%d, %d)'%(R['stage']['r'],R['mate']['l']))
        ok('PAGE 3' in await E(MATE_TEXT),'the facing page is page 3: %r'%await E(MATE_TEXT))
        ok(abs(R['stage']['t']-R['mate']['t'])<=1.5 and abs(R['stage']['w']-R['mate']['w'])<=1.5,'the two pages are the same size and level')
        ok(await E("[...document.querySelectorAll('.pcard')].map((c, i) => c.classList.contains('mate') ? i : -1).filter(i => i >= 0)")==[2],'the pages panel outlines the facing page')
        ok(await E("document.getElementById('mate').getAttribute('aria-hidden')")=='true' and await E("document.querySelectorAll('#mate [data-id]').length")==0,'the facing page is a picture only: nothing in it can be picked')
        await pg.screenshot(path=SP+'p5_spread.png')

        # ---- page 3 faces page 2: it is on the right
        await go(pg,E,2)
        R=await E(RECTS)
        ok(R['mate'] is not None and abs(R['mate']['r']-R['stage']['l'])<=1.5 and 'PAGE 2' in await E(MATE_TEXT),'page 3 is on the right, facing page 2')
        # ---- the last page, if it's a left-hand one, stands alone
        await go(pg,E,5)
        R=await E(RECTS)
        mid=(R['sc']['l']+R['sc']['r'])/2
        ok(R['mate'] is None and R['stage']['r']<=mid+2,'page 6 has nothing to face, and sits on the left')
        # ---- clicking the facing page goes to it
        await go(pg,E,3)
        R=await E(RECTS)
        await pg.mouse.click(R['mate']['l']+R['mate']['w']/2,R['mate']['t']+R['mate']['h']/2); await pg.wait_for_timeout(300)
        ok(await E("folio.S.pageIdx")==4,'clicking the facing page makes it the page you work on (page 5)')
        # ---- editing is on the current page; the facing page follows the document
        await go(pg,E,1)
        await E("folio.mutate(() => { folio.P.pages[2].elements[0].text = 'CHANGED'; })"); await pg.wait_for_timeout(300)
        ok('CHANGED' in await E(MATE_TEXT),'when the facing page changes, its picture does too')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        # pages of different sizes line up on their middles
        await E("folio.mutate(() => { const q = folio.P.pages[2]; q.w = 1080; q.h = 1080; })"); await pg.wait_for_timeout(300)
        R=await E(RECTS)
        cy=lambda r:(r['t']+r['b'])/2
        ok(abs(cy(R['stage'])-cy(R['mate']))<=1.5 and R['mate']['h']<R['stage']['h'],'a smaller facing page is centred beside the larger one')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        # ---- preview shows the spread too, but you can't click across
        await K('p'); await pg.wait_for_timeout(300)
        R=await E(RECTS)
        ok(R['mate'] is not None and await E("document.getElementById('board').classList.contains('previewing')"),'Preview shows both pages')
        await pg.mouse.click(R['mate']['l']+R['mate']['w']/2,R['mate']['t']+R['mate']['h']/2); await pg.wait_for_timeout(200)
        ok(await E("folio.S.pageIdx")==1,'(and clicking across does nothing while previewing)')
        await K('p'); await pg.wait_for_timeout(200)
        # ---- remembered, and the zoom menu offers it too
        ok(await E("localStorage.getItem('folio-spread')")=='1','the choice is remembered')
        await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate(HELPERS)
        ok(await E("document.getElementById('spreadBtn').getAttribute('aria-pressed')")=='true','and still on after a reload')
        await pg.click('#zoomPct'); await pg.click('.menu-pop >> text=Single page view'); await pg.wait_for_timeout(300)
        R=await E(RECTS)
        ok(R['mate'] is None and await E("document.getElementById('spreadBtn').getAttribute('aria-pressed')")=='false','the zoom menu turns it off again')
        mid=(R['sc']['l']+R['sc']['r'])/2
        ok(abs((R['stage']['l']+R['stage']['r'])/2-mid)<=2,'one page, centred, as before')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
