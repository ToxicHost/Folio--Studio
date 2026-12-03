import asyncio, json
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank, SP
from pixels import HELPERS
# "Try another layout": the page's words and pictures poured into every layout of its size, its own pack first; nothing lost while
# stepping through layouts with fewer slots; back and forth; one undo back to the page as it was; your saved layouts included; a page
# no layout fits says so.
PIC="""(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#3366CC'; x.fillRect(0, 0, 300, 300);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'pic' }); return a.id; })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; K=pg.keyboard.press
        aid=await E(PIC+"()")
        # a feature page with a headline, body text and a picture of our own
        await E("""(aid => { const [pack, L] = findLayout('Feature, image right'); const np = instantiateLayout(pack, L);
          eachElement(np, e => { if (e.type === 'text' && e.role === 'headline') e.text = 'OUR HEADLINE'; if (e.type === 'text' && e.role === 'body' && !e.text) e.text = 'Our body copy, written by us.'; if (e.type === 'image') e.asset = aid; });
          folio.mutate(() => { folio.P.pages[0] = np; folio.S.sel = []; }, null, { structure: true }); folio.goPage(0); })""",aid)
        await pg.wait_for_timeout(400)
        orig=await E("trySig(folio.P.pages[0])")   # (text heights are worked out each time a page is drawn, so they're left out)
        texts=lambda: E("(() => { const o = []; eachElement(folio.P.pages[0], e => { if (e.type === 'text' && (e.text || '').trim()) o.push(e.text); }); return o; })()")
        pics=lambda: E("(() => { const o = []; eachElement(folio.P.pages[0], e => { if (e.type === 'image' && e.asset) o.push(e.asset); }); return o; })()")
        n=await E("layoutChoices(folio.P.pages[0]).length")
        first=await E("layoutChoices(folio.P.pages[0])[0].label")
        ok(n>=10,'a 2400 × 3200 page has plenty of layouts to try (%d)'%n)
        await E("folio.S.sel = []; selectionChanged()"); await pg.wait_for_timeout(200)
        btn=pg.locator('#inspector button:has-text("Try another layout")')
        ok(await btn.count()==1 and await pg.locator('#inspector button[aria-label="Next layout"]').count()==1,'the page settings have Try another layout, with back and next')
        await btn.click(); await pg.wait_for_timeout(300)
        t=await texts()
        ok(await E("trySig(folio.P.pages[0])")!=orig,'the page changes to another layout (%s)'%first)
        ok('OUR HEADLINE' in t,'our headline goes with it: %s'%t)
        ok(await pics()==[aid],'and so does our picture')
        ok('1 of %d'%n in await E("document.getElementById('toast').textContent"),'a note says which layout it is: %s'%await E("document.getElementById('toast').textContent"))
        # step through every one: nothing is lost even after layouts with fewer slots
        seen=[]; lost=0
        for i in range(n-1):
            await pg.locator('#inspector button[aria-label="Next layout"]').click(); await pg.wait_for_timeout(120)
            seen.append(await E("folio.P.pages[0].elements.length"))
        await pg.locator('#inspector button[aria-label="Next layout"]').click(); await pg.wait_for_timeout(200)
        t=await texts()
        ok('1 of %d'%n in await E("document.getElementById('toast').textContent") and 'OUR HEADLINE' in t and await pics()==[aid],'round all %d and back to the first: the headline and the picture are still there'%n)
        await pg.locator('#inspector button[aria-label="Previous layout"]').click(); await pg.wait_for_timeout(200)
        ok('%d of %d'%(n,n) in await E("document.getElementById('toast').textContent"),'back goes the other way, to the last one')
        # leftover content is reported
        has_left=False
        for i in range(n):
            await pg.locator('#inspector button[aria-label="Next layout"]').click(); await pg.wait_for_timeout(100)
            if 'didn’t fit' in await E("document.getElementById('toast').textContent"): has_left=True; break
        ok(has_left,'a layout without room for something says so, and that it comes back later')
        # one undo puts the page back exactly
        await pg.wait_for_timeout(200); await K('Control+z'); await pg.wait_for_timeout(300)
        now=await E("trySig(folio.P.pages[0])")
        if now!=orig:
            import difflib; print('  diff', [d for d in difflib.ndiff(json.dumps(json.loads(orig),indent=0).splitlines(), json.dumps(json.loads(now),indent=0).splitlines()) if d[:1] in '+-'][:12])
        ok(now==orig,'one Ctrl+Z puts the page back exactly as it was')
        # editing the page in between starts a fresh run from what's there now
        await E("folio.mutate(() => { eachElement(folio.P.pages[0], e => { if (e.type === 'text' && e.text === 'OUR HEADLINE') e.text = 'NEW HEADLINE'; }); })")
        await btn.click(); await pg.wait_for_timeout(300)
        ok('NEW HEADLINE' in await texts(),'after an edit, the next try starts from the page as it is now')
        await K('Control+z'); await pg.wait_for_timeout(300)
        # your own layouts are in the list
        await E("addUserLayout(layoutFromPage(folio.P.pages[0], 'My own feature', false))")
        ok(await E("layoutChoices(folio.P.pages[0]).some(c => c.label === 'My own feature')"),'a layout you saved at this size is one of the choices')
        # the page menu
        await pg.click('#tabPages'); await pg.locator('#pagesPanel .pmore, #pagesPanel button[aria-label*="Page options"], #pagesPanel button:has-text("⋯")').first.click() if await pg.locator('#pagesPanel .pmore').count() else None
        # an odd page size
        await E("folio.mutate(() => { folio.P.pages[0].w = 1234; folio.P.pages[0].h = 777; }, null, { structure: true })"); await pg.wait_for_timeout(200)
        await E("tryLayout(1)")
        ok('no layouts' in await E("document.getElementById('toast').textContent"),'a page no layout fits says there are none to try')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
