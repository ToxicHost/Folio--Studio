/* ───────────────────────── pages panel ───────────────────────── */
let dragPage = null;
function renderPages() {
  const list = $('pagesList');
  list.replaceChildren();
  let num = 0;
  P.pages.forEach((pg, i) => {
    const thumb = h('div', { class: 'thumb' }), M = isMaster(pg); if (!M) num++;
    const more = h('button', { class: 'more', title: 'Page options', 'aria-label': 'Page options', html: ICON.more, onclick: e => { e.stopPropagation(); pageMenu(i, more); } });
    const card = h('div', { class: 'pcard' + (M ? ' master' : ''), draggable: 'true', 'data-id': pg.id, 'aria-current': i === S.pageIdx ? 'true' : 'false', tabindex: '0', role: 'button', 'aria-label': M ? `Master page: ${pg.name}` : `Page ${num}: ${pg.name}` },
      h('div', { class: 'num', title: M ? 'Master page: not exported or numbered' : '' }, M ? 'M' : String(num)), thumb, h('div', { class: 'pname' }, pg.name), more);
    card.addEventListener('click', () => goPage(i));
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goPage(i); } });
    card.addEventListener('contextmenu', e => { e.preventDefault(); pageMenu(i, null, e.clientX, e.clientY); });
    card.addEventListener('dragstart', e => { dragPage = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'page'); });
    card.addEventListener('dragover', e => { if (dragPage == null) return; e.preventDefault(); const r = card.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2; card.classList.toggle('drop-after', after); card.classList.toggle('drop-before', !after); });
    card.addEventListener('dragleave', () => card.classList.remove('drop-after', 'drop-before'));
    card.addEventListener('drop', e => { if (dragPage == null) return; e.preventDefault(); const after = card.classList.contains('drop-after'); card.classList.remove('drop-after', 'drop-before'); let to = i + (after ? 1 : 0); if (dragPage < to) to--; movePage(dragPage, to); dragPage = null; });
    card.addEventListener('dragend', () => { dragPage = null; });
    list.append(card);
    renderThumb(pg, thumb);
  });
  markSpread();
}
function renderThumb(pg, node) {
  node = node || document.querySelector(`.pcard[data-id="${pg.id}"] .thumb`);
  if (!node) return;
  node.innerHTML = `<svg viewBox="0 0 ${pg.w} ${pg.h}" xmlns="http://www.w3.org/2000/svg">${pageInner(pg, { mode: 'thumb', pfx: 't' + pg.id + '_' })}</svg>`;
}
function markCurrentPage() {
  document.querySelectorAll('.pcard').forEach((c, i) => c.setAttribute('aria-current', i === S.pageIdx ? 'true' : 'false'));
  markSpread();
  const cur = document.querySelector('.pcard[aria-current=true]');
  if (cur) cur.scrollIntoView({ block: 'nearest' });
}
function goPage(i) {
  if (i < 0 || i >= P.pages.length) return;
  const sizeChanged = page().w !== P.pages[i].w || page().h !== P.pages[i].h;
  leaveGroup();
  S.pageIdx = i; S.sel = []; S.crop = null; hint(); closeQuickEdit();
  markCurrentPage();
  changed({ nosave: true, thumb: 0 });
  if (sizeChanged) requestAnimationFrame(zoomFit);
}
function movePage(from, to) {
  if (from === to) return;
  const cur = page();
  mutate(() => { const [pg] = P.pages.splice(from, 1); P.pages.splice(to, 0, pg); S.pageIdx = P.pages.indexOf(cur); }, null, { structure: true });
}
function addPage(pg, at = S.pageIdx + 1) {
  mutate(() => { P.pages.splice(at, 0, pg); S.pageIdx = at; S.sel = []; }, null, { structure: true });
  requestAnimationFrame(() => { markCurrentPage(); zoomFit(); });
}
function duplicatePage(i) {
  const src = P.pages[i];
  const c = clone(src); c.id = uid('p'); c.name = src.name + ' copy'; c.elements = c.elements.map(freshCopy);
  addPage(c, i + 1);
}
async function deletePage(i) {
  if (P.pages.length < 2) return toast('A project needs at least one page');
  const ok = await confirmDialog('Delete page?', `“${P.pages[i].name}” and everything on it will be removed. You can undo this.`, 'Delete page');
  if (!ok) return;
  mutate(() => { P.pages.splice(i, 1); S.pageIdx = clamp(S.pageIdx >= i ? S.pageIdx - 1 : S.pageIdx, 0, P.pages.length - 1); S.sel = []; }, null, { structure: true });
}
async function renamePage(i) {
  const v = await promptDialog('Rename page', 'Page name', P.pages[i].name);
  if (v == null || !v.trim()) return;
  mutate(() => { P.pages[i].name = v.trim(); }, null, { structure: true });
}
/* Master pages: make one from a page (its own master, if it had one, is let go), turn it back, or choose which one a page shows. */
function setMaster(pg, on) {
  const users = P.pages.filter(p => p.master === pg.id).length;
  mutate(() => {
    if (on) { pg.isMaster = true; delete pg.master; }
    else { delete pg.isMaster; for (const p of P.pages) if (p.master === pg.id) delete p.master; }
  }, null, { structure: true, all: true, rebuild: true });
  toast(on ? `“${pg.name}” is a master page: choose it under Master page in another page’s settings. It isn’t exported or numbered.` : `“${pg.name}” is a normal page again${users ? `; ${users} page${users === 1 ? '' : 's'} no longer show${users === 1 ? 's' : ''} it` : ''}`);
}
function masterSection(pg) {
  if (isMaster(pg)) {
    const users = P.pages.filter(p => p.master === pg.id).length;
    return sec('Master page', h('p', { class: 'note', style: { marginTop: 0 } }, `This is a master page. ${users ? `${users} page${users === 1 ? ' shows' : 's show'} it under ${users === 1 ? 'its' : 'their'} own things.` : 'Choose it under Master page in another page’s settings.'} It isn’t exported or numbered; {page} shows ## here.`),
      h('button', { class: 'btn wide', type: 'button', onclick: () => setMaster(pg, false) }, 'Make this a normal page'));
  }
  const masters = P.pages.filter(isMaster);
  return sec('Master page',
    masters.length ? selectField('Show under this page', [{ value: '', label: 'None' }, ...masters.map(m => ({ value: m.id, label: m.name }))], () => masterOf(pg) ? pg.master : '',
      v => mutate(() => { if (v) pg.master = v; else delete pg.master; }, null, { rebuild: true })) : null,
    masters.length ? h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { class: 'btn', type: 'button', onclick: () => mutate(() => { for (const p of P.pages) if (!isMaster(p)) p.master = pg.master; }, null, { structure: true, all: true }), disabled: !masterOf(pg) ? true : null }, 'Use on every page')) : null,
    h('p', { class: 'note' }, masters.length ? 'A master’s page numbers, running heads and borders appear under this page’s own things, in its colours.' : 'Shared page numbers, running heads or borders: put them on a page, then choose “Make this a master page” from its ⋯ menu.'),
    masters.length ? null : h('button', { class: 'btn wide', type: 'button', onclick: () => setMaster(pg, true) }, 'Make this page a master'));
}
function pageMenu(i, anchor, x, y) {
  const pg = P.pages[i];
  openMenu([
    { label: 'Rename…', run: () => renamePage(i) },
    { label: 'Duplicate', run: () => duplicatePage(i) },
    { label: 'Save page as layout…', run: () => saveLayoutDialog(P.pages[i]) },
    isMaster(pg) ? { label: 'Make this a normal page', run: () => setMaster(pg, false) } : { label: 'Make this a master page', run: () => setMaster(pg, true) },
    { label: 'Try another layout', run: () => { goPage(i); tryLayout(1); } },
    pg.template != null && PEACH_COPY[pg.template] ? { label: 'Fill with original PEACH copy', run: () => mutate(() => fillCopy(P.pages[i]), null, { structure: true }) } : null,
    '-',
    { label: 'Move up', disabled: i === 0, run: () => movePage(i, i - 1) },
    { label: 'Move down', disabled: i === P.pages.length - 1, run: () => movePage(i, i + 1) },
    '-',
    { label: 'Delete page…', disabled: P.pages.length < 2, run: () => deletePage(i) },
  ], anchor, x, y);
}
function addPageMenu(anchor) {
  openMenu([
    { label: 'Blank page', run: () => addPage(newPage({ w: page().w, h: page().h, palette: clone(page().palette) })) },
    { label: 'From a layout…', run: templatePicker },
    { label: 'Panel grid…', run: panelGridDialog },
    { label: 'Duplicate this page', run: () => duplicatePage(S.pageIdx) },
  ], anchor);
}

/* ───────────────────────── layers panel ───────────────────────── */
let dragLayer = null, renamingLayer = null;
const layersOpen = new Set();  // groups whose pieces are listed (not saved: just how the panel looks)
/* One row of the layers list. Pieces of a group (parent set) are indented and are edited from inside their group. */
function layerRow(e, parent, clip = {}) {
  const eye = h('button', { title: e.hidden ? 'Show' : 'Hide', 'aria-label': e.hidden ? 'Show layer' : 'Hide layer', class: e.hidden ? 'on' : '', html: e.hidden ? ICON.eyeOff : ICON.eye, onclick: ev => { ev.stopPropagation(); mutate(() => { e.hidden = !e.hidden; if (e.hidden) S.sel = S.sel.filter(x => x !== e.id); }); } });
  const lock = h('button', { title: e.locked ? 'Unlock' : 'Lock', 'aria-label': e.locked ? 'Unlock layer' : 'Lock layer', class: e.locked ? 'on' : '', html: e.locked ? ICON.lock : ICON.unlock, onclick: ev => { ev.stopPropagation(); mutate(() => { e.locked = !e.locked; }); } });
  const name = h('span', { class: 'lname' }, clip.clipped ? h('span', { class: 'clipArrow', title: 'Clipped to the layer below (Alt+click to release)', html: I('<path d="M6 4v7h8M11 8l3 3-3 3"/>') }) : null, elementLabel(e));
  const isGroup = e.type === 'group', open = isGroup && layersOpen.has(e.id);
  const twirl = isGroup ? h('button', { class: 'twirl', 'aria-label': open ? 'Hide the pieces of this group' : 'Show the pieces of this group', 'aria-expanded': String(open), html: I('<path d="M7 5l5 5-5 5"/>'), onclick: ev => { ev.stopPropagation(); if (open) layersOpen.delete(e.id); else layersOpen.add(e.id); renderLayers(); } }) : null;
  const selected = S.sel.includes(e.id) && (!parent || S.inGroup === parent.id);
  const row = h('div', { class: 'lrow' + (e.hidden ? ' is-hidden' : '') + (isGroup ? ' grp' : '') + (parent ? ' child' : '') + (clip.clipped ? ' clipped' : '') + (clip.base ? ' clipbase' : ''), draggable: 'true', 'aria-selected': selected ? 'true' : 'false', tabindex: '0' },
    twirl, h('span', { class: 'ico', html: TYPE_ICON[e.type] || ICON.vector }), name, lock, eye);
  row.addEventListener('click', ev => {
    if (ev.altKey) {  // Photoshop's Alt+click between layers: clip this one to the layer below, or let it go
      const arr = parent ? parent.children : page().elements;
      if (e.clip === true || arr.indexOf(e) > 0) mutate(() => { if (e.clip === true) delete e.clip; else e.clip = true; }, null, { rebuild: true });
      return;
    }
    if (parent) {  // a piece of a group: step inside the group and pick it
      const multi = (ev.shiftKey || ev.ctrlKey || ev.metaKey) && S.inGroup === parent.id;
      if (S.inGroup !== parent.id) enterGroup(parent.id, e.id);
      else { S.sel = multi ? (S.sel.includes(e.id) ? S.sel.filter(x => x !== e.id) : [...S.sel, e.id]) : [e.id]; selectionChanged(); }
      return;
    }
    if (S.inGroup) exitGroup();
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey) S.sel = S.sel.includes(e.id) ? S.sel.filter(x => x !== e.id) : [...S.sel, e.id];
    else S.sel = [e.id];
    selectionChanged();
  });
  row.addEventListener('dblclick', () => {
    renamingLayer = e.id;
    const inp = h('input', { value: elementLabel(e), 'aria-label': 'Layer name' });
    name.replaceWith(inp); inp.focus(); inp.select();
    const done = commit => { if (!renamingLayer) return; renamingLayer = null; if (commit && inp.value.trim()) mutate(() => { e.name = inp.value.trim(); }); else renderLayers(); };
    inp.addEventListener('keydown', k => { k.stopPropagation(); if (k.key === 'Enter') done(true); if (k.key === 'Escape') done(false); });
    inp.addEventListener('blur', () => done(true));
  });
  row.addEventListener('contextmenu', ev => {
    ev.preventDefault();
    if (parent) { if (S.inGroup !== parent.id) enterGroup(parent.id, e.id); else if (!S.sel.includes(e.id)) { S.sel = [e.id]; selectionChanged(); } }
    else { if (S.inGroup) exitGroup(); if (!S.sel.includes(e.id)) { S.sel = [e.id]; selectionChanged(); } }
    elementMenu(ev.clientX, ev.clientY);
  });
  // reordering: a layer can be dropped beside its own neighbours (same group, or both on the page), not into another group
  const parentId = parent ? parent.id : null;
  row.addEventListener('dragstart', ev => { dragLayer = { id: e.id, parentId }; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', 'layer'); });
  row.addEventListener('dragover', ev => { if (!dragLayer || dragLayer.parentId !== parentId) return; ev.preventDefault(); const r = row.getBoundingClientRect(); const below = ev.clientY > r.top + r.height / 2; row.classList.toggle('drop-after', below); row.classList.toggle('drop-before', !below); });
  row.addEventListener('dragleave', () => row.classList.remove('drop-after', 'drop-before'));
  row.addEventListener('drop', ev => {
    if (!dragLayer || dragLayer.parentId !== parentId) return; ev.preventDefault();
    const below = row.classList.contains('drop-after'); row.classList.remove('drop-after', 'drop-before');
    const moving = dragLayer.id; dragLayer = null;
    if (moving === e.id) return;
    mutate(() => {
      const arr = parent ? parent.children : page().elements, from = arr.findIndex(x => x.id === moving), [m] = arr.splice(from, 1);
      let to = arr.findIndex(x => x.id === e.id);
      // list is top-first: "below" in the list means lower in the stack
      arr.splice(below ? to : to + 1, 0, m);
    });
  });
  row.addEventListener('dragend', () => { dragLayer = null; });
  return row;
}
/* Clipped layers are indented with an arrow, and the layer they're clipped to has its name underlined, as in Photoshop. */
const clipInfo = (list, i) => ({ clipped: clipBaseIndex(list, i) >= 0, base: list[i].clip !== true && !!list[i + 1] && list[i + 1].clip === true });
function renderLayers() {
  if (renamingLayer) return;
  const list = $('layersList');
  list.replaceChildren();
  const els = page().elements;
  if (!els.length) { list.append(h('div', { class: 'empty' }, 'This page is empty. Use the tools above to add text, images or shapes.')); return; }
  for (let i = els.length - 1; i >= 0; i--) {
    const e = els[i];
    list.append(layerRow(e, null, clipInfo(els, i)));
    if (e.type === 'group' && layersOpen.has(e.id)) for (let j = e.children.length - 1; j >= 0; j--) list.append(layerRow(e.children[j], e, clipInfo(e.children, j)));
  }
}

/* ───────────────────────── inspector helpers ───────────────────────── */
let INS = [];
function syncInspector() { for (const f of INS) f(); }
/* Inspector sections fold up by clicking their heading. What you fold is remembered across elements and sessions
   (localStorage 'folio-sections', by the section's name); `closed` is only how a section starts before you've chosen. */
const secState = (() => { try { return JSON.parse(lsGet('folio-sections') || '{}') || {}; } catch (e) { return {}; } })();
function secC(title, closed, ...kids) {
  const parts = Array.isArray(title) ? title : [title], key = String(parts[0]);
  const folded = key in secState ? !!secState[key] : !!closed;
  const head = h('button', { class: 'isecHead', type: 'button', 'aria-expanded': String(!folded) }, ...parts, h('span', { class: 'chev', html: I('<path d="M7 5l5 5-5 5"/>') }));
  const box = h('div', { class: 'isec' + (folded ? ' folded' : '') }, h('h3', {}, head), ...kids);
  head.addEventListener('click', () => {
    const f = !box.classList.contains('folded');
    box.classList.toggle('folded', f); head.setAttribute('aria-expanded', String(!f));
    secState[key] = f; lsSet('folio-sections', JSON.stringify(secState));
  });
  return box;
}
function sec(title, ...kids) { return secC(title, false, ...kids); }
function fmt(v, d = 2) { return v == null || Number.isNaN(v) ? '' : String(Math.round(v * 10 ** d) / 10 ** d); }
function numField(label, get, set, o = {}) {
  const inp = h('input', { class: 'num', type: 'number', step: o.step || 1, min: o.min, max: o.max, 'aria-label': label, disabled: o.disabled ? true : null });
  const key = o.key || ('n:' + label + ':' + S.sel.join());
  const apply = v => { if (!Number.isFinite(v)) return; if (o.min != null) v = Math.max(o.min, v); if (o.max != null) v = Math.min(o.max, v); mutate(() => set(v), key, o.opts); };
  inp.addEventListener('input', () => apply(parseFloat(inp.value)));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); e.stopPropagation(); });
  const lab = h('span', { class: o.disabled ? '' : 'scrub', title: o.disabled ? '' : 'Drag to adjust' }, label);
  if (!o.disabled) lab.addEventListener('pointerdown', e => {
    e.preventDefault(); lab.setPointerCapture(e.pointerId);
    const x0 = e.clientX, v0 = get() || 0, st = o.scrub || o.step || 1;
    const mv = ev => apply(Math.round((v0 + (ev.clientX - x0) * st * (ev.shiftKey ? 10 : 1)) / (o.step || 1)) * (o.step || 1));
    const up = () => { lab.removeEventListener('pointermove', mv); lab.removeEventListener('pointerup', up); };
    lab.addEventListener('pointermove', mv); lab.addEventListener('pointerup', up);
  });
  const sync = () => { if (document.activeElement !== inp) inp.value = fmt(get(), o.digits ?? 2); };
  INS.push(sync); sync();
  return h('label', { class: 'field' }, lab, inp);
}
function selectField(label, options, get, set, o = {}) {
  const sel = h('select', { class: 'sel', 'aria-label': label });
  for (const op of options) {
    if (op.group) { const g = h('optgroup', { label: op.group }); for (const x of op.items) g.append(h('option', { value: x.value }, x.label)); sel.append(g); }
    else sel.append(h('option', { value: op.value }, op.label));
  }
  sel.addEventListener('change', () => set(sel.value));
  const sync = () => { const v = String(get()); if (![...sel.options].some(x => x.value === v)) sel.append(h('option', { value: v }, o.labelFor ? o.labelFor(v) : v)); sel.value = v; };
  INS.push(sync); sync();
  return h('label', { class: 'field' }, h('span', {}, label), sel);
}
function textField(label, get, set, o = {}) {
  const inp = h('input', { class: 'txt', 'aria-label': label, list: o.list || null });
  inp.addEventListener('input', () => mutate(() => set(inp.value), 't:' + label + S.sel.join(), o.opts));
  inp.addEventListener('keydown', e => e.stopPropagation());
  const sync = () => { if (document.activeElement !== inp) inp.value = get() ?? ''; };
  INS.push(sync); sync();
  return h('label', { class: 'field' }, h('span', {}, label), inp);
}
function checkField(label, get, set, opts) {
  const inp = h('input', { type: 'checkbox' });
  inp.addEventListener('change', () => mutate(() => set(inp.checked), null, opts || { rebuild: true }));
  const sync = () => { inp.checked = !!get(); };
  INS.push(sync); sync();
  return h('label', { class: 'check' }, inp, label);
}
function segField(options, get, set, label) {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label || '' });
  for (const op of options) wrap.append(h('button', { type: 'button', title: op.title, 'aria-label': op.title, 'data-v': op.value, html: op.icon || '', onclick: () => mutate(() => set(op.value), null, op.opts || { rebuild: true }) }, op.icon ? null : op.title));
  const sync = () => { for (const b of wrap.children) b.setAttribute('aria-pressed', String(get()) === b.dataset.v); };
  INS.push(sync); sync();
  return wrap;
}
function colorField(label, get, set, o = {}) {
  const row = h('div', { class: 'colorRow', role: 'group', 'aria-label': label });
  const key = 'c:' + label + S.sel.join();
  const pick = (v, live) => mutate(() => set(v), key);
  const quick = [];
  const addQuick = (v, title, cls = '') => { const b = h('button', { class: 'sw ' + cls, type: 'button', title, 'aria-label': title, 'data-v': v, onclick: () => pick(v) }); quick.push(b); row.append(b); };
  for (const r of ROLES) addQuick('@' + r, ROLE_LABEL[r] + ' (theme)');
  if ((P.swatches || []).length) { row.append(h('span', { class: 'swsep' })); for (const s of P.swatches) addQuick('$' + s.id, s.name, 'proj'); }
  if (o.none) addQuick('none', 'None', 'none');
  const more = h('button', { class: 'sw custom', type: 'button', title: 'More colours…', 'aria-label': 'Open colour picker' });
  more.addEventListener('click', () => openColorPicker(more, { value: get(), title: label, none: o.none, onPick: pick }));
  row.append(more);
  const name = h('span', { class: 'cname' });
  const sync = () => {
    const v = get() || 'none';
    for (const b of quick) { b.setAttribute('aria-pressed', b.dataset.v === v); if (b.dataset.v !== 'none') b.style.background = resolveColor(b.dataset.v, page()); }
    const isCustom = v[0] === '#';
    more.setAttribute('aria-pressed', isCustom);
    more.style.background = isCustom ? v : '';
    more.classList.toggle('filled', isCustom);
    const res = resolveColor(v, page());
    name.textContent = v === 'none' ? 'None' : v[0] === '#' ? res : `${colorLabel(v)} · ${res}`;
  };
  INS.push(sync); sync();
  return h('div', { class: 'field' }, h('span', { class: 'flabel' }, label, name), row);
}
const GRADIENT_DIRECTIONS = [[0, '→', 'Left to right'], [45, '↘', 'Top-left to bottom-right'], [90, '↓', 'Top to bottom'], [135, '↙', 'Top-right to bottom-left'], [180, '←', 'Right to left'], [225, '↖', 'Bottom-right to top-left'], [270, '↑', 'Bottom to top'], [315, '↗', 'Bottom-left to top-right']];
/* A colour field with a Solid / Gradient switch. A gradient runs from this colour to a second one; angle 0 is left to right, 90 top to bottom. */
function paintField(label, get, set, getG, setG, o = {}) {
  const parts = [], grad = getG();
  if (get() !== 'none') parts.push(segField([{ value: 'solid', title: 'Solid' }, { value: 'gradient', title: 'Gradient' }], () => getG() ? 'gradient' : 'solid',
    v => setG(v === 'gradient' ? { to: get() === '@secondary' ? '@headline' : '@secondary', angle: 90 } : null), label + ' type'));
  parts.push(colorField(grad ? 'From' : label, get, set, o));
  if (grad) {
    // the getters tolerate the gradient having just been switched off: the panel is rebuilt a moment later, but syncs can run first
    parts.push(colorField('To', () => (getG() || {}).to, v => { getG().to = v; }));
    parts.push(h('div', { class: 'field' }, h('span', {}, 'Direction'),
      segField(GRADIENT_DIRECTIONS.map(([v, icon, title]) => ({ value: String(v), icon, title, opts: {} })), () => (getG() || {}).angle, v => { getG().angle = +v; }, 'Gradient direction')));
    parts.push(h('div', { class: 'grid2' }, numField('Angle', () => (getG() || {}).angle, v => { getG().angle = v; }, { step: 1 }), h('div')));
  }
  return h('div', { class: 'paintField' }, ...parts);
}
function swatchesSection() {
  const wrap = h('div', { class: 'swList' });
  const draw = () => {
    wrap.replaceChildren();
    for (const s of P.swatches || []) {
      const b = h('button', { class: 'swItem', type: 'button', title: 'Edit ' + s.name }, h('i', { style: { background: s.color } }), h('span', {}, s.name));
      b.addEventListener('click', () => openColorPicker(b, { value: s.color, title: 'Edit swatch', editSwatch: s, allowSwatchRef: false, onPick: v => mutate(() => { s.color = v; }, 'sw:' + s.id, { all: true }), onClose: draw }));
      wrap.append(b);
    }
    const add = h('button', { class: 'swItem add', type: 'button' }, h('i', { html: ICON.plus }), h('span', {}, 'New swatch'));
    add.addEventListener('click', () => { let s; mutate(() => { s = addSwatch(resolveColor('@headline', page())); }, null, { rebuild: true }); showTip('swatches'); requestAnimationFrame(() => { const b = [...document.querySelectorAll('.swItem')].find(x => x.title === 'Edit ' + s.name); if (b) b.click(); }); });
    wrap.append(add);
  };
  draw();
  return sec(['Project swatches', h('small', {}, 'edit once, updates everywhere')], wrap,
    h('p', { class: 'note' }, 'Swatches are named colours for this project. Anything using one changes when you edit the swatch — the theme colours above work the same way.'));
}
function artPaletteSection(assetId, pg) {
  const box = h('div', {});
  const s = sec(['Colours from this image', h('small', {}, '')], box);
  box.append(h('p', { class: 'note', style: { marginTop: 0 } }, 'Reading colours…'));
  extractPalette(assetId).then(cols => {
    box.replaceChildren();
    if (!cols.length) { box.append(h('p', { class: 'note' }, 'No colours found.')); return; }
    box.append(h('div', { class: 'artChips' }, ...cols.map(c => h('button', { class: 'artChip', title: `${c.hex} · ${Math.round(c.share * 100)}% of the image`, style: { background: c.hex, flex: Math.max(.6, c.share * 6) }, onclick: e => { navigator.clipboard && navigator.clipboard.writeText(c.hex).catch(() => { }); toast('Copied ' + c.hex); } }))));
    const apply = dark => { const pal = paletteFromColors(cols, dark); mutate(() => { pg.palette = pal; pg.ownColors = true; }, null, { all: true, rebuild: true }); toast(`Page colours set from the image (${dark ? 'dark' : 'light'}) — Undo to go back`); };
    box.append(h('div', { class: 'row', style: { marginTop: '10px' } },
      h('button', { class: 'btn', onclick: () => apply(false) }, 'Use as light page'),
      h('button', { class: 'btn', onclick: () => apply(true) }, 'Use as dark page')),
      h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { class: 'btn', onclick: () => { mutate(() => { cols.forEach((c, i) => addSwatch(c.hex, `Art ${i + 1}`)); }, null, { rebuild: true }); toast(`Added ${cols.length} swatches`); showTip('swatches'); } }, 'Add all as swatches')),
      h('p', { class: 'note' }, 'Page colours map the image onto paper, ink, headline, accent and tint, adjusted so text stays readable. Click a chip to copy its hex.'));
  }).catch(() => { box.replaceChildren(h('p', { class: 'note' }, 'Couldn’t read this image’s colours.')); });
  return s;
}
function fontOptions() {
  const th = theme();
  const roles = FONT_ROLES.map(r => ({ value: '@' + r, label: `${FONT_ROLE_LABEL[r]} — ${th.fonts[r]}` }));
  const up = [...uploadedFamilies()].sort().map(f => ({ value: f, label: f }));
  const groups = [{ group: 'Theme fonts', items: roles }, { group: 'Folio fonts', items: BUNDLED_FAMILIES.map(f => ({ value: f, label: f })) }];
  if (up.length) groups.push({ group: 'Uploaded', items: up });
  groups.push({ group: 'Common', items: COMMON_FONTS.map(f => ({ value: f, label: f })) });
  groups.push({ group: 'More', items: [{ value: '__other', label: 'Another installed font…' }] });
  return groups;
}

/* ───────────────────────── inspector ───────────────────────── */
function buildInspector() {
  INS = [];
  const root = $('inspector');
  root.replaceChildren();
  if (S.preview) { root.append(h('div', { class: 'empty' }, 'Preview shows the page exactly as it exports — no placeholders or empty frames. Turn Preview off to keep editing.')); return; }
  const els = selEls();
  if (!els.length) return pageInspector(root);
  if (els.length > 1) return multiInspector(root, els);
  elementInspector(root, els[0]);
}
function arrangeButtons(multi) {
  const b = (icon, title, fn) => h('button', { class: 'ibtn', title, 'aria-label': title, html: icon, onclick: fn });
  const row1 = h('div', { class: 'row' },
    b(ICON.alignL, multi ? 'Align left edges' : 'Align to page left', () => align('l')), b(ICON.alignCH, multi ? 'Align centres' : 'Centre on page', () => align('ch')), b(ICON.alignR, multi ? 'Align right edges' : 'Align to page right', () => align('r')),
    b(ICON.alignT, multi ? 'Align tops' : 'Align to page top', () => align('t')), b(ICON.alignCV, multi ? 'Align middles' : 'Centre vertically on page', () => align('cv')), b(ICON.alignB, multi ? 'Align bottoms' : 'Align to page bottom', () => align('b')));
  if (multi) row1.append(b(ICON.distH, 'Distribute horizontally', () => distribute('h')), b(ICON.distV, 'Distribute vertically', () => distribute('v')));
  const row2 = h('div', { class: 'row' },
    b(ICON.front, 'Bring to front (Ctrl+Shift+])', () => reorder('front')), b(ICON.forward, 'Bring forward (Ctrl+])', () => reorder('forward')),
    b(ICON.backward, 'Send backward (Ctrl+[)', () => reorder('backward')), b(ICON.back, 'Send to back (Ctrl+Shift+[)', () => reorder('back')),
    h('span', { class: 'spacer', style: { flex: 1 } }),
    b(ICON.copy, 'Duplicate (Ctrl+D)', () => duplicateSelection()), b(ICON.trash, 'Delete (Del)', deleteSelection));
  if (!selEls().some(canFlip)) return [row1, row2];
  const row3 = h('div', { class: 'row' }, b(ICON.flipH, 'Flip horizontal', () => flipSelection('x')), b(ICON.flipV, 'Flip vertical', () => flipSelection('y')),
    h('span', { class: 'note', style: { margin: '0 0 0 6px', alignSelf: 'center' } }, 'Flip'));
  return [row1, row2, row3];
}
/* ── path shapes ── */
const pathLabel = kind => (PATH_KINDS.find(k => k[0] === kind) || [])[1] || 'Shape';
function pathIcon(kind) { return I(`<path d="${pathData({ kind, w: 16, h: 16 })}" transform="translate(2 2)"/>`); }
const PATH_START = { star: [700, 700], burst: [800, 800], triangle: [800, 700], arrow: [1000, 500], ribbon: [1200, 300], bubble: [1000, 700] };  // for a 2400-wide page
function addPathShape(kind) {
  const pg = page(), f = pg.w / 2400, w = Math.round(PATH_START[kind][0] * f), hh = Math.round(PATH_START[kind][1] * f);
  const el = { id: uid(), type: 'path', kind, name: pathLabel(kind), x: Math.round((pg.w - w) / 2), y: Math.round((pg.h - hh) / 2), w, h: hh, rot: 0, fill: '@secondary', stroke: 'none', strokeW: 0 };
  mutate(() => { pg.elements.push(el); S.sel = [el.id]; });
}
function pathInspector(root, el) {
  const params = PATH_PARAMS[el.kind] || [], rows = [];
  const fields = params.map(([key, label, def, lo, hi, sc]) => numField(label, () => (el[key] ?? def) * sc, v => { el[key] = v / sc; }, { min: lo * sc, max: hi * sc }));
  for (let i = 0; i < fields.length; i += 2) rows.push(h('div', { class: 'grid2' }, fields[i], fields[i + 1] || h('div')));
  root.append(sec('Shape',
    selectField('Shape', PATH_KINDS.map(([value, label]) => ({ value, label })), () => el.kind, v => mutate(() => {
      const keep = new Set(PATH_PARAMS[v].map(q => q[0]));
      for (const q of Object.values(PATH_PARAMS).flat()) if (!keep.has(q[0])) delete el[q[0]];  // settings that belonged to the old kind
      if (el.name === pathLabel(el.kind)) el.name = pathLabel(v);
      el.kind = v;
    }, null, { rebuild: true })),
    ...rows));
}
function pageInspector(root) {
  const pg = page();
  const name = h('input', { 'aria-label': 'Page name' });
  name.value = pg.name;
  name.addEventListener('input', () => mutate(() => { pg.name = name.value; const c = document.querySelector(`.pcard[data-id="${pg.id}"] .pname`); if (c) c.textContent = name.value; }, 'pname'));
  name.addEventListener('keydown', e => e.stopPropagation());
  root.append(h('div', { class: 'ititle' }, h('span', { class: 'ico', html: ICON.page }), name));
  const presets = [['2400x3200', '8 × 10⅔ in portrait'], ['2550x3300', 'US Letter'], ['2480x3508', 'A4'], ['2400x2400', 'Square'], ['3300x5100', 'Tabloid'], ['1080x1350', 'Social portrait (px)']];
  const cur = `${pg.w}x${pg.h}`;
  const opts = presets.map(([v, l]) => ({ value: v, label: l }));
  if (!presets.some(p => p[0] === cur)) opts.push({ value: cur, label: 'Custom' });
  root.append(sec('Page size',
    selectField('Preset', opts, () => `${pg.w}x${pg.h}`, v => { const [w, hh] = v.split('x').map(Number); mutate(() => { pg.w = w; pg.h = hh; }, null, { rebuild: true }); requestAnimationFrame(zoomFit); }),
    h('div', { class: 'grid2' }, numField('Width', () => pg.w, v => { pg.w = Math.round(v); }, { min: 100, max: 12000, opts: { rebuild: false } }), numField('Height', () => pg.h, v => { pg.h = Math.round(v); }, { min: 100, max: 12000 })),
    h('p', { class: 'note' }, `At ${P.dpi || 300} ppi this page prints at ${fmt(pg.w / (P.dpi || 300), 2)} × ${fmt(pg.h / (P.dpi || 300), 2)} in. Elements keep their positions when you resize.`)));
  const dpi = P.dpi || 300, inch = v => `${fmt(v / dpi, 3)} in`;
  const note = h('p', { class: 'note' });
  const putNote = () => { note.textContent = `Margin ${(pg.margin || 0) ? inch(pg.margin) : 'off'}; bleed ${bleedOf(pg) ? inch(bleedOf(pg)) : 'off'}. Bleed is the strip around the page that’s trimmed off after printing: let pictures and colour run into it, and keep what matters inside the margin. The page size already includes the bleed; Export can trim it off for screens.`; };
  INS.push(putNote); putNote();
  const setBoth = (key, v) => mutate(() => { pg[key] = v; }, null, { rebuild: true });
  root.append(sec('Margins & bleed',
    h('div', { class: 'grid2' }, numField('Margin', () => pg.margin || 0, v => { pg.margin = Math.max(0, v); }, { min: 0, step: 5, digits: 1 }), numField('Bleed', () => pg.bleed || 0, v => { pg.bleed = Math.max(0, v); }, { min: 0, step: 5, digits: 1 })),
    h('div', { class: 'grid2', style: { marginTop: '8px' } }, numField('Gutter', () => pageGutter(pg), v => { pg.gutter = Math.max(0, v); }, { min: 0, step: 4, digits: 1 }), h('div', { class: 'note', style: { alignSelf: 'end', margin: 0 } }, 'Between comic panels')),
    h('div', { class: 'row', style: { marginTop: '8px' } }, h('span', { class: 'flab', style: { width: '44px' } }, 'Margin'),
      ...[['None', 0], ['½ in', dpi / 2], ['¾ in', dpi * .75]].map(([l, v]) => h('button', { class: 'btn', type: 'button', onclick: () => setBoth('margin', r2(v)) }, l))),
    h('div', { class: 'row', style: { marginTop: '4px' } }, h('span', { class: 'flab', style: { width: '44px' } }, 'Bleed'),
      ...[['None', 0], ['⅛ in', dpi / 8], ['¼ in', dpi / 4]].map(([l, v]) => h('button', { class: 'btn', type: 'button', onclick: () => setBoth('bleed', r2(v)) }, l))),
    note));
  root.append(sec('Background',
    paintField('Paper color', () => pg.bg, v => { pg.bg = v; }, () => pg.gradient, v => { pg.gradient = v; }),
    checkField('Paper grain', () => pg.grain, v => { pg.grain = v; }),
    pg.grain ? h('label', { class: 'field' }, h('span', {}, 'Grain strength'), rangeInput(() => pg.grainOpacity ?? 1, v => { pg.grainOpacity = v; }, 0, 1, .05, 'grain')) : null));
  root.append(masterSection(pg));
  root.append(sec('Layout',
    h('div', { class: 'row tryRow' }, h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Previous layout', title: 'Previous layout', html: I('<path d="M12 5l-5 5 5 5"/>'), onclick: () => tryLayout(-1) }),
      h('button', { class: 'btn', type: 'button', style: { flex: 1 }, onclick: () => tryLayout(1) }, 'Try another layout'),
      h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Next layout', title: 'Next layout', html: I('<path d="M8 5l5 5-5 5"/>'), onclick: () => tryLayout(1) })),
    h('p', { class: 'note', style: { marginTop: '4px' } }, 'Your words and pictures move into each layout this size. Ctrl+Z goes back to your page.'),
    h('button', { class: 'btn wide', type: 'button', style: { marginTop: '6px' }, onclick: panelGridDialog }, 'Panel grid…'),
    h('button', { class: 'btn wide', type: 'button', style: { marginTop: '6px' }, onclick: () => saveLayoutDialog(pg) }, 'Save page as layout…'),
    h('p', { class: 'note' }, 'Keeps this page’s design, without your pictures, to start new pages from. It appears under Your layouts when you add a page.')));
  root.append(sec('Add a shape',
    h('div', { class: 'row' }, ...PATH_KINDS.map(([kind, label]) => h('button', { class: 'ibtn', type: 'button', title: label, 'aria-label': 'Add ' + label.toLowerCase(), html: pathIcon(kind), onclick: () => addPathShape(kind) }))),
    h('p', { class: 'note' }, 'Adds the shape to the middle of this page. Select it to change its settings, colours and size.')));
  const th = theme();
  const own = pageUsesOwnColors(pg);
  const pal = h('div', { class: 'palette' });
  for (const r of ROLES) {
    const b = h('button', { class: 'palChip', type: 'button', title: `Edit ${ROLE_LABEL[r]}`, disabled: own ? null : true });
    const sw = h('i'); b.append(sw);
    INS.push(() => { sw.style.background = roleColor(r, pg); });
    sw.style.background = roleColor(r, pg);
    b.addEventListener('click', () => openColorPicker(b, { value: roleColor(r, pg), title: `${ROLE_LABEL[r]} on this page`, allowSwatchRef: false, onPick: v => mutate(() => { if (!pg.ownColors && th.colors) { pg.palette = Object.fromEntries(ROLES.map(x => [x, roleColor(x, pg)])); pg.ownColors = true; } pg.palette[r] = v; }, 'pal:' + r, { all: true }) }));
    pal.append(h('label', {}, b, ROLE_LABEL[r]));
  }
  const parts = [pal];
  if (th.colors) parts.unshift(segField([{ value: 'theme', title: 'Follow theme' }, { value: 'own', title: 'This page only' }], () => pg.ownColors ? 'own' : 'theme', v => {
    if (v === 'own' && !pg.ownColors) pg.palette = Object.fromEntries(ROLES.map(x => [x, roleColor(x, pg)]));
    pg.ownColors = v === 'own';
  }, 'Page colours'), h('div', { style: { height: '10px' } }));
  parts.push(h('p', { class: 'note' }, th.colors
    ? (own ? 'This page uses its own colours. Switch back to follow the theme again.' : `Colours come from the “${th.label}” theme. Choose “This page only” to give this page its own.`)
    : 'This theme uses each page’s own colours. Everything set to a theme colour on this page follows these.'));
  root.append(sec('Page colours', ...parts));
  root.append(swatchesSection());
  if (pg.template != null && PEACH_COPY[pg.template]) {
    root.append(sec('PEACH template',
      h('p', { class: 'note', style: { marginTop: 0 } }, `Built from template ${pad2(pg.template + 1)}.`),
      h('button', { class: 'btn wide', onclick: () => mutate(() => fillCopy(pg), null, { structure: true }) }, 'Fill with original PEACH copy'),
      h('p', { class: 'note' }, 'Replaces this page’s headline, profile and featured copy with the supplied text. Undo restores your version.')));
  }
  root.append(secC('Text tokens', true, h('p', { class: 'note', style: { marginTop: 0 }, html: 'Type <code>{page}</code> in any text for the page number, <code>{pages}</code> for the page count, <code>{title}</code> for this page’s name, or <code>{project}</code> for the project name.' })));
}
function rangeInput(get, set, min, max, step, key) {
  const r = h('input', { type: 'range', min, max, step });
  r.addEventListener('input', () => mutate(() => set(+r.value), 'r:' + key + S.sel.join()));
  INS.push(() => { r.value = get(); });
  r.value = get();
  return r;
}
function multiInspector(root, els) {
  root.append(h('div', { class: 'ititle' }, h('span', { class: 'ico', html: ICON.select }), h('b', {}, `${els.length} elements selected`)));
  root.append(sec('Arrange', ...arrangeButtons(true)));
  root.append(sec('Visibility',
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => toggleFlag('hidden') }, 'Hide'),
      h('button', { class: 'btn', onclick: () => toggleFlag('locked') }, els.every(e => e.locked) ? 'Unlock' : 'Lock')),
    h('label', { class: 'field', style: { marginTop: '10px' } }, h('span', {}, 'Opacity'), rangeInput(() => els[0].opacity ?? 1, v => { for (const e of els) e.opacity = v; }, 0, 1, .01, 'op')),
    ...blendFields(els)));
}
/* Text styles: choose one (the text takes its look), make one from this text, and when this text differs from its style, update the
   style (every text using it follows) or put this one back. The buttons and note follow edits without rebuilding the panel. */
function textStyleSection(el) {
  const st = () => textStyleById(el.tstyle), styles = P.textStyles || [];
  const pick = selectField('Text style', [{ value: '', label: 'None' }, ...styles.map(s => ({ value: s.id, label: s.name }))], () => st() ? st().id : '',
    v => mutate(() => { const s = textStyleById(v); if (s) applyTextStyle(el, s); else delete el.tstyle; }, null, { rebuild: true }));
  const make = h('button', { class: 'btn', type: 'button', onclick: async () => {
    const name = await promptDialog('New text style', 'Name it for what it’s for (Headline, Caption…)', el.name && el.name !== 'Text' ? el.name : '');
    if (!name || !name.trim()) return;
    mutate(() => { const s = { id: uid('ts'), name: name.trim(), props: styleProps(el) }; P.textStyles = [...(P.textStyles || []), s]; el.tstyle = s.id; }, null, { rebuild: true });
    toast(`Text style “${name.trim()}” made`);
  } }, 'New style…');
  const upd = h('button', { class: 'btn', type: 'button', onclick: () => { const s = st(), n = updateTextStyleFrom(el); toast(`“${s.name}” updated: ${n} text${n === 1 ? '' : 's'} changed`); } }, 'Update style');
  const reset = h('button', { class: 'btn', type: 'button', onclick: () => mutate(() => applyTextStyle(el, st()), null, { rebuild: true }) }, 'Reset to style');
  const del = h('button', { class: 'btn', type: 'button', onclick: () => { const s = st(); mutate(() => { P.textStyles = (P.textStyles || []).filter(x => x !== s); for (const e of textsUsingStyle(s.id)) delete e.tstyle; }, null, { rebuild: true }); toast(`Style “${s.name}” deleted; its texts keep their look`); } }, 'Delete style');
  const note = h('p', { class: 'note', style: { margin: '6px 0 0' } });
  const sync = () => {
    const s = st(), over = s && styleDiffers(el, s), n = s ? textsUsingStyle(s.id).length : 0;
    upd.hidden = reset.hidden = !over; del.hidden = !s;
    upd.textContent = s ? `Update “${s.name}”` : 'Update style';
    note.textContent = !s ? 'Make a style from this text to reuse its look, then change every text that uses it at once.'
      : over ? `This text differs from “${s.name}”. Update the style to change all ${n} text${n === 1 ? '' : 's'} using it, or reset this one.`
      : `${n} text${n === 1 ? ' uses' : 's use'} this style. Change one, then Update, to change them all.`;
  };
  INS.push(sync); sync();
  return sec('Text style', pick, h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '6px', marginTop: '6px' } }, make, upd, reset, del), note);
}
/* A texture's settings: only those its kind uses (TEXTURE_PARAMS), plus the colour, spacing and size every kind has. */
function textureInspector(root, el) {
  const uses = k => (TEXTURE_PARAMS[el.kind] || []).includes(k);
  const sizeName = { dots: 'Dot size %', halftone: 'Darkest end %', lines: 'Line weight %', cross: 'Line weight %', speed: 'Line width %', streaks: 'Line width %', grain: 'Amount %', mottle: 'Strength %', torn: 'Tear depth %' }[el.kind] || 'Size %';
  const spName = { speed: 'Spacing (fewer lines when larger)', grain: 'Grain size', mottle: 'Blotch size', torn: 'Tooth size' }[el.kind] || 'Spacing';
  root.append(sec('Texture',
    selectField('Kind', TEXTURE_KINDS.map(([value, label]) => ({ value, label })), () => el.kind, v => mutate(() => { el.kind = v; }, null, { rebuild: true })),
    colorField('Colour', () => el.color, v => { el.color = v; }),
    h('div', { class: 'grid2' }, numField(spName, () => el.spacing, v => { el.spacing = v; }, { min: 2, max: 2000 }), numField(sizeName, () => Math.round((el.size ?? .5) * 100), v => { el.size = v / 100; }, { min: 2, max: 100 })),
    uses('angle') || uses('inner') ? h('div', { class: 'grid2' }, uses('angle') ? numField('Angle', () => el.angle || 0, v => { el.angle = v; }, { step: 1 }) : h('div'), uses('inner') ? numField('Clear centre %', () => Math.round((el.inner ?? .35) * 100), v => { el.inner = v / 100; }, { min: 0, max: 95 }) : h('div')) : null,
    uses('focus') ? h('div', { class: 'grid2' }, numField('Focus across %', () => Math.round((el.fx ?? .5) * 100), v => { el.fx = v / 100; }, { min: 0, max: 100 }), numField('Focus down %', () => Math.round((el.fy ?? .5) * 100), v => { el.fy = v / 100; }, { min: 0, max: 100 })) : null,
    uses('seed') ? h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => mutate(() => { el.seed = Math.floor(Math.random() * 99999) + 1; }) }, 'Shuffle')) : null,
    h('div', { class: 'grid2' }, numField('Fade out %', () => Math.round((el.fade || 0) * 100), v => { if (v > 0) el.fade = v / 100; else delete el.fade; }, { min: 0, max: 100, opts: { rebuild: true } }),
      el.fade ? numField('Fade towards (angle)', () => Number.isFinite(+el.fadeAngle) ? +el.fadeAngle : 90, v => { el.fadeAngle = v; }) : h('div')),
    h('p', { class: 'note' }, 'Tip: clip a texture into a shape or a picture (Ctrl+Alt+G), or set its Blend mode to Multiply for a printed look.')));
}
/* Drop shadow and outline for anything but text (text has its own, under Effects). Sizes start in proportion to the page. */
function fxSection(el) {
  const f = page().w / 2400, sh = () => el.shadow || {}, ol = () => el.outline || {};   // (either can be taken away under the panel's feet, by undo)
  return sec('Shadow & outline',
    checkField('Drop shadow', () => !!el.shadow, v => { if (v) el.shadow = { dx: r2(14 * f), dy: r2(18 * f), blur: r2(28 * f), color: '@key', opacity: .35 }; else delete el.shadow; }),
    el.shadow ? h('div', { class: 'grid3' }, numField('Offset X', () => sh().dx, v => { sh().dx = v; }), numField('Offset Y', () => sh().dy, v => { sh().dy = v; }), numField('Blur', () => sh().blur, v => { sh().blur = v; }, { min: 0 })) : null,
    el.shadow ? colorField('Shadow colour', () => sh().color, v => { sh().color = v; }) : null,
    el.shadow ? h('label', { class: 'field' }, h('span', {}, 'Shadow opacity'), rangeInput(() => sh().opacity ?? 0, v => { sh().opacity = v; }, 0, 1, .01, 'shop')) : null,
    checkField('Outline', () => !!el.outline, v => { if (v) el.outline = { color: '@paper', width: r2(18 * f) }; else delete el.outline; }),
    el.outline ? h('div', { class: 'grid2' }, numField('Outline width', () => ol().width, v => { ol().width = v; }, { min: 0 }), h('div')) : null,
    el.outline ? colorField('Outline colour', () => ol().color, v => { ol().color = v; }) : null,
    el.outline || el.shadow ? null : h('p', { class: 'note' }, 'The outline follows what’s drawn: round a cut-out picture it makes a sticker.'));
}
/* Blend mode and clipping mask, under Opacity (Photoshop's names and order). The clip control is a tick for one element; for several,
   a button that puts them all inside one of them (clipSelection). */
const BLEND_OPTIONS = [['Normal', ['normal']], ['Darken', ['multiply', 'darken', 'color-burn']], ['Lighten', ['screen', 'lighten', 'color-dodge']],
  ['Contrast', ['overlay', 'soft-light', 'hard-light']], ['Inversion', ['difference', 'exclusion']], ['Colour', ['hue', 'saturation', 'color', 'luminosity']]]
  .map(([group, ids]) => ({ group, items: ids.map(v => ({ value: v, label: BLEND_MODES.find(b => b[0] === v)[1] })) }));
function blendFields(els) {
  const out = [selectField('Blend mode', BLEND_OPTIONS, () => els.every(e => (blendOf(e) || 'normal') === (blendOf(els[0]) || 'normal')) ? blendOf(els[0]) || 'normal' : 'mixed',
    v => { if (v === 'mixed') return; mutate(() => { for (const e of els) { if (v === 'normal') delete e.blend; else e.blend = v; } }); }, { labelFor: () => 'Mixed' })];
  const st = clipState();
  if (els.length > 1) {
    if (st) out.push(h('div', { class: 'row' }, h('button', { class: 'btn', title: 'Ctrl+Alt+G', onclick: clipSelection }, st === 'release' ? 'Release clipping mask' : 'Clip into one shape')));
    return out;
  }
  const el = els[0], pg = page(), g = S.inGroup && pg.elements.find(e => e.id === S.inGroup), arr = g ? g.children : pg.elements, i = arr.findIndex(e => e.id === el.id), bi = clipBaseIndex(arr, i);
  if (i > 0) out.push(checkField('Clip to the layer below', () => el.clip === true, v => { if (v) el.clip = true; else delete el.clip; }));
  if (bi >= 0) out.push(h('p', { class: 'note' }, `Shows only inside ${elementLabel(arr[bi])}. Ctrl+Alt+G releases it.`));
  return out;
}
function groupInspector(root, el) {
  root.append(sec('Group',
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => enterGroup(el.id) }, 'Edit inside'), h('button', { class: 'btn', onclick: ungroupSelection }, 'Ungroup')),
    h('p', { class: 'note' }, `${el.children.length} piece${el.children.length === 1 ? '' : 's'}. Double-click the group to work on what’s inside it. Resizing the group scales everything in it.`)));
}
function elementInspector(root, el) {
  if (S.inGroup) {  // working on a piece of a group: say so, and how to get out
    const g = page().elements.find(x => x.id === S.inGroup);
    root.append(h('div', { class: 'inGroup' }, h('span', {}, 'Inside ', h('b', {}, g ? elementLabel(g) : 'a group')), h('button', { class: 'btn', onclick: exitGroup }, 'Done')));
  }
  const name = h('input', { 'aria-label': 'Element name' });
  name.value = elementLabel(el);
  name.addEventListener('input', () => mutate(() => { el.name = name.value; }, 'ename:' + el.id));
  name.addEventListener('keydown', e => e.stopPropagation());
  root.append(h('div', { class: 'ititle' }, h('span', { class: 'ico', html: TYPE_ICON[el.type] || ICON.vector }), name,
    h('button', { class: 'ibtn', title: el.locked ? 'Unlock' : 'Lock', 'aria-label': el.locked ? 'Unlock' : 'Lock', html: el.locked ? ICON.lock : ICON.unlock, onclick: () => mutate(() => { el.locked = !el.locked; }, null, { rebuild: true }) })));
  // What you reach for most comes first, so Position and Arrange follow the element's own controls (text: after the type settings)
  const pos = () => {
    const geo = [h('div', { class: 'grid2' }, numField('X', () => el.x, v => { el.x = v; }), numField('Y', () => el.y, v => { el.y = v; }))];
    if (el.type === 'line') geo.push(h('div', { class: 'grid2' }, numField('Length', () => el.w, v => { el.w = v; }, { min: 1 }), numField('Rotation', () => el.rot, v => { el.rot = v; }, { step: .5, digits: 2 })));
    else if (el.type === 'text') geo.push(h('div', { class: 'grid2' }, numField('Width', () => el.w, v => { el.w = v; }, { min: 10 }), numField('Rotation', () => el.rot, v => { el.rot = v; }, { step: .5 })));
    else {
      geo.push(h('div', { class: 'grid2' }, numField('Width', () => el.w, v => { el.w = v; }, { min: 1 }), numField('Height', () => el.h, v => { el.h = v; }, { min: 1 })));
      geo.push(h('div', { class: 'grid2' }, numField('Rotation', () => el.rot, v => { el.rot = v; }, { step: .5 }), h('div')));
    }
    geo.push(h('label', { class: 'field' }, h('span', {}, 'Opacity'), rangeInput(() => el.opacity ?? 1, v => { el.opacity = v; }, 0, 1, .01, 'op')));
    geo.push(...blendFields([el]));
    if (el.type !== 'text') root.append(fxSection(el));
    root.append(sec('Position', ...geo), sec('Arrange', ...arrangeButtons(false)));
  };
  if (el.type === 'group') { groupInspector(root, el); pos(); }
  if (el.type === 'text') textInspector(root, el, pos);
  if (el.type === 'image') imageInspector(root, el, pos);
  if (el.type === 'path') pathInspector(root, el);
  if (el.type === 'texture') { textureInspector(root, el); pos(); }
  if (el.type === 'rect' || el.type === 'ellipse' || el.type === 'path') { root.append(sec('Fill & stroke',
    paintField('Fill', () => el.fill, v => { el.fill = v; }, () => el.gradient, v => { el.gradient = v; }, { none: true }),
    colorField('Stroke', () => el.stroke, v => { el.stroke = v; }, { none: true }),
    h('div', { class: 'grid2' }, numField('Stroke width', () => el.strokeW, v => { el.strokeW = v; }, { min: 0, step: .5 }), el.type === 'rect' ? numField('Corner radius', () => el.radius, v => { el.radius = v; }, { min: 0 }) : h('div')))); pos(); }
  if (el.type === 'line') { root.append(sec('Stroke',
    colorField('Color', () => el.stroke, v => { el.stroke = v; }),
    h('div', { class: 'grid2' }, numField('Width', () => el.strokeW, v => { el.strokeW = v; }, { min: .5, step: .5 }), h('div')),
    checkField('Dashed', () => el.dash, v => { el.dash = v; }))); pos(); }
  if (el.type === 'vector') {
    const sym = P.symbols[el.symbol];
    root.append(sec('Vector',
      sym && sym.palette ? checkField('Follow theme and page colors', () => el.themed !== false, v => { el.themed = v; }) : h('p', { class: 'note', style: { marginTop: 0 } }, 'Imported vector — keeps its own colors.'),
      h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'btn', onclick: () => splitVector(el), html: ICON.split + ' Split into pieces' }),
        h('button', { class: 'btn', onclick: () => mutate(() => { el.h = r2(el.w * el.bh / el.bw); }) }, 'Restore proportions')),
      h('p', { class: 'note' }, 'Split breaks a group into separately movable pieces. Drag a corner to scale; hold Shift to stretch.')));
    pos();
  }
}
function textInspector(root, el, pos) {
  const ta = h('textarea', { class: 'txt', rows: 6, 'aria-label': 'Text', spellcheck: 'true' });
  ta.addEventListener('input', () => mutate(() => { el.text = ta.value; }, 'text:' + el.id));
  ta.addEventListener('keydown', e => { emphasisKey(e, ta); e.stopPropagation(); });
  INS.push(() => { if (document.activeElement !== ta) ta.value = el.text || ''; });
  ta.value = el.text || '';
  ta.placeholder = el.placeholder || '';
  root.append(sec(['Text', h('small', {}, 'blank line = new paragraph')], ta, h('p', { class: 'note', style: { margin: '4px 0 0' } }, 'Select words and press Ctrl+B for bold or Ctrl+I for italic. They are written *like this* and _like this_.')));
  root.append(textStyleSection(el));
  const fontSel = selectField('Font', fontOptions(), () => el.font, async v => {
    if (v === '__other') {
      const f = await promptDialog('Use an installed font', 'Font family name, exactly as your system lists it', el.font[0] === '@' ? '' : el.font);
      if (f && f.trim()) mutate(() => { el.font = f.trim(); }, null, { rebuild: true }); else syncInspector();
      return;
    }
    mutate(() => { el.font = v; }, null, { rebuild: true });
  }, { labelFor: v => v });
  const status = fontStatus(resolveFont(el.font).family);
  root.append(sec(['Type', h('small', { class: status === 'missing' ? 'st-bad' : '' }, status === 'missing' ? 'font not found' : '')],
    fontSel,
    h('div', { class: 'grid2' },
      selectField('Weight', [100, 200, 300, 400, 500, 600, 700, 800, 900].map(w => ({ value: String(w), label: { 100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' }[w] })), () => String(el.weight || 400), v => mutate(() => { el.weight = +v; })),
      // "Oblique" is no longer offered: a browser draws it exactly as Italic (the font's italic if it has one, otherwise the upright letters slanted),
      // so it looked like a menu that did nothing. Text that already has it (the PEACH pull quotes) keeps it and shows it here.
      selectField('Style', [{ value: 'normal', label: 'Roman' }, { value: 'italic', label: 'Italic' }, ...(el.style === 'oblique' ? [{ value: 'oblique', label: 'Oblique (same as Italic)' }] : [])], () => el.style || 'normal', v => mutate(() => { el.style = v; }))),
    h('div', { class: 'grid2' }, numField('Size', () => el.size, v => { el.size = v; }, { min: 4, step: 1 }), numField('Line spacing', () => el.leading, v => { el.leading = v; }, { min: 4 })),
    h('div', { class: 'grid2' }, numField('Tracking', () => el.tracking, v => { el.tracking = v; }, { step: .5 }), numField('Paragraph gap', () => el.paraSpace, v => { el.paraSpace = v; }, { min: 0 })),
    h('div', { class: 'field' }, h('span', {}, 'Alignment'), segField([
      { value: 'left', title: 'Align left', icon: ICON.tL }, { value: 'center', title: 'Centre', icon: ICON.tC },
      { value: 'right', title: 'Align right', icon: ICON.tR }, { value: 'justify', title: 'Justify', icon: ICON.tJ }], () => el.align, v => { el.align = v; }, 'Alignment')),
    paintField('Color', () => el.color, v => { el.color = v; }, () => el.gradient, v => { el.gradient = v; }),
    h('p', { class: 'note' }, `${fmt(el.size * 72 / (P.dpi || 300), 1)} pt on ${fmt(el.leading * 72 / (P.dpi || 300), 1)} pt at ${P.dpi || 300} ppi.`)));
  pos();
  root.append(sec('Fitting',
    checkField('All caps', () => el.upper, v => { el.upper = v; }),
    checkField('Stretch to fill the box width', () => el.fit, v => { el.fit = v; if (v) showTip('fit'); }),
    el.fit ? h('p', { class: 'note' }, 'Lines don’t wrap; the type is scaled horizontally so the longest line fills the width.')
      : h('div', { class: 'grid2' }, numField('Horizontal scale %', () => (el.scaleX || 1) * 100, v => { el.scaleX = v / 100; }, { min: 10, max: 400 }), h('div')),
    el.fit ? null : h('div', { class: 'grid2' }, numField('Columns', () => el.cols || 1, v => { el.cols = Math.round(v); if (el.cols > 1) showTip('columns'); }, { min: 1, max: 6, opts: { rebuild: true } }), numField('Column gap', () => el.gap, v => { el.gap = v; }, { min: 0, disabled: (el.cols || 1) < 2 })),
    el.fit || el.balloon || (el.cols || 1) > 1 ? null : h('label', { class: 'field' }, h('span', {}, 'Curve (arch up, smile down)'), rangeInput(() => +el.arc || 0, v => { if (Math.abs(v) < 1) delete el.arc; else el.arc = v; }, -100, 100, 1, 'arc')),
    textArc(el) ? h('p', { class: 'note' }, 'Curved text is centred, and drawn without highlight boxes.') : null));
  const bal = el.balloon, bk = bal && balloonKind(bal), tailed = bal && balloonHasTail(bal), geo = bal && bk === 'shout' ? balloonGeo(el, textLayoutFor(el, page())) : null;
  root.append(sec('Balloon',
    selectField('Balloon', [{ value: 'none', label: 'None' }, ...Object.entries(BALLOONS).map(([value, label]) => ({ value, label }))], () => el.balloon ? el.balloon.kind : 'none', v => mutate(() => {
      if (v === 'none') el.balloon = null;
      else if (el.balloon) el.balloon.kind = v;
      else { el.balloon = newBalloon(v, el.size); if (el.align === 'left') el.align = 'center'; }
    }, null, { rebuild: true })),
    bal ? colorField('Fill', () => bal.fill, v => { bal.fill = v; }) : null,
    bal ? colorField('Line color', () => bal.stroke, v => { bal.stroke = v; }) : null,
    bal ? h('div', { class: 'grid3' }, numField('Line', () => bal.strokeW, v => { bal.strokeW = v; }, { min: 0, step: .5 }), numField('Pad X', () => bal.padX, v => { bal.padX = v; }, { min: 0 }), numField('Pad Y', () => bal.padY, v => { bal.padY = v; }, { min: 0 })) : null,
    bal && bk === 'caption' ? h('div', { class: 'grid2' }, numField('Corner radius', () => bal.radius || 0, v => { bal.radius = v; }, { min: 0 }), h('div')) : null,
    bal && bk === 'shout' ? h('div', { class: 'grid2' }, numField('Spikes', () => bal.spikes != null ? bal.spikes : geo.size.spikes, v => { bal.spikes = Math.round(v); }, { min: 6, max: 40 }), numField('Inner radius %', () => (bal.inner != null ? bal.inner : .76) * 100, v => { bal.inner = v / 100; }, { min: 40, max: 95 })) : null,
    bal ? h('p', { class: 'note', style: { margin: '2px 0 8px' } }, 'Drag the orange diamonds on the page to make the balloon bigger or smaller; the words stay as they are.') : null,
    bal && bk !== 'caption' ? checkField('Tail', () => balloonHasTail(bal), v => { if (bk === 'shout') { if (v) bal.tail = true; else delete bal.tail; } else if (v) delete bal.tail; else bal.tail = false; }) : null,
    tailed && (bk === 'speech' || bk === 'whisper' || bk === 'wavy') ? h('div', { class: 'grid2' }, numField('Tail width %', () => (bal.tailW != null ? bal.tailW : 1) * 100, v => { bal.tailW = v / 100; }, { min: 30, max: 300 }), numField('Tail curve %', () => (bal.bend != null ? bal.bend : .16) * 100, v => { bal.bend = v / 100; }, { min: -60, max: 60 })) : null,
    tailed ? h('div', {}, h('p', { class: 'note', style: { margin: '2px 0 8px' } }, 'Drag the orange dot on the page to point the tail. Flip, under Arrange, swings it to the other side.'), h('button', { class: 'btn wide', type: 'button', onclick: () => mutate(() => { delete bal.tx; delete bal.ty; }) }, 'Reset the tail')) : null));
  root.append(sec('Outline',
    checkField('Outline the type', () => !!el.outline, v => { el.outline = v ? { color: el.color === '@key' ? '@paper' : '@key', width: Math.max(2, Math.round(el.size * .06)), only: false } : null; }),
    el.outline ? colorField('Outline color', () => el.outline.color, v => { el.outline.color = v; }) : null,
    el.outline ? h('div', { class: 'grid2' }, numField('Width', () => el.outline.width, v => { el.outline.width = v; }, { min: .5, step: .5 }), h('div')) : null,
    el.outline ? checkField('Outline only (no fill)', () => !!el.outline.only, v => { el.outline.only = v; }) : null));
  root.append(sec('Highlight',
    checkField('Box behind each line', () => !!el.highlight, v => { el.highlight = v ? { color: '@tint', padX: Math.round(el.size * .15), padY: Math.round(el.size * .08), radius: 0 } : null; }),
    el.highlight ? colorField('Box color', () => el.highlight.color, v => { el.highlight.color = v; }) : null,
    el.highlight ? h('div', { class: 'grid3' }, numField('Pad X', () => el.highlight.padX, v => { el.highlight.padX = v; }, { min: 0 }), numField('Pad Y', () => el.highlight.padY, v => { el.highlight.padY = v; }, { min: 0 }), numField('Radius', () => el.highlight.radius, v => { el.highlight.radius = v; }, { min: 0 })) : null));
  root.append(sec('Echo',
    checkField('Offset echo behind the type', () => !!el.shadow, v => { el.shadow = v ? { dx: 6, dy: 6, blur: 0, color: '@secondary', opacity: .25 } : null; }),
    el.shadow ? h('div', { class: 'grid3' }, numField('Offset X', () => el.shadow.dx, v => { el.shadow.dx = v; }, { step: .5 }), numField('Offset Y', () => el.shadow.dy, v => { el.shadow.dy = v; }, { step: .5 }), numField('Opacity', () => el.shadow.opacity, v => { el.shadow.opacity = v; }, { step: .05, min: 0, max: 1 })) : null,
    el.shadow ? h('div', { class: 'grid2' }, numField('Blur', () => el.shadow.blur || 0, v => { el.shadow.blur = v; }, { min: 0, step: 1 }), h('div')) : null,
    el.shadow ? colorField('Echo color', () => el.shadow.color, v => { el.shadow.color = v; }) : null));
}
function imageInspector(root, el, pos) {
  const a = el.asset && assets.get(el.asset);
  const parts = [];
  if (el.studioRequest) root.append(sec('Waiting for Studio', h('p', { class: 'note', style: { marginTop: 0 } }, STUDIO_STEPS.join(' ')),
    h('button', { class: 'btn', type: 'button', onclick: () => cancelPictureRequest(el) }, 'Take back the request')));
  if (a) {
    parts.push(h('img', { class: 'thumbImg', src: a.url, alt: '' }));
    const pn = h('p', { class: 'note', style: { marginTop: 0 } });
    const updP = () => { const d = imageDraw(el), ppi = d ? Math.round(a.w / d.w * (P.dpi || 300)) : 0; pn.replaceChildren(`${a.w} × ${a.h} px · prints at about `, h('b', { class: ppi < 200 ? 'st-bad' : '' }, `${ppi} ppi`), ppi < 200 ? ' — low for print' : ''); };
    INS.push(updP); updP();
    parts.push(pn);
    parts.push(h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => pickImageFor(el.id), html: ICON.upload + ' Replace' }),
      h('button', { class: 'btn', title: 'Reposition and zoom the image inside its frame (double-click)', onclick: () => enterCrop(el.id), html: ICON.crop + ' Crop' }),
      h('button', { class: 'btn danger', onclick: () => mutate(() => { el.asset = null; delete el.flipX; delete el.flipY; S.crop = null; }, null, { rebuild: true }) }, 'Remove')));
    parts.push(h('div', { class: 'field', style: { marginTop: '10px' } }, h('span', {}, 'Fit'), segField([{ value: 'cover', title: 'Fill frame' }, { value: 'contain', title: 'Fit inside' }], () => el.fit, v => { el.fit = v; el.ox = 0; el.oy = 0; }, 'Fit')));
    parts.push(h('div', { class: 'grid2' }, numField('Zoom %', () => (el.zoom || 1) * 100, v => { el.zoom = v / 100; }, { min: 5, max: 1000 }), h('div', { class: 'field' }, h('span', {}, ' '), h('button', { class: 'btn', onclick: () => mutate(() => { el.zoom = 1; el.ox = 0; el.oy = 0; }) }, 'Reset'))));
    parts.push(h('div', { class: 'grid2' }, numField('Shift X', () => el.ox, v => { el.ox = v; }), numField('Shift Y', () => el.oy, v => { el.oy = v; })));
  } else {
    const dz = h('div', { class: 'dropzone', tabindex: '0', role: 'button' }, h('div', { html: ICON.upload, style: { width: '22px', margin: '0 auto 4px' } }), 'Choose an image, or drop one on the frame');
    dz.addEventListener('click', () => pickImageFor(el.id));
    dz.addEventListener('keydown', e => { if (e.key === 'Enter') pickImageFor(el.id); });
    parts.push(dz);
    const fn = h('p', { class: 'note' });
    const upd = () => { fn.textContent = `Frame is ${Math.round(el.w)} × ${Math.round(el.h)} px (ratio ${fmt(el.w / el.h, 3)}). Images are read locally and never uploaded.`; };
    INS.push(upd); upd();
    parts.push(fn);
  }
  root.append(sec('Image', ...parts));
  pos();
  if (a) root.append(sec('Filter',
    selectField('Filter', [{ value: 'none', label: 'None' }, { value: 'mono', label: 'Black & white' }, { value: 'duotone', label: 'Duotone' }], () => el.filter || 'none',
      v => mutate(() => { el.filter = v; if (v === 'duotone' && !el.duo) el.duo = duotoneDefaults(page()); }, null, { rebuild: true })),
    el.filter === 'duotone' ? colorField('Shadows', () => (el.duo || duotoneDefaults(page()))[0], v => { el.duo = [v, (el.duo || duotoneDefaults(page()))[1]]; }) : null,
    el.filter === 'duotone' ? colorField('Highlights', () => (el.duo || duotoneDefaults(page()))[1], v => { el.duo = [(el.duo || duotoneDefaults(page()))[0], v]; }) : null,
    h('div', { class: 'grid2' }, numField('Brightness', () => el.brightness || 0, v => { el.brightness = v; }, { min: -100, max: 100 }), numField('Contrast', () => el.contrast || 0, v => { el.contrast = v; }, { min: -100, max: 100 })),
    el.filter === 'duotone' ? h('p', { class: 'note' }, 'Duotone paints the darkest parts of the picture in the first colour and the lightest in the second. Theme colours follow the theme.') : null));
  if (a) root.append(artPaletteSection(el.asset, page()));
  root.append(sec('Frame',
    checkField('Artwork slot', () => el.isArt, v => { el.isArt = v; }),
    h('p', { class: 'note', style: { marginTop: '4px' } }, 'Artwork slots are cut out of the foreground export, leaving a transparent window for your art.'),
    colorField('Border', () => el.stroke, v => { el.stroke = v; }, { none: true }),
    h('div', { class: 'grid3' }, numField('Border', () => el.strokeW, v => { el.strokeW = v; }, { min: 0, step: .5 }), numField('Matte', () => el.matte, v => { el.matte = v; }, { min: 0 }), numField('Radius', () => el.radius, v => { el.radius = v; }, { min: 0 }))));
  root.append(sec('Panel shape',
    h('div', { class: 'grid2' },
      numField('Lean across %', () => el.lean ? el.lean[0] * 100 : 0, v => leanPanel(el, v / 100, el.lean ? el.lean[1] : 0), { min: -45, max: 45 }),
      numField('Lean down %', () => el.lean ? el.lean[1] * 100 : 0, v => leanPanel(el, el.lean ? el.lean[0] : 0, v / 100), { min: -45, max: 45 })),
    h('p', { class: 'note', style: { margin: '4px 0 8px' } }, 'Lean a panel to give it diagonal edges, then drag the orange dots at its corners on the page to shape it freely. Right-click a panel to split it on a slant.'),
    h('button', { class: 'btn wide', type: 'button', onclick: () => mutate(() => { delete el.poly; delete el.lean; }, null, { rebuild: true }) }, 'Back to a rectangle')));
}

/* ───────────────────────── chrome state ───────────────────────── */
function updateChrome() {
  $('undoBtn').disabled = !HIST.undo.length; $('redoBtn').disabled = !HIST.redo.length;
  $('projectName').textContent = P.name;
  updateFontWarning();
}
let fontWarnKey = '';
function updateFontWarning() {
  const missing = [...familiesInUse().keys()].filter(f => fontStatus(f) === 'missing');
  const key = missing.join('|') + fontEpoch;
  if (key === fontWarnKey) return; fontWarnKey = key;
  $('fontDot').classList.toggle('hidden', !missing.length);
  const w = $('fontWarn'); w.replaceChildren();
  if (missing.length) w.append(h('button', { onclick: fontsDialog, title: `Not found: ${missing.join(', ')}. The preview uses stand-in fonts until you install or add them.` }, h('span', { class: 'dot' }), `${missing.length === 1 ? missing[0] + ' isn’t' : missing.length + ' fonts aren’t'} installed — previewing with stand-ins`));
}
/* One-time tips: a line or two the first time you use crop mode, columns, stretch-to-width or swatches. Each shows once, goes away
   with "Got it" (or when you select something else), and is remembered ('folio-tips'). Help → "Show the tips again" starts over. */
const TIPS = {
  crop: 'Cropping: drag to move the picture inside its frame and scroll to zoom. Press Enter when you’re done.',
  columns: 'Columns: the text fills the first column, then the next, evened out so they end at about the same height. Column gap sets the space between them.',
  fit: 'Stretch to width scales the type sideways so its longest line fills the box. Lines don’t wrap, so press Enter where you want a line to end.',
  swatches: 'Swatches are named colours for this project. Change one and everything using it changes, on every page.',
  balloon: 'Balloons: drag an orange diamond to make the balloon bigger or smaller (the words stay put), and the orange dot to aim its tail.',
  gutter: 'Gutters: drag the gap between two panels to resize both at once. Hold Shift to move the whole line of gutters, and Alt to stop it catching on other gutters.',
};
let tipsSeen = (() => { try { return new Set(JSON.parse(lsGet('folio-tips') || '[]')); } catch (e) { return new Set(); } })();
function hideTip() { const t = $('tip'); if (t) t.remove(); }
function showTip(id) {
  if (tipsSeen.has(id) || !TIPS[id]) return;
  tipsSeen.add(id); lsSet('folio-tips', JSON.stringify([...tipsSeen]));
  hideTip();
  $('board').append(h('div', { id: 'tip', role: 'status', 'data-tip': id }, h('span', {}, TIPS[id]), h('button', { class: 'btn', type: 'button', onclick: hideTip }, 'Got it')));
}
function resetTips() { tipsSeen = new Set(); lsSet('folio-tips', '[]'); lsSet('folio-frame-hint', '0'); hideTip(); toast('The tips will show again as you go'); }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); }
