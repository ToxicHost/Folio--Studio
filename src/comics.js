/* ───────────────────────── comic assembly ─────────────────────────
   Pictures into panels. A panel is an empty picture frame (the Comic pages layouts are made of them). "Fill panels" puts the chosen
   pictures into the empty panels of the page you're on, and "Make pages…" builds as many pages as the pictures need. Both go in
   reading order: panels row by row from the top, then across each row (right to left for manga), pictures in the order of the Images
   tab. The pictures used are the ticked ones, or else those that aren't on any page yet. */
const readingRTL = () => lsGet('folio-reading') === 'rtl';
/* The space between a page's comic panels: its own setting, else 48 on a page 2400 wide (scaled to the page). */
const pageGutter = pg => pg.gutter != null && Number.isFinite(+pg.gutter) ? Math.max(0, +pg.gutter) : Math.round(COMIC_GUTTER * pg.w / 2400);
/* The reading direction: it orders panels when they're filled, flips facing pages in the spread view, and goes into a CBZ. */
function setReading(rtl) {
  lsSet('folio-reading', rtl ? 'rtl' : 'ltr');
  if (P) { zoomFit(); changed({ nosave: true, thumb: 0 }); markSpread(); }
  toast(rtl ? 'Reading right to left (manga)' : 'Reading left to right');
}

/* Panels in reading order: frames that start about level with each other make a row; across a row, left to right (or right to left). */
function readingOrder(frames, rtl = false) {
  const bands = [];
  for (const f of [...frames].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const band = bands.find(b => f.y < b.top + Math.min(b.minH, f.h) * .4);
    if (band) { band.items.push(f); band.minH = Math.min(band.minH, f.h); } else bands.push({ top: f.y, minH: f.h, items: [f] });
  }
  const mid = e => e.x + e.w / 2;
  return bands.flatMap(b => b.items.sort((p, q) => rtl ? mid(q) - mid(p) : mid(p) - mid(q)));
}
/* ── lettering from a script ──
   Paste a comic script and Folio letters it: PAGE starts the next page (the first one is the page you're on), PANEL the next panel in
   reading order, and NAME: words a balloon. A note in brackets picks the kind (whisper, thought, shout, radio or phone, wobbly or nervous),
   CAPTION: is a caption box and SFX: a sound effect. Lines with no NAME: are art notes and are left out, as are balloon numbers ("1. MIRA:").
   Balloons stack down each panel from the top, alternating sides in reading order, tails pointing down into the panel. One undo step. */
const SCRIPT_KINDS = [[/whisper/i, 'whisper'], [/thought|thinks?|thinking/i, 'thought'], [/shout|yell|scream|loud/i, 'shout'], [/radio|phone|electric|tv|robot|speaker/i, 'radio'], [/wobbl|nervous|shak|weak/i, 'wavy']];
function parseScript(text) {
  const pages = [], skipped = [];
  let pgS = null, panel = null;
  const needPanel = () => { if (!pgS) pages.push(pgS = { panels: [] }); if (!panel) pgS.panels.push(panel = []); return panel; };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const t = raw.trim(); if (!t) continue;
    if (/^page\b/i.test(t)) { pages.push(pgS = { panels: [] }); panel = null; continue; }
    if (/^panel\b/i.test(t)) { if (!pgS) pages.push(pgS = { panels: [] }); pgS.panels.push(panel = []); continue; }
    const m = t.replace(/^\d+\s*[.)]\s*/, '').match(/^([^:()]{1,40}?)\s*(?:\(([^)]{0,40})\))?\s*:\s*(.+)$/);
    if (!m) { skipped.push(t); continue; }
    const who = m[1].trim(), note = m[2] || '', words = m[3].trim();
    const kind = /^caption$/i.test(who) ? 'caption' : /^(sfx|fx|sound)$/i.test(who) ? 'sfx' : (SCRIPT_KINDS.find(([re]) => re.test(note)) || [0, 'speech'])[1];
    needPanel().push({ who, kind, words });
  }
  return { pages, skipped };
}
function letterScript(text) {
  const { pages: sp, skipped } = parseScript(text);
  if (!sp.length) return { balloons: 0, skipped: skipped.length, missing: 0, crowded: 0 };
  const real = P.pages.filter(p => !isMaster(p)), start = Math.max(0, real.indexOf(page())), rtl = readingRTL();
  const res = { balloons: 0, skipped: skipped.length, missing: 0, crowded: 0 };
  const ids = [];
  mutate(() => {
    sp.forEach((spage, pi) => {
      const pg = real[start + pi];
      if (!pg) { res.missing += spage.panels.reduce((n, p) => n + p.length, 0); return; }
      const k = pg.w / INSERT_BASE, frames = readingOrder(pg.elements.filter(e => e.type === 'image' && !e.hidden), rtl);
      const boxes = frames.length ? frames.map(aabb) : [{ x: pg.w * .06, y: pg.h * .06, w: pg.w * .88, h: pg.h * .88 }];
      spage.panels.forEach((items, ni) => {
        const b = boxes[Math.min(ni, boxes.length - 1)], pad = Math.max(16 * k, b.w * .04), gap = 24 * k;
        let y = b.y + pad, side = 0;
        for (const it of items) {
          const item = findInsert(it.kind === 'sfx' ? 'sound-effect' : 'balloon-' + it.kind) || findInsert('balloon-speech');
          const el = prepareInsert(item, k).el;
          el.text = it.words; el.name = it.kind === 'sfx' ? 'SFX' : it.kind === 'caption' ? 'Caption' : `${it.who}: balloon`;
          if (it.kind === 'sfx') {
            el.w = r2(b.w * .7); const L = layoutText(el, pg); el.h = r2(L.h);
            el.x = r2(b.x + (b.w - el.w) / 2); el.y = r2(Math.min(b.y + b.h * .62, b.y + b.h - el.h - pad));
          } else {
            el.w = r2(Math.min(b.w * (it.kind === 'caption' ? .7 : .5), (it.kind === 'caption' ? 900 : 640) * k));
            const L = layoutText(el, pg); el.h = r2(L.h);
            const bd = balloonGeo(el, L).bounds, left = it.kind === 'caption' ? !rtl : (side % 2 === 0) !== rtl;
            el.x = r2(left ? b.x + pad - bd.x : b.x + b.w - pad - (bd.x + bd.w)); el.y = r2(y - bd.y);
            if (it.kind !== 'caption') {   // a short tail, down from the body and a little towards the middle of the panel; the next balloon starts below its tip
              const g = balloonGeo(el, L).size, cx = b.x + b.w / 2 - el.x, bottom = g.cy + g.ry, tail = Math.min(g.ry * 1.1, b.h * .08, 140 * k);
              el.balloon.tx = r2(g.cx + clamp(cx - g.cx, -g.rx, g.rx) * .3); el.balloon.ty = r2(bottom + tail);
              y = el.y + bottom + tail + gap;
              side++;
            } else y += bd.h + gap;
            if (y > b.y + b.h) res.crowded++;
          }
          pg.elements.push(el); ids.push(el.id); res.balloons++;
        }
      });
      if (spage.panels.length > boxes.length && frames.length) res.crowded += spage.panels.length - boxes.length;
    });
    S.sel = page().elements.filter(e => ids.includes(e.id)).map(e => e.id);
  }, null, { structure: true, all: true });
  return res;
}
function scriptDialog() {
  const ta = h('textarea', { class: 'txt', rows: 14, 'aria-label': 'Script', spellcheck: 'true', placeholder: 'PAGE 1\nPANEL 1\nCAPTION: The city never sleeps.\nMIRA: Did you hear that?\nJO (whisper): Stay quiet.\nPANEL 2\nSFX: KRAKOOM!\nMIRA (shout): RUN!' });
  ta.value = scriptDialog.last || '';
  ta.addEventListener('keydown', e => e.stopPropagation());
  return modal({ title: 'Letter from a script', wide: true, body: h('div', {}, ta,
    h('p', { class: 'note' }, 'PAGE starts the next page (the first is the page you’re on) and PANEL the next panel in reading order. NAME: words makes a balloon; put whisper, thought, shout, radio or wobbly in brackets after the name for those kinds. CAPTION: and SFX: make caption boxes and sound effects. Other lines are taken as art notes and left out.')),
    actions: [{ label: 'Cancel', value: null }, { label: 'Letter it', primary: true, run: () => {
      scriptDialog.last = ta.value;
      const r = letterScript(ta.value);
      if (!r.balloons) { toast(r.skipped ? 'Nothing to letter: no lines like NAME: words' : 'Nothing to letter'); return false; }
      toast(`Lettered ${r.balloons} balloon${r.balloons === 1 ? '' : 's'}` + (r.missing ? `; ${r.missing} more need${r.missing === 1 ? 's' : ''} pages you don’t have yet` : '') + (r.crowded ? '; some panels are crowded, so move or resize what spills over' : '') + (r.skipped ? `; ${r.skipped} art note${r.skipped === 1 ? '' : 's'} left out` : '') + '. Ctrl+Z takes it all back.');
    } }] });
}
/* The empty picture frames on a page, in reading order. */
const emptyPanels = (pg, rtl = false) => readingOrder(pg.elements.filter(e => e.type === 'image' && !e.asset && !e.hidden && !e.locked), rtl);
/* Every picture that's on a page somewhere in the project. */
function placedAssets() {
  const ids = new Set();
  for (const pg of P.pages) eachElement(pg, e => { if (e.type === 'image' && e.asset) ids.add(e.asset); });
  return ids;
}
/* The pictures to use: the ticked ones, else those not on any page yet. */
function chosenPictures() {
  const picked = trayPicked();
  if (picked.length) return { items: picked, how: 'chosen' };
  const placed = placedAssets();
  return { items: trayItems().filter(t => !placed.has(t.asset)), how: 'new' };
}
/* Fill a page's empty panels from the list, in reading order. Returns how many it filled. (Call it inside mutate.) */
function fillPanels(pg, items, { rtl = false, fit = 'cover' } = {}) {
  let n = 0;
  for (const el of emptyPanels(pg, rtl)) {
    const t = items[n]; if (!t) break;
    Object.assign(el, { asset: t.asset, fit, zoom: 1, ox: 0, oy: 0 }); delete el.flipX; delete el.flipY; n++;
  }
  return n;
}
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

function fillPanelsFromTray() {
  const pg = page(), { items, how } = chosenPictures(), panels = emptyPanels(pg);
  if (!trayItems().length) return toast('Add some pictures to the Images tab first');
  if (!panels.length) return toast('This page has no empty picture frames. Add a page from the Comic pages layouts first.');
  if (!items.length) return toast(how === 'chosen' ? 'Nothing is chosen' : 'Every picture is already on a page. Tick some to use them again.');
  let n = 0;
  mutate(() => { n = fillPanels(pg, items, { rtl: readingRTL() }); }, null, { rebuild: true });
  toast(`Filled ${plural(n, 'panel')}` + (items.length > n ? `; ${plural(items.length - n, 'picture')} left over` : panels.length > n ? `; ${plural(panels.length - n, 'panel')} still empty` : ''));
}

async function makePagesDialog() {
  const pack = LAYOUT_PACKS.find(p => p.id === 'comics'), all = trayItems();
  if (!all.length) return toast('Add some pictures to the Images tab first');
  const picked = trayPicked(), placed = placedAssets(), fresh = all.filter(t => !placed.has(t.asset));
  const sources = [['chosen', `The ${picked.length} chosen`, picked], ['new', `The ${fresh.length} not on a page yet`, fresh], ['all', `All ${all.length}`, all]].filter(s => s[2].length);
  // the built-in comic layouts, then the layouts you've saved that have picture frames (make(true) draws a page without touching the project)
  const mine = userLayouts.filter(L => L.elements.some(e => e.type === 'image' && !e.asset));
  const choices = [...pack.layouts.map(L => ({ label: layoutLabel(L), make: () => instantiateLayout(pack, L) })), ...mine.map(L => ({ label: L.name, make: preview => pageFromLayout(L, preview) }))];
  const panelsOf = choices.map(c => c.make(true).elements.filter(e => e.type === 'image' && !e.asset).length);
  const option = (c, i) => h('option', { value: i }, `${c.label} (${plural(panelsOf[i], 'panel')})`);
  const layout = h('select', { class: 'sel', 'aria-label': 'Layout' }, h('optgroup', { label: 'Comic pages' }, ...choices.slice(0, pack.layouts.length).map((c, i) => option(c, i))),
    ...(mine.length ? [h('optgroup', { label: 'Your layouts' }, ...choices.slice(pack.layouts.length).map((c, i) => option(c, i + pack.layouts.length)))] : []));
  layout.value = String(pack.layouts.findIndex(L => L.name === 'Comic: Four panels'));
  const source = h('select', { class: 'sel', 'aria-label': 'Pictures to use' }, ...sources.map(([k, label]) => h('option', { value: k }, label)));
  source.value = picked.length ? 'chosen' : fresh.length ? 'new' : 'all';
  const dir = h('select', { class: 'sel', 'aria-label': 'Reading direction' }, h('option', { value: 'ltr' }, 'Left to right'), h('option', { value: 'rtl' }, 'Right to left (manga)'));
  dir.value = readingRTL() ? 'rtl' : 'ltr';
  const fit = h('select', { class: 'sel', 'aria-label': 'How pictures fit' }, h('option', { value: 'cover' }, 'Fill the panel (crop the edges)'), h('option', { value: 'contain' }, 'Show the whole picture'));
  const sum = h('p', { class: 'note' });
  const list = () => sources.find(s => s[0] === source.value)[2];
  const update = () => { const n = list().length, per = panelsOf[+layout.value]; sum.textContent = `${plural(n, 'picture')} makes ${plural(Math.ceil(n / per), 'page')} of ${plural(per, 'panel')}${n % per ? `, the last with ${plural(per - n % per, 'empty panel')}` : ''}.`; };
  [layout, source].forEach(c => c.addEventListener('change', update)); update();
  const row = (label, control) => h('label', { class: 'field', style: { marginBottom: '10px' } }, h('span', {}, label), control);
  const r = await modal({ title: 'Make comic pages from your pictures', actions: [{ label: 'Cancel', value: null }, { label: 'Make pages', primary: true, value: 'ok' }],
    body: h('div', {}, row('Page layout', layout), row('Pictures', source), row('Reading direction', dir), row('Fit', fit), sum,
      h('p', { class: 'note' }, 'Pictures go into the panels in the order of the Images tab. The new pages go after the one you’re on (or replace it if it’s empty).')) });
  if (r !== 'ok') return;
  const make = choices[+layout.value].make, rtl = dir.value === 'rtl', pictures = list(), made = [];
  lsSet('folio-reading', rtl ? 'rtl' : 'ltr');
  for (let i = 0; i < pictures.length;) {
    const pg = make(false), n = fillPanels(pg, pictures.slice(i), { rtl, fit: fit.value });
    if (!n) break;
    made.push(pg); i += n;
  }
  if (!made.length) return toast('That layout has no picture frames to fill');
  const cur = page(), replace = !cur.elements.length;
  mutate(() => {
    if (replace) { made[0].id = cur.id; P.pages.splice(S.pageIdx, 1, ...made); } else { P.pages.splice(S.pageIdx + 1, 0, ...made); S.pageIdx++; }
    S.sel = [];
  }, null, { structure: true });
  requestAnimationFrame(() => { markCurrentPage(); zoomFit(); });
  toast(`Made ${plural(made.length, 'page')} from ${plural(pictures.length, 'picture')}`);
}

/* Split a panel into two with a gutter between: the picture frame keeps its picture (cropped to its smaller size) and the new one next
   to it is empty. It works along the frame's own edges, so a turned panel splits the same way. dir: 'across' (side by side) or 'down'. */
function splitPanel(el, dir) {
  const pg = page(), raw = pg.elements.find(e => e.id === el.id);
  if (!raw || raw.type !== 'image') return;
  if (raw.poly) return toast('Make it a rectangle first (Panel shape → Back to a rectangle)');
  const gutter = pageGutter(pg), across = dir === 'across', total = across ? raw.w : raw.h;
  if (total < gutter * 3 + 40) return toast('That panel is too small to split');
  const first = r2((total - gutter) / 2), second = r2(total - gutter - first);
  const next = { ...clone(raw), id: uid(), name: 'Panel ' + (pg.elements.filter(e => e.type === 'image').length + 1), asset: null, zoom: 1, ox: 0, oy: 0 };
  const [nx, ny] = toWorld(raw, across ? first + gutter : 0, across ? 0 : first + gutter);
  mutate(() => {
    if (across) { raw.w = first; next.w = second; raw.ox = r2((raw.ox || 0) * first / total); } else { raw.h = first; next.h = second; raw.oy = r2((raw.oy || 0) * first / total); }
    next.x = r2(nx); next.y = r2(ny);
    pg.elements.splice(pg.elements.indexOf(raw) + 1, 0, next); S.sel = [next.id];
  }, null, { structure: true });
  toast('Split into two panels');
}

/* ── your own panel layout: type how many panels each row has, and choose the gutter and margin ── */
/* "2, 1, 3" → [2, 1, 3]; null unless it's whole numbers from 1 to `max`, at most `limit` of them. */
function parseCounts(text, max, limit) {
  const parts = String(text).split(/[\s,/;]+/).filter(Boolean), n = parts.map(Number);
  return parts.length && parts.length <= limit && n.every(v => Number.isInteger(v) && v >= 1 && v <= max) ? n : null;
}
/* Row heights as weights ("1, 2, 1"); blank means equal. null if there aren't as many as rows, or one isn't a positive number. */
function parseWeights(text, rows) {
  const parts = String(text).split(/[\s,/;]+/).filter(Boolean);
  if (!parts.length) return Array(rows).fill(1);
  const n = parts.map(Number);
  return n.length === rows && n.every(v => Number.isFinite(v) && v > 0) ? n : null;
}
async function panelGridDialog() {
  const pg = page(), W = pg.w, H = pg.h, k = W / 2400;
  const rowsIn = h('input', { class: 'txt', value: lsGet('folio-grid-rows') || '2, 2, 2', 'aria-label': 'Panels in each row' });
  const heightsIn = h('input', { class: 'txt', placeholder: 'equal', 'aria-label': 'Row heights' });
  const gutterIn = h('input', { class: 'num', type: 'number', min: 0, value: pageGutter(pg), 'aria-label': 'Gutter' });
  const marginIn = h('input', { class: 'num', type: 'number', min: 0, value: pg.margin > 0 ? bleedOf(pg) + pg.margin : Math.round(COMIC_MARGIN * k), 'aria-label': 'Margin' });
  const where = h('select', { class: 'sel', 'aria-label': 'Where' }, h('option', { value: 'here' }, 'On this page'), h('option', { value: 'new' }, 'On a new page after it'));
  where.value = pg.elements.length ? 'new' : 'here';
  const hasEmpty = pg.elements.some(e => e.type === 'image' && !e.asset);
  const clear = h('input', { type: 'checkbox' });
  const preview = h('div', { class: 'gridprev' }), msg = h('p', { class: 'note' });
  /* What the fields describe: the panels, or the reason they can't be made. */
  const plan = () => {
    const rows = parseCounts(rowsIn.value, 6, 8);
    if (!rows) return { error: 'Type how many panels each row has, like 2, 1, 3 (one to six in a row, up to eight rows).' };
    const weights = parseWeights(heightsIn.value, rows.length);
    if (!weights) return { error: `Row heights need one number for each of the ${rows.length} rows, like ${rows.map((_, i) => i % 2 ? 1 : 2).join(', ')} (or leave it blank for equal rows).` };
    const gutter = Math.max(0, +gutterIn.value || 0), margin = Math.max(0, +marginIn.value || 0);
    if (H - 2 * margin - gutter * (rows.length - 1) < rows.length * 100 || rows.some(n => W - 2 * margin - gutter * (n - 1) < n * 100)) return { error: 'That leaves no room for the panels: make the gutter or the margin smaller.' };
    const els = panelGrid(W, H, rows.map((n, i) => [weights[i], Array(n).fill(1)]), margin, gutter);
    els.forEach(e => { e.strokeW = Math.max(2, Math.round(12 * k)); });
    return { rows, gutter, margin, els };
  };
  const draw = () => {
    const p = plan();
    msg.textContent = p.error || `${plural(p.els.length, 'panel')} in ${plural(p.rows.length, 'row')}.`; msg.classList.toggle('st-bad', !!p.error);
    preview.innerHTML = p.error ? '' : `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="${W}" height="${H}" fill="#fff"/>${p.els.map(e => `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="#e8e6f2" stroke="#161616" stroke-width="${Math.max(6, Math.round(14 * k))}"/>`).join('')}</svg>`;
  };
  [rowsIn, heightsIn, gutterIn, marginIn].forEach(c => c.addEventListener('input', draw)); draw();
  const row = (label, control) => h('label', { class: 'field', style: { marginBottom: '10px' } }, h('span', {}, label), control);
  const r = await modal({ title: 'Panel grid', actions: [{ label: 'Cancel', value: null }, { label: 'Add panels', primary: true, value: 'ok', run: () => { if (plan().error) return false; } }],
    body: h('div', { class: 'gridwrap' },
      h('div', { class: 'gridform' }, row('Panels in each row', rowsIn), row('Row heights (optional)', heightsIn),
        h('div', { class: 'grid2' }, row('Gutter', gutterIn), row('Margin', marginIn)), row('Add them', where),
        hasEmpty ? h('label', { class: 'check', style: { marginBottom: '8px' } }, clear, 'Take out this page’s empty panels first') : null, msg,
        h('p', { class: 'note' }, 'Rows run from the top and panels are numbered across each row. Fill them with Fill panels, resize them by hand, or save the page as a layout of your own.')),
      preview) });
  if (r !== 'ok') return;
  const p = plan(); lsSet('folio-grid-rows', rowsIn.value.trim());
  const tag = (els, base) => els.forEach((e, i) => { e.name = 'Panel ' + (base + i + 1); });
  if (where.value === 'new') {
    const np = newPage({ w: W, h: H, palette: clone(pg.palette), bg: pg.bg, name: 'Comic page', gutter: p.gutter });
    tag(p.els, 0); np.elements = p.els; addPage(np);
  } else {
    mutate(() => {
      if (clear.checked) pg.elements = pg.elements.filter(e => !(e.type === 'image' && !e.asset));
      tag(p.els, pg.elements.filter(e => e.type === 'image').length);
      pg.elements.push(...p.els); pg.gutter = p.gutter; S.sel = [];
    }, null, { structure: true });
  }
  toast(`Added ${plural(p.els.length, 'panel')}`);
}

/* ── gutters: the strip between two panels. Drag it and the edges of the panels on both sides move together, so the gutter keeps its
   width. A panel on one side of several (a tall one beside a stack) takes them all with it; Shift moves the whole aligned line. ── */
const GUTTER_MIN_PANEL = 80;   // a panel is never dragged smaller than this, on a page 2400 wide
let hoverGutter = null;        // the gutter group under the pointer (or being dragged), for the overlay

/* The page's upright picture frames: what a gutter can sit between. */
const gutterPanels = pg => pg.elements.filter(e => e.type === 'image' && !e.poly && !e.hidden && !e.locked && Math.abs(((+e.rot || 0) % 360 + 360) % 360) < .01);
/* Every pair of panels with a gutter between them along one axis ('v': a vertical strip, panels to its left and right). */
function gutterPairs(pg, axis) {
  const list = gutterPanels(pg), v = axis === 'v', out = [];
  const lo = e => v ? e.x : e.y, hi = e => v ? e.x + e.w : e.y + e.h, olo = e => v ? e.y : e.x, ohi = e => v ? e.y + e.h : e.x + e.w;
  const max = Math.max(pageGutter(pg) * 2.5, 30 * pg.w / 2400);
  for (const a of list) for (const b of list) {
    const gap = lo(b) - hi(a);
    if (a === b || gap < 1 || gap > max) continue;
    const o0 = Math.max(olo(a), olo(b)), o1 = Math.min(ohi(a), ohi(b));
    if (o1 - o0 >= 8) out.push({ a, b, gap, from: hi(a), to: lo(b), o0, o1 });
  }
  return out;
}
/* The gutter under a page point, if any. A strip too thin to grab at this zoom is widened a little, so it can still be caught. */
function gutterAt(pg, p, zoom) {
  for (const axis of ['v', 'h']) {
    const x = axis === 'v' ? p[0] : p[1], y = axis === 'v' ? p[1] : p[0];
    for (const q of gutterPairs(pg, axis)) {
      const pad = Math.max(0, (7 / zoom - q.gap) / 2);
      if (x >= q.from - pad && x <= q.to + pad && y >= q.o0 && y <= q.o1) return { axis, seed: q };
    }
  }
  return null;
}
/* Everything that moves with a gutter: the pairs sharing its two edges that are linked to it by a shared panel (or all of them, whole). */
function gutterGroup(pg, hit, whole = false) {
  const { axis, seed } = hit, same = (p, q) => Math.abs(p - q) < 1.5;
  const near = gutterPairs(pg, axis).filter(q => same(q.from, seed.from) && same(q.to, seed.to));
  const run = [near.find(q => q.a === seed.a && q.b === seed.b) || seed];
  for (let grew = true; grew;) {
    grew = false;
    for (const q of near) if (!run.includes(q) && (whole || run.some(r => q.a === r.a || q.b === r.b))) { run.push(q); grew = true; }
  }
  return { axis, run, A: [...new Set(run.map(q => q.a))], B: [...new Set(run.map(q => q.b))], from: seed.from, to: seed.to };
}
/* How far the gutter can move either way before a panel would shrink below the minimum. */
function gutterLimits(pg, grp) {
  const v = grp.axis === 'v', min = GUTTER_MIN_PANEL * pg.w / 2400, size = e => v ? e.w : e.h;
  return [Math.max(...grp.A.map(a => min - size(a))), Math.min(...grp.B.map(b => size(b) - min))];
}
/* Put the gutter d further along (from where it was when the drag began: `orig` holds each panel's box then). */
function moveGutter(grp, orig, d) {
  const v = grp.axis === 'v';
  for (const a of grp.A) {
    const o = orig.get(a.id);
    if (v) { a.w = r2(o.w + d); a.ox = r2(o.ox * a.w / o.w); } else { a.h = r2(o.h + d); a.oy = r2(o.oy * a.h / o.h); }
  }
  for (const b of grp.B) {
    const o = orig.get(b.id);
    if (v) { b.x = r2(o.x + d); b.w = r2(o.w - d); b.ox = r2(o.ox * b.w / o.w); } else { b.y = r2(o.y + d); b.h = r2(o.h - d); b.oy = r2(o.oy * b.h / o.h); }
  }
}
/* The gutter under the pointer, if the pointer isn't on something else (the two panels beside it don't count: their edges are the gutter). */
function gutterHit(ev) {
  if (S.tool !== 'select' || S.crop || S.inGroup || S.preview) return null;
  const pg = page(), g = ev.target.closest && ev.target.closest('#stage [data-id]'), under = g ? pg.elements.find(e => e.id === g.dataset.id) : null;
  const hit = gutterAt(pg, toPage(ev), S.zoom);
  return hit && (!under || under === hit.seed.a || under === hit.seed.b) ? hit : null;
}
function startGutterDrag(hit, p, whole) {
  const pg = page(), grp = gutterGroup(pg, hit, whole), orig = new Map();
  for (const e of [...grp.A, ...grp.B]) orig.set(e.id, { x: e.x, y: e.y, w: e.w, h: e.h, ox: +e.ox || 0, oy: +e.oy || 0 });
  const v = grp.axis === 'v', others = gutterPairs(pg, grp.axis).filter(q => !grp.run.some(r => r.a === q.a && r.b === q.b)).map(q => (q.from + q.to) / 2);
  others.push((v ? pg.w : pg.h) / 2);   // other gutters' centre lines, and the page's, for the moving gutter to catch on
  startDrag({ kind: 'gutter', grp, orig, start: v ? p[0] : p[1], centre: (grp.from + grp.to) / 2, lim: gutterLimits(pg, grp), others });
  hoverGutter = grp;
}
function dragGutter(p, ev) {
  const d0 = drag, v = d0.grp.axis === 'v';
  let d = (v ? p[0] : p[1]) - d0.start;
  guides = [];
  if (!ev.altKey) {   // Alt turns catching off, as everywhere
    const at = d0.centre + d, tol = 8 / S.zoom, hit = d0.others.find(c => Math.abs(c - at) < tol);
    if (hit != null) { d += hit - at; guides.push(v ? { v: hit } : { h: hit }); }
  }
  d = r2(clamp(d, d0.lim[0], d0.lim[1]));
  ensurePushed(); moveGutter(d0.grp, d0.orig, d);
  changed({ thumb: 0, layers: 0, nosave: true });
}
/* The strips the overlay shows for a gutter group. */
function gutterStrips(grp, z) {
  const v = grp.axis === 'v';
  return grp.run.map(({ a, b }) => {   // from the panels as they are now, so the strip follows a drag
    const from = v ? a.x + a.w : a.y + a.h, to = v ? b.x : b.y, o0 = v ? Math.max(a.y, b.y) : Math.max(a.x, b.x), o1 = v ? Math.min(a.y + a.h, b.y + b.h) : Math.min(a.x + a.w, b.x + b.w);
    return `<rect x="${(v ? from : o0) * z}" y="${(v ? o0 : from) * z}" width="${(v ? to - from : o1 - o0) * z}" height="${(v ? o1 - o0 : to - from) * z}" fill="rgba(245,170,134,.45)" stroke="#F5AA86" stroke-width="1"/>`;
  }).join('');
}

/* ── diagonal panels: a picture frame with corners of its own (el.poly, fractions of its box) ── */
const round4 = v => Math.round(v * 10000) / 10000;
/* A frame leaned like a parallelogram: across (the top edge shifted right of the bottom, as a fraction of the width) and down (the left edge
   shifted down from the right). Both zero is a rectangle again. */
function leanPanel(el, across, down) {
  const L = clamp(across, -.45, .45), D = clamp(down, -.45, .45);
  if (!L && !D) { delete el.poly; delete el.lean; return; }
  el.lean = [L, D];
  el.poly = [[Math.max(L, 0), Math.max(D, 0)], [1 - Math.max(-L, 0), Math.max(-D, 0)], [1 - Math.max(L, 0), 1 - Math.max(D, 0)], [Math.max(-L, 0), 1 - Math.max(-D, 0)]].map(q => q.map(round4));
}
/* Give a frame the box round some corners (in its own pixels) and make them its shape. It stays where it was on the page. */
function shapeFrame(el, pts) {
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const [nx, ny] = toWorld(el, x0, y0);
  el.x = r2(nx); el.y = r2(ny); el.w = r2(w); el.h = r2(h);
  el.poly = pts.map(([x, y]) => [round4((x - x0) / w), round4((y - y0) / h)]);
  delete el.lean; el.zoom = 1; el.ox = 0; el.oy = 0;
}
/* Split a panel along a slant, leaving the gutter between the two: 'across' cuts it into a left and a right panel, 'down' into a top and a bottom. */
function splitPanelSlant(el, dir) {
  const pg = page(), raw = pg.elements.find(e => e.id === el.id);
  if (!raw || raw.type !== 'image') return;
  if (raw.poly) return toast('Make it a rectangle first (Panel shape → Back to a rectangle)');
  const gutter = pageGutter(pg), w = raw.w, h = raw.h, across = dir === 'across', s = Math.min(w, h) * .25;
  if ((across ? w : h) < gutter * 3 + s + 80) return toast('That panel is too small to split');
  let first, second;
  if (across) {   // the cut runs from the top at tx to the bottom at bx; the gutter is `gutter` wide square on to it
    const tx = w / 2 + s / 2, bx = w / 2 - s / 2, dx = (gutter / 2) * Math.hypot(h, s) / h;
    first = [[0, 0], [tx - dx, 0], [bx - dx, h], [0, h]]; second = [[tx + dx, 0], [w, 0], [w, h], [bx + dx, h]];
  } else {
    const ly = h / 2 + s / 2, ry = h / 2 - s / 2, dy = (gutter / 2) * Math.hypot(w, s) / w;
    first = [[0, 0], [w, 0], [w, ry - dy], [0, ly - dy]]; second = [[0, ly + dy], [w, ry + dy], [w, h], [0, h]];
  }
  const next = { ...clone(raw), id: uid(), name: 'Panel ' + (pg.elements.filter(e => e.type === 'image').length + 1), asset: null };
  mutate(() => {
    shapeFrame(raw, first); shapeFrame(next, second);
    pg.elements.splice(pg.elements.indexOf(raw) + 1, 0, next); S.sel = [next.id];
  }, null, { structure: true });
  toast('Split into two panels');
}
