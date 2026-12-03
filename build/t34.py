import asyncio, re
from playwright.async_api import async_playwright
from harness import ok, watch, finish, open_blank
from pixels import HELPERS
# Bold and italic words inside text (Phase C8): *bold* and _italic_, how the marks are read, that plain text is untouched, wrapping with mixed
# styles, drawing (SVG and real pixels), stretched text, Ctrl+B and Ctrl+I in both text boxes, and the comic lettering fonts.
SEGS="(t => (parseEmphasis(t) || []).map(g => (g.b ? 'B' : '') + (g.i ? 'I' : '') + '[' + g.t + ']').join(''))"
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await open_blank(b,watched,helpers=HELPERS); E=pg.evaluate; K=pg.keyboard.press

        # ---- reading the marks
        cases=[('say *no* now','[say ]B[no][ now]'),('_soft_ and *loud*','I[soft][ and ]B[loud]'),('*bold _both_ bold*','B[bold ]BI[both]B[ bold]'),('(*Wow*)!','[(]B[Wow][)!]'),
               ('*re*ally',''),('snake_case_name','') ,('5*3=15','') ,('a * b * c',''),('*unclosed',''),('plain',''),('_x_y','') ,('\\*literal\\*','[*literal*]')]
        got=[(t,await E(SEGS,t)) for t,_ in cases]
        bad=[(t,g,w) for (t,g),(_,w) in zip(got,cases) if g!=w]
        ok(not bad,'the marks open at the start of a word and need a partner; ordinary asterisks and underscores are left alone; a backslash keeps one as a letter: %s'%(bad or 'all %d cases'%len(cases)))

        # ---- plain text is exactly as before
        await E("folio.mutate(() => { folio.P.pages[0].elements.length = 0; })")
        await E("(p => __add(p))",dict(x=200,y=400,w=900,text='Plain words with no marks in them at all',font='@body',size=80,leading=96,color='#000000'))
        pl=await E("(() => { const e = folio.P.pages[0].elements[0]; const L = layoutText(e, folio.P.pages[0]); return { runs: L.lines.some(l => l.runs), n: L.lines.length, t: L.lines.map(l => l.t) }; })()")
        ok(not pl['runs'] and pl['n']>=2,'text with no marks takes the same path as ever (no runs): %s'%pl['t'])

        # ---- wrapping with mixed styles
        await E("folio.mutate(() => { folio.P.pages[0].elements.length = 0; })")
        await E("(p => __add(p))",dict(x=200,y=400,w=1000,text='One *really loud* word and _a few slanted ones_ in a sentence that has to wrap onto several lines',font='Comic Neue',weight=400,size=80,leading=96,color='#000000'))
        L=await E("(() => { const e = folio.P.pages[0].elements[0]; const L = layoutText(e, folio.P.pages[0]); return { lines: L.lines.map(l => ({ t: l.t, w: l.w, runs: l.runs })), avail: e.w }; })()")
        ok(len(L['lines'])>=3 and all(l['runs'] for l in L['lines']) and ''.join(l['t']+' ' for l in L['lines']).strip()=='One really loud word and a few slanted ones in a sentence that has to wrap onto several lines','the sentence wraps with the marks gone: %s'%[l['t'] for l in L['lines']])
        ok(all(l['w']<=L['avail'] for l in L['lines']),'and no line is wider than its box, though some words are bold or slanted: %s'%[round(l['w']) for l in L['lines']])
        runs=[r for l in L['lines'] for r in l['runs']]
        ok(any(r['b'] and 'loud' in r['t'] for r in runs) and any(r['i'] and 'slanted' in r['t'] for r in runs),'the bold and italic runs are kept on their lines')
        w0=await E("(() => { const e = folio.P.pages[0].elements[0], pg = folio.P.pages[0]; folio.mutate(() => { e.font = 'Inter'; e.text = 'WWWW WWWW'; e.w = 4000; }); const a = layoutText(e, pg).lines[0].w; folio.mutate(() => { e.text = 'WWWW *WWWW*'; }); return [a, layoutText(e, pg).lines[0].w]; })()")
        ok(w0[1]>w0[0]*1.02,'a bold word measures wider than a plain one, so wrapping is right: %s -> %s'%(round(w0[0]),round(w0[1])))

        # ---- drawing
        await E("folio.mutate(() => { const e = folio.P.pages[0].elements[0]; e.text = 'Hello *bold* and _slanted_ and *_both_*'; e.w = 1600; e.weight = 400; })")
        svg=await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })")
        ok('<tspan font-weight="700">bold</tspan>' in svg and '<tspan font-style="italic">slanted</tspan>' in svg and '<tspan font-weight="700" font-style="italic">both</tspan>' in svg,'in the export they are nested spans with their own weight and style')
        await E("folio.mutate(() => { folio.P.pages[0].elements[0].weight = 700; })")
        ok('<tspan font-weight="900">bold</tspan>' in await E("folio.exportSVGString(folio.P.pages[0], { pixels: true })"),'on text that is already bold, emphasis goes up to the heaviest weight')
        await E("folio.mutate(() => { const e = folio.P.pages[0].elements[0]; e.weight = 400; e.text = 'WWWW'; e.align = 'left'; e.w = 3000; })")
        await E("__shot('plain', 0, .25)")
        a0=await E("__bbox(0, .25)")
        await E("folio.mutate(() => { folio.P.pages[0].elements[0].text = '*WWWW*'; })")
        a1=await E("__bbox(0, .25)")
        ok((a1[2]-a1[0])>(a0[2]-a0[0])*1.03 and await E("__diff('plain', 0, .25)")>500,'on real pixels the bold word is wider and looks different: %d -> %d px wide'%(a0[2]-a0[0],a1[2]-a1[0]))

        # ---- stretched text and the justified/centred cases
        fit=await E("(() => { const e = folio.P.pages[0].elements[0]; folio.mutate(() => { e.fit = true; e.text = 'a *b* c'; e.w = 1000; }); return layoutText(e, folio.P.pages[0]).lines.map(l => l.t + (l.runs ? '!' : '')); })()")
        ok(fit==['a b c'],'stretched text keeps one style, and the marks go: %s'%fit)
        await E("folio.mutate(() => { const e = folio.P.pages[0].elements[0]; e.fit = false; e.align = 'justify'; e.text = 'one *two* three four five six seven eight nine ten eleven twelve'; e.w = 700; e.size = 60; e.leading = 70; })")
        j=await E("(() => { const e = folio.P.pages[0].elements[0], L = layoutText(e, folio.P.pages[0]); return L.lines.filter(l => l.ws).length; })()")
        ok(j>=1,'justified text still stretches the gaps on lines with emphasis')
        await E("folio.mutate(() => { folio.P.pages[0].elements[0].align = 'left'; })")

        # ---- a balloon grows with bold words
        g=await E("""(() => { const e = insertPiece('balloon-speech', [1200, 1200]); closeQuickEdit(); const L0 = () => balloonGeo(e, textLayoutFor(e, page())).bounds.w; folio.mutate(() => { e.font = 'Inter'; e.weight = 400; e.text = 'WWWW WWWW'; e.w = 4000; e.balloon.padX = 10; });
          const a = L0(); folio.mutate(() => { e.text = '*WWWW WWWW*'; }); return [a, L0()]; })()""")
        ok(g[1]>g[0],'a balloon is sized to its words in their real style: %s -> %s'%(round(g[0]),round(g[1])))

        # ---- Ctrl+B and Ctrl+I
        await pg.click('#tabInsert'); await pg.click('.ipill:text-is("Text")'); await pg.click('[data-insert=text-body]'); await pg.wait_for_timeout(300)
        ok(await E("!!document.querySelector('.quickEdit textarea')"),'a text piece opens for typing')
        await pg.keyboard.type('make this word loud please')
        for _ in range(7): await K('ArrowLeft')       # to just after "loud"
        await pg.keyboard.down('Shift')
        for _ in range(4): await K('ArrowLeft')
        await pg.keyboard.up('Shift')
        await K('Control+b'); await pg.wait_for_timeout(200)
        ok(await E("document.querySelector('.quickEdit textarea').value")=='make this word *loud* please','Ctrl+B in the on-page editor puts stars round the selected word')
        ok(await E("document.querySelector('.quickEdit textarea').value.slice(document.querySelector('.quickEdit textarea').selectionStart, document.querySelector('.quickEdit textarea').selectionEnd)")=='loud','and keeps the word selected')
        await K('Control+i'); await pg.wait_for_timeout(200)
        ok(await E("document.querySelector('.quickEdit textarea').value")=='make this word _*loud*_ please' or await E("document.querySelector('.quickEdit textarea').value")=='make this word *_loud_* please','Ctrl+I adds the other mark round it as well: %s'%await E("document.querySelector('.quickEdit textarea').value"))
        await K('Control+i'); await K('Control+b'); await pg.wait_for_timeout(200)
        ok(await E("document.querySelector('.quickEdit textarea').value")=='make this word loud please','the same keys take the marks off again')
        await K('Escape'); await pg.wait_for_timeout(300)
        t=await E("folio.P.pages[0].elements.at(-1).text")
        ok(t=='make this word loud please','(the element has the text as it stands)')
        # the inspector's box
        ta=pg.locator('#inspector textarea[aria-label=Text]')
        await E("folio.S.sel = [folio.P.pages[0].elements.at(-1).id]; folio.changed({ all: true })"); await pg.wait_for_timeout(300)
        await ta.click(); await K('Control+Home'); await K('Control+Shift+ArrowRight'); await pg.wait_for_timeout(100)
        sel=await ta.evaluate("t => t.value.slice(t.selectionStart, t.selectionEnd)")
        await K('Control+b'); await pg.wait_for_timeout(300)
        txt=await E("folio.P.pages[0].elements.at(-1).text")
        ok(txt.startswith('*make*') and sel.strip()=='make','Ctrl+B works in the inspector\'s text box too, and the page follows: %s'%txt)
        ok('*like this*' in await pg.inner_text('#inspector'),'with a hint under the box')

        # ---- the lettering fonts
        fonts=await E("['Comic Neue', 'Bangers'].map(f => [f, [...document.fonts].filter(x => x.family.replace(/\"/g, '') === f).map(x => x.status).join()])")
        ok(fonts==[['Comic Neue','loaded,loaded,loaded,loaded'],['Bangers','loaded']],'the two lettering fonts are bundled and loaded: %s'%fonts)
        ok(await E("['balloon-speech','balloon-whisper','balloon-thought','balloon-caption','sound-small'].every(id => /Comic Neue/.test(findInsert(id).build().els[0].font)) && /Bangers/.test(findInsert('balloon-shout').build().els[0].font) && /Bangers/.test(findInsert('sound-effect').build().els[0].font)"),'balloons are lettered in Comic Neue, and shouts and sound effects in Bangers')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
