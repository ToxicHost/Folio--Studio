/* ───────────────────────── theme library operations ───────────────────────── */
const PAIRINGS = [
  { name: 'Editorial', fonts: { headline: 'Georgia', body: 'Georgia, Times New Roman', sans: 'Arial, Helvetica' } },
  { name: 'Loud', fonts: { headline: 'Impact, Haettenschweiler, Arial Narrow', body: 'Arial, Helvetica', sans: 'Arial Black, Helvetica Neue, Arial' } },
  { name: 'Modern', fonts: { headline: 'Arial Black, Helvetica Neue, Arial', body: 'Georgia, Times New Roman', sans: 'Arial, Helvetica' } },
  { name: 'Literary', fonts: { headline: 'Palatino Linotype, Palatino, Book Antiqua, Georgia', body: 'Palatino Linotype, Palatino, Book Antiqua, Georgia', sans: 'Trebuchet MS, Verdana' } },
  { name: 'Typewriter', fonts: { headline: 'Courier New, Courier', body: 'Georgia, Times New Roman', sans: 'Courier New, Courier' } },
  { name: 'Friendly', fonts: { headline: 'Trebuchet MS, Verdana', body: 'Verdana, Geneva', sans: 'Trebuchet MS, Verdana' } },
  ...(HAS_PEACH ? [{ name: 'PEACH', fonts: { headline: PEACH_FONTS.headline, body: PEACH_FONTS.body, sans: PEACH_FONTS.sans, script: PEACH_FONTS.script, calligraphy: PEACH_FONTS.calligraphy } }] : []),
];
const THEME_FONT_CHOICES = () => [...new Set([
  ...Object.values(SYS), ...PAIRINGS.flatMap(p => Object.values(p.fonts)), ...COMMON_FONTS, ...uploadedFamilies(), ...(HAS_PEACH ? Object.values(PEACH_FONTS) : []),
])];
function themeFontLabel(v) { return familyList(v)[0] || v; }

function setTheme(id) {
  const t = allThemes().find(x => x.id === id); if (!t) return;
  mutate(() => {
    P.themeId = id;
    if (!t.builtin && !P.customThemes.some(x => x.id === id)) P.customThemes.push(clone(t));
  }, null, { all: true, rebuild: true });
  if (t.needsFonts) attachThemeFonts(t);   // a theme from a kit brings its fonts along
}
/* Edit a custom theme: the project copy and the shared library copy stay in step. */
function editTheme(t, fn, key) {
  mutate(() => {
    fn(t);
    const pc = P.customThemes.find(x => x.id === t.id); if (pc && pc !== t) Object.assign(pc, clone(t));
    else if (!pc && P.themeId === t.id) P.customThemes.push(clone(t));
    const lc = userThemes.find(x => x.id === t.id); if (lc && lc !== t) Object.assign(lc, clone(t)); else if (!lc) userThemes.push(clone(t));
    saveUserThemes();
  }, key, { all: true });
}
function createTheme(base, props = {}) {
  const t = { ...clone(base), id: uid('th'), builtin: false, label: props.label || (base.label + ' copy'), ...props };
  if (!t.colors) t.colors = Object.fromEntries(ROLES.map(r => [r, roleColor(r, page())]));
  t.fonts = { ...BASE_FONTS, ...t.fonts };
  userThemes.push(clone(t)); saveUserThemes();
  mutate(() => { P.customThemes.push(t); P.themeId = t.id; }, null, { all: true, rebuild: true });
  return t;
}
function deleteTheme(id) {
  userThemes = userThemes.filter(x => x.id !== id); saveUserThemes();
  mutate(() => { P.customThemes = P.customThemes.filter(x => x.id !== id); if (P.themeId === id) P.themeId = 'studio'; }, null, { all: true, rebuild: true });
}
function shareTheme(t) {
  const out = { format: 'FOLIO-THEME-1', theme: { label: t.label, colors: t.colors, fonts: t.fonts } };
  download(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), safeName(t.label) + '.folio-theme.json');
  toast('Theme file saved — send it to anyone using Folio');
}
function importThemeObject(o) {
  if (o.format !== 'FOLIO-THEME-1' || !o.theme) throw new Error('That isn’t a Folio theme file.');
  const clean = cleanJSON({ colors: o.theme.colors, fonts: o.theme.fonts }), label = String(o.theme.label || 'Imported theme').slice(0, 60);
  const t = createTheme({ label, colors: clean.colors, fonts: clean.fonts }, { label });
  DESIGN.editing = t.id; renderDesign();
  toast(`Added theme “${t.label}”`);
}
async function importThemeFile(file) {
  try { importThemeObject(JSON.parse(await file.text())); } catch (e) { toast(e.message || 'Couldn’t read that theme'); }
}
async function themeFromImage(assetIdOrFile) {
  let id = assetIdOrFile;
  if (assetIdOrFile instanceof Blob) { const a = await addAsset(assetIdOrFile, { kind: 'image', name: assetIdOrFile.name || 'Theme source' }); id = a.id; }
  const cols = await extractPalette(id);
  if (!cols.length) return toast('Couldn’t find colours in that image');
  const t = createTheme(theme(), { label: 'From ' + ((assets.get(id) || {}).name || 'image').replace(/\.[^.]+$/, ''), colors: paletteFromColors(cols, false), source: cols.map(c => c.hex) });
  DESIGN.editing = t.id; showTab('design'); renderDesign();
  toast('New theme made from the image');
}

/* ───────────────────────── Design tab ───────────────────────── */
const DESIGN = { editing: null, previews: new Map(), epoch: -1 };
const PREVIEW_PFX = 'tvPFX_';
let previewSeq = 0;
/* A sample page in the theme, rendered once and cached by the theme's content. Each call returns the markup with
   fresh element ids, so one preview can sit in several places at once (start screen, Design tab) without id clashes. */
function themePreview(t) {
  if (DESIGN.epoch !== fontEpoch) { DESIGN.previews.clear(); DESIGN.epoch = fontEpoch; }  // text layout depends on the loaded fonts
  const key = t.id + '|' + JSON.stringify([t.colors, t.fonts]);
  let svg = DESIGN.previews.get(key);
  if (svg) DESIGN.previews.delete(key);
  else {
    const pg = instantiateLayout(...findLayout('Cover: Classic masthead'));
    const tv = pg.elements;
    tv.find(e => e.role === 'headline').text = 'Juniper';
    tv.find(e => e.role === 'accent').text = 'Bright pages for loud ideas';
    svg = renderSample(pg, t.id, PREVIEW_PFX, 'Folio');
    if (DESIGN.previews.size >= 120) DESIGN.previews.delete(DESIGN.previews.keys().next().value);  // drop the least recently used
  }
  DESIGN.previews.set(key, svg);
  return svg.split(PREVIEW_PFX).join('tv' + (++previewSeq) + '_');
}
/* Small strip over a theme card's preview when its headline or body font isn't installed (or added to the project; forNewProject: the start screen's version of that). */
function fontBadge(t, forNewProject = false) {
  const miss = themeMissingFonts(t, forNewProject);
  if (!miss.length) return null;
  return h('span', { class: 'tfont', title: `${miss.join(' and ')} ${miss.length > 1 ? 'aren’t' : 'isn’t'} installed on this computer, so the preview uses stand-in fonts. Install the font, or add its file from Fonts in the top bar.` }, 'Fonts not installed');
}
function renderDesign() {
  const root = $('designPanel'); if (!root || root.classList.contains('hidden')) return;
  const keepScroll = root.scrollTop;
  root.replaceChildren();
  const t = theme();
  const editing = DESIGN.editing && allThemes().find(x => x.id === DESIGN.editing && !x.builtin);
  if (editing && editing.id === P.themeId) return themeEditor(root, editing);
  DESIGN.editing = null;
  // current theme
  const fontsLine = [t.fonts.headline, t.fonts.body].map(themeFontLabel).filter((v, i, a) => a.indexOf(v) === i).join(' + ');
  root.append(h('div', { class: 'dsec' },
    h('div', { class: 'dcur' }, h('div', { class: 'dprev', html: themePreview(t) }),
      h('div', { class: 'dcurInfo' }, h('div', { class: 'dlabel' }, 'Current theme'), h('b', {}, t.label), h('small', {}, fontsLine),
        h('div', { class: 'swRow' }, ...ROLES.map(r => h('i', { title: ROLE_LABEL[r], style: { background: roleColor(r, page()) } }))),
        t.builtin
          ? h('button', { class: 'btn primary', onclick: () => { const n = createTheme(t, { label: t.label + ' (mine)' }); DESIGN.editing = n.id; renderDesign(); } }, 'Customize')
          : h('button', { class: 'btn primary', onclick: () => { DESIGN.editing = t.id; renderDesign(); } }, 'Edit theme')))));
  // create row
  const newBtn = h('button', { class: 'btn', html: ICON.plus + ' New theme' });
  newBtn.onclick = () => openMenu([
    { label: 'Start from the current theme', run: () => { const n = createTheme(theme(), { label: 'My theme' }); DESIGN.editing = n.id; renderDesign(); } },
    { label: 'From an image…', run: () => pickThemeImage() },
    { label: 'Import a theme file…', run: () => { $('fileTheme').value = ''; $('fileTheme').click(); } },
  ], newBtn);
  root.append(h('div', { class: 'dsec' }, h('div', { class: 'dhead2' }, h('b', {}, 'Themes'), newBtn),
    h('p', { class: 'note', style: { margin: '0 0 10px' } }, 'Click a theme to apply it to every page. Make your own from scratch, from a built-in one, or from your artwork.'),
    h('div', { class: 'tgrid' }, ...allThemes().map(x => {
      const card = h('button', { class: 'tcard', type: 'button', 'aria-pressed': String(x.id === P.themeId), title: x.label, onclick: () => setTheme(x.id) },
        h('div', { class: 'tprev', html: themePreview(x) }, fontBadge(x)), h('span', {}, x.label, x.builtin ? '' : h('em', {}, ' · yours')));
      return card;
    }))));
  root.scrollTop = keepScroll;
}
function pickThemeImage() {
  const used = new Set(); for (const pg of P.pages) eachElement(pg, e => { if (e.type === 'image' && e.asset) used.add(e.asset); });
  const imgs = [...used].map(id => assets.get(id)).filter(Boolean);
  const upload = () => { const i = h('input', { type: 'file', accept: 'image/*' }); i.onchange = () => { if (i.files[0]) themeFromImage(i.files[0]); }; i.click(); };
  if (!imgs.length) return upload();
  let done;
  const body = h('div', {}, h('p', { class: 'note', style: { marginTop: 0 } }, 'Pick an image already in this project, or upload a new one. Its main colours become the theme’s paper, ink, headline, accent and tint.'),
    h('div', { class: 'imgPick' }, ...imgs.map(a => h('button', { type: 'button', onclick: () => done(a.id) }, h('img', { src: a.url, alt: a.name || '' })))));
  modal({ title: 'Theme from an image', body, actions: [{ label: 'Upload an image…', run: () => { upload(); } }, { label: 'Cancel' }] });
  done = id => { $('dlg').close(); themeFromImage(id); };
}
function themeEditor(root, t) {
  const pg = page();
  const back = h('button', { class: 'btn', onclick: () => { DESIGN.editing = null; renderDesign(); }, html: I('<path d="M12 5l-5 5 5 5"/>') + ' All themes' });
  const name = h('input', { class: 'txt', value: t.label, 'aria-label': 'Theme name' });
  name.addEventListener('input', () => editTheme(t, x => { x.label = name.value; }, 'thname' + t.id));
  name.addEventListener('keydown', e => e.stopPropagation());
  root.append(h('div', { class: 'dsec' }, back, h('div', { class: 'dprev wide', html: themePreview(t) }),
    h('label', { class: 'field', style: { marginTop: '12px' } }, h('span', {}, 'Theme name'), name)));
  // colours
  const chips = h('div', { class: 'palette' });
  for (const r of ROLES) {
    const b = h('button', { class: 'palChip', type: 'button', title: 'Edit ' + ROLE_LABEL[r] }, h('i', { style: { background: t.colors[r] } }));
    b.addEventListener('click', () => openColorPicker(b, { value: t.colors[r], title: ROLE_LABEL[r], allowSwatchRef: false, onPick: v => { editTheme(t, x => { x.colors[r] = v; }, 'thc:' + r + t.id); b.firstChild.style.background = v; }, onClose: renderDesign }));
    chips.append(h('label', {}, b, ROLE_LABEL[r]));
  }
  const cr = contrastRatio(t.colors.paper, t.colors.key);
  const crH = contrastRatio(t.colors.paper, t.colors.headline);
  const warn = cr < 4.5 ? `Body text (ink on paper) is hard to read — contrast ${cr.toFixed(1)}:1, aim for 4.5:1 or more.` : crH < 3 ? `Headlines may be hard to read on the paper — contrast ${crH.toFixed(1)}:1.` : '';
  root.append(h('div', { class: 'dsec' }, h('div', { class: 'dhead2' }, h('b', {}, 'Colours')),
    h('p', { class: 'note', style: { margin: '0 0 8px' } }, 'Paper is the page, ink is body text, headline and accent are your loud colours, tint is for soft fills and empty frames.'),
    chips,
    warn ? h('p', { class: 'note st-bad' }, warn) : h('p', { class: 'note' }, `Readable: ink on paper ${cr.toFixed(1)}:1.`),
    h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { class: 'btn', title: 'Swap paper and ink for a dark or light version', onclick: () => editTheme(t, x => { const c = x.colors; [c.paper, c.key] = [c.key, c.paper]; c.tint = mixHex(c.paper, c.headline, .25); }) }, 'Light ↔ dark'),
      h('button', { class: 'btn', onclick: () => pickThemeImageInto(t) }, 'From an image…'))));
  // fonts
  const pairSel = h('select', { class: 'sel', 'aria-label': 'Font pairing' }, h('option', { value: '' }, 'Choose a pairing…'), ...PAIRINGS.map((p, i) => h('option', { value: i }, p.name)));
  pairSel.addEventListener('change', () => { const p = PAIRINGS[+pairSel.value]; if (p) editTheme(t, x => { Object.assign(x.fonts, p.fonts); }); });
  const rows = FONT_ROLES.map(r => {
    const sel = h('select', { class: 'sel', 'aria-label': FONT_ROLE_LABEL[r] + ' font' });
    const opts = THEME_FONT_CHOICES();
    if (!opts.includes(t.fonts[r])) opts.unshift(t.fonts[r]);
    for (const f of opts) sel.append(h('option', { value: f }, themeFontLabel(f) + (fontStatus(familyList(f)[0]) === 'missing' && !familyList(f).some(x => fontStatus(x) !== 'missing') ? ' (not installed)' : '')));
    sel.append(h('option', { value: '__other' }, 'Another installed font…'));
    sel.value = t.fonts[r];
    sel.addEventListener('change', async () => {
      if (sel.value === '__other') { const v = await promptDialog('Use an installed font', 'Font family name, as your system lists it', ''); if (v && v.trim()) editTheme(t, x => { x.fonts[r] = v.trim(); }); else sel.value = t.fonts[r]; return; }
      editTheme(t, x => { x.fonts[r] = sel.value; });
    });
    const sample = h('div', { class: 'fsample', style: { fontFamily: cssFamilies(t.fonts[r], FONT_FALLBACK[r]), fontWeight: r === 'headline' ? 900 : 400, fontStyle: r === 'script' || r === 'calligraphy' ? 'italic' : 'normal' } }, r === 'headline' ? 'Headline Aa' : r === 'body' ? 'Body text reads like this.' : r === 'sans' ? 'LABELS & CAPTIONS' : 'Handwritten note');
    return h('div', { class: 'frow' }, h('span', { class: 'flab' }, FONT_ROLE_LABEL[r]), sel, sample);
  });
  root.append(h('div', { class: 'dsec' }, h('div', { class: 'dhead2' }, h('b', {}, 'Fonts')),
    h('label', { class: 'field' }, h('span', {}, 'Quick pairing'), pairSel), ...rows,
    h('p', { class: 'note' }, 'Lists include fallbacks so pages look right on both Windows and Mac. Add your own font files from Fonts in the top bar.')));
  root.append(h('div', { class: 'dsec' }, h('div', { class: 'row' },
    h('button', { class: 'btn', onclick: () => shareTheme(t) }, 'Share theme file'),
    h('button', { class: 'btn', onclick: () => { const n = createTheme(t, { label: t.label + ' copy' }); DESIGN.editing = n.id; renderDesign(); } }, 'Duplicate'),
    h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog('Delete theme?', `“${t.label}” will be removed from your themes. Pages using it switch to Studio.`, 'Delete theme')) { DESIGN.editing = null; deleteTheme(t.id); } } }, 'Delete'))));
}
function pickThemeImageInto(t) {
  const i = h('input', { type: 'file', accept: 'image/*' });
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    const a = await addAsset(f, { kind: 'image', name: f.name });
    const cols = await extractPalette(a.id);
    if (cols.length) editTheme(t, x => { x.colors = paletteFromColors(cols, contrastRatio(x.colors.paper, '#000000') < 6); x.source = cols.map(c => c.hex); });
    renderDesign();
  };
  i.click();
}
function showTab(name) {
  const tabs = { design: ['tabDesign', 'designPanel'], pages: ['tabPages', 'pagesPanel'], insert: ['tabInsert', 'insertPanel'], images: ['tabImages', 'imagesPanel'], layers: ['tabLayers', 'layersPanel'] };
  for (const [k, [t, p]] of Object.entries(tabs)) { if (!$(t)) continue; $(t).setAttribute('aria-selected', k === name); $(p).classList.toggle('hidden', k !== name); }
  S.tab = name;
  if (name === 'design') renderDesign();
  if (name === 'insert' && typeof renderInsert === 'function') renderInsert();
  if (name === 'images' && typeof renderImages === 'function') renderImages();
}
