import asyncio,json,zipfile,io,struct
from playwright.async_api import async_playwright
from PIL import Image
from harness import SP, APP, ART, KIT_CARD, HEAD, PEACH, fill_copy, ok, watch, finish
async def dl(pg, action):
    async with pg.expect_download(timeout=120000) as d:
        await action()
    v=await d.value; path=SP+'out_'+v.suggested_filename; await v.save_as(path); return path
async def export(pg, fmt, rng='cur'):
    await pg.click('#exportBtn'); await pg.wait_for_timeout(300)
    await pg.select_option('#dlg select.sel', fmt)
    await pg.check(f'#dlg input[name=rng][value={rng}]')
    return await dl(pg, lambda: pg.click('#dlg .dfoot .primary'))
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
        E=lambda js: pg.evaluate(js)
        await fill_copy(pg,300)
        # select art and upload image via inspector dropzone
        art=await E("peachStudio.P.pages[0].elements.find(x=>x.role==='art').id")
        await E(f"peachStudio.S.sel=['{art}'];peachStudio.changed({{nosave:true}})"); await pg.wait_for_timeout(200)
        async with pg.expect_file_chooser() as fc: await pg.click('.dropzone')
        await (await fc.value).set_files(ART); await pg.wait_for_timeout(800)
        a=await E(f"peachStudio.P.pages[0].elements.find(x=>x.id==='{art}').asset"); ok(bool(a),'image placed into art frame')
        note=await E("[...document.querySelectorAll('#inspector .note')].map(n=>n.textContent).join(' | ')"); ok('ppi' in note,'ppi note: '+note.split('|')[0])
        # crop mode via double click + wheel zoom
        ab=await E(f"(()=>{{const g=document.querySelector(`#stage [data-id='{art}']`).getBoundingClientRect();return [g.left+g.width/2,g.top+g.height/2]}})()")
        await pg.mouse.dblclick(ab[0],ab[1]); await pg.wait_for_timeout(200)
        ok(await E("peachStudio.S.crop")==art,'double-click enters crop mode')
        await pg.mouse.move(*ab); await pg.mouse.wheel(0,-300); await pg.wait_for_timeout(200)
        z=await E(f"peachStudio.P.pages[0].elements.find(x=>x.id==='{art}').zoom"); ok(z>1.1,'wheel zooms image in crop (%s)'%z)
        await pg.mouse.move(*ab); await pg.mouse.down(); await pg.mouse.move(ab[0]+30,ab[1],steps=4); await pg.mouse.up(); await pg.wait_for_timeout(150)
        ox=await E(f"peachStudio.P.pages[0].elements.find(x=>x.id==='{art}').ox"); ok(ox>50,'drag pans image (ox %s)'%ox)
        await pg.screenshot(path=SP+'s7.png')
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        ok(await E("peachStudio.S.crop")==None,'Enter exits crop')
        # exports
        f=await export(pg,'png'); im=Image.open(f); ok(im.size==(2400,3200),'PNG size %s'%(im.size,)); ok(round(im.info.get('dpi',(0,))[0])==300,'PNG dpi %s'%(im.info.get('dpi'),))
        im.convert('RGB').resize((600,800)).save(SP+'exp_png.png')
        f=await export(pg,'fg'); im=Image.open(f).convert('RGBA'); 
        ok(im.getpixel((1500,1500))[3]==0 and im.getpixel((50,50))[3]==255,'foreground: art window transparent, paper opaque')
        im.resize((600,800)).save(SP+'exp_fg.png')
        f=await export(pg,'svg'); s=open(f,encoding='utf-8').read(); ok('<text' in s and HEAD in s,'SVG has live text'); ok('width="8in"' in s,'SVG sized 8in')
        f=await export(pg,'jpg'); im=Image.open(f); ok(im.format=='JPEG' and im.info.get('dpi')==(300,300),'JPEG dpi %s'%(im.info.get('dpi'),))
        if not PEACH: await E('duplicatePage(0);duplicatePage(0)')   # the kit has 13 pages; a single profile gets two copies so the multi-page exports have something to bundle
        NP=await E('peachStudio.P.pages.length')
        f=await export(pg,'pdf','all'); d=open(f,'rb').read(); ok(d.startswith(b'%PDF') and d.count(b'/Type /Page ')==NP,'PDF with %d pages (%d KB)'%(NP,len(d)//1024))
        f=await export(pg,'png','all'); z=zipfile.ZipFile(f); ok(len(z.namelist())==NP and z.testzip() is None,'ZIP of %d PNGs valid: %s'%(NP,z.namelist()[0]))
        # project file roundtrip
        await pg.click('#projectBtn')
        path=await dl(pg, lambda: pg.click('text=Download a copy'))
        pj=json.load(open(path,encoding='utf-8')); ok(pj['format']=='FOLIO-1' and len(pj['assets'])==1,'project file contains the image asset')
        n=await E("peachStudio.P.pages.length")
        await pg.set_input_files('#fileProject', path); await pg.wait_for_timeout(1500)
        nm=await E("peachStudio.P.name"); art2=await E("!!peachStudio.P.pages[0].elements.find(x=>x.role==='art').asset")
        ok('(copy)' in nm and art2,'import opens copy with image: '+nm)
        # reload persistence
        await pg.reload(); await pg.wait_for_timeout(1500)
        nm2=await E("peachStudio.P.name"); cnt=await E("document.querySelectorAll('#stage image').length")
        ok(nm2==nm and cnt>=(2 if PEACH else 1),'after reload, same project + art restored (%s images)'%cnt)
        await b.close()
        return errs
finish(asyncio.run(main()))
