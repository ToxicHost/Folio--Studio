import asyncio, json, re, subprocess
from playwright.async_api import async_playwright
from harness import ROOT, PUBLIC_FILE, PEACH_FILE, FORBIDDEN, ok, watch, finish
# The release (dist/Folio_Studio.html, the one that is shared) has the PEACH kit, its pages, the PEACH theme and the Summertime
# illustrations, with its fonts bundled, but none of the kit's character text: that stays in private/peach/ and only goes into the
# owner's own copy. And the owner's name is in none of the files that ship or are published. Always tests the release file.
NAMES=FORBIDDEN   # the names that must appear nowhere, from private/forbidden-names.json (so no project file contains them in any form)
ALT='|'.join(map(re.escape,NAMES)) or r'(?!x)x'
BASE64=re.compile(r'[A-Za-z0-9+/=]{200,}')   # fonts and the paper texture: long runs that could contain any four letters by chance
SKIP_DIRS={'.git','dist','site','private','node_modules','__pycache__','.venv','venv','_out','test-output'}
SKIP_SUFFIX={'.woff2','.woff','.otf','.ttf','.png','.zip','.ico','.pyc'}
def git(*a): return subprocess.run(['git',*a],cwd=ROOT,capture_output=True,text=True)
def shipped_text(files):
    for f in files:
        try: yield f, BASE64.sub('',f.read_text(encoding='utf-8'))
        except (UnicodeDecodeError, OSError): pass
def repo_files():   # everything git would publish: tracked files, and new ones it doesn't ignore
    for n in git('ls-files','--cached','--others','--exclude-standard').stdout.splitlines():
        f=ROOT/n
        if f.is_file() and f.suffix.lower() not in SKIP_SUFFIX: yield f
async def main():
    errs=[]
    html=PUBLIC_FILE.read_text(encoding='utf-8')
    # ---- the kit is in the file, its character text isn't
    ok('const TEMPLATES=[];' not in html and 'const PEACH_COPY=[];' in html,'the release has the kit’s pages and no character text')
    private=ROOT/'private'/'peach'
    if (private/'peach_copy.json').is_file():
        copy=json.loads((private/'peach_copy.json').read_text(encoding='utf-8'))
        text=BASE64.sub('',html)    # the fonts and paper texture are base64, where a short name turns up by chance
        names=[c['character'] for c in copy]                                   # whole words only
        passages=[c[k][:50] for c in copy for k in ('body','accent') if len(c.get(k,''))>=50]   # the first 50 characters, anywhere
        frags=names+passages
        found=[n for n in names if re.search(r'(?<![A-Za-z0-9])'+re.escape(n)+r'(?![A-Za-z0-9])',text)]+[f for f in passages if f in text]
        ok(len(frags)>=13 and not found,'none of the kit\'s %d character texts is in the release%s'%(len(frags),(': '+str(found[:3])) if found else ''))
        tpl=(ROOT/'src'/'peach'/'templates.json').read_text(encoding='utf-8')+(ROOT/'src'/'peach'/'masters.json').read_text(encoding='utf-8')
        found=[n for n in names if re.search(r'(?<![A-Za-z0-9])'+re.escape(n)+r'(?![A-Za-z0-9])',tpl)]+[f for f in passages if f in tpl]
        ok(not found,'nor in the kit’s pages and drawings in src/peach/%s'%((': '+str(found[:3])) if found else ''))
    else: print('NOTE the real character text is only compared where private/peach/ exists; the checks on the data still ran')
    # ---- where the text lives
    ok(not list((ROOT/'build').rglob('peach_copy.json')) and not list((ROOT/'src').rglob('peach_copy.json')),'the character text is not under build/ or src/')
    ok((ROOT/'src'/'peach'/'templates.json').is_file() and (ROOT/'src'/'peach'/'masters.json').is_file(),'the kit’s pages and drawings are part of the project (src/peach/)')
    tracked=git('ls-files','private').stdout.split()
    ok(not tracked and git('check-ignore','-q','private/peach/peach_copy.json').returncode==0 and git('check-ignore','-q','dist/Folio_Studio_PEACH.html').returncode==0,'private/ and the owner’s copy are ignored by git and not tracked%s'%(' (tracked: %s)'%tracked[:3] if tracked else ''))
    # ---- the owner's name is in none of the files that ship or are published
    if not NAMES: print('NOTE no private/forbidden-names.json here, so the name checks have nothing to look for')
    word=re.compile(r'\b(%s)\b'%ALT,re.I)
    built=[PUBLIC_FILE]+([f for f in (ROOT/'site').rglob('*') if f.is_file() and f.suffix.lower() not in SKIP_SUFFIX] if (ROOT/'site').is_dir() else [])
    anyword=re.compile(ALT,re.I)
    hits=[str(f.relative_to(ROOT)) for f,t in shipped_text(built) if word.search(t)]
    ok(not hits,'the name is not in the built app or the hosted site%s'%(': %s'%hits if hits else ''))
    raw=[str(f.relative_to(ROOT)) for f in built if f.is_file() and anyword.search(f.read_text(encoding='utf-8',errors='replace'))]
    ok(not raw,'no listed name is spelled anywhere in the built app, not even by chance inside its encoded fonts%s'%(': %s'%raw if raw else ''))
    hits=[str(f.relative_to(ROOT)) for f,t in shipped_text(repo_files()) if anyword.search(t)]
    ok(not hits,'no listed name is in any source, test, document or setting in the repository%s'%(': %s'%hits if hits else ''))

    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page()
        errs=watch(pg); E=pg.evaluate
        await pg.goto(PUBLIC_FILE.as_uri()); await pg.wait_for_timeout(1500)
        ok(await E("[HAS_PEACH, HAS_PEACH_COPY, TEMPLATES.length, PEACH_COPY.length]")==[True,False,13,0],'the app has the kit and knows it has no character text')
        kinds=await E("[...document.querySelectorAll('.hkind b')].map(b => b.textContent)")
        ok('PEACH Summertime kit' in kinds,'the start screen offers the PEACH kit: %s'%kinds)
        ok('peach' in await E("BUILTIN_THEMES.map(t => t.id)"),'and the PEACH look')
        # the kit's fonts come with it
        await E("document.fonts.ready")
        ok(await E("['Purisa', 'Z003'].every(f => [...document.fonts].some(x => x.family.replace(/\"/g, '') === f && x.status === 'loaded'))"),'Purisa and Z003 are bundled and loaded')
        ok(await E("themeMissingFonts(BUILTIN_THEMES.find(t => t.id === 'peach'), true).length")==0,'so the PEACH look reports no missing fonts')
        await pg.click(KIT := '.hkind:has-text("PEACH Summertime kit")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1500)
        if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
        ok(await E("P.pages.length")==13,'it makes the 13 kit pages')
        await E("folio.S.sel = []; selectionChanged()"); await pg.wait_for_timeout(200)
        ok(not await E("/Fill with original PEACH copy/.test(document.getElementById('inspector').textContent)"),'with no “Fill with original PEACH copy” in the page settings')
        await pg.click('#tabPages'); await pg.locator('.pcard').first.click(button='right'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.menu-pop >> text=Fill with original PEACH copy').count()==0,'or the page menu')
        await pg.keyboard.press('Escape')
        await pg.click('#addPageBtn'); await pg.click('text=From a layout…'); await pg.wait_for_timeout(500)
        ok(await E("/PEACH Summertime/.test(document.getElementById('dlg').textContent)") and not await E("/Include the original copy/.test(document.getElementById('dlg').textContent)"),'the layout picker has the PEACH pages, without “Include the original copy”')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('#tabInsert'); await pg.click('.ipill:text-is("Ornaments")'); await pg.wait_for_timeout(300)
        ok(await E("/Summertime illustrations/.test(document.getElementById('insertPanel').textContent)") and await E("document.querySelectorAll('#insertPanel .itile').length")==27,'Insert → Ornaments has the Summertime illustrations')
        await pg.click('#fontsBtn'); await pg.wait_for_timeout(300)
        ok(await E("/all come with Folio/.test(document.getElementById('dlg').textContent)") and not await E("/Where to get them/.test(document.getElementById('dlg').textContent)"),'the Fonts dialog says the PEACH fonts come with Folio')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # a project from the owner's copy, with the text in it, opens
        await E("""(async () => {
          const p = serializeProject(P); p.id = uid('proj'); p.name = 'From the owner copy'; p.pages[0].elements.forEach(e => { if (e.type === 'text' && e.role === 'headline') e.text = 'SOMEONE'; });
          await importProjectFile(new File([JSON.stringify({ format: FILE_FORMAT, project: p, assets: [] })], 'kit.folio.json'));
        })()"""); await pg.wait_for_timeout(1200)
        ok(await E("P.name")=='From the owner copy' and await E("theme().id")=='peach','a project from the owner’s copy opens, in the PEACH look')
        await b.close()

    # ---- where this machine has the text, the owner's copy does have it (so the checks above mean something)
    if PEACH_FILE.is_file():
        async with async_playwright() as p:
            b=await p.chromium.launch(); pg=await (await b.new_context()).new_page(); errs+=watch(pg)
            await pg.goto(PEACH_FILE.as_uri()); await pg.wait_for_timeout(1500)
            ok(await pg.evaluate("[HAS_PEACH, HAS_PEACH_COPY, TEMPLATES.length, PEACH_COPY.length]")==[True,True,13,13],'the owner’s copy has the 13 pages and their text')
            await b.close()
    return errs
finish(asyncio.run(main()))
