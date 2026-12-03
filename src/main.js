/* ───────────────────────── project activation ───────────────────────── */
async function activateProject(p) {
  closeHome();   // a project opened by any route (a file from the operating system, a drop, the start screen's own list) ends the start screen
  P = p;
  P.symbols = P.symbols || {}; P.fonts = P.fonts || []; P.customThemes = P.customThemes || []; P.dpi = P.dpi || 300;
  if (!LAUNCHER) for (const pg of P.pages) eachElement(pg, e => { delete e.studioRequest; });   // opened without a launcher nothing can answer a request, so no frame waits
  await loadAssetsFor(P);
  fontEpoch++; layoutCache.clear();
  S.pageIdx = 0; S.sel = []; S.crop = null; S.inGroup = null; S.preview = false; hint(); closeQuickEdit();
  for (const pg of P.pages) normalizeGroups(pg);
  $('previewBtn').setAttribute('aria-pressed', 'false');
  resetHistory();
  FILE.dirty = false; FILE.lastError = null; clearTimeout(FILE.timer);
  lsSet('peach-studio-active', P.id);
  updateSaveState();
  changed({ structure: true, all: true, nosave: true });
  requestAnimationFrame(zoomFit);
}

/* ───────────────────────── chrome wiring ───────────────────────── */
function buildChrome() {
  const tools = [['select', 'Select (V)'], ['text', 'Text (T)'], ['image', 'Place image (I)'], ['rect', 'Rectangle (R)'], ['ellipse', 'Ellipse (O)'], ['line', 'Line (L)']];
  $('tools').append(...tools.map(([t, title]) => h('button', { class: 'tbtn', 'data-tool': t, title, 'aria-label': title, 'aria-pressed': String(t === 'select'), html: ICON[t], onclick: () => setTool(t) })));
  $('undoBtn').innerHTML = ICON.undo; $('redoBtn').innerHTML = ICON.redo;
  $('previewBtn').innerHTML = ICON.preview + '<span>Preview</span>';
  $('themeBtn').innerHTML = ICON.palette + '<span>Design</span>'; $('helpBtn').innerHTML = ICON.help;
  $('addPageBtn').innerHTML = ICON.plus + ' Add page';
  $('zoomBar').append(
    h('button', { class: 'tbtn', id: 'spreadBtn', 'aria-pressed': String(S.spread), title: 'Spread view: see facing pages side by side', 'aria-label': 'Spread view', html: ICON.spread, onclick: () => setSpread(!S.spread) }),
    h('button', { class: 'tbtn', title: 'Zoom out', 'aria-label': 'Zoom out', html: ICON.minus, onclick: () => zoomAt(S.zoom / 1.25) }),
    h('button', { class: 'tbtn', id: 'zoomPct', title: 'Zoom options', onclick: e => openMenu([
      { label: 'Fit page', kbd: 'Ctrl+0', run: zoomFit }, { label: '25%', run: () => zoomAt(.25) }, { label: '50%', run: () => zoomAt(.5) },
      { label: '100%', kbd: 'Ctrl+1', run: () => zoomAt(1) }, { label: '200%', run: () => zoomAt(2) }, '-',
      { label: S.spread ? 'Single page view' : 'Spread view (facing pages)', run: () => setSpread(!S.spread) },
      { label: readingRTL() ? 'Read left to right' : 'Read right to left (manga)', run: () => setReading(!readingRTL()) },
      { label: S.rulers ? 'Hide rulers' : 'Show rulers', run: () => setRulers(!S.rulers) },
      { label: S.guidesOn === false ? 'Show guides' : 'Hide guides', run: () => { S.guidesOn = S.guidesOn === false; renderOverlay(); } },
      { label: 'Clear guides on this page', disabled: !(P && page().guides), run: clearGuides }], e.currentTarget) }, '100%'),
    h('button', { class: 'tbtn', title: 'Zoom in', 'aria-label': 'Zoom in', html: ICON.plus, onclick: () => zoomAt(S.zoom * 1.25) }));

  $('projectBtn').onclick = projectMenu;
  $('undoBtn').onclick = undo; $('redoBtn').onclick = redo;
  $('previewBtn').onclick = togglePreview;
  $('themeBtn').onclick = () => showTab('design');
  $('brandBtn').onclick = () => openHome();
  // each file input is emptied once its file is taken, so choosing the same file again still counts as a change
  $('fileTheme').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importThemeFile(f); };
  $('fontsBtn').onclick = fontsDialog;
  $('helpBtn').onclick = e => openMenu([{ label: 'Take the tour', run: () => startTour(0) }, { label: 'Keyboard shortcuts', kbd: '?', run: helpDialog }, { label: 'Show the tips again', run: resetTips }, { label: 'What’s new', run: whatsNewDialog }, { label: 'Fonts and licences', run: fontLicencesDialog }, ...hostedHelp(), { label: 'Start screen', run: () => openHome() }], e.currentTarget);
  $('exportBtn').onclick = exportDialog;
  $('addPageBtn').onclick = e => addPageMenu(e.currentTarget);
  for (const [t, n] of [['tabDesign', 'design'], ['tabPages', 'pages'], ['tabInsert', 'insert'], ['tabImages', 'images'], ['tabLayers', 'layers']]) if ($(t)) $(t).onclick = () => showTab(n);

  $('fileImage').onchange = async e => { const f = e.target.files[0]; if (f) { try { await placeImageFile(f, { targetId: pickTarget }); } catch (err) { toast(err.message || 'Couldn’t place that file'); } } pickTarget = null; };
  $('fileFont').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) addFontFiles(fs).then(() => fontsDialog.redraw && fontsDialog.redraw()); };
  $('fileProject').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importProjectFile(f); };

  setupRulers(); applyRulerMode();
  const sc = $('scroller');
  sc.addEventListener('pointerdown', onPointerDown);
  sc.addEventListener('pointermove', onPointerMove);
  sc.addEventListener('pointerup', onPointerUp);
  sc.addEventListener('pointercancel', onPointerUp);
  sc.addEventListener('pointerleave', () => { if (!drag && hoverId) { hoverId = null; renderOverlay(); } });
  sc.addEventListener('dblclick', onDblClick);
  sc.addEventListener('wheel', onWheel, { passive: false });
  sc.addEventListener('scroll', positionQuickEdit);
  sc.addEventListener('contextmenu', e => {
    if (S.preview) return;
    e.preventDefault();
    const g = e.target.closest('#stage [data-id]');
    if (g && !S.sel.includes(g.dataset.id)) { S.sel = [g.dataset.id]; selectionChanged(); }
    if (S.sel.length) elementMenu(e.clientX, e.clientY);
    else openMenu([{ label: 'Paste', kbd: 'Ctrl+V', disabled: !S.clipboard, run: pasteClipboard }, { label: 'Select all', kbd: 'Ctrl+A', run: selectAll }, '-', { label: 'Page settings', run: () => { S.sel = []; selectionChanged(); } }], null, e.clientX, e.clientY);
  });
  const board = $('board');
  board.addEventListener('dragover', e => { const t = [...e.dataTransfer.types]; if (t.includes('Files') || ((t.includes(INSERT_TYPE) || t.includes(IMAGE_DRAG)) && !S.preview)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  board.addEventListener('drop', e => {
    if ([...e.dataTransfer.types].includes(INSERT_TYPE)) {  // a piece from the Insert tab: its centre goes where it was dropped (kept on the page)
      e.preventDefault();
      const id = e.dataTransfer.getData(INSERT_TYPE), [x, y] = toPage(e), pg = page();
      if (id) insertPiece(id, [clamp(x, 0, pg.w), clamp(y, 0, pg.h)]);
      return;
    }
    if ([...e.dataTransfer.types].includes(IMAGE_DRAG)) {  // a picture from the Images tab: onto the frame it landed on, or the page where it landed
      e.preventDefault();
      const t = trayItems().find(x => x.asset === e.dataTransfer.getData(IMAGE_DRAG));
      if (t && !S.preview) { const { target, at } = dropPoint(e, true); placeFromTray(t, { targetId: target, at }); }
      return;
    }
    if (e.dataTransfer.files.length) { e.preventDefault(); handleFiles([...e.dataTransfer.files], e); }
  });
  document.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', e => { if (!board.contains(e.target) && e.dataTransfer.files.length) { e.preventDefault(); handleFiles([...e.dataTransfer.files], null); } });
  new ResizeObserver(() => { if (P) { layoutBoard(); renderOverlay(); } }).observe(sc);
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', e => { if (e.code === 'Space') { spaceDown = false; $('board').classList.remove('space'); } });
  document.addEventListener('paste', onPaste);
  window.addEventListener('beforeunload', e => { saveNow(); if (FILE.dirty && fileHandles.has(P.id)) { e.preventDefault(); e.returnValue = ''; } });
  $('saveState').addEventListener('click', () => saveToFile(false));
}
function togglePreview() {
  leaveGroup();
  S.preview = !S.preview; S.crop = null; hint(); closeQuickEdit();
  $('board').classList.toggle('previewing', S.preview);
  $('previewBtn').setAttribute('aria-pressed', S.preview);
  changed({ nosave: true, thumb: 0 });
}
function selectAll() {
  const g = S.inGroup && page().elements.find(e => e.id === S.inGroup);
  S.sel = (g ? g.children : page().elements).filter(e => !e.hidden && !e.locked).map(e => e.id); selectionChanged();
}
async function onPaste(e) {
  if (isTyping(e.target)) return;
  const files = [...(e.clipboardData ? e.clipboardData.files : [])].filter(f => f.type.startsWith('image/'));
  if (files.length) { e.preventDefault(); for (const f of files) await placeImageFile(new File([f], f.name || 'Pasted image.png', { type: f.type })); return; }
  if (S.clipboard) { e.preventDefault(); pasteClipboard(); }
}
function isTyping(t) { return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); }
function onKey(e) {
  if ($('dlg').open) return;
  if (tourEl && e.key === 'Escape') { endTour(true); return; }
  if (homeIsOpen()) { if (e.key === 'Escape' && P) closeHome(); return; }  // the start screen handles keys itself while focus is inside it
  if ((e.ctrlKey || e.metaKey) && ['s', 'o'].includes(e.key.toLowerCase())) { e.preventDefault(); return e.key.toLowerCase() === 's' ? saveToFile(e.shiftKey) : openFromFile(); }
  if (isTyping(e.target)) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key;
  // A button reached with the keyboard keeps Enter and Space for itself. (One you merely clicked doesn't match :focus-visible, so Space still pans and Enter still edits.)
  if ((k === 'Enter' || e.code === 'Space') && !mod) { const c = e.target.closest && e.target.closest('button, a[href], [role=button], [role=tab]'); if (c && c.matches(':focus-visible')) return; }
  if (k === 'Escape') { closeMenus(); if (S.crop) return exitCrop(); if (S.inGroup) return exitGroup(); if (S.tool !== 'select') return setTool('select'); if (S.sel.length) { S.sel = []; selectionChanged(); } return; }
  if (openMenuEl) return;
  if (e.code === 'Space' && !mod) { e.preventDefault(); if (!spaceDown) { spaceDown = true; $('board').classList.add('space'); } return; }
  if (mod && k.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (mod && k.toLowerCase() === 'y') { e.preventDefault(); return redo(); }
  if (mod && k.toLowerCase() === 's') { e.preventDefault(); return saveToFile(e.shiftKey); }
  if (mod && k.toLowerCase() === 'o') { e.preventDefault(); return openFromFile(); }
  if (mod && k.toLowerCase() === 'e') { e.preventDefault(); return exportDialog(); }
  if (mod && (k === '=' || k === '+')) { e.preventDefault(); return zoomAt(S.zoom * 1.25); }
  if (mod && k === '-') { e.preventDefault(); return zoomAt(S.zoom / 1.25); }
  if (mod && k === '0') { e.preventDefault(); return zoomFit(); }
  if (mod && k === '1') { e.preventDefault(); return zoomAt(1); }
  if (k === 'PageDown') { e.preventDefault(); return goPage(S.pageIdx + 1); }
  if (k === 'PageUp') { e.preventDefault(); return goPage(S.pageIdx - 1); }
  if (S.preview) { if (k.toLowerCase() === 'p' && !mod) togglePreview(); return; }
  if (mod && k.toLowerCase() === 'a') { e.preventDefault(); return selectAll(); }
  if (mod && k.toLowerCase() === 'c') { return copySelection(); }
  if (mod && k.toLowerCase() === 'x') { e.preventDefault(); return copySelection(true); }
  if (mod && k.toLowerCase() === 'd') { e.preventDefault(); return duplicateSelection(); }
  if (mod && e.altKey && (k.toLowerCase() === 'g' || e.code === 'KeyG')) { e.preventDefault(); return clipSelection(); }
  if (mod && k.toLowerCase() === 'g') { e.preventDefault(); return e.shiftKey ? ungroupSelection() : groupSelection(); }
  if (mod && (k === ']' || k === '}')) { e.preventDefault(); return reorder(e.shiftKey ? 'front' : 'forward'); }
  if (mod && (k === '[' || k === '{')) { e.preventDefault(); return reorder(e.shiftKey ? 'back' : 'backward'); }
  if ((k === 'Delete' || k === 'Backspace') && S.sel.length) { e.preventDefault(); return deleteSelection(); }
  if (k === 'Enter' && S.crop) { e.preventDefault(); return exitCrop(); }
  if (k === 'Enter' && S.sel.length === 1) { const el = selEls()[0]; e.preventDefault(); if (el.type === 'group') return enterGroup(el.id); if (el.type === 'text') return openQuickEdit(el.id); if (el.type === 'image') return el.asset ? enterCrop(el.id) : pickImageFor(el.id); return; }
  if (k.startsWith('Arrow') && S.sel.length) {
    e.preventDefault();
    const d = e.shiftKey ? 10 : 1;
    if (S.crop) { const el = elById(S.crop); return mutate(() => { if (k === 'ArrowLeft') el.ox -= d; if (k === 'ArrowRight') el.ox += d; if (k === 'ArrowUp') el.oy -= d; if (k === 'ArrowDown') el.oy += d; }, 'cropnudge'); }
    return nudge(k === 'ArrowLeft' ? -d : k === 'ArrowRight' ? d : 0, k === 'ArrowUp' ? -d : k === 'ArrowDown' ? d : 0);
  }
  if (mod || e.altKey) return;
  const map = { v: 'select', t: 'text', i: 'image', r: 'rect', o: 'ellipse', l: 'line' };
  if (map[k.toLowerCase()]) { e.preventDefault(); return setTool(map[k.toLowerCase()]); }
  if (k.toLowerCase() === 'p') return togglePreview();
  if (k === '?') return helpDialog();
}

/* ───────────────────────── boot ───────────────────────── */
async function init() {
  buildChrome();
  await registerBundledFonts();   // before anything is drawn, so text is laid out in the right fonts from the start
  const ok = await idbOpen();
  await loadHandles();
  requestPersistence();
  projects = ok ? ((await idbGetAll('projects').catch(() => [])) || []) : [];
  let migrated = 0;
  if (!projects.length) {
    const legacy = HAS_PEACH && lsGet('peach-page-editor-projects-v3');
    if (legacy) {
      try {
        const o = JSON.parse(legacy);
        for (const lp of o.projects || []) {
          const p = await legacyToProject(lp); p.blank = undefined;
          projects.push(p); migrated++;
          if (DB.ok) await idbPut('projects', JSON.parse(JSON.stringify(p))).catch(() => { });
        }
      } catch (e) { console.warn('Legacy migration failed', e); }
    }
  }
  let firstRun = false;
  if (!projects.length) {
    const p = makeProject('Untitled project', 'blank', 'studio');
    p.placeholder = true; firstRun = true;
    projects.push(p);
  }
  const last = lsGet('peach-studio-active');
  const start = projects.find(p => p.id === last) || [...projects].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  await activateProject(start);
  if (!firstRun) await saveNow();
  showTab(start.pages.some(pg => pg.elements.length) ? 'pages' : 'design');
  // The start screen comes up every time Folio is opened: you can start something new, open a recent project, or close it to carry on
  // where you were. A reload of the same window doesn't bring it back (the session remembers it was shown).
  let shown = null; try { shown = sessionStorage.getItem('folio-started'); sessionStorage.setItem('folio-started', '1'); } catch (e) { }
  if (firstRun || !shown) openHome({ firstRun, launch: !firstRun });
  if (!ok) toast('This browser won’t keep projects between visits — press Ctrl+S to save a file.');
  updateSaveState();
  if (migrated) toast(`Brought over ${migrated} project${migrated > 1 ? 's' : ''} from the previous editor`);
  document.fonts.addEventListener('loadingdone', () => { fontEpoch++; layoutCache.clear(); changed({ nosave: true, all: true }); });
  document.fonts.ready.then(() => { fontEpoch++; layoutCache.clear(); changed({ nosave: true, all: true }); });
  checkWhatsNew(firstRun || !!start.placeholder);
  appReadyResolve();   // files handed over by the operating system were waiting for this
  startInbox();        // pictures other programs send through the launcher, if Folio was opened by it
}
init();
window.folio = window.peachStudio = { fileHandles, FILE, saveToFile, extractPalette, paletteFromColors, addSwatch, BASICS, instantiateBasic, get P() { return P; }, S, assets, changed, mutate, undo, redo, goPage, exportSVGString, rasterize, makeZip, makePDF, layoutText, instantiateTemplate, legacyToProject, activateProject, saveNow };
