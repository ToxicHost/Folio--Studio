import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, FONTS, KIT_CARD, fill_copy, ok, watch, finish
# fixture -> (family, style, weight) the app should work out for it.
# The WOFF2 files can't be read for a name table, so those come from the file name; the OTF is read from its name table.
FILES={
    'eb-garamond-latin-400-normal.woff2':('EB Garamond','normal',400),
    'eb-garamond-latin-400-italic.woff2':('EB Garamond','italic',400),
    'lato-latin-400-normal.woff2':('Lato','normal',400),
    'lato-latin-700-normal.woff2':('Lato','normal',700),
    'Z003-MediumItalic.otf':('Z003','italic',500),
}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
        pg=await ctx.new_page()
        errs=watch(pg)
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        await pg.click(KIT_CARD); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await pg.click('#tabPages'); await pg.wait_for_timeout(200)
        # fill copy on page 1 via page inspector button
        await fill_copy(pg,400)
        # upload fonts
        await pg.set_input_files('#fileFont',[str(FONTS/n) for n in FILES])
        await pg.wait_for_timeout(1500)
        fonts=await pg.evaluate("[...peachStudio.assets.values()].filter(a=>a.kind==='font').map(a=>[a.name,a.family,a.style,a.weight,!!a.face,a.error||''])")
        got={f[0]:f[1:] for f in fonts}
        for n,(fam,sty,wt) in FILES.items():
            g=got.get(n); ok(g is not None and g[:3]==[fam,sty,wt] and g[3] and not g[4],'%s -> %s'%(n,g))
        ok(await pg.evaluate("[...uploadedFamilies()].sort().join()")=='EB Garamond,Lato,Z003','the uploaded body, sans and calligraphy fonts show as added')
        await pg.screenshot(path=SP+'s2.png')
        await b.close()
        return errs
finish(asyncio.run(main()))
