import asyncio
from playwright.async_api import async_playwright
from harness import APP, ok, watch, finish
# Dragging a gutter (Phase C6): the strip between two panels moves both panels' edges together, with the real mouse.
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':900}); pg=await ctx.new_page(); errs=watch(pg); E=pg.evaluate; K=pg.keyboard.press
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.click('.hkind:has-text("Comic or manga")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await E("folio.goPage(1)"); await pg.wait_for_timeout(500)    # four panels, two by two
        PAN="folio.P.pages[folio.S.pageIdx].elements.filter(e => e.type === 'image').map(e => [e.x, e.y, e.w, e.h])"
        async def screen(px,py):
            z=await E("folio.S.zoom"); st=await E("(() => { const q = document.getElementById('stage').getBoundingClientRect(); return [q.left, q.top]; })()")
            return st[0]+px*z, st[1]+py*z, z
        async def drag(px,py,dx,dy,shift=False,alt=False):
            x,y,z=await screen(px,py)
            await pg.mouse.move(x,y); await pg.wait_for_timeout(100)
            if shift: await pg.keyboard.down('Shift')
            if alt: await pg.keyboard.down('Alt')
            await pg.mouse.down(); await pg.mouse.move(x+dx/2,y+dy/2,steps=3); await pg.mouse.move(x+dx,y+dy,steps=3); await pg.mouse.up()
            if shift: await pg.keyboard.up('Shift')
            if alt: await pg.keyboard.up('Alt')
            await pg.wait_for_timeout(200); return z
        P0=await E(PAN); g=48
        # vertical gutter between the two top panels, halfway down them
        gx=(P0[0][0]+P0[0][2]+P0[1][0])/2; gy=P0[0][1]+P0[0][3]/2
        x,y,z=await screen(gx,gy)
        await pg.mouse.move(x,y); await pg.wait_for_timeout(200)
        ok(await E("document.getElementById('scroller').style.cursor")=='col-resize','pointing at the gap between two panels gives a resize cursor')
        ok('rgba(245,170,134,.45)' in await E("document.getElementById('overlay').innerHTML"),'and shows the gutter as a highlighted strip')
        # on a panel it's the usual pointer
        px,py,_=await screen(P0[0][0]+200,P0[0][1]+300); await pg.mouse.move(px,py); await pg.wait_for_timeout(150)
        ok(await E("document.getElementById('scroller').style.cursor")=='' and 'rgba(245,170,134,.45)' not in await E("document.getElementById('overlay').innerHTML"),'over a panel there is no strip, and the cursor is normal')

        z=await drag(gx,gy,70,0)
        P1=await E(PAN); d=70/z
        ok('Gutters:' in await E("document.getElementById('tip') ? document.getElementById('tip').textContent : ''"),'the first time, a tip says what it is and mentions Shift')
        ok(abs(P1[0][2]-(P0[0][2]+d))<2/z and abs(P1[1][0]-(P0[1][0]+d))<2/z and abs(P1[1][2]-(P0[1][2]-d))<2/z,'dragging it moves the edge of both panels: left +%.0f, right starts later and is %.0f narrower'%(P1[0][2]-P0[0][2],P0[1][2]-P1[1][2]))
        ok(abs((P1[1][0]-(P1[0][0]+P1[0][2]))-g)<.02,'the gutter is still 48 wide')
        ok(P1[2]==P0[2] and P1[3]==P0[3],'the row below, with its own gutter, is left alone')
        ok(P1[0][1]==P0[0][1] and P1[0][3]==P0[0][3],'and the panels\' heights and tops are unchanged')
        await K('Control+z'); await pg.wait_for_timeout(200)
        ok(await E(PAN)==P0,'one undo puts it all back')
        # Shift takes the whole aligned line
        z=await drag(gx,gy,70,0,shift=True); P1=await E(PAN)
        ok(abs(P1[2][2]-(P0[2][2]+70/z))<2/z and abs(P1[3][0]-(P0[3][0]+70/z))<2/z,'Shift moves the whole line, so the row below follows')
        await K('Control+z'); await pg.wait_for_timeout(200)

        # a horizontal gutter, between the left panels
        hx=P0[0][0]+P0[0][2]/2; hy=(P0[0][1]+P0[0][3]+P0[2][1])/2
        x,y,z=await screen(hx,hy); await pg.mouse.move(x,y); await pg.wait_for_timeout(200)
        ok(await E("document.getElementById('scroller').style.cursor")=='row-resize','a gap with a panel above and below gives a vertical resize cursor')
        z=await drag(hx,hy,0,-60); P1=await E(PAN)
        ok(abs(P1[0][3]-(P0[0][3]-60/z))<2/z and abs(P1[2][1]-(P0[2][1]-60/z))<2/z and abs(P1[2][3]-(P0[2][3]+60/z))<2/z and P1[1]==P0[1],'dragging it up shortens the panel above and lengthens the one below, leaving the right column alone')
        await K('Control+z'); await pg.wait_for_timeout(200)

        # it can't squash a panel
        await drag(gx,gy,-2000,0); P1=await E(PAN); mn=80
        ok(P1[0][2]>=mn-.02 and P1[0][2]<P0[0][2] and abs(P1[0][2]-mn)<.02 and abs((P1[1][0]-(P1[0][0]+P1[0][2]))-g)<.02,'dragged a long way, a panel stops at its smallest (%s) and the gutter stays 48 wide'%round(P1[0][2],1))
        await K('Control+z'); await pg.wait_for_timeout(200)

        # catching on the gutter of the row below: a small nudge snaps back into line, Alt lets it go
        z=await drag(gx,gy,5,0); P1=await E(PAN)
        ok(abs(P1[0][2]-P0[0][2])<.02,'a small nudge catches on the gutter below and stays lined up')
        await K('Control+z'); await pg.wait_for_timeout(100)
        z=await drag(gx,gy,5,0,alt=True); P1=await E(PAN)
        ok(abs(P1[0][2]-(P0[0][2]+5/z))<2/z,'with Alt it doesn\'t catch: the edge goes where the pointer went')
        await K('Control+z'); await pg.wait_for_timeout(200)
        ok(await E(PAN)==P0,'(and back)')

        # pictures follow their panel's new size
        await E("(() => { const e = folio.P.pages[1].elements.filter(e => e.type === 'image')[0]; folio.mutate(() => { e.asset = 'x'; e.ox = 120; e.oy = -40; }); })()")
        z=await drag(gx,gy,-80,0); a=await E("(() => { const e = folio.P.pages[1].elements.filter(e => e.type === 'image')[0]; return [e.w, e.ox, e.oy]; })()")
        ok(abs(a[1]-120*a[0]/P0[0][2])<.1 and a[2]==-40,'a panel\'s picture offset is scaled with its width, and not touched on the other axis: %s'%[round(v,1) for v in a])
        await K('Control+z'); await E("(() => { const e = folio.P.pages[1].elements.filter(e => e.type === 'image')[0]; folio.mutate(() => { e.asset = null; e.ox = 0; e.oy = 0; }); })()"); await pg.wait_for_timeout(200)

        # a tall panel beside a stack: one edge, three neighbours
        await E("folio.mutate(() => { folio.P.pages.push(instantiateLayout(...findLayout('Comic: Tall left, three right'))); }, null, { structure: true }); folio.goPage(folio.P.pages.length - 1)"); await pg.wait_for_timeout(500)
        T0=await E(PAN); gx2=(T0[0][0]+T0[0][2]+T0[1][0])/2
        z=await drag(gx2,T0[1][1]+T0[1][3]/2,-90,0); T1=await E(PAN)
        ok(abs(T1[0][2]-(T0[0][2]-90/z))<2/z and all(abs(T1[i][0]-(T0[i][0]-90/z))<2/z and abs(T1[i][2]-(T0[i][2]+90/z))<2/z for i in (1,2,3)),'a tall panel\'s edge takes all three panels beside it with it: %s'%[round(T1[i][2]) for i in range(4)])
        await K('Control+z'); await pg.wait_for_timeout(200)

        # something on top of the gutter wins
        await E("folio.goPage(1)"); await pg.wait_for_timeout(400)
        tid=await E("(() => { const e = newText(%f, %f, { w: 300, text: 'Hi', balloon: null }); folio.mutate(() => { folio.P.pages[1].elements.push(e); }); return e.id; })()"%(gx-150,gy-30)); await pg.wait_for_timeout(300)
        await drag(gx,gy,40,0); P1=await E(PAN)
        ok(P1==P0 and await E("folio.S.sel.join()")==tid,'a text box lying across the gutter is what you press on, not the gutter')
        await E("folio.mutate(() => { folio.P.pages[1].elements = folio.P.pages[1].elements.filter(e => e.type !== 'text'); }); folio.S.sel = []"); await pg.wait_for_timeout(200)
        # a locked or turned panel has no gutter to drag
        await E("folio.mutate(() => { folio.P.pages[1].elements.filter(e => e.type === 'image')[1].locked = true; })")
        x,y,z=await screen(gx,gy); await pg.mouse.move(x,y); await pg.wait_for_timeout(200)
        ok(await E("document.getElementById('scroller').style.cursor")=='','a locked panel next to it means there is nothing to drag')
        await E("folio.mutate(() => { folio.P.pages[1].elements.filter(e => e.type === 'image')[1].locked = false; })")

        await b.close()
        return errs
finish(asyncio.run(main()))
