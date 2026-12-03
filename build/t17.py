import asyncio, base64, pathlib
from playwright.async_api import async_playwright
from harness import SP, APP, ART, PEACH, ok, watch, finish, open_blank
from pixels import SANS, HELPERS, PAL, near
# Phase 4: the Insert tab. Clicking, dragging, theme-following previews, what each kind of piece turns into on the page, and a
# smoke test that every piece inserts, draws and exports.
CATS={'Text':8,'Shapes':13,'Badges':6,'Frames':6,'Comics':9,'Textures':10,'Yours':0,'Ornaments':27 if PEACH else 12}   # tiles in each kind (the PEACH edition adds the 15 Summertime illustrations)
TYPED=('text-','balloon-','sound-')   # pieces that arrive as sample text: typing into them is what makes them draw
TEXT_SIZES={'text-title':300,'text-heading':150,'text-subheading':84,'text-body':52,'text-caption':36,'text-quote':130,'text-label':40,'text-number':600}
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    await pg.evaluate("""window.__center = (px, py) => { const sc = document.getElementById('scroller'), st = document.getElementById('stage');
      sc.scrollLeft = parseFloat(st.style.left) + px * folio.S.zoom - sc.clientWidth / 2; sc.scrollTop = parseFloat(st.style.top) + py * folio.S.zoom - sc.clientHeight / 2; }""")
    return pg,pg.evaluate,pg.keyboard.press
LAST="(() => { const e = folio.P.pages[0].elements; return e[e.length - 1]; })()"
def mid(el): return [el['x']+el['w']/2, el['y']+el['h']/2]

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)

        # ---- the tab, the kinds, the tiles
        ok(await E("!!document.getElementById('tabInsert') && !!document.getElementById('insertPanel')"),'the Insert tab exists (the tour points at it)')
        await pg.click('#tabInsert'); await pg.wait_for_timeout(300)
        ok(await E("document.getElementById('tabInsert').getAttribute('aria-selected')")=='true' and not await E("document.getElementById('insertPanel').classList.contains('hidden')"),'clicking it opens the Insert panel')
        pills=await E("[...document.querySelectorAll('.ipill')].map(b => b.textContent)")
        ok(pills==list(CATS),'the kinds are %s: %s'%(list(CATS),pills))
        for name,n in CATS.items():
            await pg.click('.ipill:text-is("%s")'%name); await pg.wait_for_timeout(250)
            got=await E("document.querySelectorAll('#insertPanel .itile').length")
            ok(got==n,'%s shows %d tiles (%d)'%(name,n,got))
        ok(await E("localStorage.getItem('folio-insert-cat')")=='ornaments','the kind you were on is remembered')
        ok(await E("Object.keys(folio.P.symbols).filter(k => k.startsWith('ins_')).length")==0,'drawing the previews adds nothing to the project')
        ok(await E("[...document.querySelectorAll('#insertPanel .itile')].every(t => t.getAttribute('aria-label') && t.draggable)"),'every tile is a labelled button you can drag')
        await pg.click('.ipill:text-is("Text")')

        # ---- previews follow the theme and the page's own colours
        pv=lambda id:E("document.querySelector('[data-insert=%s] svg').innerHTML"%id)
        studio=await pv('text-title')
        ok('fill="#1F3FD1"' in studio,'the Title preview is in Studio\'s headline blue')
        await E("setTheme('neon')"); await pg.wait_for_timeout(400)
        neon=await pv('text-title')
        ok('fill="#3DFF8F"' in neon and 'fill="#1F3FD1"' not in neon,'and turns Midnight Neon green when the theme changes')
        await E("setTheme('studio')"); await pg.wait_for_timeout(300)
        await E("folio.mutate(() => { const g = folio.P.pages[0]; g.ownColors = true; g.palette.headline = '#12AB34'; }, null, { all: true })"); await pg.wait_for_timeout(300)
        ok('fill="#12AB34"' in await pv('text-title'),'it follows the page\'s own colours too')
        await E("folio.undo()"); await pg.wait_for_timeout(300)

        # ---- click: a piece lands in the middle of what you're looking at
        await E("zoomAt(.5)"); await pg.wait_for_timeout(200); await E("__center(900, 1500)"); await pg.wait_for_timeout(200)
        await pg.click('.ipill:text-is("Shapes")'); await pg.wait_for_timeout(200)
        await pg.click('[data-insert=shape-rect]'); await pg.wait_for_timeout(250)
        r=await E(LAST)
        c=mid(r)
        ok(r['type']=='rect' and abs(c[0]-900)<=2 and abs(c[1]-1500)<=2,'a click puts the rectangle at the middle of the view: %s'%[round(v) for v in c])
        ok(await E("folio.S.sel.join()")==r['id'],'and selects it')
        px=await E("__px(0, [[900, 1500], [100, 100]], .25)")
        ok(near(px[0],PAL)=='red' and near(px[1],PAL)=='white','it is drawn in the theme\'s accent colour on the page: %s'%px[0][:3])
        await pg.click('[data-insert=shape-rect]'); await pg.wait_for_timeout(250)
        c2=mid(await E(LAST))
        ok(abs(c2[0]-c[0]-40)<=2 and abs(c2[1]-c[1]-40)<=2,'clicking again doesn\'t stack it exactly: it steps along by 40')
        ok(await E("folio.P.pages[0].elements.length")==2,'two rectangles')
        await E("folio.undo()"); await E("folio.undo()"); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements.length")==0,'undo takes them off again, one at a time')

        # ---- text styles: real fonts and colours as theme roles, then typing right away
        await pg.click('.ipill:text-is("Text")'); await pg.wait_for_timeout(200)
        for id,size in TEXT_SIZES.items():
            await pg.click('[data-insert=%s]'%id); await pg.wait_for_timeout(150)
            t=await E(LAST)
            ok(t['type']=='text' and t['size']==size and t['font'][0]=='@' and t['color'][0]=='@' and t['text']=='' and t['placeholder'],'%s: a text at %d with theme font %s and colour %s'%(id,size,t['font'],t['color']))
            await K('Escape')
        await pg.click('[data-insert=text-heading]'); await pg.wait_for_timeout(250)
        ok(await E("!!document.querySelector('.quickEdit textarea') && document.activeElement === document.querySelector('.quickEdit textarea')"),'a text style opens for typing straight away')
        await pg.keyboard.type('Summer issue'); await pg.wait_for_timeout(150)
        h=await E(LAST)
        ok(h['text']=='Summer issue','what you type replaces the sample: %r'%h['text'])
        await K('Escape')
        # the page it lands on sets the scale
        await E("folio.mutate(() => { const g = folio.P.pages[0]; g.w = 1080; g.h = 1080; })"); await pg.wait_for_timeout(300)
        await E("zoomFit()")
        await E("folio.P.pages[0].elements.length = 0; changed({ structure: true })")
        await pg.click('[data-insert=text-title]'); await pg.wait_for_timeout(200)
        t=await E(LAST)
        ok(abs(t['size']-135)<=1 and t['x']>=0 and t['x']+t['w']<=1080,'on a 1080-wide post a Title is scaled to the page (size %s, was 300 on 2400)'%t['size'])
        await K('Escape')

        # ---- drag and drop: the piece's centre goes where it's dropped
        pg,E,K=await boot(b,watched)
        await pg.click('#tabInsert'); await pg.click('.ipill:text-is("Shapes")'); await pg.wait_for_timeout(300)
        z=await E("folio.S.zoom")
        await pg.drag_and_drop('[data-insert=shape-star]','#stage',target_position={'x':1500*z,'y':2200*z}); await pg.wait_for_timeout(300)
        r=await E(LAST); c=mid(r)
        ok(await E("folio.P.pages[0].elements.length")==1 and r['type']=='path' and r['kind']=='star','dragging the star onto the page adds a star')
        ok(abs(c[0]-1500)<=1.5/z and abs(c[1]-2200)<=1.5/z,'its centre is where it was dropped: %s'%[round(v) for v in c])
        # dropped off the page, it still lands on it
        await pg.drag_and_drop('[data-insert=shape-circle]','#board',target_position={'x':5,'y':5}); await pg.wait_for_timeout(300)
        r=await E(LAST); c=mid(r)
        ok(0<=c[0]<=2400 and 0<=c[1]<=3200,'a piece dropped beside the page lands on its edge, not off in space: %s'%[round(v) for v in c])

        # ---- badges are groups; frames are picture slots you can fill
        pg,E,K=await boot(b,watched)
        await pg.click('#tabInsert'); await pg.click('.ipill:text-is("Badges")'); await pg.wait_for_timeout(300)
        for id,turn in [('badge-new',-8),('badge-sale',10),('badge-stamp',-10),('badge-ribbon',0),('badge-bubble',0),('badge-number',0)]:
            await pg.click('[data-insert=%s]'%id); await pg.wait_for_timeout(150)
            g=await E(LAST)
            ok(g['type']=='group' and len(g['children'])>=2 and g['rot']==turn and await E("folio.S.sel.join()")==g['id'] and await E("folio.S.inGroup")==None,'%s goes in as one group of %d parts, turned %d degrees'%(id,len(g['children']),turn))
            ok(0<=g['x'] and g['x']+g['w']<=2400 and 0<=g['y'] and g['y']+g['h']<=3200,'  and sits on the page')
        await pg.screenshot(path=SP+'p4_badges.png')
        await pg.click('.ipill:text-is("Frames")'); await pg.wait_for_timeout(300)
        for id in ['frame-portrait','frame-square','frame-circle','frame-wide']:
            await pg.click('[data-insert=%s]'%id); await pg.wait_for_timeout(120)
            f=await E(LAST)
            ok(f['type']=='image' and f['isArt'] and not f['asset'],'%s is an empty picture slot'%id)
        ok((await E("folio.P.pages[0].elements.filter(e => e.type === 'image').map(e => e.w / e.h)"))[:2]==[800/1200,1],'the 2:3 frame is 2:3 and the square is square')
        ok((await E("folio.P.pages[0].elements.filter(e => e.type === 'image')[2].radius"))>=500,'the circle frame is fully rounded')
        await pg.click('[data-insert=frame-polaroid]'); await pg.wait_for_timeout(200)
        pol=await E(LAST)
        kinds=[c['type'] for c in pol['children']]
        ok(pol['type']=='group' and kinds==['rect','image','text'],'a Polaroid is a card, a picture slot and a caption: %s'%kinds)
        # a picture dropped on the slot inside the polaroid goes into the slot
        photo=pol['children'][1]
        n=await E(r"""async ([b64, id]) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          await placeImageFile(new File([u], 'art.png', { type: 'image/png' }), { targetId: id }); return folio.P.pages[0].elements.length; }""",[base64.b64encode(pathlib.Path(ART).read_bytes()).decode(),photo['id']])
        pol2=await E("folio.P.pages[0].elements.find(e => e.id === '%s')"%pol['id'])
        ok(pol2['children'][1]['asset'] and await E("folio.S.sel.join()")==pol['id'],'a picture dropped on the slot fills it, and the polaroid stays selected')
        px=await E("__px(0, [[%d, %d]], .25)"%(pol2['x']+pol2['w']/2,pol2['y']+pol2['h']*.4))
        ok(sum(px[0][:3])<740 and px[0][3]==255,'and shows up in the export: %s'%px[0][:3])

        # ---- ornaments are vector pieces whose colours follow the theme
        NV=2 if PEACH else 1   # vectors on the page by the end of this part: the sparkle, and on the PEACH edition a ferris wheel
        await pg.click('.ipill:text-is("Ornaments")'); await pg.wait_for_timeout(300)
        await pg.click('[data-insert=orn-sparkle]'); await pg.wait_for_timeout(200)
        sp=await E(LAST)
        ok(sp['type']=='vector' and sp['themed'] and sp['symbol']=='ins_orn-sparkle' and await E("!!folio.P.symbols['ins_orn-sparkle']"),'a sparkle is a themed vector, and its drawing is saved with the project')
        px=await E("__px(0, %s, .25)"%[mid(sp)])
        ok(near(px[0],PAL)=='red','it is drawn in the secondary colour: %s'%px[0][:3])
        await E("setTheme('neon')"); await pg.wait_for_timeout(300)
        px2=await E("__px(0, %s, .25)"%[mid(sp)])
        ok(px2[0][0]>200 and px2[0][1]<110 and px2[0][2]>130,'and follows the theme (Midnight Neon pink): %s'%px2[0][:3])
        await E("setTheme('studio')"); await pg.wait_for_timeout(300)
        if PEACH:
            await pg.click('[data-insert=orn-peach-ferris-wheel]'); await pg.wait_for_timeout(200)
            fw=await E(LAST)
            ok(fw['type']=='vector' and fw['themed'] and 300<fw['w']<400,'a piece of the original PEACH kit comes in at its drawn size: %s x %s'%(round(fw['w']),round(fw['h'])))
        else:
            ok(not await E("INSERT_CATS.find(c => c.id === 'ornaments').groups.some(g => g.title)") and not await E("!!findInsert('orn-peach-ferris-wheel')"),'the public edition has no Summertime illustrations, only the generic ornaments')
        ok(await E("Object.keys(folio.P.symbols).filter(k => k.startsWith('ins_')).length")==NV,'only the pieces used are saved with the project')
        # saved, closed and reopened, they are still there
        proj=await E("JSON.parse(JSON.stringify(folio.P))")
        await E("(async p => { await folio.activateProject(p); })",proj); await pg.wait_for_timeout(500)
        ok(await E("folio.P.pages[0].elements.filter(e => e.type === 'vector').length")==NV and await E("Object.keys(folio.P.symbols).filter(k => k.startsWith('ins_')).length")==NV,'ornaments survive saving and reopening')

        # ---- everything inserts, draws and exports
        pg,E,K=await boot(b,watched)
        await pg.click('#tabInsert'); await pg.wait_for_timeout(200)
        ids=await E("INSERT_CATS.flatMap(c => c.groups.flatMap(g => g.items.map(i => i.id)))")
        ok(len(ids)==sum(CATS.values()) and len(set(ids))==len(ids),'%d pieces, every id different'%len(ids))
        await E("__shot('blank', 0, .125)")
        seen=0; empty=[]
        for id in ids:
            el=await E("(id => { const e = insertPiece(id); closeQuickEdit(); return { id: e.id, type: e.type, asset: e.asset || null }; })",id)
            if id.startswith(TYPED): await E("(() => { const e = folio.P.pages[0].elements[0]; folio.mutate(() => { e.text = e.placeholder; }); })()")   # as if you'd typed: a sample left as a placeholder doesn't export
            d=await E("__diff('blank', 0, .125)")
            svg=await E("folio.exportSVGString(folio.P.pages[0],{pixels:true})")
            parsed=await E("(s => !new DOMParser().parseFromString(s, 'image/svg+xml').querySelector('parsererror'))",svg)
            slot=el['type']=='image'   # an empty picture slot leaves no mark in an export, but is there to click on
            if not parsed: empty.append(id+' (invalid SVG)')
            elif slot and not await E("!!document.querySelector('#stage [data-id=\"%s\"]')"%el['id']): empty.append(id+' (not on the canvas)')
            elif not slot and d<20: empty.append(id)
            seen+=1
            for _ in range(2 if id.startswith(TYPED) else 1): await E("folio.undo()")   # the typing, then the insertion
        ok(not empty,'every piece draws something and exports as valid SVG: %s'%(empty or '%d of %d'%(seen,len(ids))))

        # ---- the empty-page hint offers the tab; leaving a group first; preview mode
        pg,E,K=await boot(b,watched)
        await pg.click('#emptyHint .btn:text-is("Insert")'); await pg.wait_for_timeout(250)
        ok(await E("document.getElementById('tabInsert').getAttribute('aria-selected')")=='true','"Insert" on an empty page\'s hint opens the tab')
        await pg.click('.ipill:text-is("Badges")'); await pg.click('[data-insert=badge-ribbon]'); await pg.wait_for_timeout(200)
        g=await E(LAST)
        await pg.mouse.dblclick(*await E("__scr(%s, %s)"%tuple(mid(g)))); await pg.wait_for_timeout(250)
        ok(await E("folio.S.inGroup")==g['id'],'(editing inside the ribbon)')
        await pg.click('.ipill:text-is("Shapes")'); await pg.click('[data-insert=shape-circle]'); await pg.wait_for_timeout(250)
        ok(await E("folio.S.inGroup")==None and await E("folio.P.pages[0].elements.length")==2 and await E("folio.P.pages[0].elements[0].children.length")==len(g['children']),'inserting while editing inside a group puts the new piece on the page, not in the group')
        await K('p'); await pg.wait_for_timeout(250)
        before=await E("folio.P.pages[0].elements.length")
        await E("insertPiece('shape-rect')")
        ok(await E("folio.P.pages[0].elements.length")==before,'nothing is added while previewing')
        await K('p')
        await pg.screenshot(path=SP+'p4_insert.png')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
