/* ───────────────────────── Folio desktop app (Electron) ─────────────────────────
   The same single-file Folio, in its own window with its own copy of Chromium. The page is served through a private scheme,
   folio://app/, so its saved projects live under one fixed address no matter what (unlike http://127.0.0.1:<port>), and the page's
   calls to /__folio/... reach the app's inbox (inbox.js) instead of a server. Other programs (Studio) reach that same inbox over HTTP
   on 127.0.0.1, found through launcher.json, exactly as with the Python launcher.
   app/ holds what build/build_desktop.py puts there: index.html (the built edition) and edition.json ({name, peach}). */
'use strict';
const { app, BrowserWindow, Menu, protocol, shell, ipcMain } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const { Hub, pageApi, makeServer, PROTOCOL } = require('./inbox');

const EDITION = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'app', 'edition.json'), 'utf8')); } catch (e) { return { name: 'Folio', peach: false }; } })();
const DEFAULT_PORT = 52731, PORTS_TRIED = 20;
// FOLIO_TEST=1 (build/t49.py): the window is never shown and never takes the focus, and links are written to a file in the data
// folder instead of being opened in the person's browser, so the tests can run while someone is using the computer.
const TESTING = process.env.FOLIO_TEST === '1';
function openLink(url) {
  if (!TESTING) return shell.openExternal(url);
  try { fs.mkdirSync(dataDir(), { recursive: true }); fs.appendFileSync(path.join(dataDir(), 'links-opened.txt'), url + '\n'); } catch (e) { }
}
// The app's own storage (projects, pictures, window size) is kept apart from the Python launcher's folder and from the other edition.
app.setPath('userData', path.join(app.getPath('appData'), EDITION.name + ' Desktop'));
if (process.env.FOLIO_PROFILE) app.setPath('userData', process.env.FOLIO_PROFILE);   // (the tests use a fresh one)

protocol.registerSchemesAsPrivileged([{ scheme: 'folio', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/* Where other programs look for Folio (docs/STUDIO_HANDSHAKE.md): the same folder and file as the launcher's. */
function dataDir() {
  if (process.env.FOLIO_DATA) return process.env.FOLIO_DATA;
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Folio');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Folio');
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'Folio');
}
const discoveryFile = () => path.join(dataDir(), 'launcher.json');
function writeDiscovery(port, token) {
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    const tmp = discoveryFile() + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ app: 'folio', protocol: PROTOCOL, port, token, pid: process.pid }), { mode: 0o600 });
    fs.renameSync(tmp, discoveryFile());
  } catch (e) { console.error('Couldn’t write launcher.json, so other programs won’t find Folio:', e.message); }
}
function removeDiscovery(token) { try { if (JSON.parse(fs.readFileSync(discoveryFile(), 'utf8')).token === token) fs.unlinkSync(discoveryFile()); } catch (e) { } }

const token = crypto.randomBytes(16).toString('hex'), hub = new Hub(token);
let server = null, port = null, win = null, pendingFiles = [];

/* The inbox server for other programs: the usual port, else the next free one. */
function listen(p, tries) {
  return new Promise(res => {
    const s = makeServer(hub);
    s.once('error', () => { s.close(); res(tries > 1 ? listen(p + 1, tries - 1) : null); });
    s.listen(p, '127.0.0.1', () => res(s));
  });
}

/* The page, with the token added so only it can ask the inbox for pictures (as the launcher does). */
function page() {
  const html = fs.readFileSync(path.join(__dirname, 'app', 'index.html'), 'utf8');
  return html.replace(/<head[^>]*>/i, m => `${m}<meta name="folio-launcher" content="${token}"><meta name="folio-desktop" content="1">`);
}
/* What the page may load: only itself, its inline code and styles, and pictures and fonts it makes or embeds (data: and blob:). Nothing
   from the network, no eval, no frames: the same promise as the single file ("nothing is uploaded"), enforced. */
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
function serveScheme() {
  const html = page();
  protocol.handle('folio', async req => {
    const u = new URL(req.url);
    if (u.host !== 'app') return new Response('Not found', { status: 404 });
    if (u.pathname === '/' || u.pathname === '/index.html') return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP } });
    if (u.pathname.startsWith('/__folio/')) {
      const headers = { 'x-folio-token': req.headers.get('x-folio-token') };
      const readBody = async limit => { const b = Buffer.from(await req.arrayBuffer()); return b.length && b.length <= limit ? b : null; };
      const r = await pageApi(hub, req.method, u.pathname, headers, readBody);
      const body = r.body == null ? null : Buffer.isBuffer(r.body) ? r.body : JSON.stringify(r.body);
      return new Response(r.status === 204 ? null : body, { status: r.status, headers: { 'Content-Type': r.type || 'application/json', 'Cache-Control': 'no-store' } });
    }
    return new Response('Not found', { status: 404 });
  });
}

/* The window remembers its size and place. */
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return {}; } }
function saveState() { if (!win) return; try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch (e) { } }

/* Files handed to Folio ("Open with", a second launch with a file): the page opens them as it opens any Folio file. */
function filesFrom(argv) { return argv.slice(1).filter(a => !a.startsWith('-') && /\.json$/i.test(a) && fs.existsSync(a)); }
function sendFiles(list) {
  for (const f of list) {
    try { const data = fs.readFileSync(f); if (win && !win.webContents.isLoading()) win.webContents.send('open-file', { name: path.basename(f), data }); else pendingFiles.push(f); }
    catch (e) { }
  }
}

function createWindow() {
  const st = loadState();
  win = new BrowserWindow({
    width: st.width || 1440, height: st.height || 900, x: st.x, y: st.y, minWidth: 900, minHeight: 600,
    title: EDITION.name, backgroundColor: '#1d1820', show: false, autoHideMenuBar: true, skipTaskbar: TESTING, focusable: !TESTING,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true, backgroundThrottling: !TESTING },
  });
  if (st.maximized && !TESTING) win.maximize();
  if (!TESTING) win.once('ready-to-show', () => win.show());
  // Links (font sources, help) open in the person's own browser; the window itself never leaves Folio.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) openLink(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('folio://app/')) { e.preventDefault(); if (/^https?:\/\//i.test(url)) openLink(url); } });
  win.webContents.on('did-finish-load', () => { const f = pendingFiles; pendingFiles = []; sendFiles(f); });
  win.on('close', saveState);
  win.on('closed', () => { win = null; });
  win.loadURL('folio://app/');
}

if (!app.requestSingleInstanceLock()) app.quit();   // one Folio window; opening it again brings that one forward
else {
  app.on('second-instance', (_e, argv) => { if (win && !TESTING) { if (win.isMinimized()) win.restore(); win.focus(); } sendFiles(filesFrom(argv)); });
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);   // Folio has its own menus and shortcuts (Ctrl+= is Folio's zoom, not the window's)
    serveScheme();
    const fixed = process.env.FOLIO_PORT ? parseInt(process.env.FOLIO_PORT, 10) : null;
    server = await listen(fixed || DEFAULT_PORT, fixed ? 1 : PORTS_TRIED);
    if (server) { port = server.address().port; writeDiscovery(port, token); }
    pendingFiles = filesFrom(process.argv);
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => { removeDiscovery(token); if (server) server.close(); });
}
ipcMain.handle('folio-desktop-info', () => ({ version: app.getVersion(), edition: EDITION.name, port }));
