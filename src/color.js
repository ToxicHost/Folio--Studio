/* ───────────────────────── colour maths ───────────────────────── */
function hexToRgb(h) { h = (h || '#000000').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h.slice(0, 6), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase(); }
function rgbToHsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hh = 0; if (d) { hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; } return [hh, mx ? d / mx : 0, mx]; }
function hsvToRgb(hh, s, v) { const c = v * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = v - c; const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
function rgbToHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let hh = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; } return [hh, s, l]; }
function hslToRgb(hh, s, l) { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2; const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
function relLum(hex) { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; const [r, g, b] = hexToRgb(hex); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }
function contrastRatio(a, b) { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function mixHex(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(...A.map((v, i) => v + (B[i] - v) * t)); }
function normHex(v) { v = String(v || '').trim(); if (/^#?[0-9a-f]{3}$/i.test(v)) { v = v.replace('#', ''); v = [...v].map(c => c + c).join(''); } else if (/^#?[0-9a-f]{6}$/i.test(v)) v = v.replace('#', ''); else return null; return '#' + v.toUpperCase(); }
function colorLabel(v, pg) {
  if (!v || v === 'none') return 'None';
  if (v[0] === '@') return ROLE_LABEL[v.slice(1)] || v;
  if (v[0] === '$') { const s = swatchById(v.slice(1)); return s ? s.name : 'Missing swatch'; }
  return v.toUpperCase();
}

/* ───────────────────────── swatches ───────────────────────── */
function addSwatch(color, name) {
  const s = { id: uid('sw'), name: name || 'Swatch ' + ((P.swatches || []).length + 1), color };
  P.swatches = [...(P.swatches || []), s];
  return s;
}
function forEachColorRef(fn) {
  for (const pg of P.pages) {
    pg.bg = fn(pg.bg);
    if (pg.gradient) pg.gradient.to = fn(pg.gradient.to);
    eachElement(pg, e => {
      for (const k of ['color', 'fill', 'stroke']) if (e[k] != null) e[k] = fn(e[k]);
      for (const k of ['shadow', 'outline', 'highlight']) if (e[k]) e[k].color = fn(e[k].color);
      if (e.balloon) { e.balloon.fill = fn(e.balloon.fill); e.balloon.stroke = fn(e.balloon.stroke); }
      if (e.gradient) e.gradient.to = fn(e.gradient.to);
      if (e.duo) e.duo = e.duo.map(fn);
    });
  }
}
function deleteSwatch(id) {
  const s = swatchById(id); if (!s) return;
  forEachColorRef(v => v === '$' + id ? s.color : v);
  P.swatches = P.swatches.filter(x => x.id !== id);
}
function pushRecent(hex) {
  if (!hex || hex[0] !== '#') return;
  P.recent = [hex, ...(P.recent || []).filter(x => x !== hex)].slice(0, 14);
}

/* ───────────────────────── picker ───────────────────────── */
let picker = null;
function closePicker() {
  if (!picker) return;
  const p = picker; picker = null;
  p.el.remove();
  document.removeEventListener('pointerdown', p.outside, true);
  if (p.lastHex) { pushRecent(p.lastHex); scheduleSave(); }
  if (p.onClose) p.onClose();
}
/* opts: value (current value), onPick(value, live), none, title, allowSwatchRef (default true), editSwatch (swatch object being edited) */
function openColorPicker(anchor, opts) {
  closePicker();
  const pg = page();
  const start = resolveColor(opts.value, pg);
  let [hh, ss, vv] = rgbToHsv(...hexToRgb(start === 'none' ? '#FFFFFF' : start));
  const el = h('div', { class: 'picker', role: 'dialog', 'aria-label': opts.title || 'Colour' });
  const sv = h('div', { class: 'pk-sv' }, h('i', { class: 'pk-knob' }));
  const hue = h('div', { class: 'pk-hue' }, h('i', { class: 'pk-knob' }));
  const prev = h('div', { class: 'pk-prev' });
  const hex = h('input', { class: 'txt', 'aria-label': 'Hex', maxlength: 7 });
  const nums = { r: null, g: null, b: null, H: null, S: null, L: null };
  const numIn = (k, max) => { const i = h('input', { class: 'num', type: 'number', min: 0, max, 'aria-label': k }); nums[k] = i; return h('label', { class: 'pk-n' }, h('span', {}, k.toUpperCase()), i); };
  const cur = () => rgbToHex(...hsvToRgb(hh, ss, vv));
  let quiet = false;
  const paint = (skip) => {
    const c = cur(), [r, g, b] = hexToRgb(c), [H, S, L] = rgbToHsl(r, g, b);
    sv.style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${hh},100%,50%))`;
    sv.firstChild.style.left = ss * 100 + '%'; sv.firstChild.style.top = (1 - vv) * 100 + '%';
    hue.firstChild.style.left = hh / 360 * 100 + '%';
    prev.style.background = c;
    if (skip !== hex) hex.value = c;
    const set = (k, v) => { if (skip !== nums[k]) nums[k].value = Math.round(v); };
    set('r', r); set('g', g); set('b', b); set('H', H); set('S', S * 100); set('L', L * 100);
  };
  const emit = (live = true, skip) => { paint(skip); if (quiet) return; picker.lastHex = cur(); opts.onPick(cur(), live); };
  const drag = (area, fn) => area.addEventListener('pointerdown', e => {
    e.preventDefault(); area.setPointerCapture(e.pointerId);
    const mv = ev => { const r = area.getBoundingClientRect(); fn(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)); emit(true); };
    mv(e);
    const up = () => { area.removeEventListener('pointermove', mv); area.removeEventListener('pointerup', up); };
    area.addEventListener('pointermove', mv); area.addEventListener('pointerup', up);
  });
  drag(sv, (x, y) => { ss = x; vv = 1 - y; });
  drag(hue, x => { hh = x * 359.9; });
  hex.addEventListener('input', () => { const v = normHex(hex.value); if (v) { [hh, ss, vv] = rgbToHsv(...hexToRgb(v)); emit(true, hex); } });
  const fromRGB = () => { const v = rgbToHex(+nums.r.value, +nums.g.value, +nums.b.value); [hh, ss, vv] = rgbToHsv(...hexToRgb(v)); };
  const fromHSL = () => { const v = rgbToHex(...hslToRgb(clamp(+nums.H.value, 0, 359.9), clamp(+nums.S.value, 0, 100) / 100, clamp(+nums.L.value, 0, 100) / 100)); [hh, ss, vv] = rgbToHsv(...hexToRgb(v)); };
  const rows = h('div', { class: 'pk-nums' }, numIn('r', 255), numIn('g', 255), numIn('b', 255), numIn('H', 360), numIn('S', 100), numIn('L', 100));
  for (const k of ['r', 'g', 'b']) nums[k].addEventListener('input', e => { fromRGB(); emit(true, e.target); });
  for (const k of ['H', 'S', 'L']) nums[k].addEventListener('input', e => { fromHSL(); emit(true, e.target); });
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closePicker(); } });

  const tools = h('div', { class: 'pk-tools' }, prev, hex);
  if (window.EyeDropper) tools.append(h('button', { class: 'ibtn', title: 'Pick a colour from anywhere on screen', 'aria-label': 'Eyedropper', html: I('<path d="M13.5 3.5l3 3-1.5 1.5-1-1-6.5 6.5L5 14.5l.5-2.5L12 5.5l-1-1z"/><path d="M4 16l1-1.5"/>'), onclick: async () => { try { const r = await new EyeDropper().open(); const v = normHex(r.sRGBHex); if (v) { [hh, ss, vv] = rgbToHsv(...hexToRgb(v)); emit(false); } } catch (e) { } } }));
  const chips = (title, list) => {
    if (!list.length) return null;
    return h('div', { class: 'pk-group' }, h('div', { class: 'pk-lbl' }, title), h('div', { class: 'pk-chips' }, ...list.map(it => h('button', { class: 'sw', type: 'button', title: it.title, 'aria-label': it.title, style: { background: it.bg }, onclick: () => { if (it.value === 'none') { opts.onPick('none', false); closePicker(); return; } const v = resolveColor(it.value, pg); if (v !== 'none') [hh, ss, vv] = rgbToHsv(...hexToRgb(v)); quiet = true; paint(); quiet = false; opts.onPick(it.ref && opts.allowSwatchRef !== false ? it.value : v, false); } }))));
  };
  const roleChips = ROLES.map(r => ({ value: '@' + r, ref: true, title: ROLE_LABEL[r] + ' (theme)', bg: roleColor(r, pg) }));
  if (opts.none) roleChips.push({ value: 'none', title: 'None', bg: 'linear-gradient(135deg,transparent 45%,#ee8a7e 45%,#ee8a7e 55%,transparent 55%),#353037' });
  const swChips = (P.swatches || []).filter(s => !opts.editSwatch || s.id !== opts.editSwatch.id).map(s => ({ value: '$' + s.id, ref: true, title: s.name, bg: s.color }));
  const recChips = (P.recent || []).map(c => ({ value: c, title: c, bg: c }));
  const head = h('div', { class: 'pk-head' }, h('b', {}, opts.title || 'Colour'), h('button', { class: 'tbtn', 'aria-label': 'Close', onclick: closePicker, html: I('<path d="M5 5l10 10M15 5L5 15"/>') }));
  el.append(head, sv, hue, tools, rows);
  if (!opts.editSwatch && opts.allowSwatchRef !== false) {
    el.append(...[chips('Theme', roleChips), chips('Project swatches', swChips), chips('Recent', recChips)].filter(Boolean));
    const nameIn = h('input', { class: 'txt', placeholder: 'Swatch name', 'aria-label': 'Swatch name' });
    const addRow = h('div', { class: 'pk-add hidden' }, nameIn, h('button', { class: 'btn primary', onclick: () => { let s; mutate(() => { s = addSwatch(cur(), nameIn.value.trim()); }); opts.onPick('$' + s.id, false); toast(`Saved swatch “${s.name}”`); showTip('swatches'); closePicker(); } }, 'Save'));
    nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') addRow.lastChild.click(); });
    el.append(h('div', { class: 'pk-foot' }, h('button', { class: 'btn', onclick: () => { addRow.classList.remove('hidden'); nameIn.focus(); }, html: ICON.plus + ' Save as project swatch' })), addRow);
  } else if (opts.editSwatch) {
    const rc = chips('Recent', recChips); if (rc) el.append(rc);
    const nm = h('input', { class: 'txt', value: opts.editSwatch.name, 'aria-label': 'Swatch name' });
    nm.addEventListener('input', () => mutate(() => { opts.editSwatch.name = nm.value; }, 'swname' + opts.editSwatch.id, { rebuild: false }));
    el.append(h('div', { class: 'pk-foot' }, h('label', { class: 'field', style: { flex: 1 } }, h('span', {}, 'Swatch name'), nm),
      h('button', { class: 'btn danger', style: { alignSelf: 'flex-end' }, onclick: () => { const id = opts.editSwatch.id; closePicker(); mutate(() => deleteSwatch(id), null, { rebuild: true, all: true }); toast('Swatch deleted — its uses keep the colour'); } }, 'Delete')));
  }
  document.body.append(el);
  const r = anchor.getBoundingClientRect(), pw = el.offsetWidth, ph = el.offsetHeight;
  let left = r.left - pw - 10; if (left < 8) left = Math.min(innerWidth - pw - 8, r.right + 10);
  el.style.left = Math.max(8, left) + 'px';
  el.style.top = clamp(r.top - 40, 8, innerHeight - ph - 8) + 'px';
  const outside = e => { if (!el.contains(e.target) && !anchor.contains(e.target)) closePicker(); };
  document.addEventListener('pointerdown', outside, true);
  picker = { el, outside, lastHex: null, onClose: opts.onClose };
  quiet = true; paint(); quiet = false;
  hex.focus(); hex.select();
}

/* ───────────────────────── palette from artwork ───────────────────────── */
async function extractPalette(assetId, k = 6) {
  const a = assets.get(assetId); if (!a) return [];
  const bm = await createImageBitmap(a.blob);
  const n = 72, cv = document.createElement('canvas'), sc = Math.min(1, n / Math.max(bm.width, bm.height));
  cv.width = Math.max(1, Math.round(bm.width * sc)); cv.height = Math.max(1, Math.round(bm.height * sc));
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bm, 0, 0, cv.width, cv.height); bm.close && bm.close();
  const d = cx.getImageData(0, 0, cv.width, cv.height).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
  if (!px.length) return [];
  // k-means++ with deterministic farthest-point seeding
  const dist = (p, q) => (p[0] - q[0]) ** 2 * .3 + (p[1] - q[1]) ** 2 * .59 + (p[2] - q[2]) ** 2 * .11;
  const mean = px.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map(v => v / px.length);
  const cent = [px.reduce((b, p) => dist(p, mean) > dist(b, mean) ? p : b, px[0]).slice()];
  while (cent.length < k) cent.push(px.reduce((b, p) => { const dp = Math.min(...cent.map(c => dist(p, c))), db = Math.min(...cent.map(c => dist(b, c))); return dp > db ? p : b; }, px[0]).slice());
  let assign = new Array(px.length).fill(0);
  for (let it = 0; it < 12; it++) {
    for (let i = 0; i < px.length; i++) { let best = 0, bd = Infinity; for (let j = 0; j < cent.length; j++) { const dd = dist(px[i], cent[j]); if (dd < bd) { bd = dd; best = j; } } assign[i] = best; }
    const sums = cent.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < px.length; i++) { const s = sums[assign[i]]; s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3]++; }
    sums.forEach((s, j) => { if (s[3]) cent[j] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const counts = cent.map(() => 0); assign.forEach(j => counts[j]++);
  return cent.map((c, j) => ({ hex: rgbToHex(...c), share: counts[j] / px.length })).filter(c => c.share > .01).sort((a, b) => b.share - a.share);
}
/* Map extracted colours onto the five roles. */
function paletteFromColors(cols, dark = false) {
  const info = cols.map(c => { const [hh, s, l] = rgbToHsl(...hexToRgb(c.hex)); return { ...c, hh, s, l, chroma: s * (1 - Math.abs(2 * l - 1)) }; });
  const byL = [...info].sort((a, b) => a.l - b.l);
  let paper = dark ? byL[0].hex : byL[byL.length - 1].hex, key = dark ? byL[byL.length - 1].hex : byL[0].hex;
  // push paper/ink toward usable extremes so body text stays readable
  paper = dark ? mixHex(paper, '#000000', .55) : mixHex(paper, '#FFFFFF', .7);
  key = dark ? mixHex(key, '#FFFFFF', .75) : mixHex(key, '#000000', .6);
  if (contrastRatio(paper, key) < 7) key = dark ? '#F4F1EC' : '#151515';
  const vivid = [...info].sort((a, b) => (b.chroma * (.4 + b.share)) - (a.chroma * (.4 + a.share)));
  let headline = vivid[0].hex;
  const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  let second = vivid.find(c => c.hex !== headline && hueGap(c.hh, vivid[0].hh) > 35) || vivid[1] || vivid[0];
  // keep display colours legible on the paper
  const fix = c => { let x = c, i = 0; while (contrastRatio(x, paper) < 3 && i++ < 8) x = mixHex(x, dark ? '#FFFFFF' : '#000000', .15); return x; };
  headline = fix(headline);
  const secondary = fix(second.hex);
  return { paper, key, headline, secondary, tint: mixHex(paper, vivid[0].hex, dark ? .3 : .22) };
}
