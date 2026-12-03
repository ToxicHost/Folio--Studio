import asyncio
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank
from pixels import HELPERS
# Text styles: make one from a text, give it to others (on another page too), change one and Update (all follow, one undo), Reset a
# text that wandered off, the note and buttons following edits, Delete (texts keep their look), and the styles surviving a reload.
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; K=pg.keyboard.press
        await E("folio.mutate(() => { folio.P.pages.push(newPage()); }, null, { structure: true })")
        A=await E("__add({ x: 200, y: 200, w: 1200, text: 'Alpha', size: 140, leading: 160, color: '#FF0000', font: '@headline', weight: 900 })")
        B=await E("__add({ x: 200, y: 800, w: 1200, text: 'Beta', size: 50, color: '@key', font: '@body' })")
        C=await E("(() => { const e = newText(200, 200, { text: 'Gamma', size: 60, font: '@body' }); folio.mutate(() => { folio.P.pages[1].elements.push(e); }, null, { structure: true }); return e.id; })()")
        el=lambda i: E("(id => { let f; for (const p of folio.P.pages) eachElement(p, e => { if (e.id === id) f = e; }); return f; })",i)
        sel=lambda i,pi=0: E("(a => { folio.goPage(a[1]); folio.S.sel = [a[0]]; selectionChanged(); })",[i,pi])
        await sel(A); await pg.wait_for_timeout(200)
        ok(await pg.locator('#inspector .isec h3:has-text("Text style")').count()==1,'text has a Text style section')
        await pg.locator('#inspector button:has-text("New style…")').click(); await pg.wait_for_timeout(200)
        await pg.locator('#dlg input').fill('Headline'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        st=await E("folio.P.textStyles")
        a=await el(A)
        ok(len(st)==1 and st[0]['name']=='Headline' and a.get('tstyle')==st[0]['id'] and st[0]['props']['size']==140,'New style… makes “Headline” from the text, and the text uses it')
        ok('1 text uses this style' in await pg.locator('#inspector .isec:has-text("Text style") .note').text_content(),'the note says one text uses it')
        sid=st[0]['id']
        await sel(B); await pg.wait_for_timeout(200)
        await pg.locator('#inspector select[aria-label="Text style"]').select_option(sid); await pg.wait_for_timeout(300)
        bb=await el(B)
        ok(bb['size']==140 and bb['color']=='#FF0000' and bb['font']=='@headline' and bb['text']=='Beta','choosing it gives another text the look, keeping its words')
        await sel(C,1); await pg.wait_for_timeout(200)
        await pg.locator('#inspector select[aria-label="Text style"]').select_option(sid); await pg.wait_for_timeout(300)
        ok((await el(C))['size']==140,'and a text on another page')
        # change one, the buttons and note follow without a rebuild
        await sel(A); await pg.wait_for_timeout(200)
        ok(await pg.locator('#inspector button:has-text("Update “Headline”")').is_hidden(),'no Update button while the text matches its style')
        await E("(id => folio.mutate(() => { let f; eachElement(folio.P.pages[0], e => { if (e.id === id) f = e; }); f.size = 200; f.color = '#0000FF'; }))",A); await pg.wait_for_timeout(200)
        ok(await pg.locator('#inspector button:has-text("Update “Headline”")').is_visible() and 'differs' in await pg.locator('#inspector .isec:has-text("Text style") .note').text_content(),'once it differs, Update and Reset appear and the note says so')
        await pg.locator('#inspector button:has-text("Update “Headline”")').click(); await pg.wait_for_timeout(300)
        sizes=[(await el(x))['size'] for x in (A,B,C)]; cols=[(await el(x))['color'] for x in (A,B,C)]
        ok(sizes==[200,200,200] and cols==['#0000FF']*3,'Update changes every text using the style, on every page: %s %s'%(sizes,cols))
        ok('3 texts changed' in await E("document.getElementById('toast').textContent"),'and says how many')
        await E("document.activeElement && document.activeElement.blur()"); await K('Control+z'); await pg.wait_for_timeout(300)
        sizes=[(await el(x))['size'] for x in (A,B,C)]
        ok(sizes==[200,140,140] and (await E("folio.P.textStyles[0].props.size"))==140,'one undo puts the style and the other texts back: %s'%sizes)
        # reset a wandering text
        await pg.locator('#inspector button:has-text("Reset to style")').click(); await pg.wait_for_timeout(300)
        a=await el(A)
        ok(a['size']==140 and a['color']=='#FF0000' and a['text']=='Alpha','Reset to style puts its look back and keeps its words')
        # survives a reload
        await E("folio.saveNow && folio.saveNow()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_timeout(2000)
        ok(len(await E("folio.P.textStyles || []"))==1,'the style is still there after a reload')
        # delete
        await sel(B); await pg.wait_for_timeout(200)
        await pg.locator('#inspector button:has-text("Delete style")').click(); await pg.wait_for_timeout(300)
        bb=await el(B)
        ok(await E("(folio.P.textStyles || []).length")==0 and 'tstyle' not in bb and bb['size']==140,'Delete style leaves the texts looking as they did, with no style')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
