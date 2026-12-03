import asyncio, base64, pathlib
from playwright.async_api import async_playwright
from harness import SP, APP, ART, ok, watch, finish, open_blank
from pixels import SANS, HELPERS
# Phase 5.1 and 5.2: inspector sections that fold (and stay folded), the most-used controls first for each kind of element,
# and one-time tips.
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    return pg,pg.evaluate,pg.keyboard.press
HEADS="[...document.querySelectorAll('#inspector .isecHead')].map(b => b.firstChild.textContent)"
async def select(E,id):
    await E("(id => { folio.S.sel = [id]; selectionChanged(); })",id); await asyncio.sleep(.25)

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)

        # ---- the most-used controls come first, for each kind of element
        t=await E("__add({ x: 400, y: 400, w: 1200, text: 'Hello', font: '%s', size: 200, leading: 240, color: '#000000' })"%SANS)
        r=await E("__rect(300, 1200, 600, 400, '#FF0000')")
        ln=await E("(() => { const e = newLine(300, 1900, 800); folio.mutate(() => { folio.P.pages[0].elements.push(e); }); return e.id; })()")
        im=await E("(() => { const e = newImage(1200, 1200, 600, 800, { isArt: true }); folio.mutate(() => { folio.P.pages[0].elements.push(e); }); return e.id; })()")
        sh=await E("(() => { const e = Shape('Star', 'star', 1800, 2400, 600, 600, 0); folio.mutate(() => { folio.P.pages[0].elements.push(e); }); return e.id; })()")
        vc=await E("insertPiece('orn-sparkle', [600, 2600]).id")
        gp=await E("(() => { const a = insertPiece('shape-rect', [1500, 600]), b = insertPiece('shape-circle', [1500, 900]); folio.S.sel = [a.id, b.id]; groupSelection(); return folio.S.sel[0]; })()")
        order={
          'text':(t,['Text','Text style','Type','Position','Arrange','Fitting','Balloon','Outline','Highlight','Echo']),
          'rectangle':(r,['Fill & stroke','Shadow & outline','Position','Arrange']),
          'line':(ln,['Stroke','Shadow & outline','Position','Arrange']),
          'empty picture frame':(im,['Image','Shadow & outline','Position','Arrange','Frame','Panel shape']),
          'star shape':(sh,['Shape','Fill & stroke','Shadow & outline','Position','Arrange']),
          'vector ornament':(vc,['Vector','Shadow & outline','Position','Arrange']),
          'group':(gp,['Group','Shadow & outline','Position','Arrange']),
        }
        for name,(id,want) in order.items():
            await select(E,id)
            got=await E(HEADS)
            ok(got==want,'%s: its own settings first (then Shadow & outline for anything but text), then Position and Arrange: %s'%(name,got))
        # a picture that has art in it also gets Filter and the colours from it
        a=await E(r"""async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const a = await addAsset(new Blob([u], { type: 'image/png' }), { kind: 'image', name: 'art.png' }); const e = folio.P.pages[0].elements.find(x => x.type === 'image'); folio.mutate(() => { e.asset = a.id; }, null, { rebuild: true }); return e.id; }""",base64.b64encode(pathlib.Path(ART).read_bytes()).decode())
        await select(E,a); await pg.wait_for_timeout(200)
        got=await E(HEADS)
        ok(got[:4]==['Image','Shadow & outline','Position','Arrange'] and 'Filter' in got and got[-2:]==['Frame','Panel shape'],'a filled picture frame: %s'%got)

        # ---- sections fold up, stay folded, and the choice follows you to other elements and other sessions
        await select(E,t)
        ok(await E("document.querySelectorAll('#inspector .isec.folded').length")==0,'nothing starts folded on an element')
        ok(all(v=='true' for v in await E("[...document.querySelectorAll('#inspector .isecHead')].map(b => b.getAttribute('aria-expanded'))")),'every heading says it is open (aria-expanded)')
        font=pg.locator('#inspector select[aria-label="Font"]')
        ok(await font.is_visible(),'the Font menu is showing')
        await pg.click('#inspector .isecHead:has-text("Type")'); await pg.wait_for_timeout(150)
        ok(not await font.is_visible() and await E("[...document.querySelectorAll('#inspector .isecHead')].find(b => b.textContent.startsWith('Type')).getAttribute('aria-expanded')")=='false','clicking "Type" folds it up')
        ok(await pg.locator('#inspector .isecHead:has-text("Position")').is_visible(),'its neighbours stay as they were')
        await select(E,r); await select(E,t)
        ok(not await pg.locator('#inspector select[aria-label="Font"]').is_visible(),'it stays folded when you look at something else and come back')
        # the choice is by the section's name, so Position folds for every element
        await pg.click('#inspector .isecHead:has-text("Position")'); await pg.wait_for_timeout(150)
        await select(E,r)
        ok(await E("document.querySelectorAll('#inspector .isec.folded').length")==1 and not await pg.locator('#inspector input[aria-label="Width"]').is_visible(),'folding Position on the text folds it on the rectangle too')
        # reload: still folded
        await E("folio.saveNow()")
        ok(set(await E("Object.keys(JSON.parse(localStorage.getItem('folio-sections')))"))=={'Type','Position'},'the choice is saved: %s'%await E("localStorage.getItem('folio-sections')"))
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate(HELPERS)
        if await pg.locator('#home').count() and await pg.locator('#home').is_visible():
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await E("(() => { folio.S.sel = [folio.P.pages[0].elements.find(e => e.type === 'text').id]; selectionChanged(); })()"); await pg.wait_for_timeout(300)
        ok(await E("document.querySelectorAll('#inspector .isec.folded').length")==2,'and it is still folded after reloading the page')
        # keyboard: the heading is a button
        await K('Shift')   # a key press, so the next focus counts as the keyboard's (:focus-visible), as with Tab
        await pg.focus('#inspector .isecHead:has-text("Type")'); await K('Enter'); await pg.wait_for_timeout(150)
        ok(await pg.locator('#inspector select[aria-label="Font"]').is_visible(),'Enter on a heading opens it again')
        await pg.focus('#inspector .isecHead:has-text("Position")'); await K('Space'); await pg.wait_for_timeout(150)
        ok(await E("document.querySelectorAll('#inspector .isec.folded').length")==0,'and so does Space')
        ok(await E("JSON.parse(localStorage.getItem('folio-sections')).Type")==False,'opened sections are remembered as open')
        # the page inspector: text tokens start folded (they're just reference), the rest open
        await E("folio.S.sel = []; selectionChanged()"); await pg.wait_for_timeout(250)
        heads=await E(HEADS)
        ok('Text tokens' in heads and await E("[...document.querySelectorAll('#inspector .isec')].find(s => s.textContent.startsWith('Text tokens')).classList.contains('folded')") and not await E("[...document.querySelectorAll('#inspector .isec')].find(s => s.textContent.startsWith('Page size')).classList.contains('folded')"),'on the page itself, "Text tokens" starts folded and the rest are open: %s'%heads)
        await pg.screenshot(path=SP+'p5_inspector.png')

        # ---- one-time tips
        pg,E,K=await boot(b,watched)
        tip=lambda:E("(() => { const t = document.getElementById('tip'); return t ? t.dataset.tip : null; })()")
        ok(await tip() is None,'no tip until you use something')
        # stretch to width
        t=await E("__add({ x: 400, y: 400, w: 1200, text: 'Hello', font: '%s', size: 200, leading: 240, color: '#000000' })"%SANS)
        await select(E,t)
        await pg.locator('#inspector label.check:has-text("Stretch to fill") input').check(); await pg.wait_for_timeout(250)
        ok(await tip()=='fit' and 'Stretch to width' in await E("document.getElementById('tip').textContent"),'turning on stretch-to-width shows its tip')
        ok(await E("document.getElementById('tip').getAttribute('role')")=='status' and await pg.locator('#tip button:text-is("Got it")').is_visible(),'it is a polite status message with a "Got it" button')
        await pg.click('#tip button'); await pg.wait_for_timeout(150)
        ok(await tip() is None,'"Got it" dismisses it')
        ok('fit' in await E("JSON.parse(localStorage.getItem('folio-tips'))"),'and it is remembered')
        await pg.locator('#inspector label.check:has-text("Stretch to fill") input').uncheck(); await pg.wait_for_timeout(200)
        await pg.locator('#inspector label.check:has-text("Stretch to fill") input').check(); await pg.wait_for_timeout(250)
        ok(await tip() is None,'turning it on again doesn\'t bring it back')
        await pg.locator('#inspector label.check:has-text("Stretch to fill") input').uncheck(); await pg.wait_for_timeout(200)
        # columns
        await pg.fill('#inspector input[aria-label="Columns"]','2'); await pg.wait_for_timeout(300)
        ok(await tip()=='columns','setting two columns shows the columns tip')
        # a tip you don't dismiss goes away when you select something else, and doesn't come back
        r=await E("__rect(300, 1200, 600, 400, '#FF0000')")
        await select(E,r)
        ok(await tip() is None,'a tip you ignore goes away when you select something else')
        await select(E,t); await pg.fill('#inspector input[aria-label="Columns"]','3'); await pg.wait_for_timeout(250)
        ok(await tip() is None,'and it has had its turn: it doesn\'t come back')
        # swatches
        await E("folio.S.sel = []; selectionChanged()"); await pg.wait_for_timeout(250)
        await pg.click('#inspector .swItem.add'); await pg.wait_for_timeout(300)
        ok(await tip()=='swatches','making a swatch shows the swatches tip')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        # crop mode
        iid=await E(r"""async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const a = await addAsset(new Blob([u], { type: 'image/png' }), { kind: 'image', name: 'art.png' }); const e = newImage(300, 1800, 1200, 1200, { asset: a.id, fit: 'cover' });
          folio.mutate(() => { folio.P.pages[0].elements.push(e); }, null, { structure: true }); return e.id; }""",base64.b64encode(pathlib.Path(ART).read_bytes()).decode())
        await E("hideTip()")
        c=await E("__scr(900, 2400)"); await pg.mouse.dblclick(*c); await pg.wait_for_timeout(300)
        ok(await E("folio.S.crop")==iid and await tip()=='crop','double-clicking a picture enters crop mode and shows the crop tip')
        await pg.screenshot(path=SP+'p5_tip.png')
        await K('Escape'); await pg.wait_for_timeout(200)
        ok(await tip() is None and await E("folio.S.crop")==None,'leaving crop mode takes the tip away')
        await pg.mouse.dblclick(*c); await pg.wait_for_timeout(300)
        ok(await E("folio.S.crop")==iid and await tip() is None,'the next time you crop, no tip')
        await K('Escape')
        # start over from the Help menu
        await pg.click('#helpBtn'); await pg.click('text=Show the tips again'); await pg.wait_for_timeout(250)
        ok(await E("JSON.parse(localStorage.getItem('folio-tips'))")==[],'Help → "Show the tips again" forgets what you\'ve seen')
        await pg.mouse.dblclick(*c); await pg.wait_for_timeout(300)
        ok(await tip()=='crop','and the crop tip shows again')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
