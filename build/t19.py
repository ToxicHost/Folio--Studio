import asyncio, base64, json, pathlib
from playwright.async_api import async_playwright
from harness import SP, APP, ART, FONTS, OUT, ok, watch, finish, open_blank
from pixels import SANS, HELPERS, PAL, near
# Phase 5.3 and 5.4: saving a page as a layout, "Your layouts" in the picker, sharing layouts and kits as files (between two separate
# browser profiles), files from other people being cleaned, and a kit's fonts travelling with its themes.
FONT=FONTS/'lato-latin-400-normal.woff2'
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    await pg.evaluate("showTab('pages')")   # a blank project opens on the Design tab; the page cards are on Pages
    return pg,pg.evaluate,pg.keyboard.press
def store(E,key): return E("JSON.parse(localStorage.getItem('%s') || 'null')"%key)
async def compose(E):
    """A page worth saving: written text, a {page} token, a coloured box, a filled picture frame, a group holding an ornament."""
    await E("__add({ x: 300, y: 300, w: 1400, text: 'Hello world', font: '%s', size: 200, leading: 240, color: '#000000' })"%SANS)
    await E("__add({ x: 300, y: 3000, w: 600, text: 'Page {page}', font: '%s', size: 60, leading: 70, color: '#000000' })"%SANS)
    await E("__rect(300, 800, 700, 400, '@secondary')")
    await E(r"""async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const a = await addAsset(new Blob([u], { type: 'image/png' }), { kind: 'image', name: 'art.png' }); const e = newImage(1200, 800, 800, 1000, { asset: a.id, fit: 'cover', isArt: true, zoom: 1.5, ox: 40 });
      folio.mutate(() => { folio.P.pages[0].elements.push(e); }, null, { structure: true }); }""",base64.b64encode(pathlib.Path(ART).read_bytes()).decode())
    await E("(() => { const a = insertPiece('orn-sparkle', [600, 1900]), b = insertPiece('shape-circle', [900, 1900]); folio.S.sel = [a.id, b.id]; groupSelection(); folio.S.sel = []; })()")
async def pick_layout_menu(pg):
    await pg.click('#addPageBtn'); await pg.click('.menu-pop >> text=From a layout'); await pg.wait_for_timeout(500)

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)
        await compose(E)
        orig_ids=await E("(() => { const ids = []; folio.P.pages[0].elements.forEach(e => { ids.push(e.id); (e.children || []).forEach(c => ids.push(c.id)); }); return ids; })()")

        # ---- save a page as a layout
        await pg.click('.pcard .more'); await pg.click('.menu-pop >> text=Save page as layout'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#dlg input[aria-label="Layout name"]').is_visible(),'"Save page as layout…" in the page\'s menu asks for a name')
        await pg.fill('#dlg input[aria-label="Layout name"]','My cover'); await pg.click('#dlg button:text-is("Save layout")'); await pg.wait_for_timeout(300)
        L=(await store(E,'folio-layouts'))
        ok(len(L)==1 and L[0]['name']=='My cover' and L[0]['w']==2400 and L[0]['h']==3200,'it is kept in the library: %s'%[(l['name'],l['w'],l['h']) for l in L])
        els=L[0]['elements']; texts={(e.get('placeholder') or e['text']):e for e in els if e['type']=='text'}
        ok(texts['Hello world']['text']=='' and texts['Hello world']['placeholder']=='Hello world','written text becomes sample text (a placeholder)')
        ok(texts['Page {page}']['text']=='Page {page}','text with a {page} token stays as it is')
        img=[e for e in els if e['type']=='image'][0]
        ok(img['asset'] is None and img['isArt'] and img['zoom']==1 and img['ox']==0,'the picture leaves, the frame stays and is reset')
        ok(any(e['type']=='group' for e in els) and 'ins_orn-sparkle' in L[0]['symbols'],'groups come along, with the drawings they use')
        ok(await E("folio.P.pages[0].elements.find(e => e.type === 'image').asset")!=None,'your own page is untouched')
        ok('Saved' in await E("document.getElementById('toast').textContent"),'it says so')
        # keep the text as written
        await pg.click('.pcard .more'); await pg.click('.menu-pop >> text=Save page as layout'); await pg.wait_for_timeout(250)
        await pg.fill('#dlg input[aria-label="Layout name"]','Kept text'); await pg.locator('#dlg label:has-text("Keep my text") input').check(); await pg.click('#dlg button:text-is("Save layout")'); await pg.wait_for_timeout(250)
        L=await store(E,'folio-layouts')
        ok(len(L)==2 and [e for e in L[1]['elements'] if e['type']=='text'][0]['text']=='Hello world','"Keep my text as written" keeps it')
        # saving under the same name replaces
        await pg.click('.pcard .more'); await pg.click('.menu-pop >> text=Save page as layout'); await pg.wait_for_timeout(250)
        await pg.fill('#dlg input[aria-label="Layout name"]','My cover'); await pg.click('#dlg button:text-is("Save layout")'); await pg.wait_for_timeout(250)
        ok(len(await store(E,'folio-layouts'))==2 and 'Updated' in await E("document.getElementById('toast').textContent"),'the same name again updates it instead of adding another')
        # the page inspector has a button too
        await E("folio.S.sel = []; selectionChanged()"); await pg.wait_for_timeout(250)
        ok(await pg.locator('#inspector button:text-is("Save page as layout…")').is_visible(),'the page inspector offers it as well')

        # ---- the picker
        await pick_layout_menu(pg)
        heads=await E("[...document.querySelectorAll('#dlg .tplSection h3')].map(h => h.firstChild.textContent)")
        ok(heads[0]=='Your layouts','"Your layouts" comes first in the picker: %s'%heads[:3])
        tiles=await E("[...document.querySelectorAll('#dlg .tplMine .tpl')].map(t => t.lastChild.textContent)")
        ok(tiles==['My cover','Kept text'] and await E("document.querySelectorAll('#dlg .tplMine .thumb svg').length")==2,'both are there with a preview each: %s'%tiles)
        await pg.screenshot(path=SP+'p5_yourlayouts.png')
        await pg.click('#dlg .tplMine .tpl:has-text("My cover")'); await pg.wait_for_timeout(500)
        ok(await E("folio.P.pages.length")==2 and await E("folio.S.pageIdx")==1,'choosing one adds a page and goes to it')
        np=await E("folio.P.pages[1]")
        new_ids=await E("(() => { const ids = []; folio.P.pages[1].elements.forEach(e => { ids.push(e.id); (e.children || []).forEach(c => ids.push(c.id)); }); return ids; })()")
        ok(np['name']=='My cover' and np['w']==2400 and len(np['elements'])==len(els) and not set(new_ids)&set(orig_ids),'it has the same pieces, all with new ids')
        ok([e['asset'] for e in np['elements'] if e['type']=='image']==[None],'its picture frame is empty, waiting for art')
        ok(await E("folio.P.pages[1].elements.some(e => e.type === 'text' && e.text === '' && e.placeholder === 'Hello world')"),'its text is sample text')
        await E("setTheme('neon')"); await pg.wait_for_timeout(400)
        px=await E("__px(1, [[600, 1000]], .25)") if False else await E("(async () => { const bmp = await createImageBitmap(await folio.rasterize(folio.P.pages[1], { scale: .25 })); const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d'); cx.drawImage(bmp, 0, 0); return Array.from(cx.getImageData(150, 250, 1, 1).data); })()")
        ok(px[0]>200 and px[1]<110 and px[2]>130,'and it takes on the theme it is used in (Midnight Neon pink box): %s'%px[:3])
        await E("setTheme('studio')")
        # the library is shared across projects, and is still there after a reload
        await E("(async () => { const q = makeProject('Second', 'blank', 'studio'); projects.push(q); await activateProject(q); })()"); await pg.wait_for_timeout(500)
        await pick_layout_menu(pg)
        ok(await E("document.querySelectorAll('#dlg .tplMine').length")==2,'a different project sees them too')
        await pg.keyboard.press('Escape')

        # ---- share one: a file, and into a different profile
        await pick_layout_menu(pg)
        async with pg.expect_download() as d:
            await pg.click('#dlg .tplMine:has-text("My cover") .tlink:text-is("Share")')
        dl=await d.value
        path=OUT/dl.suggested_filename; await dl.save_as(str(path))
        o=json.loads(path.read_text(encoding='utf-8'))
        ok(dl.suggested_filename=='My_cover.folio-layout.json' and o['format']=='FOLIO-LAYOUT-1' and o['layout']['name']=='My cover' and len(o['layout']['elements'])==len(els),'Share saves %s'%dl.suggested_filename)
        # delete takes two clicks
        await pg.click('#dlg .tplMine:has-text("Kept text") .tlink.danger'); await pg.wait_for_timeout(150)
        ok(await E("document.querySelectorAll('#dlg .tplMine').length")==2,'the first click on Delete only asks')
        await pg.click('#dlg .tplMine:has-text("Kept text") .tlink.danger'); await pg.wait_for_timeout(250)
        ok(await E("document.querySelectorAll('#dlg .tplMine').length")==1 and len(await store(E,'folio-layouts'))==1,'the second one deletes it')
        await pg.keyboard.press('Escape')
        # another profile: nothing there, then the file
        pg2,E2,K2=await boot(b,watched)
        await pick_layout_menu(pg2)
        ok(await E2("document.querySelectorAll('#dlg .tplMine').length")==0 and 'Nothing here yet' in await E2("document.querySelector('#dlg .tplSection').textContent"),'a fresh profile has none, and says how to get one')
        async with pg2.expect_file_chooser() as fc:
            await pg2.click('#dlg button:text-is("Add a layout or kit file…")')
        await (await fc.value).set_files(str(path)); await pg2.wait_for_timeout(600)
        ok(await E2("document.querySelectorAll('#dlg .tplMine').length")==1 and 'My cover' in await E2("document.querySelector('#dlg .tplMine').textContent"),'adding the file puts the layout in Your layouts')
        await pg2.click('#dlg .tplMine .tpl'); await pg2.wait_for_timeout(500)
        ok(await E2("folio.P.pages.length")==2 and await E2("folio.P.pages[1].elements.some(e => e.type === 'vector' || (e.children || []).some(c => c.type === 'vector'))") and await E2("Object.keys(folio.P.symbols).some(k => k === 'ins_orn-sparkle')"),'and using it works there, ornament drawings included')
        await pg2.screenshot(path=SP+'p5_imported_layout.png')

        # ---- files from other people are cleaned
        hostile={'format':'FOLIO-LAYOUT-1','layout':{'name':'Hostile','w':1000,'h':1000,'bg':'@paper','elements':[
            {'id':'a','type':'rect','name':'Box','x':10,'y':10,'w':100,'h':100,'rot':0,'fill':'red" onload="window.__pwned=2','stroke':'none','strokeW':0,'radius':0},
            {'id':'b','type':'vector','name':'Art','x':0,'y':0,'w':100,'h':100,'rot':0,'symbol':'evil','bx':0,'by':0,'bw':100,'bh':100,'themed':True},
            {'id':'c','type':'nonsense','x':0,'y':0,'w':1,'h':1}],
          'symbols':{'evil':{'markup':'<g onload="window.__pwned=3"><script>window.__pwned=1</script><rect width="10" height="10" fill="#161616"/><image href="https://example.com/x.png"/></g>','palette':{'#161616':'key'}}}}}
        hp=OUT/'hostile.folio-layout.json'; hp.write_text(json.dumps(hostile),encoding='utf-8')
        await pg2.set_input_files('#fileProject',str(hp)); await pg2.wait_for_timeout(500)
        L2=(await store(E2,'folio-layouts'))
        h2=[l for l in L2 if l['name']=='Hostile'][0]
        mk=h2['symbols']['evil']['markup']
        ok('<script' not in mk and 'onload' not in mk and 'example.com' not in mk and '<rect' in mk,'scripts, event handlers and links out are taken out of drawings: %s'%mk)
        ok(h2['symbols']['evil']['palette']=={'#161616':'key'},'but the palette that makes the drawing follow the theme is kept')
        ok([e['type'] for e in h2['elements']]==['rect','vector'] and '"' not in h2['elements'][0]['fill'],'unknown element types are dropped and colours can\'t break out of the drawing: %r'%h2['elements'][0]['fill'])
        await E2("(async () => { const q = makeProject('Third', 'blank', 'studio'); projects.push(q); await activateProject(q); })()"); await pg2.wait_for_timeout(400)
        await pick_layout_menu(pg2); await pg2.click('#dlg .tplMine:has-text("Hostile") .tpl'); await pg2.wait_for_timeout(500)
        ok(await E2("window.__pwned")==None,'nothing ran, even after drawing it')
        await pg2.keyboard.press('Escape')

        # ---- a kit: themes, layouts and fonts in one file
        pg,E,K=await boot(b,watched)
        await compose(E)
        await pg.click('.pcard .more'); await pg.click('.menu-pop >> text=Save page as layout'); await pg.fill('#dlg input[aria-label="Layout name"]','Kit layout'); await pg.click('#dlg button:text-is("Save layout")'); await pg.wait_for_timeout(300)
        await E(r"""async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          await addFontFiles([new File([u], 'lato-latin-400-normal.woff2', { type: 'font/woff2' })]); }""",base64.b64encode(FONT.read_bytes()).decode()); await pg.wait_for_timeout(500)
        await E("createTheme(theme(), { label: 'Kit Theme', colors: { paper: '#FFF4E0', key: '#222222', headline: '#AA3322', secondary: '#2255AA', tint: '#EEDDBB' }, fonts: { headline: 'Lato', body: 'Lato', script: 'Lato', calligraphy: 'Lato', sans: 'Lato' } })"); await pg.wait_for_timeout(300)
        await pg.click('#projectBtn'); await pg.click('.menu-pop >> text=Make a kit file'); await pg.wait_for_timeout(400)
        secs=await E("[...document.querySelectorAll('#dlg .kitSec h3')].map(h => h.textContent)")
        ok(secs==['Themes','Layouts','Fonts'],'the kit dialog lists what you could put in: %s'%secs)
        ok(await E("[...document.querySelectorAll('#dlg .kitSec input')].every(i => i.checked)"),'everything starts ticked')
        await pg.fill('#dlg input[aria-label="Kit name"]','Test kit')
        async with pg.expect_download() as d:
            await pg.click('#dlg button:text-is("Save kit file")')
        dl=await d.value; kpath=OUT/dl.suggested_filename; await dl.save_as(str(kpath))
        k=json.loads(kpath.read_text(encoding='utf-8'))['kit']
        ok(dl.suggested_filename=='Test_kit.folio-kit.json' and k['name']=='Test kit','the kit is saved as %s'%dl.suggested_filename)
        ok([t['label'] for t in k['themes']]==['Kit Theme'] and k['themes'][0]['fontFiles']==[0],'the theme knows which font it needs: %s'%[(t['label'],t['fontFiles']) for t in k['themes']])
        ok([l['name'] for l in k['layouts']]==['Kit layout'] and len(k['fonts'])==1 and k['fonts'][0]['family']=='Lato' and len(k['fonts'][0]['data'])>10000,'with the layout and the font itself (%d bytes of data)'%len(k['fonts'][0]['data']))
        # into a different profile
        pg3,E3,K3=await boot(b,watched)
        await pg3.set_input_files('#fileProject',str(kpath)); await pg3.wait_for_timeout(600)
        ok('Test kit' in await E3("document.querySelector('#dlg h2').textContent") and await E3("document.querySelectorAll('#dlg .kitRow').length")==3,'opening the file asks first, listing what it brings: %s'%await E3("[...document.querySelectorAll('#dlg .kitRow')].map(r => r.textContent)"))
        await pg3.screenshot(path=SP+'p5_kit_dialog.png')
        await pg3.click('#dlg button:text-is("Add to Folio")'); await pg3.wait_for_timeout(800)
        th=await E3("userThemes.find(t => t.label === 'Kit Theme')")
        ok(th and th['colors']['paper']=='#FFF4E0' and th['needsFonts'] and len(th['needsFonts'])==1,'the theme joins your themes, remembering its font')
        ok(len(await store(E3,'folio-layouts'))==1 and await E3("userFontIds.length")==1 and await E3("uploadedFamilies().has('Lato')"),'the layout is in Your layouts and the font is in this project')
        ok('Added' in await E3("document.getElementById('toast').textContent"),'it says what it added: %s'%await E3("document.getElementById('toast').textContent"))
        # a brand new project: the theme brings the font along
        await E3("(async () => { const q = makeProject('Fresh', 'blank', 'studio'); projects.push(q); await activateProject(q); })()"); await pg3.wait_for_timeout(500)
        ok(await E3("(folio.P.fonts || []).length")==0,'a new project starts without it')
        await E3("setTheme(userThemes.find(t => t.label === 'Kit Theme').id)"); await pg3.wait_for_timeout(1000)
        ok(await E3("uploadedFamilies().has('Lato') && folio.P.fonts.length")==1,'choosing the theme adds its font to the project')
        # fonts from a kit survive clean-up, even when no project uses them
        await E3("(async () => { for (const q of projects) q.fonts = []; await gcAssets(); })()"); await pg3.wait_for_timeout(300)
        ok(await E3("(async () => !!(await idbGet('assets', userFontIds[0])))()"),'a kit\'s font is kept even when no project is using it')
        # the same kit again changes nothing
        await pg3.set_input_files('#fileProject',str(kpath)); await pg3.wait_for_timeout(500)
        await pg3.click('#dlg button:text-is("Add to Folio")'); await pg3.wait_for_timeout(600)
        ok(await E3("userThemes.filter(t => t.label === 'Kit Theme').length")==1 and await E3("userFontIds.length")==1 and 'nothing new' in await E3("document.getElementById('toast').textContent"),'adding it twice doesn\'t duplicate anything')
        # other Folio files open the same way, and rubbish says so
        tp=OUT/'plain.folio-theme.json'; tp.write_text(json.dumps({'format':'FOLIO-THEME-1','theme':{'label':'Plain file theme','colors':{'paper':'#FFFFFF','key':'#000000','headline':'#112233','secondary':'#445566','tint':'#EEEEEE'},'fonts':{}}}),encoding='utf-8')
        await pg3.set_input_files('#fileProject',str(tp)); await pg3.wait_for_timeout(500)
        ok(await E3("userThemes.some(t => t.label === 'Plain file theme')"),'a theme file opens through the same door')
        bad=OUT/'rubbish.json'; bad.write_text('{"format":"FOLIO-KIT-1","kit":{}}',encoding='utf-8')
        await pg3.set_input_files('#fileProject',str(bad)); await pg3.wait_for_timeout(500)
        ok('nothing in it' in await E3("document.querySelector('#dlg').textContent"),'a kit with nothing in it says so: %s'%(await E3("document.querySelector('#dlg').textContent"))[:80])
        # an empty library: nothing to put in a kit
        pg4,E4,K4=await boot(b,watched)
        await pg4.click('#projectBtn'); await pg4.click('.menu-pop >> text=Make a kit file'); await pg4.wait_for_timeout(300)
        ok('nothing to put in a kit' in await E4("document.querySelector('#dlg').textContent"),'with nothing to put in, "Make a kit" says so instead of making an empty file')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
