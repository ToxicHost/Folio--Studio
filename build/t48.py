import asyncio, json, os, pathlib, shutil, socket, struct, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request, zipfile, zlib
from playwright.async_api import async_playwright
from harness import ROOT, APP, ok, watch, finish
sys.path.insert(0, str(ROOT/'build'))
import build_launcher as BL
# (the launcher helpers below are the same as t27's)
def png(w,h,rgb=(255,0,0)):
    raw=b''.join(b'\x00'+bytes(rgb)*w for _ in range(h))
    def chunk(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
def free_port():
    s=socket.socket(); s.bind(('127.0.0.1',0)); p=s.getsockname()[1]; s.close(); return p
def call(port,path,method='GET',body=None,headers=None):
    req=urllib.request.Request('http://127.0.0.1:%d%s'%(port,path),data=body,method=method,headers=headers or {})
    try:
        with urllib.request.urlopen(req,timeout=10) as r: return r.status,r.read(),r.headers
    except urllib.error.HTTPError as e: return e.code,e.read(),e.headers
def send(port,token,data,name='a.png',mime='image/png',query='',extra=None):
    h={'Content-Type':mime,'X-Folio-Token':token,**(extra or {})}
    return call(port,'/__folio/inbox?name=%s%s'%(urllib.parse.quote(name),query),'POST',data,h)
def raw(port,request):
    """A hand-made HTTP request, for the cases a client library won't send."""
    s=socket.create_connection(('127.0.0.1',port),timeout=10); s.sendall(request); out=b''
    try:
        while True:
            c=s.recv(65536)
            if not c: break
            out+=c
    except OSError: pass
    s.close(); return out
def start(launch,port,data):
    p=subprocess.Popen([sys.executable,'-u',str(launch),'--no-window','--port',str(port),'--data',str(data)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
    for _ in range(60):
        try:
            if call(port,'/__folio')[0]==200: break
        except Exception: time.sleep(.2)
    return p
def stop(p):
    p.terminate()
    try: p.communicate(timeout=10)
    except subprocess.TimeoutExpired: p.kill(); p.communicate()
# Asking Studio for a picture (docs/STUDIO_HANDSHAKE.md, section 5): the launcher's request queue exactly as Studio will use it (listing,
# every refusal, bad requests, answering with `for`, taking one back), and in a real Folio window: asking from a frame's right-click
# menu, the frame waiting, the answer going straight into it, taking a request back; and no such menu item when Folio isn't opened by
# the launcher.
async def main():
    errs=[]
    work=pathlib.Path(tempfile.mkdtemp(prefix='folio-req-'))
    try:
        zp=work/'f.zip'; BL.build_zip(zp); zipfile.ZipFile(zp).extractall(work/'unz'); launch=work/'unz'/'Folio'/'Folio_files'/'launch.py'
        os.environ['FOLIO_LISTEN_SECONDS']='4'   # (Studio counts as listening for 30 s after it last checked; 4 s here, so the test can see it stop)
        port=free_port(); data=work/'data'; p=start(launch,port,data)
        token=json.loads((data/'launcher.json').read_text(encoding='utf-8'))['token']; T={'X-Folio-Token':token}
        st,body,_=call(port,'/__folio')
        ok(json.loads(body).get('features')==['requests'] and json.loads(body)['protocol']==1,'the launcher says it takes requests, still protocol 1: %s'%body)
        ok(call(port,'/__folio/requests',headers=T)[1]==b'[]','no requests at first')
        ok(call(port,'/__folio/requests')[0]==401,'listing needs the token')
        ok(call(port,'/__folio/requests',headers={**T,'Origin':'http://evil.example'})[0]==403,'a web page can’t list them')
        J={**T,'Content-Type':'application/json'}
        ok(call(port,'/__folio/requests','POST',b'nope',J)[0]==400,'a request that isn’t JSON is refused')
        ok(call(port,'/__folio/requests','POST',json.dumps({'prompt':'x','width':5,'height':99999}).encode(),J)[0]==400,'so is a silly size')
        ok(call(port,'/__folio/requests','POST',json.dumps({'prompt':'x','width':100,'height':100}).encode(),{**J,'Origin':'http://evil.example'})[0]==403,'and one from another web page')
        # ---- a real Folio window from the launcher
        async with async_playwright() as pw:
            b=await pw.chromium.launch(); pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page(); errs.append(watch(pg)); E=pg.evaluate
            await pg.goto('http://127.0.0.1:%d/'%port); await pg.wait_for_timeout(1500)
            await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
            if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
            fid=await E("(() => { const e = newImage(300, 300, 1200, 800, { name: 'Hero frame' }); folio.mutate(() => { folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }, null, { structure: true }); return e.id; })()")
            await pg.wait_for_timeout(300)
            x,y=await E("(() => { const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + 900 * folio.S.zoom, r.top + 700 * folio.S.zoom]; })()")
            await pg.wait_for_timeout(5000)   # nothing has checked for requests lately
            await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
            ok(await pg.locator('.menu-pop >> text=Ask Studio').count()==0,'while Studio isn’t checking for requests, Folio doesn’t offer to ask it')
            await pg.keyboard.press('Escape')
            call(port,'/__folio/requests',headers=T); await pg.wait_for_timeout(2500)   # Studio checks in
            await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
            item=pg.locator('.menu-pop >> text=Ask Studio for a picture…')
            ok(await item.count()==1,'once Studio checks for requests, an empty frame’s right-click menu offers “Ask Studio for a picture…”')
            await item.click(); await pg.wait_for_timeout(300)
            ok('1200 × 800 px' in await E("document.getElementById('dlg').textContent"),'the dialog says the size Studio will be asked for')
            ok('Requests from Folio' in await E("document.getElementById('dlg').textContent"),'the dialog says where to find the request in Studio')
            await pg.locator('#dlg textarea[aria-label="What to draw"]').fill('A lighthouse at night, in ink')
            await pg.locator('#dlg textarea[aria-label="Leave out"]').fill('blurry, text')
            await pg.locator('#dlg input[aria-label="Seed"]').fill('1234')
            await pg.locator('#dlg .dfoot button:has-text("Ask Studio")').click(); await pg.wait_for_timeout(500)
            el=await E("(id => folio.P.pages[0].elements.find(e => e.id === id))",fid)
            ok(el.get('studioRequest','').startswith('r'),'the frame remembers its request')
            stage=await E("document.getElementById('stage').textContent")
            ok('Waiting for Studio' in stage and 'Requests from Folio' in stage and 'Send to Folio for this frame' in stage,'the frame says it is waiting, and what to press in Studio')
            ok('Requests from Folio' in await E("document.getElementById('inspector').textContent") and await pg.locator('#inspector button:has-text("Take back the request")').count()==1,'so does the inspector, with a Take back button')
            reqs=json.loads(call(port,'/__folio/requests',headers=T)[1])
            ok(len(reqs)==1 and reqs[0]['prompt']=='A lighthouse at night, in ink' and reqs[0]['width']==1200 and reqs[0]['height']==800 and 'Hero frame' in reqs[0]['label'],'Studio sees the request: what to draw, the size, and where it’s for: %s'%reqs)
            ok(reqs[0].get('negative_prompt')=='blurry, text' and reqs[0].get('seed')==1234,'with what to leave out and the seed')
            bad=json.loads(call(port,'/__folio/requests','POST',json.dumps({'prompt':'x','width':100,'height':100,'seed':'lots','negative_prompt':7}).encode(),J)[1])['id']
            got=[r for r in json.loads(call(port,'/__folio/requests',headers=T)[1]) if r['id']==bad][0]
            ok('seed' not in got and 'negative_prompt' not in got,'a seed that isn’t a whole number, or a negative prompt that isn’t text, is left out')
            call(port,'/__folio/requests/'+bad,'DELETE',None,T)
            # Studio answers
            st,body,_=send(port,token,png(60,40,(0,0,255)),'lighthouse.png',query='&from=Studio&for='+reqs[0]['id'])
            ok(st==201,'Studio sends the picture for the request')
            ok(call(port,'/__folio/requests',headers=T)[1]==b'[]','the request is answered, so it leaves the queue')
            for _ in range(20):
                await pg.wait_for_timeout(300)
                el=await E("(id => folio.P.pages[0].elements.find(e => e.id === id))",fid)
                if el.get('asset'): break
            ok(el.get('asset') and 'studioRequest' not in el,'the picture goes straight into the frame, which stops waiting')
            ok('sent the picture for Hero frame' in await E("document.getElementById('toast').textContent"),'and Folio says so')
            # asking again, then taking it back
            await E("(id => { folio.S.sel = [id]; selectionChanged(); })",fid)
            call(port,'/__folio/requests',headers=T); await pg.wait_for_timeout(2500)   # Studio still checking
            await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
            await pg.locator('.menu-pop >> text=Ask Studio for a new picture…').click(); await pg.wait_for_timeout(300)
            ok(await E("document.querySelector('#dlg textarea').value")=='A lighthouse at night, in ink' and await E("document.querySelector('#dlg input[aria-label=\"Seed\"]').value")=='1234','asking again remembers what you asked for last time, seed included')
            await pg.locator('#dlg input[aria-label="Seed"]').fill('')
            await pg.locator('#dlg .dfoot button:has-text("Ask Studio")').click(); await pg.wait_for_timeout(500)
            r2=json.loads(call(port,'/__folio/requests',headers=T)[1])
            ok(len(r2)==1 and r2[0].get('seed')==-1,'a second request is waiting, with a random seed this time')
            await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
            await pg.locator('.menu-pop >> text=Take back the request to Studio').click(); await pg.wait_for_timeout(500)
            ok(call(port,'/__folio/requests',headers=T)[1]==b'[]' and 'studioRequest' not in await E("(id => folio.P.pages[0].elements.find(e => e.id === id))",fid),'taking it back empties the queue and the frame stops waiting')
            # a duplicate isn't waiting
            await E("(id => folio.mutate(() => { folio.P.pages[0].elements.find(e => e.id === id).studioRequest = 'r99'; }))",fid)
            ok('studioRequest' not in await E("(id => freshCopy(folio.P.pages[0].elements.find(e => e.id === id)))",fid),'a copy of a waiting frame doesn’t wait too')
            # a frame waiting for a request the launcher doesn't have (as after closing Folio) stops waiting by itself
            await pg.wait_for_timeout(2500)
            ok('studioRequest' not in await E("(id => folio.P.pages[0].elements.find(e => e.id === id))",fid) and 'Waiting for Studio' not in await E("document.getElementById('stage').innerHTML"),'a frame waiting for a request that no longer exists stops waiting by itself')
            # Studio stops checking: the option goes away again
            await pg.wait_for_timeout(5000)
            await E("(id => { folio.S.sel = [id]; selectionChanged(); })",fid)
            await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
            ok(await pg.locator('.menu-pop >> text=Ask Studio').count()==0,'when Studio stops checking, the option goes away again')
            await pg.keyboard.press('Escape')
            await b.close()
            # opened from the file: no launcher, no menu item
            b=await pw.chromium.launch(); pg=await (await b.new_context(viewport={'width':1440,'height':900})).new_page(); errs.append(watch(pg)); E=pg.evaluate
            await pg.goto(APP); await pg.wait_for_timeout(1500)
            await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
            if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
            await E("(() => { const e = newImage(300, 300, 1200, 800, {}); folio.mutate(() => { folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }, null, { structure: true }); })()"); await pg.wait_for_timeout(300)
            x,y=await E("(() => { const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + 900 * folio.S.zoom, r.top + 700 * folio.S.zoom]; })()")
            await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(300)
            ok(await pg.locator('.menu-pop >> text=Ask Studio').count()==0,'opened from the file, there is nothing to ask, so no menu item')
            await pg.keyboard.press('Escape')
            await E("folio.mutate(() => { folio.P.pages[0].elements[0].studioRequest = 'r5'; })"); await E("activateProject(folio.P)"); await pg.wait_for_timeout(300)
            ok('studioRequest' not in await E("folio.P.pages[0].elements[0]"),'and a frame saved while waiting stops waiting when the project opens there')
            await b.close()
        stop(p)
    finally: shutil.rmtree(work, ignore_errors=True)
    return [e for l in errs for e in l]
finish(asyncio.run(main()))
