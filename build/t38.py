import asyncio, re, io
import xml.dom.minidom
from PIL import Image
from playwright.async_api import async_playwright
from harness import ok, watch, finish, open_blank, SP
from pixels import HELPERS, near
# Blend modes and clipping masks: every blend mode name, chosen in the inspector, on real pixels through the export pipeline and in
# the editing view; clipping a picture to the layer below (Ctrl+Alt+G, the inspector tick, the right-click menu, Alt+click in Layers),
# into a shape whichever was on top, into the letters of a title, with a blend mode of its own, inside a group; a hidden base hiding
# what's clipped to it; one copy of the picture in the export; undo, reload, and a hostile file.
PAL=('red','blue','green','white','yellow','cyan','magenta','black')
MAKE_LR="""(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 400; const x = c.getContext('2d');
  x.fillStyle = '#FF0000'; x.fillRect(0, 0, 200, 400); x.fillStyle = '#0000FF'; x.fillRect(200, 0, 200, 400);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'lr' }); return a.id; })"""
ADD="""(o => { let e; if (o.type === 'image') e = newImage(o.x, o.y, o.w, o.h, { asset: o.asset, name: o.name });
  else if (o.type === 'text') e = newText(o.x, o.y, { text: o.text, size: o.size, leading: o.size, w: o.w, color: o.fill, font: 'Arial, sans-serif', weight: 900, name: o.name });
  else if (o.type === 'path') e = { id: uid(), type: 'path', kind: o.kind || 'star', name: o.name, x: o.x, y: o.y, w: o.w, h: o.h, rot: 0, fill: o.fill, stroke: 'none', strokeW: 0 };
  else { e = newShape(o.type, o.x, o.y, o.w, o.h); e.fill = o.fill; e.name = o.name; }
  folio.mutate(() => { folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }, null, { structure: true }); return e.id; })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; K=pg.keyboard.press
        await E("folio.mutate(() => { const p = folio.P.pages[0]; p.w = 2400; p.h = 3000; p.bg = '#FFFFFF'; p.grain = false; }, null, { structure: true })"); await pg.wait_for_timeout(300)
        add=lambda **o: E(ADD,o)
        el=lambda i: E("(id => { let f; eachElement(folio.P.pages[0], e => { if (e.id === id) f = e; }); return f; })",i)
        sel=lambda ids: E("(ids => { folio.S.sel = ids; selectionChanged(); })",ids)
        px=lambda pts: E("(a) => __px(0, a, .25)",pts)
        async def look(pts): return [near(v,PAL) for v in await px(pts)]
        async def screen(pts):   # the editing view itself, read off a real screenshot
            img=Image.open(io.BytesIO(await pg.screenshot())).convert('RGB'); out=[]
            for x,y in pts:
                sx,sy=await E("(a) => __scr(a[0], a[1])",[x,y]); out.append(near(list(img.getpixel((int(sx),int(sy))))+[255],PAL))
            return out
        async def svg_ok():
            s=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
            try: xml.dom.minidom.parseString(s); good=True
            except Exception as ex: good=str(ex)
            return s,good

        # ================= blend modes
        await E("folio.S.zoom = .2; folio.changed({ all: true })")
        y=await add(type='rect',x=200,y=200,w=800,h=800,fill='#FFFF00',name='Yellow')
        c=await add(type='rect',x=600,y=600,w=800,h=800,fill='#00FFFF',name='Cyan'); await pg.wait_for_timeout(300)
        OV,CY=[800,800],[1200,1200]
        ok(await look([OV,CY])==['cyan','cyan'],'two squares, cyan over yellow: Normal shows cyan where they overlap')
        sl=pg.locator('#inspector select[aria-label="Blend mode"]')
        ok(await sl.count()==1,'the inspector has a Blend mode menu under Opacity')
        groups=await E("[...document.querySelectorAll('#inspector select[aria-label=\"Blend mode\"] optgroup')].map(g => g.label + ':' + g.children.length)")
        ok(groups==['Normal:1','Darken:3','Lighten:3','Contrast:3','Inversion:2','Colour:4'],'its sixteen modes are grouped as in Photoshop: %s'%groups)
        await sl.select_option('multiply'); await pg.wait_for_timeout(300)
        ok(await look([OV,CY])==['green','cyan'],'Multiply: cyan over yellow makes green, and over white paper it stays cyan')
        ok((await el(c)).get('blend')=='multiply','the element keeps blend: multiply')
        ok(await E("(id => getComputedStyle(document.querySelector('#stage [data-id=\"' + id + '\"]')).mixBlendMode)",c)=='multiply','the editing view blends it too')
        ok(await screen([OV,CY])==['green','cyan'],'and on screen the overlap is green')
        await sl.select_option('screen'); await pg.wait_for_timeout(300)
        ok(await look([OV,CY])==['white','white'],'Screen: cyan over yellow makes white (and over white paper, white)')
        await sl.select_option('difference'); await pg.wait_for_timeout(300)
        ok(await look([OV])==['magenta'],'Difference: cyan against yellow makes magenta')
        await K('Control+z'); await pg.wait_for_timeout(300)
        ok((await el(c)).get('blend')=='screen' and await sl.input_value()=='screen','undo goes back one mode, and the menu follows')
        s,good=await svg_ok()
        ok(good is True and 'style="mix-blend-mode:screen"' in s,'the SVG export is well-formed and carries mix-blend-mode (which Inkscape reads): %s'%good)
        await sl.select_option('normal'); await pg.wait_for_timeout(300)
        ok('blend' not in await E("(id => Object.keys(folio.P.pages[0].elements.find(e => e.id === id)))",c),'Normal removes the setting altogether')
        await sel([y,c]); await pg.wait_for_timeout(200)
        await sl.select_option('multiply'); await pg.wait_for_timeout(200)
        ok((await el(y)).get('blend')=='multiply' and (await el(c)).get('blend')=='multiply','with two selected, the menu sets both')
        await E("(id => folio.mutate(() => { delete folio.P.pages[0].elements.find(e => e.id === id).blend; }))",y); await sel([y,c]); await pg.wait_for_timeout(200)
        ok(await sl.input_value()=='mixed' and await E("document.querySelector('#inspector select[aria-label=\"Blend mode\"]').selectedOptions[0].textContent")=='Mixed','different modes read as Mixed')
        # a blend mode inside a group still reaches the page beneath
        await E("folio.S.sel = [%r]; selectionChanged()"%c); await K('Control+Shift+]')
        await E("(a => { folio.S.sel = a; selectionChanged(); })",[c]); await sl.select_option('multiply')
        cc=await add(type='rect',x=1500,y=600,w=200,h=200,fill='#000000',name='Dot')
        await sel([c,cc]); await K('Control+g'); await pg.wait_for_timeout(300)
        ok(await look([OV,CY])==['green','cyan'],'grouped, the multiplied square still blends with the yellow one outside the group')
        await K('Control+Shift+g'); await pg.wait_for_timeout(200)
        await E("folio.mutate(() => { folio.P.pages[0].elements = []; folio.S.sel = []; }, null, { structure: true })"); await pg.wait_for_timeout(200)

        # ================= clipping a picture to the layer below
        aid=await E(MAKE_LR+"()")
        ov=await add(type='ellipse',x=1300,y=1300,w=800,h=800,fill='#000000',name='Circle')
        im=await add(type='image',x=1200,y=1200,w=1000,h=1000,asset=aid,name='Picture'); await pg.wait_for_timeout(300)
        IN_L,IN_R,CORNER=[1500,1700],[1900,1700],[1240,1240]
        ok(await look([IN_L,IN_R,CORNER])==['red','blue','red'],'a picture over a black circle covers its whole box')
        ok(await pg.locator('#inspector label.check:has-text("Clip to the layer below")').count()==1,'the picture has a "Clip to the layer below" tick')
        await K('Control+Alt+g'); await pg.wait_for_timeout(300)
        ok((await el(im)).get('clip') is True,'Ctrl+Alt+G clips it (clip: true)')
        ok(await look([IN_L,IN_R,CORNER])==['red','blue','white'],'clipped, the picture shows only inside the circle: its corner is paper again')
        ok(await screen([IN_L,IN_R,CORNER])==['red','blue','white'],'the editing view clips it the same way')
        ok(await pg.locator('#inspector input[type=checkbox]:near(:text("Clip to the layer below"))').first.is_checked() and await pg.locator('#inspector .note:has-text("Shows only inside Circle")').count()==1,'the tick is on, and the inspector says what it shows inside')
        rows=await E("[...document.querySelectorAll('#layersList .lrow')].map(r => r.className)")
        ok('clipped' in rows[0] and 'clipbase' in rows[1],'Layers indents the clipped picture and underlines the circle: %s'%rows)
        s,good=await svg_ok()
        ok(good is True and '<mask' in s and '<use' in s and s.count('<image xlink:href="data:')==1,'the export is well-formed, masks with a <use> of the circle, and holds the picture only once')
        # the base moves: so does the window
        await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(e => e.id === id).x = 1000; }))",ov); await pg.wait_for_timeout(300)
        ok(await look([[1250,1700],[2000,1700]])==['red','white'],'moving the circle moves the window onto the picture')
        await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(e => e.id === id).x = 1300; }))",ov)
        # hiding the base hides what's clipped to it
        await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(e => e.id === id).hidden = true; }))",ov); await pg.wait_for_timeout(300)
        ok(await look([IN_L,IN_R])==['white','white'],'hiding the circle hides the picture clipped to it, as in Photoshop')
        await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(e => e.id === id).hidden = false; }))",ov)
        # the base's own opacity carries through
        await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(e => e.id === id).opacity = .5; }))",ov); await pg.wait_for_timeout(300)
        v=(await px([IN_L]))[0]
        ok(175<v[0]<210 and 45<v[1]<85 and abs(v[1]-v[2])<6,'at half opacity the circle lets half the picture through, over the half-grey circle (%s)'%v[:3])
        await E("(id => folio.mutate(() => { delete folio.P.pages[0].elements.find(e => e.id === id).opacity; }))",ov)
        # release, from the right-click menu
        await sel([im]); await pg.wait_for_timeout(200)
        x,yy=await E("__scr(1700, 1700)"); await pg.mouse.click(x,yy,button='right'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.menu-pop >> text=Release clipping mask').count()==1,'the right-click menu offers "Release clipping mask"')
        await pg.locator('.menu-pop >> text=Release clipping mask').click(); await pg.wait_for_timeout(300)
        ok('clip' not in await E("(id => Object.keys(folio.P.pages[0].elements.find(e => e.id === id)))",im) and await look([CORNER])==['red'],'released, the whole picture shows again and the setting is gone')
        await K('Control+z'); await pg.wait_for_timeout(300)
        ok((await el(im)).get('clip') is True,'undo clips it again')
        # Alt+click in Layers
        await pg.click('#tabLayers'); await pg.wait_for_timeout(200)
        await pg.locator('#layersList .lrow').nth(0).click(modifiers=['Alt']); await pg.wait_for_timeout(300)
        ok((await el(im)).get('clip') is None,'Alt+click on its row in Layers releases it')
        await pg.locator('#layersList .lrow').nth(0).click(modifiers=['Alt']); await pg.wait_for_timeout(300)
        ok((await el(im)).get('clip') is True,'and Alt+click again clips it')
        # the bottom layer has nothing to clip to
        await sel([ov]); await pg.wait_for_timeout(200)
        ok(await pg.locator('#inspector label.check:has-text("Clip to the layer below")').count()==0,'the bottom layer has no clip tick')
        await K('Control+Alt+g'); await pg.wait_for_timeout(200)
        ok('clip' not in await E("(id => Object.keys(folio.P.pages[0].elements.find(e => e.id === id)))",ov) and 'nothing below' in await E("document.getElementById('toast').textContent"),'Ctrl+Alt+G on it says there is nothing below to clip to')
        # a duplicate of a clipped picture stays in the same mask
        await sel([im]); await K('Control+d'); await pg.wait_for_timeout(300)
        d=await E("folio.S.sel[0]")
        ok((await el(d)).get('clip') is True and await E("(id => { const L = folio.P.pages[0].elements; return clipBaseIndex(L, L.findIndex(e => e.id === id)); })",d)==0,'a duplicate of the clipped picture is clipped to the same circle')
        await K('Delete')
        # reload keeps it all
        await E("folio.saveNow && folio.saveNow()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_timeout(2000)
        await E(HELPERS)
        ok((await el(im) or {}).get('clip') is True and await look([CORNER])==['white'],'after a reload the picture is still clipped')

        # ================= into a shape, whichever was on top
        await E("folio.mutate(() => { folio.P.pages[0].elements = []; folio.S.sel = []; }, null, { structure: true })")
        im=await add(type='image',x=200,y=200,w=1000,h=1000,asset=aid,name='Picture')
        st=await add(type='path',kind='star',x=200,y=200,w=1000,h=1000,fill='#000000',name='Star'); await pg.wait_for_timeout(200)
        await sel([im,st]); await K('Control+Alt+g'); await pg.wait_for_timeout(300)
        order=await E("folio.P.pages[0].elements.map(e => e.name + (e.clip ? '*' : ''))")
        ok(order==['Star','Picture*'],'with both selected, Ctrl+Alt+G puts the picture inside the star, moving it above: %s'%order)
        ok(await look([[600,700],[800,700],[230,230],[230,1150]])==['red','blue','white','white'],'the picture shows through the star only, its corners are paper')
        # a clipped layer with its own blend mode (the picture hidden for this)
        await E("(a => folio.mutate(() => { const L = folio.P.pages[0].elements; L.find(x => x.id === a[0]).fill = '#FFFF00'; L.find(x => x.id === a[1]).hidden = true; }))",[st,im])
        cy=await add(type='rect',x=200,y=200,w=1000,h=1000,fill='#00FFFF',name='Wash')
        await K('Control+Alt+g'); await pg.wait_for_timeout(200)
        ok(await look([[700,700],[230,230]])==['cyan','white'],'a cyan wash clipped to a yellow star is cyan inside it, paper outside')
        await sl.select_option('multiply'); await pg.wait_for_timeout(300)
        ok(await look([[700,700],[230,230]])==['green','white'],'set to Multiply it blends with the star under it: green inside, still paper outside')
        await E("(a => folio.mutate(() => { const L = folio.P.pages[0].elements; L.splice(L.findIndex(x => x.id === a[0]), 1); L.find(x => x.id === a[1]).hidden = false; }))",[cy,im])
        # inside a group: still clipped
        await sel([im,st]); await K('Control+g'); await pg.wait_for_timeout(300)
        ok(await look([[600,700],[230,230]])==['red','white'],'grouped, the picture is still inside the star')
        ok(await E("!!document.querySelector('#stage [mask]') && [...document.querySelectorAll('#stage mask use')].every(u => document.getElementById(u.getAttribute('href').slice(1)))"),'in the editing view the mask points at a star that is really there')
        await K('Control+Shift+g'); await pg.wait_for_timeout(200)

        # ================= into the letters of a title
        await E("folio.mutate(() => { folio.P.pages[0].elements = []; folio.S.sel = []; }, null, { structure: true })")
        t=await add(type='text',x=150,y=200,w=2200,size=700,text='HIT',fill='#000000',name='Title'); await pg.wait_for_timeout(300)
        rows=[400,550,700]
        before=[await E("(y => __row(0, y, .25))",yy) for yy in rows]
        red=await add(type='rect',x=100,y=100,w=2200,h=900,fill='#FF0000',name='Red'); await K('Control+Alt+g'); await pg.wait_for_timeout(300)
        after=[await E("(y => __row(0, y, .25))",yy) for yy in rows]
        agree=tot=inside=0
        for bR,aR in zip(before,after):
            for u,v in zip(bR,aR):
                tot+=1; ink=near(u,PAL)=='black'; inside+=ink
                agree+= (near(v,PAL)=='red')==ink
        ok(inside>50 and agree>=tot*.98,'a red block clipped to the title is red exactly where the letters are (%d of %d pixels agree, %d inside the letters)'%(agree,tot,inside))
        await pg.screenshot(path=SP+'t38_title.png')

        # ================= a file from someone else
        r=await E("""cleanElement({ type: 'rect', x: 0, y: 0, w: 10, h: 10, blend: 'url(javascript:alert(1))', clip: 'yes' })""")
        ok('blend' not in r and 'clip' not in r,'a file with a made-up blend mode and a clip that isn\'t true has both dropped')
        r=await E("""cleanElement({ type: 'group', x: 0, y: 0, w: 10, h: 10, children: [{ type: 'rect', x: 0, y: 0, w: 5, h: 5, blend: 'multiply', clip: true }, { type: 'rect', x: 0, y: 0, w: 5, h: 5, blend: '"><script>' }] })""")
        ok(r['children'][0].get('blend')=='multiply' and r['children'][0].get('clip') is True and 'blend' not in r['children'][1],'inside a group, real settings are kept and a hostile one is dropped')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
