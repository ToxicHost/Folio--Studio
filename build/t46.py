import asyncio
from playwright.async_api import async_playwright
from harness import ok, finish, open_blank, SP
from pixels import HELPERS
# Lettering from a script: how a script is read (pages, panels, kinds from the bracketed note, captions, sound effects, balloon numbers,
# art notes left out), balloons landing in the right panels in reading order (and right to left for manga), alternating sides, tails
# pointing down into the panel, the next page, a page you don't have, one undo, and the dialog from Insert → Comics.
SCRIPT="""PAGE 1
PANEL 1
Wide shot of the harbour at night.
CAPTION: The harbour, midnight.
1. MIRA: Did you hear that?
2. JO (whisper): Stay quiet.
PANEL 2
MIRA (thought): Something's out there...
PANEL 3
SFX: KRAKOOM!
JO (shout): RUN!
PAGE 2
PANEL 1
MIRA (radio): Base, do you copy?
PAGE 3
PANEL 1
JO: Nobody's coming."""
FRAMES="""(() => { const mk = () => { const p = newPage({ w: 2400, h: 3600, bg: '#FFFFFF' });
  p.elements.push(newImage(120, 120, 1056, 1600, { name: 'A' }), newImage(1224, 120, 1056, 1600, { name: 'B' }), newImage(120, 1768, 2160, 1700, { name: 'C' })); return p; };
  folio.mutate(() => { folio.P.pages = [mk(), mk()]; folio.S.pageIdx = 0; folio.S.sel = []; }, null, { structure: true }); })"""
INSIDE="""(() => { const out = []; folio.P.pages.forEach((p, pi) => { const fr = p.elements.filter(e => e.type === 'image');
  for (const e of p.elements) if (e.type === 'text') { const c = [e.x + e.w / 2, e.y + e.h / 2], f = fr.find(f => c[0] > f.x && c[0] < f.x + f.w && c[1] > f.y && c[1] < f.y + f.h);
    out.push({ page: pi, frame: f ? f.name : null, kind: e.balloon ? e.balloon.kind : 'sfx', text: e.text, x: e.x, y: e.y, w: e.w, h: e.h, tx: e.balloon && e.balloon.tx, ty: e.balloon && e.balloon.ty }); } });
  return out; })()"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate
        r=await E("(s => parseScript(s))",SCRIPT)
        ok([len(x['panels']) for x in r['pages']]==[3,1,1],'the script has 3 pages, with 3, 1 and 1 panels')
        ok([i['kind'] for i in r['pages'][0]['panels'][0]]==['caption','speech','whisper'],'a caption, speech, and a whisper from “(whisper)”')
        ok(r['pages'][0]['panels'][0][1]['who']=='MIRA','balloon numbers are dropped from the name')
        ok([i['kind'] for i in r['pages'][0]['panels'][2]]==['sfx','shout'] and r['pages'][1]['panels'][0][0]['kind']=='radio' and r['pages'][0]['panels'][1][0]['kind']=='thought','SFX, shout, thought and radio')
        ok(r['skipped']==['Wide shot of the harbour at night.'],'the art note is left out')
        await E(FRAMES); await pg.wait_for_timeout(300)
        res=await E("(s => letterScript(s))",SCRIPT); await pg.wait_for_timeout(400)
        ok(res['balloons']==7 and res['missing']==1,'7 balloons lettered, and 1 more is waiting for a third page: %s'%res)
        got=await E(INSIDE)
        p1=[(g['frame'],g['kind']) for g in got if g['page']==0]
        ok(p1==[('A','caption'),('A','speech'),('A','whisper'),('B','thought'),('C','sfx'),('C','shout')],'each lands in its panel in reading order: %s'%p1)
        a=[g for g in got if g['page']==0 and g['frame']=='A']
        ok(a[0]['y']<a[1]['y']<a[2]['y'],'down the panel in order')
        ok(a[1]['x']<300 and a[2]['x']+a[2]['w']>900,'alternating sides: the first on the left, the next on the right')
        ok(all(g['ty']>g['h'] for g in got if g['kind'] not in ('caption','sfx')),'every tail points down, below its balloon')
        ok([(g['frame'],g['kind'],g['text']) for g in got if g['page']==1]==[('A','radio','Base, do you copy?')],'PAGE 2 goes onto the next page')
        await pg.screenshot(path=SP+'t46_lettered.png')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.pages.every(p => p.elements.every(e => e.type === 'image'))"),'one Ctrl+Z takes every balloon away')
        # manga: right to left
        await E("setReading(true)")
        await E("(s => letterScript(s))","PANEL\nA: one\nPANEL\nB: two"); await pg.wait_for_timeout(300)
        got=await E(INSIDE)
        ok([g['frame'] for g in got]==['B','A'],'reading right to left, the first panel is the one on the right')
        await E("setReading(false)"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
        # the dialog
        await pg.click('#tabInsert'); await pg.locator('#insertPanel button.ipill:has-text("Comics")').click(); await pg.wait_for_timeout(300)
        await pg.locator('#insertPanel button:has-text("Letter from a script…")').click(); await pg.wait_for_timeout(300)
        await pg.locator('#dlg textarea[aria-label="Script"]').fill('just an art note'); await pg.locator('#dlg .dfoot button:has-text("Letter it")').click(); await pg.wait_for_timeout(300)
        ok(await E("document.getElementById('dlg').open") and 'Nothing to letter' in await E("document.getElementById('toast').textContent"),'a script with no NAME: lines letters nothing and leaves the dialog open')
        await pg.locator('#dlg textarea[aria-label="Script"]').fill('MIRA: Hello!'); await pg.locator('#dlg .dfoot button:has-text("Letter it")').click(); await pg.wait_for_timeout(400)
        ok(not await E("document.getElementById('dlg').open") and await E("folio.P.pages[0].elements.some(e => e.text === 'Hello!' && e.balloon)"),'Letter it puts a balloon in the first panel and closes')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
