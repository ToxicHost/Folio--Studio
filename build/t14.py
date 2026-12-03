import asyncio, base64, os, pathlib, shutil, subprocess
from playwright.async_api import async_playwright
from PIL import Image, ImageChops
from harness import SP, APP, ART, OUT, ok, watch, skip, finish
# Optional: does Inkscape draw an exported SVG the way the browser does? Needs Inkscape: set INKSCAPE to its command-line
# program (inkscape.com on Windows), or have `inkscape` on the PATH. Without it this suite just reports SKIP.
INK=os.environ.get('INKSCAPE') or shutil.which('inkscape')
if not INK or not pathlib.Path(INK).exists(): skip('t14 needs Inkscape. Set INKSCAPE to its command-line program (inkscape.com on Windows), or put inkscape on your PATH.')
SANS="Arial, Liberation Sans, Helvetica, DejaVu Sans, sans-serif"
# Every effect again, but harder: rotated, stacked, stretched. (Embedded fonts are left out on purpose: Inkscape ignores them.)
BUILD=r"""async (art64) => {
  const bin = atob(art64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const a = await addAsset(new Blob([u], { type: 'image/png' }), { kind: 'image', name: 'art.png' });
  const pg = folio.P.pages[0], SANS = %r;
  const T = (x, y, p) => newText(x, y, { font: SANS, weight: 900, leading: p.size * 1.1, ...p });
  const els = [
    T(250, 350, { w: 1800, text: 'Rotated', size: 300, color: '#FF0000', rot: -8, gradient: { to: '#0000FF', angle: 0 }, outline: { color: '#000000', width: 12, only: false }, shadow: { dx: 20, dy: 20, blur: 10, color: '#888888', opacity: 1 } }),
    T(200, 800, { w: 2000, text: 'STRETCH', size: 300, color: '#00AA00', fit: true, outline: { color: '#FF00FF', width: 10, only: false } }),
    Object.assign(newShape('rect', 300, 1350, 800, 500), { fill: '#FF0000', gradient: { to: '#0000FF', angle: 45 }, radius: 60, rot: 15 }),
    { id: uid(), type: 'path', kind: 'star', name: 'Star', x: 1500, y: 1250, w: 700, h: 700, rot: 20, fill: '#FF0000', gradient: { to: '#00AA00', angle: 90 }, stroke: '#000000', strokeW: 10 },
    newImage(300, 2050, 700, 1000, { asset: a.id, fit: 'cover', filter: 'duotone', duo: ['#FF0000', '#0000FF'], brightness: 10, rot: 10, radius: 80 }),
    T(1150, 2150, { w: 1200, text: 'Marked up', size: 220, weight: 700, color: '#000000', rot: 5, highlight: { color: '#FFFF00', padX: 40, padY: 16, radius: 30 } }),
  ];
  folio.mutate(() => { pg.elements.push(...els); pg.bg = '#FFFFFF'; pg.gradient = { to: '#EEEEFF', angle: 90 }; }, null, { structure: true });
  return els.map(e => e.id);
}""" % SANS
def inkscape(*args):
    env=dict(os.environ,INKSCAPE_PROFILE_DIR=str(OUT/'inkscape-profile'))   # keep Inkscape's settings out of the user's profile
    return subprocess.run([INK,*args],capture_output=True,text=True,errors='replace',env=env,timeout=300)
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':900})
        pg=await ctx.new_page(); watched.append(watch(pg))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        ids=await pg.evaluate(BUILD,base64.b64encode(pathlib.Path(ART).read_bytes()).decode()); await pg.wait_for_timeout(800)
        svg=pathlib.Path(SP+'inkscape_page.svg'); svg.write_bytes((await pg.evaluate("folio.exportSVGString(folio.P.pages[0], { pixels: false })")).encode('utf-8'))
        one=await ctx.new_page(); watched.append(watch(one))
        await one.set_viewport_size({'width':768,'height':1024})
        await one.goto(svg.resolve().as_uri()); await one.wait_for_timeout(1500)
        await one.screenshot(path=SP+'inkscape_chromium.png')
        await b.close()
    out=pathlib.Path(SP+'inkscape_render.png')
    r=inkscape('--export-type=png','--export-filename='+str(out),'--export-width=768','--export-background=#ffffff','--export-background-opacity=1',str(svg))
    ok(r.returncode==0 and out.exists(),'Inkscape opens the exported SVG and draws it')
    a=Image.open(SP+'inkscape_chromium.png').convert('RGB'); c=Image.open(out).convert('RGB')
    ok(c.size==a.size==(768,1024),'it comes out the same size as the browser\'s: %s'%(c.size,))
    g=ImageChops.difference(a,c).convert('L')
    cells=[]
    for row in range(4):
        for col in range(3):
            px=list(g.crop((col*256,row*256,(col+1)*256,(row+1)*256)).getdata()); cells.append(sum(px)/len(px))
    avg=sum(cells)/len(cells)
    ok(avg<1.5 and max(cells)<4,'Inkscape and the browser draw it the same way (average difference %.2f of 255, worst region %.2f)'%(avg,max(cells)))
    q=inkscape('--query-all',str(svg))
    lines=[l.split(',')[0] for l in q.stdout.splitlines()]
    ok(all(('x_'+i) in lines for i in ids),'every element is its own object in Inkscape (%d objects found)'%len(lines))
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
