import asyncio,json,pathlib,sys
from playwright.async_api import async_playwright
B=pathlib.Path(__file__).resolve().parent
PRIV=B.parent/'src'/'peach'   # masters.json (the kit's SVG masters) and the templates.json made from them: part of every edition
sys.stdout.reconfigure(encoding='utf-8',errors='replace')  # Windows consoles default to cp1252
async def main():
    masters=json.loads((PRIV/'masters.json').read_text(encoding='utf-8'))
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        await pg.set_content('<html><body></body></html>')
        await pg.add_script_tag(path=str(B/'convert.js'))
        out=await pg.evaluate('m=>convertMasters(m)',masters)
        await b.close()
    (PRIV/'templates.json').write_bytes(json.dumps(out,separators=(',',':'),ensure_ascii=False).encode('utf-8'))  # bytes: always UTF-8, whatever the OS
    print(len(json.dumps(out)))
    for t in out: print(t['index'],[ (e['type'],e['name']) for e in t['elements']][:3], t['elements'][1]['bw'],t['elements'][1]['bh'])
asyncio.run(main())
