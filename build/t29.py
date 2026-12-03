import asyncio, re
from playwright.async_api import async_playwright
from harness import ok, watch, finish, open_blank
# Comic lettering (Phase C2): the Comics insert tab, balloons as a setting on text (growing with their words, five kinds, a tail you
# drag), sound effects, how they follow the theme and the page size, and that nothing in them can be used to smuggle markup in.
BALLOON_PATH=re.compile(r'<g fill="[^"]*" stroke="[^"]*" stroke-width="[\d.]+" stroke-linejoin="round"[^>]*><path d="M')
GEO="(el => { const L = textLayoutFor(el, page()); return balloonGeo(el, L); })"
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await open_blank(b,watched); E=pg.evaluate; K=pg.keyboard.press
        SVG=lambda: E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")

        # ---- the tab
        await pg.click('#tabInsert'); await pg.click('.ipill:text-is("Comics")'); await pg.wait_for_timeout(400)
        names=await E("[...document.querySelectorAll('#insertPanel .itile .iname')].map(n => n.textContent)")
        ok(names==['Speech','Whisper','Thought','Shout','Electric','Wobbly','Caption box','Sound effect','Small noise'],'the Comics tab has seven balloons and two sound effects: %s'%names)
        ok(await E("[...document.querySelectorAll('#insertPanel .itile')].slice(0, 7).every(t => /<path d=\"M[^\"]+\"/.test(t.innerHTML))"),'each balloon\'s preview shows its balloon (tail and all) in the theme\'s colours')
        ok(await E("[...document.querySelectorAll('#insertPanel .itile')].slice(0, 7).every(t => { const r = t.querySelector('svg').viewBox.baseVal; return r.width > 40 && r.height > 40; })"),'and is sized to the balloon, not just its words')

        # ---- inserting one: it opens for typing, and draws once it has words
        await pg.click('[data-insert=balloon-speech]'); await pg.wait_for_timeout(300)
        ok(await E("!!document.querySelector('.quickEdit textarea')"),'a balloon opens for typing straight away')
        await pg.keyboard.type('Did you hear that?'); await K('Escape'); await pg.wait_for_timeout(300)
        el=await E("(() => { const e = folio.P.pages[0].elements.at(-1); return { type: e.type, text: e.text, kind: e.balloon && e.balloon.kind, id: e.id, size: e.size, align: e.align }; })()")
        ok(el['type']=='text' and el['text']=='Did you hear that?' and el['kind']=='speech' and el['align']=='center','it is a text element with a balloon setting: %s'%el)
        svg=await SVG()
        ok(len(BALLOON_PATH.findall(svg))==1 and 'DID YOU HEAR' in svg and 'THAT?' in svg and re.search(r'<path d="M[\d. -]+A[\d. ]+ 0 1 1 [\d. -]+Q',svg) is not None,'in the export it is an outline with an arc body and a curved tail, behind the words')
        await pg.click('[data-insert=balloon-shout]'); await pg.wait_for_timeout(300); await K('Escape'); await pg.wait_for_timeout(200)
        ok(len(BALLOON_PATH.findall(await SVG()))==1,'a balloon still showing its sample text isn\'t exported, any more than other sample text')
        await E("folio.undo(); folio.undo()")   # take the second one away again

        # ---- it grows with its words; the type stays the size it is
        e0=await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.text = 'Hi'; }); const g = %s(e); return [g.bounds.w, g.bounds.h, e.size]; })()"%GEO)
        e1=await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.text = 'Did you hear that? Something is moving in the walls and it sounds close.'; }); const g = %s(e); return [g.bounds.w, g.bounds.h, e.size]; })()"%GEO)
        ok(e1[1]>e0[1]*2 and e1[2]==e0[2]==56,'more words make a taller balloon and the type stays at %s: %s'%(e0[2],[round(e0[1]),round(e1[1])]))
        w0=await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.w = 900; }); const a = textLayoutFor(e, page()).lines.length; folio.mutate(() => { e.w = 300; }); return [a, textLayoutFor(e, page()).lines.length, e.size]; })()")
        ok(w0[1]>w0[0] and w0[2]==56,'a narrower box wraps the same words onto more lines, without changing the type: %s'%w0)
        await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.w = 520; e.text = 'Did you hear that?'; }); })()")
        await pg.wait_for_timeout(300)   # let the page redraw, which is what works out the box's height

        # ---- the tail: where it points, and keeping it outside the body
        g=await E("(() => { const e = folio.P.pages[0].elements.at(-1), g = %s(e); return { tip: g.tip, h: e.h, w: e.w }; })()"%GEO)
        ok(g['tip'] and g['tip'][1]>g['h'] and g['tip'][0]<g['w']/2,'until you move it, the tail hangs below and to the left: %s'%[round(v) for v in g['tip']])
        t=await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.balloon.tx = e.w / 2; e.balloon.ty = e.h / 2; }); const g = %s(e); return g.tip; })()"%GEO)
        ok(t and (t[0]<0 or t[0]>520 or t[1]<0 or t[1]>await E("folio.P.pages[0].elements.at(-1).h")),'a tip dragged into the middle of the balloon is kept outside it, so the tail never disappears: %s'%[round(v) for v in t])
        await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { delete e.balloon.tx; delete e.balloon.ty; }); })()")

        # ---- dragging the tail's handle
        await E("(() => { folio.goPage(0); const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.x = 900; e.y = 1100; }); folio.S.sel = [e.id]; folio.changed({ all: true }); })()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#overlay [data-h=tail]').count()==1,'a balloon with a tail shows a handle on its tip when it is selected')
        z=await E("folio.S.zoom"); before=await E("(() => { const e = folio.P.pages[0].elements.at(-1); return %s(e).tip; })()"%GEO)
        r=await pg.locator('#overlay [data-h=tail]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx+30,cy+20,steps=4); await pg.mouse.move(cx+70,cy+40,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(300)
        after=await E("(() => { const e = folio.P.pages[0].elements.at(-1); return [e.balloon.tx, e.balloon.ty]; })()")
        ok(abs(after[0]-(before[0]+70/z))<2/z and abs(after[1]-(before[1]+40/z))<2/z,'dragging the handle moves the tip with the pointer: %s -> %s'%([round(v) for v in before],[round(v) for v in after]))
        await K('Control+z'); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.at(-1).balloon.tx")is None,'and one undo puts the tail back')
        # turned, the tip still follows the pointer
        await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.rot = 25; }); folio.S.sel = [e.id]; folio.changed({ all: true }); })()"); await pg.wait_for_timeout(300)
        r=await pg.locator('#overlay [data-h=tail]').bounding_box(); cx,cy=r['x']+r['width']/2,r['y']+r['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx+40,cy+10,steps=4); await pg.mouse.move(cx+80,cy+20,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(300)
        r2=await pg.locator('#overlay [data-h=tail]').bounding_box()
        ok(abs((r2['x']+r2['width']/2)-(cx+80))<3 and abs((r2['y']+r2['height']/2)-(cy+20))<3,'on a turned balloon the handle ends up under the pointer too')
        await E("(() => { const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.rot = 0; delete e.balloon.tx; delete e.balloon.ty; }); })()")

        # ---- clicking anywhere on the balloon selects it
        await E("folio.S.sel = []; folio.changed({ all: true })"); await pg.wait_for_timeout(200)
        st=await E("(() => { const r = document.getElementById('stage').getBoundingClientRect(), e = folio.P.pages[0].elements.at(-1), g = %s(e); return [r.left, r.top, e.x, e.y, e.w, e.h, g.bounds.y]; })()"%GEO)
        px,py=st[0]+(st[2]+st[4]/2)*z, st[1]+(st[3]-30)*z        # above the words, still inside the balloon
        await pg.mouse.click(px,py); await pg.wait_for_timeout(200)
        ok(await E("folio.S.sel.length")==1,'clicking the balloon above or beside its words selects it, not just clicking the words')

        # ---- the kinds, from the inspector
        for kind,expect in [('whisper','stroke-dasharray'),('thought','<circle'),('shout',None),('caption',None)]:
            await pg.select_option('#inspector select[aria-label=Balloon]',kind); await pg.wait_for_timeout(250)
            svg=await SVG(); g=await E("(() => { const e = folio.P.pages[0].elements.at(-1); return { kind: e.balloon.kind, tip: %s(e).tip }; })()"%GEO)
            ok(g['kind']==kind and (expect is None or expect in svg),'%s: drawn%s'%(kind,(' with '+expect) if expect else ''))
        ok(g['tip'] is None and await pg.locator('#overlay [data-h=tail]').count()==0,'a caption box has no tail and no handle')
        await pg.select_option('#inspector select[aria-label=Balloon]','speech'); await pg.wait_for_timeout(200)
        ok('stroke-dasharray' not in await SVG(),'a speech balloon\'s line is solid')
        await pg.select_option('#inspector select[aria-label=Balloon]','none'); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.at(-1).balloon")is None and len(BALLOON_PATH.findall(await SVG()))==0,'None takes the balloon away and leaves the words')
        await pg.select_option('#inspector select[aria-label=Balloon]','speech'); await pg.wait_for_timeout(200)
        await pg.uncheck('#inspector label:has-text("Tail") input[type=checkbox]'); await pg.wait_for_timeout(200)
        ok(await E("(() => { const e = folio.P.pages[0].elements.at(-1); return %s(e).tip; })()"%GEO) is None,'a speech balloon can have its tail switched off')
        await pg.check('#inspector label:has-text("Tail") input[type=checkbox]'); await pg.wait_for_timeout(200)

        # ---- it follows the theme, and the page
        await E("setTheme('neon')"); await pg.wait_for_timeout(300)
        svg=await SVG()
        ok('<g fill="#0E0B1A" stroke="#F2F0FF"' in svg,'in Midnight Neon the balloon is paper-coloured with an ink line, and its words stay readable')
        await E("setTheme('studio')"); await pg.wait_for_timeout(200)
        await E("(() => { const sw = addSwatch('#12AB34'); const e = folio.P.pages[0].elements.at(-1); folio.mutate(() => { e.balloon.fill = '$' + sw.id; }); deleteSwatch(sw.id); })()")
        ok(await E("folio.P.pages[0].elements.at(-1).balloon.fill")=='#12AB34','deleting a swatch a balloon uses keeps its colour')
        await E("folio.mutate(() => { folio.P.pages[0].elements.at(-1).balloon.fill = '@paper'; })")
        small=await E("""(() => { folio.mutate(() => { folio.P.pages[0].w = 1080; folio.P.pages[0].h = 1350; }); const e = insertPiece('balloon-speech'); closeQuickEdit(); return [e.size, e.balloon.strokeW, e.balloon.padX, e.w]; })()""")
        ok(abs(small[0]-56*1080/2400)<.3 and abs(small[1]-8*1080/2400)<.6 and abs(small[2]-34*1080/2400)<.8 and abs(small[3]-520*1080/2400)<1,'on a narrower page a balloon is scaled with it, line and padding included: %s'%small)
        sc=await E("""(() => { const c = scaleChild({ type: 'text', x: 10, y: 20, w: 100, h: 50, size: 40, leading: 48, balloon: { padX: 30, padY: 20, strokeW: 8, tx: 10, ty: 200 } }, 2, 3); return [c.balloon.padX, c.balloon.padY, c.balloon.strokeW, c.balloon.tx, c.balloon.ty]; })()""")
        ok(sc==[30*(6**.5),20*(6**.5),8*(6**.5),20,600] or [round(v,1) for v in sc]==[round(30*6**.5,1),round(20*6**.5,1),round(8*6**.5,1),20,600],'resizing a group scales its balloons (padding and line by the mean, the tail point by each axis): %s'%sc)

        # ---- sound effects
        await pg.click('[data-insert=sound-effect]'); await pg.wait_for_timeout(300); await pg.keyboard.type('Boom'); await K('Escape'); await pg.wait_for_timeout(200)
        se=await E("(() => { const e = folio.P.pages[0].elements.at(-1); return { text: e.text, outline: !!e.outline, shadow: !!e.shadow, balloon: !!e.balloon, color: e.color }; })()")
        ok(se=={'text':'Boom','outline':True,'shadow':True,'balloon':False,'color':'@headline'},'a sound effect is heavy outlined type with an echo: %s'%se)

        # ---- files from other people
        bad=await E("""(() => { const c = cleanElement({ type: 'text', x: 0, y: 0, w: 100, h: 50, rot: 0, text: 'x', size: 40, leading: 48, font: '@body', color: '@key', balloon: { kind: 'speech', fill: '"><script>alert(1)</script>', stroke: '#000', strokeW: 'abc', padX: {}, tx: 'x', ty: null } });
          let svg = ''; try { const pg = folio.P.pages[0]; svg = elementSVG(Object.assign(c, { text: 'hello' }), pg, 'export', 'z_'); } catch (e) { svg = 'THREW ' + e.message; }
          return { fill: c.balloon.fill, svg }; })()""")
        ok(not re.search(r'[<>"]',bad['fill']) and 'THREW' not in bad['svg'] and '<script' not in bad['svg'],'a balloon from an imported file is cleaned, and odd values don\'t break drawing: %s'%bad['fill'][:40])
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
