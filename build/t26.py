import asyncio, importlib.util, json, pathlib, re, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request, zipfile
from playwright.async_api import async_playwright
from harness import ROOT, SP, ok, watch, finish
# The zip friends unpack and double-click (build/build_launcher.py, src/launcher/): what's in it, that its launcher serves only this
# computer, finds a browser and follows the window's life, that Folio runs from it, and that projects stay put between runs.
sys.path.insert(0, str(ROOT/'build'))
import build_launcher as BL
from harness import FORBIDDEN   # the names that must appear nowhere (private/forbidden-names.json, never in the project)
NAME='|'.join(re.escape(w) for w in FORBIDDEN) or r'(?!x)x'
BASE64=re.compile(r'[A-Za-z0-9+/=]{200,}')
def free_port():
    s=socket.socket(); s.bind(('127.0.0.1',0)); p=s.getsockname()[1]; s.close(); return p
def get(port,path='/',host=None,method='GET'):
    req=urllib.request.Request('http://127.0.0.1:%d%s'%(port,path),method=method,headers={'Host':host} if host else {})
    try:
        with urllib.request.urlopen(req,timeout=5) as r: return r.status,r.read(),r.headers.get('Content-Type')
    except urllib.error.HTTPError as e: return e.code,e.read(),e.headers.get('Content-Type')
def start(launch,port,data,*extra):
    p=subprocess.Popen([sys.executable,'-u',str(launch),'--no-window','--port',str(port),'--data',str(data),*extra],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
    for _ in range(60):
        try:
            if get(port,'/__folio')[0]==200: return p
        except Exception: pass
        time.sleep(.2)
    return p
def stop(p):
    p.terminate()
    try: return p.communicate(timeout=10)[0]
    except subprocess.TimeoutExpired: p.kill(); return p.communicate()[0]
def load(path):
    spec=importlib.util.spec_from_file_location('folio_launch',path); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

async def main():
    errs=[]
    work=pathlib.Path(tempfile.mkdtemp(prefix='folio-launcher-'))
    try:
        # ---- the zip
        z1=work/'a.zip'; z2=work/'b.zip'; BL.build_zip(z1); BL.build_zip(z2)
        ok(z1.read_bytes()==z2.read_bytes(),'the same source makes the same zip, byte for byte')
        z=zipfile.ZipFile(z1); info={i.filename:i for i in z.infolist()}
        ok(sorted(info)==sorted(['Folio/README.txt','Folio/start-windows.bat','Folio/start-macos.command','Folio/start-linux.sh','Folio/Folio_files/launch.py','Folio/Folio_files/Folio_Studio.html']),'it holds the readme, the three start scripts, the launcher and Folio: %s'%sorted(info))
        mode=lambda n:(info[n].external_attr>>16)&0o777
        ok(mode('Folio/start-macos.command')==0o755 and mode('Folio/start-linux.sh')==0o755 and mode('Folio/Folio_files/launch.py')==0o644,'the Mac and Linux scripts are marked executable inside the zip')
        bat=z.read('Folio/start-windows.bat'); sh=z.read('Folio/start-linux.sh'); cmd=z.read('Folio/start-macos.command')
        ok(b'\r\n' in bat and bat.count(b'\n')==bat.count(b'\r\n'),'the Windows script has Windows line endings throughout')
        ok(b'\r' not in sh and b'\r' not in cmd and sh.startswith(b'#!/bin/sh') and cmd.startswith(b'#!/bin/sh'),'the Mac and Linux scripts have plain line endings and a shebang')
        page=z.read('Folio/Folio_files/Folio_Studio.html').decode('utf-8')
        ok('const TEMPLATES=[];' not in page and 'const PEACH_COPY=[];' in page and page==(ROOT/'dist'/'Folio_Studio.html').read_text(encoding='utf-8'),'Folio inside it is the release (the PEACH kit, no character text), the same file as dist/Folio_Studio.html')
        txt=''.join(BASE64.sub('',z.read(n).decode('utf-8')) for n in info if not n.endswith('.html'))+BASE64.sub('',page)
        ok(not re.search(r'\b(%s)\b'%NAME,txt,re.I),'the owner\'s name is nowhere in it')
        z.extractall(work/'unz'); root=work/'unz'/'Folio'; launch=root/'Folio_files'/'launch.py'
        py=subprocess.run([sys.executable,'-m','py_compile',str(launch)],capture_output=True,text=True)
        bash=shutil.which('bash')
        bad=[n for n in ('start-linux.sh','start-macos.command') if bash and subprocess.run([bash,'-n',str(root/n)],capture_output=True).returncode]
        ok(py.returncode==0 and not bad,'the launcher compiles%s'%('' if bash else ' (bash isn\'t here, so the shell scripts weren\'t syntax-checked)')+(' ; shell errors in %s'%bad if bad else ''))

        # ---- serving, and only this computer
        port=free_port(); data=work/'data'
        p=start(launch,port,data)
        s,body,kind=get(port)
        token=json.loads((data/'launcher.json').read_text(encoding='utf-8'))['token']; meta=('<meta name="folio-launcher" content="%s">'%token).encode()
        ok(s==200 and body.replace(meta,b'',1)==page.encode('utf-8') and meta in body[:400] and kind.startswith('text/html'),'it serves Folio at 127.0.0.1 with the launcher token added to the page (%d bytes, %s)'%(len(body),kind))
        ok(get(port,'/Folio_Studio.html')[1]==body and get(port,'/index.html')[1]==body and get(port,'/',method='HEAD')[:2]==(200,b''),'also as Folio_Studio.html (the Help menu\'s "single-file version") and for HEAD requests')
        ans=json.loads(get(port,'/__folio')[1])
        ok(ans.get('app')=='folio' and ans.get('protocol')==1,'and answers the "is Folio already running?" question')
        ok(get(port,'/etc/passwd')[0]==404 and get(port,'/../launch.py')[0]==404 and get(port,'/Folio_files/launch.py')[0]==404,'nothing else is served: no files, no directory listing')
        ok(get(port,'/',host='evil.example')[0]==403 and get(port,'/',host='127.0.0.1.evil.example:%d'%port)[0]==403 and get(port,'/',host='localhost:%d'%port)[0]==200,'a request addressed to any other name is refused (the guard against a web page pointing its own name at this computer)')
        others=[a[4][0] for a in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET) if not a[4][0].startswith('127.')]
        reach=[ip for ip in others if socket.socket().connect_ex((ip,port))==0]
        ok(not reach,'it listens on 127.0.0.1 only: %s'%('not reachable on this machine\'s other addresses %s'%others if others else 'no other address here to try (checked the binding instead)'))
        r=subprocess.run([sys.executable,str(launch),'--no-window','--port',str(port),'--data',str(data)],capture_output=True,text=True,timeout=15)
        ok(r.returncode==0 and 'already running' in r.stdout,'starting it again while it runs just says so and leaves the first one alone: %r'%r.stdout.strip()[:60])
        ok(get(port)[0]==200,'(the first one is still serving)')
        out=stop(p)
        ok('Folio is running at http://127.0.0.1:%d/'%port in out,'it says where it is running: %r'%out.strip().splitlines()[0])

        # ---- a busy port moves it along, and says what that means
        port=free_port(); hog=socket.socket(); hog.bind(('127.0.0.1',port)); hog.listen()
        try:
            p2=subprocess.Popen([sys.executable,'-u',str(launch),'--no-window','--port',str(port),'--data',str(data)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
            for _ in range(60):
                try:
                    if get(port+1,'/__folio')[0]==200: break
                except Exception: time.sleep(.2)
            out=stop(p2)
        finally: hog.close()
        ok('port %d was busy'%port in out and 'http://127.0.0.1:%d/'%(port+1) in out,'with the usual port taken it uses the next one and warns that projects made on the first won\'t show: %r'%out.strip().splitlines()[-2][:70])

        # ---- finding a browser
        L=load(launch)
        win=L.browser_candidates({'ProgramFiles':'C:/PF','LocalAppData':'C:/LA'},'nt'); mac=L.browser_candidates({},'darwin')
        ok(win[0].replace('\\','/')=='C:/PF/Google/Chrome/Application/chrome.exe' and any(c.replace('\\','/')=='C:/PF/Microsoft/Edge/Application/msedge.exe' for c in win) and any(c.replace('\\','/')=='C:/LA/Google/Chrome/Application/chrome.exe' for c in win),'on Windows it looks for Chrome, Edge, Brave and Chromium in Program Files and the user\'s folder')
        ok(mac[0]=='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' and '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' in mac and not any(m.endswith('Safari') for m in mac),'on a Mac it looks inside the .app bundles of Chromium-based browsers, never Safari')
        fake=work/'fakebrowser'; fake.write_text('x'); fake.chmod(0o755)
        ok(L.browser_candidates({'FOLIO_BROWSER':str(fake)},'linux')[0]==str(fake),'FOLIO_BROWSER puts a browser of your choice first')
        # ---- the window's life, with a pretend browser: closing the window quits Folio; a browser that can't be followed leaves it running
        class Fake:
            def __init__(s,after,code): s.after,s.code=after,code
            def wait(s): time.sleep(s.after); return s.code
        def scenario(find,window,port):
            calls={'web':[],'forever':0}
            L.find_browser=lambda:find; L.open_window=lambda exe,url,profile:window
            L.webbrowser=type('W',(),{'open':staticmethod(lambda url:calls['web'].append(url))})
            L.wait_forever=lambda:calls.__setitem__('forever',calls['forever']+1)
            L.MIN_WINDOW_SECONDS=.3
            rc=L.main(['--port',str(port),'--data',str(data)])
            try: get(port,'/__folio'); up=True
            except Exception: up=False
            return rc,calls,up
        pt=free_port(); rc,c,up=scenario('browser',Fake(.8,0),pt)
        ok(rc==0 and not up and not c['forever'] and not c['web'],'closing the Folio window quits the launcher and stops the server')
        pt=free_port(); rc,c,up=scenario('browser',Fake(0,0),pt)
        ok(rc==0 and c['forever']==1 and not c['web'],'a browser that hands the window to a copy already running can\'t be followed, so Folio keeps serving until you close the console')
        pt=free_port(); rc,c,up=scenario('browser',Fake(0,1),pt)
        ok(c['forever']==1 and c['web']==['http://127.0.0.1:%d/'%pt],'a browser that won\'t start with its own profile falls back to your default browser')
        pt=free_port(); rc,c,up=scenario(None,None,pt)
        ok(c['forever']==1 and c['web']==['http://127.0.0.1:%d/'%pt],'with no Chromium-based browser it opens your default one and says what that costs')

        # ---- Folio runs from it, and projects stay put between runs
        port=free_port(); p=start(launch,port,data); url='http://127.0.0.1:%d/'%port; prof=work/'profile'
        async with async_playwright() as pw:
            for visit in (1,2):
                ctx=await pw.chromium.launch_persistent_context(str(prof),headless=True,viewport={'width':1440,'height':900})
                pg=ctx.pages[0] if ctx.pages else await ctx.new_page(); errs.append(watch(pg)); E=pg.evaluate
                await pg.goto(url); await pg.wait_for_timeout(1500)
                if visit==1:
                    st=await E("[HAS_PEACH, HAS_PEACH_COPY, HOSTED, 'showSaveFilePicker' in window, document.title]")
                    ok(st==[True,False,True,True,'Folio page studio'],'Folio starts from the launcher, with the PEACH kit and no character text, and saving to files available: %s'%st)
                    ok(await E("fetch('/Folio_Studio.html').then(r => r.ok)"),'the Help menu\'s single-file download finds its file')
                    await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
                    await E("(async () => { folio.mutate(() => { folio.P.name = 'Kept between runs'; }); await folio.saveNow(); })()")
                else:
                    ok(await E("[...projects].some(p => p.name === 'Kept between runs')"),'closed and reopened at the same address, the project is still there')
                await ctx.close()
        stop(p)
    finally:
        shutil.rmtree(work,ignore_errors=True)
    return [e for l in errs for e in l]   # errs holds one list of console errors per page that was watched
finish(asyncio.run(main()))
