import asyncio, base64, pathlib, xml.etree.ElementTree as ET
from playwright.async_api import async_playwright
from PIL import Image, ImageChops, ImageStat
from harness import SP, APP, ART, FONTS, ok, watch, finish
# Phase 2, end to end: one page using every effect, exported through the real Export dialog in every format.
SANS="Arial, Liberation Sans, Helvetica, DejaVu Sans, sans-serif"
BUILD=r"""async (art64) => {
  const bin = atob(art64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const a = await addAsset(new Blob([u], { type: 'image/png' }), { kind: 'image', name: 'art.png' });
  const pg = folio.P.pages[0], SANS = %r;
  const title = newText(200, 200, { w: 2000, text: 'EFFECTS', font: SANS, weight: 900, size: 360, leading: 400, color: '#FF0000', outline: { color: '#0000FF', width: 16, only: false }, shadow: { dx: 24, dy: 24, blur: 14, color: '#00AA00', opacity: .8 } });
  const sub = newText(200, 760, { w: 2000, text: 'Soft, loud and bright', font: SANS, weight: 700, size: 150, leading: 190, color: '#000000', highlight: { color: '#FFFF00', padX: 40, padY: 16, radius: 24 } });
  const rect = newShape('rect', 200, 1100, 1000, 500); Object.assign(rect, { fill: '#FF0000', gradient: { to: '#0000FF', angle: 0 }, radius: 40 });
  const star = { id: uid(), type: 'path', kind: 'star', name: 'Star', x: 1400, y: 1050, w: 700, h: 700, rot: 0, fill: '#00AA00', stroke: 'none', strokeW: 0 };
  const img = newImage(200, 1800, 800, 1200, { asset: a.id, fit: 'cover', filter: 'duotone', duo: ['#FF0000', '#0000FF'] });
  folio.mutate(() => { pg.elements.push(title, sub, rect, star, img); pg.bg = '#FFFFFF'; pg.gradient = { to: '#EEEEFF', angle: 90 }; }, null, { structure: true });
}""" % SANS
async def dl(pg, action):
    async with pg.expect_download(timeout=120000) as d:
        await action()
    v=await d.value; path=SP+'out_'+v.suggested_filename; await v.save_as(path); return path
async def export(pg, fmt):
    await pg.click('#exportBtn'); await pg.wait_for_timeout(300)
    await pg.select_option('#dlg select.sel', fmt)
    await pg.check('#dlg input[name=rng][value=cur]')
    return await dl(pg, lambda: pg.click('#dlg .dfoot .primary'))
def count(im,box,test):
    px=im.crop(box).convert('RGB').getdata()
    return sum(1 for p in px if test(p))
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
        pg=await ctx.new_page(); watched.append(watch(pg))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        await pg.evaluate(BUILD,base64.b64encode(pathlib.Path(ART).read_bytes()).decode()); await pg.wait_for_timeout(600)
        await pg.screenshot(path=SP+'p2_page.png')

        # PNG: every effect is in the pixels
        png=Image.open(await export(pg,'png')).convert('RGB')
        ok(png.size==(2400,3200),'PNG is full size %s'%(png.size,))
        L,R=png.getpixel((230,1350)),png.getpixel((1170,1350))
        ok(L[0]>200 and L[2]<70 and R[2]>200 and R[0]<70,'PNG: the gradient runs red to blue %s %s'%(L,R))
        ok(png.getpixel((1750,1400))[1]>120 and png.getpixel((1750,1400))[0]<60,'PNG: the star is there')
        ok(count(png,(400,2000,700,2600),lambda q:q[1]>15)==0,'PNG: the duotone picture has no green in it (red to blue only)')
        ok(count(png,(160,744,200,938),lambda q:q[0]>240 and q[1]>240 and q[2]<60)>800,'PNG: the highlight box is behind the subtitle')
        ok(count(png,(200,220,1800,560),lambda q:q[2]>200 and q[0]<60 and q[1]<60)>2000,'PNG: the title has its blue outline')
        ok(count(png,(200,200,2200,700),lambda q:q[1]>q[0]+60 and q[1]>q[2]+60)>1500,'PNG: the soft green echo is behind the title')
        top,bot=png.getpixel((10,10)),png.getpixel((10,3190))
        ok(top[0]>=252 and bot[0]<246 and bot[2]>=250,'PNG: the page background fades %s to %s'%(top,bot))

        # JPEG and PDF
        jpg=Image.open(await export(pg,'jpg')).convert('RGB')
        L,R=jpg.getpixel((230,1350)),jpg.getpixel((1170,1350))
        ok(jpg.size==(2400,3200) and L[0]>180 and R[2]>180,'JPEG has the same page %s %s'%(L,R))
        pdf=open(await export(pg,'pdf'),'rb').read()
        ok(pdf.startswith(b'%PDF') and pdf.count(b'/Type /Page ')==1 and len(pdf)>20000,'PDF is one real page (%d KB)'%(len(pdf)//1024))

        # SVG: well-formed, carries every effect as plain SVG, and is self-contained (renders on its own like the PNG does)
        svgpath=await export(pg,'svg')
        text=open(svgpath,encoding='utf-8').read()
        try: ET.fromstring(text.encode('utf-8')); wf=True
        except ET.ParseError as e: wf=False; print('XML error:',e)
        ok(wf,'SVG is well-formed XML')
        for what,needle in [('the outline','paint-order="stroke"'),('the blur','<feGaussianBlur'),('the highlight','<g fill="#FFFF00"><rect'),('gradients','<linearGradient'),('the star','<path d="M'),('the duotone','<feComponentTransfer'),('the picture, embedded','href="data:image/png')]:
            ok(needle in text,'SVG carries %s'%what)
        one=await ctx.new_page(); watched.append(watch(one))
        await one.set_viewport_size({'width':768,'height':1024})
        await one.goto(pathlib.Path(svgpath).as_uri()); await one.wait_for_timeout(1200)
        await one.screenshot(path=SP+'p2_svg.png')
        shot=Image.open(SP+'p2_svg.png').convert('RGB')
        diff=sum(ImageStat.Stat(ImageChops.difference(png.resize(shot.size,Image.LANCZOS),shot)).mean)/3
        ok(diff<8,'the SVG opened on its own looks like the PNG (average difference %.1f of 255)'%diff)

        # Inkscape and Illustrator ignore fonts embedded in an SVG, so the dialog says so, but only once fonts have been added
        async def svg_note():
            await pg.click('#exportBtn'); await pg.wait_for_timeout(300)
            await pg.select_option('#dlg select.sel','svg'); await pg.wait_for_timeout(100)
            t=await pg.locator('#dlg p.note').first.inner_text(); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            return t
        ok('ignore embedded fonts' not in await svg_note(),'the SVG note stays short while no fonts have been added')
        await pg.set_input_files('#fileFont',str(FONTS/'lato-latin-400-normal.woff2')); await pg.wait_for_timeout(1500)
        ok('Inkscape and Illustrator ignore embedded fonts' in await svg_note(),'...and warns that Inkscape and Illustrator ignore embedded fonts once some are added')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
