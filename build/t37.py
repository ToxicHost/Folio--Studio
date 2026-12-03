import asyncio, re, math
from playwright.async_api import async_playwright
from harness import ok, watch, finish, open_blank
from pixels import HELPERS, near, runs
# Flip, and balloons you can reshape (Phase C11): pictures turned over inside their frame, shapes and groups flipped, a balloon's tail
# swung to the other side; the balloon's own size handles, a tail on a shout, spikes, tail width and curve, rounded captions, the
# electric and wobbly kinds; and files with odd values in any of it. Real mouse and real pixels.
PAL=('red','blue','green','white')
GEO="(el => balloonGeo(el, textLayoutFor(el, page())))"
MAKE_LR="""(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; const x = c.getContext('2d');
  x.fillStyle = '#FF0000'; x.fillRect(0, 0, 200, 200); x.fillStyle = '#0000FF'; x.fillRect(200, 0, 200, 200); x.fillStyle = '#00AA00'; x.fillRect(0, 0, 60, 60);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'lr' }); return a.id; })"""
def nums(d): return [float(v) for v in re.findall(r'-?\d+\.?\d*',d)]
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; K=pg.keyboard.press
        SVG=lambda: E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        await E("folio.mutate(() => { folio.P.pages[0].w = 2400; folio.P.pages[0].h = 3000; }, null, { structure: true })"); await pg.wait_for_timeout(300)

        # ================= pictures
        aid=await E(MAKE_LR+"()")
        iid=await E("""(id => { const e = newImage(200, 200, 800, 400, { asset: id, name: 'Left right' }); folio.mutate(() => { folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }, null, { structure: true }); return e.id; })""",aid); await pg.wait_for_timeout(400)
        def px(pts,scale=.5): return E("(a) => __px(0, a[0], a[1])",[pts,scale])
        L,R,TL,BL=[400,400],[900,400],[220,220],[220,580]
        a=await px([L,R,TL,BL]); n=[near(v,PAL) for v in a]
        ok(n==['red','blue','green','red'],'the test picture has red on the left, blue on the right and a green corner at the top left: %s'%n)
        ok(await pg.locator('#inspector button[aria-label="Flip horizontal"]').count()==1 and await pg.locator('#inspector button[aria-label="Flip vertical"]').count()==1,'a picture shows Flip buttons under Arrange')
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(400)
        a=await px([L,R,TL,[880,220]]); n=[near(v,PAL) for v in a]
        ok(n==['blue','red','blue','green'],'Flip horizontal turns the picture over inside its frame: %s'%n)
        st=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return [e.flipX, e.flipY, e.x, e.y, e.w, e.h]; })",iid)
        ok(st==[True,None,200,200,800,400],'the frame itself stays where it was: %s'%st)
        await pg.click('#inspector button[aria-label="Flip vertical"]'); await pg.wait_for_timeout(400)
        a=await px([[220,580],[880,580],[220,220]]); n=[near(v,PAL) for v in a]
        ok(n==['blue','green','blue'],'Flip vertical turns it upside down too (the green corner is now at the bottom right): %s'%n)
        await K('Control+z'); await pg.wait_for_timeout(300); await K('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return [e.flipX, e.flipY]; })",iid)==[None,None] and near((await px([L]))[0],PAL)=='red','two undos put the picture back the way it was (one step per flip)')
        await K('Control+Shift+z'); await pg.wait_for_timeout(300); await K('Control+Shift+z'); await pg.wait_for_timeout(300)
        svg=await SVG()
        ok('scale(-1 -1)' in svg and re.search(r'<g clip-path="url\(#[^"]+\)"><image [^>]*transform="translate\(',svg) is not None,'in an export the picture is mirrored inside its clip, so the frame and its border are not')
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.click('#inspector button[aria-label="Flip vertical"]'); await pg.wait_for_timeout(300)
        ok(await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return [e.flipX, e.flipY]; })",iid)==[None,None] and 'flipX' not in await E("JSON.stringify(folio.P.pages[0].elements.find(x => x.id === %r))"%iid),'flipping back removes the setting altogether, so the file is as it was')

        # a cropped, zoomed picture flips to its mirror image
        await E("(id => folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.zoom = 2; e.ox = 140; e.oy = 0; }))",iid)
        before=await E("(async () => { return __row(0, 400, .5); })()")
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(400)
        after=await E("(async () => { return __row(0, 400, .5); })()")
        fa,fb=int(200*.5),int(1000*.5)
        same=sum(1 for i in range(fa+4,fb-4) if near(before[i],PAL)==near(after[fa+fb-i],PAL)); tot=fb-fa-8
        ok(same>=tot*.97,'a zoomed and shifted picture comes out as the mirror image of what it was (%d of %d pixels match)'%(same,tot))
        ok(await E("(id => folio.P.pages[0].elements.find(x => x.id === id).ox)",iid)==-140,'its shift is turned round with it (so cropping carries on from there)')
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(300)
        await E("(id => folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.zoom = 1; e.ox = 0; }))",iid)

        # a new picture dropped into a flipped frame isn't flipped
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(200)
        await E("(async id => { placeAsset(assets.get(%r), 'again', { targetId: id }); })"%aid,iid); await pg.wait_for_timeout(300)
        ok(await E("(id => folio.P.pages[0].elements.find(x => x.id === id).flipX)",iid) is None,'putting a new picture in the frame starts it the right way round')

        # a diagonal panel: the picture turns over, the panel's shape doesn't
        await E("(id => folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.poly = [[0,0],[1,0],[.6,1],[0,1]]; }))",iid)
        a=await px([[300,560],[900,560],[300,260]]); n=[near(v,PAL) for v in a]
        ok(n[0]=='red' and n[1]=='white','a diagonal panel is red inside on the left and empty paper beyond its slanted edge (%s)'%n)
        await E("folio.S.sel = [%r]; folio.changed({ all: true })"%iid); await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(400)
        a=await px([[300,560],[900,560],[300,260]]); n=[near(v,PAL) for v in a]
        ok(n[0]=='blue' and n[1]=='white','flipped, the picture is mirrored but the panel keeps its shape: %s'%n)
        await E("(id => folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); delete e.poly; delete e.flipX; }))",iid)

        # the right-click menu
        await E("folio.S.sel = [%r]; folio.changed({ all: true })"%iid); await pg.wait_for_timeout(200)
        x,y=await E("__scr(600, 400)"); await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.menu-pop >> text=Flip horizontal').count()==1 and await pg.locator('.menu-pop >> text=Flip vertical').count()==1,'the right-click menu has both flips')
        await pg.locator('.menu-pop >> text=Flip horizontal').click(); await pg.wait_for_timeout(300)
        ok(await E("(id => folio.P.pages[0].elements.find(x => x.id === id).flipX)",iid)==True,'and it works')
        await K('Control+z'); await pg.wait_for_timeout(200)

        # an empty frame has nothing to flip
        await E("folio.mutate(() => { const e = newImage(1200, 200, 400, 300, {}); folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }, null, { structure: true })"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#inspector button[aria-label="Flip horizontal"]').count()==0,'an empty picture frame has no Flip buttons')
        await E("folio.undo()"); await pg.wait_for_timeout(200)

        # ================= shapes
        await E("addPathShape('arrow')"); await pg.wait_for_timeout(300)
        aw=await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.x = 200; e.y = 1000; e.fill = '#FF0000'; e.stroke = 'none'; }); return [e.w, e.h, e.id]; })()")
        W,H=aw[0],aw[1]
        pts=[[200+W*.65,1000+H*.12],[200+W*.35,1000+H*.12]]
        a=await px(pts); n=[near(v,PAL) for v in a]
        ok(n==['red','white'],'an arrow points right: its head is solid up there on the right and empty on the left: %s'%n)
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(300)
        a=await px(pts); n=[near(v,PAL) for v in a]
        ok(n==['white','red'],'Flip horizontal turns it round to point left: %s'%n)
        await E("folio.undo()"); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.at(-1).flipX") is None,'and one undo points it right again')
        await E("(id => { folio.S.sel = [id]; folio.changed({ all: true }); })",aw[2]); await pg.wait_for_timeout(300)
        ok(await pg.locator('#inspector button[aria-label="Flip horizontal"]').count()==1,'(shapes have the buttons, plain rectangles don\'t)')
        await E("folio.mutate(() => { const e = newShape('rect', 200, 1600, 300, 200); folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }, null, { structure: true })"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#inspector button[aria-label="Flip horizontal"]').count()==0,'a rectangle looks the same flipped, so it gets no buttons')
        await E("folio.undo()"); await pg.wait_for_timeout(200)

        # ================= groups: mirrored as a layout, type stays readable
        gid=await E("""(() => { const pg = folio.P.pages[0];
          const r1 = newShape('rect', 100, 100, 200, 200), r2 = newShape('rect', 400, 100, 200, 100), t = newText(100, 350, { w: 500, text: 'Hello there', size: 60, align: 'left', placeholder: 'x' }), ln = newLine(100, 600, 300);
          r1.fill = '#FF0000'; r2.fill = '#0000FF'; ln.rot = 30; r2.rot = 0;
          t.h = 70; const g = makeGroup([r1, r2, t, ln], 'Mixed'); g.x = 1400; g.y = 1000;
          folio.mutate(() => { pg.elements.push(g); folio.S.sel = [g.id]; }, null, { structure: true }); return g.id; })()"""); await pg.wait_for_timeout(300)
        g0=await E("(id => JSON.parse(JSON.stringify(folio.P.pages[0].elements.find(x => x.id === id))))",gid)
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(400)
        g1=await E("(id => JSON.parse(JSON.stringify(folio.P.pages[0].elements.find(x => x.id === id))))",gid)
        Wg=g0['w']; c0,c1=g0['children'],g1['children']
        ok(abs(c1[0]['x']-(Wg-(c0[0]['x']+c0[0]['w'])))<.1 and abs(c1[1]['x']-(Wg-(c0[1]['x']+c0[1]['w'])))<.1,'flipping a group swaps its pieces left for right: the red square was at %s and is now at %s'%(c0[0]['x'],c1[0]['x']))
        ok(c1[2]['align']=='right' and 'scale(-1' not in await SVG(),'its type is not mirrored (and left-aligned type becomes right-aligned to match)')
        ok(abs(c1[3]['rot']+30)<.01 and abs(g1['w']-g0['w'])<.5 and abs(g1['h']-g0['h'])<.5 and g1['x']==g0['x'],'a turned line is turned the other way, and the group\'s box and place are unchanged')
        a=await px([[1800,1050],[1500,1050]]); n=[near(v,PAL) for v in a]
        ok(n==['red','blue'],'(pixels agree: the red square moved to the right and the blue block to the left) %s'%n)
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(300)
        g2=await E("(id => JSON.parse(JSON.stringify(folio.P.pages[0].elements.find(x => x.id === id))))",gid)
        ok(all(abs(g2['children'][i][k]-c0[i][k])<.06 for i in range(4) for k in ('x','y','rot')) and g2['children'][2]['align']=='left','flipping twice puts everything back exactly')
        await pg.click('#inspector button[aria-label="Flip vertical"]'); await pg.wait_for_timeout(300)
        g3=await E("(id => JSON.parse(JSON.stringify(folio.P.pages[0].elements.find(x => x.id === id))))",gid)
        Hg=g0['h']
        ok(abs(g3['children'][0]['y']-(Hg-(c0[0]['y']+c0[0]['h'])))<.1 and g3['children'][2]['align']=='left','Flip vertical turns it upside down (type still left aligned)')
        await E("(ids => { folio.mutate(() => { const pg = folio.P.pages[0]; pg.elements = pg.elements.filter(e => !ids.includes(e.id)); folio.S.sel = []; }, null, { structure: true }); })",[gid,aw[2]]); await pg.wait_for_timeout(300)

        # ================= balloons: the tail swings over, the words don't
        await pg.click('#tabInsert'); await pg.click('.ipill:text-is("Comics")'); await pg.wait_for_timeout(300)
        await pg.click('[data-insert=balloon-speech]'); await pg.wait_for_timeout(300); await pg.keyboard.type('Did you hear that?'); await K('Escape'); await pg.wait_for_timeout(300)
        bid=await E("folio.P.pages[0].elements.at(-1).id")
        await E("(id => { folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.x = 900; e.y = 2000; }); folio.S.sel = [id]; folio.changed({ all: true }); })",bid); await pg.wait_for_timeout(400)
        t0=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id), g = %s(e); return { tip: g.tip, cx: g.size.cx, cy: g.size.cy }; })"%GEO,bid)
        ok(t0['tip'][0]<t0['cx'],'the tail starts below and to the left')
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(300)
        t1=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id), g = %s(e); return { tip: g.tip, tx: e.balloon.tx }; })"%GEO,bid)
        ok(abs(t1['tip'][0]-(2*t0['cx']-t0['tip'][0]))<.1 and abs(t1['tip'][1]-t0['tip'][1])<.1,'Flip horizontal swings the tail to the mirror place across the balloon: %s -> %s'%([round(v) for v in t0['tip']],[round(v) for v in t1['tip']]))
        svg=await SVG()
        ok('scale(-1' not in svg and 'DID YOU HEAR' in svg,'and the words are not mirrored')
        await pg.click('#inspector button[aria-label="Flip vertical"]'); await pg.wait_for_timeout(300)
        t2=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id), g = %s(e); return g.tip; })"%GEO,bid)
        ok(t2[1]<t0['cy'],'Flip vertical puts it above the balloon: y %s'%round(t2[1]))
        await E("folio.undo(); folio.undo()"); await pg.wait_for_timeout(300)
        ok(await E("(id => folio.P.pages[0].elements.find(x => x.id === id).balloon.tx)",bid) is None,'two undos give the default tail back')
        # no tail, no flip
        await pg.uncheck('#inspector label:has-text("Tail") input[type=checkbox]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#inspector button[aria-label="Flip horizontal"]').count()==0,'a balloon with its tail switched off has nothing to flip')
        await pg.check('#inspector label:has-text("Tail") input[type=checkbox]'); await pg.wait_for_timeout(300)

        # ================= size handles
        z=await E("folio.S.zoom")
        ok(await pg.locator('#overlay [data-h=be], #overlay [data-h=bw], #overlay [data-h=bn], #overlay [data-h=bs]').count()==4,'a selected balloon shows four size handles on its edge')
        p0=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return { padX: e.balloon.padX, padY: e.balloon.padY, x: e.x, y: e.y, w: e.w, size: e.size, text: e.text, bw: %s(e).bounds.w, bh: %s(e).bounds.h }; })"%(GEO,GEO),bid)
        r=await pg.locator('#overlay [data-h=be]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx+30,cy,steps=4); await pg.mouse.move(cx+80,cy,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(300)
        p1=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return { padX: e.balloon.padX, padY: e.balloon.padY, x: e.x, y: e.y, w: e.w, size: e.size, text: e.text, bw: %s(e).bounds.w, bh: %s(e).bounds.h }; })"%(GEO,GEO),bid)
        r2=await pg.locator('#overlay [data-h=be]').bounding_box()
        ok(abs((r2['x']+r2['width']/2)-(cx+80))<2.5 and abs((r2['y']+r2['height']/2)-cy)<2.5,'dragging the east diamond keeps it under the pointer')
        ok(p1['padX']>p0['padX'] and p1['padY']==p0['padY'] and abs((p1['bw']-p0['bw'])-2*80/z)<4,'the balloon grows by the same amount on both sides, wider only: padding %s -> %s, width +%.0f'%(p0['padX'],p1['padX'],p1['bw']-p0['bw']))
        ok(all(p1[k]==p0[k] for k in ('x','y','w','size','text')),'the words, their box and their size stay exactly as they were')
        ok(abs(float(await pg.locator('#inspector input[aria-label="Pad X"]').input_value())-p1['padX'])<.01,'and the Pad X field shows the new padding')
        await E("folio.undo()"); await pg.wait_for_timeout(300)
        ok(await E("(id => folio.P.pages[0].elements.find(x => x.id === id).balloon.padX)",bid)==p0['padX'],'one undo takes the whole drag back')
        # north: taller
        r=await pg.locator('#overlay [data-h=bn]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx,cy-20,steps=3); await pg.mouse.move(cx,cy-60,steps=3); await pg.mouse.up(); await pg.wait_for_timeout(300)
        p2=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return { padX: e.balloon.padX, padY: e.balloon.padY, bh: %s(e).bounds.h }; })"%GEO,bid)
        ok(p2['padY']>p0['padY'] and p2['padX']==p0['padX'] and p2['bh']>p0['bh'],'the north diamond makes it taller: padding %s -> %s'%(p0['padY'],p2['padY']))
        # pushed in past the words: stops at no padding
        r=await pg.locator('#overlay [data-h=bn]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx,cy+100,steps=3); await pg.mouse.move(cx,cy+400,steps=3); await pg.mouse.up(); await pg.wait_for_timeout(300)
        ok(await E("(id => folio.P.pages[0].elements.find(x => x.id === id).balloon.padY)",bid)==0,'pushing a side in past the words stops at no padding, never negative')
        await E("folio.undo(); folio.undo()"); await pg.wait_for_timeout(300)
        ok(await E("(id => folio.P.pages[0].elements.find(x => x.id === id).balloon.padY)",bid)==p0['padY'],'(and those undo one drag at a time)')
        # turned: the handle slides along its own side of the balloon, as far as the pointer goes in that direction
        await E("(id => { folio.mutate(() => { folio.P.pages[0].elements.find(x => x.id === id).rot = 25; }); folio.changed({ all: true }); })",bid); await pg.wait_for_timeout(300)
        r=await pg.locator('#overlay [data-h=bs]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        ax,ay=-math.sin(math.radians(25)),math.cos(math.radians(25)); dx,dy=-40,60; pr=dx*ax+dy*ay
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-20,cy+30,steps=3); await pg.mouse.move(cx+dx,cy+dy,steps=3); await pg.mouse.up(); await pg.wait_for_timeout(300)
        r2=await pg.locator('#overlay [data-h=bs]').bounding_box()
        ok(abs((r2['x']+r2['width']/2)-(cx+pr*ax))<3 and abs((r2['y']+r2['height']/2)-(cy+pr*ay))<3,'on a turned balloon the bottom diamond follows the pointer along the balloon\'s own downward direction')
        await E("(id => { folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.rot = 0; e.balloon.padX = %s; e.balloon.padY = %s; }); folio.changed({ all: true }); })"%(p0['padX'],p0['padY']),bid); await pg.wait_for_timeout(300)

        # every kind has its handles, which follow the pointer
        for kind in ('shout','caption','thought','radio','wavy','whisper'):
            await pg.select_option('#inspector select[aria-label=Balloon]',kind); await pg.wait_for_timeout(300)
            r=await pg.locator('#overlay [data-h=bw]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
            await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-15,cy,steps=3); await pg.mouse.move(cx-45,cy,steps=3); await pg.mouse.up(); await pg.wait_for_timeout(250)
            r2=await pg.locator('#overlay [data-h=bw]').bounding_box()
            ok(abs((r2['x']+r2['width']/2)-(cx-45))<2.5,'%s: the west diamond follows the pointer'%kind)
            await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(x => x.id === id).balloon.padX = %s; }))"%p0['padX'],bid); await pg.wait_for_timeout(200)
        await pg.select_option('#inspector select[aria-label=Balloon]','speech'); await pg.wait_for_timeout(300)

        # ================= a tail on a shout, and its spikes
        await pg.select_option('#inspector select[aria-label=Balloon]','shout'); await pg.wait_for_timeout(300)
        ok(await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).tip)"%GEO,bid) is None and not await pg.locator('#inspector label:has-text("Tail") input[type=checkbox]').is_checked(),'a shout starts without a tail (as shouts always did), with the Tail box unticked')
        await pg.check('#inspector label:has-text("Tail") input[type=checkbox]'); await pg.wait_for_timeout(300)
        sh=await E("""(id => { const e = folio.P.pages[0].elements.find(x => x.id === id), g = %s(e), c = g.size, n = nums => nums;
          const v = [...g.d.matchAll(/(-?[\\d.]+) (-?[\\d.]+)/g)].map(m => [+m[1], +m[2]]);
          return { tip: g.tip, tail: e.balloon.tail, far: v.filter(p => Math.hypot((p[0] - c.cx) / c.rx, (p[1] - c.cy) / c.ry) > 1.15).length, inTip: v.some(p => Math.abs(p[0] - g.tip[0]) < .02 && Math.abs(p[1] - g.tip[1]) < .02), count: v.length }; })"""%GEO,bid)
        ok(sh['tail']==True and sh['tip'] and sh['far']==1 and sh['inTip'],'ticking Tail gives the burst one long spike that ends at the tip: %s'%{k:sh[k] for k in ('far','inTip','count')})
        ok(await pg.locator('#overlay [data-h=tail]').count()==1,'with the orange tail handle')
        z=await E("folio.S.zoom"); before=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).tip)"%GEO,bid)
        r=await pg.locator('#overlay [data-h=tail]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx+40,cy,steps=4); await pg.mouse.move(cx+100,cy,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(300)
        sh2=await E("""(id => { const e = folio.P.pages[0].elements.find(x => x.id === id), g = %s(e), c = g.size;
          const v = [...g.d.matchAll(/(-?[\\d.]+) (-?[\\d.]+)/g)].map(m => [+m[1], +m[2]]); return { tip: g.tip, far: v.filter(p => Math.hypot((p[0] - c.cx) / c.rx, (p[1] - c.cy) / c.ry) > 1.15).length }; })"""%GEO,bid)
        ok(abs(sh2['tip'][0]-(before[0]+100/z))<2/z and abs(sh2['tip'][1]-before[1])<2/z and sh2['far']==1,'dragging the handle aims the spike (still just one) where you pull it')
        await pg.click('#inspector button[aria-label="Flip horizontal"]'); await pg.wait_for_timeout(300)
        sh3=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).tip)"%GEO,bid)
        ok(abs(sh3[0]-(2*(await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).size.cx)"%GEO,bid))-sh2['tip'][0]))<.1,'and Flip swings it across')
        # spikes and depth
        await E("(id => { folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); delete e.balloon.tail; }); folio.changed({ all: true }); })",bid); await pg.wait_for_timeout(300)
        await pg.fill('#inspector input[aria-label=Spikes]','10'); await pg.wait_for_timeout(300)
        sp=await E("""(id => { const e = folio.P.pages[0].elements.find(x => x.id === id), g = %s(e), c = g.size;
          const v = [...g.d.matchAll(/(-?[\\d.]+) (-?[\\d.]+)/g)].map(m => [+m[1], +m[2]]); const rad = v.map(p => Math.hypot((p[0] - c.cx) / c.rx, (p[1] - c.cy) / c.ry)); return { n: v.length, inner: Math.min(...rad), outer: Math.max(...rad) }; })"""%GEO,bid)
        ok(sp['n']==20 and abs(sp['inner']-.76)<.01,'Spikes sets the number of points (10 spikes, 20 corners) and the inner radius is the usual 76%%: %s'%sp)
        await pg.fill('#inspector input[aria-label="Inner radius %"]','50'); await pg.wait_for_timeout(300)
        sp=await E("""(id => { const e = folio.P.pages[0].elements.find(x => x.id === id), g = %s(e), c = g.size;
          const v = [...g.d.matchAll(/(-?[\\d.]+) (-?[\\d.]+)/g)].map(m => [+m[1], +m[2]]); return Math.min(...v.map(p => Math.hypot((p[0] - c.cx) / c.rx, (p[1] - c.cy) / c.ry))); })"""%GEO,bid)
        ok(abs(sp-.5)<.01,'Inner radius 50%% makes the spikes deeper: %.3f'%sp)
        await pg.select_option('#inspector select[aria-label=Balloon]','speech'); await pg.wait_for_timeout(300)

        # ================= tail width and curve
        def tailpts(d):
            """(p2, p1, c1, tip) read out of a speech balloon's outline: M p2 A … p1 Q c1 tip Q c2 p2 Z"""
            m=re.match(r'M([\d. -]+)A[\d. ]+ 0 1 1 ([\d. -]+)Q([\d. -]+)Q([\d. -]+)Z',d)
            if not m: return None
            p2,p1,q1=[[float(v) for v in m.group(i).split()] for i in (1,2,3)]
            return p2,p1,q1[:2],q1[2:]
        d0=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid); tp0=tailpts(d0)
        ok(tp0 is not None,'a speech balloon\'s outline reads as an oval arc plus a two-sided curved tail')
        base0=math.dist(tp0[0],tp0[1])
        await pg.fill('#inspector input[aria-label="Tail width %"]','200'); await pg.wait_for_timeout(300)
        d1=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid); tp1=tailpts(d1)
        ok(math.dist(tp1[0],tp1[1])>base0*1.7,'Tail width 200%% makes the tail roughly twice as wide where it joins the body: %.0f -> %.0f'%(base0,math.dist(tp1[0],tp1[1])))
        await pg.fill('#inspector input[aria-label="Tail width %"]','100'); await pg.fill('#inspector input[aria-label="Tail curve %"]','0'); await pg.wait_for_timeout(300)
        d2=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid); p2_,p1_,c1_,tip_=tailpts(d2)
        ok(abs(c1_[0]-(p1_[0]+tip_[0])/2)<.1 and abs(c1_[1]-(p1_[1]+tip_[1])/2)<.1,'Tail curve 0% draws the tail with straight sides (control point halfway along)')
        await pg.fill('#inspector input[aria-label="Tail curve %"]','-30'); await pg.wait_for_timeout(300)
        d3=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid); p2_,p1_,c1_,tip_=tailpts(d3)
        mid_=[(p1_[0]+tip_[0])/2,(p1_[1]+tip_[1])/2]
        d_default=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); folio.mutate(() => { e.balloon.bend = .16; }); return %s(e).d; })"%GEO,bid); p2_,p1_,c1d,tip_=tailpts(d_default)
        mid_d=[(p1_[0]+tip_[0])/2,(p1_[1]+tip_[1])/2]
        ok(math.dist(c1_,mid_)>10 and (c1_[0]-mid_[0])*(c1d[0]-mid_d[0])+(c1_[1]-mid_[1])*(c1d[1]-mid_d[1])<0,'a negative curve bends it the opposite way to the usual swoosh')
        await pg.fill('#inspector input[aria-label="Tail curve %"]','16'); await pg.wait_for_timeout(200)

        # ================= rounded caption box, electric, wobbly
        await pg.select_option('#inspector select[aria-label=Balloon]','caption'); await pg.wait_for_timeout(300)
        ok('A' not in re.sub(r'[^A-Za-z]','',await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid)),'a caption box starts with square corners')
        await pg.fill('#inspector input[aria-label="Corner radius"]','40'); await pg.wait_for_timeout(300)
        dc=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid)
        ok(dc.count('A40 40 0 0 1')==4 and 'Q' not in dc,'Corner radius rounds all four corners')
        await pg.select_option('#inspector select[aria-label=Balloon]','radio'); await pg.wait_for_timeout(300)
        dr=await E("(id => { const g = %s(folio.P.pages[0].elements.find(x => x.id === id)); return [g.d, g.tip]; })"%GEO,bid)
        ok(dr[0].count('L')==6 and 'Q' not in dr[0] and dr[0].count('A')==1 and dr[1] is not None,'Electric is an oval with a zigzag bolt for a tail (and the tail handle): %s'%dr[0][:60])
        await pg.select_option('#inspector select[aria-label=Balloon]','wavy'); await pg.wait_for_timeout(300)
        dw=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid)
        ok(dw.count('L')>40 and 'A' not in dw and dw.count('Q')==2,'Wobbly is a rippling outline with the usual curved tail')
        await pg.uncheck('#inspector label:has-text("Tail") input[type=checkbox]'); await pg.wait_for_timeout(300)
        dw=await E("(id => %s(folio.P.pages[0].elements.find(x => x.id === id)).d)"%GEO,bid)
        ok(dw.count('L')>40 and dw.endswith('Z') and 'Q' not in dw,'and with no tail it is a closed ripple')
        await pg.check('#inspector label:has-text("Tail") input[type=checkbox]'); await pg.select_option('#inspector select[aria-label=Balloon]','speech'); await pg.wait_for_timeout(300)

        # ================= the Insert tab has them, and they insert
        ok(await pg.locator('[data-insert=balloon-radio]').count()==1 and await pg.locator('[data-insert=balloon-wavy]').count()==1,'Electric and Wobbly are in the Comics tab')
        await pg.click('[data-insert=balloon-radio]'); await pg.wait_for_timeout(300); await K('Escape'); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.at(-1).balloon.kind")=='radio','and click-inserting one makes it')
        await E("folio.undo()"); await pg.wait_for_timeout(200)

        # ================= files from other people
        bad=await E("""(() => { const c = cleanElement({ type: 'text', x: 0, y: 0, w: 300, h: 100, rot: 0, text: 'hello world', size: 40, leading: 48, font: '@body', color: '@key',
            flipX: 'yes', balloon: { kind: 'wavy', fill: '#fff', stroke: '#000', strokeW: 6, spikes: 'x', inner: {}, tailW: 'abc', bend: null, radius: -5, padX: 30, padY: 20, tx: 1e9, ty: -1e9 } });
          const out = []; for (const kind of ['speech', 'whisper', 'thought', 'shout', 'caption', 'radio', 'wavy', '__proto__', 'toString']) { c.balloon.kind = kind; for (const tail of [undefined, true, false]) { if (tail === undefined) delete c.balloon.tail; else c.balloon.tail = tail;
            const g = balloonGeo(c, layoutText(c, folio.P.pages[0])); out.push(!/NaN|Infinity/.test(g.d + JSON.stringify(g.bounds) + JSON.stringify(g.size))); } }
          const im = cleanElement({ type: 'image', x: 0, y: 0, w: 10, h: 10, rot: 0, flipX: 'yes', flipY: true }), tx = cleanElement({ type: 'text', x: 0, y: 0, w: 10, h: 10, rot: 0, flipX: true });
          return { all: out.every(Boolean), n: out.length, flip: c.flipX, imX: im.flipX, imY: im.flipY, txX: tx.flipX }; })()""")
        ok(bad['all'] and bad['n']==27,'odd balloon values (words for numbers, huge tips, made-up kinds) never break the drawing: %s'%bad)
        ok(bad['flip'] is None and bad['imX'] is None and bad['imY']==True and bad['txX'] is None,'a flip only counts when it is a real "true" on a picture, vector or shape')

        # ================= it all survives saving and reopening
        await E("(id => { folio.mutate(() => { const e = folio.P.pages[0].elements.find(x => x.id === id); e.flipX = true; e.ox = 25; }); })",iid); await E("folio.saveNow()"); await pg.wait_for_timeout(400)
        await pg.reload(); await pg.wait_for_timeout(1800)
        if await pg.locator('#home').count(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        ok(await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return [e.flipX, e.ox]; })",iid)==[True,25],'a flipped picture is still flipped after closing and reopening')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
