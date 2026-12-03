import asyncio,json
from playwright.async_api import async_playwright
from harness import SP, APP, KIT_CARD, fill_copy, ok, watch, finish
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
        NP=await E('peachStudio.P.pages.length')   # 13 on the PEACH kit, 1 for a character profile
        # click the headline to select
        box=await E("(()=>{const e=peachStudio.P.pages[0].elements.find(x=>x.role==='headline');const g=document.querySelector(`#stage [data-id='${e.id}']`).getBoundingClientRect();return [g.left+g.width/2,g.top+g.height/2,e.id,e.x,e.y]})()")
        await pg.mouse.click(box[0],box[1]); await pg.wait_for_timeout(200)
        sel=await E("peachStudio.S.sel"); ok(sel==[box[2]],'click selects headline')
        # drag it 40 screen px right
        await pg.mouse.move(box[0],box[1]); await pg.mouse.down(); await pg.mouse.move(box[0]+20,box[1]+5,steps=4); await pg.mouse.move(box[0]+40,box[1]+10,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(200)
        pos=await E(f"(()=>{{const e=peachStudio.P.pages[0].elements.find(x=>x.id==='{box[2]}');return [e.x,e.y]}})()")
        ok(pos[0]>box[3]+100,'drag moves element (x %s -> %s)'%(box[3],pos[0]))
        # undo
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(200)
        pos2=await E(f"(()=>{{const e=peachStudio.P.pages[0].elements.find(x=>x.id==='{box[2]}');return [e.x,e.y]}})()")
        ok(abs(pos2[0]-box[3])<0.01,'undo restores position')
        await pg.keyboard.press('Control+Shift+z'); await pg.wait_for_timeout(200)
        pos3=await E(f"peachStudio.P.pages[0].elements.find(x=>x.id==='{box[2]}').x")
        ok(abs(pos3-pos[0])<0.01,'redo reapplies')
        # arrow nudge
        await pg.keyboard.press('Shift+ArrowDown'); await pg.wait_for_timeout(100)
        y=await E(f"peachStudio.P.pages[0].elements.find(x=>x.id==='{box[2]}').y"); ok(abs(y-(pos[1]+10))<.01,'shift+arrow nudges 10')
        # resize the art frame via handle
        art=await E("(()=>{const e=peachStudio.P.pages[0].elements.find(x=>x.role==='art');return [e.id,e.w,e.h]})()")
        # click art center
        ab=await E(f"(()=>{{const g=document.querySelector(`#stage [data-id='{art[0]}']`).getBoundingClientRect();return [g.left+g.width/2,g.top+g.height/2]}})()")
        await pg.mouse.click(ab[0],ab[1]); await pg.wait_for_timeout(200)
        ok(await E("peachStudio.S.sel[0]")==art[0],'click on art frame selects art (not ornaments)')
        hd=await E("(()=>{const r=document.querySelector('#overlay [data-h=se]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        await pg.mouse.move(*hd); await pg.mouse.down(); await pg.mouse.move(hd[0]-30,hd[1]-10,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(200)
        wh=await E(f"(()=>{{const e=peachStudio.P.pages[0].elements.find(x=>x.id==='{art[0]}');return [e.w,e.h]}})()")
        ok(wh[0]<art[1] and abs(wh[0]/wh[1]-art[1]/art[2])<0.01,'corner resize keeps 2:3 ratio %s'%wh)
        # rotate via handle
        rh=await E("(()=>{const r=document.querySelector('#overlay [data-h=rot]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        await pg.mouse.move(*rh); await pg.mouse.down(); await pg.mouse.move(rh[0]+80,rh[1]+20,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(150)
        rot=await E(f"peachStudio.P.pages[0].elements.find(x=>x.id==='{art[0]}').rot"); ok(abs(rot)>1,'rotate handle rotates (%s°)'%rot)
        await pg.screenshot(path=SP+'s3.png')
        await pg.keyboard.press('Control+z'); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(150)
        # draw a rectangle
        await pg.keyboard.press('r')
        st=await E("(()=>{const r=document.getElementById('stage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        await pg.mouse.move(st[0]+60,st[1]+400); await pg.mouse.down(); await pg.mouse.move(st[0]+160,st[1]+480,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(200)
        last=await E("(()=>{const e=peachStudio.P.pages[0].elements.at(-1);return [e.type,Math.round(e.w),Math.round(e.h),peachStudio.S.tool]})()")
        ok(last[0]=='rect' and last[1]>300 and last[3]=='select','draw rectangle %s'%last)
        # duplicate + delete
        n0=await E("peachStudio.P.pages[0].elements.length")
        await pg.keyboard.press('Control+d'); await pg.wait_for_timeout(100)
        ok(await E("peachStudio.P.pages[0].elements.length")==n0+1,'ctrl+d duplicates')
        await pg.keyboard.press('Delete'); await pg.wait_for_timeout(100)
        ok(await E("peachStudio.P.pages[0].elements.length")==n0,'delete removes')
        # text tool + quick edit
        await pg.keyboard.press('t')
        await pg.mouse.click(st[0]+60,st[1]+620); await pg.wait_for_timeout(300)
        qe=await E("!!document.querySelector('.quickEdit textarea')"); ok(qe,'text tool opens quick editor')
        await pg.keyboard.type('Page {page} of {pages}')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        t=await E("(()=>{const e=peachStudio.P.pages[0].elements.at(-1);return [e.type,e.text,document.querySelector(`#stage [data-id='${e.id}'] text`).textContent]})()")
        ok(t[1]=='Page {page} of {pages}' and t[2]=='Page 01 of %d'%NP,'token text renders: %s'%t[2])
        # marquee select
        await pg.keyboard.press('Escape')
        await pg.mouse.move(st[0]+5,st[1]+st[3]-5); await pg.mouse.down(); await pg.mouse.move(st[0]+st[2]-5,st[1]+st[3]-60,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(150)
        ms=await E("peachStudio.S.sel.length"); ok(ms>=2,'marquee selects footer items (%s)'%ms)
        await pg.screenshot(path=SP+'s4.png')
        # align left (multi)
        # layers tab
        await pg.click('#tabLayers'); await pg.wait_for_timeout(150)
        rows=await E("document.querySelectorAll('.lrow').length"); ok(rows==await E("peachStudio.P.pages[0].elements.length"),'layers list shows all elements (%s)'%rows)
        # hide via eye on first row
        await pg.click('.lrow:nth-child(1) button[aria-label="Hide layer"]'); await pg.wait_for_timeout(150)
        ok(await E("peachStudio.P.pages[0].elements.at(-1).hidden===true"),'eye toggles hidden')
        await pg.keyboard.press('Control+z')
        # page add via template
        await pg.click('#tabPages')
        await pg.click('#addPageBtn'); await pg.click('text=From a layout…'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SP+'s5.png')
        await pg.click('.tpl:nth-child(5)'); await pg.wait_for_timeout(400)
        ok(await E("peachStudio.P.pages.length")==NP+1 and await E("peachStudio.S.pageIdx")==1,'template page added after current')
        # folio token on new page
        fol=await E("(()=>{const pg=peachStudio.P.pages[Math.min(2,peachStudio.P.pages.length-1)];return pg.elements.find(e=>e.text==='{page}')?'ok':'none'})()")
        # preview
        await pg.keyboard.press('p'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SP+'s6.png')
        await pg.keyboard.press('p')
        await b.close()
        return errs
finish(asyncio.run(main()))
