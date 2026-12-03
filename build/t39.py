import asyncio, xml.dom.minidom
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank, SP
from pixels import HELPERS, near
# Drop shadows and outlines on anything but text (one filter round the element: a turned piece's shadow still falls down the page, an
# outline follows a cut-out picture's edge and keeps round corners), and curved text (arch and smile, several lines, the box growing
# with the curve, the inspector control, undo, the export). Real pixels through the export pipeline.
PAL=('red','blue','white','black','yellow','green')
CUT="""(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 400; const x = c.getContext('2d');
  x.fillStyle = '#FF0000'; x.beginPath(); x.arc(200, 200, 150, 0, Math.PI * 2); x.fill();
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'dot' }); return a.id; })"""
# the topmost inked pixel in each of a few columns of the page (page coordinates), through the export pipeline
TOPS="""(async a => { const [xs, scale] = a; const bmp = await createImageBitmap(await folio.rasterize(folio.P.pages[0], { scale })); const cv = document.createElement('canvas');
  cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0);
  const W = Math.round(200 * scale); return xs.map(x => { const d = cx.getImageData(Math.round(x * scale) - W / 2, 0, W, cv.height).data; for (let y = 0; y < cv.height; y++) for (let i = 0; i < W; i++) if (d[(y * W + i) * 4] < 120) return y / scale; return null; }); })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; K=pg.keyboard.press
        await E("folio.mutate(() => { const p = folio.P.pages[0]; p.w = 2400; p.h = 3000; p.bg = '#FFFFFF'; p.grain = false; }, null, { structure: true })")
        upd=lambda i,js: E("(id => folio.mutate(() => { let e; eachElement(folio.P.pages[0], x => { if (x.id === id) e = x; }); %s }))"%js,i)
        look=lambda pts: E("(a) => __px(0, a, .25)",pts)
        async def L(pts): return [near(v,PAL) for v in await look(pts)]
        clear=lambda: E("folio.mutate(() => { folio.P.pages[0].elements = []; folio.S.sel = []; }, null, { structure: true })")

        # ================= outline
        r=await E("__rect(400, 400, 400, 400, '#FF0000')"); await E("(id => { folio.S.sel = [id]; selectionChanged(); })",r); await pg.wait_for_timeout(200)
        ok(await pg.locator('#inspector .isec h3:has-text("Shadow & outline")').count()==1,'a rectangle has a Shadow & outline section')
        await pg.locator('#inspector label.check:has-text("Outline")').click(); await pg.wait_for_timeout(300)
        o=await E("(id => folio.P.pages[0].elements.find(e => e.id === id).outline)",r)
        ok(o and o['color']=='@paper' and o['width']==18,'ticking Outline gives a paper-coloured outline, 18 on a 2400 page: %s'%o)
        await upd(r,"e.outline = { color: '#000000', width: 40 };"); await pg.wait_for_timeout(300)
        ok(await L([[385,600],[600,385],[340,600],[600,600]])==['black','black','white','red'],'a 40 px black outline sits round the square, and stops where it should')
        a=[near(v,PAL) for v in await E("(a) => __px(0, a, 1)",[[380,380],[366,366]])]
        ok(a==['black','white'],'its corners are round: 28 px out on the diagonal is inside it, 48 is not, though both are within 40 on each axis: %s'%a)
        # ================= drop shadow
        await upd(r,"delete e.outline; e.shadow = { dx: 60, dy: 60, blur: 0, color: '#0000FF', opacity: 1 };"); await pg.wait_for_timeout(300)
        ok(await L([[830,830],[600,600],[450,830],[830,450]])==['blue','red','white','white'],'a hard blue shadow 60 px down and right')
        await K('Control+z'); await pg.wait_for_timeout(200); await K('Control+Shift+z'); await pg.wait_for_timeout(200)
        ok((await E("(id => folio.P.pages[0].elements.find(e => e.id === id).shadow)",r) or {}).get('dx')==60,'undo and redo')
        # a turned square: the shadow still falls straight down the page
        await upd(r,"e.rot = 45; e.shadow = { dx: 0, dy: 120, blur: 0, color: '#0000FF', opacity: 1 };"); await pg.wait_for_timeout(300)
        c=await E("(id => { const e = folio.P.pages[0].elements.find(x => x.id === id); return toWorld(e, e.w / 2, e.h / 2); })",r)
        hd=400*2**.5/2
        ok(await L([[c[0],c[1]+hd+60],[c[0]+hd+60,c[1]]])==['blue','white'],'turned 45°, its shadow falls straight down the page, not along the turn')
        # a soft shadow fades
        await upd(r,"e.rot = 0; e.x = 400; e.y = 400; e.shadow = { dx: 0, dy: 0, blur: 30, color: '#000000', opacity: 1 };"); await pg.wait_for_timeout(300)
        a,bb=await look([[820,600],[880,600]])
        ok(60<a[0]<230 and bb[0]>240,'a soft shadow fades out beyond the edge (%d near, %d further)'%(a[0],bb[0]))
        await clear()

        # ================= a cut-out picture: the outline follows its edge
        aid=await E(CUT+"()")
        im=await E("(id => { const e = newImage(1200, 400, 800, 800, { asset: id, fit: 'contain' }); folio.mutate(() => { folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }, null, { structure: true }); return e.id; })",aid); await pg.wait_for_timeout(300)
        await upd(im,"e.outline = { color: '#000000', width: 30 };"); await pg.wait_for_timeout(300)
        # circle: centre 1600,800, radius 300
        ok(await L([[1600,800],[1600+315,800],[1600+345,800],[1230,430]])==['red','black','white','white'],'round a cut-out circle the outline is a ring, and the empty corners of the picture stay empty')
        s=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        try: xml.dom.minidom.parseString(s); good=True
        except Exception as ex: good=str(ex)
        ok(good is True and '_fx_' in s and 'NaN' not in s,'the SVG export is well-formed with the outline filter in it: %s'%good)
        # a group casts one shadow; scaling it scales the outline
        r2=await E("__rect(400, 1400, 300, 300, '#FFFF00')")
        await E("(a => { folio.S.sel = a; selectionChanged(); })",[im,r2]); await K('Control+g'); await pg.wait_for_timeout(300)
        g=await E("folio.S.sel[0]")
        await upd(g,"e.outline = { color: '#000000', width: 20 };"); await pg.wait_for_timeout(300)
        ok(await L([[390,1550],[1600+315,800]])==['black','black'],'an outline on a group goes round each of its pieces')
        ok(await pg.locator('#inspector .isec h3:has-text("Shadow & outline")').count()==1,'groups have the section too')
        await clear()
        # hostile numbers draw nothing odd
        await E("folio.mutate(() => { const e = newShape('rect', 100, 100, 100, 100); e.shadow = { dx: 'x', dy: null, blur: -5, color: '@key', opacity: 1 }; e.outline = { width: 'wide', color: '#000' }; folio.P.pages[0].elements.push(e); }, null, { structure: true })")
        s=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        ok('NaN' not in s and 'undefined' not in s,'a shadow with nonsense numbers still draws a clean SVG')
        await clear()

        # ================= curved text
        t=await E("__add({ x: 400, y: 600, w: 1600, text: 'CURVED TYPE', size: 200, leading: 200, color: '#000000', font: 'Arial, sans-serif', weight: 900, align: 'center' })"); await pg.wait_for_timeout(300)
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",t); await pg.wait_for_timeout(200)
        XS=[560,1200,1840]
        flat=await E(TOPS,[XS,.25])
        h0=await E("(id => folio.P.pages[0].elements.find(e => e.id === id).h)",t)
        ok(max(flat)-min(flat)<12,'straight, the tops of the letters line up: %s'%flat)
        rng=pg.locator('#inspector .field:has-text("Curve") input[type=range]')
        ok(await rng.count()==1,'text has a Curve control under Fitting')
        await rng.fill('60'); await pg.wait_for_timeout(300)
        up=await E(TOPS,[XS,.25]); h1=await E("(id => folio.P.pages[0].elements.find(e => e.id === id).h)",t)
        ok(up[1] is not None and up[0]-up[1]>60 and up[2]-up[1]>60,'Curve 60 arches it: the middle stands higher than the ends %s'%up)
        ok(h1>h0+60,'and the box grows by the dip (%s to %s)'%(h0,h1))
        await pg.wait_for_timeout(1700); await rng.fill('-60'); await pg.wait_for_timeout(300)
        dn=await E(TOPS,[XS,.25])
        ok(dn[1]-dn[0]>60 and dn[1]-dn[2]>60,'Curve -60 bends it into a smile: the middle sits lower %s'%dn)
        ok(min(dn)>=595,'and nothing climbs above the box (%s)'%dn)
        await E("document.activeElement.blur()"); await K('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("(id => folio.P.pages[0].elements.find(e => e.id === id).arc)",t)==60,'undo goes back to the arch')
        await upd(t,"e.text = 'TWO\\nLINES';"); await pg.wait_for_timeout(300)
        s=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        try: xml.dom.minidom.parseString(s); good=True
        except Exception as ex: good=str(ex)
        ok(good is True and s.count('<textPath')==2,'two lines make two curves, and the export is well-formed: %s'%good)
        await upd(t,"e.text = 'CURVED TYPE'; e.shadow = { dx: 0, dy: 30, blur: 0, color: '#0000FF', opacity: 1 }; e.outline = { color: '#FF0000', width: 6 };"); await pg.wait_for_timeout(300)
        s=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        ok(s.count('<textPath')==2,'the echo and the outline follow the curve as well')
        await pg.screenshot(path=SP+'t39_curve.png')
        await upd(t,"e.arc = 0.4;"); await pg.wait_for_timeout(200)
        ok('<textPath' not in await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })"),'a curve under 1 is straight')
        await upd(t,"e.arc = 60; e.cols = 2;"); await pg.wait_for_timeout(200)
        ok('<textPath' not in await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })"),'text in columns stays straight')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
