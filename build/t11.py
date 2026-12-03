import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, FONTS, PEACH, ok, watch, finish
# Phase 1: start screen and Design tab.
DUPES=r"""(() => { const c = {}; document.querySelectorAll('[id]').forEach(e => c[e.id] = (c[e.id] || 0) + 1); return Object.entries(c).filter(([k, v]) => v > 1).map(([k, v]) => k + ' x' + v); })()"""
WHO=r"""(() => { const a = document.activeElement; return a.classList.contains('hkind') ? a.querySelector('b').textContent : a.classList.contains('tcard') ? (a.title || a.textContent.trim()) : a.className; })()"""
CHOSEN=r"""document.querySelector('.hkind[aria-pressed=true] b').textContent"""
async def boot(b,watched):
    """A fresh browser profile on the start screen. Returns the page, its evaluate and its keyboard.press."""
    pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page()
    watched.append(watch(pg))
    await pg.goto(APP); await pg.wait_for_timeout(1500)
    return pg,pg.evaluate,pg.keyboard.press
async def skip_tour(pg):
    if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()

        # ---- what's chosen is marked, and keyboard focus starts there
        pg,E,K=await boot(b,watched)
        ok(await E("document.querySelectorAll('.hkind[aria-pressed=true]').length")==1 and not await E("!!document.querySelector('.hthemes')"),'start screen marks one kind as chosen, and has no row of looks (that is chosen after the project exists, in the Design tab)')
        edge=await E("[getComputedStyle(document.querySelector('.hkind[aria-pressed=true]')).borderColor,getComputedStyle(document.querySelector('.hkind[aria-pressed=false]')).borderColor]")
        ok(edge[0]!=edge[1],'the chosen kind is visibly highlighted %s'%edge)
        ok(await E("document.querySelector('#tools [data-tool=select]').getAttribute('aria-pressed')")=='true','Select tool starts highlighted')
        ok(await E(WHO)=='Zine or magazine','start screen opens with the chosen kind focused')

        # ---- 1.5 arrow keys move between kinds and choose as they go
        await K('ArrowRight'); ok(await E(WHO)=='Poster or print' and await E(CHOSEN)=='Poster or print','ArrowRight moves to the next kind and chooses it')
        for _ in range(3): await K('ArrowLeft')
        ok(await E(WHO)=='Character profile','ArrowLeft stops at the first kind')
        await K('End'); ok(await E(WHO)=='Blank page','End jumps to the last kind')
        ok(await E("(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()"),'the card you move to is scrolled into view')
        await K('Home'); ok(await E(WHO)=='Character profile','Home jumps to the first kind')
        # the card below the one with focus, worked out from where the cards are on screen (more kinds than fit on one row wrap)
        BELOW=r"""(() => { const c = [...document.querySelectorAll('.hkind')], r = document.activeElement.getBoundingClientRect(), cx = r.left + r.width / 2, mid = k => { const q = k.getBoundingClientRect(); return q.left + q.width / 2; };
          const next = c.filter(k => k.getBoundingClientRect().top > r.top + 5); if (!next.length) return null; const top = Math.min(...next.map(k => k.getBoundingClientRect().top));
          return next.filter(k => Math.abs(k.getBoundingClientRect().top - top) < 5).sort((p, q) => Math.abs(mid(p) - cx) - Math.abs(mid(q) - cx))[0].querySelector('b').textContent; })()"""
        want=await E(BELOW); await K('ArrowDown'); ok(want is not None and await E(WHO)==want,'ArrowDown moves to the card below: %s'%want)
        await K('ArrowUp'); ok(await E(WHO)=='Character profile','ArrowUp moves back up')
        await K('ArrowRight'); want=await E(BELOW); await K('ArrowDown'); ok(want is not None and await E(WHO)==want,'ArrowDown from the second card lands on the nearest card in the next row: %s'%want)
        await K('End')   # (the last card keeps the one tab stop)
        await K('Tab'); ok(await E("document.activeElement.classList.contains('hname')"),'Tab then reaches the project name')
        await pg.screenshot(path=SP+'p1_start.png')
        # a mouse click doesn't strand the keyboard
        await pg.click('.hkind >> nth=0')
        for _ in range(9): await K('ArrowRight')   # more than there are kinds: it stops at the last
        ok(await E(WHO)=='Blank page' and await E(CHOSEN)=='Blank page','arrow keys keep working after a click: %s'%await E(CHOSEN))
        # global shortcuts stay quiet while the start screen is open; Escape works wherever focus is
        await K('r'); await K('p')
        ok(await E("[folio.S.tool,folio.S.preview]")==['select',False],'tool shortcuts do nothing behind the start screen')
        await K('Escape'); ok(not await E("!!document.getElementById('home')"),'Escape closes the start screen')
        await pg.evaluate("openHome(); document.activeElement.blur()")
        await K('Escape'); ok(not await E("!!document.getElementById('home')"),'Escape closes it even when nothing in it has focus')

        # ---- Enter creates, with the kind you arrowed to; the look is chosen next, in the Design tab
        pg,E,K=await boot(b,watched)
        await K('ArrowRight')
        ok(await E(CHOSEN)=='Poster or print','arrows pick a kind: %s'%await E(CHOSEN))
        await K('Enter'); await pg.wait_for_timeout(1200)
        st=await E("[folio.P.themeId,folio.P.pages.length,folio.P.pages[0].pack,folio.P.pages[0].w,KIND_LAYOUTS.poster.length,!!document.getElementById('home'),document.getElementById('tabDesign').getAttribute('aria-selected')]")
        ok(st==['studio',st[4],'posters',2400,st[4],False,'true'],'Enter creates the project with the chosen kind (a poster, not a social post) in the first look, and opens the Design tab to choose another: %s'%st)
        await skip_tour(pg)
        await pg.click('#designPanel .tcard[title="Riso Print"]'); await pg.wait_for_timeout(300)
        ok(await E("folio.P.themeId")=='riso','choosing a look in the Design tab restyles the project')

        # ---- 1.2 PEACH has no colours of its own, so a customized theme starts from the page you're on
        if PEACH:
            pg,E,K=await boot(b,watched)
            await pg.click('.hkind:has-text("PEACH Summertime kit")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200); await skip_tour(pg)
            await E("folio.goPage(2)"); await pg.wait_for_timeout(300)
            before=await E("folio.exportSVGString(folio.P.pages[2],{pixels:true})")
            await pg.click('#tabDesign'); await pg.click('text=Customize'); await pg.wait_for_timeout(500)
            st=await E("[ROLES.every(r=>theme().colors[r]===folio.P.pages[2].palette[r]), theme().label, DESIGN.editing===theme().id]")
            ok(st==[True,'PEACH Summertime (mine)',True],'Customize on PEACH copies the current page\'s colours: %s'%st)
            ok(await E("folio.exportSVGString(folio.P.pages[2],{pixels:true})")==before,'the page you customized from looks exactly the same')

        # ---- 1.3 themes whose fonts aren't installed say so
        pg,E,K=await boot(b,watched)
        await pg.click('text=Create project'); await pg.wait_for_timeout(1200); await skip_tour(pg)
        await E(r"""(() => {
          createTheme(theme(), { label: 'Odd fonts', fonts: { ...theme().fonts, headline: 'Zzyzx Display', body: 'Zzyzx Display, Zzyzx Text' } });
          createTheme(theme(), { label: 'Plain fonts', fonts: { ...theme().fonts, headline: 'Arial, Liberation Sans, Helvetica, DejaVu Sans', body: 'Georgia, Liberation Serif, Times New Roman, DejaVu Serif' } });
          DESIGN.editing = null; showTab('design');
        })()""")
        await pg.wait_for_timeout(300)
        odd=pg.locator('#designPanel .tcard[title="Odd fonts"] .tfont')
        ok(await odd.count()==1 and await odd.inner_text()=='Fonts not installed','a theme whose fonts are missing is marked "Fonts not installed"')
        ok('Zzyzx Display' in (await odd.get_attribute('title') or ''),'the marker names the missing font')
        ok(await pg.locator('#designPanel .tcard[title="Plain fonts"] .tfont').count()==0,'a theme with installed fonts has no marker')
        await pg.screenshot(path=SP+'p1_design.png')
        await pg.set_input_files('#fileFont',str(FONTS/'lato-latin-400-normal.woff2')); await pg.wait_for_timeout(1500)
        await pg.click('#fontsBtn'); await pg.wait_for_timeout(300)
        fam=pg.locator('#dlg table.fonts input.txt').first
        await fam.fill('Zzyzx Display'); await fam.press('Tab'); await pg.wait_for_timeout(800)
        await K('Escape'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#designPanel .tcard[title="Odd fonts"] .tfont').count()==0,'adding the font to the project clears the marker')

        # ---- 1.4 previews are cached, cheap to redraw, and never share element ids
        pg,E,K=await boot(b,watched)
        await pg.click('text=Create project'); await pg.wait_for_timeout(1200); await skip_tour(pg)
        r=await E(r"""(async () => {
          const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          for (let i = 0; i < 25; i++) { const b = BUILTIN_THEMES[i % BUILTIN_THEMES.length]; createTheme(b, { label: 'Extra ' + i, colors: { ...(b.colors || DEFAULT_PALETTE), headline: '#' + ((0x203040 + i * 0x0b1c2d) & 0xffffff).toString(16).padStart(6, '0') } }); }
          DESIGN.editing = null; setTheme('studio'); showTab('design'); await frames();
          const out = { themes: allThemes().length }; let n = 0; const real = renderSample; renderSample = (...a) => { n++; return real(...a); };
          try {
            DESIGN.previews.clear(); renderDesign(); out.cold = n;
            n = 0; const t0 = performance.now(); renderDesign(); out.warmMs = performance.now() - t0; out.warm = n;
            n = 0; editTheme(allThemes().find(x => x.label === 'Extra 3'), x => { x.label = 'Renamed'; }); await frames(); out.rename = n;
            n = 0; editTheme(allThemes().find(x => x.label === 'Renamed'), x => { x.colors.headline = '#123456'; }); await frames(); out.recolour = n;
            const t = theme(), a = themePreview(t), c = themePreview(t);
            out.freshIds = a !== c && !a.includes('PFX') && a.replace(/tv\d+_/g, '') === c.replace(/tv\d+_/g, '');
          } finally { renderSample = real; }
          return out;
        })()""")
        ok(r['themes']>=30 and r['cold']>=r['themes'],'%d themes drawn from scratch: %d previews made'%(r['themes'],r['cold']))
        ok(r['warm']==0 and r['warmMs']<150,'redrawing the Design tab reuses them: %d new previews, %.1f ms'%(r['warm'],r['warmMs']))
        ok(r['rename']==0,'renaming a theme doesn\'t redraw its preview')
        ok(r['recolour']==1,'recolouring a theme redraws just that preview (%d)'%r['recolour'])
        ok(r['freshIds'],'every use of a cached preview gets its own element ids')
        d=await E(DUPES); ok(d==[],'no duplicate element ids with the Design tab open %s'%d[:3])
        await E("openHome()"); await pg.wait_for_timeout(300)
        d=await E(DUPES); ok(d==[],'no duplicate element ids with the start screen open over it %s'%d[:3])
        lru=await E(r"""(() => {
          DESIGN.previews.clear();
          const th = i => ({ id: 'lru' + i, colors: { paper: '#ffffff', key: '#000000', headline: '#' + (0x100000 + i * 4099).toString(16).slice(0, 6), secondary: '#ff0000', tint: '#eeeeee' }, fonts: theme().fonts });
          for (let i = 0; i < 150; i++) themePreview(th(i));
          const size = DESIGN.previews.size; let n = 0; const real = renderSample; renderSample = (...a) => { n++; return real(...a); };
          try { themePreview(th(149)); const recent = n; n = 0; themePreview(th(0)); return { size, recent, oldest: n }; } finally { renderSample = real; }
        })()""")
        ok(lru['size']<=120 and lru['recent']==0 and lru['oldest']==1,'the preview cache drops the least recently used first: %s'%lru)
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
