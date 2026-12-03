import asyncio
from playwright.async_api import async_playwright
from harness import ok, finish, APP, watch, SP
# Sample projects: "Try a sample" on the start screen opens a finished zine and a finished comic as new projects of your own: the
# zine's four pages filled with pictures Folio paints itself and their copy, the comic's two pages with pictures in every panel,
# balloons lettered from its script, and its textures; both exportable; undo can't take the sample apart; and none of it is PEACH.
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page(); watched.append(watch(pg)); E=pg.evaluate
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        ok(await pg.locator('.hside button:has-text("A zine")').count()==1 and await pg.locator('.hside button:has-text("A comic")').count()==1,'the start screen offers a sample zine and a sample comic')
        await pg.locator('.hside button:has-text("A zine")').click(); await pg.wait_for_timeout(2500)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        z=await E("""(() => { const P = folio.P; let pics = 0, empty = 0, texts = 0, blank = 0; P.pages.forEach(p => eachElement(p, e => { if (e.type === 'image') { if (e.asset && assets.get(e.asset)) pics++; else empty++; } if (e.type === 'text') { texts++; if (!(e.text || '').trim()) blank++; } }));
          return { name: P.name, pages: P.pages.length, pics, empty, texts, blank, theme: P.themeId, head: P.pages[0].elements.find(e => e.name === 'Masthead').text, undo: HIST.undo.length }; })()""")
        ok(z['name'].startswith('Low Tide') and z['pages']==4 and z['theme']=='coast','the zine opens as its own project, four pages in Coastal Paper: %s'%z)
        ok(z['pics']==4 and z['empty']==0,'every frame has a picture Folio painted')
        ok(z['blank']==0 and z['head']=='LOW TIDE','every text is written (the masthead says LOW TIDE)')
        await pg.screenshot(path=SP+'t47_zine.png')
        px=await E("(async () => { const bmp = await createImageBitmap(await folio.rasterize(folio.P.pages[0], { scale: .1 })); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d'); x.drawImage(bmp, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 4 * 37) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return s.size; })()")
        ok(px>60,'the cover exports as a full colourful picture (%d different colours)'%px)
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages.length")==4 and await E("folio.P.pages[0].elements.find(e => e.name === 'Masthead').text")=='LOW TIDE','undo can’t take the sample apart')
        # the comic
        await E("openHome()"); await pg.wait_for_timeout(500)
        await pg.locator('.hside button:has-text("A comic")').click(); await pg.wait_for_timeout(3000)
        c=await E("""(() => { const P = folio.P; const o = { name: P.name, pages: P.pages.length, theme: P.themeId, pics: 0, empty: 0, balloons: 0, sfx: 0, tex: 0, clipped: 0 };
          P.pages.forEach(p => eachElement(p, e => { if (e.type === 'image') { if (e.asset) o.pics++; else o.empty++; } if (e.type === 'text' && e.balloon) o.balloons++; if (e.type === 'text' && !e.balloon && e.text) o.sfx++; if (e.type === 'texture') { o.tex++; if (e.clip) o.clipped++; } })); return o; })()""")
        ok(c['name'].startswith('The Signal') and c['pages']==2 and c['theme']=='mono','the comic opens as its own project, two pages in Mono Ink: %s'%c)
        ok(c['pics']==7 and c['empty']==0,'all seven panels have pictures')
        ok(c['balloons']==7 and c['sfx']==1,'its script is lettered: 7 balloons and a sound effect')
        ok(c['tex']==2 and c['clipped']==2,'and it has speed lines and a screentone, clipped into their panels')
        await pg.screenshot(path=SP+'t47_comic.png')
        await E("folio.goPage(1)"); await pg.wait_for_timeout(600); await pg.screenshot(path=SP+'t47_comic2.png')
        names=await E("projects.map(p => p.name)")
        ok(any(n.startswith('Low Tide') for n in names) and any(n.startswith('The Signal') for n in names),'each sample is a separate project in your list: %s'%names)
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
