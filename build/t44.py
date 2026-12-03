import asyncio, re
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank
from pixels import HELPERS
# Printing (Export → PDF for printing): the booklet order (8|1, 2|7, 6|3, 4|5; padded to a multiple of 4; swapped when reading right
# to left), the mini-zine sheet (top row 5 4 3 2 upside down, bottom row 6 7 8 1), real pixels on the sheets (which page is where,
# the upside-down row really turned), crop marks in the margin and nothing on the page, and the dialog producing a PDF with one page
# per sheet.
COLS=['#FF0000','#00AA00','#0000FF','#FFFF00','#FF00FF','#00FFFF','#000000','#FF8800']
def near(px,hexes):
    rgb=lambda h:(int(h[1:3],16),int(h[3:5],16),int(h[5:7],16))
    return min(range(len(hexes)),key=lambda i:sum(abs(a-b) for a,b in zip(px[:3],rgb(hexes[i]))))
SHEETS="""(async a => { const [how, marks, rtl] = a; if (rtl) setReading(true); else setReading(false);
  const sheets = await printSheets(folio.P.pages.slice(0, 8), how, { scale: .1, quality: .95, marks });
  const out = [];
  for (const s of sheets) { const bmp = await createImageBitmap(new Blob([s.jpeg], { type: 'image/jpeg' })); const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0); out.push({ w: cv.width, h: cv.height, wpt: s.wpt, hpt: s.hpt, at: pts => pts.map(([x, y]) => Array.from(cx.getImageData(Math.round(x), Math.round(y), 1, 1).data)) }); }
  window.__sheets = out; return out.map(s => [s.w, s.h, Math.round(s.wpt), Math.round(s.hpt)]); })"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate
        # ---- the order
        o=await E("imposeOrder(8, 'booklet').map(s => s.slots.map(x => x.page))")
        ok(o==[[7,0],[1,6],[5,2],[3,4]],'8 pages as a booklet: 8|1, 2|7, 6|3, 4|5 (%s)'%o)
        o=await E("imposeOrder(5, 'booklet').map(s => s.slots.map(x => x.page))")
        ok(o==[[None,0],[1,None],[None,2],[3,4]],'5 pages are padded to 8 with blanks: %s'%o)
        o=await E("(() => { setReading(true); const r = imposeOrder(4, 'booklet').map(s => s.slots.map(x => x.page)); setReading(false); return r; })()")
        ok(o==[[0,3],[2,1]],'reading right to left, each spread is swapped: %s'%o)
        o=await E("imposeOrder(8, 'mini')[0].slots.map(x => [x.page, x.flip])")
        ok(o==[[4,True],[3,True],[2,True],[1,True],[5,False],[6,False],[7,False],[0,False]],'the mini-zine: top row 5 4 3 2 upside down, bottom row 6 7 8 1')
        # ---- eight pages, each its own colour with a white square in its top left corner
        cols=COLS
        await E("""(cols => folio.mutate(() => { const P = folio.P; P.pages = cols.map((c, i) => { const p = newPage({ name: 'P' + (i + 1), bg: c, w: 1275, h: 1650 }); const sq = newShape('rect', 0, 0, 300, 300); sq.fill = '#FFFFFF'; p.elements.push(sq); return p; }); folio.S.pageIdx = 0; }, null, { structure: true }))""",cols)
        dims=await E(SHEETS,['mini',False,False])
        ok(dims[0][:2]==[510,330] and dims[0][2:]==[1224,792],'the mini-zine is one sheet of 4 × 2 pages (17 × 11 in for 4¼ × 5½ in pages): %s'%dims)
        cw,ch=127.5,165
        got=[]
        for k in range(8):
            x=(k%4)*cw+cw*.6; y=(k//4)*ch+ch*.6
            got.append(near((await E("(a => __sheets[0].at([a])[0])",[x,y])),cols))
        ok(got==[4,3,2,1,5,6,7,0],'each panel holds the right page: %s'%got)
        top=await E("(a => __sheets[0].at(a))",[[cw-8,ch-8],[8,8]])
        bot=await E("(a => __sheets[0].at(a))",[[cw*1+8,ch+8],[cw*2-8,ch*2-8]])
        ok(min(top[0][:3])>230 and min(top[1][:3])<230 and min(bot[0][:3])>230 and min(bot[1][:3])<230,'the top row is really upside down (its white corner is at the bottom right), the bottom row the right way up')
        # ---- booklet
        dims=await E(SHEETS,['booklet',False,False])
        ok(len(dims)==4 and dims[0][:2]==[255,165],'8 pages make 4 sheet sides of two pages each: %s'%dims)
        lv=await E("__sheets[0].at([[80, 100]])[0]"); rv=await E("__sheets[0].at([[200, 100]])[0]"); l=near(lv,cols); r=near(rv,cols)
        ok([l,r]==[7,0],'the first sheet side has page 8 on the left and page 1 on the right (%s %s)'%(lv[:3],rv[:3]))
        # ---- crop marks, one page per sheet with its bleed
        await E("folio.mutate(() => { folio.P.pages.forEach(p => { p.bleed = 38; }); })")
        dims=await E(SHEETS.replace('scale: .1','scale: .5'),['pages',True,False])
        s=dims[0]
        ok(s[0]==round(637.5+150) and s[1]==825+150,'with marks, each sheet is the page with its bleed plus half an inch round it: %s'%s)
        sl=75; bl=19   # half an inch at 150 px an inch; the bleed, 38 page px at half scale
        dark=lambda pts: E("(a => Math.min(...a.map(([x, y]) => { let m = 255; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) m = Math.min(m, ...__sheets[0].at([[x + dx, y + dy]])[0].slice(0, 3)); return m; })))",pts)
        ok(await dark([[sl+bl-40, sl+bl]])<150 and await dark([[sl+bl, sl+bl-40]])<150,'there are hairlines in the margin, in line with the trim at each corner')
        ok(await dark([[8,8],[sl+bl-40, sl+bl+60],[sl+bl+60, 8]])>230,'and nothing elsewhere in the margin')
        yb=975-sl-bl   # the bottom trim line (the top left corner of the page is white)
        ok(await dark([[sl+bl-6, yb]])<120 and await dark([[sl-12, yb]])<150,'the page keeps its bleed inside the marks, and the marks stop short of it')
        await E("setReading(false)")
        # ---- the dialog
        await pg.keyboard.press('Control+e'); await pg.wait_for_timeout(400)
        await pg.locator('#dlg select').first.select_option('print'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#dlg select[aria-label="Print layout"]').is_visible(),'choosing PDF for printing shows the print layouts')
        await pg.locator('#dlg select[aria-label="Print layout"]').select_option('booklet'); await pg.wait_for_timeout(200)
        ok('fold and staple' in await E("document.getElementById('dlg').textContent") and await E("document.querySelector('#dlg input[name=rng][value=all]').checked"),'Booklet explains itself and takes all the pages')
        await E("[...document.querySelectorAll('#dlg select')].find(s => [...s.options].some(o => o.textContent.includes('%'))).selectedIndex = 2")
        async with pg.expect_download() as dl:
            await pg.locator('#dlg .dfoot button:has-text("Export")').click()
        d=await dl.value; data=open(await d.path(),'rb').read()
        ok(data[:5]==b'%PDF-' and len(re.findall(rb'/Type /Page ',data))==4 and d.suggested_filename.endswith('_booklet.pdf'),'Export makes a booklet PDF with 4 pages (%s)'%d.suggested_filename)
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
