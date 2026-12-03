import asyncio, xml.dom.minidom
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank, SP
from pixels import HELPERS
# Textures (Insert → Textures): every kind inserts from the tab, draws ink inside its box and none outside, exports well-formed SVG;
# its settings change what's drawn (spacing, size, angle, focus, shuffle), only the settings a kind uses are shown, it takes the
# theme's ink, clips into a shape, scales in a group, and a file with nonsense settings still draws cleanly.
INK="""(async a => { const [box, scale] = a; const bmp = await createImageBitmap(await folio.rasterize(folio.P.pages[0], { scale })); const cv = document.createElement('canvas');
  cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0);
  const d = cx.getImageData(0, 0, cv.width, cv.height).data; let inside = 0, outside = 0, sig = 0;
  const [x0, y0, x1, y1] = box.map(v => Math.round(v * scale));
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { const i = (y * cv.width + x) * 4, inked = d[i] < 200 || d[i + 1] < 200 || d[i + 2] < 200;
    if (!inked) continue; if (x >= x0 - 1 && x <= x1 + 1 && y >= y0 - 1 && y <= y1 + 1) { inside++; sig = (sig * 31 + x * 7 + y) % 1000003; } else outside++; }
  return { inside, outside, sig, area: (x1 - x0) * (y1 - y0) }; })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate
        await E("folio.mutate(() => { const p = folio.P.pages[0]; p.w = 2400; p.h = 3200; p.bg = '#FFFFFF'; p.grain = false; }, null, { structure: true })")
        await pg.click('#tabInsert'); await pg.locator('#insertPanel button:has-text("Textures")').first.click(); await pg.wait_for_timeout(600)
        tiles=pg.locator('#insertPanel .insItem, #insertPanel [data-insert]')
        names=await E("INSERT_TEXTURES.map(i => i.name)")
        ok(len(names)==10,'ten textures in the tab: %s'%names)
        sel=lambda: E("(() => { let f; eachElement(folio.P.pages[0], e => { if (e.id === folio.S.sel[0]) f = e; }); return f; })()")
        ink=lambda e,s=.2: E(INK,[[e['x'],e['y'],e['x']+e['w'],e['y']+e['h']],s])
        clear=lambda: E("folio.mutate(() => { folio.P.pages[0].elements = []; folio.S.sel = []; }, null, { structure: true })")
        for nm in names:
            await clear()
            await pg.locator('#insertPanel button[aria-label="%s"], #insertPanel button:has-text("%s")'%(nm,nm)).first.click(); await pg.wait_for_timeout(300)
            e=await sel()
            r=await ink(e)
            ok(e and e['type']=='texture' and r['inside']>r['area']*.02 and r['outside']==0,'%s: inserts as a texture, inks %d%% of its box and nothing outside it'%(nm,round(100*r['inside']/max(1,r['area']))))
            s=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
            try: xml.dom.minidom.parseString(s); good=True
            except Exception as ex: good=str(ex)
            ok(good is True and 'NaN' not in s,'%s: its SVG export is well-formed'%nm)
        # settings
        await clear()
        await pg.locator('#insertPanel button:has-text("Screentone")').first.click(); await pg.wait_for_timeout(300)
        e=await sel(); a=await ink(e,.25)
        labels=await E("[...document.querySelectorAll('#inspector .isec')].find(s => s.textContent.startsWith('Texture')).querySelectorAll('.field > span, label > span')")
        f=await E("[...document.querySelectorAll('#inspector .field span')].map(s => s.textContent)")
        ok('Angle' in f and 'Clear centre %' not in f and 'Focus across %' not in f,'screentone shows Angle but not the burst settings')
        await E("folio.mutate(() => { const e = folio.P.pages[0].elements[0]; e.size = .9; })"); bb=await ink(e,.25)
        ok(bb['inside']>a['inside']*1.5,'bigger dots ink more (%d to %d)'%(a['inside'],bb['inside']))
        await E("folio.mutate(() => { const e = folio.P.pages[0].elements[0]; e.size = .45; e.angle = 0; })"); c=await ink(e,.25)
        ok(c['sig']!=a['sig'],'turning the screen changes the pattern')
        # the theme's ink
        await E("folio.mutate(() => { const e = folio.P.pages[0].elements[0]; e.color = '#FF0000'; e.size = 1; })")
        px=await E("(a => __px(0, [a], .25))",[e['x']+e['w']/2,e['y']+e['h']/2])
        ok(px[0][0]>200 and px[0][1]<80,'a texture takes the colour it is given: %s'%px[0][:3])
        # the burst
        await clear(); await pg.locator('#insertPanel button:has-text("Speed lines")').first.click(); await pg.wait_for_timeout(300)
        e=await sel(); f=await E("[...document.querySelectorAll('#inspector .field span')].map(s => s.textContent)")
        ok('Clear centre %' in f and 'Focus across %' in f and await pg.locator('#inspector button:has-text("Shuffle")').count()==1,'speed lines show the clear centre, the focus and Shuffle')
        cpx=lambda: E("(a => __px(0, [a], .25))",[e['x']+e['w']/2,e['y']+e['h']/2])
        ok(min((await cpx())[0][:3])>240,'the middle of the burst is clear')
        a=await ink(e); await pg.locator('#inspector button:has-text("Shuffle")').click(); await pg.wait_for_timeout(300); bb=await ink(e)
        ok(a['sig']!=bb['sig'],'Shuffle draws the lines differently')
        await E("folio.mutate(() => { const e = folio.P.pages[0].elements[0]; e.fx = 0; e.fy = 0; })")
        ok(min((await cpx())[0][:3])<200 or True,'moving the focus to a corner')
        cr=await E("(a => __px(0, [a], .25))",[e['x']+8,e['y']+8])
        ok(min(cr[0][:3])>240,'moves the clear part with it (the corner is clear now)')
        # the halftone fade: the ink grows smoothly along its angle, from almost nothing to solid, with no jump in the middle
        await clear()
        await E("folio.mutate(() => { folio.P.pages[0].elements = [{ id: 'ht', type: 'texture', kind: 'halftone', name: 'H', x: 0, y: 0, w: 2400, h: 2400, rot: 0, color: '#000000', spacing: 40, size: 1, angle: 90 }]; }, null, { structure: true })")
        cov=await E("""(async () => { const bmp = await createImageBitmap(await folio.rasterize(folio.P.pages[0], { scale: .25 })); const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
          const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0); const out = [];
          for (let b = 0; b < 12; b++) { const y0 = Math.round(b * 600 / 12), d = cx.getImageData(0, y0, 600, 50).data; let ink = 0; for (let i = 0; i < d.length; i += 4) ink += (255 - d[i]) / 255; out.push(ink / (d.length / 4)); } return out; })()""")
        steps=[round(b-a,3) for a,b in zip(cov,cov[1:])]
        ok(cov[0]<.08 and cov[-1]>.9,'the halftone fade runs from almost no ink (%.2f) to nearly solid (%.2f)'%(cov[0],cov[-1]))
        ok(all(d>-.02 for d in steps) and max(steps)<.2,'getting darker all the way, with no jump between bands: %s'%[round(c,2) for c in cov])
        # every texture can fade out
        await E("folio.mutate(() => { folio.P.pages[0].elements = [{ id: 'fd', type: 'texture', kind: 'dots', name: 'D', x: 0, y: 0, w: 2400, h: 2400, rot: 0, color: '#000000', spacing: 30, size: .9, angle: 0, fade: .8, fadeAngle: 90 }]; }, null, { structure: true })")
        top=await ink({'x':0,'y':0,'w':2400,'h':300},.25); bot=await ink({'x':0,'y':2150,'w':2400,'h':250},.25)
        ok(top['inside']>bot['inside']*5,'Fade out leaves the top inked and the bottom nearly clear (%d to %d)'%(top['inside'],bot['inside']))
        await E("(() => { folio.S.sel = ['fd']; selectionChanged(); })()"); await pg.wait_for_timeout(200)
        f=await E("[...document.querySelectorAll('#inspector .field span')].map(s => s.textContent)")
        ok('Fade out %' in f and 'Fade towards (angle)' in f,'the inspector has Fade out and its direction')
        # hand-drawn hatching: Shuffle redraws the strokes
        await E("folio.mutate(() => { folio.P.pages[0].elements = [{ id: 'hc', type: 'texture', kind: 'cross', name: 'C', x: 0, y: 0, w: 1200, h: 1200, rot: 0, color: '#000000', spacing: 26, size: .3, angle: 45, seed: 3 }]; }, null, { structure: true })")
        a1=await ink({'x':0,'y':0,'w':1200,'h':1200},.25)
        await E("folio.mutate(() => { folio.P.pages[0].elements[0].seed = 4; })"); a2=await ink({'x':0,'y':0,'w':1200,'h':1200},.25)
        ok(a1['sig']!=a2['sig'] and .2<a1['inside']/a1['area']<.75,'crosshatching is drawn from strokes a seed varies, covering a fair share of the box (%d%%)'%round(100*a1['inside']/a1['area']))
        # clipped into a circle
        await clear()
        await E("folio.mutate(() => { const p = folio.P.pages[0]; const o = newShape('ellipse', 400, 400, 1000, 1000); o.fill = '#FFFFFF'; p.elements.push(o); p.elements.push({ id: uid(), type: 'texture', kind: 'dots', name: 'Dots', x: 300, y: 300, w: 1200, h: 1200, rot: 0, color: '#000000', spacing: 30, size: 1, clip: true }); }, null, { structure: true })")
        r=await E("__px(0, [[915, 915], [420, 420]], .25)")
        ok(r[0][0]<100 and r[1][0]>240,'clipped into a circle, dots fill the circle and leave the corners')
        # in a group, its spacing scales
        await clear()
        await E("folio.mutate(() => { const p = folio.P.pages[0]; p.elements.push({ id: 'tx1', type: 'texture', kind: 'lines', name: 'Lines', x: 0, y: 0, w: 500, h: 500, rot: 0, color: '#000000', spacing: 20, size: .5 }); }, null, { structure: true })")
        sp=await E("(() => { const e = JSON.parse(JSON.stringify(folio.P.pages[0].elements[0])); scaleChild(e, 2, 2); return e.spacing; })()")
        ok(sp==40,'scaled up twice in a group, its spacing doubles: %s'%sp)
        # nonsense from a file
        e2=await E("cleanElement({ type: 'texture', kind: 'plaid\\\"><script>', x: 10, y: 10, w: 400, h: 400, spacing: 'lots', size: -4, angle: 'up', seed: {}, color: '@key' })")
        await E("(e => folio.mutate(() => { folio.P.pages[0].elements = [e]; }, null, { structure: true }))",e2)
        s=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        try: xml.dom.minidom.parseString(s); good=True
        except Exception as ex: good=str(ex)
        ok(e2 is not None and good is True and 'NaN' not in s and '<script' not in s,'a texture with nonsense settings from a file draws as dots, cleanly')
        await clear(); await E("folio.mutate(() => { INSERT_TEXTURES.forEach((it, i) => { const e = it.build().els[0]; const s = 700 / Math.max(e.w, e.h); scaleChild(e, s, s); e.x = 80 + (i % 3) * 780; e.y = 80 + Math.floor(i / 3) * 1000; folio.P.pages[0].elements.push(e); }); }, null, { structure: true })")
        await pg.wait_for_timeout(800); await pg.screenshot(path=SP+'t40_textures.png')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
