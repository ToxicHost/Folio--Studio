/* ───────────────────────── the Images tab ─────────────────────────
   The pictures brought into this project (P.tray), so they can be placed again and again: added with "Add images…", dropped on the
   panel, or sent from another program (Studio's Gallery) through the launcher (see pwa.js and docs/STUDIO_HANDSHAKE.md).
   Click one to place it (into the selected picture frame, otherwise onto the page), or drag it onto the page or onto a frame.
   Tick pictures to choose them for the comic tools (comics.js), and drag them in the list to put them in order: that order is the
   reading order the panels are filled in. The tray holds the pictures themselves, so they are saved with the project and travel in its file. */
const IMAGE_DRAG = 'application/x-folio-image';   // dataTransfer type while a picture from this tab is being dragged
const TRAY_MAX_BYTES = 100 * 1024 * 1024;
let trayInput = null;
const traySel = new Set();   // asset ids of the ticked pictures (not saved: just how the tab looks right now)
let trayDrag = null;         // the asset being dragged within the tab, to reorder it

const trayItems = () => (P && P.tray || []).filter(t => t && typeof t.asset === 'string' && assets.has(t.asset));
const trayPicked = () => trayItems().filter(t => traySel.has(t.asset));

/* Bring pictures into the project's tray. list: [{ file, note? }]. Says how many made it in. */
async function addToTray(list, from = '') {
  const proj = P;   // the project might change while the pictures are being read
  let n = 0, placed = 0;
  for (const { file, note, for: answers } of list) {
    if (!/^image\//.test(file.type) || /svg/.test(file.type)) { toast(`${file.name} isn’t a picture Folio can hold here`); continue; }
    if (file.size > TRAY_MAX_BYTES) { toast(`${file.name} is over 100 MB`); continue; }
    const a = await addAsset(file, { kind: 'image', name: file.name });
    if (!a.w) { toast(`Couldn’t read ${file.name}`); continue; }
    (proj.tray = proj.tray || []).push({ asset: a.id, name: file.name.replace(/\.[^.]+$/, ''), ...(note ? { note } : {}), ...(from ? { from } : {}) });
    n++;
    if (answers && proj === P) {   // the picture a frame asked for: straight into that frame
      let frame = null; for (const pg of P.pages) eachElement(pg, e => { if (e.type === 'image' && e.studioRequest === answers) frame = e; });
      if (frame) { mutate(() => { Object.assign(frame, { asset: a.id, zoom: 1, ox: 0, oy: 0 }); delete frame.studioRequest; delete frame.flipX; delete frame.flipY; }, null, { structure: true }); placed++; toast(`${from || 'Studio'} sent the picture for ${elementLabel(frame)}`); }
    }
  }
  if (n && proj === P) { scheduleSave(); if (n > placed) showTab('images'); }
  return n - placed;   // (how many only went into the tab: a picture a frame asked for went into the frame, and said so)
}
function removeFromTray(t) {
  P.tray = (P.tray || []).filter(x => x !== t); traySel.delete(t.asset);
  scheduleSave(); renderImages();
}
/* Move the picture with asset id `id` to sit just before (or after) another, by dragging in the list. */
function moveInTray(id, beforeId, after = false) {
  const list = P.tray || [], from = list.findIndex(t => t.asset === id);
  if (from < 0 || id === beforeId) return;
  const [item] = list.splice(from, 1), to = list.findIndex(t => t.asset === beforeId);
  list.splice(to < 0 ? list.length : to + (after ? 1 : 0), 0, item);
  scheduleSave(); renderImages();
}
/* Put a tray picture on the page. From a click it goes into the selected picture frame if one is selected; from a drop it goes where it landed. */
function placeFromTray(t, opts = {}) {
  const a = assets.get(t.asset);
  if (!a) return toast('That picture is no longer in this project');
  let targetId = 'targetId' in opts ? opts.targetId : null;
  if (!('targetId' in opts)) { const sel = S.sel.length === 1 && elById(S.sel[0]); if (sel && sel.type === 'image') targetId = sel.id; }
  placeAsset(a, t.name, { targetId, at: opts.at || null });
}
function pickTrayImages() {
  if (!trayInput) {
    trayInput = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden', 'aria-hidden': 'true', tabindex: -1 });
    trayInput.addEventListener('change', async () => { const files = [...trayInput.files]; trayInput.value = ''; await addToTray(files.map(file => ({ file }))); });
    document.body.append(trayInput);
  }
  trayInput.click();
}

function trayCard(t, onPick) {
  const a = assets.get(t.asset), label = t.from ? `${t.name} (from ${t.from})` : t.name;
  const place = h('button', { class: 'imgplace', type: 'button', draggable: 'true', title: [label, t.note].filter(Boolean).join('\n'), 'aria-label': `Place ${t.name}` },
    h('span', { class: 'imgthumb' }, h('img', { src: a.thumbUrl || a.url, alt: '', draggable: 'false', decoding: 'async' })),
    h('span', { class: 'imgname' }, t.name));
  const tick = h('input', { type: 'checkbox', class: 'imgsel', 'aria-label': `Choose ${t.name} for the comic tools` });
  tick.checked = traySel.has(t.asset);
  const cell = h('div', { class: 'imgcell' + (tick.checked ? ' picked' : '') }, place, tick,
    h('button', { class: 'ibtn imgx', type: 'button', title: 'Take out of this list (pictures already on a page stay there)', 'aria-label': `Remove ${t.name} from the Images list`, html: ICON.trash, onclick: () => removeFromTray(t) }));
  tick.addEventListener('change', () => { tick.checked ? traySel.add(t.asset) : traySel.delete(t.asset); cell.classList.toggle('picked', tick.checked); onPick(); });
  place.addEventListener('click', () => placeFromTray(t));
  place.addEventListener('dragstart', e => { trayDrag = t.asset; e.dataTransfer.setData(IMAGE_DRAG, t.asset); e.dataTransfer.effectAllowed = 'copyMove'; });
  place.addEventListener('dragend', () => { trayDrag = null; document.querySelectorAll('.imgcell.drop-before, .imgcell.drop-after').forEach(c => c.classList.remove('drop-before', 'drop-after')); });
  // dropped on another picture in the list, it goes before it (left half) or after it (right half)
  cell.addEventListener('dragover', e => {
    if (!trayDrag || trayDrag === t.asset) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    const r = cell.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
    cell.classList.toggle('drop-after', after); cell.classList.toggle('drop-before', !after);
  });
  cell.addEventListener('dragleave', e => { if (!cell.contains(e.relatedTarget)) cell.classList.remove('drop-before', 'drop-after'); });
  cell.addEventListener('drop', e => {
    if (!trayDrag) return;
    e.preventDefault(); e.stopPropagation();
    moveInTray(trayDrag, t.asset, cell.classList.contains('drop-after')); trayDrag = null;
  });
  return cell;
}
function renderImages() {
  const root = $('imagesPanel');
  if (!root || !P) return;
  const items = trayItems();
  for (const id of [...traySel]) if (!items.some(t => t.asset === id)) traySel.delete(id);
  const count = h('span', {});
  const showCount = () => { count.textContent = traySel.size ? `${traySel.size} chosen` : 'None chosen'; };
  showCount();
  root.replaceChildren(
    h('div', { class: 'ihead' },
      h('button', { class: 'btn wide', type: 'button', onclick: pickTrayImages, html: ICON.upload + ' Add images…' }),
      items.length ? h('div', { class: 'imgbar' },
        h('button', { class: 'btn', type: 'button', onclick: fillPanelsFromTray, title: 'Put pictures into the empty panels on this page, in reading order' }, 'Fill panels'),
        h('button', { class: 'btn', type: 'button', onclick: makePagesDialog, title: 'Make comic pages from the pictures' }, 'Make pages…')) : null,
      items.length ? h('div', { class: 'imgsels' }, count,
        h('button', { type: 'button', onclick: () => { items.forEach(t => traySel.add(t.asset)); renderImages(); } }, 'All'),
        h('button', { type: 'button', onclick: () => { traySel.clear(); renderImages(); } }, 'None')) : null,
      h('p', { class: 'note', style: { margin: '8px 0 0' } }, 'Click a picture to place it on the page, or in the selected picture frame. Drag one onto a frame to fill it, or along the list to put the pictures in order. Tick pictures to choose them for the comic tools. You can also drop picture files here.' + (LAUNCHER ? ' Pictures sent from other programs arrive here.' : ''))),
    items.length ? h('div', { class: 'igrid c2' }, ...items.map(t => trayCard(t, showCount))) : h('p', { class: 'note', style: { padding: '12px 14px' } }, 'No pictures yet.'));
  // pictures from before thumbnails get theirs, one at a time, and the list is drawn again with them
  const old = items.filter(t => { const a = assets.get(t.asset); return a && !a.thumbUrl && !a.thumbTried; });
  if (old.length) (async () => { let any = false; for (const t of old) any = (await ensureThumb(assets.get(t.asset))) || any; if (any && S.tab === 'images' && P) renderImages(); })();
  // Files dropped on the panel are added to the list, not placed (the document-level drop handler would place them).
  root.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
  root.ondrop = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); addToTray([...e.dataTransfer.files].map(file => ({ file }))); };
}
