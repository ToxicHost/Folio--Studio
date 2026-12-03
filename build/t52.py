import asyncio
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank
from pixels import HELPERS
# Moving a picture inside its frame without crop mode, with the real mouse: Ctrl+drag slides the picture and leaves the frame where it
# is, in one undo step; a Ctrl+click without dragging still adds to the selection; a turned frame slides along its own axes; a locked
# one doesn't move; and the hint on a selected picture: shown the first few times, gone for good once you've moved a picture in its
# frame (either way), and back with Help → Show the tips again.
PIC="""(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#FF0000'; x.fillRect(0, 0, 200, 400); x.fillStyle = '#0000FF'; x.fillRect(200, 0, 200, 400);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'lr' }); return a.id; })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; M=pg.mouse
        await E("localStorage.removeItem('folio-frame-hint')")
        aid=await E(PIC+"()")
        fid=await E("(id => { const e = newImage(400, 400, 1000, 1000, { asset: id, zoom: 2, name: 'Portrait' }); const r = newShape('rect', 1600, 400, 300, 300); folio.mutate(() => { folio.P.pages[0].elements.push(e, r); }, null, { structure: true }); return e.id; })",aid)
        rid=await E("folio.P.pages[0].elements[1].id")
        el=lambda: E("(id => folio.P.pages[0].elements.find(e => e.id === id))",fid)
        hint=lambda: E("document.querySelectorAll('#overlay .frameHint').length")
        x,y=await E("__scr(900, 900)")
        # select it with a click: the hint shows
        await M.click(x,y); await pg.wait_for_timeout(200)
        ok(await hint()==1 and 'Ctrl+drag' in await E("document.getElementById('overlay').textContent"),'a selected picture says how to move it in its frame')
        # Ctrl+drag
        before=await el()
        await pg.keyboard.down('Control'); await M.move(x,y); await M.down(); await M.move(x+40,y+20,steps=6); await M.move(x+80,y+40,steps=6); await M.up(); await pg.keyboard.up('Control'); await pg.wait_for_timeout(300)
        after=await el(); z=await E("folio.S.zoom")
        ok(after['x']==before['x'] and after['y']==before['y'],'Ctrl+drag leaves the frame where it is')
        ok(abs(after['ox']-80/z)<2 and abs(after['oy']-40/z)<2,'and slides the picture inside it by as much as the mouse moved (%.0f, %.0f)'%(after['ox'],after['oy']))
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(200)
        u=await el()
        ok(u['ox']==0 and u['oy']==0,'one undo puts the picture back')
        await pg.keyboard.press('Control+Shift+z'); await pg.wait_for_timeout(200)
        ok(await hint()==0,'having moved a picture in its frame, the hint goes for good')
        # Ctrl+click without dragging still adds to the selection
        rx,ry=await E("__scr(1750, 550)")
        await M.click(rx,ry); await pg.wait_for_timeout(100)
        await pg.keyboard.down('Control'); await M.click(x,y); await pg.keyboard.up('Control'); await pg.wait_for_timeout(200)
        ok(sorted(await E("folio.S.sel"))==sorted([fid,rid]),'a Ctrl+click without dragging still adds the picture to the selection')
        ok((await el())['ox']==after['ox'],'and doesn’t move the picture')
        # a turned frame slides along its own axes
        await E("(id => folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.ox = 0; e.oy = 0; e.rot = 90; e.x = 1400; e.y = 400; }))",fid); await pg.wait_for_timeout(200)
        cx,cy=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); const c = toWorld(e, 500, 500); return __scr(c[0], c[1]); })",fid)
        await M.click(1,1); await pg.keyboard.down('Control'); await M.move(cx,cy); await M.down(); await M.move(cx+60,cy,steps=8); await M.up(); await pg.keyboard.up('Control'); await pg.wait_for_timeout(200)
        t=await el()
        ok(abs(t['ox'])<2 and t['oy']<-5,'on a frame turned 90°, dragging right slides the picture along the frame’s own axis (ox %.0f, oy %.0f)'%(t['ox'],t['oy']))
        # a locked frame: nothing moves
        await E("(id => folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.rot = 0; e.x = 400; e.y = 400; e.ox = 0; e.oy = 0; e.locked = true; }))",fid); await pg.wait_for_timeout(200)
        await pg.keyboard.down('Control'); await M.move(x,y); await M.down(); await M.move(x+80,y+40,steps=6); await M.up(); await pg.keyboard.up('Control'); await pg.wait_for_timeout(200)
        lk=await el()
        ok(lk['ox']==0 and lk['oy']==0,'a locked picture doesn’t slide')
        await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(x => x.id === id).locked = false; }))",fid)
        # the hint comes back with Help → Show the tips again, shows a few times, and also stops after crop mode
        await E("resetTips()")
        shown=0
        for i in range(16):
            await E("(a => { folio.S.sel = [a[i % 2]]; selectionChanged(); })".replace('i % 2', str(i%2)),[fid,rid]); await pg.wait_for_timeout(80)
            if i%2==0: shown+=await hint()
        ok(shown==6,'after Show the tips again it shows the first six times a picture is selected (%d of 8 here), then stops'%shown)
        await E("resetTips()"); await E("(id => { folio.S.sel = [id]; selectionChanged(); })",fid); await pg.wait_for_timeout(100)
        ok(await hint()==1,'reset again, it’s back')
        await M.dblclick(x,y); await pg.wait_for_timeout(200)
        ok(await E("folio.S.crop")==fid,'double-click still opens crop mode')
        await pg.keyboard.press('Escape'); await E("(id => { folio.S.sel = [id]; selectionChanged(); })",fid); await pg.wait_for_timeout(100)
        ok(await hint()==0,'and once crop mode has been used, the hint stays away')
        ok('Ctrl+drag' in await E("(() => { helpDialog(); return document.getElementById('dlg').textContent; })()"),'Keyboard shortcuts lists Ctrl+drag')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
