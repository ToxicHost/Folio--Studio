/* ───────────────────────── start screen ───────────────────────── */
const KINDS = [
  { id: 'profile', name: 'Character profile', sub: 'Art, a name, a short bio and a pull quote', pages: () => kindPages('profile') },
  { id: 'zine', name: 'Zine or magazine', sub: 'A cover, features and an article', pages: () => kindPages('zine') },
  { id: 'poster', name: 'Poster or print', sub: 'One big page built around your art', pages: () => kindPages('poster') },
  { id: 'comic', name: 'Comic or manga', sub: 'Panels for your pictures, ready for lettering', pages: () => kindPages('comic') },
  { id: 'social', name: 'Social post', sub: '1080 × 1350, ready for sharing', pages: () => kindPages('social') },
  ...(HAS_PEACH ? [{ id: 'peach', name: 'PEACH Summertime kit', sub: 'The 13 original profile pages', theme: 'peach', pages: () => TEMPLATES.map((_, i) => instantiateTemplate(i)) }] : []),
  { id: 'blank', name: 'Blank page', sub: 'An empty page — build it your way', pages: () => [newPage()] },
];
/* Which layouts each kind starts with. Packs register builders in LAYOUT_PACKS (layouts.js). */
function kindPages(kind) {
  const by = name => { const f = findLayout(name); return f ? instantiateLayout(...f) : newPage(); };
  return (KIND_LAYOUTS[kind] || []).map(by);
}
const HOME = { kind: 'zine', el: null };   // the look is chosen after the project exists, in the Design tab
function homeIsOpen() { return !!HOME.el; }
function closeHome() { if (HOME.el) { HOME.el.remove(); HOME.el = null; } }
const NAV_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
/* Where an arrow key goes in a wrapped grid of cards. Left/Right step, Home/End jump, Up/Down pick the card in the
   next row up or down whose centre is nearest across (staying put when there is no such row). Returns an index. */
function gridMove(items, i, key) {
  if (key === 'ArrowLeft') return Math.max(0, i - 1);
  if (key === 'ArrowRight') return Math.min(items.length - 1, i + 1);
  if (key === 'Home') return 0;
  if (key === 'End') return items.length - 1;
  const box = items.map(el => el.getBoundingClientRect()), rows = [...new Set(box.map(b => Math.round(b.top)))].sort((a, b) => a - b);
  const to = rows.indexOf(Math.round(box[i].top)) + (key === 'ArrowDown' ? 1 : -1);
  if (to < 0 || to >= rows.length) return i;
  const cx = box[i].left + box[i].width / 2;
  let best = i, gap = Infinity;
  box.forEach((b, j) => { const d = Math.abs(b.left + b.width / 2 - cx); if (Math.round(b.top) === rows[to] && d < gap) { gap = d; best = j; } });
  return best;
}
function openHome({ firstRun = false, launch = false } = {}) {
  closeHome();
  closeMenus();
  const wrap = h('div', { id: 'home', role: 'dialog', 'aria-label': 'Start' });
  const kindsGrid = h('div', { class: 'hkinds', role: 'group', 'aria-label': 'What are you making?' });
  const name = h('input', { class: 'txt hname', value: 'Untitled project', 'aria-label': 'Project name' });
  name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') create(); });
  const kindPreview = k => {
    const pgs = k.pages();
    const themeId = k.theme || 'studio';
    return pgs.slice(0, k.id === 'zine' ? 3 : 1).map((pg, i) => h('div', { class: 'hpg', style: { '--i': i }, html: renderSample(pg, themeId, `hk${k.id}${i}_`, name.value || 'Folio') }));
  };
  // The grid is redrawn after every choice, so if keyboard focus was on a card it goes back to the new copy.
  // It scrolls into view for the arrow keys only; a mouse click shouldn't make the page jump.
  const pickKind = (k, scroll = false) => {
    HOME.kind = k.id;
    const focused = kindsGrid.contains(document.activeElement);
    drawKinds();
    if (focused) kindsGrid.children[KINDS.indexOf(k)].focus({ preventScroll: !scroll });
  };
  // One tab stop (the chosen card); the arrow keys move between the rest.
  const drawKinds = () => {
    kindsGrid.replaceChildren(...KINDS.map(k => h('button', { class: 'hkind' + (k.id === 'zine' ? ' fan' : ''), type: 'button', 'aria-pressed': String(HOME.kind === k.id), tabindex: HOME.kind === k.id ? 0 : -1, onclick: ev => { pickKind(k); if (ev.detail === 2) create(); } },   // a double-click chooses it and creates the project
      h('div', { class: 'hprev' }, ...kindPreview(k)), h('b', {}, k.name), h('small', {}, k.sub))));
  };
  const arrows = (grid, move) => grid.addEventListener('keydown', e => {
    if (!NAV_KEYS.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const items = [...grid.children], i = items.indexOf(e.target.closest('button'));
    if (i < 0) return;
    e.preventDefault();
    const j = gridMove(items, i, e.key);
    if (j !== i) move(j);
  });
  // Moving onto a card chooses it.
  arrows(kindsGrid, j => pickKind(KINDS[j], true));
  let creating = false;   // a double (or triple) click must make one project, not several
  const create = async () => { if (creating) return; creating = true; try { await createNow(); } finally { creating = false; } };
  const createNow = async () => {
    const k = KINDS.find(x => x.id === HOME.kind);
    const themeId = k.theme || 'studio';
    const p = makeProject(name.value.trim() || 'Untitled project', 'blank', themeId);
    const prev = P; P = p;
    try { p.pages = k.pages(); const t = allThemes().find(x => x.id === themeId); if (t && !t.builtin) p.customThemes.push(clone(t)); }
    finally { P = prev; }
    if (P && P.placeholder && P.pages.length === 1 && !P.pages[0].elements.length) { const gone = P; projects = projects.filter(x => x !== gone); idbDel('projects', gone.id).catch(() => { }); }
    projects.push(p);
    closeHome();
    await activateProject(p); await saveNow();
    showTab('design');   // the look is chosen here: the first thing you see is the themes
    if (!lsGet('folio-tour-done')) setTimeout(startTour, 400);
  };
  const recents = [...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8);
  const side = h('aside', { class: 'hside' },
    h('h3', {}, 'Open'),
    recents.length ? h('div', { class: 'hrecent' }, ...recents.map(p => h('button', { type: 'button', onclick: async () => { closeHome(); if (!P || p.id !== P.id) await switchProject(p); } },
      h('b', {}, p.name), h('small', {}, `${p.pages.length} page${p.pages.length === 1 ? '' : 's'} · ${timeAgo(p.updatedAt)}`)))) : h('p', { class: 'note' }, 'Your projects will show up here.'),
    h('button', { class: 'btn wide', onclick: () => { closeHome(); openFromFile(); } }, 'Open a project file…'),
    h('h3', { style: { marginTop: '18px' } }, 'Try a sample'),
    h('div', { class: 'row hsamples', style: { gap: '6px' } },
      h('button', { class: 'btn', type: 'button', style: { flex: 1 }, onclick: () => createSample('zine') }, 'A zine'),
      h('button', { class: 'btn', type: 'button', style: { flex: 1 }, onclick: () => createSample('comic') }, 'A comic')),
    h('p', { class: 'note' }, 'Finished pages to look around and change. They open as a new project of your own.'),
    h('div', { class: 'hhelp' },
      h('h3', {}, 'How it works'),
      h('ol', {},
        h('li', {}, h('b', {}, 'Pick what you’re making.'), ' You get pages ready for your art and words.'),
        h('li', {}, h('b', {}, 'Choose a look'), ' in the Design tab. Every layout follows the theme’s colours and fonts.'),
        h('li', {}, h('b', {}, 'Drop your art onto the frames'), ' and double-click text to write.'),
        h('li', {}, h('b', {}, 'Make it yours'), ' — tweak a theme or build one from your artwork.'),
        h('li', {}, h('b', {}, 'Export'), ' pages as PNG, PDF or editable SVG.')),
      h('p', { class: 'note' }, 'Everything stays on your computer. Press Ctrl+S to save the project as a file.')));
  const main = h('div', { class: 'hmain' },
    h('h1', {}, firstRun ? 'Welcome to Folio' : launch ? 'Welcome back' : 'Start something new'),
    h('p', { class: 'hlede' }, 'Choose what you’re making and you’ll get pages ready for your art and words. You pick the look next, in the Design tab.'),
    h('h2', {}, 'What are you making?'), kindsGrid,
    h('div', { class: 'hgo' }, h('label', { class: 'field' }, h('span', {}, 'Project name'), name), h('button', { class: 'btn primary big', onclick: () => create() }, 'Create project')),
    h('p', { class: 'note hkeys' }, 'Tip: double-click a choice to create the project straight away. The arrow keys move between choices, and Enter creates it.'));
  const top = h('div', { class: 'htop' }, h('div', { class: 'brand' }, h('b', {}, 'Folio'), h('span', {}, 'page studio')),
    P ? h('button', { class: 'tbtn', 'aria-label': 'Close start screen', title: 'Back to your project (Esc)', onclick: closeHome, html: I('<path d="M5 5l10 10M15 5L5 15"/>') }) : '');
  wrap.append(top, h('div', { class: 'hbody' }, main, side));
  wrap.addEventListener('keydown', e => {
    if (e.key === 'Escape' && P) { e.stopPropagation(); closeHome(); return; }
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const card = e.target.closest && e.target.closest('.hkind');  // other buttons and the name field keep their own Enter
    if (card) { e.preventDefault(); create(); }
  });
  document.body.append(wrap);
  HOME.el = wrap;
  drawKinds();
  name.addEventListener('change', drawKinds);
  (kindsGrid.querySelector('[aria-pressed=true]') || kindsGrid.firstChild).focus({ preventScroll: true });
}
function timeAgo(ts) {
  const s = (Date.now() - (ts || 0)) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago';
  const d = Math.round(s / 86400); return d === 1 ? 'yesterday' : d < 30 ? d + ' days ago' : new Date(ts).toLocaleDateString();
}

/* ───────────────────────── first-run tour ───────────────────────── */
const TOUR = [
  { target: '#tabDesign', title: 'Your look lives here', text: 'The Design tab holds themes. Click one to restyle every page at once, or press Customize to make it your own — colours, fonts, even a palette pulled from your art.' },
  { target: '#stage', title: 'Edit right on the page', text: 'Click anything to select it and drag to move. Double-click text to type. Drop an image onto a frame to place your art — double-click it again to crop.' },
  { target: '#tabPages', title: 'Pages and layouts', text: 'Add pages from ready layouts, reorder them by dragging, and right-click a page for more options.' },
  { target: '#tabInsert', title: 'Add more', text: 'Insert has styled text, shapes, badges, frames and ornaments. Click to add, or drag onto the page.' },
  { target: '#exportBtn', title: 'Share it', text: 'Export PNGs, a PDF, or editable SVGs. Press Ctrl+S any time to save the project as a file.' },
];
let tourEl = null;
function startTour(i = 0) {
  endTour(false);
  const steps = TOUR.filter(s => document.querySelector(s.target));
  const st = steps[i]; if (!st) return endTour(true);
  const t = document.querySelector(st.target), r = t.getBoundingClientRect();
  const ring = h('div', { class: 'tring', style: { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: Math.min(r.height, innerHeight - r.top - 8) + 8 + 'px' } });
  const card = h('div', { class: 'tourcard', role: 'dialog', 'aria-label': st.title },
    h('div', { class: 'tstep' }, `${i + 1} of ${steps.length}`), h('b', {}, st.title), h('p', {}, st.text),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => endTour(true) }, 'Skip'), h('span', { style: { flex: 1 } }),
      i ? h('button', { class: 'btn', onclick: () => startTour(i - 1) }, 'Back') : '',
      h('button', { class: 'btn primary', onclick: () => startTour(i + 1) }, i === steps.length - 1 ? 'Done' : 'Next')));
  tourEl = h('div', { class: 'tour' }, ring, card);
  document.body.append(tourEl);
  const cw = card.offsetWidth, ch = card.offsetHeight;
  let x = r.right + 14, y = r.top;
  if (x + cw > innerWidth - 10) x = r.left - cw - 14;
  if (x < 10) { x = clamp(r.left, 10, innerWidth - cw - 10); y = r.bottom + 14; }
  if (st.target === '#stage') { x = clamp(r.left + r.width / 2 - cw / 2, 10, innerWidth - cw - 10); y = clamp(r.top + 40, 10, innerHeight - ch - 10); }
  card.style.left = x + 'px'; card.style.top = clamp(y, 10, innerHeight - ch - 10) + 'px';
  card.querySelector('.btn.primary').focus();
}
function endTour(done) { if (tourEl) { tourEl.remove(); tourEl = null; } if (done) lsSet('folio-tour-done', '1'); }

/* ───────────────────────── empty page hint ───────────────────────── */
function updateEmptyHint() {
  const el = $('emptyHint'); if (!el || !P) return;
  const empty = !S.preview && !page().elements.some(e => !e.hidden);
  el.classList.toggle('hidden', !empty);
  if (empty && !el.childNodes.length) {
    el.append(h('b', {}, 'This page is empty'), h('p', {}, 'Start from a layout, or add pieces one at a time.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => templatePicker(true) }, 'Use a layout'),
        h('button', { class: 'btn', onclick: () => showTab('insert') }, 'Insert'),
        h('button', { class: 'btn', onclick: () => pickImageFor(null) }, 'Place an image')));
  }
}
