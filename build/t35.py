import asyncio, json, time
from playwright.async_api import async_playwright
from harness import ok, watch, finish, open_blank
# Lighter pictures (Phase C9): the Images tab shows small thumbnails instead of the full-size pictures, they're made when a picture comes in
# and for older pictures that don't have one, they survive saving and reopening, they stay out of project files, and many big pictures are fine.
BIG="""(async n => { const files = [];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('canvas'); c.width = 2400; c.height = 3200; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, 'hsl(' + (i * 37 % 360) + ',70%,60%)'); g.addColorStop(1, 'hsl(' + (i * 37 % 360 + 90) + ',60%,25%)');
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = 'bold 400px sans-serif'; x.fillText(String(i + 1), 200, 900);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); files.push({ file: new File([blob], 'big ' + (i + 1) + '.png', { type: 'image/png' }) });
  }
  const t0 = performance.now(); const n0 = await addToTray(files); return [n0, performance.now() - t0]; })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched); E=pg.evaluate
        await pg.click('#tabImages'); await pg.wait_for_timeout(200)
        n,ms=await E(BIG,12)
        await pg.wait_for_timeout(800)
        ok(n==12 and await pg.locator('#imagesPanel .imgcell').count()==12,'twelve full-size pictures (2400 x 3200) come in: %d ms'%ms)
        info=await E("""(() => folio.P.tray.map(t => { const a = assets.get(t.asset); return { thumb: a.thumb instanceof Blob, kb: a.thumb ? Math.round(a.thumb.size / 1024) : 0, full: Math.round(a.blob.size / 1024), url: !!a.thumbUrl, w: a.w, h: a.h }; }))()""")
        ok(all(i['thumb'] and i['url'] and i['kb']<60 and i['kb']*5<i['full'] for i in info),'each has a small thumbnail (%d to %d KB, against %d KB for the picture)'%(min(i['kb'] for i in info),max(i['kb'] for i in info),info[0]['full']))
        sizes=await E("[...document.querySelectorAll('#imagesPanel .imgthumb img')].map(i => [i.naturalWidth, i.naturalHeight, i.src === assets.get(folio.P.tray[0].asset).thumbUrl || i.src.startsWith('blob:')])")
        ok(all(s[0]<=320 and s[1]<=320 and s[0]>0 for s in sizes),'the tab shows the thumbnails, not the pictures: %s'%sizes[:2])
        ok(await E("[...document.querySelectorAll('#imagesPanel .imgthumb img')].every(i => i.src !== assets.get(folio.P.tray[0].asset).url)"),'(not the full-size addresses)')
        # still placing the full picture
        await pg.click('#imagesPanel .imgplace >> nth=0'); await pg.wait_for_timeout(300)
        ok(await E("assets.get(folio.P.pages[0].elements.at(-1).asset).w")==2400,'clicking a thumbnail still places the real picture')
        # saved with the picture, and not in a project file
        await E("folio.saveNow()"); await pg.reload(); await pg.wait_for_timeout(2000)
        await pg.click('#tabImages'); await pg.wait_for_timeout(500)
        ok(await E("folio.P.tray.every(t => assets.get(t.asset).thumb instanceof Blob && !!assets.get(t.asset).thumbUrl)"),'after closing and reopening the thumbnails are still there (kept with each picture)')
        pf=await E("projectFileBlob().then(b => b.text())"); o=json.loads(pf)
        ok(all('thumb' not in a for a in o['assets']) and 'thumb' not in pf.replace('thumbnail',''),'a project file doesn\'t carry them (it would only make it bigger)')
        # an older picture without a thumbnail gets one
        await E("(async () => { const a = assets.get(folio.P.tray[0].asset); a.thumb = undefined; if (a.thumbUrl) URL.revokeObjectURL(a.thumbUrl); a.thumbUrl = undefined; a.thumbTried = false; await idbPut('assets', stripAsset(a)); })()")
        await E("renderImages()"); await pg.wait_for_function("assets.get(folio.P.tray[0].asset).thumbUrl"); await pg.wait_for_timeout(300)
        ok(await E("assets.get(folio.P.tray[0].asset).thumb instanceof Blob") and await E("document.querySelector('#imagesPanel .imgthumb img').src") == await E("assets.get(folio.P.tray[0].asset).thumbUrl"),'a picture from before thumbnails gets its own the first time the tab is drawn, and the tab shows it')
        # a project opened from a file
        await E("(async () => { const o = JSON.parse(await projectFileBlob().then(b => b.text())); o.project.id = uid('proj'); o.project.name = 'From a file'; for (const a of o.assets) assets.delete(a.id); await importProjectFile(new File([JSON.stringify(o)], 'p.folio.json')); })()"); await pg.wait_for_timeout(1500)
        await pg.click('#tabImages'); await pg.wait_for_timeout(1500)
        ok(await E("folio.P.name")=='From a file' and await E("folio.P.tray.every(t => assets.get(t.asset).thumb instanceof Blob)") and await pg.locator('#imagesPanel .imgthumb img').count()==12,'pictures arriving in a project file get thumbnails too')
        # unused pictures are let go
        urls=await E("""(async () => {
          const c = document.createElement('canvas'); c.width = 500; c.height = 400; c.getContext('2d').fillRect(0, 0, 500, 400);
          const blob = await new Promise(r => c.toBlob(r, 'image/png')); await addToTray([{ file: new File([blob], 'only here.png', { type: 'image/png' }) }]);
          const t = folio.P.tray.at(-1), a = assets.get(t.asset), u = !!a.thumbUrl; folio.P.tray = folio.P.tray.filter(x => x !== t); await gcAssets(); return [u, assets.has(t.asset)]; })()""")
        ok(urls==[True,False],'when a picture is no longer used, its thumbnail goes with it')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
