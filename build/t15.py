import asyncio
from playwright.async_api import async_playwright
from harness import SP, APP, PEACH, ok, watch, finish
# Phase 3: layout packs. The rules every layout must follow, checked on every layout in every pack, then how they look and how they're offered.
RULES=r"""() => {
  const problems = [], seen = new Set(), sizes = {};
  const roleOrNone = v => v == null || v === 'none' || /^@[a-z]+$/.test(v);
  const colours = e => [e.color, e.fill, e.stroke, e.shadow && e.shadow.color, e.outline && e.outline.color, e.highlight && e.highlight.color, e.gradient && e.gradient.to, ...(e.duo || [])];
  const overlap = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 4 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 4;
  const inside = (a, b) => a.x >= b.x - 4 && a.y >= b.y - 4 && a.x + a.w <= b.x + b.w + 4 && a.y + a.h <= b.y + b.h + 4;
  let layouts = 0;
  for (const pack of LAYOUT_PACKS) for (const L of pack.layouts) {
    layouts++;
    if (seen.has(L.name)) problems.push(L.name + ': name used twice'); seen.add(L.name);
    const pg = instantiateLayout(pack, L);
    sizes[L.name] = [pg.w, pg.h, pg.pack, pg.name];
    renderSample(pg, 'studio', 'chk_', 'Folio');   // lays the text out, so every height is real
    pg.elements.forEach((e, i) => {
      const tag = L.name + ' / ' + e.name;
      for (const c of colours(e)) if (!roleOrNone(c)) problems.push(tag + ': colour ' + c + ' is not a theme role');
      if (e.type === 'text') {
        if (!/^@/.test(e.font)) problems.push(tag + ': font ' + e.font + ' is not a theme role');
        if (!e.role) problems.push(tag + ': no role');
        if (!(e.text || '').trim() && !e.placeholder) problems.push(tag + ': empty, with no placeholder');
      }
      if (e.type === 'image' && !e.role) problems.push(tag + ': no role');
      const b = aabb(e);
      if (b.x < -2 || b.y < -2 || b.x + b.w > pg.w + 2 || b.y + b.h > pg.h + 2) problems.push(tag + ': sticks out of the page ' + [b.x, b.y, b.w, b.h].map(Math.round));
      if (e.type === 'text') {   // text drawn over artwork must bring its own contrast: a band or shape under it, a highlight box, or an outline
        const below = pg.elements.slice(0, i);
        if (below.some(a => a.type === 'image' && a.isArt && overlap(aabb(a), b))) {
          const band = below.some(s => (s.type === 'rect' || s.type === 'path') && s.fill !== 'none' && (s.opacity == null || s.opacity >= .5) && inside(b, aabb(s)));
          if (!e.highlight && !e.outline && !band) problems.push(tag + ': text over artwork with no band, highlight or outline');
        }
      }
    });
  }
  return { problems, layouts, sizes };
}"""
LOOK=r"""async (themeId) => {
  const th = allThemes().find(t => t.id === themeId), out = [];
  for (const pack of LAYOUT_PACKS) for (const L of pack.layouts) {
    const pg = instantiateLayout(pack, L), w = Math.round(pg.w / 8), h = Math.round(pg.h / 8);
    const svg = renderSample(pg, themeId, 'rc_', 'Folio');
    const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('could not draw ' + L.name)); img.src = URL.createObjectURL(new Blob([svg.replace('<svg ', `<svg xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" `)], { type: 'image/svg+xml' })); });
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const d = cx.getImageData(0, 0, w, h).data, paper = hexToRgb(th.colors ? th.colors.paper : pg.palette.paper); let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - paper[0]) + Math.abs(d[i + 1] - paper[1]) + Math.abs(d[i + 2] - paper[2]) > 40) n++;
    // placeholder copy should be on show: the first word of each empty text's placeholder is in the drawing
    const missing = pg.elements.filter(e => e.type === 'text' && !(e.text || '').trim() && e.placeholder && !svg.toUpperCase().includes(e.placeholder.trim().split(/\s+/)[0].toUpperCase().replace(/&/g, '&amp;'))).map(e => e.name);
    out.push([L.name, n / (w * h), missing]);
  }
  return out;
}"""
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page(); watched.append(watch(pg)); E=pg.evaluate
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')

        # ---- the rules, on every layout in every pack
        r=await E(RULES)
        ok(r['layouts']==37 and not r['problems'],'%d layouts follow the rules (theme colours and fonts only, roles and placeholders, inside the page, text over art protected)%s'%(r['layouts'],''.join('\n      - '+x for x in r['problems'][:12])))
        sz=r['sizes']
        ok(all(sz[n][:3]==[2400,3200,'covers'] and sz[n][3]=='Cover' for n in sz if n.startswith('Cover: ')) and sum(1 for n in sz if n.startswith('Cover: '))==6,'six covers, 2400 x 3200, each named Cover')
        ok(sum(1 for n in sz if n.startswith('Profile: '))==3 and all(sz[n][:3]==[2400,3200,'profiles'] for n in sz if n.startswith('Profile: ')),'three profiles')
        ok(sum(1 for n in sz if n.startswith('Comic: '))==13 and all(sz[n][:4]==[2400,3600,'comics','Comic page'] for n in sz if n.startswith('Comic: ')),'thirteen comic pages, 2400 x 3600, each named Comic page')
        ok(sum(1 for n in sz if n.startswith('Poster: '))==3 and all(sz[n][:3]==[2400,3200,'posters'] for n in sz if n.startswith('Poster: ')),'three posters')
        ok([sz[n][:2] for n in ['Social: art + title','Social: framed art','Square: art + title','Square: framed art','Story: art + title','Story: framed art']]==[[1080,1350]]*2+[[1080,1080]]*2+[[1080,1920]]*2,'social posts come in portrait, square and story sizes')

        # ---- they look finished in a light theme, a dark theme and (where there is one) PEACH
        for theme in ['studio','neon']+(['peach'] if PEACH else []):
            rows=await E(LOOK,theme)
            low=[(n,round(f,2)) for n,f,m in rows if f<.15]
            gaps=[(n,m) for n,f,m in rows if m]
            ok(not low and not gaps,'%s: every layout fills its page with placeholder copy on show (emptiest %.0f%%)%s%s'%(theme,100*min(f for n,f,m in rows),(' ; too empty: %s'%low) if low else '',(' ; placeholder not drawn: %s'%gaps) if gaps else ''))

        # ---- what each kind starts with, and the theme previews
        k=await E("""(() => { const f = n => kindPages(n).map(p => [p.pack, p.name]); return { zine: f('zine'), poster: f('poster'), profile: f('profile'), social: f('social'), comic: f('comic') }; })()""")
        ok(k['zine']==[['covers','Cover'],['basics','Feature, image right'],['basics','Feature, image left'],['basics','Article, two columns']],'a zine starts with the classic cover, two features and an article: %s'%k['zine'])
        ok(k['poster']==[['posters','Poster']] and k['profile']==[['profiles','Profile']] and k['social']==[['social','art + title']],'poster, profile and social start with the art print, classic profile and art + title')
        ok(k['comic']==[['comics','Comic page']]*3,'a comic starts with three panel pages: %s'%k['comic'])
        used=await E("""(() => { const real = instantiateLayout; let name = null; instantiateLayout = (pack, L) => { name = L.name; return real(pack, L); }; try { DESIGN.previews.clear(); themePreview(BUILTIN_THEMES[0]); } finally { instantiateLayout = real; } return name; })()""")
        ok(used=='Cover: Classic masthead','theme preview cards show the classic masthead cover')

        # ---- the layout picker
        await pg.click('#tabPages'); await pg.click('#addPageBtn'); await pg.click('text=From a layout…'); await pg.wait_for_timeout(600)
        heads=await E("[...document.querySelectorAll('#dlg .tplSection h3')].map(h => h.firstChild.textContent)")
        ok(heads==['Your layouts','Features & articles','Covers','Character profiles','Posters & prints','Comic pages','Social posts']+(['PEACH Summertime'] if PEACH else []),'the picker lists the packs in order, Your layouts first: %s'%heads)
        ok(await pg.locator('#dlg .tpl').count()==1+6+6+3+3+13+6+(13 if PEACH else 0),'...with every layout, plus Blank page%s (%d buttons)'%(' and the 13 PEACH pages' if PEACH else '',await pg.locator('#dlg .tpl').count()))
        n0=await E("folio.P.pages.length")
        await pg.click('#dlg .tpl:has-text("Classic masthead")'); await pg.wait_for_timeout(500)
        st=await E("[folio.P.pages.length, folio.P.pages[folio.S.pageIdx].pack, folio.P.pages[folio.S.pageIdx].name]")
        ok(st==[n0+1,'covers','Cover'],'picking Classic masthead adds a page called Cover: %s'%st)
        await pg.click('#addPageBtn'); await pg.click('text=From a layout…'); await pg.wait_for_timeout(600)
        await pg.click('#dlg .tpl:has-text("Story: art + title")'); await pg.wait_for_timeout(500)
        st=await E("(() => { const p = folio.P.pages[folio.S.pageIdx]; return [p.w, p.h, p.pack]; })()")
        ok(st==[1080,1920,'social'],'a story layout makes a story-sized page: %s'%st)
        await pg.screenshot(path=SP+'p3_story.png')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
