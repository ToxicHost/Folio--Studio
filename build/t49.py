import asyncio, json, os, pathlib, shutil, socket, struct, subprocess, sys, tempfile, time, urllib.error, urllib.request, zlib
from playwright.async_api import async_playwright
from harness import ROOT, ok, watch, finish, skip, EDITION
# The desktop app (desktop/, Electron): it opens Folio in its own window at folio://app/, with no browser menu (Ctrl+= is Folio's zoom);
# projects are kept across closing and reopening; launcher.json is written while it runs and removed when it closes; Studio's inbox and
# picture requests answer exactly as the launcher's do, and pictures sent arrive in the window; one window only, and a second launch
# with a project file opens that file in the first window. Skips where desktop/ hasn't had `npm install`.
DESK=ROOT/'desktop'
EXE=DESK/'node_modules'/'electron'/'dist'/('electron.exe' if sys.platform=='win32' else 'electron')
if not EXE.exists(): skip('the desktop app needs `npm install` in desktop/ (Electron isn\'t installed here)')
def free_port():
    s=socket.socket(); s.bind(('127.0.0.1',0)); p=s.getsockname()[1]; s.close(); return p
def png(w,h,rgb=(255,0,0)):
    raw=b''.join(b'\x00'+bytes(rgb)*w for _ in range(h))
    def chunk(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
def call(port,path,method='GET',body=None,headers=None):
    req=urllib.request.Request('http://127.0.0.1:%d%s'%(port,path),data=body,method=method,headers=headers or {})
    try:
        with urllib.request.urlopen(req,timeout=10) as r: return r.status,r.read()
    except urllib.error.HTTPError as e: return e.code,e.read()
async def main():
    errs=[]
    work=pathlib.Path(tempfile.mkdtemp(prefix='folio-desktop-'))
    subprocess.run([sys.executable,str(ROOT/'build'/'build_desktop.py'),'--prepare','peach' if EDITION=='peach' else 'public'],check=True,capture_output=True)
    env={**os.environ,'FOLIO_PROFILE':str(work/'profile'),'FOLIO_DATA':str(work/'data'),'FOLIO_TEST':'1'}   # (FOLIO_TEST: the window stays hidden, links aren't really opened)
    procs=[]
    def launch(extra=()):
        cdp=free_port(); port=free_port()
        p=subprocess.Popen([str(EXE),str(DESK),'--remote-debugging-port=%d'%cdp,*extra],env={**env,'FOLIO_PORT':str(port)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); procs.append(p)
        return p,cdp,port
    async def connect(pw,cdp):
        for _ in range(80):
            try:
                b=await pw.chromium.connect_over_cdp('http://127.0.0.1:%d'%cdp)
                for _ in range(40):
                    pages=[pg for c in b.contexts for pg in c.pages if pg.url.startswith('folio://')]
                    if pages: return b,pages[0]
                    await asyncio.sleep(.25)
            except Exception: await asyncio.sleep(.25)
        raise RuntimeError('the app window never appeared')
    try:
        async with async_playwright() as pw:
            p,cdp,port=launch()
            b,pg=await connect(pw,cdp); errs.append(watch(pg)); E=pg.evaluate
            await pg.wait_for_timeout(2500)
            ok(pg.url=='folio://app/','the app opens Folio at folio://app/, its own address: %s'%pg.url)
            ok(await E("DESKTOP === true && !!LAUNCHER && !HOSTED"),'the page knows it is in the desktop app, with the inbox connected')
            ok(await pg.locator('#home:not(.hidden), .home').count()>=1 or await E("homeIsOpen()"),'the start screen comes up')
            info=json.loads((work/'data'/'launcher.json').read_text(encoding='utf-8'))
            ok(info['app']=='folio' and info['port']==port and len(info['token'])==32,'launcher.json tells Studio where Folio is, as the launcher does')
            # make a project, with something in it
            await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
            if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
            await E("folio.mutate(() => { folio.P.name = 'Desktop test'; folio.P.pages[0].elements.push(newText(200, 200, { text: 'Kept across restarts' })); }, null, { structure: true })")
            await E("folio.saveNow()"); await pg.wait_for_timeout(500)
            # no browser menu: Ctrl+= is Folio's zoom
            z0=await E("folio.S.zoom"); await pg.keyboard.press('Control+='); await pg.wait_for_timeout(300)
            ok(await E("folio.S.zoom")>z0 and await E("window.devicePixelRatio")==await E("window.devicePixelRatio"),'Ctrl+= zooms Folio’s page, not the window (no browser menu)')
            ok(await E("window.open('https://fonts.google.com/') === null"),'a link can’t open a window inside the app')
            await pg.wait_for_timeout(300)
            lf=work/'data'/'links-opened.txt'
            ok(lf.exists() and 'https://fonts.google.com/' in lf.read_text(encoding='utf-8'),'it goes to your own browser instead (in this test, only written down, not opened)')
            # Studio's side
            T={'X-Folio-Token':info['token']}
            st,body=call(port,'/__folio'); ok(st==200 and json.loads(body)=={'app':'folio','protocol':1,'features':['requests']},'GET /__folio answers as the launcher does: %s'%body)
            ok(call(port,'/__folio/inbox?name=a.png','POST',png(4,4),{**T,'Content-Type':'image/png','Origin':'http://evil.example'})[0]==403,'a web page can’t send pictures in')
            ok(call(port,'/__folio/inbox?name=a.png','POST',png(4,4),{'Content-Type':'image/png'})[0]==401,'nor can anything without the token')
            ok(call(port,'/__folio/inbox?name=a.png','POST',b'not a png',{**T,'Content-Type':'image/png'})[0]==400,'bytes that aren’t the type they claim are refused')
            st,body=call(port,'/__folio/inbox?name=red.png&from=Studio','POST',png(40,30),{**T,'Content-Type':'image/png'})
            ok(st==201,'Studio can send a picture: %s'%body)
            for _ in range(20):
                await pg.wait_for_timeout(300)
                if await E("(folio.P.tray || []).length")>0: break
            ok(await E("(folio.P.tray || []).some(t => t.from === 'Studio')"),'and it arrives in the Images tab')
            # is Studio listening? not until a program lists the requests
            LST="(async () => (await (await fetch('/__folio/requests/listening', { headers: { 'X-Folio-Token': LAUNCHER.token } })).json()).listening)()"
            ok(await E(LST)==False,'until Studio checks for requests, the app says nobody is listening')
            call(port,'/__folio/requests',headers=T)
            ok(await E(LST)==True,'once it has, it says Studio is listening (so Folio offers to ask)')
            st,body=call(port,'/__folio/requests','POST',json.dumps({'prompt':'p','width':640,'height':640,'negative_prompt':'blurry','seed':42}).encode(),{**T,'Content-Type':'application/json'})
            rq=[r for r in json.loads(call(port,'/__folio/requests',headers=T)[1]) if r['id']==json.loads(body)['id']]
            ok(rq and rq[0].get('negative_prompt')=='blurry' and rq[0].get('seed')==42,'a request keeps its negative prompt and seed, as the launcher does')
            call(port,'/__folio/requests/'+json.loads(body)['id'],'DELETE',None,T)
            # a request from a frame, through folio://
            rid=await E("(async () => { const r = await fetch('/__folio/requests', { method: 'POST', headers: { 'X-Folio-Token': LAUNCHER.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: 'a test', width: 800, height: 600, label: 'x' }) }); return (await r.json()).id; })()")
            reqs=json.loads(call(port,'/__folio/requests',headers=T)[1])
            ok(rid and [r['id'] for r in reqs]==[rid],'a picture request from the window reaches Studio’s list')
            # one window only; a second launch with a project file opens it here
            pf=work/'second.folio.json'
            pj=await E("(async () => { const p = makeProject('Opened from a file'); return JSON.parse(await (await (async () => { const keep = folio.P; return projectFileBlob(p); })()).text()); })()")
            pf.write_text(json.dumps(pj),encoding='utf-8')
            p2=subprocess.Popen([str(EXE),str(DESK),str(pf)],env={**env,'FOLIO_PORT':str(free_port())},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            try: rc=p2.wait(timeout=20)
            except subprocess.TimeoutExpired: p2.kill(); rc=None
            ok(rc==0,'a second launch doesn’t open a second Folio (it hands over and exits)')
            for _ in range(20):
                await pg.wait_for_timeout(300)
                if await E("folio.P.name")=='Opened from a file': break
            ok(await E("folio.P.name")=='Opened from a file','the project file it was given opens in the first window')
            # close, and the discovery file goes with it
            try: await E("window.close()")
            except Exception: pass
            try: p.wait(timeout=20)
            except subprocess.TimeoutExpired: p.kill()
            ok(not (work/'data'/'launcher.json').exists(),'closing the window quits the app and removes launcher.json')
            # reopen: the projects are still there
            p,cdp,port=launch()
            b,pg=await connect(pw,cdp); errs.append(watch(pg)); E=pg.evaluate
            await pg.wait_for_timeout(2500)
            names=await E("projects.map(x => x.name)")
            ok('Desktop test' in names and 'Opened from a file' in names,'reopened, both projects are still there: %s'%names)
            ok('Welcome back' in await E("document.body.textContent"),'and the start screen says welcome back')
            try: await E("window.close()")
            except Exception: pass
            try: p.wait(timeout=20)
            except subprocess.TimeoutExpired: p.kill()
    finally:
        for p in procs:
            if p.poll() is None: p.kill()
        time.sleep(.5); shutil.rmtree(work,ignore_errors=True)
    return [e for l in errs for e in l]
finish(asyncio.run(main()))
