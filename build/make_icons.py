"""Draws the app's PNG icons from src/site/icon.svg, using Chromium (already needed for the tests). Run it after changing the icon:

    python build/make_icons.py

Writes icon-192.png, icon-512.png, apple-touch-icon.png (180, no transparency, as iOS wants) and icon-maskable-512.png (full-bleed, with
the picture kept inside the middle 72% so a round or squircle crop never cuts it) next to the SVG."""
import asyncio, base64, pathlib, re
from playwright.async_api import async_playwright
SITE = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'site'
SVG = (SITE / 'icon.svg').read_text(encoding='utf-8')
BG = re.search(r'<rect width="512" height="512" rx="112" fill="(#[0-9A-Fa-f]{6})"/>', SVG)
assert BG, 'icon.svg should start with its rounded background'
ART = SVG.replace(BG.group(0), '').replace('</svg>', '').split('>', 1)[1]   # everything but the background and the <svg> wrapper
FULL = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="{BG.group(1)}"/>{ART}</svg>'
MASKABLE = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="{BG.group(1)}"/><g transform="translate(256 256) scale(.72) translate(-256 -256)">{ART}</g></svg>'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, svg, size, transparent in [('icon-192.png', SVG, 192, True), ('icon-512.png', SVG, 512, True), ('apple-touch-icon.png', FULL, 180, False), ('icon-maskable-512.png', MASKABLE, 512, False)]:
            pg = await b.new_page(viewport={'width': size, 'height': size})
            uri = 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode('utf-8')).decode()
            await pg.set_content(f'<style>html,body{{margin:0;background:transparent}}img{{display:block;width:{size}px;height:{size}px}}</style><img src="{uri}">')
            await pg.wait_for_timeout(150)
            (SITE / name).write_bytes(await pg.screenshot(omit_background=transparent))
            await pg.close()
            print('wrote', name, size)
        await b.close()
asyncio.run(main())
