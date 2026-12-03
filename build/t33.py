import asyncio, math
from playwright.async_api import async_playwright
from harness import ok, watch, finish, open_blank
from pixels import HELPERS
# Diagonal panels (Phase C7): picture frames with corners of their own: the two slanted layouts, drawing and clicking only inside the
# shape, leaning a frame, dragging its corners, splitting on a slant (with a constant gutter, turned or not), and files with odd corners.
TOAST="document.getElementById('toast') ? document.getElementById('toast').textContent : ''"
MAKE_PICS="""(async n => { const files = []; for (let i = 0; i < n; i++) { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const x = c.getContext('2d');
  x.fillStyle = 'hsl(' + (i * 120) + ', 70%, 50%)'; x.fillRect(0, 0, 600, 800); const blob = await new Promise(r => c.toBlob(r, 'image/png')); files.push({ file: new File([blob], 'c' + i + '.png', { type: 'image/png' }) }); } return addToTray(files); })"""
CORNERS="(e => e.poly.map(q => toWorld(e, q[0] * e.w, q[1] * e.h)))"
def gap(a_edge,b_pt):
    """distance from point b_pt to the line through the two points of a_edge"""
    (x1,y1),(x2,y2)=a_edge; return abs((x2-x1)*(y1-b_pt[1])-(x1-b_pt[0])*(y2-y1))/math.hypot(x2-x1,y2-y1)
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; K=pg.keyboard.press
        await E("folio.mutate(() => { folio.P.pages.splice(0, 1, instantiateLayout(...findLayout('Comic: Slanted pair')), instantiateLayout(...findLayout('Comic: Slanted rows')), instantiateLayout(...findLayout('Comic: Four panels'))); }, null, { structure: true }); folio.goPage(0)"); await pg.wait_for_timeout(500)

        # ---- the layouts
        pair=await E("folio.P.pages[0].elements.map(e => ({ n: e.name, role: e.role, poly: e.poly, c: %s(e) }))"%CORNERS)
        ok(len(pair)==2 and all(len(q['poly'])==4 and all(0<=v<=1 for pt in q['poly'] for v in pt) and q['role']=='art' for q in pair),'Slanted pair is two panels, each with four corners inside its box')
        d=gap([pair[0]['c'][1],pair[0]['c'][2]],pair[1]['c'][0]); d2=gap([pair[0]['c'][1],pair[0]['c'][2]],pair[1]['c'][3])
        ok(abs(d-48)<1 and abs(d2-48)<1,'the gutter between them is 48 wide all the way down, square on to the slant: %.2f and %.2f'%(d,d2))
        ok(pair[0]['c'][1][0]!=pair[0]['c'][2][0],'and it is a diagonal, not a vertical')
        rows=await E("folio.P.pages[1].elements.map(e => ({ n: e.name, poly: e.poly, c: %s(e) }))"%CORNERS)
        ok(len(rows)==3 and abs(gap([rows[0]['c'][3],rows[0]['c'][2]],rows[1]['c'][0])-48)<1 and abs(gap([rows[1]['c'][3],rows[1]['c'][2]],rows[2]['c'][0])-48)<1 and rows[0]['c'][0][1]==120 and rows[2]['c'][3][1]==3480,'Slanted rows: three panels a constant 48 apart, flat against the margins: %s'%[round(r['c'][0][1]) for r in rows])
        ok(await E("emptyPanels(folio.P.pages[1]).map(e => e.name).join()")=='Panel 1,Panel 2,Panel 3' and await E("emptyPanels(folio.P.pages[0]).map(e => e.name).join()")=='Panel 1,Panel 2','they read top to bottom and left to right even though their boxes overlap')
        ok('<polygon' in await E("renderSample(instantiateLayout(...findLayout('Comic: Slanted pair')), 'studio', 't_', 'Folio')"),'the layout picker\'s preview shows the shape')

        # ---- drawing and clicking only inside the shape
        await pg.click('#tabImages'); await E(MAKE_PICS,3); await pg.wait_for_timeout(500)
        await pg.click('#imagesPanel button:text-is("Fill panels")'); await pg.wait_for_timeout(500)
        svg=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        ok(svg.count('<clipPath')>=4 and svg.count('<polygon')>=4,'in an export each panel\'s picture is clipped to its corners and its border runs along them')
        c1=pair[0]['c']; c2=pair[1]['c']
        mid=lambda a,b:[(a[0]+b[0])/2,(a[1]+b[1])/2]
        ym=1800
        # a point at height ym on panel 1's right edge, and on panel 2's left edge (they are a gutter apart)
        def edge_x(p,q,y): return p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1])
        gx=(edge_x(c1[1],c1[2],ym)+edge_x(c2[0],c2[3],ym))/2
        px=await E("__px(0, [[%f, %d], [%f, %d], [%f, %d]], .25)"%(gx,ym,gx-300,ym,gx+300,ym))
        ok(all(v>240 for v in px[0][:3]) and px[1][0]>180 and px[1][1]<110 and px[2][1]>150,'the gutter is paper-white, with the red picture on its left and the green one on its right: %s'%[q[:3] for q in px])
        z=await E("folio.S.zoom"); st=await E("(() => { const q = document.getElementById('stage').getBoundingClientRect(); return [q.left, q.top]; })()")
        scr=lambda x,y:(st[0]+x*z, st[1]+y*z)
        await E("folio.S.sel = []; folio.changed({ all: true })"); await pg.wait_for_timeout(200)
        await pg.mouse.click(*scr(gx,ym)); await pg.wait_for_timeout(200)
        ok(await E("folio.S.sel.length")==0,'clicking in the gutter, which is inside both boxes, selects neither panel')
        await pg.mouse.click(*scr(gx-300,ym)); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.find(e => e.id === folio.S.sel[0]).name")=='Panel 1','clicking inside the left panel selects it')
        await pg.mouse.click(*scr(gx+300,ym)); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.find(e => e.id === folio.S.sel[0]).name")=='Panel 2','and the right one')
        await pg.mouse.move(*scr(gx,ym)); await pg.wait_for_timeout(200)
        ok(await E("document.getElementById('scroller').style.cursor")=='','a slanted gutter is not a draggable one (that is for upright panels)')
        fg=await E("(() => { const e = folio.P.pages[0].elements[0], s = pageInner(folio.P.pages[0], { mode: 'foreground' }), [x, y] = toWorld(e, e.poly[1][0] * e.w, e.poly[1][1] * e.h); return s.includes(r2(x) + ' ' + r2(y)); })()")
        ok(fg,'in the foreground export the window cut out for the art follows the corners, not the box')

        # ---- leaning an upright panel from the inspector
        await E("folio.goPage(2)"); await pg.wait_for_timeout(300)
        pid=await E("folio.P.pages[2].elements[0].id"); await E("folio.S.sel = ['%s']; folio.changed({ all: true })"%pid); await pg.wait_for_timeout(300)
        await pg.fill('#inspector input[aria-label="Lean across %"]','20'); await pg.wait_for_timeout(300)
        e=await E("(() => { const e = folio.P.pages[2].elements[0]; return { poly: e.poly, lean: e.lean }; })()")
        ok(e['poly']==[[.2,0],[1,0],[.8,1],[0,1]] and e['lean']==[.2,0],'Lean across 20 per cent shifts the top edge right and the bottom left: %s'%e['poly'])
        await pg.fill('#inspector input[aria-label="Lean down %"]','-10'); await pg.wait_for_timeout(300)
        e=await E("folio.P.pages[2].elements[0].poly")
        ok(len(e)==4 and abs(e[1][1]-.1)<1e-9 and abs(e[3][1]-.9)<1e-9,'and Lean down tilts the sides too: %s'%e)
        await pg.fill('#inspector input[aria-label="Lean across %"]','0'); await pg.fill('#inspector input[aria-label="Lean down %"]','0'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[2].elements[0].poly") is None and await E("folio.P.pages[2].elements[0].lean") is None,'zero and zero is a rectangle again')

        # ---- dragging a corner
        await E("(() => { const e = folio.P.pages[2].elements[0]; folio.mutate(() => { leanPanel(e, .2, 0); }); folio.S.sel = [e.id]; folio.changed({ all: true }); })()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#overlay [data-h^=pv]').count()==4,'a selected diagonal panel shows a dot on each corner')
        before=await E("folio.P.pages[2].elements[0].poly")
        box=await E("(() => { const e = folio.P.pages[2].elements[0]; return [e.w, e.h]; })()")
        r=await pg.locator('#overlay [data-h=pv0]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx+20,cy+15,steps=3); await pg.mouse.move(cx+40,cy+30,steps=3); await pg.mouse.up(); await pg.wait_for_timeout(300)
        after=await E("folio.P.pages[2].elements[0].poly"); z=await E("folio.S.zoom")
        ok(abs(after[0][0]-(before[0][0]+40/z/box[0]))<.01 and abs(after[0][1]-(before[0][1]+30/z/box[1]))<.01 and after[1:]==before[1:],'dragging a corner moves just that corner with the pointer: %s -> %s'%(before[0],after[0]))
        await E("(() => { folio.S.sel = [folio.P.pages[2].elements[0].id]; folio.changed({ all: true }); })()"); await pg.wait_for_timeout(200)
        r=await pg.locator('#overlay [data-h=pv0]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-200,cy-200,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[2].elements[0].poly[0]")==[0,0] and await E("folio.P.pages[2].elements[0].lean") is None,'taken past the frame it stops at the corner of its box, and the lean setting lets go')
        await E("document.activeElement && document.activeElement.blur()")   # a text field with focus would undo its own typing, not the page
        await K('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[2].elements[0].poly[0]")==after[0],'one undo takes a corner drag back')

        # ---- splitting on a slant
        await E("(() => { folio.mutate(() => { folio.P.pages[2].elements.forEach(e => { delete e.poly; delete e.lean; }); }); folio.goPage(2); })()"); await pg.wait_for_timeout(300)
        await E("(() => { const e = folio.P.pages[2].elements[0]; folio.mutate(() => { e.asset = folio.P.tray[0].asset; }); folio.S.sel = [e.id]; })()")
        b0=await E("(() => { const e = folio.P.pages[2].elements[0]; return [e.x, e.y, e.w, e.h]; })()"); n0=await E("folio.P.pages[2].elements.length")
        x,y=scr(b0[0]+b0[2]/2,b0[1]+b0[3]/2)
        await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.menu-pop >> text="Split panel on a slant, side by side"').count()==1 and await pg.locator('.menu-pop >> text="Split panel on a slant, top and bottom"').count()==1,'the panel menu offers both slanted splits')
        await pg.click('.menu-pop >> text="Split panel on a slant, side by side"'); await pg.wait_for_timeout(400)
        a,c=await E("[folio.P.pages[2].elements[0], folio.P.pages[2].elements[1]]")
        A=await E("%s(folio.P.pages[2].elements[0])"%CORNERS); B=await E("%s(folio.P.pages[2].elements[1])"%CORNERS)
        ok(await E("folio.P.pages[2].elements.length")==n0+1 and a['poly'] and c['poly'] and abs(gap([A[1],A[2]],B[0])-48)<1 and abs(gap([A[1],A[2]],B[3])-48)<1,'side by side: two diagonal panels with a 48 px gutter all the way down')
        ok(a['asset'] and c['asset'] is None and await E("folio.S.sel.join()")==c['id'],'the first keeps its picture, the new one is empty and selected')
        await K('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages[2].elements.length")==n0 and await E("folio.P.pages[2].elements[0].poly") is None and await E("(() => { const e = folio.P.pages[2].elements[0]; return [e.x, e.y, e.w, e.h]; })()")==b0,'one undo gives back the rectangle, exactly')
        await E("splitPanelSlant(folio.P.pages[2].elements[0], 'down')"); await pg.wait_for_timeout(300)
        A=await E("%s(folio.P.pages[2].elements[0])"%CORNERS); B=await E("%s(folio.P.pages[2].elements[1])"%CORNERS)
        ok(abs(gap([A[3],A[2]],B[0])-48)<1 and abs(gap([A[3],A[2]],B[1])-48)<1 and A[3][1]!=A[2][1],'top and bottom: a slanted cut with the same 48 px gutter')
        await E("splitPanel(folio.P.pages[2].elements[0], 'across')"); await pg.wait_for_timeout(200)
        ok('rectangle first' in await E(TOAST),'a straight split of a diagonal panel asks for a rectangle first: %s'%await E(TOAST))
        await E("splitPanelSlant(folio.P.pages[2].elements[0], 'across')"); await pg.wait_for_timeout(200)
        ok('rectangle first' in await E(TOAST) and await E("folio.P.pages[2].elements.length")==n0+1,'and so does a slanted one')
        await K('Control+z'); await pg.wait_for_timeout(300)
        # turned panel
        await E("(() => { const e = folio.P.pages[2].elements[1]; folio.mutate(() => { e.rot = 20; }); })()")
        await E("splitPanelSlant(folio.P.pages[2].elements[1], 'across')"); await pg.wait_for_timeout(300)
        t=await E("[folio.P.pages[2].elements[1], folio.P.pages[2].elements[2]]")
        A=await E("%s(folio.P.pages[2].elements[1])"%CORNERS); B=await E("%s(folio.P.pages[2].elements[2])"%CORNERS)
        ok(t[0]['rot']==20 and t[1]['rot']==20 and abs(gap([A[1],A[2]],B[0])-48)<1,'a turned panel splits the same way, both halves still turned: gutter %.2f'%gap([A[1],A[2]],B[0]))

        # ---- through Make pages, and saved
        await E("folio.goPage(0)"); await pg.wait_for_timeout(200)
        await pg.click('#imagesPanel button:text-is("Make pages…")'); await pg.wait_for_timeout(400)
        ok(await pg.locator('#dlg select[aria-label=Layout] option:text-is("Slanted pair (2 panels)")').count()==1,'Make pages offers the slanted layouts')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await E("folio.saveNow()"); await pg.reload(); await pg.wait_for_timeout(1800)
        ok(await E("folio.P.pages[0].elements.every(e => e.poly && e.poly.length === 4)"),'after closing and reopening, the shapes are still there')

        # ---- files from other people
        bad=await E("""(() => { const base = { type: 'image', x: 0, y: 0, w: 100, h: 100, rot: 0 };
          const a = cleanElement({ ...base, poly: [[2, -1], ['x', .5], [.5, .5]] }).poly, c = cleanElement({ ...base, poly: [[0, 0], [1, 1]] }).poly, d = cleanElement({ ...base, poly: 'nope' }).poly,
            e = cleanElement({ type: 'text', x: 0, y: 0, w: 10, h: 10, rot: 0, text: 'x', poly: [[0, 0], [1, 0], [1, 1]] }).poly;
          let drew = 'ok'; try { imageSVG({ ...base, id: 'z', asset: null, poly: [[NaN, 2], [1, 1], [0, 1]], stroke: '@key', strokeW: 4 }, folio.P.pages[0], 'edit', 'q_'); } catch (err) { drew = err.message; }
          return { a, c, d, e, drew }; })()""")
        ok(bad['a']==[[1,0],[0,.5],[.5,.5]] and bad['c'] is None and bad['d'] is None and bad['e'] is None and bad['drew']=='ok','corners from a file are kept inside the box, and too few (or on something that isn\'t a picture frame) means a plain frame; odd values don\'t break drawing: %s'%bad)
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
