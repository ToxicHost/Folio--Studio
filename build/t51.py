import asyncio, json
from playwright.async_api import async_playwright
from harness import APP, ok, watch, finish
from pixels import HELPERS
# Insert → Yours: saving what's selected as a piece (right-click), the tile in the tab, inserting it (a group with everything inside, a
# clipping mask kept, scaled to a smaller page), pieces made from PNG and SVG files (a hostile SVG cleaned), rename, move and delete from
# a tile's menu, surviving a reload and the picture clean-up, travelling in a kit file to a separate profile, and in a backup.
PIC="""(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#22AA44'; x.fillRect(0, 0, 300, 150);
  return await new Promise(r => c.toBlob(r, 'image/png')); })"""
async def fresh(b, watched):
    ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True); pg=await ctx.new_page(); watched.append(watch(pg))
    await pg.goto(APP); await pg.wait_for_timeout(1500)
    await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
    if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
    await pg.evaluate(HELPERS)
    return pg
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await fresh(b,watched); E=pg.evaluate
        await pg.click('#tabInsert'); await pg.locator('#insertPanel button.ipill:has-text("Yours")').click(); await pg.wait_for_timeout(300)
        ok(await pg.locator('#insertPanel .yoursDrop').count()==1 and 'Save as an Insert piece' in await E("document.getElementById('insertPanel').textContent") and await pg.locator('#insertPanel .itile').count()==0,'the Yours tab starts empty, saying how to add pieces')
        # a styled badge: a star with a word on it and a clipped stripe
        ids=await E("""(() => { const pg = folio.P.pages[0]; const st = { id: uid(), type: 'path', kind: 'star', name: 'Star', x: 600, y: 600, w: 600, h: 600, rot: 0, fill: '#FF0000', stroke: 'none', strokeW: 0, outline: { color: '#000000', width: 12 } };
          const stripe = newShape('rect', 500, 850, 800, 100); stripe.fill = '#FFFF00'; stripe.clip = true; stripe.name = 'Stripe';
          const t = newText(700, 820, { text: 'WOW', size: 120, w: 400, color: '#000000', name: 'Word' });
          folio.mutate(() => { pg.elements.push(st, stripe, t); folio.S.sel = [t.id, st.id, stripe.id]; selectionChanged(); }, null, { structure: true }); return [st.id, stripe.id, t.id]; })()""")
        x,y=await E("__scr(900, 900)"); await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(200)
        await E("(a => { folio.S.sel = a; })",ids)
        await pg.locator('.menu-pop >> text=Save as an Insert piece…').click(); await pg.wait_for_timeout(200)
        await pg.locator('#dlg input').fill('Wow badge'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        pcs=await E("userPieces")
        ok(len(pcs)==1 and pcs[0]['name']=='Wow badge' and [e['name'] for e in pcs[0]['els']]==['Star','Stripe','Word'],'right-click → Save as an Insert piece keeps the three, in stacking order')
        ok(pcs[0]['els'][1].get('clip') is True and min(e['x'] for e in pcs[0]['els'])==0,'with the clipping mask, and moved to start at 0,0')
        ok(await pg.locator('#insertPanel .itile:has-text("Wow badge")').count()==1,'its tile appears under Yours')
        # insert it
        await E("folio.mutate(() => { folio.P.pages[0].elements = []; folio.S.sel = []; }, null, { structure: true })")
        await pg.locator('#insertPanel .itile:has-text("Wow badge")').click(); await pg.wait_for_timeout(400)
        g=await E("folio.P.pages[0].elements[0]")
        ok(g['type']=='group' and [c['name'] for c in g['children']]==['Star','Stripe','Word'] and g['children'][1].get('clip') is True,'clicking it adds it as a group, clip and all')
        ok(abs(g['w']-800)<2 and g['children'][0].get('outline',{}).get('width')==12,'at its own size on a page as wide as the one it came from, with its outline')
        px=await E("(a => __px(0, [a], .25))",[g['x']+g['children'][1]['x']+400, g['y']+g['children'][1]['y']+50])
        ok(px[0][0]>200 and px[0][1]>200 and px[0][2]<100,'the clipped stripe still shows yellow inside the star: %s'%px[0][:3])
        # a smaller page: scaled like built-in pieces
        await E("folio.mutate(() => { folio.P.pages.push(newPage({ w: 1080, h: 1350 })); }, null, { structure: true }); folio.goPage(1)"); await pg.wait_for_timeout(300)
        await pg.locator('#insertPanel .itile:has-text("Wow badge")').click(); await pg.wait_for_timeout(300)
        g2=await E("folio.P.pages[1].elements[0]")
        ok(abs(g2['w']-800*1080/2400)<3 and abs(g2['children'][0]['outline']['width']-12*1080/2400)<.2,'on a 1080-wide page it comes in scaled to fit, outline included (%.0f wide)'%g2['w'])
        await E("folio.goPage(0)")
        # pieces from files
        await E("(async pic => { const png = await (%s)(); await piecesFromFiles([new File([png], 'Green block.png', { type: 'image/png' }), new File(['<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 50\"><script>window.__pwned=1</script><rect width=\"100\" height=\"50\" fill=\"#0000FF\" onclick=\"window.__pwned=2\"/></svg>'], 'Blue bar.svg', { type: 'image/svg+xml' }), new File(['hello'], 'notes.txt', { type: 'text/plain' })]); })()"%PIC)
        await pg.wait_for_timeout(500)
        names=await E("userPieces.map(p => p.name)")
        ok(names==['Wow badge','Green block','Blue bar'],'a PNG and an SVG become pieces (a text file doesn’t): %s'%names)
        mk=await E("Object.values(userPieces[2].symbols)[0].markup")
        ok('<script' not in mk and 'onclick' not in mk,'the SVG is cleaned of scripts and handlers')
        await pg.locator('#insertPanel .itile:has-text("Green block")').click(); await pg.wait_for_timeout(300)
        im=await E("folio.P.pages[0].elements.at(-1)")
        ok(im['type']=='image' and im['asset'] and abs(im['w']/im['h']-2)<.02,'the PNG piece goes in as the picture, at its own shape')
        await pg.locator('#insertPanel .itile:has-text("Blue bar")').click(); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[0].elements.at(-1).type")=='vector','the SVG piece goes in as a vector drawing')
        # the picture is kept even when no page uses it
        await E("folio.mutate(() => { folio.P.pages.forEach(p => p.elements = []); }, null, { structure: true })"); await E("folio.saveNow()"); await E("gcAssets()"); await pg.wait_for_timeout(300)
        aid=await E("userPieces[1].els[0].asset")
        ok(await E("(id => idbGet('assets', id).then(a => !!a))",aid),'its picture is kept by the clean-up although no page uses it')
        # rename, move, delete from the tile's menu
        await pg.locator('#insertPanel .itile:has-text("Blue bar")').click(button='right'); await pg.wait_for_timeout(200)
        await pg.locator('.menu-pop >> text=Rename…').click(); await pg.locator('#dlg input').fill('Blue stripe'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        await pg.locator('#insertPanel .itile:has-text("Blue stripe")').click(button='right'); await pg.wait_for_timeout(200)
        await pg.locator('.menu-pop >> text=Move earlier').click(); await pg.wait_for_timeout(300)
        ok(await E("userPieces.map(p => p.name)")==['Wow badge','Blue stripe','Green block'],'Rename and Move earlier from a tile’s right-click menu')
        # survives a reload
        await pg.reload(); await pg.wait_for_timeout(2000); E=pg.evaluate
        await pg.click('#tabInsert'); await pg.locator('#insertPanel button.ipill:has-text("Yours")').click(); await pg.wait_for_timeout(800)
        ok(await pg.locator('#insertPanel .itile').count()==3,'after a reload the three pieces are still there')
        # a kit file carries them
        await pg.click('#projectBtn'); await pg.locator('.menu-pop >> text=Make a kit file…').click(); await pg.wait_for_timeout(400)
        ok('Insert pieces' in await E("document.getElementById('dlg').textContent"),'Make a kit file lists your Insert pieces')
        async with pg.expect_download() as dl:
            await pg.locator('#dlg .dfoot button:has-text("Save kit file")').click()
        kit=json.loads(open(await (await dl.value).path(),encoding='utf-8').read())['kit']
        ok(len(kit['pieces'])==3 and any(len(x['assets'])==1 for x in kit['pieces']),'the kit holds the three pieces and the PNG’s picture')
        kit['pieces'].append({'name':'Bad"<one','pageW':2400,'els':[{'type':'script','x':0,'y':0},{'type':'rect','x':'0','y':0,'w':10,'h':10,'fill':'#000000'}],'symbols':{'s':{'markup':'<g><script>window.__pwned=3</script></g>'}}})
        # a separate profile opens it
        c=await fresh(b,watched); C=c.evaluate
        await C("(t => { void importProjectFile(new File([t], 'k.folio-kit.json')); })", json.dumps({'format':'FOLIO-KIT-1','kit':kit})); await c.wait_for_timeout(400)
        await c.locator('#dlg .dfoot button:has-text("Add to Folio")').click(); await c.wait_for_timeout(800)
        got=await C("userPieces.map(p => [p.name, p.els.map(e => e.type)])")
        ok([g[0] for g in got]==['Wow badge','Blue stripe','Green block','Badone'] and got[3][1]==['rect'],'another profile gets all of them from the kit; a bad element is dropped and the name cleaned: %s'%got)
        ok(await C("(id => !!assets.get(id))",aid) and not await C("!!window.__pwned"),'with the picture, and nothing in the file ran')
        await C("(t => { void importProjectFile(new File([t], 'k.folio-kit.json')); })", json.dumps({'format':'FOLIO-KIT-1','kit':kit})); await c.wait_for_timeout(400)
        await c.locator('#dlg .dfoot button:has-text("Add to Folio")').click(); await c.wait_for_timeout(600)
        ok(await C("userPieces.length")==4,'adding the same kit again doubles nothing')
        # and a backup
        async with c.expect_download() as dl:
            await C("backupAll()")
        bk=json.loads(open(await (await dl.value).path(),encoding='utf-8').read())
        ok(len(bk.get('pieces',[]))==4,'a backup carries your pieces too')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
