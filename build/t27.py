import asyncio, importlib.util, json, pathlib, shutil, socket, struct, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request, zipfile, zlib
from playwright.async_api import async_playwright
from harness import ROOT, ART, APP, ok, watch, finish
# Pictures sent from another program (docs/STUDIO_HANDSHAKE.md): the launcher's inbox contract, exactly as Studio will use it, and what
# Folio does with them: the Images tab, placing, dropping, saving, and none of it running when Folio isn't opened by the launcher.
sys.path.insert(0, str(ROOT/'build'))
import build_launcher as BL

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
def load(path):
    spec=importlib.util.spec_from_file_location('folio_launch_t27',path); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

async def main():
    errs=[]
    work=pathlib.Path(tempfile.mkdtemp(prefix='folio-inbox-'))
    try:
        zp=work/'f.zip'; BL.build_zip(zp); zipfile.ZipFile(zp).extractall(work/'unz'); launch=work/'unz'/'Folio'/'Folio_files'/'launch.py'
        # ---- the discovery file
        port=free_port(); data=work/'data'; p=start(launch,port,data)
        info=json.loads((data/'launcher.json').read_text(encoding='utf-8')); token=info['token']
        ok(info['app']=='folio' and info['protocol']==1 and info['port']==port and isinstance(info['pid'],int) and len(token)==32 and int(token,16)>=0,'launcher.json says where Folio is and the token to use: %s'%{k:(v if k!='token' else '...') for k,v in info.items()})
        stop(p)
        port=free_port(); p=start(launch,port,data)
        token2=json.loads((data/'launcher.json').read_text(encoding='utf-8'))['token']
        ok(token2!=token,'a new launcher gets a new token')

        # ---- sending a picture
        a=png(120,80)
        s,b,_=send(port,token2,a,name='first one.png',query='&from=Studio&note=a%20prompt')
        ok(s==201 and json.loads(b)=={'id':'1','queued':1},'a picture is accepted: %s %s'%(s,b))
        s,b,_=send(port,token2,png(30,60,(0,0,255)),name='second.png',mime='image/png')
        ok(s==201 and json.loads(b)=={'id':'2','queued':2},'the next one queues behind it')
        H={'X-Folio-Token':token2}
        s,b,h=call(port,'/__folio/inbox',headers=H); lst=json.loads(b)
        ok(s==200 and [i['name'] for i in lst]==['first one.png','second.png'] and lst[0]['from']=='Studio' and lst[0]['note']=='a prompt' and lst[0]['mime']=='image/png' and lst[0]['size']==len(a) and lst[1]['from']=='','the list keeps the order they were sent in, with name, sender, note and size: %s'%lst)
        s,b,h=call(port,'/__folio/inbox/1',headers=H)
        ok(s==200 and b==a and h['Content-Type']=='image/png','a picture comes back byte for byte, with its type')
        # names and text are cleaned
        s,b,_=send(port,token2,a,name='..\\..\\folder/evil.png',query='&from='+'x'*80+'&note='+urllib.parse.quote('n'*900+'\x07'))
        last=json.loads(call(port,'/__folio/inbox',headers=H)[1])[-1]
        ok(last['name']=='evil.png' and len(last['from'])==40 and len(last['note'])==500,'a name is only a file name (no folders), a sender is cut to 40 characters and a note to 500: %s'%{k:(v if k=='name' else len(str(v))) for k,v in last.items() if k in('name','from','note')})
        send(port,token2,bytes([0xff,0xd8,0xff,0xe0])+b'0'*20,name='zweite seite ü.jpg',mime='image/jpeg')
        ok(json.loads(call(port,'/__folio/inbox',headers=H)[1])[-1]['name']=='zweite seite ü.jpg','a file name with spaces and non-ASCII letters survives the round trip')
        for t,body in [('image/jpeg',b'\xff\xd8\xff\xe0'+b'0'*20),('image/gif',b'GIF89a'+b'0'*20),('image/webp',b'RIFF\x10\x00\x00\x00WEBPVP8 '+b'0'*20)]:
            ok(send(port,token2,body,mime=t)[0]==201,'%s is accepted'%t)

        # ---- what is refused
        ok(send(port,'wrong'*6,a)[0]==401 and call(port,'/__folio/inbox','POST',a,{'Content-Type':'image/png'})[0]==401,'a missing or wrong token is refused (401)')
        ok(send(port,token2,a,extra={'Origin':'http://evil.example'})[0]==403 and send(port,token2,a,extra={'Origin':'http://127.0.0.1:%d'%port})[0]==403,'a request carrying an Origin (a web page) is refused (403), even with the right token and even naming Folio itself')
        ok(call(port,'/__folio/inbox',headers={'X-Folio-Token':token2,'Origin':'http://evil.example'})[0]==403 and call(port,'/__folio/inbox',headers={'X-Folio-Token':token2,'Origin':'http://127.0.0.1:%d'%port})[0]==200,'a web page can\'t list or fetch them either, but Folio\'s own window (its own Origin) can')
        ok(call(port,'/__folio/inbox')[0]==401 and call(port,'/__folio/inbox/1')[0]==401 and call(port,'/__folio/inbox/1','DELETE')[0]==401,'listing, fetching and deleting need the token too')
        ok(send(port,token2,a,mime='image/svg+xml')[0]==400 and send(port,token2,a,mime='text/html')[0]==400,'only png, jpeg, webp and gif are accepted (400)')
        ok(send(port,token2,a,mime='image/jpeg')[0]==400 and send(port,token2,b'not an image at all',mime='image/png')[0]==400,'the bytes must really be that type (400)')
        ok(send(port,token2,b'')[0]==400,'an empty body is refused (400)')
        r=raw(port,('POST /__folio/inbox HTTP/1.1\r\nHost: 127.0.0.1:%d\r\nX-Folio-Token: %s\r\nContent-Type: image/png\r\n\r\n'%(port,token2)).encode())
        ok(r.split(b' ',2)[1]==b'411','no Content-Length: 411')
        r=raw(port,('POST /__folio/inbox HTTP/1.1\r\nHost: 127.0.0.1:%d\r\nX-Folio-Token: %s\r\nContent-Type: image/png\r\nContent-Length: %d\r\n\r\n'%(port,token2,101*1024*1024)).encode())
        ok(r.split(b' ',2)[1]==b'413','over 100 MB: 413, refused before the body is read')
        ok(call(port,'/__folio/inbox','POST',a,{'Host':'evil.example','Content-Type':'image/png','X-Folio-Token':token2})[0]==403,'and a request addressed to another name is refused (403)')

        # ---- collecting and letting go
        ids=[i['id'] for i in json.loads(call(port,'/__folio/inbox',headers=H)[1])]
        ok(call(port,'/__folio/inbox/1','DELETE',headers=H)[0]==204 and call(port,'/__folio/inbox/1',headers=H)[0]==404 and call(port,'/__folio/inbox/1','DELETE',headers=H)[0]==404,'a picture that has been collected is deleted, and then it\'s gone')
        for i in ids[1:]: call(port,'/__folio/inbox/%s'%i,'DELETE',headers=H)
        ok(json.loads(call(port,'/__folio/inbox',headers=H)[1])==[],'the inbox is empty again')
        n=0
        while n<200 and send(port,token2,a)[0]==201: n+=1
        ok(n==200 and send(port,token2,a)[0]==507,'200 pictures can wait; the 201st is refused (507): %d'%n)
        stop(p)

        # ---- the file goes with the launcher
        L=load(launch); port=free_port(); seen={}
        def wait(): seen['there']=(data/'launcher.json').is_file()
        L.wait_forever=wait; L.find_browser=lambda:None
        rc=L.main(['--no-window','--port',str(port),'--data',str(data)])
        ok(seen.get('there') and not (data/'launcher.json').exists(),'launcher.json exists while Folio runs and is removed when it stops cleanly')

        # ---- Folio's side, opened by the launcher
        port=free_port(); p=start(launch,port,data); tok=json.loads((data/'launcher.json').read_text(encoding='utf-8'))['token']; url='http://127.0.0.1:%d/'%port
        async with async_playwright() as pw:
            b=await pw.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':900}); pg=await ctx.new_page(); errs.append(watch(pg)); E=pg.evaluate
            await pg.goto(url); await pg.wait_for_timeout(1500)
            # the start screen is up: a picture sent now waits at the launcher, then goes into the project you make
            send(port,tok,png(80,80),name='early.png',query='&from=Studio')
            await pg.wait_for_timeout(3500)
            ok(len(json.loads(call(port,'/__folio/inbox',headers={'X-Folio-Token':tok})[1]))==1 and not await E("(folio.P.tray || []).length"),'with the start screen showing, a picture waits at the launcher instead of going into a project you can\'t see')
            await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
            if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
            for _ in range(30):
                if await E("(folio.P.tray || []).length")==1: break
                await pg.wait_for_timeout(250)
            ok(await E("folio.P.tray.map(t => t.name).join()")=='early' and json.loads(call(port,'/__folio/inbox',headers={'X-Folio-Token':tok})[1])==[],'and once you have made a project it goes in, and the launcher lets go')
            await E("folio.P.tray = []; folio.saveNow()")
            ok(await E("!!LAUNCHER")==True and await E("!!document.getElementById('tabImages')"),'Folio opened by the launcher knows it has one, and has an Images tab')
            await pg.click('#tabImages'); await pg.wait_for_timeout(300)
            ok(await pg.locator('#imagesPanel .imgcell').count()==0 and 'No pictures yet' in await pg.inner_text('#imagesPanel'),'the tab starts empty')
            await pg.click('#tabPages'); await pg.wait_for_timeout(200)
            s1=send(port,tok,png(120,80),name='wide.png',query='&from=Studio&note=first')[0]; s2=send(port,tok,png(60,90,(0,0,255)),name='tall.png',query='&from=Studio')[0]
            for _ in range(40):
                if await pg.locator('#imagesPanel .imgcell').count()==2: break
                await pg.wait_for_timeout(250)
            ok(s1==201 and s2==201 and await pg.locator('#imagesPanel .imgcell').count()==2,'two pictures sent to the launcher turn up in the Images tab within a few seconds')
            ok(await E("document.getElementById('tabImages').getAttribute('aria-selected')")=='true','and the tab opens itself, so you see them arrive')
            ok('2 pictures from Studio' in await E("document.getElementById('toast') ? document.getElementById('toast').textContent : ''"),'with a note saying how many and from what: %s'%await E("document.getElementById('toast') ? document.getElementById('toast').textContent : ''"))
            ok(json.loads(call(port,'/__folio/inbox',headers={'X-Folio-Token':tok})[1])==[],'and the launcher has let go of them')
            names=await E("[...document.querySelectorAll('#imagesPanel .imgname')].map(n => n.textContent)")
            ok(names==['wide','tall'] and await E("[...document.querySelectorAll('#imagesPanel img')].every(i => i.complete && i.naturalWidth > 0)"),'in the order sent, with their pictures showing: %s'%names)
            tray=await E("folio.P.tray.map(t => [t.name, t.from || '', t.note || ''])")
            ok(tray==[['wide','Studio','first'],['tall','Studio','']],'the project keeps the name, who sent it and the note: %s'%tray)

            # place on the page
            await pg.click('#imagesPanel .imgplace >> nth=0'); await pg.wait_for_timeout(300)
            el=await E("(() => { const e = folio.P.pages[0].elements.at(-1); return { type: e.type, asset: e.asset, w: e.w, h: e.h, x: e.x, y: e.y, name: e.name }; })()")
            pgw=await E("[folio.P.pages[0].w, folio.P.pages[0].h]")
            ok(el['type']=='image' and el['asset']==await E("folio.P.tray[0].asset") and el['name']=='wide' and abs(el['x']+el['w']/2-pgw[0]/2)<2 and abs(el['w']/el['h']-1.5)<.01 and el['w']<=pgw[0]*.55+1,'a click places it on the page, centred, in proportion, and selected: %s'%el)
            ok(await E("folio.S.sel.length")==1,'(it is selected)')
            # into the selected frame
            fid=await E("(() => { const e = newImage(100, 100, 600, 800, { isArt: true, name: 'Frame one' }); folio.mutate(() => { folio.P.pages[0].elements.push(e); folio.S.sel = [e.id]; }); return e.id; })()")
            n0=await E("folio.P.pages[0].elements.length")
            await pg.click('#imagesPanel .imgplace >> nth=1'); await pg.wait_for_timeout(300)
            fr=await E("(id => folio.P.pages[0].elements.find(e => e.id === id))",fid)
            ok(fr['asset']==await E("folio.P.tray[1].asset") and await E("folio.P.pages[0].elements.length")==n0,'with a picture frame selected, a click fills that frame instead of adding a new picture')
            # drag onto a frame, and onto the bare page
            fid2=await E("(() => { const e = newImage(1200, 1800, 700, 700, { isArt: true, name: 'Frame two' }); folio.mutate(() => { folio.P.pages[0].elements.push(e); folio.S.sel = []; }); return e.id; })()")
            await E("folio.goPage(0)"); await pg.wait_for_timeout(300)
            z=await E("folio.S.zoom"); n0=await E("folio.P.pages[0].elements.length")
            await pg.drag_and_drop('#imagesPanel .imgplace >> nth=0','#stage',target_position={'x':1550*z,'y':2150*z}); await pg.wait_for_timeout(400)
            fr2=await E("(id => folio.P.pages[0].elements.find(e => e.id === id))",fid2)
            ok(fr2['asset']==await E("folio.P.tray[0].asset") and await E("folio.P.pages[0].elements.length")==n0,'dragging a picture onto a frame fills it')
            await pg.drag_and_drop('#imagesPanel .imgplace >> nth=1','#stage',target_position={'x':1900*z,'y':600*z}); await pg.wait_for_timeout(400)
            nw=await E("(() => { const e = folio.P.pages[0].elements.at(-1); return { type: e.type, cx: e.x + e.w / 2, cy: e.y + e.h / 2 }; })()")
            ok(nw['type']=='image' and abs(nw['cx']-1900)<=2/z and abs(nw['cy']-600)<=2/z and await E("folio.P.pages[0].elements.length")==n0+1,'dragging one onto the bare page puts a new picture where it was dropped: %s'%{k:round(v) if k!='type' else v for k,v in nw.items()})
            # taking one out of the list leaves what's on the page
            await pg.hover('#imagesPanel .imgcell >> nth=0'); await pg.click('#imagesPanel .imgcell >> nth=0 >> .imgx'); await pg.wait_for_timeout(300)
            ok(await E("folio.P.tray.length")==1 and await pg.locator('#imagesPanel .imgcell').count()==1 and await E("folio.P.pages[0].elements.filter(e => e.type === 'image' && e.asset).length")>=3,'taking one out of the list leaves the pictures already on the page')
            # saved with the project
            await E("folio.saveNow()"); await pg.reload(); await pg.wait_for_timeout(1800)
            await pg.click('#tabImages'); await pg.wait_for_timeout(400)
            ok(await E("folio.P.tray.length")==1 and await E("[...document.querySelectorAll('#imagesPanel img')].every(i => i.complete && i.naturalWidth > 0)") and await pg.locator('#imagesPanel .imgcell').count()==1,'after closing and reopening, the list and its picture are still there')
            async with pg.expect_download() as d: await pg.click('#projectBtn'); await pg.click('text=Download a copy')
            dl=await d.value; path=work/'out.folio.json'; await dl.save_as(str(path)); pj=json.loads(path.read_text(encoding='utf-8'))
            ok(pj['project']['tray'][0]['asset'] in [x['id'] for x in pj['assets']],'the project file carries the list and its pictures')
            await b.close()
        stop(p)

        # ---- not opened by the launcher: nothing runs, but the tab still works
        async with async_playwright() as pw:
            b=await pw.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':900}); pg=await ctx.new_page(); errs.append(watch(pg)); E=pg.evaluate
            asked=[]; pg.on('request',lambda r: asked.append(r.url) if '__folio' in r.url else None)
            await pg.goto(APP); await pg.wait_for_timeout(1500)
            await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
            if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
            await pg.wait_for_timeout(2500)
            ok(await E("LAUNCHER")==None and not asked,'opened from a file, Folio has no launcher and never asks for pictures: %s'%asked)
            await pg.click('#tabImages'); await pg.wait_for_timeout(300)
            async with pg.expect_file_chooser() as fc: await pg.click('text=Add images…')
            await (await fc.value).set_files([ART]); await pg.wait_for_timeout(1000)
            ok(await pg.locator('#imagesPanel .imgcell').count()==1 and await E("folio.P.tray[0].name")=='art' and 'sent from' not in await pg.inner_text('#imagesPanel'),'"Add images…" works without any launcher')
            await b.close()

        # ---- a launcher that stops is noticed, once
        port=free_port(); p=start(launch,port,data)
        async with async_playwright() as pw:
            b=await pw.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':900}); pg=await ctx.new_page(); E=pg.evaluate
            await pg.goto('http://127.0.0.1:%d/'%port); await pg.wait_for_timeout(1500)
            await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
            stop(p)
            for _ in range(40):
                if 'launcher has stopped' in await E("document.getElementById('toast') ? document.getElementById('toast').textContent : ''"): break
                await pg.wait_for_timeout(500)
            ok('launcher has stopped' in await E("document.getElementById('toast') ? document.getElementById('toast').textContent : ''"),'if the launcher stops, Folio says so and stops asking')
            await b.close()
    finally:
        shutil.rmtree(work,ignore_errors=True)
    return [e for l in errs for e in l]
finish(asyncio.run(main()))
