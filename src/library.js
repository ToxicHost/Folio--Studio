/* ───────────────────────── your layouts and kits (Phase 5.3, 5.4) ─────────────────────────
   Layouts you save from your own pages live in a shared library, like themes (localStorage 'folio-layouts'), show up in the layout
   picker under "Your layouts" and can be sent to anyone as a .folio-layout.json file. A kit is one file holding themes, layouts and
   fonts, so a friend gets a whole look at once. A kit's fonts are kept for every project (asset ids in 'folio-fonts'; gcAssets keeps
   them) and the kit's themes remember which fonts they need, so applying such a theme in any project brings its fonts along. */
const LAYOUT_FORMAT = 'FOLIO-LAYOUT-1', KIT_FORMAT = 'FOLIO-KIT-1';
const loadList = key => { try { const v = JSON.parse(lsGet(key) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
let userLayouts = loadList('folio-layouts');
let userFontIds = loadList('folio-fonts');
function saveUserLayouts() {
  try { localStorage.setItem('folio-layouts', JSON.stringify(userLayouts)); return true; }
  catch (e) { toast('Couldn’t keep your layouts: this browser’s storage is full'); return false; }
}
function saveUserFontIds() { lsSet('folio-fonts', JSON.stringify(userFontIds)); }

/* ── files from other people: nothing in them gets to run ── */
const SUSPECT_MARKUP = /<script|<foreignObject|<iframe|<object|<embed|\son\w+\s*=|href\s*=\s*["']\s*(?!#|data:image\/)/i;
/* Symbol markup (drawn as-is into the page) without scripts, event handlers or links out. Markup that has none of those is returned untouched. */
function cleanMarkup(mk) {
  mk = String(mk || '');
  if (!SUSPECT_MARKUP.test(mk)) return mk;
  const root = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${mk}</svg>`, 'image/svg+xml').documentElement;
  if (root.querySelector('parsererror')) return '';
  root.querySelectorAll('script,foreignObject,iframe,object,embed').forEach(n => n.remove());
  root.querySelectorAll('*').forEach(n => { for (const a of [...n.attributes]) if (/^on/i.test(a.name) || (/(^|:)href$/i.test(a.name) && !/^(#|data:image\/)/i.test(a.value.trim()))) n.removeAttribute(a.name); });
  return [...root.childNodes].map(c => c.outerHTML || '').join('').replace(/\sxmlns(:\w+)?="[^"]*"/g, '');
}
const FREE_TEXT = new Set(['text', 'name', 'placeholder', 'label']);   // always escaped where they're drawn
/* A copy of imported JSON in which every string except free text has lost the characters that could break out of an SVG attribute. */
function cleanJSON(v, key) {
  if (typeof v === 'string') return FREE_TEXT.has(key) ? v : v.replace(/["<>`]/g, '');
  if (Array.isArray(v)) return v.map(x => cleanJSON(x, key));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k.replace(/[^\w$#-]/g, '')] = k === 'markup' ? cleanMarkup(x) : cleanJSON(x, k); return o; }   // (# stays: symbol palettes are keyed by hex colour)
  return v;
}
const ELEMENT_TYPES = new Set(['text', 'image', 'rect', 'ellipse', 'line', 'vector', 'group', 'path', 'texture']);
function cleanElement(e) {
  if (!e || typeof e !== 'object' || !ELEMENT_TYPES.has(e.type)) return null;
  const c = cleanJSON(e);
  for (const k of ['x', 'y', 'w', 'h', 'rot']) c[k] = Number.isFinite(+c[k]) ? +c[k] : 0;
  if (c.type === 'group') c.children = (Array.isArray(c.children) ? c.children : []).map(cleanElement).filter(k => k && k.type !== 'group');
  if (c.poly != null) {   // a diagonal panel's corners: numbers from 0 to 1, three to sixteen of them, or it is a plain frame
    const pts = Array.isArray(c.poly) ? c.poly.slice(0, 16).map(q => [clamp(+(q && q[0]) || 0, 0, 1), clamp(+(q && q[1]) || 0, 0, 1)]) : [];
    if (c.type === 'image' && pts.length >= 3) c.poly = pts; else delete c.poly;
  }
  for (const k of ['flipX', 'flipY']) if (c[k] !== true || !['image', 'vector', 'path'].includes(c.type)) delete c[k];
  if (c.blend != null && (!BLEND_SET.has(c.blend) || c.blend === 'normal')) delete c.blend;   // a blend mode by its CSS name, or none
  if (c.clip !== true) delete c.clip;
  c.id = String(c.id || uid());
  return c;
}

/* ── trying other layouts ──
   "Try another layout" steps the current page through every layout of its size (its own pack first, then the other packs, then your
   saved layouts) and pours the page's words and pictures into each: text goes to the slot with the same name and role, else the same
   role; pictures fill the empty frames in reading order. What the page held when you started is kept aside (TRY), so stepping on
   through a layout with fewer slots doesn't lose anything: it comes back in the next one that has room. All the steps of one run
   merge into one undo step, so Ctrl+Z goes back to the page as it was. */
let TRY = null;
function layoutChoices(pg) {
  const same = (w, hh) => Math.abs(w - pg.w) <= pg.w * .01 && Math.abs(hh - pg.h) <= pg.h * .01, out = [];
  const packs = [...LAYOUT_PACKS].sort((a, b) => (b.id === pg.pack) - (a.id === pg.pack));
  for (const pack of packs) for (const L of pack.layouts) if (same(L.w || pack.w, L.h || pack.h)) out.push({ label: layoutLabel(L), make: () => instantiateLayout(pack, L) });
  for (const L of userLayouts) if (same(L.w, L.h)) out.push({ label: L.name, make: () => pageFromLayout(L) });
  return out;
}
const readingSort = (a, b) => (a.y - b.y) || (a.x - b.x);
function pageContent(pg) {
  const texts = [], pics = [];
  eachElement(pg, (e, g) => {
    const at = g ? toWorld(g, e.x, e.y) : [e.x, e.y];
    if (e.type === 'text' && (e.text || '').trim() && !TOKEN_TEXT.test(e.text)) texts.push({ text: e.text, role: e.role || null, name: e.name, x: at[0], y: at[1] });
    if (e.type === 'image' && e.asset) pics.push({ asset: e.asset, x: at[0], y: at[1] });
  });
  return { texts: texts.sort(readingSort), pics: pics.sort(readingSort) };
}
/* Fill a new page's empty slots from content; returns how many words and pictures had nowhere to go. */
function pourContent(np, content) {
  const ts = [], fs = [];
  eachElement(np, (e, g) => {
    const at = g ? toWorld(g, e.x, e.y) : [e.x, e.y], o = { e, x: at[0], y: at[1] };
    if (e.type === 'text' && !(e.text || '').trim() && !e.balloon) ts.push(o);
    if (e.type === 'image' && !e.asset) fs.push(o);
  });
  ts.sort(readingSort); fs.sort(readingSort);
  const left = [...content.texts], take = pred => { const i = left.findIndex(pred); return i < 0 ? null : left.splice(i, 1)[0]; };
  for (const s of ts) { const t = take(t => t.name === s.e.name && t.role === s.e.role); if (t) s.e.text = t.text; }
  for (const s of ts) if (!s.e.text && s.e.role) { const t = take(t => t.role === s.e.role); if (t) s.e.text = t.text; }
  const n = Math.min(fs.length, content.pics.length);
  for (let i = 0; i < n; i++) Object.assign(fs[i].e, { asset: content.pics[i].asset, zoom: 1, ox: 0, oy: 0 });
  return left.length + content.pics.length - n;
}
const trySig = pg => JSON.stringify(pg.elements, (k, v) => k === 'h' ? undefined : v);   // (drawing a page sets text heights, which isn't an edit)
function tryLayout(step = 1) {
  const pg = page(), sig = trySig(pg);
  if (!TRY || TRY.pageId !== pg.id || TRY.sig !== sig) {
    const choices = layoutChoices(pg);
    if (!choices.length) return toast('There are no layouts this page’s size to try');
    TRY = { pageId: pg.id, content: pageContent(pg), choices, i: -1 };
  }
  const N = TRY.choices.length;
  TRY.i = TRY.i < 0 ? (step > 0 ? 0 : N - 1) : (TRY.i + step + N) % N;
  const c = TRY.choices[TRY.i], np = c.make(), left = pourContent(np, TRY.content);
  mutate(() => { pg.elements = np.elements; pg.pack = np.pack; if (np.gutter != null) pg.gutter = np.gutter; S.sel = []; S.inGroup = null; }, 'trylayout:' + pg.id, { structure: true, sticky: true });
  TRY.sig = trySig(pg);
  toast(`${c.label} (${TRY.i + 1} of ${N})` + (left ? `. ${left} thing${left === 1 ? '' : 's'} didn’t fit; ${left === 1 ? 'it comes' : 'they come'} back in the next layout with room` : '') + '. Ctrl+Z goes back to your page.');
}

/* ── layouts ── */
const TOKEN_TEXT = /\{(page|pages|project|title)\}/;
/* A page as a layout: pictures leave (their frames stay), and text you've written becomes sample text that fades when you type, unless
   you keep it (text with {page}-style tokens always stays, since it's meant to change by itself). */
function layoutFromPage(pg, name, keepText) {
  const els = clone(pg.elements), symbols = {};
  const prep = e => {
    if (e.type === 'group') e.children.forEach(prep);
    if (e.type === 'image') { e.asset = null; e.zoom = 1; e.ox = 0; e.oy = 0; delete e.flipX; delete e.flipY; delete e.studioRequest; delete e.studioPrompt; delete e.studioNegative; delete e.studioSeed; }
    if (e.type === 'text' && !keepText && (e.text || '').trim() && !TOKEN_TEXT.test(e.text)) { e.placeholder = e.text; e.text = ''; }
    if (e.symbol && P.symbols[e.symbol]) symbols[e.symbol] = clone(P.symbols[e.symbol]);
  };
  els.forEach(prep);
  return { id: uid('lay'), name, w: pg.w, h: pg.h, bg: pg.bg || '@paper', gradient: pg.gradient || null, grain: !!pg.grain, grainOpacity: pg.grainOpacity ?? .6, margin: pg.margin || 0, bleed: pg.bleed || 0, gutter: pg.gutter != null ? pg.gutter : null, guides: pg.guides ? clone(pg.guides) : null, elements: els, symbols, created: Date.now() };
}
/* A new page from a layout, with its own ids. forPreview leaves the project alone (its symbols aren't added). */
function pageFromLayout(L, forPreview) {
  if (!forPreview) ensureSymbols(L.symbols || {});
  const pg = { id: uid('p'), name: L.name, w: L.w, h: L.h, bg: L.bg || '@paper', grain: !!L.grain, grainOpacity: L.grainOpacity ?? .6, palette: clone(DEFAULT_PALETTE), template: null, pack: 'yours', elements: L.elements.map(freshCopy) };
  if (L.gradient) pg.gradient = clone(L.gradient);
  if (L.margin) pg.margin = L.margin;
  if (L.bleed) pg.bleed = L.bleed;
  if (L.gutter != null) pg.gutter = L.gutter;
  if (L.guides) pg.guides = clone(L.guides);
  return pg;
}
/* Add a layout to the library; one with the same name is replaced. Returns the stored layout. */
function addUserLayout(L) {
  const i = userLayouts.findIndex(x => x.name === L.name);
  if (i >= 0) { L.id = userLayouts[i].id; userLayouts[i] = L; } else userLayouts.push(L);
  saveUserLayouts();
  return L;
}
async function saveLayoutDialog(pg = page()) {
  const name = h('input', { class: 'txt', 'aria-label': 'Layout name', value: /^(Blank page|Page \d+)$/.test(pg.name) ? 'My layout' : pg.name });
  const keep = h('input', { type: 'checkbox' });
  const r = await modal({ title: 'Save this page as a layout', actions: [{ label: 'Cancel', value: null }, { label: 'Save layout', primary: true, value: 'ok' }],
    body: h('div', {}, h('label', { class: 'field' }, h('span', {}, 'Layout name'), name),
      h('label', { class: 'check', style: { marginTop: '12px' } }, keep, 'Keep my text as written'),
      h('p', { class: 'note' }, 'Pictures aren’t saved, only their frames. Unless you keep it, your text becomes sample text that fades away as you type. Colours and fonts that follow the theme will follow whichever theme the layout is used with.')) });
  if (r !== 'ok' || !name.value.trim()) return null;
  const had = userLayouts.some(x => x.name === name.value.trim());
  const L = addUserLayout(layoutFromPage(pg, name.value.trim(), keep.checked));
  toast(had ? `Updated “${L.name}” in Your layouts` : `Saved “${L.name}” — find it under Your layouts when you add a page`);
  return L;
}
function layoutFile(L) { return { format: LAYOUT_FORMAT, app: 'Folio page studio', layout: { name: L.name, w: L.w, h: L.h, bg: L.bg, gradient: L.gradient, grain: L.grain, grainOpacity: L.grainOpacity, margin: L.margin, bleed: L.bleed, gutter: L.gutter, guides: L.guides, elements: L.elements, symbols: L.symbols } }; }
function shareLayout(L) {
  download(new Blob([JSON.stringify(layoutFile(L), null, 2)], { type: 'application/json' }), safeName(L.name) + '.folio-layout.json');
  toast('Layout file saved — send it to anyone using Folio');
}
/* A layout from a file or kit, checked and cleaned. Throws if it isn't one. */
function layoutFromFile(l) {
  if (!l || !Array.isArray(l.elements) || !(+l.w > 0) || !(+l.h > 0)) throw new Error('That layout file is missing its page.');
  const L = cleanJSON({ name: String(l.name || 'Imported layout').slice(0, 80), w: Math.round(+l.w), h: Math.round(+l.h), bg: l.bg || '@paper', gradient: l.gradient || null, grain: !!l.grain, grainOpacity: l.grainOpacity ?? .6, symbols: l.symbols || {} });
  L.name = String(l.name || 'Imported layout').slice(0, 80);
  L.elements = l.elements.map(cleanElement).filter(Boolean);
  const pos = v => Number.isFinite(+v) && +v > 0 ? +v : 0, nums = a => (Array.isArray(a) ? a : []).map(Number).filter(Number.isFinite);
  L.margin = pos(l.margin); L.bleed = pos(l.bleed);
  L.gutter = l.gutter != null && Number.isFinite(+l.gutter) && +l.gutter >= 0 ? +l.gutter : null;
  L.guides = l.guides && (nums(l.guides.v).length || nums(l.guides.h).length) ? { v: nums(l.guides.v), h: nums(l.guides.h) } : null;
  L.id = uid('lay'); L.created = Date.now();
  return L;
}
function importLayoutObject(o) {
  const L = addUserLayout(layoutFromFile(o.layout));
  toast(`Added “${L.name}” to Your layouts`);
  return L;
}
/* Choose a Folio file (layout, kit, theme or project) and open it the usual way. */
function pickFolioFile(after) {
  const i = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  i.onchange = async () => { const f = i.files[0]; i.remove(); if (f) { await importProjectFile(f); if (after) after(); } };
  document.body.append(i); i.click();
}
/* The "Your layouts" block of the layout picker. `done(page)` is the picker's way of adding a page. */
function userLayoutsSection(done) {
  const grid = h('div', { class: 'tplGrid' });
  const draw = () => {
    grid.replaceChildren();
    userLayouts.forEach((L, i) => {
      const pg = pageFromLayout(L, true);
      let sure = false;
      const del = h('button', { class: 'tlink danger', type: 'button', onclick: () => {
        if (!sure) { sure = true; del.textContent = 'Really delete?'; setTimeout(() => { sure = false; del.textContent = 'Delete'; }, 3000); return; }
        userLayouts = userLayouts.filter(x => x.id !== L.id); saveUserLayouts(); draw();
      } }, 'Delete');
      grid.append(h('div', { class: 'tplMine' },
        h('button', { class: 'tpl', type: 'button', onclick: () => done(pageFromLayout(L)) }, h('div', { class: 'thumb', style: { aspectRatio: `${pg.w} / ${pg.h}` }, html: renderSample(pg, P.themeId, `ul${i}_`, P.name, L.symbols) }), L.name),
        h('div', { class: 'tplActions' }, h('button', { class: 'tlink', type: 'button', onclick: () => shareLayout(L) }, 'Share'), del)));
    });
    if (!userLayouts.length) grid.append(h('p', { class: 'note', style: { gridColumn: '1 / -1', margin: 0 } }, 'Nothing here yet. Open a page you like, choose “Save page as layout…” from its ⋯ menu, and it will wait for you here. A layout file from a friend works too.'));
  };
  draw();
  return h('div', { class: 'tplSection' }, h('h3', {}, 'Your layouts', h('small', {}, 'saved from your own pages')), grid,
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: () => pickFolioFile(draw) }, 'Add a layout or kit file…')));
}

/* ── fonts that travel with kits ── */
const fontKey = a => `${a.family}|${a.style}|${a.weight}`;
async function fontAsset(id) {   // an asset by id, from this session or from storage
  if (!assets.has(id)) { const a = await idbGet('assets', id).catch(() => null); if (a) await attachAsset(a); }
  return assets.get(id) || null;
}
/* Add a theme's fonts to the open project (once), if it came with some. */
async function attachThemeFonts(t) {
  let added = 0;
  for (const id of (t && t.needsFonts) || []) {
    if ((P.fonts || []).includes(id)) continue;
    if (await fontAsset(id)) { P.fonts = P.fonts || []; P.fonts.push(id); added++; }
  }
  if (!added) return;
  for (const id of P.fonts) { const a = assets.get(id); if (a) await registerFont(a); }
  fontEpoch++; layoutCache.clear(); changed({ all: true, rebuild: true });
  toast(added === 1 ? 'Added the theme’s font to this project' : `Added the theme’s ${added} fonts to this project`);
}

/* ── kits ── */
const themeDots = t => h('span', { class: 'swRow', style: { margin: 0 } }, ...ROLES.map(r => h('i', { style: { background: (t.colors || {})[r] || '#888' } })));
async function makeKitDialog() {
  const themes = userThemes, layouts = userLayouts;
  const fontIds = [...new Set([...(P.fonts || []), ...userFontIds])];
  const fonts = (await Promise.all(fontIds.map(fontAsset))).filter(Boolean);
  if (!themes.length && !layouts.length && !fonts.length && !userPieces.length) {
    return modal({ title: 'Make a kit', body: h('p', { style: { margin: 0, lineHeight: 1.5 } }, 'There’s nothing to put in a kit yet. Make a theme in the Design tab, save a page as a layout or a piece, or add a font, then come back: a kit bundles them into one file you can send to a friend.'), actions: [{ label: 'OK', primary: true }] });
  }
  const name = h('input', { class: 'txt', 'aria-label': 'Kit name', value: P.name + ' kit' });
  const rows = (title, items, label) => {
    if (!items.length) return null;
    const boxes = items.map(it => { const c = h('input', { type: 'checkbox', checked: true }); return { it, c, row: h('label', { class: 'check kitRow' }, c, label(it)) }; });
    return { boxes, node: h('div', { class: 'kitSec' }, h('h3', {}, title), ...boxes.map(b => b.row)) };
  };
  const T = rows('Themes', themes, t => [h('span', {}, t.label || 'Theme'), themeDots(t)]);
  const Ls = rows('Layouts', layouts, L => h('span', {}, `${L.name} · ${L.w} × ${L.h}`));
  const Ps = rows('Insert pieces', userPieces, pc => h('span', {}, pc.name));
  const Fs = rows('Fonts', fonts, a => h('span', {}, `${a.family} · ${a.weight}${a.style === 'italic' ? ' italic' : ''} · ${Math.round(a.blob.size / 1024)} KB`));
  const body = h('div', {}, h('label', { class: 'field' }, h('span', {}, 'Kit name'), name), T && T.node, Ls && Ls.node, Ps && Ps.node, Fs && Fs.node,
    Fs ? h('p', { class: 'note' }, 'Fonts make the file bigger. Only include fonts you’re allowed to share: check each font’s licence.') : null);
  const r = await modal({ title: 'Make a kit', body, wide: false, actions: [{ label: 'Cancel', value: null }, { label: 'Save kit file', primary: true, value: 'ok' }] });
  if (r !== 'ok') return;
  const pick = x => x ? x.boxes.filter(b => b.c.checked).map(b => b.it) : [];
  const useFonts = pick(Fs), index = new Map(useFonts.map((a, i) => [a.id, i]));
  const kit = {
    name: name.value.trim() || 'Kit',
    // a theme needs the fonts it already depends on, and any included font that its font stacks name
    themes: pick(T).map(t => ({ label: t.label, colors: t.colors, fonts: t.fonts, fontFiles: useFonts.filter(a => (t.needsFonts || []).includes(a.id) || Object.values(t.fonts || {}).some(stack => familyList(stack).includes(a.family))).map(a => index.get(a.id)) })),
    layouts: pick(Ls).map(L => layoutFile(L).layout),
    pieces: await piecesForFile(pick(Ps)),
    fonts: await Promise.all(useFonts.map(async a => ({ name: a.name, family: a.family, style: a.style, weight: a.weight, mime: a.mime, data: await blobToB64(a.blob) }))),
  };
  download(new Blob([JSON.stringify({ format: KIT_FORMAT, app: 'Folio page studio', kit }, null, 1)], { type: 'application/json' }), safeName(kit.name) + '.folio-kit.json');
  toast(`Kit saved: ${kit.themes.length} theme${kit.themes.length === 1 ? '' : 's'}, ${kit.layouts.length} layout${kit.layouts.length === 1 ? '' : 's'}, ${kit.pieces.length} piece${kit.pieces.length === 1 ? '' : 's'}, ${kit.fonts.length} font${kit.fonts.length === 1 ? '' : 's'}`);
}
/* A kit from a file: show what's in it, then add what you choose. */
async function importKitObject(o) {
  const k = o.kit;
  if (!k || typeof k !== 'object') throw new Error('That kit file is empty.');
  const themes = (Array.isArray(k.themes) ? k.themes : []).filter(t => t && t.colors && typeof t.colors === 'object');
  const layouts = []; for (const l of Array.isArray(k.layouts) ? k.layouts : []) { try { layouts.push(layoutFromFile(l)); } catch (e) { } }
  const rawFonts = Array.isArray(k.fonts) ? k.fonts : [], validFont = f => f && typeof f.data === 'string' && f.family;
  const fonts = rawFonts.filter(validFont);
  const pieces = (Array.isArray(k.pieces) ? k.pieces : []).filter(p => p && Array.isArray(p.els) && p.els.length);
  if (!themes.length && !layouts.length && !fonts.length && !pieces.length) throw new Error('That kit has nothing in it Folio can use.');
  const boxes = {};
  const line = (key, n, what, names) => n ? h('label', { class: 'check kitRow' }, boxes[key] = h('input', { type: 'checkbox', checked: true }), h('span', {}, `${n} ${what}${n === 1 ? '' : 's'}`, h('small', { style: { color: 'var(--muted)', marginLeft: '8px' } }, names.slice(0, 4).join(', ') + (names.length > 4 ? '…' : '')))) : null;
  const r = await modal({ title: `Add the kit “${String(k.name || 'Kit').slice(0, 60)}”?`, actions: [{ label: 'Cancel', value: null }, { label: 'Add to Folio', primary: true, value: 'ok' }],
    body: h('div', {}, h('p', { style: { margin: '0 0 10px', lineHeight: 1.5 } }, 'This kit brings:'),
      line('themes', themes.length, 'theme', themes.map(t => String(t.label || 'Theme'))), line('layouts', layouts.length, 'layout', layouts.map(l => l.name)), line('fonts', fonts.length, 'font', fonts.map(f => String(f.family))), line('pieces', pieces.length, 'Insert piece', pieces.map(p => String(p.name || 'Piece').replace(/["<>`]/g, ''))),
      fonts.length ? h('p', { class: 'note' }, 'Fonts are added to this project and stay available to the kit’s themes in your other projects.') : null) });
  if (r !== 'ok') return;
  const on = key => boxes[key] && boxes[key].checked;
  const ids = [];   // by position in the file's font list, which is what a theme's fontFiles point at
  let nf = 0, nt = 0, nl = 0;
  if (on('fonts')) {
    for (const id of userFontIds) await fontAsset(id);   // so a font you already have from an earlier kit isn't added twice
    for (const [i, f] of rawFonts.entries()) {
      if (!validFont(f)) continue;
      const family = String(f.family).replace(/["<>`]/g, ''), blob = b64ToBlob(f.data, f.mime || 'font/ttf'), style = f.style === 'italic' ? 'italic' : 'normal', weight = clamp(+f.weight || 400, 1, 1000);
      let a = [...assets.values()].find(x => x.kind === 'font' && fontKey(x) === `${family}|${style}|${weight}` && x.blob.size === blob.size);
      if (!a) { a = await addAsset(blob, { kind: 'font', name: String(f.name || family).replace(/["<>`]/g, ''), family, style, weight }); nf++; }
      ids[i] = a.id;
      if (!userFontIds.includes(a.id)) userFontIds.push(a.id);
      P.fonts = P.fonts || []; if (!P.fonts.includes(a.id)) P.fonts.push(a.id);
    }
    saveUserFontIds();
    for (const id of P.fonts) { const a = assets.get(id); if (a) await registerFont(a); }
    fontEpoch++; layoutCache.clear();
  }
  if (on('themes')) {
    for (const t of themes) {
      const clean = cleanJSON({ colors: t.colors, fonts: t.fonts || {} }), label = String(t.label || 'Kit theme').slice(0, 60);
      const colors = Object.fromEntries(ROLES.map(r => [r, /^#[0-9a-fA-F]{6}$/.test(clean.colors[r]) ? clean.colors[r] : '#888888']));
      const needs = on('fonts') ? (Array.isArray(t.fontFiles) ? t.fontFiles : []).map(i => ids[i]).filter(Boolean) : [];
      const dupe = userThemes.find(x => x.label === label && JSON.stringify(x.colors) === JSON.stringify(colors));
      if (dupe) { if (needs.length) dupe.needsFonts = [...new Set([...(dupe.needsFonts || []), ...needs])]; continue; }
      userThemes.push({ id: uid('th'), builtin: false, label, colors, fonts: { ...BASE_FONTS, ...clean.fonts }, needsFonts: needs.length ? needs : undefined }); nt++;
    }
    saveUserThemes();
  }
  if (on('layouts')) for (const L of layouts) {
    if (userLayouts.some(x => x.name === L.name && x.w === L.w && x.h === L.h && JSON.stringify(x.elements) === JSON.stringify(L.elements))) continue;   // already have exactly this one
    addUserLayout(L); nl++;
  }
  const np = on('pieces') ? await addPiecesFromFile(pieces) : 0;
  changed({ all: true, rebuild: true });
  if (np && S.tab === 'insert') renderInsert(true);
  toast(`Added ${[nt && `${nt} theme${nt === 1 ? '' : 's'}`, nl && `${nl} layout${nl === 1 ? '' : 's'}`, np && `${np} Insert piece${np === 1 ? '' : 's'}`, nf && `${nf} font${nf === 1 ? '' : 's'}`].filter(Boolean).join(', ') || 'nothing new: it was all here already'}`);
}
