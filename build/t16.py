import asyncio, base64, math, pathlib
from playwright.async_api import async_playwright
from harness import SP, APP, ART, ok, watch, finish, open_blank
from pixels import SANS, HELPERS, PAL, near
# Phase 4.5: groups. Behaviour is checked with real mouse and keyboard input, and on real pixels from the export pipeline.
# Page 1 is 2400 x 3200 points; the pictures are taken at quarter size.
RED=(300,400,600,400); BLUE=(1000,700,500,300)   # x, y, w, h of the two rectangles
TEXT=dict(x=400,y=1000,w=1200,text='Hello',font=SANS,size=200,leading=240,color='#000000')
def inside(px,x,y,w,h,pal=('white','red','blue','black'),want='red'):
    return near(px,pal)==want
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    return pg,pg.evaluate,pg.keyboard.press
async def make(E):
    """Three pieces on the page (a red box, a blue box, black text) and their ids."""
    a=await E("__rect(%d,%d,%d,%d,'#FF0000')"%RED); b=await E("__rect(%d,%d,%d,%d,'#0000FF')"%BLUE); c=await E("(p => __add(p))",TEXT)
    return a,b,c
def center(r): return [r[0]+r[2]/2,r[1]+r[3]/2]
def world(g,x,y):
    r=math.radians(g['rot']); return [g['x']+x*math.cos(r)-y*math.sin(r), g['y']+x*math.sin(r)+y*math.cos(r)]
async def drag(pg,E,start,end,steps=8,keys=()):
    """Mouse drag between two screen points, with keys held down (Alt switches snapping off)."""
    for k in keys: await pg.keyboard.down(k)
    await pg.mouse.move(*start); await pg.mouse.down()
    for i in range(1,steps+1): await pg.mouse.move(start[0]+(end[0]-start[0])*i/steps,start[1]+(end[1]-start[1])*i/steps)
    await pg.mouse.up()
    for k in reversed(keys): await pg.keyboard.up(k)
    await pg.wait_for_timeout(150)
GROUP="(() => folio.P.pages[0].elements.find(e => e.type === 'group'))()"

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)
        A,B,C=await make(E)
        await E("folio.S.zoom = .25; changed()")
        await E("__shot('flat', 0, .25)")

        # ---- grouping
        await E("(ids => { folio.S.sel = ids; selectionChanged(); })",[A,B,C]); await K('Control+g'); await pg.wait_for_timeout(250)
        els=await E("folio.P.pages[0].elements.map(e => [e.type, e.children ? e.children.length : 0])")
        ok(els==[['group',3]],'Ctrl+G gathers three pieces into one group: %s'%els)
        g=await E(GROUP)
        ok([c['id'] for c in g['children']]==[A,B,C],'the pieces keep their stacking order')
        ok(await E("folio.S.sel.join()")==g['id'],'the group is what\'s selected afterwards')
        ok(abs(g['x']-300)<=1 and abs(g['y']-400)<=1 and abs(g['w']-1300)<=1 and g['h']>=700,'the group\'s box wraps its pieces: %s'%[g[k] for k in 'xywh'])
        ok(await E("__diff('flat', 0, .25)")<=60,'grouping changes nothing you can see')
        ok(await E("!!document.querySelector('#stage [data-id=\"%s\"]')"%g['id']) and not await E("!!document.querySelector('#stage [data-id=\"%s\"]')"%A),'on the canvas only the group can be clicked, not its pieces')
        await E("showTab('layers')"); await pg.wait_for_timeout(200)
        ok(await E("document.querySelectorAll('#layersList .lrow').length")==1 and await E("!!document.querySelector('#layersList .lrow.grp .twirl')"),'Layers lists one row for the group, with a twirl to open it')
        await pg.click('#layersList .twirl'); await pg.wait_for_timeout(150)
        ok(await E("document.querySelectorAll('#layersList .lrow.child').length")==3,'opening the twirl shows the three pieces')
        await pg.click('#layersList .twirl'); await pg.wait_for_timeout(100)
        ok('Edit inside' in await E("document.getElementById('inspector').innerText") and 'Ungroup' in await E("document.getElementById('inspector').innerText"),'the inspector offers Edit inside and Ungroup')

        # ---- moving: drag a piece, the whole group follows
        start=await E("__scr(%s, %s)"%tuple(center(RED))); end=[start[0]+120,start[1]+80]
        await drag(pg,E,start,end,keys=['Alt'])
        g2=await E(GROUP); z=await E("folio.S.zoom")
        ok(abs(g2['x']-(g['x']+120/z))<=2 and abs(g2['y']-(g['y']+80/z))<=2,'dragging a piece moves the whole group: %s'%[round(g2['x']-g['x']),round(g2['y']-g['y'])])
        ok([[c['x'],c['y']] for c in g2['children']]==[[c['x'],c['y']] for c in g['children']],'the pieces keep their places inside the group')
        mv=[120/z,80/z]; px=await E("__px(0, [%s, %s], .25)"%(center(RED)[:], [center(RED)[0]+mv[0],center(RED)[1]+mv[1]]))
        ok(near(px[0],PAL)=='white' and near(px[1],PAL)=='red','the red box is drawn at its new place, and not at the old one')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        g3=await E(GROUP)
        ok(abs(g3['x']-g['x'])<=.5 and abs(g3['y']-g['y'])<=.5,'undo puts the group back')
        await E("folio.redo()"); await E("folio.undo()")

        # ---- resizing scales everything inside, from the corner handle (aspect ratio kept)
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",g['id']); await pg.wait_for_timeout(150)
        hdl=await E("(() => { const r = document.querySelector('#overlay [data-h=\"se\"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
        await pg.mouse.move(*hdl); await pg.mouse.down()
        for dx in (30,60,100,70): await pg.mouse.move(hdl[0]+dx,hdl[1]+dx*.2)   # wanders; only where it ends counts
        await pg.mouse.up(); await pg.wait_for_timeout(200)
        g4=await E(GROUP); s=g4['w']/g['w']
        ok(1.1<s<1.5 and abs(g4['h']/g['h']-s)<.01,'dragging the corner scales the group evenly (x%.3f)'%s)
        r4,t4=g4['children'][0],g4['children'][2]
        ok(abs(r4['w']/RED[2]-s)<.01 and abs(r4['h']/RED[3]-s)<.01 and abs(r4['x']-(RED[0]-g['x'])*s)<2,'a box inside grows by the same amount')
        ok(abs(t4['size']/TEXT['size']-s)<.01 and abs(t4['w']/TEXT['w']-s)<.01,'text inside grows by the same amount, size %s (from %s)'%(t4['size'],TEXT['size']))
        ok(abs(g4['x']-g['x'])<=1 and abs(g4['y']-g['y'])<=1,'the opposite corner stays put')
        px=await E("__px(0, %s, .25)"%[world(g4,r4['x']+r4['w']-30,r4['y']+r4['h']-30)])
        ok(near(px[0],PAL)=='red','the enlarged red box is drawn where the numbers say')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        g5=await E(GROUP)
        ok(abs(g5['w']-g['w'])<=.5 and g5['children'][2]['size']==TEXT['size'],'undo restores the original size, text included')

        # ---- rotating with the handle (Shift snaps to 15 degrees)
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",g['id']); await pg.wait_for_timeout(150)
        info=await E("""(() => { const r = document.querySelector('#overlay [data-h="rot"]').getBoundingClientRect(), s = folio.S, g = folio.P.pages[0].elements[0];
          const c = __scr(g.x + g.w / 2, g.y + g.h / 2); return { h: [r.left + r.width / 2, r.top + r.height / 2], c }; })()""")
        hx,hy=info['h'][0]-info['c'][0],info['h'][1]-info['c'][1]; ang=math.radians(30)
        tgt=[info['c'][0]+hx*math.cos(ang)-hy*math.sin(ang),info['c'][1]+hx*math.sin(ang)+hy*math.cos(ang)]
        await drag(pg,E,info['h'],tgt,keys=['Shift'])
        g6=await E(GROUP)
        ok(g6['rot']==30,'rotating by the handle turns the group (%s degrees)'%g6['rot'])
        cx=(g['x']+g['w']/2,g['y']+g['h']/2); ncx=world(g6,g6['w']/2,g6['h']/2)
        ok(abs(ncx[0]-cx[0])<3 and abs(ncx[1]-cx[1])<3,'it turns about its own centre')
        rc=g6['children'][0]; wp=world(g6,rc['x']+rc['w']/2,rc['y']+rc['h']/2)
        px=await E("__px(0, %s, .25)"%[wp])
        ok(near(px[0],PAL)=='red','the red box moved around with the group (checked on pixels)')
        await E("__shot('turned', 0, .25)")
        await K('Control+Shift+g'); await pg.wait_for_timeout(250)
        els=await E("folio.P.pages[0].elements.map(e => [e.type, e.rot])")
        ok(els==[['rect',30],['rect',30],['text',30]],'ungrouping a turned group leaves every piece turned: %s'%els)
        ok(await E("__diff('turned', 0, .25)")<=60,'and it looks exactly the same')
        ok(await E("folio.S.sel.length")==3,'the loose pieces are selected')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.length")==1 and await E("__diff('turned', 0, .25)")<=60,'undo groups them again')

        # ---- editing inside: double-click a piece, move it, finish
        pg,E,K=await boot(b,watched); A,B,C=await make(E); await E("folio.S.zoom = .25; changed()")
        await E("(ids => { folio.S.sel = ids; selectionChanged(); })",[A,B,C]); await K('Control+g'); await pg.wait_for_timeout(250)
        g=await E(GROUP)
        wr=lambda r:world(g,r[0]-g['x'],r[1]-g['y'])
        bp=await E("__scr(%s, %s)"%tuple(center(BLUE))); await pg.mouse.dblclick(*bp); await pg.wait_for_timeout(250)
        ok(await E("folio.S.inGroup")==g['id'] and await E("folio.S.sel.join()")==B,'double-clicking a piece steps into the group and picks that piece')
        ok(await E("!!document.querySelector('#stage [data-id=\"%s\"]')"%B),'the pieces can be clicked while editing inside')
        ok(await E("document.querySelectorAll('#overlay [data-h]').length")==9,'it has its own handles (8 sizes and a rotate knob)')
        ok(await E("!!document.querySelector('#inspector .inGroup')"),'the inspector says you are inside a group and offers Done')
        await E("showTab('layers')"); await pg.wait_for_timeout(200)
        # drag the blue box 400 points right and 120 down, well past the group's old edge
        await drag(pg,E,bp,[bp[0]+400*.25,bp[1]+120*.25],keys=['Alt'])
        gi=await E(GROUP)
        ok(await E("folio.S.inGroup")==g['id'],'dragging inside doesn\'t leave the group')
        ok(gi['children'][1]['x']>g['children'][1]['x']+80,'the blue box moved inside the group frame')
        await K('Escape'); await pg.wait_for_timeout(250)
        ok(await E("folio.S.inGroup")==None and await E("folio.S.sel.join()")==g['id'],'Esc finishes: the group is selected again')
        gf=await E(GROUP)
        ok(gf['w']>g['w']+80 and abs(gf['x']-g['x'])<=1,'the group grew to fit its moved piece (width %s to %s)'%(g['w'],gf['w']))
        kids=[world(gf,c['x'],c['y']) for c in gf['children']]; was=[world(g,c['x'],c['y']) for c in g['children']]
        ok(all(abs(kids[i][0]-was[i][0])<=1 and abs(kids[i][1]-was[i][1])<=1 for i in (0,2)),'the other pieces didn\'t shift on the page when the group refitted')
        px=await E("__px(0, %s, .25)"%[center(RED)])
        ok(near(px[0],PAL)=='red','the red box is still where it was')
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        gu=await E(GROUP)
        ok(abs(gu['children'][1]['x']-g['children'][1]['x'])<=.5,'undo takes the blue box back (group and all)')
        # a click outside finishes editing too
        await pg.mouse.dblclick(*bp); await pg.wait_for_timeout(200)
        ok(await E("folio.S.inGroup")==g['id'],'(entered again)')
        empty=await E("__scr(2200, 3000)"); await pg.mouse.click(*empty); await pg.wait_for_timeout(200)
        ok(await E("folio.S.inGroup")==None,'clicking the empty page finishes editing inside')
        # keyboard: Enter on a selected group goes inside, Select all inside picks the pieces
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",g['id']); await K('Enter'); await pg.wait_for_timeout(200)
        ok(await E("folio.S.inGroup")==g['id'],'Enter on a selected group steps inside')
        await K('Control+a'); ok(await E("folio.S.sel.length")==3,'Select all inside picks just the pieces')
        await K('Escape'); await pg.wait_for_timeout(100)
        # previewing leaves the group too
        await pg.mouse.dblclick(*bp); await pg.wait_for_timeout(150); await K('p'); await pg.wait_for_timeout(250)
        ok(await E("folio.S.inGroup")==None and await E("folio.S.preview"),'switching to preview finishes editing inside'); await K('p'); await pg.wait_for_timeout(150)

        # ---- layers panel: step into a piece from the list
        await E("showTab('layers')"); await E("(id => { layersOpen.add(id); renderLayers(); })",g['id']); await pg.wait_for_timeout(150)
        await pg.click('#layersList .lrow.child >> nth=0'); await pg.wait_for_timeout(200)
        ok(await E("folio.S.inGroup")==g['id'] and await E("folio.S.sel.length")==1,'clicking a piece in Layers steps inside and picks it')
        # delete inside: take the pieces away one by one
        await K('Delete'); await pg.wait_for_timeout(100)
        ok(await E("%s.children.length"%GROUP)==2,'Delete inside removes only that piece')
        await K('Control+z'); await pg.wait_for_timeout(150)
        ok(await E("folio.P.pages[0].elements[0].children.length")==3,'undo brings it back')
        await E("folio.S.inGroup = null; folio.S.sel = []; changed()")

        # ---- duplicate, copy and paste produce independent groups with fresh ids
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",g['id']); await K('Control+d'); await pg.wait_for_timeout(250)
        ids=await E("(() => { const ids = []; folio.P.pages[0].elements.forEach(e => { ids.push(e.id); (e.children || []).forEach(c => ids.push(c.id)); }); return ids; })()")
        ok(await E("folio.P.pages[0].elements.length")==2 and len(set(ids))==len(ids)==8,'Ctrl+D makes a second group, and no two pieces share an id')
        await K('Control+c'); await K('Control+v'); await pg.wait_for_timeout(250)
        ids=await E("(() => { const ids = []; folio.P.pages[0].elements.forEach(e => { ids.push(e.id); (e.children || []).forEach(c => ids.push(c.id)); }); return ids; })()")
        ok(await E("folio.P.pages[0].elements.length")==3 and len(set(ids))==len(ids)==12,'copy and paste does the same')
        await E("folio.P.pages[0].elements.splice(1, 2); changed({ structure: true })")

        # ---- theme colours and fonts inside a group
        await E("(ids => folio.mutate(() => { const g = folio.P.pages[0].elements[0]; g.children[0].fill = '@key'; g.children[1].fill = '@tint'; }))",[])
        a1=await E("__px(0, %s, .25)"%[center(RED)])
        await E("setTheme('neon')"); await pg.wait_for_timeout(300)
        a2=await E("__px(0, %s, .25)"%[center(RED)])
        await E("setTheme('studio')"); await pg.wait_for_timeout(300)
        ok(near(a1[0],PAL)!=near(a2[0],PAL) or a1[0]!=a2[0],'theme colours reach pieces inside a group (%s vs %s)'%(a1[0][:3],a2[0][:3]))
        ok(await E("pageFamilies(folio.P.pages[0]).size")==1 and await E("familiesInUse().size")>=1,'fonts used by text inside a group are counted')
        svg=await E("folio.exportSVGString(folio.P.pages[0],{pixels:true})")
        ok('<text' in svg and svg.count('inkscape:label="Group"')==1,'SVG export keeps the group as a named group with its text inside')

        # ---- images inside a group keep their picture; art-slot pieces still leave a hole in the foreground export
        pg,E,K=await boot(b,watched)
        iid=await E(r"""async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const a = await addAsset(new Blob([u], { type: 'image/png' }), { kind: 'image', name: 'art.png' }); const e = newImage(300, 300, 1200, 1800, { asset: a.id, fit: 'cover', isArt: true });
          folio.mutate(() => { folio.P.pages[0].elements.push(e); }, null, { structure: true }); return e.id; }""",base64.b64encode(pathlib.Path(ART).read_bytes()).decode())
        rid=await E("__rect(1700, 300, 400, 400, '#0000FF')")
        before=await E("__px(0, [[900, 1200], [1900, 500], [100, 100]], .5)")
        await E("(ids => { folio.S.sel = ids; selectionChanged(); })",[iid,rid]); await K('Control+g'); await pg.wait_for_timeout(250)
        after=await E("__px(0, [[900, 1200], [1900, 500], [100, 100]], .5)")
        ok(before==after,'a grouped picture and box still draw the same: %s'%[p[:3] for p in after])
        full=await E("folio.exportSVGString(folio.P.pages[0],{pixels:true})")
        fg=await E("folio.exportSVGString(folio.P.pages[0],{foreground:true,pixels:true})")
        ok(full.count('<image')==fg.count('<image')+1,'the foreground export leaves the grouped art-slot picture out (%d images, %d without the art)'%(full.count('<image'),fg.count('<image')))
        hole=await E("artHoles(folio.P.pages[0])")
        ok(hole.count('M')==1,'the paper gets a cut-out where the grouped picture sits: %s'%hole)
        asset=await E("folio.P.pages[0].elements[0].children[0].asset")
        ok(await E("referencedAssets(folio.P).has('%s')"%asset) and await E("(async () => { await gcAssets(); return assets.has('%s'); })()"%asset),'the picture isn\'t cleaned away as unused while it sits in a group')
        proj=await E("JSON.parse(JSON.stringify(folio.P))")
        ok(proj['pages'][0]['elements'][0]['type']=='group' and len(proj['pages'][0]['elements'][0]['children'])==2,'the group survives saving the project')
        await E("(async p => { await folio.activateProject(p); })",proj); await pg.wait_for_timeout(500)
        ok(await E("folio.P.pages[0].elements.length")==1 and await E("folio.P.pages[0].elements[0].children.length")==2,'and opening it again')
        await pg.screenshot(path=SP+'p4_groups.png')

        # ---- empty groups don't survive; groups can be locked, hidden, renamed
        await E("folio.mutate(() => { folio.P.pages[0].elements.push({ id: 'gx', type: 'group', name: 'Empty', x: 0, y: 0, w: 10, h: 10, rot: 0, children: [] }); })")
        await E("folio.undo(); folio.redo()"); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.every(e => e.id !== 'gx')"),'a group with nothing in it is dropped')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
