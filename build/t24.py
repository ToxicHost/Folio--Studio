import asyncio
from playwright.async_api import async_playwright
from harness import SP, PEACH, ok, watch, finish, open_blank
from pixels import HELPERS
# Phase 6.2: the fonts that come inside Folio. Checked in the page (registered, picked first by the built-in themes) and on real pixels
# from the export pipeline (embedded in what's drawn, no fake bold, variable weights and widths working).
FAMILIES=['Anton','Archivo Black','Bangers','Comic Neue','DM Serif Display','EB Garamond','Inter','Lato','Noto Serif Display','Playfair Display','Purisa','Space Grotesk','Z003']   # (Purisa and Z003, PEACH's script faces, since the kit joined the release)
BUILTIN=['studio','pop','riso','mono','neon','forest','coast','citrus','night']
async def boot(b,watched):
    pg=await open_blank(b,watched,helpers=HELPERS)
    return pg,pg.evaluate,pg.keyboard.press
async def width(E,font,weight=400,text='Hamburgefonstiv',style='normal'):
    """Width of the ink of one line of text in `font`, through the export pipeline (page points)."""
    await E("(() => { folio.mutate(() => { folio.P.pages[0].elements.length = 0; }); })()")
    await E("(p => __add(p))",dict(x=200,y=400,w=2000,text=text,font=font,size=200,leading=240,weight=weight,style=style,color='#000000'))
    box=await E("__bbox(0, .25)")
    return box[2]-box[0]

async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg,E,K=await boot(b,watched)
        # ---- registered and loaded
        st=await E("""(() => Object.fromEntries(%s.map(f => [f, [...document.fonts].filter(x => x.family.replace(/"/g, '') === f).map(x => x.status)])))()"""%FAMILIES)
        ok(all(st[f] and all(s=='loaded' for s in st[f]) for f in FAMILIES),'all thirteen families are registered and loaded: %s'%{f:len(v) for f,v in st.items()})
        ok(await E("[...document.fonts].some(f => f.family.replace(/\"/g, '') === 'Noto Serif Display ExtraCondensed Black' && f.status === 'loaded')"),'and PEACH\'s Extra Condensed Black name is there too')
        ok(await E("%s.every(f => hasFontInstalled(f))"%FAMILIES),'Folio counts them as available')
        ok(await E("BUNDLED_FONTS.length")==25,'twenty-five font files, each its own face (four of them Purisa, one Z003)')
        size=await E("document.documentElement.outerHTML.length")
        ok(size<3_000_000,'the page stays under 3 MB, the PEACH kit and fonts and all (%.2f MB)'%(size/1e6))

        # ---- the built-in themes ask for them first
        stacks=await E("BUILTIN_THEMES.filter(t => t.colors).map(t => [t.id, familyList(t.fonts.headline)[0], familyList(t.fonts.body)[0], familyList(t.fonts.sans)[0]])")
        bad=[s for s in stacks if not all(f in FAMILIES for f in s[1:])]
        ok(not bad and len(stacks)==len(BUILTIN)-0 or not bad,'every built-in theme names a bundled font first for headline, body and labels: %s'%(bad or [s[0] for s in stacks]))
        miss=await E("BUILTIN_THEMES.map(t => [t.id, themeMissingFonts(t)])")
        ok(all(m==[] for _,m in miss),'so none of them shows "Fonts not installed": %s'%[m for m in miss if m[1]])
        if PEACH:
            ok(await E("themeMissingFonts(BUILTIN_THEMES.find(t => t.id === 'peach'), true)")==[],'PEACH\'s headline and body fonts are covered too')

        # ---- drawn in the export, not borrowed from the computer
        for other,what in [('ZzNoSuchFont','whatever the computer falls back on'),('Arial, Liberation Sans, sans-serif','Arial')]:
            await width(E,other); await E("__shot('other', 0, .25)")
            await width(E,'Anton')
            d=await E("__diff('other', 0, .25)")
            ok(d>1500,'text in Anton is drawn in Anton, not in %s: %d pixels differ'%(what,d))
        # no fake bold over display faces that only come in one weight
        for fam in ['Anton','Archivo Black','DM Serif Display']:
            await width(E,fam,400); await E("__shot('w400', 0, .25)")
            await width(E,fam,900)
            d=await E("__diff('w400', 0, .25)")
            ok(d==0,'%s looks the same at any weight, no smeared "bold" on top: %d pixels differ'%(fam,d))
        # variable fonts really vary
        w3=await width(E,'Inter',300); w9=await width(E,'Inter',900)
        ok(w9>w3*1.12,'Inter\'s weights differ (%d at 300, %d at 900)'%(w3,w9))
        wi=await width(E,'EB Garamond',400,style='italic'); wn=await width(E,'EB Garamond',400)
        ok(abs(wi-wn)>wn*.03,'EB Garamond has a real italic (%d against %d)'%(wi,wn))
        # PEACH's headline
        wa=await width(E,'Noto Serif Display ExtraCondensed Black',900,text='MMMMM'); wr=await width(E,'Noto Serif Display',900,text='MMMMM')
        ok(wa<wr*.9,'the Extra Condensed Black name gives the narrower cut at the same weight (%d against %d)'%(wa,wr))
        wa2=await width(E,'Noto Serif Display ExtraCondensed Black',400,text='MMMMM')
        ok(wa2==wa,'and it stays Black whatever weight is asked for (%d at 400, %d at 900)'%(wa2,wa))

        # ---- exports carry what the page uses, and only that
        await E("(() => { folio.mutate(() => { folio.P.pages[0].elements.length = 0; folio.P.themeId = 'studio'; }); })()")
        await E("(p => __add(p))",dict(x=200,y=400,w=2000,text='Headline',font='@headline',size=200,leading=240,color='#000000'))
        await E("(p => __add(p))",dict(x=200,y=900,w=2000,text='Body',font='@body',size=100,leading=120,color='#000000'))
        svg=await E("folio.exportSVGString(folio.P.pages[0],{pixels:true})")
        ok('font-family:"Archivo Black"' in svg and 'font-family:"EB Garamond"' in svg and 'data:font/woff2;base64,' in svg,'an SVG export of a Studio page carries Archivo Black and EB Garamond inside it')
        ok('"Space Grotesk"' not in svg and '"Anton"' not in svg,'and not the fonts it doesn\'t use')
        ok('font-family="\'Archivo Black\', \'Arial Black\'' in svg,'the text still names the system fonts after it as a fallback')

        # ---- choosing them
        t=await E("(p => __add(p))",dict(x=200,y=1400,w=2000,text='Pick',font='@body',size=100,leading=120,color='#000000'))
        await E("(id => { folio.S.sel = [id]; selectionChanged(); })",t); await pg.wait_for_timeout(300)
        opts=await E("[...document.querySelectorAll('#inspector select[aria-label=Font] optgroup')].map(g => [g.label, [...g.querySelectorAll('option')].map(o => o.textContent)])")
        folio=[o for o in opts if o[0]=='Folio fonts']
        ok(folio and folio[0][1]==FAMILIES,'the Font menu has a "Folio fonts" group with all thirteen: %s'%(folio[0][1] if folio else opts))
        await pg.select_option('#inspector select[aria-label=Font]','Anton'); await pg.wait_for_timeout(250)
        ok(await E("__el('%s').font"%t)=='Anton','choosing one sets it')
        labels=await E("THEME_FONT_CHOICES().map(themeFontLabel)")
        ok(all(f in labels for f in FAMILIES),'the theme editor offers them as well')

        # ---- Italic and Oblique: a browser draws them the same, so the menu offers only Italic (and shows Oblique for text that already has it)
        style=lambda: E("[...document.querySelectorAll('#inspector select[aria-label=Style] option')].map(o => o.textContent)")
        ok(await style()==['Roman','Italic'],'the Style menu offers Roman and Italic: %s'%await style())
        for fam in ['Anton','EB Garamond','Inter','Georgia']:
            for st in ('italic','oblique'):
                await E("folio.mutate(() => { const e = __el('%s'); e.font = '%s'; e.style = '%s'; })"%(t,fam,st))
                await E("__shot('%s', 0, .25)"%st)
            ok(await E("__diff('italic', 0, .25)")==0,'%s: Italic and Oblique draw identically, which is why Oblique isn\'t offered'%fam)
        await E("folio.mutate(() => { __el('%s').style = 'oblique'; }, null, { rebuild: true })"%t); await pg.wait_for_timeout(250)
        ok(await style()==['Roman','Italic','Oblique (same as Italic)'],'text that already has Oblique (the PEACH pull quotes) still shows it: %s'%await style())

        # ---- licences
        await pg.click('#helpBtn'); await pg.click('.menu-pop >> text=Fonts and licences'); await pg.wait_for_timeout(300)
        rows=await E("[...document.querySelectorAll('#dlg .licRow summary b')].map(b => b.textContent)")
        ok(rows==FAMILIES,'Help → Fonts and licences lists them: %s'%rows)
        txt=await E("document.querySelector('#dlg').textContent")
        ok('SIL OPEN FONT LICENSE' in txt and 'The Inter Project Authors' in txt and 'Lukasz Dziedzic' in txt,'with each maker\'s licence text and copyright line')
        await pg.screenshot(path=SP+'p6_licences.png')
        await pg.keyboard.press('Escape')
        await b.close()
    finish(sum(watched,[]))
asyncio.run(main())
