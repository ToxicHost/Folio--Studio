/* ───────────────────────── icons ───────────────────────── */
const I = (d, extra = '') => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  select: I('<path d="M5 3l10 7-4.5 1L13 16l-2 1-2.3-4.8L5 15z" fill="currentColor" stroke="none"/>'),
  text: I('<path d="M4 5V3.5h12V5M10 3.5v13M7.5 16.5h5"/>'),
  image: I('<rect x="3" y="4" width="14" height="12" rx="1.5"/><circle cx="7.5" cy="8" r="1.4"/><path d="M3.5 14.5l4-4 3 3 2-2 4 3.5"/>'),
  rect: I('<rect x="3.5" y="5" width="13" height="10" rx="1"/>'),
  ellipse: I('<ellipse cx="10" cy="10" rx="6.5" ry="5.5"/>'),
  line: I('<path d="M4 16L16 4"/>'),
  vector: I('<path d="M4 15c3-8 9-8 12-10"/><rect x="2.5" y="13.5" width="3" height="3"/><rect x="14.5" y="3.5" width="3" height="3"/>'),
  undo: I('<path d="M7 5L3.5 8.5 7 12"/><path d="M4 8.5h8a4.5 4.5 0 010 9H9"/>'),
  redo: I('<path d="M13 5l3.5 3.5L13 12"/><path d="M16 8.5H8a4.5 4.5 0 000 9h3"/>'),
  eye: I('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.3"/>'),
  eyeOff: I('<path d="M3 3l14 14M8.3 5c.5-.1 1.1-.2 1.7-.2 5 0 8 5.2 8 5.2s-.8 1.4-2.2 2.8M5.3 6.6C3.2 8 2 10 2 10s3 5.5 8 5.5c1.2 0 2.3-.3 3.2-.8"/>'),
  lock: I('<rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.5a3 3 0 016 0V9"/>'),
  unlock: I('<rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.5a3 3 0 015.8-1"/>'),
  plus: I('<path d="M10 4v12M4 10h12"/>'),
  more: I('<circle cx="5" cy="10" r=".6" fill="currentColor"/><circle cx="10" cy="10" r=".6" fill="currentColor"/><circle cx="15" cy="10" r=".6" fill="currentColor"/>'),
  trash: I('<path d="M4 6h12M8 6V4h4v2M5.5 6l.8 10.5h7.4L14.5 6"/>'),
  copy: I('<rect x="7" y="7" width="9.5" height="9.5" rx="1.5"/><path d="M13 7V4.5A1 1 0 0012 3.5H4.5a1 1 0 00-1 1V12a1 1 0 001 1H7"/>'),
  minus: I('<path d="M4 10h12"/>'),
  palette: I('<path d="M10 3a7 7 0 100 14c1 0 1.5-.7 1.2-1.6-.4-1 .2-2 1.3-2H15a2 2 0 002-2A7 7 0 0010 3z"/><circle cx="6.5" cy="9" r=".9" fill="currentColor"/><circle cx="9" cy="6" r=".9" fill="currentColor"/><circle cx="13" cy="6.8" r=".9" fill="currentColor"/>'),
  help: I('<circle cx="10" cy="10" r="7.5"/><path d="M7.8 7.8a2.3 2.3 0 114 1.6c-.9.7-1.8 1.1-1.8 2.3"/><circle cx="10" cy="14.2" r=".5" fill="currentColor"/>'),
  preview: I('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.3" fill="currentColor"/>'),
  alignL: I('<path d="M3.5 3v14"/><rect x="6" y="5" width="9" height="3.5" rx=".7"/><rect x="6" y="11.5" width="6" height="3.5" rx=".7"/>'),
  alignCH: I('<path d="M10 3v14"/><rect x="4.5" y="5" width="11" height="3.5" rx=".7"/><rect x="6.5" y="11.5" width="7" height="3.5" rx=".7"/>'),
  alignR: I('<path d="M16.5 3v14"/><rect x="5" y="5" width="9" height="3.5" rx=".7"/><rect x="8" y="11.5" width="6" height="3.5" rx=".7"/>'),
  alignT: I('<path d="M3 3.5h14"/><rect x="5" y="6" width="3.5" height="9" rx=".7"/><rect x="11.5" y="6" width="3.5" height="6" rx=".7"/>'),
  alignCV: I('<path d="M3 10h14"/><rect x="5" y="4.5" width="3.5" height="11" rx=".7"/><rect x="11.5" y="6.5" width="3.5" height="7" rx=".7"/>'),
  alignB: I('<path d="M3 16.5h14"/><rect x="5" y="5" width="3.5" height="9" rx=".7"/><rect x="11.5" y="8" width="3.5" height="6" rx=".7"/>'),
  distH: I('<path d="M3 3v14M17 3v14"/><rect x="8" y="6" width="4" height="8" rx=".7"/>'),
  distV: I('<path d="M3 3h14M3 17h14"/><rect x="6" y="8" width="8" height="4" rx=".7"/>'),
  front: I('<rect x="7" y="7" width="9" height="9" rx="1" fill="currentColor"/><path d="M4 12.5V5a1 1 0 011-1h7.5"/>'),
  forward: I('<path d="M10 15V5M6 9l4-4 4 4"/>'),
  backward: I('<path d="M10 5v10M6 11l4 4 4-4"/>'),
  back: I('<rect x="4" y="4" width="9" height="9" rx="1"/><path d="M7 16h8a1 1 0 001-1V7" stroke-width="2.2"/>'),
  tL: I('<path d="M3 5h14M3 8.5h9M3 12h14M3 15.5h8"/>'),
  tC: I('<path d="M3 5h14M5.5 8.5h9M3 12h14M6 15.5h8"/>'),
  tR: I('<path d="M3 5h14M8 8.5h9M3 12h14M9 15.5h8"/>'),
  tJ: I('<path d="M3 5h14M3 8.5h14M3 12h14M3 15.5h8"/>'),
  crop: I('<path d="M5.5 2.5v11a1 1 0 001 1h11M2.5 5.5h11a1 1 0 011 1v11"/>'),
  split: I('<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/><path d="M12 4h4v4M8 16H4v-4" stroke-dasharray="1.5 2"/>'),
  upload: I('<path d="M10 13V4M6.5 7.5L10 4l3.5 3.5M4 13v2.5a1 1 0 001 1h10a1 1 0 001-1V13"/>'),
  page: I('<path d="M5 2.5h7l3.5 3.5v11.5H5z"/><path d="M12 2.5V6h3.5"/>'),
  up: I('<path d="M10 15V5M6 9l4-4 4 4"/>'),
  down: I('<path d="M10 5v10M6 11l4 4 4-4"/>'),
};
ICON.flipH = I('<path d="M10 3v14" stroke-dasharray="2 2"/><path d="M7.5 6L3 10l4.5 4z"/><path d="M12.5 6L17 10l-4.5 4z" fill="currentColor"/>');
ICON.flipV = I('<path d="M3 10h14" stroke-dasharray="2 2"/><path d="M6 7.5L10 3l4 4.5z"/><path d="M6 12.5L10 17l4-4.5z" fill="currentColor"/>');
ICON.group = I('<rect x="2.5" y="2.5" width="9" height="9" rx="1.5"/><rect x="8.5" y="8.5" width="9" height="9" rx="1.5"/>');
ICON.spread = I('<rect x="2" y="4.5" width="7.5" height="11" rx="1"/><rect x="10.5" y="4.5" width="7.5" height="11" rx="1"/>');
const TYPE_ICON = { text: ICON.text, image: ICON.image, rect: ICON.rect, ellipse: ICON.ellipse, line: ICON.line, vector: ICON.vector, group: ICON.group,
  texture: I('<circle cx="5" cy="5" r="1.6"/><circle cx="10" cy="5" r="1.6"/><circle cx="15" cy="5" r="1.6"/><circle cx="5" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="15" cy="10" r="1.6"/><circle cx="5" cy="15" r="1.6"/><circle cx="10" cy="15" r="1.6"/><circle cx="15" cy="15" r="1.6"/>') };

/* ───────────────────────── render loop ───────────────────────── */
let needs = {}, rafPending = false, thumbTimer = null, lastInspectorKey = null;
function changed(o = {}) {
  needs = { ...needs, stage: 1, overlay: 1, inspector: 1, layers: 1, thumb: 1, ...o };
  if (!o.nosave) scheduleSave();
  if (!rafPending) { rafPending = true; requestAnimationFrame(flush); }
}
function selectionChanged() { closeQuickEditIfOther(); hideTip(); countFrameHint(); changed({ nosave: true, stage: 0, thumb: 0 }); }
/* A hint on a selected picture: "Double-click or Ctrl+drag to move the picture in its frame". It shows the first few times a picture is
   selected ('folio-frame-hint' counts them) and stops for good once you've moved a picture in its frame either way. Help → "Show the
   tips again" brings it back. */
const FRAME_HINT_TIMES = 6;
let frameHintLast = null;
const frameHintCount = () => +(lsGet('folio-frame-hint') || 0);
function frameHintDone() { lsSet('folio-frame-hint', '99'); }
function countFrameHint() {
  const el = S.sel.length === 1 && elById(S.sel[0]);
  if (!el || el.type !== 'image' || !el.asset) { frameHintLast = null; return; }   // (selecting it again later counts again)
  if (el.id === frameHintLast) return;
  frameHintLast = el.id;
  const n = frameHintCount(); if (n < 99) lsSet('folio-frame-hint', String(n + 1));
}
function flush() {
  rafPending = false;
  const n = needs; needs = {};
  if (!P) return;
  if (n.structure) renderPages();
  if (n.stage) renderStage();
  if (n.overlay || n.stage) renderOverlay();
  const key = `${page().id}|${S.sel.join(',')}|${S.crop || ''}|${S.preview}`;
  if (n.structure || n.rebuild || key !== lastInspectorKey) { lastInspectorKey = key; buildInspector(); }
  else if (n.inspector) syncInspector();
  if (n.layers) renderLayers();
  if (S.tab === 'design' && (n.all || n.rebuild || n.structure)) {
    const ae = document.activeElement, dp = $('designPanel');
    if (dp && dp.contains(ae) && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) dp.querySelectorAll('.dprev').forEach(x => { x.innerHTML = themePreview(theme()); });
    else renderDesign();
  }
  if (S.tab === 'insert') renderInsert();   // previews follow the theme and page colours; it only redraws when those changed
  updateEmptyHint();
  if (n.thumb) scheduleThumbs(n.all || n.structure);
  updateChrome();
}
function scheduleThumbs(all) {
  clearTimeout(thumbTimer);
  const ids = all ? null : page().id;
  thumbTimer = setTimeout(() => {
    for (const pg of P.pages) if (!ids || pg.id === ids || pg.master === ids) renderThumb(pg);   // (a master's change shows on its pages too)
  }, all ? 30 : 300);
}

/* ───────────────────────── stage ───────────────────────── */
const stage = () => $('stage');
/* Spread view: the page you're on with the one it faces, like an open zine. The cover stands alone on the right, then 2|3, 4|5 …
   (odd-numbered pages on the left). The facing page is a clean, non-editing picture; click it to go there. */
function spreadOf(pg) {
  if (!S.spread) return null;
  const real = P.pages.filter(p => !isMaster(p)), i = real.indexOf(pg), rtl = readingRTL();   // reading right to left (manga): the cover stands alone on the left, then 3|2, 5|4 …
  if (i <= 0) return { mateIdx: null, left: rtl };   // (the cover, or a master page, which faces nothing)
  const left = rtl ? i % 2 === 0 : i % 2 === 1, j = left === rtl ? i - 1 : i + 1;
  return { mateIdx: j < real.length ? P.pages.indexOf(real[j]) : null, left };
}
function renderMate() {
  const m = $('mate'), sp = spreadOf(page());
  if (!sp || sp.mateIdx == null) { m.classList.add('hidden'); m.replaceChildren(); return; }
  const mp = P.pages[sp.mateIdx];
  m.classList.remove('hidden'); m.setAttribute('viewBox', `0 0 ${mp.w} ${mp.h}`);
  m.innerHTML = pageInner(mp, { mode: 'export', pfx: 'm_' });
}
function setSpread(on) {
  S.spread = on; lsSet('folio-spread', on ? '1' : '0');
  $('spreadBtn').setAttribute('aria-pressed', String(on));
  if (!P) return;
  leaveGroup(); zoomFit(); changed({ nosave: true, thumb: 0 }); markSpread();
}
/* In the pages panel, the page facing the current one gets a dashed outline. */
function markSpread() {
  const sp = P && spreadOf(page());
  document.querySelectorAll('.pcard').forEach((c, i) => c.classList.toggle('mate', !!sp && sp.mateIdx === i));
}
function layoutBoard() {
  const pg = page(), sc = $('scroller'), wrap = $('canvasWrap'), sp = spreadOf(pg), mate = sp && sp.mateIdx != null ? P.pages[sp.mateIdx] : null;
  const pw = pg.w * S.zoom, ph = pg.h * S.zoom, mw = mate ? mate.w * S.zoom : 0, mh = mate ? mate.h * S.zoom : 0, m = 48;
  const other = sp ? (mate ? mw : pw) : 0;   // the facing half's width (a page standing alone keeps an empty half beside it)
  const W = Math.max(sc.clientWidth, pw + other + 2 * m), Hh = Math.max(sc.clientHeight, Math.max(ph, mh) + 2 * m);
  wrap.style.width = W + 'px'; wrap.style.height = Hh + 'px';
  const x0 = (W - pw - other) / 2, left = x0 + (sp && !sp.left ? other : 0), top = (Hh - ph) / 2;
  for (const s of [stage(), $('overlay')]) { s.style.left = left + 'px'; s.style.top = top + 'px'; s.style.width = pw + 'px'; s.style.height = ph + 'px'; }
  $('overlay').setAttribute('width', pw); $('overlay').setAttribute('height', ph);
  if (mate) { const e = $('mate'); e.style.left = (x0 + (sp.left ? pw : 0)) + 'px'; e.style.top = (Hh - mh) / 2 + 'px'; e.style.width = mw + 'px'; e.style.height = mh + 'px'; }
  $('zoomPct').textContent = Math.round(S.zoom * 100) + '%';
  drawRulers();
}

/* ───────────────────────── rulers ───────────────────────── */
const RULER_UNITS = { in: { label: 'in', per: dpi => dpi }, mm: { label: 'mm', per: dpi => dpi / 25.4 }, px: { label: 'px', per: () => 1 } };   // page points per unit
const RULER = 20;
/* Show or hide the rulers: they take a strip off the top and left of the board, so the board lays itself out again. */
function applyRulerMode() {
  $('board').classList.toggle('rulers', !!S.rulers);
  for (const id of ['rulerTop', 'rulerLeft', 'rulerCorner']) $(id).classList.toggle('hidden', !S.rulers);
}
function setRulers(on) {
  S.rulers = on; lsSet('folio-rulers', on ? '1' : '0');
  applyRulerMode();
  if (P) { layoutBoard(); renderOverlay(); positionQuickEdit(); }
}
function drawRulers() {
  if (!S.rulers || !P) return;
  const sr = $('scroller').getBoundingClientRect(), r = stage().getBoundingClientRect();
  drawRuler($('rulerTop'), sr.width, r.left - sr.left, false, page().w);
  drawRuler($('rulerLeft'), sr.height, r.top - sr.top, true, page().h);
  $('rulerCorner').textContent = (RULER_UNITS[S.rulerUnit] || RULER_UNITS.in).label;
}
/* One ruler, drawn on its own canvas. `origin` is where the page's edge is, in pixels along the ruler; `extent` is the page's size on this axis. */
function drawRuler(el, length, origin, vertical, extent) {
  let cv = el.firstChild;
  if (!cv) { cv = document.createElement('canvas'); el.append(cv); }
  const dpr = window.devicePixelRatio || 1, long = Math.max(1, Math.round(length)), W = vertical ? RULER : long, H = vertical ? long : RULER;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const cx = cv.getContext('2d'); cx.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement), faint = css.getPropertyValue('--faint').trim() || '#7D737E', muted = css.getPropertyValue('--muted').trim() || '#A99FA9';
  const per = (RULER_UNITS[S.rulerUnit] || RULER_UNITS.in).per(P.dpi || 300) * S.zoom;   // pixels per unit
  let step = 1, div = 10;
  search: for (let exp = -3; exp <= 7; exp++) for (const [b, d] of [[1, 10], [2, 4], [5, 5]]) if (b * 10 ** exp * per >= 64) { step = b * 10 ** exp; div = d; break search; }
  cx.fillStyle = 'rgba(255,255,255,.06)';   // the page's own stretch of the ruler
  if (vertical) cx.fillRect(0, origin, RULER, extent * S.zoom); else cx.fillRect(origin, 0, extent * S.zoom, RULER);
  const minor = step / div, k0 = Math.floor(-origin / per / minor), k1 = Math.ceil((long - origin) / per / minor);
  cx.strokeStyle = faint; cx.fillStyle = muted; cx.lineWidth = 1; cx.font = '9px system-ui, sans-serif'; cx.textBaseline = 'top';
  cx.beginPath();
  for (let k = k0; k <= k1; k++) {
    const pos = Math.round(origin + k * minor * per) + .5, major = k % div === 0, tick = major ? 12 : (div % 2 === 0 && k % (div / 2) === 0 ? 8 : 4);
    if (vertical) { cx.moveTo(RULER, pos); cx.lineTo(RULER - tick, pos); } else { cx.moveTo(pos, RULER); cx.lineTo(pos, RULER - tick); }
  }
  cx.stroke();
  for (let k = k0; k <= k1; k++) {
    if (k % div) continue;
    const pos = origin + k * minor * per, text = String(Math.round(k * minor * 1000) / 1000);
    if (vertical) { cx.save(); cx.translate(2, pos - 3); cx.rotate(-Math.PI / 2); cx.textAlign = 'right'; cx.fillText(text, 0, 0); cx.restore(); }
    else { cx.textAlign = 'left'; cx.fillText(text, pos + 3, 2); }
  }
}
function setupRulers() {
  // pulling from a ruler makes a guide: from the top ruler a horizontal one, from the left a vertical one
  for (const [id, axis] of [['rulerTop', 'h'], ['rulerLeft', 'v']]) $(id).addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || S.preview || !P) return;
    ev.preventDefault(); startDrag({ kind: 'guide', axis, index: null, create: true }); $('scroller').setPointerCapture(ev.pointerId);
  });
  $('rulerCorner').addEventListener('click', () => {
    const keys = Object.keys(RULER_UNITS); S.rulerUnit = keys[(keys.indexOf(S.rulerUnit) + 1) % keys.length]; lsSet('folio-ruler-unit', S.rulerUnit);
    drawRulers(); toast('Rulers in ' + { in: 'inches', mm: 'millimetres', px: 'page pixels' }[S.rulerUnit]);
  });
  $('scroller').addEventListener('scroll', drawRulers);
}
function renderStage() {
  const pg = page(), st = stage();
  st.setAttribute('viewBox', `0 0 ${pg.w} ${pg.h}`);
  layoutBoard();
  st.innerHTML = pageInner(pg, { mode: S.preview ? 'export' : 'edit', pfx: 's_' });
  renderMate();
  const lockedIn = e => { const g = st.querySelector(`[data-id="${e.id}"]`); if (g) g.setAttribute('pointer-events', 'none'); };
  if (!S.preview) eachElement(pg, (e, parent) => { if (e.locked && (!parent || parent.id === S.inGroup)) lockedIn(e); });
}
function toPage(ev) { const r = stage().getBoundingClientRect(); return [(ev.clientX - r.left) / S.zoom, (ev.clientY - r.top) / S.zoom]; }

/* ───────────────────────── overlay ───────────────────────── */
let guides = [], marquee = null, hoverId = null;
const HANDLES = { nw: [0, 0], n: [.5, 0], ne: [1, 0], e: [1, .5], se: [1, 1], s: [.5, 1], sw: [0, 1], w: [0, .5] };
function handlesFor(el) {
  if (el.locked) return [];
  if (el.type === 'line') return ['w', 'e'];
  if (el.type === 'text') return ['nw', 'ne', 'e', 'se', 'sw', 'w'];
  return Object.keys(HANDLES);
}
/* What the page itself marks out, drawn under the selection: the bleed (a tinted strip with the trim line inside it), the safe margin
   (dashed), and the guides you've pulled from the rulers. None of it is exported. */
function pageGuidesSVG(pg, z) {
  let s = '';
  const b = bleedOf(pg), m = pg.margin > 0 ? b + pg.margin : 0, W = pg.w * z, H = pg.h * z;
  if (b) s += `<path d="M0 0H${W}V${H}H0Z M${b * z} ${b * z}H${W - b * z}V${H - b * z}H${b * z}Z" fill="rgba(229,69,43,.14)" fill-rule="evenodd"/><rect class="trim" x="${b * z}" y="${b * z}" width="${W - 2 * b * z}" height="${H - 2 * b * z}"/>`;
  if (m) s += `<rect class="mg" x="${m * z}" y="${m * z}" width="${Math.max(0, W - 2 * m * z)}" height="${Math.max(0, H - 2 * m * z)}"/>`;
  const g = pg.guides;
  if (g && S.guidesOn !== false) {
    const gone = d => drag && drag.kind === 'guide' && drag.out && d.axis === drag.axis && d.index === drag.index ? ' rm' : '';
    (g.v || []).forEach((x, i) => { s += `<line class="pgd${gone({ axis: 'v', index: i })}" x1="${x * z}" y1="-4000" x2="${x * z}" y2="8000"/>`; });
    (g.h || []).forEach((y, i) => { s += `<line class="pgd${gone({ axis: 'h', index: i })}" x1="-4000" y1="${y * z}" x2="8000" y2="${y * z}"/>`; });
  }
  return s;
}
function renderOverlay() {
  const ov = $('overlay'), z = S.zoom;
  if (S.preview) { ov.innerHTML = ''; return; }
  const sel = selEls();
  const poly = (el, cls, extra = '') => `<polygon points="${corners(el).map(p => (p[0] * z) + ',' + (p[1] * z)).join(' ')}" fill="none" class="${cls}" ${extra}/>`;
  let s = '<style>.sb{stroke:var(--select);stroke-width:1.5}.hv{stroke:var(--select);stroke-width:1;opacity:.7}.hd{fill:#fff;stroke:var(--select);stroke-width:1.5}.gd{stroke:#FF5FA2;stroke-width:1}.gl{fill:#FF5FA2;font:600 10px system-ui,sans-serif;paint-order:stroke;stroke:#2B272D;stroke-width:3px;stroke-linejoin:round}.cr{stroke:#fff;stroke-width:1;stroke-dasharray:4 4;opacity:.8}.pgd{stroke:#35C9E8;stroke-width:1}.pgd.rm{opacity:.35;stroke-dasharray:4 3}.mg{fill:none;stroke:#35C9E8;stroke-width:1;stroke-dasharray:5 4}.trim{fill:none;stroke:#E5452B;stroke-width:1}</style>';
  s += pageGuidesSVG(page(), z);
  const hv = hoverId && !S.sel.includes(hoverId) && elById(hoverId);
  if (hv && !drag) s += poly(hv, 'hv');
  const gg = drag && drag.kind === 'gutter' ? drag.grp : !drag ? hoverGutter : null;
  if (gg) s += gutterStrips(gg, z);
  if (S.crop) {
    const el = elById(S.crop), d = el && imageDraw(el);
    if (d) {
      const pts = [[d.x, d.y], [d.x + d.w, d.y], [d.x + d.w, d.y + d.h], [d.x, d.y + d.h]].map(([u, v]) => toWorld(el, u, v));
      s += `<polygon points="${pts.map(p => p[0] * z + ',' + p[1] * z).join(' ')}" fill="rgba(139,114,255,.08)" class="sb" stroke-dasharray="6 4"/>`;
      s += poly(el, 'sb');
    }
  } else {
    if (S.inGroup) { const g = page().elements.find(e => e.id === S.inGroup); if (g) s += poly(g, 'cr'); }  // the group being edited, dashed
    for (const el of sel) s += poly(el, 'sb', el.type === 'line' ? 'stroke-width="2"' : '');
    if (sel.length > 1) { const b = unionBox(sel); s += `<rect x="${b.x * z}" y="${b.y * z}" width="${b.w * z}" height="${b.h * z}" fill="none" class="sb" stroke-dasharray="4 3" opacity=".7"/>`; }
    if (sel.length === 1) {
      const el = sel[0];
      for (const k of handlesFor(el)) {
        const [u, v] = HANDLES[k];
        const [x, y] = toWorld(el, u * el.w, el.type === 'line' ? 0 : v * el.h);
        s += `<rect class="h hd" data-h="${k}" x="${x * z - 4.5}" y="${y * z - 4.5}" width="9" height="9" rx="1.5" style="cursor:${cursorFor(k, el.rot)}"/>`;
      }
      if (el.type === 'image' && !el.locked && panelPoly(el)) {   // a diagonal panel: its outline, and a dot on each corner to drag
        const pts = panelPoly(el).map(q => toWorld(el, q[0], q[1]));
        s += `<polygon points="${pts.map(q => q[0] * z + ',' + q[1] * z).join(' ')}" fill="none" class="sb" stroke-dasharray="5 3"/>`;
        pts.forEach((q, i) => { s += `<circle class="h hd" data-h="pv${i}" cx="${q[0] * z}" cy="${q[1] * z}" r="6" style="cursor:crosshair;fill:var(--peach)"/>`; });
      }
      if (el.type === 'text' && el.balloon && !el.locked) {   // a balloon's size (four diamonds on its edge) and its tail (drag the tip to point at whoever is speaking)
        const g = balloonGeo(el, textLayoutFor(el, page())), bs = g.size;
        for (const [side, dx, dy] of [['e', bs.rx, 0], ['w', -bs.rx, 0], ['n', 0, -bs.ry], ['s', 0, bs.ry]]) {
          const [x, y] = toWorld(el, bs.cx + dx, bs.cy + dy);
          s += `<rect class="h hd" data-h="b${side}" x="${x * z - 4.5}" y="${y * z - 4.5}" width="9" height="9" transform="rotate(${45 + el.rot} ${x * z} ${y * z})" style="cursor:${cursorFor(side, el.rot)};fill:var(--peach)"/>`;
        }
        if (g.tip) { const [x, y] = toWorld(el, g.tip[0], g.tip[1]); s += `<circle class="h hd" data-h="tail" cx="${x * z}" cy="${y * z}" r="6.5" style="cursor:crosshair;fill:var(--peach)"/>`; }
      }
      if (el.type === 'image' && el.asset && !el.locked && !drag && frameHintCount() <= FRAME_HINT_TIMES) {
        const b = aabb(el), t = 'Double-click or Ctrl+drag to move the picture in its frame', w = t.length * 6.1 + 20, cx = (b.x + b.w / 2) * z, y = (b.y + b.h) * z - 14;
        if (b.w * z > 120) s += `<g pointer-events="none" class="frameHint"><rect x="${r2(cx - w / 2)}" y="${r2(y - 13)}" width="${r2(w)}" height="22" rx="11" fill="#2B272D" opacity=".9"/><text x="${r2(cx)}" y="${r2(y + 2)}" text-anchor="middle" fill="#fff" style="font:500 11px system-ui,sans-serif">${t}</text></g>`;
      }
      if (!el.locked) {
        const top = toWorld(el, el.w / 2, 0), off = 26;
        const nx = Math.sin(el.rot * DEG), ny = -Math.cos(el.rot * DEG);
        const rx = top[0] * z + nx * off, ry = top[1] * z + ny * off;
        if (el.type !== 'line') s += `<line x1="${top[0] * z}" y1="${top[1] * z}" x2="${rx}" y2="${ry}" class="sb"/>`;
        const [lx, ly] = el.type === 'line' ? toWorld(el, el.w / 2, 0) : [0, 0];
        const cx = el.type === 'line' ? lx * z + nx * off : rx, cy = el.type === 'line' ? ly * z + ny * off : ry;
        s += `<circle class="h hd" data-h="rot" cx="${cx}" cy="${cy}" r="5.5" style="cursor:grab"/>`;
      }
    }
  }
  for (const g of guides) {
    if ('v' in g) s += `<line x1="${g.v * z}" y1="-4000" x2="${g.v * z}" y2="8000" class="gd"/>`;
    else if ('h' in g) s += `<line x1="-4000" y1="${g.h * z}" x2="8000" y2="${g.h * z}" class="gd"/>`;
    else if (g.gap) {  // an equal-gap marker: a measured span between two boxes, with a tick at each end
      const { ax, a0, a1, c } = g.gap, t = 5, label = Math.round(a1 - a0);
      const [x1, y1, x2, y2] = ax === 'x' ? [a0 * z, c * z, a1 * z, c * z] : [c * z, a0 * z, c * z, a1 * z];
      s += `<g class="gp"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="gd"/>` +
        (ax === 'x' ? `<line x1="${x1}" y1="${y1 - t}" x2="${x1}" y2="${y1 + t}" class="gd"/><line x1="${x2}" y1="${y2 - t}" x2="${x2}" y2="${y2 + t}" class="gd"/>`
          : `<line x1="${x1 - t}" y1="${y1}" x2="${x1 + t}" y2="${y1}" class="gd"/><line x1="${x2 - t}" y1="${y2}" x2="${x2 + t}" y2="${y2}" class="gd"/>`) +
        `<text x="${(x1 + x2) / 2 + (ax === 'x' ? 0 : 8)}" y="${(y1 + y2) / 2 + (ax === 'x' ? -8 : 3)}" text-anchor="${ax === 'x' ? 'middle' : 'start'}" class="gl">${label}</text></g>`;
    }
  }
  if (marquee) s += `<rect x="${Math.min(marquee[0], marquee[2]) * z}" y="${Math.min(marquee[1], marquee[3]) * z}" width="${Math.abs(marquee[2] - marquee[0]) * z}" height="${Math.abs(marquee[3] - marquee[1]) * z}" fill="rgba(139,114,255,.12)" class="sb" stroke-width="1"/>`;
  ov.innerHTML = s;
}
function cursorFor(k, rot) {
  const base = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 }[k];
  const a = ((base + rot) % 180 + 180) % 180;
  return a < 22.5 || a >= 157.5 ? 'ns-resize' : a < 67.5 ? 'nesw-resize' : a < 112.5 ? 'ew-resize' : 'nwse-resize';
}

/* ───────────────────────── pointer interaction ───────────────────────── */
let drag = null, spaceDown = false;
function startDrag(d) { drag = { ...d, snap: snap(), pushed: false }; }
function ensurePushed() { if (!drag.pushed) { HIST.undo.push(drag.snap); if (HIST.undo.length > 200) HIST.undo.shift(); HIST.redo.length = 0; HIST.key = null; drag.pushed = true; } }

function onPointerDown(ev) {
  if (!P) return;
  const board = $('board');
  if (ev.target.closest('.quickEdit')) return;
  if (ev.button === 1 || (ev.button === 0 && spaceDown)) {
    ev.preventDefault();
    const sc = $('scroller');
    drag = { kind: 'pan', x: ev.clientX, y: ev.clientY, sl: sc.scrollLeft, st: sc.scrollTop };
    board.classList.add('panning');
    sc.setPointerCapture(ev.pointerId);
    return;
  }
  if (ev.button !== 0 || S.preview) return;
  if (ev.target.closest('#mate')) { const sp = spreadOf(page()); ev.preventDefault(); if (sp && sp.mateIdx != null) goPage(sp.mateIdx); return; }   // the facing page: go and work on it
  const p = toPage(ev);
  closeMenus();
  if (S.tool !== 'select' && S.tool !== 'image') {
    ev.preventDefault();
    startDrag({ kind: 'draw', tool: S.tool, start: p, cur: p });
    $('scroller').setPointerCapture(ev.pointerId);
    return;
  }
  const hEl = ev.target.closest('[data-h]');
  if (hEl && S.sel.length === 1) {
    ev.preventDefault();
    const el = elById(S.sel[0]), k = hEl.dataset.h;
    if (k === 'rot') {
      const c = el.type === 'line' ? toWorld(el, el.w / 2, 0) : toWorld(el, el.w / 2, el.h / 2);
      startDrag({ kind: 'rotate', id: el.id, orig: clone(el), center: c, a0: Math.atan2(p[1] - c[1], p[0] - c[0]) });
    } else if (k === 'tail') startDrag({ kind: 'tail', id: el.id });
    else if (/^b[nsew]$/.test(k)) { startDrag({ kind: 'bsize', id: el.id, side: k[1] }); showTip('balloon'); }
    else if (/^pv\d+$/.test(k)) startDrag({ kind: 'vertex', id: el.id, i: +k.slice(2) });
    else startDrag({ kind: 'resize', id: el.id, h: k, orig: clone(el) });
    $('scroller').setPointerCapture(ev.pointerId);
    return;
  }
  const gh = !S.crop && guideAt(ev);   // a guide: within a few pixels of one, it's the guide you grab, not what's under it
  if (gh) { ev.preventDefault(); startDrag({ kind: 'guide', ...gh, create: false }); $('scroller').setPointerCapture(ev.pointerId); return; }
  const gt = gutterHit(ev);   // the strip between two panels: drag it to resize both
  if (gt) { ev.preventDefault(); startGutterDrag(gt, p, ev.shiftKey); showTip('gutter'); $('scroller').setPointerCapture(ev.pointerId); return; }
  const g = ev.target.closest('#stage [data-id]');
  let id = g && g.dataset.id;
  if (S.crop) {
    if (id === S.crop) { const el = elById(id); startDrag({ kind: 'crop', id, start: p, ox: el.ox, oy: el.oy }); $('scroller').setPointerCapture(ev.pointerId); return; }
    S.crop = null; hint();
  }
  if (S.inGroup) {  // a click on anything but the group's own pieces finishes editing inside it
    const grp = page().elements.find(e => e.id === S.inGroup);
    if (!(id && grp && grp.children.some(c => c.id === id))) exitGroup();
  }
  if (id && ev.altKey) {
    const stack = [];
    for (const n of document.elementsFromPoint(ev.clientX, ev.clientY)) { const d = n.closest && n.closest('#stage [data-id]'); if (d && !stack.includes(d.dataset.id)) stack.push(d.dataset.id); }
    const at = stack.indexOf(S.sel[0]);
    if (at >= 0) id = stack[(at + 1) % stack.length];
  }
  if (id && (ev.ctrlKey || ev.metaKey) && !ev.shiftKey) {   // Ctrl+drag a picture: slide it inside its frame (a Ctrl+click still adds to the selection)
    const el = elById(id);
    if (el && el.type === 'image' && el.asset && !el.locked) { ev.preventDefault(); startDrag({ kind: 'framepan', id, start: p, ox: +el.ox || 0, oy: +el.oy || 0, moved: false }); $('scroller').setPointerCapture(ev.pointerId); return; }
  }
  if (id) {
    ev.preventDefault();
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { S.sel = S.sel.includes(id) ? S.sel.filter(x => x !== id) : [...S.sel, id]; selectionChanged(); if (!S.sel.includes(id)) return; }
    else if (!S.sel.includes(id)) { S.sel = [id]; selectionChanged(); }
    const movable = selEls().filter(e => !e.locked);
    startDrag({ kind: 'move', start: p, hitId: id, orig: new Map(movable.map(e => [e.id, [e.x, e.y]])), box: unionBox(movable), moved: false });
    $('scroller').setPointerCapture(ev.pointerId);
    return;
  }
  // empty canvas: marquee
  if (!ev.shiftKey && S.sel.length) { S.sel = []; selectionChanged(); }
  startDrag({ kind: 'marquee', start: p, base: [...S.sel] });
  $('scroller').setPointerCapture(ev.pointerId);
}

/* The boxes that moving and resizing line up with: everything visible on the page except what's being worked on (and, inside a group,
   the group's other pieces in place of the group itself). */
function snapBoxes(exclude) {
  const pg = page(), out = [];
  const add = e => { if (e.hidden || exclude.has(e.id)) return; const b = aabb(e); if (b.w > pg.w * 1.5) return; out.push({ ...b, line: e.type === 'line' }); };
  for (const e of pg.elements) { if (e.id === S.inGroup) for (const c of e.children) add(worldView(c, e)); else add(e); }
  return out;
}
function snapTargets(others) {
  const pg = page(), tx = [0, pg.w / 2, pg.w], ty = [0, pg.h / 2, pg.h];
  const bl = bleedOf(pg), mg = pg.margin > 0 ? bl + pg.margin : 0;   // the trim line, the safe margin, and the guides you've pulled out
  if (bl) { tx.push(bl, pg.w - bl); ty.push(bl, pg.h - bl); }
  if (mg) { tx.push(mg, pg.w - mg); ty.push(mg, pg.h - mg); }
  if (pg.guides && S.guidesOn !== false) { tx.push(...(pg.guides.v || [])); ty.push(...(pg.guides.h || [])); }
  for (const b of others) { tx.push(b.x, b.x + b.w / 2, b.x + b.w); if (b.line) ty.push(b.y); else ty.push(b.y, b.y + b.h / 2, b.y + b.h); }
  return [tx, ty];
}
/* Equal spacing along one axis: where the moving box m would sit between two neighbours with the same gap each side, or the same
   distance from a neighbour as that neighbour is from the one beyond it. Returns { adjust, draw(m) } for the nearest such place
   within thr, where draw(m) gives the gap markers for m's final position. */
function spacingSnap(m, others, thr, axis) {
  const x = axis === 'x', P0 = x ? 'x' : 'y', S0 = x ? 'w' : 'h', P1 = x ? 'y' : 'x', S1 = x ? 'h' : 'w';
  const across = (a, b) => a[P1] < b[P1] + b[S1] && a[P1] + a[S1] > b[P1], end = b => b[P0] + b[S0];
  const near = others.filter(b => across(b, m));
  const l = near.filter(b => end(b) <= m[P0] + thr).sort((a, b) => end(b) - end(a))[0], r = near.filter(b => b[P0] >= end(m) - thr).sort((a, b) => a[P0] - b[P0])[0];
  const cands = [];
  const seg = (a, b) => { const lo = Math.max(a[P1], b[P1]), hi = Math.min(a[P1] + a[S1], b[P1] + b[S1]); return { gap: { ax: axis, a0: end(a), a1: b[P0], c: hi > lo ? (lo + hi) / 2 : (a[P1] + a[S1] / 2 + b[P1] + b[S1] / 2) / 2 } }; };
  if (l && r && r[P0] - end(l) > m[S0]) cands.push({ to: (end(l) + r[P0] - m[S0]) / 2, segs: [[l, 'm'], ['m', r]] });
  if (l) { const ll = others.filter(b => b !== l && across(b, l) && end(b) < l[P0] - 1).sort((a, b) => end(b) - end(a))[0]; if (ll) cands.push({ to: end(l) + (l[P0] - end(ll)), segs: [[ll, l], [l, 'm']] }); }
  if (r) { const rr = others.filter(b => b !== r && across(b, r) && b[P0] > end(r) + 1).sort((a, b) => a[P0] - b[P0])[0]; if (rr) cands.push({ to: r[P0] - (rr[P0] - end(r)) - m[S0], segs: [['m', r], [r, rr]] }); }
  let best = null;
  for (const c of cands) { const d = Math.abs(c.to - m[P0]); if (d <= thr && (!best || d < best.d)) best = { ...c, d }; }
  if (!best) return null;
  return { adjust: best.to - m[P0], draw: mm => best.segs.map(([a, b]) => seg(a === 'm' ? mm : a, b === 'm' ? mm : b)) };
}
function snapMove(box, dx, dy, exclude, alt) {
  guides = [];
  if (alt || !box) return [dx, dy];
  const thr = 6 / S.zoom, others = snapBoxes(exclude), [tx, ty] = snapTargets(others);
  const best = (vals, targets) => { let bd = thr + 1, adj = 0, at = null; for (const v of vals) for (const t of targets) { const d = Math.abs(t - v); if (d < bd) { bd = d; adj = t - v; at = t; } } return bd <= thr ? [adj, at] : [0, null]; };
  const [ax, gx] = best([box.x + dx, box.x + box.w / 2 + dx, box.x + box.w + dx], tx);
  const [ay, gy] = best([box.y + dy, box.y + box.h / 2 + dy, box.y + box.h + dy], ty);
  if (gx != null) guides.push({ v: gx });
  if (gy != null) guides.push({ h: gy });
  let rx = dx + ax, ry = dy + ay;
  // equal gaps, on an axis where nothing lined up
  const m = { x: box.x + rx, y: box.y + ry, w: box.w, h: box.h }, draws = [];
  const sx = gx == null && spacingSnap(m, others, thr, 'x'); if (sx) { rx += sx.adjust; m.x += sx.adjust; draws.push(sx.draw); }
  const sy = gy == null && spacingSnap(m, others, thr, 'y'); if (sy) { ry += sy.adjust; m.y += sy.adjust; draws.push(sy.draw); }
  for (const d of draws) guides.push(...d(m));
  return [rx, ry];
}

/* ── guides pulled from the rulers (page.guides = { v: [x…], h: [y…] }) ── */
/* The guide under the pointer, if guides are showing and one is within 3 screen pixels. */
function guideAt(ev) {
  const g = page().guides;
  if (!g || S.guidesOn === false || S.preview) return null;
  const r = stage().getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
  for (const [i, gx] of (g.v || []).entries()) if (Math.abs(gx * S.zoom - x) <= 3) return { axis: 'v', index: i };
  for (const [i, gy] of (g.h || []).entries()) if (Math.abs(gy * S.zoom - y) <= 3) return { axis: 'h', index: i };
  return null;
}
function moveGuide(ev, p) {
  const d = drag, sr = $('scroller').getBoundingClientRect(), pg = page();
  const inside = ev.clientX >= sr.left && ev.clientX <= sr.right && ev.clientY >= sr.top && ev.clientY <= sr.bottom;
  if (d.create && d.index == null) { if (!inside) return; ensurePushed(); pg.guides = pg.guides || { v: [], h: [] }; pg.guides[d.axis] = pg.guides[d.axis] || []; d.index = pg.guides[d.axis].push(0) - 1; }
  if (d.index == null) return;
  ensurePushed();
  d.out = !inside;   // taken back off the page (onto a ruler or out of the board), it goes when you let go
  pg.guides[d.axis][d.index] = Math.round(d.axis === 'v' ? p[0] : p[1]);
  changed({ stage: 0, inspector: 0, layers: 0, thumb: 0, nosave: true });
}
function finishGuide(d) {
  const pg = page();
  if (pg.guides && d.index != null) {
    const arr = pg.guides[d.axis];
    if (d.out) { arr.splice(d.index, 1); if (d.create && d.pushed) HIST.undo.pop(); }   // made and thrown away in one go: nothing to undo
    pg.guides.v = [...new Set(pg.guides.v || [])]; pg.guides.h = [...new Set(pg.guides.h || [])];
    if (!pg.guides.v.length && !pg.guides.h.length) delete pg.guides;
  }
  changed({ all: false });
}
function clearGuides() {
  if (!page().guides) return toast('There are no guides on this page');
  mutate(() => { delete page().guides; });
}
function onPointerMove(ev) {
  if (!drag) {
    if (S.preview) return;
    const gh = guideAt(ev), sc = $('scroller'), gt = gh ? null : gutterHit(ev);
    sc.style.cursor = gh ? (gh.axis === 'v' ? 'col-resize' : 'row-resize') : gt ? (gt.axis === 'v' ? 'col-resize' : 'row-resize') : '';
    const g = ev.target.closest && ev.target.closest('#stage [data-id]');
    const id = gt ? null : g ? g.dataset.id : null;
    const grp = gt ? gutterGroup(page(), gt, ev.shiftKey) : null, gkey = grp ? grp.run.map(q => q.a.id + q.b.id).join() : '';
    if (id !== hoverId || gkey !== (hoverGutter ? hoverGutter.run.map(q => q.a.id + q.b.id).join() : '')) { hoverId = id; hoverGutter = grp; renderOverlay(); }
    return;
  }
  if (drag.kind === 'pan') { const sc = $('scroller'); sc.scrollLeft = drag.sl - (ev.clientX - drag.x); sc.scrollTop = drag.st - (ev.clientY - drag.y); return; }
  const p = toPage(ev);
  const pg = page();
  if (drag.kind === 'guide') return moveGuide(ev, p);
  if (drag.kind === 'move') {
    let dx = p[0] - drag.start[0], dy = p[1] - drag.start[1];
    if (!drag.moved && Math.hypot(dx, dy) * S.zoom < 3) return;
    drag.moved = true; ensurePushed();
    if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    [dx, dy] = snapMove(drag.box, dx, dy, new Set(drag.orig.keys()), ev.altKey);
    for (const [id, [x, y]] of drag.orig) { const e = elById(id); if (e) { e.x = r2(x + dx); e.y = r2(y + dy); } }
    changed({ thumb: 0, layers: 0, nosave: true });
  } else if (drag.kind === 'resize') {
    ensurePushed(); doResize(p, ev.shiftKey, ev.altKey); changed({ thumb: 0, layers: 0, nosave: true });
  } else if (drag.kind === 'rotate') {
    ensurePushed();
    const el = elById(drag.id), o = drag.orig, c = drag.center;
    let a = o.rot + (Math.atan2(p[1] - c[1], p[0] - c[0]) - drag.a0) / DEG;
    a = ((a + 180) % 360 + 360) % 360 - 180;
    if (ev.shiftKey) a = Math.round(a / 15) * 15; else if (Math.abs(a) < 1.2) a = 0;
    el.rot = r2(a);
    const half = el.type === 'line' ? [o.w / 2, 0] : [o.w / 2, o.h / 2];
    const cs = Math.cos(a * DEG), sn = Math.sin(a * DEG);
    el.x = r2(c[0] - (half[0] * cs - half[1] * sn)); el.y = r2(c[1] - (half[0] * sn + half[1] * cs));
    changed({ thumb: 0, layers: 0, nosave: true });
  } else if (drag.kind === 'vertex') {   // a corner of a diagonal panel; it catches on the frame's edges
    ensurePushed();
    const el = elById(drag.id), [lx, ly] = toLocal(el, p[0], p[1]), tol = 8 / S.zoom, edge = (v, size) => v < tol ? 0 : size - v < tol ? size : v;
    el.poly[drag.i] = [round4(clamp(edge(lx, el.w) / el.w, 0, 1)), round4(clamp(edge(ly, el.h) / el.h, 0, 1))]; delete el.lean;
    changed({ thumb: 0, layers: 0, nosave: true });
  } else if (drag.kind === 'gutter') {
    dragGutter(p, ev); renderOverlay();
  } else if (drag.kind === 'bsize') {   // the balloon grows or shrinks about its middle: only its padding changes, the words stay as they are
    ensurePushed();
    const el = elById(drag.id), [lx, ly] = toLocal(el, p[0], p[1]), c = balloonGeo(el, textLayoutFor(el, page())).size;
    const half = drag.side === 'e' ? lx - c.cx : drag.side === 'w' ? c.cx - lx : drag.side === 'n' ? c.cy - ly : ly - c.cy;   // how far out the pointer is on that side (negative once it's past the middle)
    if (drag.side === 'e' || drag.side === 'w') el.balloon.padX = r2(Math.max(0, half / c.k - c.tw2));
    else el.balloon.padY = r2(Math.max(0, half / c.k - c.th2));
    changed({ thumb: 0, layers: 0, nosave: true });
  } else if (drag.kind === 'tail') {
    ensurePushed();
    const el = elById(drag.id), [lx, ly] = toLocal(el, p[0], p[1]);
    el.balloon.tx = r2(lx); el.balloon.ty = r2(ly);
    changed({ thumb: 0, layers: 0, nosave: true });
  } else if (drag.kind === 'marquee') {
    marquee = [drag.start[0], drag.start[1], p[0], p[1]];
    const x0 = Math.min(marquee[0], marquee[2]), x1 = Math.max(marquee[0], marquee[2]), y0 = Math.min(marquee[1], marquee[3]), y1 = Math.max(marquee[1], marquee[3]);
    const hit = pg.elements.filter(e => !e.hidden && !e.locked).filter(e => { const b = aabb(e); return b.x < x1 && b.x + b.w > x0 && b.y < y1 && b.y + b.h > y0 && !(b.x <= 0 && b.x + b.w >= pg.w && b.y <= 0 && b.y + b.h >= pg.h); }).map(e => e.id);
    S.sel = [...new Set([...drag.base, ...hit])];
    renderOverlay();
  } else if (drag.kind === 'draw') {
    drag.cur = p; ensurePushed();
    marquee = drag.tool === 'line' ? null : [drag.start[0], drag.start[1], p[0], p[1]];
    if (drag.tool === 'line') { guides = []; renderOverlay(); const ov = $('overlay'); ov.insertAdjacentHTML('beforeend', `<line x1="${drag.start[0] * S.zoom}" y1="${drag.start[1] * S.zoom}" x2="${p[0] * S.zoom}" y2="${p[1] * S.zoom}" stroke="var(--select)" stroke-width="2"/>`); }
    else renderOverlay();
  } else if (drag.kind === 'framepan') {
    if (!drag.moved) {
      if (Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) * S.zoom < 3) return;   // not a drag yet: it may be a Ctrl+click
      drag.moved = true; frameHintDone(); $('board').classList.add('panning');
      if (!(S.sel.length === 1 && S.sel[0] === drag.id)) { S.sel = [drag.id]; selectionChanged(); }
    }
    ensurePushed();
    const el = elById(drag.id);
    const [lx, ly] = rotVec(p[0] - drag.start[0], p[1] - drag.start[1], -el.rot);
    el.ox = r2(drag.ox + lx); el.oy = r2(drag.oy + ly);
    changed({ thumb: 0, layers: 0, nosave: true });
  } else if (drag.kind === 'crop') {
    ensurePushed();
    const el = elById(drag.id);
    const [lx, ly] = rotVec(p[0] - drag.start[0], p[1] - drag.start[1], -el.rot);
    el.ox = r2(drag.ox + lx); el.oy = r2(drag.oy + ly);
    changed({ thumb: 0, layers: 0, nosave: true });
  }
}
function rotVec(x, y, a) { const c = Math.cos(a * DEG), s = Math.sin(a * DEG); return [x * c - y * s, x * s + y * c]; }

/* Smart guides while resizing: the edge being dragged (the two of them, at a corner) catches on the edges and centres of the other
   things on the page and on the page's own. When a corner keeps its proportions, the closer catch wins and sets the other size.
   Unrotated elements only. Returns the new [w, hh]. */
function snapResize(el, o, u, v, A, w, hh, lock) {
  const thr = 6 / S.zoom, [tx, ty] = snapTargets(snapBoxes(new Set([el.id])));
  const near = (val, targets) => { let bd = thr + 1, t = null; for (const q of targets) { const d = Math.abs(q - val); if (d < bd) { bd = d; t = q; } } return bd <= thr ? [t, bd] : [null, Infinity]; };
  const text = el.type === 'text', oh = el.type === 'line' ? 0 : o.h;
  const [tX, dX] = u !== .5 ? near(u === 1 ? A[0] + w : A[0] - w, tx) : [null, Infinity];
  const [tY, dY] = v !== .5 && !text && el.type !== 'line' ? near(v === 1 ? A[1] + hh : A[1] - hh, ty) : [null, Infinity];
  const sizeX = t => Math.max(8, u === 1 ? t - A[0] : A[0] - t), sizeY = t => Math.max(8, v === 1 ? t - A[1] : A[1] - t);
  if (lock) {
    if (tX != null && dX <= dY) { w = sizeX(tX); if (!text) hh = oh * w / o.w; guides.push({ v: tX }); }
    else if (tY != null) { hh = sizeY(tY); w = o.w * hh / oh; guides.push({ h: tY }); }
  } else {
    if (tX != null) { w = sizeX(tX); guides.push({ v: tX }); }
    if (tY != null) { hh = sizeY(tY); guides.push({ h: tY }); }
  }
  return [w, hh];
}
function doResize(p, shift, alt) {
  const el = elById(drag.id), o = drag.orig, k = drag.h, [u, v] = HANDLES[k];
  const corner = u !== .5 && v !== .5;
  const oh = el.type === 'line' ? 0 : o.h;
  const A = toWorld(o, (1 - u) * o.w, (1 - v) * oh);
  const [dx, dy] = rotVec(p[0] - A[0], p[1] - A[1], -o.rot);
  let w = u === .5 ? o.w : Math.max(8, u === 1 ? dx : -dx);
  let hh = v === .5 ? oh : Math.max(8, v === 1 ? dy : -dy);
  if (el.type === 'line') hh = 0;
  const text = el.type === 'text', keep = (el.type === 'image' || el.type === 'vector' || el.type === 'group') ? !shift : shift;
  let lock = false;   // true when the corner keeps the proportions (text: scales its type)
  if (text) { if (corner) { const s = Math.max(.05, w / o.w); w = o.w * s; hh = o.h * s; lock = true; } }
  else if (corner && keep && o.w && oh) { const s = Math.max(w / o.w, hh / oh); w = o.w * s; hh = oh * s; lock = true; }
  guides = [];
  if (!o.rot && !alt) [w, hh] = snapResize(el, o, u, v, A, w, hh, lock);
  if (text && corner) {   // stretching a text box from a corner scales its type with it
    const s = Math.max(.05, w / o.w);
    for (const key of ['size', 'leading', 'tracking', 'paraSpace', 'gap']) el[key] = r2(o[key] * s);
    if (el.shadow && o.shadow) { el.shadow.dx = r2(o.shadow.dx * s); el.shadow.dy = r2(o.shadow.dy * s); }
    w = o.w * s; hh = o.h * s;
  }
  el.w = r2(w); if (el.type !== 'text') el.h = r2(hh);
  const ax = (1 - u) * w, ay = (1 - v) * (el.type === 'text' ? (corner ? hh : o.h) : hh);
  const [rx, ry] = rotVec(ax, ay, o.rot);
  el.x = r2(A[0] - rx); el.y = r2(A[1] - ry);
  if (el.type === 'group') scaleGroup(el, o);
}

function onPointerUp(ev) {
  if (!drag) return;
  const d = drag; drag = null;
  $('board').classList.remove('panning');
  try { $('scroller').releasePointerCapture(ev.pointerId); } catch (e) { }
  guides = []; marquee = null; hoverGutter = null;
  if (d.kind === 'pan') return;
  if (d.kind === 'guide') return finishGuide(d);
  if (d.kind === 'move' && !d.moved) {
    if (!(ev.shiftKey || ev.ctrlKey || ev.metaKey) && S.sel.length > 1) { S.sel = [d.hitId]; selectionChanged(); }
    renderOverlay(); return;
  }
  if (d.kind === 'marquee') { selectionChanged(); renderOverlay(); return; }
  if (d.kind === 'framepan' && !d.moved) { S.sel = S.sel.includes(d.id) ? S.sel.filter(x => x !== d.id) : [...S.sel, d.id]; selectionChanged(); renderOverlay(); return; }   // a plain Ctrl+click
  if (d.kind === 'draw') { finishDraw(d); return; }
  changed({ all: false });
}

function finishDraw(d) {
  const [x0, y0] = d.start, [x1, y1] = d.cur;
  const dragged = Math.hypot(x1 - x0, y1 - y0) * S.zoom > 6;
  const pg = page();
  if (!d.pushed) { HIST.undo.push(d.snap); HIST.redo.length = 0; }
  let el;
  if (d.tool === 'text') {
    el = newText(dragged ? Math.min(x0, x1) : x0, y0, { w: dragged ? Math.max(120, Math.abs(x1 - x0)) : 800, name: 'Text', placeholder: 'Type here' });
  } else if (d.tool === 'rect' || d.tool === 'ellipse') {
    el = dragged ? newShape(d.tool, Math.min(x0, x1), Math.min(y0, y1), Math.max(10, Math.abs(x1 - x0)), Math.max(10, Math.abs(y1 - y0))) : newShape(d.tool, x0 - 200, y0 - 150, 400, 300);
  } else if (d.tool === 'line') {
    const len = dragged ? Math.hypot(x1 - x0, y1 - y0) : 600;
    el = newLine(x0, y0, len);
    if (dragged) el.rot = r2(Math.atan2(y1 - y0, x1 - x0) / DEG);
  }
  if (!el) return;
  pg.elements.push(el);
  S.sel = [el.id];
  setTool('select');
  changed();
  if (el.type === 'text') requestAnimationFrame(() => openQuickEdit(el.id));
}

function onDblClick(ev) {
  if (S.preview) return;
  const gh = guideAt(ev);   // double-click a guide to remove it
  if (gh) { mutate(() => { const g = page().guides; g[gh.axis].splice(gh.index, 1); if (!g.v.length && !g.h.length) delete page().guides; }); return; }
  const hitEl = document.elementFromPoint(ev.clientX, ev.clientY);
  const g = hitEl && hitEl.closest('#stage [data-id]');
  if (!g) return;
  const el = elById(g.dataset.id);
  if (!el || el.locked) return;
  if (el.type === 'text') openQuickEdit(el.id);
  else if (el.type === 'image') { if (el.asset) enterCrop(el.id); else pickImageFor(el.id); }
  else if (el.type === 'group') { const c = childAt(el, toPage(ev)); enterGroup(el.id, c && c.id); }
}
/* Ctrl+B and Ctrl+I in a text box put *…* or _…_ round the selected words (or take them off again), so emphasis works as in any editor.
   Returns true if the key was one of those. */
function emphasisKey(e, ta) {
  const k = (e.key || '').toLowerCase();
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || (k !== 'b' && k !== 'i')) return false;
  e.preventDefault();
  const m = k === 'b' ? '*' : '_', v = ta.value;
  let a = ta.selectionStart, z = ta.selectionEnd;
  while (a < z && /\s/.test(v[a])) a++;   // a double-click selects the space after the word; that stays outside the marks
  while (z > a && /\s/.test(v[z - 1])) z--;
  if (a === z) return true;
  const mid = v.slice(a, z), inside = mid.length > 1 && mid[0] === m && mid[mid.length - 1] === m, round = a > 0 && v[a - 1] === m && v[z] === m;
  if (inside) { ta.value = v.slice(0, a) + mid.slice(1, -1) + v.slice(z); ta.setSelectionRange(a, z - 2); }
  else if (round) { ta.value = v.slice(0, a - 1) + mid + v.slice(z + 1); ta.setSelectionRange(a - 1, z - 1); }
  else { ta.value = v.slice(0, a) + m + mid + m + v.slice(z); ta.setSelectionRange(a + 1, z + 1); }
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}
/* ── editing inside a group ── */
function enterGroup(id, childId) {
  const g = page().elements.find(e => e.id === id && e.type === 'group'); if (!g || g.locked) return;
  S.crop = null; closeQuickEdit();
  S.inGroup = id; S.sel = childId ? [childId] : [];
  hint('Editing inside the group · Esc or a click outside finishes');
  changed({ nosave: true, thumb: 0 });
}
/* Stop editing inside; the group shrink-wraps its children again. Quiet: callers decide what happens to the selection. */
function leaveGroup() {
  if (!S.inGroup) return;
  const g = page().elements.find(e => e.id === S.inGroup);
  S.inGroup = null;
  if (g) refitGroup(g);
}
function exitGroup() {
  const id = S.inGroup; if (!id) return;
  leaveGroup();
  S.sel = page().elements.some(e => e.id === id) ? [id] : [];
  hint(); closeQuickEdit(); changed({ nosave: true, thumb: 0 });
}
function enterCrop(id) { frameHintDone(); S.sel = [id]; S.crop = id; hint('Drag to reposition the image · scroll to zoom · Enter or Esc to finish'); showTip('crop'); changed({ nosave: true, thumb: 0 }); }
function exitCrop() { if (!S.crop) return; S.crop = null; hint(); hideTip(); changed({ nosave: true }); }
function hint(t) { const e = $('hint'); e.textContent = t || ''; e.classList.toggle('hidden', !t); $('board').classList.toggle('cropping', !!S.crop); }

function onWheel(ev) {
  if (ev.ctrlKey || ev.metaKey) {
    ev.preventDefault();
    const f = Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0022));
    zoomAt(S.zoom * f, ev.clientX, ev.clientY);
    return;
  }
  if (S.crop) {
    const el = elById(S.crop);
    if (!el) return;
    ev.preventDefault();
    const z0 = el.zoom || 1, z1 = clamp(z0 * Math.exp(-ev.deltaY * 0.0015), .1, 10);
    // keep the point under the cursor fixed inside the frame
    const p = toPage(ev), [lx, ly] = toLocal(el, p[0], p[1]);
    const cx = el.w / 2 + el.ox, cy = el.h / 2 + el.oy;
    mutate(() => { el.zoom = r2(z1 * 1000) / 1000; el.ox = r2(lx - (lx - cx) * z1 / z0 - el.w / 2); el.oy = r2(ly - (ly - cy) * z1 / z0 - el.h / 2); }, 'crop-zoom:' + el.id, { thumb: 0 });
  }
}
function zoomAt(z, cx, cy) {
  z = clamp(z, .05, 4);
  const sc = $('scroller'), r = stage().getBoundingClientRect();
  if (cx == null) { const b = sc.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top + b.height / 2; }
  const px = (cx - r.left) / S.zoom, py = (cy - r.top) / S.zoom;
  S.zoom = z;
  layoutBoard();
  const r2b = stage().getBoundingClientRect();
  sc.scrollLeft += (r2b.left + px * z) - cx;
  sc.scrollTop += (r2b.top + py * z) - cy;
  renderOverlay();
  positionQuickEdit();
}
function zoomFit() {
  const sc = $('scroller'), pg = page(), sp = spreadOf(pg), mate = sp && sp.mateIdx != null ? P.pages[sp.mateIdx] : null;
  const w = pg.w + (sp ? (mate ? mate.w : pg.w) : 0), hh = Math.max(pg.h, mate ? mate.h : 0);   // a spread fits as one wide sheet
  S.zoom = clamp(Math.min((sc.clientWidth - 112) / w, (sc.clientHeight - 112) / hh), .05, 4);
  layoutBoard();
  sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2; sc.scrollTop = (sc.scrollHeight - sc.clientHeight) / 2;
  renderOverlay(); positionQuickEdit();
}

/* ───────────────────────── quick text edit ───────────────────────── */
let quick = null;
function openQuickEdit(id) {
  closeQuickEdit();
  const el = elById(id); if (!el || el.type !== 'text') return;
  S.sel = [id]; selectionChanged();
  const ta = h('textarea', { 'aria-label': 'Edit text', spellcheck: 'true' });
  ta.value = el.text || '';
  ta.addEventListener('input', () => { const e = elById(id); if (e) mutate(() => { e.text = ta.value; }, 'text:' + id, { thumb: 1 }); });
  ta.addEventListener('keydown', e => { if (emphasisKey(e, ta)) return e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); closeQuickEdit(); } e.stopPropagation(); });
  const box = h('div', { class: 'quickEdit' }, ta, h('div', { class: 'qhint' }, 'Blank line = new paragraph · Esc to close'));
  $('board').append(box);
  quick = { id, box, ta };
  positionQuickEdit();
  ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
}
function positionQuickEdit() {
  if (!quick) return;
  const el = elById(quick.id); if (!el) return closeQuickEdit();
  const b = aabb(el), r = stage().getBoundingClientRect(), br = $('board').getBoundingClientRect();
  let x = r.left - br.left + b.x * S.zoom, y = r.top - br.top + (b.y + b.h) * S.zoom + 10;
  x = clamp(x, 8, br.width - 370); if (y > br.height - 160) y = Math.max(8, r.top - br.top + b.y * S.zoom - 170);
  quick.box.style.left = x + 'px'; quick.box.style.top = y + 'px';
}
function closeQuickEdit() { if (quick) { quick.box.remove(); quick = null; } }
function closeQuickEditIfOther() { if (quick && !(S.sel.length === 1 && S.sel[0] === quick.id)) closeQuickEdit(); }

/* ───────────────────────── element operations ───────────────────────── */
function setTool(t) {
  S.tool = t;
  for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.tool === t);
  $('board').classList.toggle('tool-draw', t !== 'select');
  if (t === 'image') { pickImageFor(null); S.tool = 'select'; setTimeout(() => setTool('select'), 0); }
  else hint(t !== 'select' ? (t === 'text' ? 'Click to place text, or drag to set its width' : t === 'line' ? 'Drag to draw a line' : 'Drag to draw, or click for a default size') : '');
}
function deleteSelection() {
  const ids = new Set(S.sel); if (!ids.size) return;
  mutate(() => {
    const g = S.inGroup && page().elements.find(e => e.id === S.inGroup);
    if (g) {  // inside a group: take the pieces out of it, and the group with them if nothing is left
      g.children = g.children.filter(c => !ids.has(c.id));
      if (!g.children.length) { page().elements = page().elements.filter(e => e !== g); S.inGroup = null; hint(); }
    } else page().elements = page().elements.filter(e => !ids.has(e.id));
    S.sel = []; S.crop = null;
  });
  closeQuickEdit();
}
/* A copy of an element with new ids, its children's included, so no two things in a project share one. */
function freshCopy(e) { const c = { ...clone(e), id: uid() }; delete c.studioRequest; if (c.children) c.children = c.children.map(k => { const n = { ...k, id: uid() }; delete n.studioRequest; return n; }); return c; }   // (a copy isn't waiting for the original's picture)
function duplicateSelection(offset = 40) {
  const pg = page(), ids = S.sel; if (!ids.length) return;
  mutate(() => {
    const out = [], g = S.inGroup && pg.elements.find(e => e.id === S.inGroup), arr = g ? g.children : pg.elements;
    for (const id of ids) { const i = arr.findIndex(e => e.id === id); if (i < 0) continue; const c = freshCopy(arr[i]); c.x += offset; c.y += offset; c.locked = false; arr.splice(i + 1 + out.length, 0, c); out.push(c.id); }
    S.sel = out;
  });
}
function reorder(dir) {
  const pg = page(), ids = new Set(S.sel); if (!ids.size) return;
  mutate(() => {
    const grp = S.inGroup && pg.elements.find(e => e.id === S.inGroup), els = grp ? grp.children : pg.elements;
    if (dir === 'front' || dir === 'back') {
      const moving = els.filter(e => ids.has(e.id)), rest = els.filter(e => !ids.has(e.id));
      const next = dir === 'front' ? [...rest, ...moving] : [...moving, ...rest];
      if (grp) grp.children = next; else pg.elements = next;
    } else if (dir === 'forward') {
      for (let i = els.length - 2; i >= 0; i--) if (ids.has(els[i].id) && !ids.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]];
    } else {
      for (let i = 1; i < els.length; i++) if (ids.has(els[i].id) && !ids.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]];
    }
  });
}
function nudge(dx, dy) { const els = selEls().filter(e => !e.locked); if (!els.length) return; mutate(() => { for (const e of els) { e.x = r2(e.x + dx); e.y = r2(e.y + dy); } }, 'nudge'); }
function align(how) {
  const els = selEls().filter(e => !e.locked); if (!els.length) return;
  const pg = page();
  const ref = els.length > 1 ? unionBox(els) : { x: 0, y: 0, w: pg.w, h: pg.h };
  mutate(() => {
    for (const e of els) {
      const b = aabb(e);
      if (how === 'l') e.x += ref.x - b.x; if (how === 'r') e.x += ref.x + ref.w - (b.x + b.w); if (how === 'ch') e.x += ref.x + ref.w / 2 - (b.x + b.w / 2);
      if (how === 't') e.y += ref.y - b.y; if (how === 'b') e.y += ref.y + ref.h - (b.y + b.h); if (how === 'cv') e.y += ref.y + ref.h / 2 - (b.y + b.h / 2);
      e.x = r2(e.x); e.y = r2(e.y);
    }
  });
}
function distribute(axis) {
  const els = selEls().filter(e => !e.locked); if (els.length < 3) return toast('Select three or more elements to distribute');
  mutate(() => {
    const bs = els.map(e => ({ e, b: aabb(e) })).sort((a, b) => axis === 'h' ? a.b.x - b.b.x : a.b.y - b.b.y);
    const first = bs[0].b, last = bs[bs.length - 1].b;
    const span = axis === 'h' ? last.x + last.w - first.x : last.y + last.h - first.y;
    const sum = bs.reduce((s, o) => s + (axis === 'h' ? o.b.w : o.b.h), 0);
    const gap = (span - sum) / (bs.length - 1);
    let cur = axis === 'h' ? first.x : first.y;
    for (const o of bs) { const d = cur - (axis === 'h' ? o.b.x : o.b.y); if (axis === 'h') o.e.x = r2(o.e.x + d); else o.e.y = r2(o.e.y + d); cur += (axis === 'h' ? o.b.w : o.b.h) + gap; }
  });
}
function copySelection(cut) {
  const els = selEls(); if (!els.length) return;
  const syms = {}; for (const e of els.flatMap(x => x.type === 'group' ? [x, ...x.children] : [x])) if (e.symbol && P.symbols[e.symbol]) syms[e.symbol] = P.symbols[e.symbol];
  S.clipboard = { els: clone(els), syms: clone(syms), pageId: page().id };
  toast(cut ? 'Cut' : `Copied ${els.length > 1 ? els.length + ' elements' : elementLabel(els[0])}`);
  if (cut) deleteSelection();
}
function pasteClipboard() {
  const c = S.clipboard; if (!c) return;
  const same = c.pageId === page().id;
  mutate(() => {
    ensureSymbols(c.syms);
    const ids = [];
    for (const e of c.els) { const n = freshCopy(e); if (same) { n.x += 40; n.y += 40; } page().elements.push(n); ids.push(n.id); }
    S.sel = ids;
    if (same) c.els.forEach(e => { e.x += 40; e.y += 40; });
  });
}
/* Ctrl+G: gather the selected elements into one group, at the stacking position of the topmost of them. A selected group
   contributes its pieces, because groups don't nest. */
function groupSelection() {
  if (S.inGroup) return toast('Finish editing inside the group first (Esc)');
  const pg = page(), picked = pg.elements.filter(e => S.sel.includes(e.id) && !e.locked);
  if (picked.length < 2) return toast('Select two or more elements to group them');
  mutate(() => {
    const ids = new Set(picked.map(e => e.id)), top = Math.max(...picked.map(e => pg.elements.indexOf(e)));
    const at = pg.elements.slice(0, top + 1).filter(e => !ids.has(e.id)).length;
    const g = makeGroup(picked.flatMap(e => e.type === 'group' ? ungroupElement(e) : [e]));
    pg.elements = pg.elements.filter(e => !ids.has(e.id));
    pg.elements.splice(at, 0, g);
    S.sel = [g.id];
  });
}
/* Ctrl+Shift+G: take the selected groups apart. Their pieces stay exactly where they are and become the selection. */
function ungroupSelection() {
  const pg = page();
  const ids = S.inGroup ? [S.inGroup] : S.sel.filter(id => (pg.elements.find(e => e.id === id) || {}).type === 'group');
  if (!ids.length) return toast('Select a group to ungroup it');
  if (S.inGroup) leaveGroup();
  mutate(() => {
    const out = [];
    for (const id of ids) {
      const i = pg.elements.findIndex(e => e.id === id), kids = ungroupElement(pg.elements[i]);
      pg.elements.splice(i, 1, ...kids); out.push(...kids.map(k => k.id));
    }
    S.sel = out; S.inGroup = null; hint();
  });
}
/* Ctrl+Alt+G, as in Photoshop: clipping masks. One element: clip it to the layer below it, or release it if it's clipped. Several: they
   all go inside one of them, the lowest that isn't a picture (else the lowest), and move to sit just above it (and anything already
   clipped to it), so "a picture and a star, Ctrl+Alt+G" puts the picture in the star whichever was on top. Works inside a group too. */
function clipSelection() {
  const pg = page(), g = S.inGroup && pg.elements.find(e => e.id === S.inGroup), arr = g ? g.children : pg.elements;
  const picked = arr.filter(e => S.sel.includes(e.id));
  if (!picked.length) return toast('Select something to clip');
  if (picked.length === 1 || picked.every(e => e.clip === true)) {
    if (picked.every(e => e.clip === true)) { mutate(() => { for (const e of picked) delete e.clip; }, null, { rebuild: true }); return toast('Released from the clipping mask'); }
    const el = picked[0], i = arr.indexOf(el);
    if (i === 0) return toast('There’s nothing below this to clip it to');
    mutate(() => { el.clip = true; }, null, { rebuild: true });
    return toast(`Clipped to ${elementLabel(arr[clipBaseIndex(arr, i)])}`);
  }
  const base = picked.find(e => e.type !== 'image') || picked[0], rest = picked.filter(e => e !== base);
  mutate(() => {
    const list = arr.filter(e => !rest.includes(e));
    let at = list.indexOf(base) + 1;
    while (list[at] && list[at].clip === true) at++;   // after what's already clipped to it
    list.splice(at, 0, ...rest);
    delete base.clip; for (const e of rest) e.clip = true;
    if (g) g.children = list; else pg.elements = list;
  }, null, { rebuild: true });
  toast(`Clipped ${rest.length === 1 ? elementLabel(rest[0]) : rest.length + ' elements'} into ${elementLabel(base)}`);
}
/* Can the selection be clipped or released (for the menu and the inspector)? */
function clipState() {
  const pg = page(), g = S.inGroup && pg.elements.find(e => e.id === S.inGroup), arr = g ? g.children : pg.elements;
  const picked = arr.filter(e => S.sel.includes(e.id));
  if (!picked.length) return null;
  if (picked.every(e => e.clip === true)) return 'release';
  return picked.length > 1 || arr.indexOf(picked[0]) > 0 ? 'clip' : null;
}
function toggleFlag(flag) {
  const els = selEls(); if (!els.length) return;
  const v = !els.every(e => e[flag]);
  mutate(() => { for (const e of els) e[flag] = v; if (flag === 'hidden' && v) S.sel = []; });
}
/* ── flipping ──
   Pictures turn over inside their frame (the frame, border and panel shape stay), vectors and shapes turn over about their middle, a
   balloon's tail swings to the other side (its words don't turn over), and a group is mirrored as a layout: its pieces trade places and
   turn over, but the type in it stays readable. Each selected element is flipped on its own, in place. */
const canFlip = el => el.type === 'group' || el.type === 'vector' || el.type === 'path' || (el.type === 'image' && !!el.asset) || (el.type === 'text' && !!el.balloon && balloonHasTail(el.balloon));
function flipGradient(o, axis) { if (o && o.gradient && Number.isFinite(+o.gradient.angle)) o.gradient.angle = ((r2(axis === 'x' ? 180 - o.gradient.angle : -o.gradient.angle) % 360) + 360) % 360; }
function flipInPlace(el, axis) {
  const key = axis === 'x' ? 'flipX' : 'flipY';
  if (el.type === 'image' || el.type === 'vector' || el.type === 'path') {
    if (el[key]) delete el[key]; else el[key] = true;
    if (el.type === 'image') { if (axis === 'x') el.ox = r2(-(+el.ox || 0)); else el.oy = r2(-(+el.oy || 0)); }   // so what shows in the frame is the mirror image of what showed before
  } else if (el.type === 'text' && el.balloon) mirrorTail(el, axis);
}
function flipGroup(g, axis) {
  for (const c of g.children) {
    const hh = c.type === 'line' ? 0 : c.h, C = toWorld(c, c.w / 2, hh / 2), rot = r2(-(c.rot || 0)), a = rot * DEG, ca = Math.cos(a), sa = Math.sin(a);
    const mx = axis === 'x' ? g.w - C[0] : C[0], my = axis === 'y' ? g.h - C[1] : C[1];
    c.rot = rot; c.x = r2(mx - (c.w / 2 * ca - hh / 2 * sa)); c.y = r2(my - (c.w / 2 * sa + hh / 2 * ca));
    if (c.type === 'image' || c.type === 'vector' || c.type === 'path') {
      flipInPlace(c, axis);
      if (c.type === 'image' && Array.isArray(c.poly)) { c.poly = c.poly.map(q => axis === 'x' ? [Math.round((1 - q[0]) * 10000) / 10000, q[1]] : [q[0], Math.round((1 - q[1]) * 10000) / 10000]); delete c.lean; }
    } else {
      flipGradient(c, axis);
      if (c.type === 'text') { if (axis === 'x' && (c.align === 'left' || c.align === 'right')) c.align = c.align === 'left' ? 'right' : 'left'; if (c.balloon) mirrorTail(c, axis); }
    }
  }
}
function flipSelection(axis) {
  const els = selEls().filter(e => !e.locked && canFlip(e));
  if (!els.length) return toast('Select a picture, shape, group or balloon to flip it');
  mutate(() => { for (const e of els) { if (e.type === 'group') flipGroup(e, axis); else flipInPlace(e, axis); } });
}
function splitVector(el) {
  const sym = P.symbols[el.symbol]; if (!sym) return;
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${sym.markup}</svg>`, 'image/svg+xml');
  const root = doc.documentElement;
  const defs = [...root.children].filter(c => c.tagName === 'defs').map(d => d.outerHTML).join('');
  const parts = [...root.children].filter(c => c.tagName !== 'defs');
  if (parts.length < 2) return toast('This piece is already a single shape');
  const kx = el.bw ? el.w / el.bw : 1, ky = el.bh ? el.h / el.bh : 1;
  const fx = el.flipX === true, fy = el.flipY === true;
  const tf = `translate(${el.x} ${el.y}) rotate(${el.rot})${fx || fy ? ` translate(${fx ? el.w : 0} ${fy ? el.h : 0}) scale(${fx ? -1 : 1} ${fy ? -1 : 1})` : ''} scale(${kx} ${ky}) translate(${-el.bx} ${-el.by})`;
  mutate(() => {
    const pg = page(), at = pg.elements.indexOf(el), made = [];
    parts.forEach((node, i) => {
      const mk = `${defs}<g transform="${tf}">${node.outerHTML.replace(/\sxmlns="[^"]*"/g, '')}</g>`;
      const b = measureMarkup(mk);
      if (b.w < .5 && b.h < .5) return;
      const sid = uid('sym'); P.symbols[sid] = { markup: mk, palette: sym.palette };
      made.push({ id: uid(), type: 'vector', name: `${el.name || 'Vector'} ${i + 1}`, role: el.role, symbol: sid, bx: b.x, by: b.y, bw: b.w, bh: b.h, x: b.x, y: b.y, w: b.w, h: b.h, rot: 0, themed: el.themed, opacity: el.opacity });
    });
    pg.elements.splice(at, 1, ...made);
    S.sel = made.map(m => m.id);
  });
  toast(`Split into ${S.sel.length} pieces`);
}

/* ───────────────────────── images & files ───────────────────────── */
let pickTarget = null;
function pickImageFor(id) { pickTarget = id; $('fileImage').value = ''; $('fileImage').click(); }
async function importSVGFile(file, at) {
  const txt = await file.text();
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') throw new Error('That SVG file could not be read.');
  root.querySelectorAll('script,foreignObject,metadata,sodipodi\\:namedview').forEach(n => n.remove());
  root.querySelectorAll('*').forEach(n => { for (const a of [...n.attributes]) if (/^on/i.test(a.name) || /^(sodipodi|inkscape):/.test(a.name)) n.removeAttribute(a.name); });
  let mk = [...root.childNodes].map(c => c.outerHTML || '').join('').replace(/\sxmlns(:\w+)?="[^"]*"/g, '').replace(/xlink:href=/g, 'href=');
  const sid = uid('sym');
  const b = measureMarkup(mk);
  P.symbols[sid] = { markup: mk, palette: null };
  const pg = page(), s = Math.min(1, (pg.w * .5) / b.w, (pg.h * .5) / b.h);
  const w = r2(b.w * s), hh = r2(b.h * s);
  const [cx, cy] = at || [pg.w / 2, pg.h / 2];
  return { id: uid(), type: 'vector', name: file.name.replace(/\.svg$/i, ''), symbol: sid, bx: b.x, by: b.y, bw: b.w, bh: b.h, x: r2(cx - w / 2), y: r2(cy - hh / 2), w, h: hh, rot: 0, themed: false };
}
async function placeImageFile(file, { targetId = null, at = null } = {}) {
  if (/svg/.test(file.type) || /\.svg$/i.test(file.name)) {
    if (targetId) return toast('SVG files are placed as vector pieces, not inside image frames');
    const el = await importSVGFile(file, at);
    mutate(() => { page().elements.push(el); S.sel = [el.id]; });
    return;
  }
  if (!file.type.startsWith('image/')) return toast('That file isn’t an image');
  if (file.size > 80 * 1024 * 1024) return toast('Use an image under 80 MB');
  const a = await addAsset(file, { kind: 'image', name: file.name });
  if (!a.w) return toast('That image couldn’t be read');
  placeAsset(a, file.name.replace(/\.[^.]+$/, ''), { targetId, at });
}
/* A picture that is already in the project, placed: into a picture frame, or as a new picture on the page (at a point, or the middle). */
function placeAsset(a, name, { targetId = null, at = null } = {}) {
  const target = targetId && findEl(targetId);
  if (target && target.type === 'image') {
    const parent = page().elements.find(g => g.type === 'group' && g.children.includes(target));  // a frame inside a group selects the group, unless you're editing inside it
    mutate(() => { target.asset = a.id; target.zoom = 1; target.ox = 0; target.oy = 0; delete target.flipX; delete target.flipY; target.hidden = false; S.sel = [parent && S.inGroup !== parent.id ? parent.id : target.id]; }, null, { rebuild: true });
    toast(`Placed in ${elementLabel(target)}`);
    return;
  }
  const pg = page(), s = Math.min(1, (pg.w * .55) / a.w, (pg.h * .55) / a.h);
  const w = r2(a.w * s), hh = r2(a.h * s);
  const [cx, cy] = at || [pg.w / 2, pg.h / 2];
  const el = newImage(r2(cx - w / 2), r2(cy - hh / 2), w, hh, { asset: a.id, name });
  mutate(() => { pg.elements.push(el); S.sel = [el.id]; });
}
/* Where a drop landed: the picture frame under the pointer (when it's the only thing dropped) and the page point, if it's over the page. */
function dropPoint(ev, single) {
  const g = document.elementFromPoint(ev.clientX, ev.clientY);
  const d = g && g.closest && g.closest('#stage [data-id]');
  let el = d && elById(d.dataset.id);
  if (el && el.type === 'group' && single) { const c = childAt(el, toPage(ev)); if (c && c.type === 'image') el = c; }  // a picture dropped on a frame inside a group
  const r = stage().getBoundingClientRect();
  return { target: el && el.type === 'image' && single ? el.id : null, at: ev.clientX >= r.left && ev.clientX <= r.right ? toPage(ev) : null };
}
async function handleFiles(files, ev) {
  const imgs = [], fonts = [];
  for (const f of files) {
    if (/\.(ttf|otf|woff2?)$/i.test(f.name) || /font/.test(f.type)) fonts.push(f);
    else if (/\.json$/i.test(f.name)) { await importProjectFile(f); return; }
    else imgs.push(f);
  }
  if (fonts.length) await addFontFiles(fonts);
  if (!imgs.length) return;
  let target = null, at = null;
  if (ev) ({ target, at } = dropPoint(ev, imgs.length === 1));
  for (const f of imgs) { try { await placeImageFile(f, { targetId: target, at }); } catch (e) { toast(e.message || 'Couldn’t place that file'); } }
}
