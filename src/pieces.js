/* ───────────────────────── your pieces (Insert → Yours) ─────────────────────────
   Pieces you save from your own pages (right-click → "Save as an Insert piece…"), or make by dropping PNG, JPEG, WebP or SVG files on
   the Yours tab. Kept for every project, like your layouts and themes: the list in localStorage 'folio-pieces', their pictures in
   IndexedDB (gcAssets keeps them), their drawings inside the piece. They travel in kit files and backups.
   A piece is { id, name, pageW, els[], symbols{}, created }: its elements with their top-left at 0,0, as they were on a page pageW
   wide; they're scaled to whatever page they land on, like the built-in pieces (which are made for a page 2400 wide). */
let userPieces = loadList('folio-pieces');
let PIECES_V = 0;   // goes up whenever the list changes, so the Insert tab redraws
function saveUserPieces() {
  PIECES_V++;
  try { localStorage.setItem('folio-pieces', JSON.stringify(userPieces)); return true; }
  catch (e) { toast('Couldn’t keep your pieces: this browser’s storage is full'); return false; }
}
/* The pictures a piece uses (gcAssets keeps them; kits and backups carry them). */
function pieceAssets(pc) { const ids = new Set(); const walk = e => { if (e && e.asset) ids.add(e.asset); (e && e.children || []).forEach(walk); }; (pc.els || []).forEach(walk); return [...ids]; }
const allPieceAssets = () => [...new Set(userPieces.flatMap(pieceAssets))];
/* A piece's pictures, read back from storage if this project hasn't loaded them yet (for previews, and before it lands). */
async function ensureAssetIds(ids) {
  let n = 0;
  for (const id of ids) if (!assets.has(id)) { const a = await idbGet('assets', id).catch(() => null); if (a && a.blob) { await attachAsset(a); n++; } }
  return n;
}
/* Scale an element and, for a group, what's inside it (the group's children are in its own frame). */
function scaleWhole(e, k) { scaleChild(e, k, k); if (e.type === 'group') e.children.forEach(c => scaleChild(c, k, k)); return e; }

/* The Insert tab's items for your pieces: built at the size they'd have on a 2400-wide page, as the built-in ones are. */
function pieceItems() {
  return userPieces.map(pc => ({ id: 'yp-' + pc.id, name: pc.name, piece: pc,
    build: () => ({ els: (pc.els || []).map(e => scaleWhole(freshCopy(e), INSERT_BASE / (pc.pageW || INSERT_BASE))), syms: clone(pc.symbols || {}), name: pc.name }) }));
}

/* Save what's selected as a piece. Kept in stacking order, so a clipping mask or a shadow layered under something stays as it was. */
async function savePieceDialog() {
  const els = selEls(); if (!els.length) return toast('Select something to save it as an Insert piece');
  const pg = page(), g = S.inGroup && pg.elements.find(e => e.id === S.inGroup), arr = g ? g.children : pg.elements;
  const ordered = [...els].sort((a, b) => arr.findIndex(e => e.id === a.id) - arr.findIndex(e => e.id === b.id));
  const name = await promptDialog('Save as an Insert piece', 'Name it (it appears under Insert → Yours)', ordered.length === 1 ? elementLabel(ordered[0]) : '');
  if (!name || !name.trim()) return;
  const box = unionBox(ordered), symbols = {};
  const tidy = c => { delete c.locked; delete c.hidden; delete c.tstyle; delete c.studioRequest; delete c.studioPrompt; delete c.studioNegative; delete c.studioSeed; (c.children || []).forEach(tidy); if (c.symbol && P.symbols[c.symbol]) symbols[c.symbol] = clone(P.symbols[c.symbol]); };
  const copies = ordered.map(e => { const c = clone(e); c.x = r2(c.x - box.x); c.y = r2(c.y - box.y); tidy(c); return c; });   // (a piece inside a group comes out in page coordinates)
  if (copies[0]) delete copies[0].clip;   // the bottom one has nothing under it in the piece to be clipped to
  const pc = { id: uid('pc'), name: name.trim().slice(0, 60), pageW: pg.w, els: copies, symbols, created: Date.now() };
  userPieces = [...userPieces, pc];
  if (saveUserPieces()) { toast(`Saved “${pc.name}” to Insert → Yours`); if (S.tab === 'insert') renderInsert(true); }
}

/* Pieces from files: a picture becomes a picture element at its own shape, an SVG a vector drawing (cleaned like any file's markup). */
function svgFileMarkup(txt) {
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') throw new Error('That SVG file could not be read.');
  root.querySelectorAll('script,foreignObject,metadata,sodipodi\\:namedview').forEach(n => n.remove());
  root.querySelectorAll('*').forEach(n => { for (const a of [...n.attributes]) if (/^on/i.test(a.name) || /^(sodipodi|inkscape):/.test(a.name)) n.removeAttribute(a.name); });
  return cleanMarkup([...root.childNodes].map(c => c.outerHTML || '').join('').replace(/\sxmlns(:\w+)?="[^"]*"/g, '').replace(/xlink:href=/g, 'href='));
}
async function piecesFromFiles(files) {
  let n = 0;
  const fit = (w, hh) => { const s = Math.min(800 / w, 800 / hh); return [r2(w * s), r2(hh * s)]; };   // about a third of a 2400-wide page
  for (const f of files) {
    const name = f.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Piece';
    try {
      if (/svg/.test(f.type) || /\.svg$/i.test(f.name)) {
        const mk = svgFileMarkup(await f.text()), b = measureMarkup(mk), sid = uid('sym'), [w, hh] = fit(b.w, b.h);
        userPieces = [...userPieces, { id: uid('pc'), name, pageW: INSERT_BASE, created: Date.now(), symbols: { [sid]: { markup: mk, palette: null } },
          els: [{ id: uid(), type: 'vector', name, symbol: sid, bx: b.x, by: b.y, bw: b.w, bh: b.h, x: 0, y: 0, w, h: hh, rot: 0, themed: false }] }];
        n++;
      } else if (/^image\/(png|jpeg|webp|gif)$/.test(f.type)) {
        if (f.size > 80 * 1024 * 1024) { toast(`${f.name} is over 80 MB`); continue; }
        const a = await addAsset(f, { kind: 'image', name: f.name });
        if (!a.w) { toast(`Couldn’t read ${f.name}`); continue; }
        const [w, hh] = fit(a.w, a.h);
        userPieces = [...userPieces, { id: uid('pc'), name, pageW: INSERT_BASE, created: Date.now(), symbols: {}, els: [newImage(0, 0, w, hh, { asset: a.id, name, fit: 'contain' })] }];
        n++;
      } else toast(`${f.name} isn’t a PNG, JPEG, WebP or SVG file`);
    } catch (e) { toast(e.message || `Couldn’t read ${f.name}`); }
  }
  if (n && saveUserPieces()) { toast(`Added ${n} piece${n === 1 ? '' : 's'} to Yours`); renderInsert(true); }
  return n;
}

/* Rename, move and delete, from a piece's right-click menu. */
function pieceMenu(pc, x, y) {
  const i = userPieces.indexOf(pc), move = d => { const L = [...userPieces], [p] = L.splice(i, 1); L.splice(i + d, 0, p); userPieces = L; saveUserPieces(); renderInsert(true); };
  openMenu([
    { label: 'Rename…', run: async () => { const v = await promptDialog('Rename piece', 'Name', pc.name); if (v && v.trim()) { pc.name = v.trim().slice(0, 60); saveUserPieces(); renderInsert(true); } } },
    { label: 'Move earlier', disabled: i <= 0, run: () => move(-1) },
    { label: 'Move later', disabled: i >= userPieces.length - 1, run: () => move(1) },
    '-',
    { label: 'Delete piece', run: () => { userPieces = userPieces.filter(p => p !== pc); saveUserPieces(); renderInsert(true); toast(`Deleted “${pc.name}”. Anything already on your pages stays.`); } },
  ], null, x, y);
}
/* The top of the Yours tab: where files go in. */
function yoursDropZone() {
  const input = h('input', { type: 'file', accept: '.png,.jpg,.jpeg,.webp,.gif,.svg,image/png,image/jpeg,image/webp,image/gif,image/svg+xml', multiple: true, style: { display: 'none' } });
  input.addEventListener('change', async e => { const fs = [...e.target.files]; e.target.value = ''; await piecesFromFiles(fs); });
  const zone = h('div', { class: 'yoursDrop' },
    h('p', {}, userPieces.length ? 'Drop PNG or SVG files here to add more.' : 'Your own pieces live here. Right-click anything on a page and choose “Save as an Insert piece…”, or drop PNG and SVG files here.'),
    h('button', { class: 'btn', type: 'button', onclick: () => input.click() }, 'Add files…'), input);
  zone.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); zone.classList.add('over'); } });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', async e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); zone.classList.remove('over'); await piecesFromFiles([...e.dataTransfer.files]); });
  return zone;
}

/* Pieces in kit files and backups: carried with their pictures as base64, cleaned on the way in like everything else from a file. */
async function piecesForFile(list) {
  const out = [];
  for (const pc of list) {
    const pics = [];
    for (const id of pieceAssets(pc)) { const a = assets.get(id) || await idbGet('assets', id).catch(() => null); if (a && a.blob) pics.push({ id: a.id, kind: 'image', mime: a.mime, name: a.name, w: a.w, h: a.h, data: await blobToB64(a.blob) }); }
    out.push({ name: pc.name, pageW: pc.pageW, els: pc.els, symbols: pc.symbols || {}, assets: pics });
  }
  return out;
}
async function addPiecesFromFile(list) {
  let n = 0;
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || !Array.isArray(raw.els)) continue;
    for (const a of Array.isArray(raw.assets) ? raw.assets : []) {
      if (!a || typeof a.id !== 'string' || typeof a.data !== 'string' || assets.has(a.id) || !/^image\//.test(a.mime || '')) continue;
      const asset = { id: a.id.replace(/[^\w-]/g, ''), kind: 'image', mime: a.mime, name: String(a.name || 'picture').replace(/["<>`]/g, ''), w: +a.w || 0, h: +a.h || 0, blob: b64ToBlob(a.data, a.mime) };
      await attachAsset(asset); await idbPut('assets', stripAsset(asset)).catch(() => { });
    }
    const els = raw.els.map(cleanElement).filter(Boolean);
    if (!els.length) continue;
    const symbols = {};
    for (const [k, s] of Object.entries(raw.symbols && typeof raw.symbols === 'object' ? raw.symbols : {})) if (s && typeof s.markup === 'string') symbols[String(k).replace(/[^\w-]/g, '')] = { markup: cleanMarkup(s.markup), palette: s.palette && typeof s.palette === 'object' ? cleanJSON(s.palette) : null };
    const name = String(raw.name || 'Piece').replace(/["<>`]/g, '').slice(0, 60);
    const same = x => JSON.stringify(x, (k, v) => k === 'id' ? undefined : v);   // (ids are made up afresh for elements that came without one)
    if (userPieces.some(p => p.name === name && same(p.els) === same(els))) continue;   // already here
    userPieces = [...userPieces, { id: uid('pc'), name, pageW: clamp(+raw.pageW || INSERT_BASE, 100, 20000), els, symbols, created: Date.now() }];
    n++;
  }
  if (n) saveUserPieces();
  return n;
}
