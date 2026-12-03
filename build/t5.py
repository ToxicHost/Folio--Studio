import asyncio,json,os
from pathlib import Path
from playwright.async_api import async_playwright
from PIL import Image
from harness import SP, APP, ROOT, FIXTURES, COPY, ok, watch, skip, finish
# Needs the original PEACH editor (PEACH_Page_Editor.html). We don't ship it: set PEACH_KIT_HTML, or copy it to build/fixtures/.
if not COPY: skip('t5 compares the PEACH kit pages, with their text, against the original editor, so it only runs on the owner’s copy (python build/build.py makes it where private/peach/peach_copy.json exists)')
KIT=Path(os.environ.get('PEACH_KIT_HTML') or FIXTURES/'PEACH_Page_Editor.html')
if not KIT.is_file(): skip('t5 needs the original PEACH kit HTML. Set PEACH_KIT_HTML to its path, or copy it to build/fixtures/PEACH_Page_Editor.html')
copy=json.loads((ROOT/'private'/'peach'/'peach_copy.json').read_text(encoding='utf-8'))
def write(name,text): Path(SP+name).write_text(text,encoding='utf-8')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1440,'height':1000})
        o=await ctx.new_page()
        await o.goto(KIT.resolve().as_uri()); await o.wait_for_timeout(800); await o.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
        # original's default project is "blank"; duplicate isn't needed: fill pages 1,4,11,13
        for i in [0,3,10,12]:
            await o.select_option('#pageSelect',str(i)); await o.wait_for_timeout(150)
            await o.fill('#nameText',copy[i]['character']); await o.fill('#bodyText',copy[i]['body']); await o.fill('#quoteText',copy[i]['accent'])
            await o.click('#apply'); await o.wait_for_timeout(300)
            svg=await o.evaluate("peachTest.makeSVG(false,false).svg")
            write(f'orig_{i}.svg',svg)
        await o.wait_for_timeout(900)  # autosave
        legacy=await o.evaluate("localStorage.getItem('peach-page-editor-projects-v3')")
        ok(legacy is not None,'legacy editor saved to localStorage')
        s=await ctx.new_page()
        errs=watch(s)
        await s.goto(APP); await s.wait_for_timeout(1800)
        info=await s.evaluate("[folio.P.name, folio.P.pages.length, folio.P.pages[0].elements.find(e=>e.role==='headline').text, folio.P.pages[10].elements.find(e=>e.role==='body').text.slice(0,30)]")
        ok(info[2]==copy[0]['character'] and info[1]==13,'migrated legacy project: %s'%info)   # (the name comes from the private text, never written here)
        for i in [0,3,10,12]:
            svg=await s.evaluate(f"folio.exportSVGString(folio.P.pages[{i}],{{pixels:true}})")
            write(f'new_{i}.svg',svg)
        # rasterize both for comparison
        r=await ctx.new_page()
        for i in [0,3,10,12]:
            for tag in ['orig','new']:
                await r.set_viewport_size({'width':600,'height':800})
                write('wrap.html',f'<body style="margin:0"><img src="{tag}_{i}.svg" style="width:600px;height:800px">')
                await r.goto(Path(SP+'wrap.html').as_uri())
                await r.wait_for_timeout(300)
                await r.screenshot(path=SP+f'{tag}_{i}.png')
        await b.close()
        return errs
errs=asyncio.run(main())
for i in [0,3,10,12]:
    a=Image.open(SP+f'orig_{i}.png'); bb=Image.open(SP+f'new_{i}.png')
    c=Image.new('RGB',(1210,800),(50,50,50)); c.paste(a,(0,0)); c.paste(bb,(610,0)); c.save(SP+f'cmp_{i}.png')
finish(errs)
