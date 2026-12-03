import asyncio, functools, http.server, json, pathlib, threading
from playwright.async_api import async_playwright
from harness import SP, APP, OUT, ok, watch, finish, open_blank
from build_site import build as build_site
from pixels import HELPERS
# Phase 6.1, 6.3, 6.4: the hosted, installable app (manifest, service worker, offline), opening files handed over by the operating
# system, and the "What's new" card. The site is built into a temp folder and served from localhost, which browsers treat as secure.
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json'}
    def log_message(self, *a): pass
def serve(folder):
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(folder)))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    return srv
async def fresh(b,watched,url,init=None):
    ctx=await b.new_context(viewport={'width':1440,'height':900})
    if init: await ctx.add_init_script(init)
    pg=await ctx.new_page(); watched.append(watch(pg))
    await pg.goto(url); await pg.wait_for_timeout(1800)
    return ctx,pg
async def start_blank(pg):
    if await pg.locator('#home').count():
        await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
    if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')

async def main():
    watched=[]
    site=OUT/'site'
    out,build_id=build_site(site)
    srv=serve(site); base='http://127.0.0.1:%d/'%srv.server_address[1]
    dist=(pathlib.Path(APP[8:]) if APP.startswith('file:///') else None)
    async with async_playwright() as p:
        b=await p.chromium.launch()

        # ---- the hosted site
        ctx,pg=await fresh(b,watched,base+'index.html')
        E=pg.evaluate
        html=await E("document.documentElement.outerHTML")
        ok('rel="manifest"' in html and 'rel="manifest"' not in pathlib.Path(__file__).resolve().parent.parent.joinpath('dist','Folio_Studio.html').read_text(encoding='utf-8'),'the hosted page links its manifest; the single file doesn\'t')
        reg=await E("navigator.serviceWorker.ready.then(r => [!!r.active, r.scope, r.active.scriptURL])")
        ok(reg[0] and reg[1]==base and reg[2].endswith('/sw.js'),'a service worker is running for the whole site: %s'%reg)
        await pg.reload(); await pg.wait_for_timeout(1200)
        ok(await E("!!navigator.serviceWorker.controller"),'and it controls the page after a reload')
        names=await E("caches.keys().then(async ks => { const c = await caches.open(ks[0]); return [ks, (await c.keys()).map(r => new URL(r.url).pathname)]; })")
        ok(names[0]==['folio-'+build_id] and '/index.html' in names[1] and '/manifest.webmanifest' in names[1] and '/icon-512.png' in names[1],'the app is kept for offline use, in a cache named for this build: %s'%names)
        man=await E("fetch(document.querySelector('link[rel=manifest]').href).then(r => r.json())")
        ok(man['name'] and man['short_name']=='Folio' and man['display']=='standalone' and man['start_url']=='./' and man['scope']=='./','the manifest names the app and runs it standalone')
        sizes={(i['sizes'],i.get('purpose','any')) for i in man['icons']}
        ok(('192x192','any') in sizes and ('512x512','any') in sizes and ('512x512','maskable') in sizes,'with 192 and 512 pixel icons and a maskable one: %s'%sorted(sizes))
        dims=await E("Promise.all(%s.map(src => new Promise(res => { const i = new Image(); i.onload = () => res([src, i.naturalWidth, i.naturalHeight]); i.onerror = () => res([src, 0, 0]); i.src = src; })))"%json.dumps([i['src'] for i in man['icons'] if i['src'].endswith('.png')]))
        ok(all(w==h and w>0 for _,w,h in dims),'every icon file loads and is square: %s'%dims)
        ok(man['file_handlers'][0]['accept']=={'application/json':['.json']},'it asks to open .json files (Folio files)')
        cdp=await ctx.new_cdp_session(pg)
        err=await cdp.send('Page.getInstallabilityErrors')
        ok(err.get('installabilityErrors')==[],'Chromium finds nothing to stop it being installed: %s'%err.get('installabilityErrors'))
        # offline
        await ctx.set_offline(True)
        await pg.reload(); await pg.wait_for_timeout(2000)
        ok(await E("typeof folio !== 'undefined' && !!folio.P && !!document.getElementById('stage')"),'with the network off, the app still opens')
        ok(await E("document.querySelectorAll('#pagesList .pcard').length")>=1,'and shows its project')
        await ctx.set_offline(False)
        # the Help menu offers the single file
        await pg.click('#helpBtn')
        labels=await E("[...document.querySelectorAll('.menu-pop button')].map(b => b.textContent)")
        ok(any('single-file' in l for l in labels) and any('What’s new' in l for l in labels),'Help offers the single-file download and What\'s new: %s'%labels)
        async with pg.expect_download() as d:
            await pg.click('.menu-pop >> text=Download the single-file version')
        dl=await d.value; path=OUT/'dl_single.html'; await dl.save_as(str(path))
        ok(dl.suggested_filename=='Folio_Studio.html' and path.stat().st_size==(site/'Folio_Studio.html').stat().st_size,'the download is the plain single file (%d bytes)'%path.stat().st_size)
        await ctx.close()

        # ---- the single file opened from disk
        ctx,pg=await fresh(b,watched,APP)
        E=pg.evaluate
        await start_blank(pg)
        await pg.click('#helpBtn')
        labels=await E("[...document.querySelectorAll('.menu-pop button')].map(b => b.textContent)")
        ok(not any('single-file' in l for l in labels) and any('What’s new' in l for l in labels),'from disk there is no download or install item, but What\'s new is there')
        ok(await E("HOSTED")==False and 'serviceWorker.register' not in await E("document.documentElement.outerHTML") and await E("!navigator.serviceWorker.controller"),'and no service worker is registered or running')
        await pg.keyboard.press('Escape')
        await ctx.close()

        # ---- what's new
        ctx,pg=await fresh(b,watched,APP)
        E=pg.evaluate
        ok(await E("localStorage.getItem('folio-seen-version')")==await E("APP_VERSION") and await E("!document.getElementById('news')"),'someone brand new is marked as up to date and not told anything')
        await start_blank(pg)
        await E("localStorage.setItem('folio-seen-version', '0.9')"); await pg.reload(); await pg.wait_for_timeout(1800)
        ok(await pg.locator('#news').is_visible() and 'Folio %s'%await E("APP_VERSION") in await E("document.getElementById('news').textContent"),'someone who used an older version gets a card: %s'%await E("document.getElementById('news').textContent"))
        await pg.screenshot(path=SP+'p6_news.png')
        await pg.click('#news button:text-is("Not now")'); await pg.wait_for_timeout(150)
        ok(not await E("!!document.getElementById('news')") and await E("localStorage.getItem('folio-seen-version')")==await E("APP_VERSION"),'"Not now" dismisses it for good')
        await pg.reload(); await pg.wait_for_timeout(1800)
        ok(not await E("!!document.getElementById('news')"),'it doesn\'t come back')
        # an existing user who has never had the version recorded is told once, too
        await E("localStorage.removeItem('folio-seen-version')"); await pg.reload(); await pg.wait_for_timeout(1800)
        ok(await pg.locator('#news').is_visible(),'an existing user with no version recorded gets the card once')
        await pg.click('#news button:text-is("See what’s new")'); await pg.wait_for_timeout(300)
        ok('What’s new in Folio' in await E("document.querySelector('#dlg h2').textContent") and await E("document.querySelectorAll('#dlg .news li').length")>=5,'"See what\'s new" opens the list')
        await pg.screenshot(path=SP+'p6_whatsnew.png')
        await pg.click('#dlg button:text-is("Close")'); await pg.wait_for_timeout(200)
        ok(await E("!document.getElementById('news')") and await E("localStorage.getItem('folio-seen-version')")==await E("APP_VERSION"),'and counts as seen')
        await pg.click('#helpBtn'); await pg.click('.menu-pop >> text=What’s new'); await pg.wait_for_timeout(250)
        ok(await E("document.getElementById('dlg').open"),'Help → What\'s new opens it any time')
        await ctx.close()

        # ---- files from the operating system: a project, handed over through the launch queue
        stub="""Object.defineProperty(window, 'launchQueue', { configurable: true, writable: true, value: { setConsumer(cb) { window.__lq = cb; } } });"""
        ctx,pg=await fresh(b,watched,APP,init=stub)
        E=pg.evaluate
        await start_blank(pg)
        ok(await E("typeof window.__lq")=='function','the app asks for the launch queue')
        text=await E("""(async () => { const q = makeProject('From the OS', 'blank', 'studio'); return await (await projectFileBlob(q)).text(); })()""")
        await E("""(text) => { window.__fh = { kind: 'file', name: 'From the OS.folio.json', getFile: async () => new File([text], 'From the OS.folio.json', { type: 'application/json' }) }; return window.__lq({ files: [window.__fh] }); }""",text)
        await pg.wait_for_timeout(1000)
        ok(await E("folio.P.name")=='From the OS' and await E("fileHandles.has(folio.P.id)"),'a project handed over by the system opens, bound to its file so Save writes back to it')
        theme=json.dumps({'format':'FOLIO-THEME-1','theme':{'label':'Opened by double-click','colors':{'paper':'#FFFFFF','key':'#000000','headline':'#112233','secondary':'#445566','tint':'#EEEEEE'},'fonts':{}}})
        await E("""(text) => window.__lq({ files: [{ kind: 'file', name: 't.folio-theme.json', getFile: async () => new File([text], 't.folio-theme.json') }] })""",theme)
        await pg.wait_for_timeout(600)
        ok(await E("userThemes.some(t => t.label === 'Opened by double-click')"),'a theme file, a layout file or a kit works the same way')
        await ctx.close()
        # files that arrive while the app is still starting wait for it
        early="""Object.defineProperty(window, 'launchQueue', { configurable: true, writable: true, value: { setConsumer(cb) { setTimeout(() => cb({ files: [{ kind: 'file', name: 't.json', getFile: async () => new File([JSON.stringify({ format: 'FOLIO-THEME-1', theme: { label: 'Arrived early', colors: { paper: '#FFFFFF', key: '#000000', headline: '#112233', secondary: '#445566', tint: '#EEEEEE' }, fonts: {} } })], 't.json') }] }), 0); } } });"""
        ctx,pg=await fresh(b,watched,APP,init=early)
        ok(await pg.evaluate("userThemes.some(t => t.label === 'Arrived early')"),'a file that arrives before the app has finished starting is held until it has')
        await ctx.close()
        await b.close()
    srv.shutdown()
    finish(sum(watched,[]))
asyncio.run(main())
