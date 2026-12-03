import asyncio, json
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank
from pixels import HELPERS
# Saved versions (project menu → Versions…): saving one (named and unnamed), the list with a thumbnail, going back (two clicks, where
# you were saved first, one undo), deleting, surviving a reload, pictures kept by the clean-up, and never in a project file.
PIC="""(async () => { const c = document.createElement('canvas'); c.width = 32; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#123456'; x.fillRect(0, 0, 32, 32);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'v' }); return a.id; })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate
        aid=await E(PIC+"()")
        await E("(aid => folio.mutate(() => { const p = folio.P.pages[0]; p.elements.push(newText(100, 100, { text: 'First draft', name: 'T' })); p.elements.push(newImage(100, 400, 300, 300, { asset: aid })); }, null, { structure: true }))",aid)
        await pg.click('#projectBtn'); await pg.wait_for_timeout(200)
        await pg.locator('.menu-pop >> text=Versions…').click(); await pg.wait_for_timeout(300)
        ok('No versions yet' in await E("document.getElementById('dlg').textContent"),'Versions… opens, empty at first')
        await pg.locator('#dlg input[aria-label="Version name"]').fill('Draft one'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        rows=await E("[...document.querySelectorAll('#dlg .verRow b')].map(b => b.textContent)")
        ok(rows==['Draft one'] and await E("!!document.querySelector('#dlg .verThumb svg')"),'Enter saves a named version, listed with a thumbnail')
        ok(await E("document.getElementById('dlg').open"),'and the dialog stays open')
        # change the page, then go back
        await E("folio.mutate(() => { const p = folio.P.pages[0]; p.elements[0].text = 'Second draft'; p.elements.splice(1, 1); folio.P.pages.push(newPage()); }, null, { structure: true })")
        await pg.locator('#dlg button:has-text("Save a version")').click(); await pg.wait_for_timeout(300)
        rows=await E("[...document.querySelectorAll('#dlg .verRow b')].map(b => b.textContent)")
        ok(len(rows)==2 and rows[1]=='Draft one','an unnamed version is named by its date, newest first: %s'%rows)
        go=pg.locator('#dlg .verRow:has-text("Draft one") button:has-text("Go back")')
        await go.click(); await pg.wait_for_timeout(200)
        ok(await E("folio.P.pages[0].elements[0].text")=='Second draft' and 'Click again' in await go.text_content(),'the first click on Go back only asks for a second')
        await pg.locator('#dlg .verRow:has-text("Draft one") button:has-text("Click again")').click(); await pg.wait_for_timeout(400)
        ok(await E("folio.P.pages.length")==1 and await E("folio.P.pages[0].elements[0].text")=='First draft' and await E("folio.P.pages[0].elements.length")==2,'the second click puts the project back as it was at Draft one')
        rows=await E("[...document.querySelectorAll('#dlg .verRow b')].map(b => b.textContent)")
        ok(rows[0].startswith('Before going back to'),'where you were is saved as a version first: %s'%rows[0])
        await pg.locator('#dlg .dfoot button:has-text("Done")').click(); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages.length")==2 and await E("folio.P.pages[0].elements[0].text")=='Second draft','and Ctrl+Z undoes going back')
        # files and the clean-up
        blob=await E("(async () => JSON.parse(await (await projectFileBlob()).text()))()")
        ok('versions' not in blob['project'],'a project file has no versions in it')
        await E("gcAssets()"); await pg.wait_for_timeout(300)
        ok(await E("(id => !!assets.get(id))",aid),'a picture only a saved version uses is kept by the clean-up')
        # reload
        await E("folio.saveNow && folio.saveNow()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_timeout(2000)
        ok(await E("(folio.P.versions || []).length")==3,'versions survive a reload')
        await E("void versionsDialog()"); await pg.wait_for_timeout(300)
        await pg.locator('#dlg .verRow').first.locator('button:has-text("Delete")').click(); await pg.wait_for_timeout(200)
        ok(await E("(folio.P.versions || []).length")==2 and await pg.locator('#dlg .verRow').count()==2,'Delete removes one')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
