import asyncio, math
from playwright.async_api import async_playwright
from harness import SP, ok, watch, finish, open_blank
from pixels import SANS, HELPERS
# Phase 5.5: smart guides while resizing (the dragged edge catches on other things' edges and centres) and equal-gap guides while
# moving. Everything is done with the real mouse; the guides are read from the overlay while the button is still down.
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    await pg.evaluate("zoomAt(.25)")
    return pg,pg.evaluate,pg.keyboard.press
async def drag(pg,E,start,end,keys=(),steps=10,look=None):
    """Drag between two PAGE points. `look` runs (JS) before the button comes up and its result is returned."""
    a=await E("__scr(%s, %s)"%tuple(start)); z=await E("folio.S.zoom"); bpt=await E("__scr(%s, %s)"%tuple(end))
    for k in keys: await pg.keyboard.down(k)
    await pg.mouse.move(*a); await pg.mouse.down()
    for i in range(1,steps+1): await pg.mouse.move(a[0]+(bpt[0]-a[0])*i/steps,a[1]+(bpt[1]-a[1])*i/steps)
    got=await E(look) if look else None
    await pg.mouse.up()
    for k in reversed(keys): await pg.keyboard.up(k)
    await pg.wait_for_timeout(150)
    return got
GUIDES="[...document.querySelectorAll('#overlay line.gd')].map(l => [+l.getAttribute('x1'), +l.getAttribute('y1'), +l.getAttribute('x2'), +l.getAttribute('y2')].map(v => Math.round(v * 100) / 100))"
LABELS="[...document.querySelectorAll('#overlay text.gl')].map(t => t.textContent)"
def el(E,id): return E("__el('%s')"%id)
async def handle(E,id,k):
    """Page point of one of an element's resize handles."""
    return await E("(() => { const e = __el('%s'); const [u, v] = { nw: [0, 0], n: [.5, 0], ne: [1, 0], e: [1, .5], se: [1, 1], s: [.5, 1], sw: [0, 1], w: [0, .5] }['%s']; return [e.x + u * e.w, e.y + v * e.h]; })()"%(id,k))
async def select(pg,E,id):
    await pg.wait_for_selector('#stage [data-id="%s"]'%id,state='attached')   # drawn before the mouse goes near it
    await E("(id => { folio.S.sel = [id]; selectionChanged(); })",id); await asyncio.sleep(.25)

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)
        z=await E("folio.S.zoom")

        # ---- resizing: the edge catches on another element's edge
        A=await E("__rect(1000, 400, 400, 300, '#FF0000')")      # right edge at 1400, left edge at 1000
        B=await E("__rect(300, 1200, 500, 300, '#0000FF')")
        await select(pg,E,B)
        h=await handle(E,B,'e')
        g=await drag(pg,E,h,[1412,h[1]],look=GUIDES)
        r=await el(E,B)
        ok(r['x']==300 and r['w']==1100,'dragging the right edge to within a few points of another box\'s right edge lines them up: width %s'%r['w'])
        ok(any(abs(l[0]-1400*z)<.01 and abs(l[2]-1400*z)<.01 for l in g),'and a guide shows where it caught')
        # Alt: no catching
        await E("folio.undo()"); await asyncio.sleep(.2); await select(pg,E,B)
        h=await handle(E,B,'e')
        await drag(pg,E,h,[1412,h[1]],keys=['Alt'])
        r=await el(E,B)
        ok(abs(r['w']-1112)<=z*4+1 and r['w']!=1100,'with Alt held it doesn\'t catch (width %s)'%r['w'])
        await E("folio.undo()"); await asyncio.sleep(.2)
        # the centre of another box counts too
        C=await E("__rect(1500, 2000, 400, 300, '#00AA00')")       # left edge 1500, centre 1700
        await select(pg,E,C)
        h=await handle(E,C,'w')
        await drag(pg,E,h,[1012,h[1]])
        r=await el(E,C)
        ok(r['x']==1000 and r['x']+r['w']==1900,'the left edge catches on a left edge too: x %s, right edge %s'%(r['x'],r['x']+r['w']))
        # page edges
        D=await E("__rect(200, 3000, 300, 200, '#FF00FF')")
        await select(pg,E,D)
        h=await handle(E,D,'w')
        g=await drag(pg,E,h,[10,h[1]],look=GUIDES)
        r=await el(E,D)
        ok(r['x']==0 and r['w']==500,'and on the page edge (x %s)'%r['x'])
        ok(any(abs(l[0])<.01 and abs(l[2])<.01 for l in g),'with its guide drawn on the page\'s left edge')
        # top/bottom edges (a handle on the bottom edge)
        E1=await E("__rect(300, 2500, 300, 200, '#FF8800')")       # bottom edge at 2700
        F=await E("__rect(1500, 2500, 300, 400, '#8800FF')")
        await select(pg,E,F)
        h=await handle(E,F,'s')
        await drag(pg,E,h,[h[0],2712])
        r=await el(E,F)
        ok(r['y']==2500 and r['y']+r['h']==2700,'the bottom edge catches on another box\'s bottom edge: %s'%(r['y']+r['h']))

        # ---- corner: a picture frame keeps its proportions, and the nearer catch sets the other size
        pg,E,K=await boot(b,watched)
        z=await E("folio.S.zoom")
        E2=await E("__rect(1500, 2500, 200, 200, '#FF0000')")      # bottom edge at 2700
        im=await E("(() => { const e = newImage(300, 2000, 800, 400, {}); folio.mutate(() => { folio.P.pages[0].elements.push(e); }); return e.id; })()")
        await select(pg,E,im)
        h=await handle(E,im,'se')
        g=await drag(pg,E,h,[1680,2690],look=GUIDES)
        r=await el(E,im)
        ok(r['h']==700 and r['w']==1400,'a corner drag that keeps 2:1 catches the bottom edge and sets the width to match: %s x %s'%(r['w'],r['h']))
        ok(any(abs(l[1]-2700*z)<.01 for l in g),'with the guide at the catch')
        # a text box scales its type from a corner, and still catches
        A2=await E("__rect(1000, 100, 400, 300, '#00AA00')")        # left edge at 1000
        t=await E("__add({ x: 300, y: 100, w: 600, text: 'Hello', font: '%s', size: 100, leading: 120, color: '#000000' })"%SANS)
        await select(pg,E,t)
        h=await handle(E,t,'se')
        await drag(pg,E,[h[0],h[1]],[1012,h[1]+50])
        r=await el(E,t)
        ok(r['w']==700 and abs(r['size']-100*700/600)<.1,'a text box stretched from a corner catches too, and its type follows: width %s, size %s'%(r['w'],r['size']))
        # a rotated element doesn't catch (its edges aren't level), and nothing breaks
        rot=await E("(() => { const e = __rect(300, 1200, 400, 300, '#0000FF'); folio.mutate(() => { __el(e).rot = 20; }); return e; })()")
        await select(pg,E,rot)
        h=await E("(() => { const r = document.querySelector('#overlay [data-h=\"e\"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
        await pg.mouse.move(*h); await pg.mouse.down(); await pg.mouse.move(h[0]+40,h[1]+10); g=await E(GUIDES); await pg.mouse.up()
        ok(g==[],'a turned element shows no guides')

        # ---- moving: equal gaps
        pg,E,K=await boot(b,watched)
        z=await E("folio.S.zoom")
        L=await E("__rect(300, 800, 300, 300, '#FF0000')")      # right edge at 600
        R=await E("__rect(1500, 800, 300, 300, '#0000FF')")     # left edge at 1500
        M=await E("__rect(900, 1600, 200, 200, '#00AA00')")
        await select(pg,E,M)
        # grab M by its middle and bring it up between the other two, a little off the exact middle (the middle is x = 950)
        g=await drag(pg,E,[1000,1700],[1000+40,860],look=LABELS)
        r=await el(E,M)
        ok(r['x']==950,'a box moved between two others settles with the same gap each side: x %s'%r['x'])
        ok(g==['350','350'],'and both gaps are marked, with their size: %s'%g)
        ok(await E("document.querySelectorAll('#overlay .gp').length")==0,'(the markers go when you let go)')
        # Alt turns it off
        await E("folio.undo()"); await asyncio.sleep(.2); await select(pg,E,M)
        await drag(pg,E,[1000,1700],[1000+40,860],keys=['Alt'])
        r=await el(E,M)
        ok(r['x']!=950 and abs(r['x']-940)<=2,'with Alt held it moves freely (x %s)'%r['x'])
        await E("folio.undo()"); await asyncio.sleep(.2)
        # the same gap as two others have between them
        pg,E,K=await boot(b,watched)
        z=await E("folio.S.zoom")
        A1=await E("__rect(300, 2000, 200, 200, '#FF0000')")    # right edge 500
        B1=await E("__rect(800, 2000, 200, 200, '#0000FF')")    # left edge 800: a gap of 300; right edge 1000
        C1=await E("__rect(1800, 2400, 200, 200, '#00AA00')")
        await select(pg,E,C1)
        g=await drag(pg,E,[1900,2500],[1900-490,2110],look=LABELS)   # to x = 1310: near 1300 = 1000 + 300
        r=await el(E,C1)
        ok(r['x']==1300,'next to a box, it lands the same distance away as that box is from its own neighbour: x %s'%r['x'])
        ok(g==['300','300'],'both gaps are marked: %s'%g)
        # and vertically, with the gap on the far side
        pg,E,K=await boot(b,watched)
        P1=await E("__rect(300, 300, 300, 200, '#FF0000')")     # bottom 500
        Q1=await E("__rect(300, 800, 300, 200, '#0000FF')")     # top 800: gap 300; bottom 1000
        R1=await E("__rect(300, 1800, 300, 200, '#00AA00')")
        await select(pg,E,R1)
        g=await drag(pg,E,[450,1900],[450,1410],look=LABELS)
        r=await el(E,R1)
        ok(r['y']==1300 and g==['300','300'],'the same works downwards: y %s, gaps %s'%(r['y'],g))
        # and from the other side of a pair: the same distance before it as the pair's own gap
        pg,E,K=await boot(b,watched)
        X1=await E("__rect(1000, 2000, 200, 200, '#FF0000')")   # 1000..1200
        X2=await E("__rect(1500, 2000, 200, 200, '#0000FF')")   # 1500..1700: a gap of 300
        Y=await E("__rect(300, 2600, 200, 200, '#00AA00')")
        await select(pg,E,Y)
        g=await drag(pg,E,[400,2700],[400+190,2110],look=LABELS)   # to x = 490: near 500 = 1000 - 300 - 200
        r=await el(E,Y)
        ok(r['x']==500 and g==['300','300'],'and before a pair: x %s, gaps %s'%(r['x'],g))
        # moving still lines up with edges and the page as before
        pg,E,K=await boot(b,watched)
        z=await E("folio.S.zoom")
        a=await E("__rect(1000, 400, 400, 300, '#FF0000')")
        m=await E("__rect(300, 1400, 300, 200, '#0000FF')")
        await select(pg,E,m)
        g=await drag(pg,E,[450,1500],[450+700+10,1500],look=GUIDES)    # left edge to 1010: catches on 1000
        r=await el(E,m)
        ok(r['x']==1000,'edge alignment while moving still works: x %s'%r['x'])
        await pg.screenshot(path=SP+'p5_guides.png')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
