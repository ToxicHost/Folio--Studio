/* ───────────────────────── menus ───────────────────────── */
let openMenuEl = null;
function closeMenus() { if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; } }
function openMenu(items, anchor, x, y) {
  closeMenus();
  const m = h('div', { class: 'menu-pop', role: 'menu' });
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { m.append(h('hr')); continue; }
    if (it.head) { m.append(h('div', { class: 'mhead' }, it.head)); continue; }
    m.append(h('button', { role: it.checked != null ? 'menuitemradio' : 'menuitem', 'aria-checked': it.checked != null ? String(!!it.checked) : null, disabled: it.disabled ? true : null, onclick: () => { closeMenus(); it.run && it.run(); } }, h('span', {}, it.label), it.kbd ? h('kbd', {}, it.kbd) : null));
  }
  document.body.append(m);
  const r = anchor ? anchor.getBoundingClientRect() : { left: x, bottom: y, top: y };
  const mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = clamp(r.left, 6, innerWidth - mw - 6) + 'px';
  m.style.top = (r.bottom + 4 + mh > innerHeight ? Math.max(6, r.top - mh - 4) : r.bottom + 4) + 'px';
  openMenuEl = m;
  const first = m.querySelector('button:not([disabled])'); if (first) first.focus();
  m.addEventListener('keydown', e => {
    const bs = [...m.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); closeMenus(); }
    e.stopPropagation();
  });
}
document.addEventListener('pointerdown', e => { if (openMenuEl && !openMenuEl.contains(e.target)) closeMenus(); }, true);
function elementMenu(x, y) {
  const els = selEls(), one = els.length === 1 ? els[0] : null;
  openMenu([
    one && one.type === 'text' ? { label: 'Edit text', run: () => openQuickEdit(one.id) } : null,
    one && one.type === 'image' ? { label: one.asset ? 'Replace image…' : 'Choose image…', run: () => pickImageFor(one.id) } : null,
    one && one.type === 'image' && one.asset ? { label: 'Adjust crop', run: () => enterCrop(one.id) } : null,
    one && one.type === 'image' && page().elements.some(e => e.id === one.id) ? { label: 'Split panel side by side', run: () => splitPanel(one, 'across') } : null,
    one && one.type === 'image' && page().elements.some(e => e.id === one.id) ? { label: 'Split panel top and bottom', run: () => splitPanel(one, 'down') } : null,
    one && one.type === 'image' && page().elements.some(e => e.id === one.id) ? { label: 'Split panel on a slant, side by side', run: () => splitPanelSlant(one, 'across') } : null,
    one && one.type === 'image' && page().elements.some(e => e.id === one.id) ? { label: 'Split panel on a slant, top and bottom', run: () => splitPanelSlant(one, 'down') } : null,
    one && one.type === 'image' && LAUNCHER && studioListening && !one.studioRequest ? { label: one.asset ? 'Ask Studio for a new picture…' : 'Ask Studio for a picture…', run: () => askForPicture(one) } : null,   // (only while Studio is checking for requests)
    one && one.type === 'image' && one.studioRequest ? { label: 'Take back the request to Studio', run: () => cancelPictureRequest(one) } : null,
    one && one.type === 'vector' ? { label: 'Split into pieces', run: () => splitVector(one) } : null,
    els.some(canFlip) ? { label: 'Flip horizontal', run: () => flipSelection('x') } : null,
    els.some(canFlip) ? { label: 'Flip vertical', run: () => flipSelection('y') } : null,
    one && one.type === 'group' ? { label: 'Edit inside', run: () => enterGroup(one.id) } : null,
    els.length > 1 && !S.inGroup ? { label: 'Group', kbd: 'Ctrl+G', run: groupSelection } : null,
    (one && one.type === 'group') || S.inGroup ? { label: 'Ungroup', kbd: 'Ctrl+Shift+G', run: ungroupSelection } : null,
    clipState() === 'clip' ? { label: els.length > 1 ? 'Clip into one shape' : 'Clip to layer below', kbd: 'Ctrl+Alt+G', run: clipSelection } : null,
    clipState() === 'release' ? { label: 'Release clipping mask', kbd: 'Ctrl+Alt+G', run: clipSelection } : null,
    '-',
    { label: 'Save as an Insert piece…', run: savePieceDialog },
    { label: 'Copy', kbd: 'Ctrl+C', run: () => copySelection() },
    { label: 'Paste', kbd: 'Ctrl+V', disabled: !S.clipboard, run: pasteClipboard },
    { label: 'Duplicate', kbd: 'Ctrl+D', run: () => duplicateSelection() },
    '-',
    { label: 'Bring to front', kbd: 'Ctrl+Shift+]', run: () => reorder('front') },
    { label: 'Bring forward', kbd: 'Ctrl+]', run: () => reorder('forward') },
    { label: 'Send backward', kbd: 'Ctrl+[', run: () => reorder('backward') },
    { label: 'Send to back', kbd: 'Ctrl+Shift+[', run: () => reorder('back') },
    '-',
    { label: els.every(e => e.locked) ? 'Unlock' : 'Lock', run: () => toggleFlag('locked') },
    { label: 'Hide', run: () => toggleFlag('hidden') },
    { label: 'Delete', kbd: 'Del', run: deleteSelection },
  ], null, x, y);
}

/* ───────────────────────── modal ───────────────────────── */
function modal({ title, body, actions = [], wide = false, onOpen }) {
  return new Promise(resolve => {
    const d = $('dlg');
    d.className = wide ? 'wide' : '';
    d.replaceChildren();
    let result = null;
    const close = v => { result = v; d.close(); };
    const foot = h('div', { class: 'dfoot' });
    for (const a of actions) foot.append(h('button', { class: 'btn' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : ''), type: 'button', onclick: async () => { if (a.run) { const r = await a.run(); if (r === false) return; } close(a.value); } }, a.label));
    d.append(h('div', { class: 'dhead' }, h('h2', {}, title), h('button', { class: 'tbtn', 'aria-label': 'Close', onclick: () => close(null), html: I('<path d="M5 5l10 10M15 5L5 15"/>') })), h('div', { class: 'dbody' }, body), actions.length ? foot : '');
    d.onclose = () => resolve(result);
    d.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { const p = actions.find(a => a.primary); if (p) { e.preventDefault(); foot.querySelector('.primary').click(); } } };
    d.showModal();
    if (onOpen) onOpen(d);
    const f = d.querySelector('.dbody input:not([type=radio]):not([type=checkbox]), .dbody select, .dbody textarea'); if (f) { f.focus(); f.select && f.select(); }
  });
}
async function promptDialog(title, label, value = '') {
  const inp = h('input', { class: 'txt', value });
  const r = await modal({ title, body: h('label', { class: 'field' }, h('span', {}, label), inp), actions: [{ label: 'Cancel', value: null }, { label: 'OK', primary: true, value: 'ok' }] });
  return r === 'ok' ? inp.value : null;
}
async function confirmDialog(title, text, okLabel = 'OK') {
  const r = await modal({ title, body: h('p', { style: { margin: '0 0 6px', lineHeight: 1.5 } }, text), actions: [{ label: 'Cancel', value: null }, { label: okLabel, primary: true, danger: true, value: 'ok' }] });
  return r === 'ok';
}

/* ───────────────────────── projects ───────────────────────── */
function projectMenu() {
  const sorted = [...projects].sort((a, b) => b.updatedAt - a.updatedAt);
  const hnd = fileHandles.get(P.id);
  openMenu([
    { head: 'Projects' },
    ...sorted.map(p => ({ label: p.name, checked: p.id === P.id, run: () => p.id !== P.id && switchProject(p) })),
    '-',
    { label: 'New project…', run: () => openHome() },
    { label: 'Open file…', kbd: 'Ctrl+O', run: openFromFile },
    FS_OK ? { label: hnd ? `Save to ${hnd.name}` : 'Save as a file…', kbd: 'Ctrl+S', run: () => saveToFile(false) } : null,
    FS_OK ? { label: 'Save as…', kbd: 'Ctrl+Shift+S', run: () => saveToFile(true) } : null,
    { label: 'Download a copy', run: downloadProjectFile },
    { label: 'Make a kit file…', run: makeKitDialog },
    { label: 'Versions…', run: versionsDialog },
    '-',
    { label: 'Back up all projects…', run: backupAll },
    { label: 'Restore from a backup…', run: openFromFile },
    '-',
    { label: 'Duplicate project…', run: duplicateProject },
    { label: 'Rename project…', run: renameProject },
    { label: 'Delete project…', run: deleteProject },
  ], $('projectBtn'));
}
/* ── saved versions ──
   Snapshots of the project you can go back to: P.versions [{id, name, at, pages, themeId, customThemes, swatches, textStyles}], kept
   with the project on this computer (gcAssets keeps their pictures), never in a project file, and not part of undo. Restoring one first
   saves where you are as a version, and is itself one undo step. At most VERSIONS_MAX; the oldest goes first. */
const VERSIONS_MAX = 40;
function saveVersion(name) {
  const v = { id: uid('v'), name: name || new Date().toLocaleString(), at: Date.now(), ...clone({ pages: P.pages, themeId: P.themeId, customThemes: P.customThemes || [], swatches: P.swatches || [], textStyles: P.textStyles || [] }) };
  P.versions = [...(P.versions || []), v].slice(-VERSIONS_MAX);
  scheduleSave();
  return v;
}
function restoreVersion(v) {
  saveVersion(`Before going back to “${v.name}”`);
  mutate(() => {
    const o = clone(v);
    P.pages = o.pages; P.themeId = o.themeId; P.customThemes = o.customThemes; P.swatches = o.swatches; P.textStyles = o.textStyles;
    S.pageIdx = 0; S.sel = []; S.inGroup = null; S.crop = null;
    for (const pg of P.pages) normalizeGroups(pg);
  }, null, { structure: true, all: true });
}
/* A version's first page, drawn in the theme it had then. */
function versionThumb(v, i) {
  const keep = [P.themeId, P.customThemes, P.pages];
  try { P.themeId = v.themeId; P.customThemes = v.customThemes; P.pages = v.pages; const pg = v.pages[0]; return `<svg viewBox="0 0 ${pg.w} ${pg.h}" xmlns="http://www.w3.org/2000/svg">${pageInner(pg, { mode: 'thumb', pfx: 'ver' + i + '_' })}</svg>`; }
  catch (e) { return ''; }
  finally { [P.themeId, P.customThemes, P.pages] = keep; }
}
function versionsDialog() {
  const name = h('input', { class: 'txt', placeholder: 'Name this version (optional)', 'aria-label': 'Version name', style: { flex: 1 } });
  const list = h('div', { class: 'verList' });
  const draw = () => {
    const vs = [...(P.versions || [])].reverse();
    list.replaceChildren(...(vs.length ? vs.map((v, i) => h('div', { class: 'verRow' },
      h('div', { class: 'verThumb', html: versionThumb(v, i) }),
      h('div', { class: 'verInfo' }, h('b', {}, v.name), h('small', {}, `${new Date(v.at).toLocaleString()} · ${v.pages.length} page${v.pages.length === 1 ? '' : 's'}`)),
      h('button', { class: 'btn', type: 'button', title: 'Where you are now is saved as a version first, and Ctrl+Z undoes this too', onclick: ev => {   // two clicks, since this dialog can't open another
        const btn = ev.currentTarget;
        if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Click again to go back'; setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = 'Go back'; } }, 4000); return; }
        restoreVersion(v); draw(); toast(`Back to “${v.name}”. Where you were is saved as a version.`);
      } }, 'Go back'),
      h('button', { class: 'btn', type: 'button', 'aria-label': `Delete version ${v.name}`, onclick: () => { P.versions = (P.versions || []).filter(x => x !== v); scheduleSave(); draw(); } }, 'Delete')))
      : [h('p', { class: 'note' }, 'No versions yet. Save one before a big change, and you can always come back to it.')]));
  };
  const save = () => { const v = saveVersion(name.value.trim()); name.value = ''; draw(); toast(`Saved version “${v.name}”`); };
  name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); save(); } });
  draw();
  return modal({ title: 'Versions', wide: true, body: h('div', {},
    h('div', { class: 'row', style: { gap: '8px' } }, name, h('button', { class: 'btn primary', type: 'button', onclick: save }, 'Save a version')),
    h('p', { class: 'note' }, `Kept with this project on this computer (up to ${VERSIONS_MAX}), not in project files you save or share.`), list),
    actions: [{ label: 'Done', primary: true }] });
}
/* ── backing up everything ──
   One file with every project in this browser (or app), their pictures and fonts, saved versions included, and your theme, layout and
   kit-font libraries: FOLIO-BACKUP-1. It's how projects move from the browser copy of Folio to the desktop app (or to another computer).
   Restoring adds what isn't here already: a project with the same id is kept as it is here unless the backup's copy is newer, and themes
   and layouts with the same id aren't doubled. Drawings in a backup are cleaned like any file's. */
const BACKUP_FORMAT = 'FOLIO-BACKUP-1';
async function backupAll() {
  await saveNow();
  const list = projects.map(p => (P && p.id === P.id ? P : p)), ids = new Set(userFontIds);
  for (const p of list) for (const id of referencedAssets(p, true)) ids.add(id);
  const out = [];
  for (const id of ids) {
    const a = assets.get(id) || await idbGet('assets', id).catch(() => null); if (!a || !a.blob) continue;
    out.push({ id: a.id, kind: a.kind, mime: a.mime, name: a.name, w: a.w, h: a.h, family: a.family, style: a.style, weight: a.weight, data: a.b64 || await blobToB64(a.blob) });
  }
  const o = { format: BACKUP_FORMAT, app: 'Folio page studio', savedAt: new Date().toISOString(), projects: list.map(p => JSON.parse(JSON.stringify(p))), assets: out, themes: userThemes, layouts: userLayouts, fonts: userFontIds, pieces: await piecesForFile(userPieces) };
  const d = new Date(), name = `Folio backup ${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}.folio-backup.json`;
  download(new Blob([JSON.stringify(o)], { type: 'application/json' }), name);
  toast(`Backed up ${list.length} project${list.length === 1 ? '' : 's'} and ${out.length} picture${out.length === 1 ? '' : 's'} and font${out.length === 1 ? '' : 's'}`);
  return o;
}
async function restoreBackup(o) {
  if (!Array.isArray(o.projects)) throw new Error('That backup has no projects in it.');
  for (const a of Array.isArray(o.assets) ? o.assets : []) {
    if (!a || typeof a.id !== 'string' || typeof a.data !== 'string' || assets.has(a.id)) continue;
    const asset = { ...a, blob: b64ToBlob(a.data, a.mime || 'application/octet-stream') }; delete asset.data;
    await attachAsset(asset);
    await idbPut('assets', stripAsset(asset)).catch(() => { });
  }
  let added = 0, updated = 0, kept = 0;
  for (const p of o.projects) {
    if (!p || typeof p.id !== 'string' || !Array.isArray(p.pages)) continue;
    for (const s of Object.values(p.symbols || {})) if (s && s.markup) s.markup = cleanMarkup(s.markup);
    const local = projects.find(x => x.id === p.id);
    if (local && (local.updatedAt || 0) >= (p.updatedAt || 0)) { kept++; continue; }
    if (local) { projects = projects.filter(x => x !== local); updated++; } else added++;
    projects.push(p);
    if (DB.ok) await idbPut('projects', JSON.parse(JSON.stringify(p))).catch(() => { });
    if (P && P.id === p.id) await activateProject(p);
  }
  const themes = cleanJSON(Array.isArray(o.themes) ? o.themes : []).filter(t => t && t.id && !userThemes.some(x => x.id === t.id));
  if (themes.length) { userThemes = [...userThemes, ...themes]; saveUserThemes(); }
  const layouts = Array.isArray(o.layouts) ? o.layouts.filter(L => L && L.id && Array.isArray(L.elements) && !userLayouts.some(x => x.id === L.id)).map(L => layoutFromFile(L)) : [];
  if (layouts.length) { userLayouts = [...userLayouts, ...layouts]; saveUserLayouts(); }
  const fonts = (Array.isArray(o.fonts) ? o.fonts : []).filter(id => typeof id === 'string' && !userFontIds.includes(id));
  if (fonts.length) { userFontIds = [...userFontIds, ...fonts]; saveUserFontIds(); }
  const pieces = await addPiecesFromFile(o.pieces);
  if (!P && projects.length) await activateProject(projects[0]);
  if (homeIsOpen()) openHome();   // the start screen lists the projects that just arrived
  return { added, updated, kept, themes: themes.length, layouts: layouts.length, pieces };
}
async function importBackupObject(o) {
  const r = await restoreBackup(o);
  const bits = [r.added && `${r.added} project${r.added === 1 ? '' : 's'} added`, r.updated && `${r.updated} brought up to date`, r.kept && `${r.kept} already here`,
    r.themes && `${r.themes} theme${r.themes === 1 ? '' : 's'}`, r.layouts && `${r.layouts} layout${r.layouts === 1 ? '' : 's'}`, r.pieces && `${r.pieces} Insert piece${r.pieces === 1 ? '' : 's'}`].filter(Boolean);
  toast('Restored: ' + (bits.join(', ') || 'nothing new'));
  return r;
}

async function switchProject(p) { await saveNow(); await activateProject(p); toast(`Opened ${p.name}`); }
async function duplicateProject() {
  const v = await promptDialog('Duplicate project', 'Name for the copy', P.name + ' copy');
  if (v == null || !v.trim()) return;
  await saveNow();
  const p = clone(P); p.id = uid('proj'); p.name = v.trim(); p.createdAt = p.updatedAt = Date.now();
  projects.push(p);
  await activateProject(p); await saveNow();
  toast('Project duplicated');
}
async function renameProject() {
  const v = await promptDialog('Rename project', 'Project name', P.name);
  if (v == null || !v.trim()) return;
  P.name = v.trim(); changed({ stage: 0, thumb: 0 }); saveNow();
}
async function deleteProject() {
  const ok = await confirmDialog('Delete project?', `“${P.name}” will be deleted from this browser, including its pages and placed images. Any project file you saved on your computer stays where it is.`, 'Delete project');
  if (!ok) return;
  const gone = P;
  projects = projects.filter(p => p.id !== gone.id);
  await idbDel('projects', gone.id).catch(() => { });
  await idbDel('handles', gone.id).catch(() => { }); fileHandles.delete(gone.id);
  P = null;
  if (!projects.length) projects.push(makeProject('Untitled project', 'blank', 'studio'));
  await activateProject([...projects].sort((a, b) => b.updatedAt - a.updatedAt)[0]);
  await saveNow();
  gcAssets();
  toast('Project deleted');
}
async function downloadProjectFile() {
  await saveNow();
  toast('Preparing project file…');
  download(await projectFileBlob(), safeName(P.name) + '.folio.json');
}
async function importProjectFile(file, handle = null) {
  try {
    const o = JSON.parse(await file.text());
    if (o.format === LAYOUT_FORMAT) return importLayoutObject(o);   // any Folio file can be opened the same way
    if (o.format === KIT_FORMAT) return await importKitObject(o);
    if (o.format === 'FOLIO-THEME-1') return importThemeObject(o);
    if (o.format === BACKUP_FORMAT) return await importBackupObject(o);
    let p;
    if ((o.format === FILE_FORMAT || o.format === 'PEACH-STUDIO-1') && o.project) {
      for (const a of o.assets || []) {
        if (assets.has(a.id)) continue;
        const asset = { ...a, blob: b64ToBlob(a.data, a.mime || 'application/octet-stream') }; delete asset.data;
        await attachAsset(asset);
        await idbPut('assets', stripAsset(asset)).catch(() => { });
      }
      p = o.project;
      for (const s of Object.values(p.symbols || {})) if (s && s.markup) s.markup = cleanMarkup(s.markup);   // a project from someone else: no scripts in its drawings
      const local = projects.find(x => x.id === p.id);
      if (local) {
        if (!handle) { p.id = uid('proj'); p.name += ' (copy)'; }
        else if ((local.updatedAt || 0) > (p.updatedAt || 0) + 1000) {
          const keep = await confirmDialog('This browser has newer changes', `“${local.name}” was edited here after the file was last saved. Open the file’s version and replace the newer one in this browser?`, 'Open file version');
          if (!keep) { fileHandles.set(local.id, handle); idbPut('handles', { id: local.id, handle }).catch(() => { }); await switchProject(local); return; }
        }
        if (handle) projects = projects.filter(x => x.id !== p.id);
      }
    } else if ((o.format === 'PEACH-EDITOR-1' || o.format === 'PEACH-EDITOR-2') || Array.isArray(o.states) || (o.project && Array.isArray(o.project.states))) {
      p = await legacyToProject(o.project || o);
      handle = null;
    } else throw new Error('That file isn’t a Folio project.');
    p.updatedAt = p.updatedAt || Date.now();
    if (handle) { fileHandles.set(p.id, handle); idbPut('handles', { id: p.id, handle }).catch(() => { }); }
    projects.push(p);
    await activateProject(p); await saveNow();
    toast(`Opened ${p.name}`);
  } catch (e) { modal({ title: 'Couldn’t open that file', body: h('p', {}, e.message || String(e)), actions: [{ label: 'OK', primary: true }] }); }
}

/* ───────────────────────── template picker ───────────────────────── */
function templatePicker(replaceEmpty = false) {
  if (HAS_PEACH) ensureSymbols(Object.assign({}, ...TEMPLATES.map(t => t.symbols)));
  const withCopy = h('input', { type: 'checkbox' });
  const pg0 = page();
  let done = null;
  const thumb = (pg, pfx) => h('div', { class: 'thumb', style: { aspectRatio: `${pg.w} / ${pg.h}` }, html: renderSample(pg, P.themeId, pfx, P.name) });
  const sections = LAYOUT_PACKS.map(pack => {
    const grid = h('div', { class: 'tplGrid' });
    if (pack.id === 'basics') grid.append(h('button', { class: 'tpl', onclick: () => done(newPage({ w: pg0.w, h: pg0.h, palette: clone(pg0.palette || DEFAULT_PALETTE) })) }, h('div', { class: 'thumb blank', html: ICON.plus }), 'Blank page'));
    pack.layouts.forEach((L, i) => grid.append(h('button', { class: 'tpl', onclick: () => done(instantiateLayout(pack, L)) }, thumb(instantiateLayout(pack, L), `tl${pack.id}${i}_`), layoutLabel(L))));
    return h('div', { class: 'tplSection' }, h('h3', {}, pack.name, h('small', {}, pack.note || '')), grid);
  });
  const peach = h('div', { class: 'tplGrid' });
  const drawPeach = () => {
    peach.replaceChildren();
    TEMPLATES.forEach((t, i) => {
      const pg = instantiateTemplate(i, withCopy.checked);
      peach.append(h('button', { class: 'tpl', onclick: () => done(instantiateTemplate(i, withCopy.checked)) }, h('div', { class: 'thumb', html: `<svg viewBox="0 0 ${pg.w} ${pg.h}" xmlns="http://www.w3.org/2000/svg">${pageInner(pg, { mode: 'thumb', pfx: 'tp' + i + '_' })}</svg>` }), withCopy.checked && PEACH_COPY[i] ? PEACH_COPY[i].character : `Layout ${pad2(i + 1)}`));
    });
  };
  withCopy.addEventListener('change', drawPeach);
  drawPeach();
  const body = h('div', {}, userLayoutsSection(pg => done(pg)), ...sections,
    ...(HAS_PEACH ? [h('div', { class: 'tplSection' }, h('h3', {}, 'PEACH Summertime', HAS_PEACH_COPY ? h('label', { class: 'check', style: { fontWeight: 400, fontSize: '12px' } }, withCopy, 'Include the original copy') : ''), peach)] : []));
  const willReplace = replaceEmpty && !pg0.elements.length;
  const p = modal({ title: willReplace ? 'Choose a layout for this page' : 'Add a page', body, wide: true, actions: [{ label: 'Cancel', value: null }] });
  done = pg => {
    $('dlg').close();
    if (willReplace) mutate(() => { pg.id = pg0.id; P.pages[S.pageIdx] = pg; S.sel = []; }, null, { structure: true });
    else addPage(pg);
    if (pg.w !== pg0.w || pg.h !== pg0.h) requestAnimationFrame(zoomFit);
  };
  return p;
}

/* ───────────────────────── fonts ───────────────────────── */
const FONT_NOISE = /^(latin|ext|cyrillic|greek|vietnamese|subset|normal|regular|roman|italic|oblique|bold|light|medium|black|heavy|thin|hairline|semibold|demibold|extrabold|ultrabold|extralight|ultralight|book|variable|vf|wght|webfont|web|[1-9]00|\d+)$/i;
function familyFromFilename(name) {
  const words = name.replace(/\.[^.]+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').split(/[-_\s]+/).filter(w => w && !FONT_NOISE.test(w));
  const guess = words.join(' ');
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const known = [...familiesInUse().keys(), ...Object.values(theme().fonts), ...BUNDLED_FONTS.map(f => f.family), ...(HAS_PEACH ? Object.values(PEACH_FONTS) : []), ...COMMON_FONTS];
  const hit = known.find(k => norm(k) === norm(guess)) || known.find(k => norm(guess) && norm(k).startsWith(norm(guess)) && norm(k).length - norm(guess).length < 3);
  return hit || words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') || name;
}
function styleFromFilename(name) {
  const n = name.toLowerCase(), num = n.match(/(?:^|[-_ ])([1-9]00)(?:[-_ .]|$)/);
  const g = guessStyle(n.replace(/[-_]/g, ' '));
  return { weight: num ? +num[1] : g.weight, style: g.style };
}
async function addFontFiles(files) {
  let n = 0;
  for (const f of files) {
    const buf = await f.arrayBuffer();
    const nm = parseFontName(buf);
    const fam = (nm && nm.family) || familyFromFilename(f.name);
    const st = nm ? guessStyle(nm.sub) : styleFromFilename(f.name);
    const blob = new Blob([buf], { type: f.type || 'font/' + (f.name.split('.').pop() || 'ttf') });
    P.fonts = P.fonts || [];
    const a = await addAsset(blob, { kind: 'font', name: f.name, family: fam, style: st.style, weight: st.weight });
    P.fonts.push(a.id);
    n++;
  }
  for (const id of P.fonts) { const a = assets.get(id); if (a) await registerFont(a); }
  fontEpoch++; layoutCache.clear();
  changed({ all: true, rebuild: true });
  toast(n === 1 ? 'Font added' : `${n} fonts added`);
}
function fontsDialog() {
  const body = h('div', {});
  const draw = () => {
    body.replaceChildren();
    const used = familiesInUse();
    const rows = [...used.entries()].map(([fam, role]) => {
      const st = fontStatus(fam);
      return h('tr', {}, h('td', {}, h('b', {}, fam)), h('td', {}, role), h('td', { class: st === 'missing' ? 'st-bad' : st === 'uploaded' ? 'st-up' : 'st-ok' }, st === 'missing' ? 'Not found' : st === 'uploaded' ? 'Added to this project' : 'Installed'));
    });
    body.append(h('h3', { style: { fontSize: '13px', margin: '0 0 6px' } }, 'Fonts this project uses'),
      h('table', { class: 'fonts' }, h('tr', {}, h('th', {}, 'Family'), h('th', {}, 'Used for'), h('th', {}, 'Status')), ...rows));
    const ups = (P.fonts || []).map(id => assets.get(id)).filter(Boolean);
    body.append(h('h3', { style: { fontSize: '13px', margin: '20px 0 6px' } }, 'Added to this project'));
    if (!ups.length) body.append(h('p', { class: 'note', style: { marginTop: 0 } }, 'None yet. Font files you add are stored with the project and embedded in SVG and image exports, so pages render the same on any computer.'));
    else body.append(h('table', { class: 'fonts' }, h('tr', {}, h('th', {}, 'Family name'), h('th', {}, 'Style'), h('th', {}, 'Weight'), h('th', {}, '')),
      ...ups.map(a => {
        const fam = h('input', { class: 'txt', value: a.family, title: a.name });
        fam.addEventListener('change', async () => { a.family = fam.value.trim() || a.family; await idbPut('assets', stripAsset(a)).catch(() => { }); for (const id of P.fonts) await registerFont(assets.get(id)); fontEpoch++; layoutCache.clear(); changed({ all: true, rebuild: true }); draw(); });
        const sty = h('select', { class: 'sel' }, h('option', { value: 'normal' }, 'Roman'), h('option', { value: 'italic' }, 'Italic'));
        sty.value = a.style === 'normal' ? 'normal' : 'italic';
        const wt = h('select', { class: 'sel' }, ...[100, 200, 300, 400, 500, 600, 700, 800, 900].map(w => h('option', { value: w }, w)));
        wt.value = a.weight;
        const upd = async () => { a.style = sty.value; a.weight = +wt.value; await idbPut('assets', stripAsset(a)).catch(() => { }); for (const id of P.fonts) await registerFont(assets.get(id)); fontEpoch++; layoutCache.clear(); changed({ all: true }); };
        sty.addEventListener('change', upd); wt.addEventListener('change', upd);
        const rm = h('button', { class: 'ibtn', title: 'Remove font', 'aria-label': 'Remove font', html: ICON.trash, onclick: async () => { P.fonts = P.fonts.filter(x => x !== a.id); if (a.face) document.fonts.delete(a.face); a.face = null; for (const id of P.fonts) await registerFont(assets.get(id)); fontEpoch++; layoutCache.clear(); changed({ all: true, rebuild: true }); draw(); } });
        return h('tr', {}, h('td', {}, fam, a.error ? h('div', { class: 'st-bad' }, 'Couldn’t load this file') : ''), h('td', {}, sty), h('td', {}, wt), h('td', {}, rm));
      })));
    body.append(h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: () => { $('fileFont').value = ''; $('fileFont').click(); }, html: ICON.upload + ' Add font files…' })),
      h('p', { class: 'note' }, 'TTF, OTF, WOFF or WOFF2. You can also drop font files onto the page. The family name must match what your theme or text asks for.'
        + (HAS_PEACH ? ' The PEACH look’s fonts (' + Object.values(PEACH_FONTS).join(', ') + ') all come with Folio.' : '')),
      h('p', { class: 'note', html: 'Free fonts: <a href="https://fonts.google.com" target="_blank" rel="noopener" style="color:var(--peach)">Google Fonts</a>. Links open only when clicked.' }));
  };
  fontsDialog.redraw = draw;
  draw();
  return modal({ title: 'Fonts', body, wide: true, actions: [{ label: 'Done', primary: true }] }).then(() => { fontsDialog.redraw = null; });
}

/* ───────────────────────── help ───────────────────────── */
function helpDialog() {
  const k = (desc, keys) => [h('span', {}, desc), h('span', {}, ...keys.split(' / ').map((x, i) => [i ? ' / ' : '', h('kbd', {}, x)]))];
  const body = h('div', { class: 'kbd-grid' },
    h('h4', {}, 'Tools'), ...k('Select', 'V'), ...k('Text', 'T'), ...k('Image', 'I'), ...k('Rectangle', 'R'), ...k('Ellipse', 'O'), ...k('Line', 'L'), ...k('Preview as exported', 'P'),
    h('h4', {}, 'Editing'), ...k('Undo / redo', 'Ctrl+Z / Ctrl+Shift+Z'), ...k('Copy, cut, paste', 'Ctrl+C / Ctrl+X / Ctrl+V'), ...k('Duplicate', 'Ctrl+D'), ...k('Delete', 'Del'), ...k('Select all', 'Ctrl+A'),
    ...k('Nudge 1 px / 10 px', 'Arrows / Shift+Arrows'), ...k('Forward / backward', 'Ctrl+] / Ctrl+['), ...k('Front / back', 'Ctrl+Shift+] / Ctrl+Shift+['), ...k('Group / ungroup', 'Ctrl+G / Ctrl+Shift+G'), ...k('Clip to the layer below, or release', 'Ctrl+Alt+G / Alt+click in Layers'), ...k('Edit text or crop image', 'Double-click / Enter'), ...k('Move a picture inside its frame', 'Ctrl+drag'),
    h('h4', {}, 'Canvas'), ...k('Zoom', 'Ctrl+scroll / Ctrl+= / Ctrl+-'), ...k('Fit page / 100%', 'Ctrl+0 / Ctrl+1'), ...k('Pan', 'Space+drag / middle-drag'), ...k('Previous / next page', 'PgUp / PgDn'),
    ...k('Select the layer underneath', 'Alt+click'), ...k('Skip snapping while dragging', 'Hold Alt'), ...k('Constrain move / rotate in 15°', 'Shift'), ...k('Stretch an image without keeping its shape', 'Shift+corner'));
  return modal({ title: 'Keyboard shortcuts', body, actions: [{ label: 'Done', primary: true }] });
}
