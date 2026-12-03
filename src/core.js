'use strict';
/* ───────────────────────── basics ───────────────────────── */
const $ = id => document.getElementById(id);
const ASC = 0.8;                       // first baseline sits at size × ASC below the box top
const DEG = Math.PI / 180;
const uid = (p = 'e') => p + Math.random().toString(36).slice(2, 8) + (Date.now() % 1e6).toString(36);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r2 = v => Math.round(v * 100) / 100;
const pad2 = n => String(n).padStart(2, '0');
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
function blobToDataURL(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); }); }
async function dataURLToBlob(u) { return (await fetch(u)).blob(); }
function b64ToBlob(b64, mime) { const bin = atob(b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: mime }); }
async function blobToB64(blob) { const u = await blobToDataURL(blob); return u.slice(u.indexOf(',') + 1); }

/* ───────────────────────── themes & palette ───────────────────────── */
const ROLES = ['paper', 'key', 'headline', 'secondary', 'tint'];
const ROLE_LABEL = { paper: 'Paper', key: 'Ink', headline: 'Headline', secondary: 'Accent', tint: 'Tint' };
const FONT_ROLES = ['headline', 'body', 'script', 'calligraphy', 'sans'];
const FONT_ROLE_LABEL = { headline: 'Headline', body: 'Body', script: 'Handwritten', calligraphy: 'Calligraphic', sans: 'Labels' };
const FONT_FALLBACK = { headline: 'serif', body: 'serif', script: 'cursive', calligraphy: 'cursive', sans: 'sans-serif' };
/* The PEACH kit (its 13 pages and Summertime illustrations) is in every edition: the build injects it as TEMPLATES. Its characters'
   written text (PEACH_COPY) is private and only in the owner's own copy; everything that offers it checks HAS_PEACH_COPY. HAS_PEACH stays
   for anything that needs the kit, in case a build without it is ever wanted again. */
const HAS_PEACH = TEMPLATES.length > 0;
const HAS_PEACH_COPY = HAS_PEACH && PEACH_COPY.length === TEMPLATES.length;
const PEACH_FONTS = { headline: 'Noto Serif Display ExtraCondensed Black', body: 'EB Garamond', script: 'Purisa', calligraphy: 'Z003', sans: 'Lato' };
const DEFAULT_PALETTE = { paper: '#F7F1E5', key: '#342D34', headline: '#BD542B', secondary: '#4F929F', tint: '#A9D3E3' };
/* Font stacks for the built-in themes. The first family in each is bundled with Folio (src/fonts, fonts.js), so a theme looks the same
   on every computer; the rest are the system fonts it falls back on if that ever fails. */
const SYS = { serifDisplay: 'Playfair Display, Georgia', dmSerif: 'DM Serif Display, Georgia', notoDisplay: 'Noto Serif Display, Georgia', sansBlack: 'Archivo Black, Arial Black, Helvetica Neue, Arial', sans: 'Inter, Arial, Helvetica', serif: 'EB Garamond, Georgia, Times New Roman', script: 'Brush Script MT, Segoe Script, cursive', impact: 'Anton, Impact, Haettenschweiler, Arial Narrow', mono: 'Space Grotesk, Courier New, Courier', trebuchet: 'Lato, Trebuchet MS, Verdana', comic: 'Comic Neue, Comic Sans MS, Chalkboard SE, sans-serif', sfx: 'Bangers, Impact, Anton, sans-serif' };   // comic: dialogue lettering; sfx: sound effects
/* What a font role falls back on when a theme doesn't name it, and what a new theme starts from. */
const BASE_FONTS = { headline: SYS.serifDisplay, body: SYS.serif, script: SYS.script, calligraphy: SYS.serif, sans: SYS.sans };
const BUILTIN_THEMES = [
  { id: 'studio', label: 'Studio', builtin: true, colors: { paper: '#FFFFFF', key: '#161616', headline: '#1F3FD1', secondary: '#E5452B', tint: '#E3E8FF' }, fonts: { headline: SYS.sansBlack, body: SYS.serif, script: SYS.script, calligraphy: SYS.serif, sans: SYS.sans } },
  { id: 'pop', label: 'Pop', builtin: true, colors: { paper: '#FFE14D', key: '#111111', headline: '#FF2E88', secondary: '#0091FF', tint: '#FFFFFF' }, fonts: { headline: SYS.impact, body: SYS.sans, script: SYS.script, calligraphy: SYS.serif, sans: SYS.sansBlack } },
  { id: 'riso', label: 'Riso Print', builtin: true, colors: { paper: '#F4EFE4', key: '#1D1D3B', headline: '#FF48B0', secondary: '#0078BF', tint: '#FFE800' }, fonts: { headline: SYS.sansBlack, body: SYS.serif, script: SYS.script, calligraphy: SYS.serif, sans: SYS.trebuchet } },
  { id: 'mono', label: 'Mono Ink', builtin: true, colors: { paper: '#FFFFFF', key: '#000000', headline: '#000000', secondary: '#D7261E', tint: '#EDEDED' }, fonts: { headline: SYS.impact, body: SYS.serif, script: SYS.serif, calligraphy: SYS.serif, sans: SYS.sans } },
  { id: 'neon', label: 'Midnight Neon', builtin: true, colors: { paper: '#0E0B1A', key: '#F2F0FF', headline: '#3DFF8F', secondary: '#FF3CAC', tint: '#2B2150' }, fonts: { headline: SYS.sansBlack, body: SYS.sans, script: SYS.script, calligraphy: SYS.serif, sans: SYS.mono } },
  { id: 'forest', label: 'Deep Forest', builtin: true, colors: { paper: '#ECE5D1', key: '#1E2A22', headline: '#2F5D3A', secondary: '#C2532A', tint: '#C9D6B8' }, fonts: { headline: SYS.serifDisplay, body: SYS.serif, script: SYS.script, calligraphy: SYS.serif, sans: SYS.trebuchet } },
  ...(HAS_PEACH ? [{ id: 'peach', label: 'PEACH Summertime', builtin: true, colors: null, fonts: { ...PEACH_FONTS } }] : []),
  { id: 'coast', label: 'Coastal Paper', builtin: true, colors: { paper: '#F4F3E9', key: '#263B44', headline: '#C86E53', secondary: '#3F8790', tint: '#B2D0C2' }, fonts: { ...BASE_FONTS, headline: SYS.dmSerif, sans: 'Lato, Arial' } },
  { id: 'citrus', label: 'Citrus Modern', builtin: true, colors: { paper: '#FFF3D5', key: '#342F26', headline: '#D85D38', secondary: '#658A51', tint: '#F0CA60' }, fonts: { ...BASE_FONTS, headline: SYS.sansBlack, body: SYS.sans } },
  { id: 'night', label: 'Night Garden', builtin: true, colors: { paper: '#282B38', key: '#F5EDDD', headline: '#E5A06B', secondary: '#9DA8C7', tint: '#596D77' }, fonts: { ...BASE_FONTS, sans: 'Lato, Arial' } },
];
const COMMON_FONTS = ['Georgia', 'Times New Roman', 'Garamond', 'Palatino Linotype', 'Book Antiqua', 'Baskerville', 'Didot', 'Arial', 'Arial Black', 'Helvetica', 'Verdana', 'Trebuchet MS', 'Futura', 'Gill Sans', 'Avenir', 'Segoe UI', 'Courier New', 'Brush Script MT', 'Comic Sans MS'];

/* ───────────────────────── app state ───────────────────────── */
let P = null;                // active project
let projects = [];           // all projects (records)
const S = { pageIdx: 0, sel: [], tool: 'select', zoom: .25, preview: false, crop: null, clipboard: null, inGroup: null, rulers: lsGet('folio-rulers') === '1', rulerUnit: lsGet('folio-ruler-unit') || 'in', guidesOn: true, spread: lsGet('folio-spread') === '1' };
const assets = new Map();    // id → {id, kind, mime, name, blob, w, h, url, family, style, weight, face}
const page = () => P.pages[S.pageIdx];
/* An element by id. While a group is being edited from the inside, its children are found too, as page-space views (see worldView). */
const elById = (id, pg = page()) => {
  if (!pg) return undefined;
  const e = pg.elements.find(x => x.id === id);
  if (e) return e;
  const g = S.inGroup && pg.elements.find(x => x.id === S.inGroup), c = g && g.children.find(x => x.id === id);
  return c ? worldView(c, g) : undefined;
};
/* Any element by id, children of groups included, as the raw data (not a page-space view). For things that don't care where it is. */
const findEl = (id, pg = page()) => { let f; if (pg) eachElement(pg, e => { if (e.id === id) f = e; }); return f; };
const selEls = () => S.sel.map(id => elById(id)).filter(Boolean);
let userThemes = (() => { try { return JSON.parse(lsGet('folio-themes') || '[]') || []; } catch (e) { return []; } })();
function saveUserThemes() { lsSet('folio-themes', JSON.stringify(userThemes)); }
function allThemes() {
  const proj = (P && P.customThemes) || [], ids = new Set(proj.map(t => t.id));
  return [...BUILTIN_THEMES, ...proj, ...userThemes.filter(t => !ids.has(t.id))];
}
const theme = () => allThemes().find(t => t.id === P.themeId) || BUILTIN_THEMES[0];
const swatchById = id => (P.swatches || []).find(s => s.id === id);

function resolveFont(f) {
  if (f && f[0] === '@') { const r = f.slice(1); return { family: theme().fonts[r] || BASE_FONTS[r] || 'serif', fallback: FONT_FALLBACK[r] || 'serif', role: r }; }
  return { family: f || 'serif', fallback: 'serif', role: null };
}
/* Colour values: '@role' follows the theme (or the page's own colours), '$id' is a project swatch, '#RRGGBB' is fixed. */
function roleColor(r, pg) {
  const th = theme();
  if (pg && pg.ownColors && pg.palette && pg.palette[r]) return pg.palette[r];
  return (th.colors && th.colors[r]) || (pg && pg.palette && pg.palette[r]) || DEFAULT_PALETTE[r] || '#000000';
}
function resolveColor(c, pg) {
  if (!c || c === 'none') return 'none';
  if (c[0] === '@') return roleColor(c.slice(1), pg);
  if (c[0] === '$') { const s = swatchById(c.slice(1)); return s ? s.color : '#000000'; }
  return c;
}
function pageUsesOwnColors(pg) { return !!(pg.ownColors || !theme().colors); }
function tokens(text, pg) {
  const real = P.pages.filter(p => !isMaster(p)), i = real.indexOf(pg);   // master pages aren't counted
  return text.replace(/\{page\}/g, i < 0 ? '##' : pad2(i + 1)).replace(/\{pages\}/g, String(real.length)).replace(/\{project\}/g, P.name).replace(/\{title\}/g, pg ? pg.name : '');
}
/* ── master pages ──
   A page with isMaster: true holds what other pages share (page numbers, running heads, borders). A page with master: <its id> draws
   the master's elements under its own, with its own colours and its own page number in {page}. Masters aren't exported, numbered,
   or paired in the spread view. In the editing view the master's elements can't be clicked (edit them on the master itself). */
const isMaster = pg => !!pg && pg.isMaster === true;
const masterOf = pg => pg && !isMaster(pg) && pg.master ? P.pages.find(m => m.id === pg.master && isMaster(m)) || null : null;
/* Every element drawn on a page, the master's included (for fonts and pictures an export needs). */
function eachDrawn(pg, fn) { const m = masterOf(pg); if (m) eachElement(m, fn); eachElement(pg, fn); }

/* ───────────────────────── element factories ───────────────────────── */
const TEXT_DEFAULTS = { type: 'text', rot: 0, text: '', font: '@body', weight: 400, style: 'normal', size: 54, leading: 62, tracking: 0, paraSpace: 36, align: 'left', color: '@key', upper: false, scaleX: 1, fit: false, cols: 1, gap: 60, shadow: null };
const IMAGE_DEFAULTS = { type: 'image', rot: 0, asset: null, fit: 'cover', zoom: 1, ox: 0, oy: 0, isArt: false, stroke: 'none', strokeW: 0, matte: 0, radius: 0 };
function newText(x, y, props = {}) { return { ...clone(TEXT_DEFAULTS), id: uid(), name: 'Text', x, y, w: 700, h: 60, ...props }; }
function newImage(x, y, w, h, props = {}) { return { ...clone(IMAGE_DEFAULTS), id: uid(), name: 'Image', x, y, w, h, ...props }; }
function newShape(kind, x, y, w, h) { return { id: uid(), type: kind, name: kind === 'rect' ? 'Rectangle' : 'Ellipse', x, y, w, h, rot: 0, fill: '@tint', stroke: 'none', strokeW: 4, radius: 0 }; }
function newLine(x, y, w) { return { id: uid(), type: 'line', name: 'Line', x, y, w, h: 0, rot: 0, stroke: '@secondary', strokeW: 3, dash: false }; }
function newPage(props = {}) {
  return { id: uid('p'), name: 'Blank page', w: 2400, h: 3200, bg: '@paper', grain: false, grainOpacity: .6, palette: clone(DEFAULT_PALETTE), template: null, elements: [], ...props };
}
function ensureSymbols(map) { for (const [id, sym] of Object.entries(map)) if (!P.symbols[id]) P.symbols[id] = clone(sym); }
function instantiateTemplate(i, withCopy = false) {
  const t = TEMPLATES[i];
  ensureSymbols(t.symbols);
  const pg = { id: uid('p'), name: 'Layout ' + pad2(i + 1), w: t.w, h: t.h, bg: '@paper', grain: true, grainOpacity: 1, palette: clone(t.palette), template: i,
    elements: t.elements.map(e => ({ ...clone(e), id: uid() })) };
  if (withCopy) fillCopy(pg);
  return pg;
}
function fillCopy(pg) {
  const c = PEACH_COPY[pg.template];
  if (!c) return false;
  for (const e of pg.elements) {
    if (e.role === 'headline') e.text = c.character;
    if (e.role === 'body') e.text = c.body;
    if (e.role === 'accent') e.text = c.accent;
  }
  pg.name = c.character;
  return true;
}
function elementLabel(e) {
  const t = { text: 'Text', image: 'Image', rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line', vector: 'Vector', group: 'Group', path: 'Shape', texture: 'Texture' }[e.type];
  return e.name || t;
}

/* ───────────────────────── text layout ───────────────────────── */
const mctx = document.createElement('canvas').getContext('2d');
let fontEpoch = 0;
const layoutCache = new Map();
function familyList(fam) { return String(fam || 'serif').split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean); }
function cssFamilies(fam, fallback) { return familyList(fam).map(f => `"${f}"`).join(', ') + ', ' + fallback; }
function svgFamilies(fam, fallback) { return familyList(fam).map(f => `'${esc(f)}'`).join(', ') + ', ' + fallback; }
function fontString(el, f) { return `${el.style || 'normal'} ${el.weight || 400} ${el.size}px ${cssFamilies(f.family, f.fallback)}`; }
/* Emphasis inside text: *bold* and _italic_ (a backslash before a mark keeps it as an ordinary character). A mark opens at the start of a word and
   needs a partner later on, so asterisks and underscores used as plain characters (snake_case, 5*3) are left alone. Returns the text as runs
   [{ t, b, i }], or null when there is no emphasis in it. */
function parseEmphasis(text) {
  if (!/[*_]/.test(text)) return null;
  const segs = [], word = c => c != null && /[\p{L}\p{N}]/u.test(c);
  let buf = '', b = false, i = false, any = false;
  const flush = () => { if (buf) segs.push({ t: buf, b, i }); buf = ''; };
  for (let k = 0; k < text.length; k++) {
    const c = text[k], prev = k ? text[k - 1] : null, next = k + 1 < text.length ? text[k + 1] : null;
    if (c === '\\' && (next === '*' || next === '_')) { buf += next; k++; any = true; continue; }
    if (c === '*' || c === '_') {
      const on = c === '*' ? b : i;
      const opens = !on && !word(prev) && next != null && !/\s/.test(next) && next !== c && canClose(text, k + 1, c);
      const closes = on && prev != null && !/\s/.test(prev) && !word(next);
      if (opens || closes) { flush(); if (c === '*') b = !b; else i = !i; any = true; continue; }
    }
    buf += c;
  }
  flush();
  return any ? segs : null;
}
/* Is there a mark later on that could end an emphasis begun before `from`? (One that follows a letter and isn't followed by one.) */
function canClose(text, from, c) {
  const word = ch => ch != null && /[\p{L}\p{N}]/u.test(ch);
  for (let j = text.indexOf(c, from); j >= 0; j = text.indexOf(c, j + 1)) if (j > 0 && !/\s/.test(text[j - 1]) && text[j - 1] !== '\\' && !word(text[j + 1])) return true;
  return false;
}
/* The weight an emphasised word is drawn in: a step up from the text, or the heaviest when it's already bold. */
const emphWeight = el => (+el.weight || 400) >= 600 ? 900 : 700;
/* Pieces { t, s } of `str` between matches of `re` (s is where each starts, so each piece's style can be found). */
function splitAt(str, re, base = 0) {
  const out = [], g = new RegExp(re.source, 'g'); let last = 0, m;
  while ((m = g.exec(str))) { if (!m[0]) { g.lastIndex++; continue; } out.push({ t: str.slice(last, m.index), s: base + last }); last = m.index + m[0].length; }
  out.push({ t: str.slice(last), s: base + last });
  return out;
}
function layoutText(el, pg, override) {
  const f = resolveFont(el.font);
  let text = override != null ? override : tokens(el.text || '', pg);
  if (el.upper) text = text.toUpperCase();
  const key = [fontEpoch, f.family, el.style, el.weight, el.size, el.leading, el.tracking, el.paraSpace, el.align, el.w, el.scaleX, el.fit, el.cols, el.gap, text].join('\u0001');
  const hit = layoutCache.get(key);
  if (hit) return hit;
  const emph = el.fit ? null : parseEmphasis(text);
  if (el.fit) { const s = parseEmphasis(text); if (s) text = s.map(g => g.t).join(''); }   // stretched text keeps one style; the marks just go
  mctx.font = fontString(el, f);
  const tr = +el.tracking || 0;
  const meas = t => mctx.measureText(t).width + tr * [...t].length;
  const cols = el.fit ? 1 : Math.max(1, Math.round(el.cols) || 1);
  const gap = +el.gap || 0;
  const colW = Math.max(10, (el.w - (cols - 1) * gap) / cols);
  let sx = el.scaleX || 1;
  const items = [];
  if (emph) layoutRuns(el, f, emph, colW / sx, items);
  else if (el.fit) {
    const ls = text.split('\n');
    const nat = Math.max(0, ...ls.map(meas));
    if (nat > 0) sx = el.w / nat;
    ls.forEach(t => items.push({ t, w: meas(t), last: true, ps: false }));
  } else {
    const avail = colW / sx;
    const paras = text.split(/\n[ \t]*\n/);
    paras.forEach((para, pi) => {
      const hard = para.split('\n');
      let first = true;
      hard.forEach((hl, hi) => {
        const words = hl.split(/[ \t]+/).filter(Boolean);
        const lastHard = hi === hard.length - 1;
        if (!words.length) { items.push({ t: '', w: 0, last: true, ps: first && pi > 0 }); first = false; return; }
        let line = '';
        const flush = (isLast) => { items.push({ t: line, w: meas(line), last: isLast, ps: first && pi > 0 }); first = false; };
        for (const word of words) {
          const test = line ? line + ' ' + word : word;
          if (line && meas(test) > avail - 4) { flush(false); line = word; } else line = test;
        }
        flush(true);
        if (!lastHard) items[items.length - 1].last = true;
      });
    });
  }
  // vertical positions, balanced across columns
  const adv = it => el.leading + (it.ps ? (+el.paraSpace || 0) : 0);
  let total = 0; items.forEach((it, i) => { if (i) total += adv(it); });
  const target = cols > 1 ? total / cols : Infinity;
  let col = 0, y = 0, inCol = 0;
  for (const it of items) {
    if (inCol) y += adv(it);
    if (col < cols - 1 && inCol && y > target + el.leading * 0.5) { col++; y = 0; inCol = 0; }
    it.col = col; it.yy = y; inCol++;
  }
  const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start';
  const lines = items.map(it => {
    const cx = it.col * (colW + gap);
    let x = cx, ws = 0;
    if (anchor === 'middle') x = cx + colW / 2; else if (anchor === 'end') x = cx + colW;
    if (el.align === 'justify' && !it.last && !el.fit) {
      const spaces = (it.t.match(/ /g) || []).length;
      if (spaces) ws = (colW / sx - it.w) / spaces;
    }
    return { t: it.t, x: x / sx, y: el.size * ASC + it.yy, ws, w: it.w, ...(it.runs ? { runs: it.runs } : {}) };
  });
  const maxY = items.length ? Math.max(...items.map(i => i.yy)) : 0;
  const out = { lines, sx, anchor, h: Math.max(el.size, el.size * ASC + maxY + el.size * 0.28), natural: items.length ? Math.max(...items.map(i => i.w)) : 0 };
  if (layoutCache.size > 600) layoutCache.clear();
  layoutCache.set(key, out);
  return out;
}

/* Lines for text with emphasis: the same paragraphs, hard breaks and word wrapping as plain text, but each word is measured in the font its
   letters have, and each line keeps its runs [{ t, b, i }] so they can be drawn in their own weight and style. */
function layoutRuns(el, f, segs, avail, items) {
  const tr = +el.tracking || 0, plain = segs.map(g => g.t).join(''), style = [];
  segs.forEach(g => { for (let k = 0; k < g.t.length; k++) style.push(g); });
  const fontOf = r => fontString({ ...el, weight: r.b ? emphWeight(el) : el.weight, style: r.i ? 'italic' : el.style }, f);
  const runsOf = (s, t) => {   // the letters s..s+t.length as runs of one style each
    const out = [];
    for (let k = s; k < s + t.length; k++) { const g = style[k], last = out[out.length - 1]; if (last && last.g === g) last.t += plain[k]; else out.push({ g, t: plain[k], b: g.b, i: g.i }); }
    return out;
  };
  const wide = rs => rs.reduce((n, r) => { mctx.font = fontOf(r); return n + mctx.measureText(r.t).width + tr * [...r.t].length; }, 0);
  mctx.font = fontString(el, f); const space = mctx.measureText(' ').width + tr;
  splitAt(plain, /\n[ \t]*\n/).forEach((para, pi) => {
    const hard = splitAt(para.t, /\n/, para.s);
    let first = true;
    hard.forEach((hl, hi) => {
      const words = splitAt(hl.t, /[ \t]+/, hl.s).filter(w => w.t).map(w => { const runs = runsOf(w.s, w.t); return { t: w.t, runs, w: wide(runs) }; });
      const lastHard = hi === hard.length - 1;
      if (!words.length) { items.push({ t: '', w: 0, last: true, ps: first && pi > 0 }); first = false; return; }
      const width = ws => ws.reduce((n, w) => n + w.w, 0) + Math.max(0, ws.length - 1) * space;
      const make = (ws, isLast) => {
        const runs = [];
        ws.forEach((w, k) => { if (k) runs.push({ t: ' ', b: false, i: false }); runs.push(...w.runs); });
        const merged = []; for (const r of runs) { const l = merged[merged.length - 1]; if (l && l.b === r.b && l.i === r.i) l.t += r.t; else merged.push({ t: r.t, b: r.b, i: r.i }); }
        items.push({ t: ws.map(w => w.t).join(' '), runs: merged, w: width(ws), last: isLast, ps: first && pi > 0 }); first = false;
      };
      let line = [];
      for (const w of words) {
        const test = [...line, w];
        if (line.length && width(test) > avail - 4) { make(line, false); line = [w]; } else line = test;
      }
      make(line, true);
      if (!lastHard) items[items.length - 1].last = true;
    });
  });
}

/* ───────────────────────── rendering ───────────────────────── */
function fontAttrs(el) {
  const f = resolveFont(el.font);
  return `font-family="${svgFamilies(f.family, f.fallback)}" font-size="${el.size}" font-weight="${el.weight || 400}" font-style="${el.style || 'normal'}"${el.tracking ? ` letter-spacing="${el.tracking}"` : ''}`;
}
/* A two-colour gradient across box = {x, y, w, h}, in the element's own coordinates. Angle 0 runs left to right, 90 top to bottom.
   The line is as long as the box is across at that angle, so the end colours reach the corners, as in CSS. */
function gradientDef(id, c0, c1, angle, box) {
  const a = (+angle || 0) * DEG, ca = Math.cos(a), sa = Math.sin(a);
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2, half = (Math.abs(box.w * ca) + Math.abs(box.h * sa)) / 2;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r2(cx - ca * half)}" y1="${r2(cy - sa * half)}" x2="${r2(cx + ca * half)}" y2="${r2(cy + sa * half)}"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>`;
}
/* The fill for a colour value, or for a gradient that starts from it: { fill: the attribute value, def: gradient markup to put beside it }. */
function paintFor(color, grad, pg, id, box) {
  const c0 = resolveColor(color, pg), c1 = grad ? resolveColor(grad.to, pg) : 'none';
  if (c0 === 'none' || c1 === 'none') return { fill: c0, def: '' };
  return { fill: `url(#${id})`, def: gradientDef(id, c0, c1, grad.angle, box) };
}
/* How wide a laid-out line is once justified (the layout stretches word gaps on justified lines). */
function lineWidth(l) { return l.w + (l.ws ? l.ws * (l.t.match(/ /g) || []).length : 0); }
/* The box the laid-out lines actually cover, in the text's own (pre-stretch) coordinates. */
function textBox(L, el) {
  let x0 = Infinity, x1 = -Infinity;
  for (const l of L.lines) {
    if (!l.t) continue;
    const w = lineWidth(l), x = L.anchor === 'middle' ? l.x - w / 2 : L.anchor === 'end' ? l.x - w : l.x;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + w);
  }
  return x0 === Infinity ? { x: 0, y: 0, w: el.w / L.sx, h: L.h } : { x: x0, y: 0, w: x1 - x0, h: L.h };
}
/* A box behind each line of text. Drawn outside the horizontal stretch so rounded corners stay round. */
function highlightSVG(el, L, pg) {
  const H = el.highlight, col = resolveColor(H.color, pg);
  if (col === 'none') return '';
  const px = +H.padX || 0, py = +H.padY || 0, top = el.size * ASC, hh = top + el.size * 0.28 + 2 * py, rx = Math.min(+H.radius || 0, hh / 2);
  let s = '';
  for (const l of L.lines) {
    if (!l.t) continue;
    const w = lineWidth(l), x = (L.anchor === 'middle' ? l.x - w / 2 : L.anchor === 'end' ? l.x - w : l.x) * L.sx;
    s += `<rect x="${r2(x - px)}" y="${r2(l.y - top - py)}" width="${r2(w * L.sx + 2 * px)}" height="${r2(hh)}"${rx ? ` rx="${r2(rx)}"` : ''}/>`;
  }
  return s ? `<g fill="${col}">${s}</g>` : '';
}
/* ── balloons (comic lettering): a shape drawn behind a text element, sized to its words, so the balloon grows and reflows as you type
   and resizing the box changes the wrapping, not the type. el.balloon = { kind, fill, stroke, strokeW, padX, padY, tail?, tx?, ty?,
   tailW?, bend?, spikes?, inner?, radius? }. The tail points at (tx, ty) in the element's own space (set by dragging its handle); until
   then it hangs below and to the left. Pad X and Pad Y are how far the balloon stands off the words (the size handles change them). ── */
const BALLOONS = { speech: 'Speech', whisper: 'Whisper', thought: 'Thought', shout: 'Shout', caption: 'Caption box', radio: 'Electric', wavy: 'Wobbly' };
const balloonKind = B => Object.prototype.hasOwnProperty.call(BALLOONS, B.kind) ? B.kind : 'speech';
/* Every kind but the caption box can have a tail. It's on unless switched off, except on a shout, which has none until asked (as it always did). */
const balloonHasTail = B => { const k = balloonKind(B); return k === 'caption' ? false : k === 'shout' ? B.tail === true : B.tail !== false; };
function newBalloon(kind, size) {
  return { kind, fill: '@paper', stroke: '@key', strokeW: Math.max(2, Math.round(size * .14)), padX: Math.round(size * .6), padY: Math.round(size * .45) };
}
/* The balloon drawn for text laid out as L: its outline as path data, any extra round shapes (a thought balloon's trail), where its tail
   points, the box it covers (so clicking anywhere on it selects the text), and `size`: the centre and half-sizes the size handles use. */
function balloonGeo(el, L) {
  const B = el.balloon, n = (v, d) => Number.isFinite(+v) ? +v : d, sx = L.sx || 1, tb = textBox(L, el);
  const kind = balloonKind(B), x0 = tb.x * sx, x1 = (tb.x + tb.w) * sx;
  const px = Math.max(0, n(B.padX, el.size * .6)), py = Math.max(0, n(B.padY, el.size * .45)), sw = Math.max(0, n(B.strokeW, 8));
  const cx = (x0 + x1) / 2, cy = L.h / 2, hw = (x1 - x0) / 2 + px, hh = L.h / 2 + py;
  const k = kind === 'shout' ? 1.3 : Math.SQRT2, rx = Math.max(20, hw * k), ry = Math.max(20, hh * k);   // the ellipse through the corners of the padded text block
  const f = v => r2(v), pt = v => f(v[0]) + ' ' + f(v[1]);
  const tw = clamp(n(B.tailW, 1), .3, 3), bend = clamp(n(B.bend, .16), -.6, .6);
  let d = '', extra = '', tip = null, box = [cx - rx, cy - ry, cx + rx, cy + ry], more = [];
  const size = { cx, cy, rx, ry, k, tw2: (x1 - x0) / 2, th2: L.h / 2 };
  const tailed = balloonHasTail(B);
  let th = Math.PI / 2;
  if (tailed) {   // where the tail points, and where it leaves the body (in the ellipse's own proportions, so it works on a flat one)
    tip = Number.isFinite(+B.tx) && Number.isFinite(+B.ty) ? [+B.tx, +B.ty] : [cx - rx * .38, cy + ry * 1.7];
    let u = (tip[0] - cx) / rx, v = (tip[1] - cy) / ry;
    const dist = Math.hypot(u, v);
    if (dist < 1.2) { const s = dist ? 1.2 / dist : 1; u = dist ? u * s : 0; v = dist ? v * s : 1.2; tip = [cx + u * rx, cy + v * ry]; }   // never inside the body
    th = Math.atan2(v, u);
  }
  if (kind === 'caption') {
    const r = clamp(n(B.radius, 0), 0, Math.min(hw, hh)), X = cx - hw, Y = cy - hh, W = 2 * hw, H = 2 * hh, a = `A${f(r)} ${f(r)} 0 0 1 `;
    d = r ? `M${f(X + r)} ${f(Y)}H${f(X + W - r)}${a}${f(X + W)} ${f(Y + r)}V${f(Y + H - r)}${a}${f(X + W - r)} ${f(Y + H)}H${f(X + r)}${a}${f(X)} ${f(Y + H - r)}V${f(Y + r)}${a}${f(X + r)} ${f(Y)}Z`
      : `M${f(X)} ${f(Y)}h${f(W)}v${f(H)}h${f(-W)}Z`;
    box = [X, Y, X + W, Y + H]; size.rx = hw; size.ry = hh; size.k = 1;
  } else if (kind === 'shout') {   // a jagged burst: spikes alternate outer and inner, each a touch different so it looks drawn
    const m = B.spikes != null && Number.isFinite(+B.spikes) ? clamp(Math.round(+B.spikes), 6, 40) : Math.max(14, Math.min(34, Math.round((rx + ry) / 22))), inner = clamp(n(B.inner, .76), .4, .95), pts = [];
    size.spikes = m;
    for (let i = 0; i < m * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / m, o = i % 2 ? inner : 1 + ((i * 37) % 5 - 2) * .035;
      pts.push([cx + Math.cos(a) * rx * o, cy + Math.sin(a) * ry * o]);
    }
    if (tailed) pts[2 * (((Math.round((th + Math.PI / 2) * m / (2 * Math.PI)) % m) + m) % m)] = tip;   // the tail is one long spike, in place of the outer one nearest the tip
    d = 'M' + pts.map(pt).join('L') + 'Z';
  } else if (kind === 'thought') {   // a cloud of scallops, with small circles trailing off towards the tip
    const m = Math.max(9, Math.min(26, Math.round((rx + ry) / 38))), bx = rx * .93, by = ry * .93, ring = i => [cx + Math.cos(2 * Math.PI * i / m) * bx, cy + Math.sin(2 * Math.PI * i / m) * by];
    const chord = Math.hypot(ring(1)[0] - ring(0)[0], ring(1)[1] - ring(0)[1]), r = chord * .62;
    d = 'M' + pt(ring(0)); for (let i = 1; i <= m; i++) d += `A${f(r)} ${f(r)} 0 0 1 ${pt(ring(i % m))}`; d += 'Z';
    if (tailed) {
      const edge = [cx + Math.cos(th) * bx, cy + Math.sin(th) * by], R = Math.min(rx, ry);
      [[.3, .2], [.6, .13], [.92, .08]].forEach(([t, s]) => { const c = [edge[0] + (tip[0] - edge[0]) * t, edge[1] + (tip[1] - edge[1]) * t]; extra += `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(R * s)}"/>`; });
    }
  } else {   // speech, whisper, electric and wobbly: an oval (wobbly: one whose edge ripples), with the tail leaving it
    const wob = kind === 'wavy', nw = Math.max(8, Math.round((rx + ry) / 42));
    const at = a => { const o = wob ? 1 + .04 * Math.sin(a * nw) : 1; return [cx + rx * o * Math.cos(a), cy + ry * o * Math.sin(a)]; };
    const edge = (a0, a1) => { const N = clamp(Math.ceil(Math.abs(a1 - a0) * (rx + ry) / 14), 24, 220); let s = ''; for (let i = 0; i <= N; i++) s += (i ? 'L' : '') + pt(at(a0 + (a1 - a0) * i / N)); return s; };
    if (!tailed) d = wob ? `M${edge(0, 2 * Math.PI)}Z` : `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 1 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 1 ${f(cx - rx)} ${f(cy)}Z`;
    else {
      const half = .3 * tw, p1 = at(th - half), p2 = at(th + half), mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], len = Math.hypot(tip[0] - mid[0], tip[1] - mid[1]) || 1;
      d = wob ? `M${edge(th + half, th + 2 * Math.PI - half)}` : `M${pt(p2)}A${f(rx)} ${f(ry)} 0 1 1 ${pt(p1)}`;
      if (kind === 'radio') {   // a bolt: both sides of the tail zigzag together
        const nv = [-(tip[1] - mid[1]) / len, (tip[0] - mid[0]) / len], amp = len * .13, lerp = (a, b, t, o) => [a[0] + (b[0] - a[0]) * t + nv[0] * amp * o, a[1] + (b[1] - a[1]) * t + nv[1] * amp * o];
        const z = [lerp(p1, tip, .33, 1), lerp(p1, tip, .66, -1), tip, lerp(p2, tip, .66, -1), lerp(p2, tip, .33, 1), p2];
        d += z.map(q => 'L' + pt(q)).join('') + 'Z'; more = z;
      } else {
        const nv = [-(tip[1] - mid[1]) / len, (tip[0] - mid[0]) / len], bd = len * bend;   // both sides of the tail lean the same way, like a swoosh
        const c1 = [(p1[0] + tip[0]) / 2 + nv[0] * bd, (p1[1] + tip[1]) / 2 + nv[1] * bd], c2 = [(p2[0] + tip[0]) / 2 + nv[0] * bd, (p2[1] + tip[1]) / 2 + nv[1] * bd];
        d += `Q${pt(c1)} ${pt(tip)}Q${pt(c2)} ${pt(p2)}Z`;
      }
    }
  }
  if (tip) box = [Math.min(box[0], tip[0]), Math.min(box[1], tip[1]), Math.max(box[2], tip[0]), Math.max(box[3], tip[1])];
  for (const q of more) box = [Math.min(box[0], q[0]), Math.min(box[1], q[1]), Math.max(box[2], q[0]), Math.max(box[3], q[1])];
  return { d, extra, tip, size, bounds: { x: f(box[0] - sw), y: f(box[1] - sw), w: f(box[2] - box[0] + 2 * sw), h: f(box[3] - box[1] + 2 * sw) } };
}
function balloonSVG(el, g, pg) {
  const B = el.balloon, sw = Math.max(0, +B.strokeW || 0), stroke = resolveColor(B.stroke, pg);
  const dash = balloonKind(B) === 'whisper' && sw ? ` stroke-dasharray="${r2(sw * 1.7)} ${r2(sw * 1.5)}"` : '';
  return `<g fill="${resolveColor(B.fill, pg)}" stroke="${sw && stroke !== 'none' ? stroke : 'none'}" stroke-width="${sw}" stroke-linejoin="round"${dash}><path d="${g.d}"/>${g.extra}</g>`;
}
/* Turn a balloon's tail to the other side of the balloon (axis 'x': left and right, 'y': up and down). The words themselves stay as they are. */
function mirrorTail(el, axis) {
  const B = el.balloon; if (!B || !balloonHasTail(B)) return false;
  const g = balloonGeo(el, textLayoutFor(el, page())), c = g.size;
  B.tx = r2(axis === 'x' ? 2 * c.cx - g.tip[0] : g.tip[0]); B.ty = r2(axis === 'y' ? 2 * c.cy - g.tip[1] : g.tip[1]);
  return true;
}
/* The layout a text element is drawn from in the editing view (its sample text when it's empty). */
function textLayoutFor(el, pg) { return layoutText(el, pg, (el.text || '').trim() ? undefined : el.placeholder); }
function textSVG(el, pg, mode, pfx) {
  let L = layoutText(el, pg);
  let ph = false;
  if (!(el.text || '').trim() && (mode === 'edit' || mode === 'sample')) { L = layoutText(el, pg, el.placeholder || (mode === 'edit' ? 'Double-click to write' : '')); ph = mode === 'edit'; }
  const words = l => l.runs ? l.runs.map(r => r.b || r.i ? `<tspan${r.b ? ` font-weight="${emphWeight(el)}"` : ''}${r.i ? ' font-style="italic"' : ''}>${esc(r.t)}</tspan>` : esc(r.t)).join('') : esc(l.t);
  const arc = textArcGeo(el, L, pfx);
  el.h = r2(L.h + (arc ? arc.sag : 0));
  const spans = arc ? L.lines.map((l, i) => `<textPath href="#${arc.ids[i]}" startOffset="50%">${words(l)}</textPath>`).join('')
    : L.lines.map(l => `<tspan x="${r2(l.x)}" y="${r2(l.y)}"${l.ws ? ` word-spacing="${r2(l.ws)}"` : ''}>${words(l)}</tspan>`).join('');
  const base = `${fontAttrs(el)} text-anchor="${arc ? 'middle' : L.anchor}"`;
  // Effects show on placeholder text too, so an empty layout looks like its finished design (and its text stays readable over art).
  const o = el.outline && el.outline.width > 0 ? el.outline : null;
  // An outline is a stroke painted under the fill, so only its outer half shows (hence twice the width); outline-only has no fill to hide it.
  const ink = (fill, stroke) => o ? ` fill="${o.only ? 'none' : fill}" stroke="${stroke}" stroke-width="${r2(o.width * (o.only ? 1 : 2))}" stroke-linejoin="round"${o.only ? '' : ' paint-order="stroke"'}` : ` fill="${fill}"`;
  let inner = '', defs = arc ? arc.def : '';
  if (el.shadow) {
    const sc = resolveColor(el.shadow.color, pg), blur = +el.shadow.blur || 0;
    let filter = '';
    if (blur > 0) {
      const id = `${pfx}blur_${el.id}`, m = Math.ceil(blur * 3 + (o ? o.width : 0)) + 2;
      defs += `<filter id="${id}" filterUnits="userSpaceOnUse" x="${-m}" y="${-m}" width="${r2(el.w / L.sx + 2 * m)}" height="${r2(L.h + 2 * m)}"><feGaussianBlur stdDeviation="${r2(blur / L.sx)} ${blur}"/></filter>`;
      filter = ` filter="url(#${id})"`;
    }
    inner += `<text ${base}${ink(sc, sc)} opacity="${el.shadow.opacity}"${filter} transform="translate(${r2(el.shadow.dx / L.sx)} ${el.shadow.dy})">${spans}</text>`;
  }
  const paint = paintFor(el.color, el.gradient, pg, `${pfx}grad_${el.id}`, textBox(L, el));
  defs += paint.def;
  inner += `<text ${base}${ink(paint.fill, o ? resolveColor(o.color, pg) : 'none')}${ph ? ' opacity="0.45"' : ''}>${spans}</text>`;
  if (Math.abs(L.sx - 1) > 1e-4) inner = `<g transform="scale(${r2(L.sx * 10000) / 10000} 1)">${inner}</g>`;
  const bal = el.balloon && L.lines.some(l => l.t) ? balloonGeo(el, L) : null;   // (a balloon round no words isn't drawn: not in an export, not in a thumbnail)
  const hit = mode === 'edit' ? (bal ? `<rect x="${Math.min(0, bal.bounds.x)}" y="${Math.min(0, bal.bounds.y)}" width="${r2(Math.max(el.w, bal.bounds.x + bal.bounds.w) - Math.min(0, bal.bounds.x))}" height="${r2(Math.max(L.h, bal.bounds.y + bal.bounds.h) - Math.min(0, bal.bounds.y))}" fill="transparent"/>` : `<rect width="${el.w}" height="${el.h}" fill="transparent"/>`) : '';
  return hit + defs + (bal ? balloonSVG(el, bal, pg) : '') + (el.highlight && !arc ? highlightSVG(el, L, pg) : '') + inner;
}
/* Curved text: el.arc from -100 to 100 bends every line along a circle, up into an arch (positive) or down into a smile (negative);
   100 is half a circle across the box's width. Lines stack on circles round the same centre, the type stays centred, and the box
   grows by how far the curve dips. Stretched, column, and balloon text stay straight; highlight boxes are left off a curve. */
const textArc = el => { const a = clamp(+el.arc || 0, -100, 100); return Math.abs(a) >= 1 && !el.fit && (el.cols || 1) < 2 && !el.balloon ? a : 0; };
function textArcGeo(el, L, pfx) {
  const bend = textArc(el); if (!bend || !L.lines.length) return null;
  const A = Math.abs(bend) / 100 * Math.PI, R0 = el.w / (2 * Math.sin(A / 2)), sag = R0 * (1 - Math.cos(A / 2)), y0 = L.lines[0].y, cx = r2(el.w / 2);
  let def = '';
  const ids = L.lines.map((l, i) => {
    const id = `${pfx}arc_${el.id}_${i}`;
    // a whole circle, starting opposite the text, so the line sits centred on the half that faces out (startOffset 50%)
    if (bend > 0) { const cy = y0 + R0, R = r2(Math.max(1, R0 - (l.y - y0))); def += `<path id="${id}" fill="none" d="M${cx} ${r2(cy + R)}A${R} ${R} 0 1 1 ${cx} ${r2(cy - R)}A${R} ${R} 0 1 1 ${cx} ${r2(cy + R)}"/>`; }
    else { const cy = y0 + sag - R0, R = r2(R0 + (l.y - y0)); def += `<path id="${id}" fill="none" d="M${cx} ${r2(cy - R)}A${R} ${R} 0 1 0 ${cx} ${r2(cy + R)}A${R} ${R} 0 1 0 ${cx} ${r2(cy - R)}"/>`; }
    return id;
  });
  return { ids, sag, def: `<defs>${def}</defs>` };
}
function imageDraw(el) {
  const a = el.asset && assets.get(el.asset);
  if (!a || !a.w) return null;
  const base = el.fit === 'contain' ? Math.min(el.w / a.w, el.h / a.h) : Math.max(el.w / a.w, el.h / a.h);
  const sc = base * (el.zoom || 1), dw = a.w * sc, dh = a.h * sc;
  return { x: (el.w - dw) / 2 + (+el.ox || 0), y: (el.h - dh) / 2 + (+el.oy || 0), w: dw, h: dh, a };
}
/* The look of a picture as an SVG <filter>, or '' when nothing is set: black and white, or a duotone (darks go to the first colour,
   lights to the second), after brightness and contrast (each -100 to 100). Maths in sRGB, so the numbers mean what they say. */
/* A duotone nobody coloured: darks go to whichever of ink and paper is darker in this theme, lights to the headline colour. */
function duotoneDefaults(pg) { return [relLum(resolveColor('@key', pg)) <= relLum(resolveColor('@paper', pg)) ? '@key' : '@paper', '@headline']; }
function imageFilterDef(id, el, pg) {
  const kind = el.filter || 'none', b = (+el.brightness || 0) / 100, c = 1 + (+el.contrast || 0) / 100;
  if (kind === 'none' && !b && c === 1) return '';
  const funcs = attr => ['R', 'G', 'B'].map((ch, i) => `<feFunc${ch} ${attr(i)}/>`).join('');
  let prims = '';
  if (b || c !== 1) prims += `<feComponentTransfer>${funcs(() => `type="linear" slope="${r2(c)}" intercept="${r2(0.5 - 0.5 * c + b)}"`)}</feComponentTransfer>`;
  if (kind === 'mono' || kind === 'duotone') prims += '<feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0"/>';
  if (kind === 'duotone') {
    const duo = el.duo && el.duo.length ? el.duo : duotoneDefaults(pg);
    const [lo, hi] = [0, 1].map(i => hexToRgb(resolveColor(duo[i] || duotoneDefaults(pg)[i], pg)).map(v => (v / 255).toFixed(4)));
    prims += `<feComponentTransfer>${funcs(i => `type="table" tableValues="${lo[i]} ${hi[i]}"`)}</feComponentTransfer>`;
  }
  return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${prims}</filter>`;
}
/* A picture frame that isn't a rectangle (a diagonal comic panel) has el.poly: its corners as fractions of the frame's box, [[u, v], ...].
   panelPoly gives them in the frame's own pixels, or null for an ordinary frame. Odd values are kept inside the box. */
function panelPoly(el) {
  if (!Array.isArray(el.poly) || el.poly.length < 3) return null;
  return el.poly.slice(0, 16).map(q => [clamp(+(q && q[0]) || 0, 0, 1) * el.w, clamp(+(q && q[1]) || 0, 0, 1) * el.h]);
}
const polyAttr = pts => pts.map(q => r2(q[0]) + ',' + r2(q[1])).join(' ');
function imageSVG(el, pg, mode, pfx, urls) {
  const { w, h } = el, poly = panelPoly(el);
  let s = mode === 'edit' ? (poly ? `<polygon points="${polyAttr(poly)}" fill="transparent"/>` : `<rect width="${w}" height="${h}" fill="transparent"/>`) : '';
  const d = imageDraw(el);
  if (!d && (mode === 'export' || mode === 'foreground')) return '';
  const m = +el.matte || 0;
  if (m > 0) s += `<rect x="${-m}" y="${-m}" width="${w + 2 * m}" height="${h + 2 * m}" fill="${resolveColor('@paper', pg)}"/>`;
  if (d) {
    const cid = `${pfx}clip_${el.id}`;
    const href = urls ? urls.get(el.asset) : d.a.url;
    s += `<clipPath id="${cid}">${poly ? `<polygon points="${polyAttr(poly)}"/>` : `<rect width="${w}" height="${h}"${el.radius ? ` rx="${el.radius}"` : ''}/>`}</clipPath>`;
    const fid = `${pfx}imgf_${el.id}`, fdef = imageFilterDef(fid, el, pg);
    const fx = el.flipX === true, fy = el.flipY === true;   // a flipped picture is mirrored about its own middle, inside the clip, so the frame and its border don't turn over
    const img = `<image ${urls ? 'xlink:href' : 'href'}="${esc(href)}" x="${r2(d.x)}" y="${r2(d.y)}" width="${r2(d.w)}" height="${r2(d.h)}" preserveAspectRatio="none"${fdef ? ` filter="url(#${fid})"` : ''}`;
    s += fdef + (fx || fy ? `<g clip-path="url(#${cid})">${img} transform="translate(${fx ? r2(2 * d.x + d.w) : 0} ${fy ? r2(2 * d.y + d.h) : 0}) scale(${fx ? -1 : 1} ${fy ? -1 : 1})"/></g>` : `${img} clip-path="url(#${cid})"/>`);
  } else if (mode === 'sample') {
    // the generated stand-in picture gets the frame's filter too, so a duotone layout previews as a duotone
    const fid = `${pfx}imgf_${el.id}`, fdef = imageFilterDef(fid, el, pg);
    s += fdef + (fdef ? `<g filter="url(#${fid})">${sampleArt(el, pg, pfx)}</g>` : sampleArt(el, pg, pfx));
  } else {
    const tint = resolveColor('@tint', pg), sec = resolveColor('@secondary', pg);
    s += poly ? `<polygon points="${polyAttr(poly)}" fill="${tint}" fill-opacity="0.22"/>` : `<rect width="${w}" height="${h}"${el.radius ? ` rx="${el.radius}"` : ''} fill="${tint}" fill-opacity="0.22"/>`;
    if (mode === 'edit') {
      const c = Math.min(42, w / 4, h / 4), sw = 3;
      if (!poly) for (const [x, y, dx, dy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]])
        s += `<path d="M${x + dx * c} ${y}H${x}V${y + dy * c}" fill="none" stroke="${sec}" stroke-width="${sw}" opacity=".55"/>`;
      const fs = clamp(Math.min(w, h) / 9, 18, 64);
      const wait = !!el.studioRequest, y0 = wait ? h / 2 - fs * 1.2 : h / 2;
      s += `<text x="${w / 2}" y="${y0}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${fs}" fill="${sec}" opacity=".7">${esc(wait ? 'Waiting for Studio…' : el.isArt ? 'Drop artwork here' : 'Drop an image here')}</text>`;
      if (wait) STUDIO_STEPS.forEach((t, i) => { s += `<text x="${w / 2}" y="${y0 + fs * (1.15 + i * .72)}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${fs * .5}" fill="${sec}" opacity=".7">${esc(t)}</text>`; });
      else s += `<text x="${w / 2}" y="${h / 2 + fs * 1.3}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${fs * .6}" fill="${sec}" opacity=".55">${Math.round(w)} × ${Math.round(h)}</text>`;
    }
  }
  const sc = resolveColor(el.stroke, pg);
  if (poly && sc !== 'none' && el.strokeW > 0) {   // the border runs along the corners, drawn twice as wide and clipped so only its inner half shows, as on a rectangle
    const pc = `${pfx}pclip_${el.id}`;
    s += `<clipPath id="${pc}"><polygon points="${polyAttr(poly)}"/></clipPath><g clip-path="url(#${pc})"><polygon points="${polyAttr(poly)}" fill="none" stroke="${sc}" stroke-width="${el.strokeW * 2}" stroke-linejoin="miter"/></g>`;
  } else if (sc !== 'none' && el.strokeW > 0) s += `<rect x="${el.strokeW / 2}" y="${el.strokeW / 2}" width="${Math.max(0, w - el.strokeW)}" height="${Math.max(0, h - el.strokeW)}"${el.radius ? ` rx="${el.radius}"` : ''} fill="none" stroke="${sc}" stroke-width="${el.strokeW}"/>`;
  return s;
}
/* What to do in Studio once a frame has asked it for a picture (the words Studio's own session suggested), on the waiting frame. */
const STUDIO_STEPS = ['In Studio, the request is above', 'the prompt (Requests from Folio).', 'Press Use, then Generate, then', 'Send to Folio for this frame.'];
function symbolMarkup(el, pg, pfx) {
  const sym = P.symbols[el.symbol];
  if (!sym) return '';
  let mk = sym.markup;
  if (el.themed !== false && sym.palette) mk = mk.replace(/#[0-9a-fA-F]{6}\b/g, hx => { const r = sym.palette[hx.toUpperCase()]; return r ? resolveColor('@' + r, pg) : hx; });
  const ns = pfx + el.id + '_';
  return mk.replace(/\bid="([^"]+)"/g, (_, i) => `id="${ns}${i}"`)
    .replace(/url\(#([^)]+)\)/g, (_, i) => i === '__grain__' ? `url(#${pfx}grain)` : `url(#${ns}${i})`)
    .replace(/href="#([^"]+)"/g, (_, i) => `href="#${ns}${i}"`);
}
function vectorSVG(el, pg, pfx) {
  const kx = el.bw ? el.w / el.bw : 1, ky = el.bh ? el.h / el.bh : 1;
  return `<g transform="scale(${kx} ${ky}) translate(${-el.bx} ${-el.by})">${symbolMarkup(el, pg, pfx)}</g>`;
}
/* Path shapes: one element type, `kind` picks the outline. Each kind has a few settings: [key, label, default, min, max, scale].
   Ratios are stored as fractions and shown as percentages (scale 100). The inspector reads this table too. */
const PATH_KINDS = [['star', 'Star'], ['burst', 'Burst'], ['triangle', 'Triangle'], ['arrow', 'Arrow'], ['ribbon', 'Ribbon'], ['bubble', 'Speech bubble']];
const PATH_PARAMS = {
  star: [['points', 'Points', 5, 3, 12, 1], ['inner', 'Inner radius %', .45, .1, .9, 100]],
  burst: [['points', 'Points', 16, 6, 40, 1], ['inner', 'Inner radius %', .84, .5, .95, 100]],
  triangle: [['apex', 'Apex position %', .5, 0, 1, 100]],
  arrow: [['shaft', 'Shaft thickness %', .45, .1, .9, 100], ['head', 'Head length %', .4, .1, .8, 100]],
  ribbon: [['notch', 'Notch depth %', .12, 0, .45, 100]],
  bubble: [['tail', 'Tail position %', .25, 0, 1, 100], ['tailLen', 'Tail length %', .22, .08, .45, 100], ['radius', 'Corner radius', 60, 0, 600, 1]],
};
/* The outline of a path shape, drawn to fill its w × h box exactly. */
function pathData(el) {
  const { w, h } = el, k = PATH_PARAMS[el.kind] ? el.kind : 'star';
  const p = Object.fromEntries(PATH_PARAMS[k].map(([key, , def, lo, hi]) => [key, clamp(el[key] != null && Number.isFinite(+el[key]) ? +el[key] : def, lo, hi)]));
  const poly = pts => 'M' + pts.map(q => r2(q[0]) + ' ' + r2(q[1])).join('L') + 'Z';
  if (k === 'star' || k === 'burst') {  // points on a circle, then stretched so the tips touch the box
    const raw = [];
    for (let i = 0; i < p.points * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / p.points, f = i % 2 ? p.inner : 1; raw.push([Math.cos(a) * f, Math.sin(a) * f]); }
    const xs = raw.map(q => q[0]), ys = raw.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0 || 1, dy = Math.max(...ys) - y0 || 1;
    return poly(raw.map(([x, y]) => [(x - x0) / dx * w, (y - y0) / dy * h]));
  }
  if (k === 'triangle') return poly([[p.apex * w, 0], [w, h], [0, h]]);
  if (k === 'arrow') { const t = h * (1 - p.shaft) / 2, x = w * (1 - p.head); return poly([[0, t], [x, t], [x, 0], [w, h / 2], [x, h], [x, h - t], [0, h - t]]); }
  if (k === 'ribbon') { const n = p.notch * w; return poly([[0, 0], [w, 0], [w - n, h / 2], [w, h], [0, h], [n, h / 2]]); }
  // speech bubble: a rounded body, with a tail hanging from its bottom edge to the bottom of the box
  const bh = h * (1 - p.tailLen), r = Math.max(0, Math.min(p.radius, w / 2, bh / 2)), tw = Math.min(w * .3, Math.max(20, bh * .3)), tip = p.tail * w;
  const base = clamp(tip + (w / 2 - tip) * .35, r + tw / 2, Math.max(r + tw / 2, w - r - tw / 2));
  const a = `A${r2(r)} ${r2(r)} 0 0 1 `;
  return `M${r2(r)} 0H${r2(w - r)}${a}${r2(w)} ${r2(r)}V${r2(bh - r)}${a}${r2(w - r)} ${r2(bh)}H${r2(base + tw / 2)}L${r2(tip)} ${r2(h)}L${r2(base - tw / 2)} ${r2(bh)}H${r2(r)}${a}0 ${r2(bh - r)}V${r2(r)}${a}${r2(r)} 0Z`;
}
function shapeSVG(el, pg, mode, pfx) {
  const paint = paintFor(el.fill, el.gradient, pg, `${pfx}grad_${el.id}`, { x: 0, y: 0, w: el.w, h: el.h }), fill = paint.fill, st = resolveColor(el.stroke, pg);
  const sa = st !== 'none' && el.strokeW > 0 ? ` stroke="${st}" stroke-width="${el.strokeW}"` : '';
  const pe = mode === 'edit' && fill === 'none' ? ' pointer-events="visibleStroke"' : '';
  if (el.type === 'path') return paint.def + `<path d="${pathData(el)}" fill="${fill}"${sa} stroke-linejoin="round"${pe}/>`;
  if (el.type === 'rect') return paint.def + `<rect width="${el.w}" height="${el.h}"${el.radius ? ` rx="${el.radius}"` : ''} fill="${fill}"${sa}${pe}/>`;
  return paint.def + `<ellipse cx="${el.w / 2}" cy="${el.h / 2}" rx="${el.w / 2}" ry="${el.h / 2}" fill="${fill}"${sa}${pe}/>`;
}
/* ── textures ──
   A texture is a box of print or comic texture in one colour: screentone dots, a halftone fade, hatching and crosshatching, speed
   lines (a burst round a focus, or streaks), grain, paper mottle, and a torn paper edge. Everything is generated (nothing to download):
   patterns, a few thousand dots at most, seeded random lines, or SVG noise, all clipped to the box. Clip one into a shape or set it to
   Multiply for a print look. spacing is in page pixels (it scales with the page and with groups), size is a fraction (0 to 1). */
const TEXTURE_KINDS = [['dots', 'Screentone dots'], ['halftone', 'Halftone fade'], ['lines', 'Hatching'], ['cross', 'Crosshatch'], ['speed', 'Speed lines (burst)'],
  ['streaks', 'Speed lines (streaks)'], ['grain', 'Grain'], ['mottle', 'Paper mottle'], ['torn', 'Torn paper edge']];
const TEXTURE_PARAMS = { dots: ['angle'], halftone: ['angle'], lines: ['angle', 'seed'], cross: ['angle', 'seed'], speed: ['inner', 'focus', 'seed'], streaks: ['angle', 'seed'], grain: ['seed'], mottle: ['seed'], torn: ['seed'] };
/* ln Γ(x) for x > 0 (Lanczos), for the halftone's dot sizes. */
function lnGamma(x) {
  const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < .5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lnGamma(1 - x);
  x -= 1; let a = 0.99999999999980993; const t = x + 7.5;
  for (let i = 0; i < 8; i++) a += g[i] / (x + i + 1);
  return .5 * Math.log(2 * Math.PI) + (x + .5) * Math.log(t) - t + Math.log(a);
}
function seededRandom(seed) { let a = (Math.floor(+seed || 1) >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/* Every texture can fade out: el.fade (0 to 1) is how much of the box the fade takes, ending fully gone at the far side along
   el.fadeAngle (degrees; 90 fades towards the bottom). A mask with a gradient, so it works in every export and in Inkscape. */
function textureSVG(el, pg, mode, pfx) {
  const ink = textureInk(el, pg, mode, pfx), f = clamp(+el.fade || 0, 0, 1);
  if (!ink || f < .01) return ink;
  const w = Math.max(1, +el.w || 1), h = Math.max(1, +el.h || 1), id = `${pfx}txf_${el.id}`, a = (Number.isFinite(+el.fadeAngle) ? +el.fadeAngle : 90) * DEG;
  const ca = Math.cos(a), sa = Math.sin(a), half = (Math.abs(w * ca) + Math.abs(h * sa)) / 2;
  return `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${r2(w / 2 - ca * half)}" y1="${r2(h / 2 - sa * half)}" x2="${r2(w / 2 + ca * half)}" y2="${r2(h / 2 + sa * half)}">`
    + `<stop offset="${r2(1 - f)}" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>`
    + `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${r2(w)}" height="${r2(h)}"><rect width="${r2(w)}" height="${r2(h)}" fill="url(#${id}g)"/></mask><g mask="url(#${id})">${ink}</g>`;
}
function textureInk(el, pg, mode, pfx) {
  const n = (v, d) => Number.isFinite(+v) && v !== null && v !== '' ? +v : d;
  const w = Math.max(1, n(el.w, 1)), h = Math.max(1, n(el.h, 1)), kind = TEXTURE_PARAMS[el.kind] ? el.kind : 'dots', c = resolveColor(el.color || '@key', pg);
  if (c === 'none') return '';
  const S = clamp(n(el.spacing, 40), 2, 2000), z = clamp(n(el.size, .5), .02, 1), ang = n(el.angle, 0), rnd = seededRandom(n(el.seed, 1)), id = `${pfx}tx_${el.id}`;
  const clip = `<clipPath id="${id}c"><rect width="${r2(w)}" height="${r2(h)}"/></clipPath>`, box = `<rect width="${r2(w)}" height="${r2(h)}"`;
  const pat = body => `<pattern id="${id}p" patternUnits="userSpaceOnUse" width="${r2(S)}" height="${r2(S)}"${ang ? ` patternTransform="rotate(${r2(ang)})"` : ''}>${body}</pattern>${box} fill="url(#${id}p)"/>`;
  if (kind === 'dots') return pat(`<circle cx="${r2(S / 2)}" cy="${r2(S / 2)}" r="${r2(z * S * .575)}" fill="${c}"/>`);
  if (kind === 'lines' || kind === 'cross') {   // pen hatching: rows of tapered strokes, each a little different in length, weight and slant
    const R = Math.hypot(w, h) / 2 + S, rows = Math.ceil(2 * R / S), step = rows > 500 ? 2 * R / 500 : S, P2 = (x, y) => r2(x) + ' ' + r2(y);
    const layer = (deg, rnd) => {
      let d = '';
      for (let v = -R; v <= R; v += step) {
        let u = -R - rnd() * step * 10;
        while (u < R) {
          const L = step * (8 + rnd() * 7), th = Math.max(.5, z * step * (.65 + rnd() * .4)), v0 = v + (rnd() - .5) * step * .18, drift = (rnd() - .5) * step * .28;
          const v1 = v0 + drift;
          d += `M${P2(u, v0)}L${P2(u + L * .12, v0 - th / 2)}L${P2(u + L * .85, v1 - th / 2)}L${P2(u + L, v1)}L${P2(u + L * .85, v1 + th / 2)}L${P2(u + L * .12, v0 + th / 2)}Z`;
          u += L + step * (rnd() * .9 - .15);
        }
      }
      return `<path transform="translate(${r2(w / 2)} ${r2(h / 2)}) rotate(${r2(deg)})" d="${d}"/>`;
    };
    return `${clip}<g clip-path="url(#${id}c)" fill="${c}">${layer(ang, rnd)}${kind === 'cross' ? layer(ang + 90, seededRandom(n(el.seed, 1) * 7919 + 13)) : ''}</g>`;
  }
  if (kind === 'grain' || kind === 'mottle') {
    // noise, cut off at a level so it becomes specks (grain) or soft blotches (mottle); size says how much of the box is covered
    const fine = kind === 'grain', freq = fine ? .7 / S : .12 / S;
    const m = fine ? `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 14 0 0 0 ${r2(-14 * (.66 - z * .3))}` : `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${r2(2.4 * z + .6)} 0 0 0 ${r2(-(2.4 * z + .6) * .42)}`;
    return `<filter id="${id}f" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${+freq.toFixed(5)}" numOctaves="${fine ? 2 : 4}" seed="${Math.floor(n(el.seed, 1))}" result="n"/>`
      + `<feColorMatrix in="n" type="matrix" values="${m}" result="a"/><feFlood flood-color="${c}"/><feComposite in2="a" operator="in"/></filter>${box} fill="#000" filter="url(#${id}f)"/>`;
  }
  let d = '';
  const P2 = (x, y) => r2(x) + ' ' + r2(y);
  if (kind === 'halftone') {
    // A printed halftone: the ink covers more of each cell along the angle (none at one end, `size` of it at the other). Up to half,
    // that's a dot growing in each cell; past half, the paper shows as round holes at the cells' corners that shrink to nothing, so
    // the fade reaches solid ink smoothly. Drawn in the screen's own frame (u along the angle) and turned into place.
    const R = Math.hypot(w, h) / 2 + S, step = Math.max(S, 2 * R / 110), a = ang * DEG, ca = Math.cos(a), sa = Math.sin(a);
    const e = Math.abs(w / 2 * ca) + Math.abs(h / 2 * sa) || 1, cover = u => z * clamp((u + e) / (2 * e), 0, 1);
    const inBox = (u, v, m) => { const x = w / 2 + u * ca - v * sa, y = h / 2 + u * sa + v * ca; return x > -m && y > -m && x < w + m && y < h + m; };
    const circ = (u, v, r) => `M${r2(u - r)} ${r2(v)}a${r2(r)} ${r2(r)} 0 1 0 ${r2(2 * r)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(-2 * r)} 0`;
    // The dot changes shape as it grows, as a print screen's does: round when small, a diamond at exactly half (a checkerboard), and
    // past half the paper shows as holes at the cells' corners that go from diamonds back to round as they shrink. Each shape is a
    // superellipse |x|^p + |y|^p <= r^p (p = 2 round, 1 diamond) sized to cover exactly the ink the cell needs, so there's no seam.
    const shape = (c) => { const p = 2 - 2 * Math.min(c, .5), g = lnGamma, k = 4 * Math.exp(2 * g(1 + 1 / p) - g(1 + 2 / p)); return { p, r: step * Math.sqrt(c / k) }; };
    const sp = (r, p, t) => [r * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** (2 / p), r * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** (2 / p)];
    const arc = (cx, cy, r, p, t0, t1, out) => { for (let i = 0; i <= 6; i++) { const q = sp(r, p, t0 + (t1 - t0) * i / 6); out.push([cx + q[0], cy + q[1]]); } };
    const poly = pts => 'M' + pts.map(q => r2(q[0]) + ' ' + r2(q[1])).join('L') + 'Z';
    let d = '';
    for (let u = -R; u <= R; u += step) for (let v = -R; v <= R; v += step) {
      if (!inBox(u, v, step)) continue;
      const cv = cover(u);
      if (cv <= .5) {   // a dot
        const { p, r } = shape(cv); if (r < .3) continue;
        const pts = []; for (let i = 0; i < 28; i++) { const q = sp(r, p, i / 28 * 2 * Math.PI); pts.push([u + q[0], v + q[1]]); }
        d += poly(pts);
      } else {   // the cell's square, with a quarter of a hole taken from each corner
        const { p, r } = shape(1 - cv), x0 = u - step / 2, y0 = v - step / 2, x1 = u + step / 2, y1 = v + step / 2, pts = [];
        if (r < .3) { d += poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); continue; }
        const P = Math.PI;
        arc(x0, y0, r, p, P / 2, 0, pts); arc(x1, y0, r, p, P, P / 2, pts); arc(x1, y1, r, p, 3 * P / 2, P, pts); arc(x0, y1, r, p, 0, -P / 2, pts);
        d += poly(pts);
      }
    }
    const turn = `translate(${r2(w / 2)} ${r2(h / 2)}) rotate(${r2(ang)})`;
    return `${clip}<g clip-path="url(#${id}c)" fill="${c}"><path transform="${turn}" d="${d}"/></g>`;
  }
  if (kind === 'speed') {   // wedges from round a clear oval about the focus out past the corners
    const fx = clamp(n(el.fx, .5), 0, 1) * w, fy = clamp(n(el.fy, .5), 0, 1) * h, inner = clamp(n(el.inner, .35), 0, .95);
    const Rout = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - fx, y - fy))) + 20, ex = inner * w / 2, ey = inner * h / 2;
    const N = clamp(Math.round((w + h) * 2 / S), 12, 600), slot = 2 * Math.PI / N;
    for (let i = 0; i < N; i++) {
      const a = i * slot + (rnd() - .5) * slot * .8, dw = (.15 + rnd() * .85) * z * slot * .9, ca = Math.cos(a), sa = Math.sin(a);
      const rin = (ex && ey ? ex * ey / Math.hypot(ey * ca, ex * sa) : 0) * (1 + rnd() * .35);
      d += `M${P2(fx + rin * ca, fy + rin * sa)}L${P2(fx + Rout * Math.cos(a - dw / 2), fy + Rout * Math.sin(a - dw / 2))}L${P2(fx + Rout * Math.cos(a + dw / 2), fy + Rout * Math.sin(a + dw / 2))}Z`;
    }
    return `${clip}<path clip-path="url(#${id}c)" d="${d}" fill="${c}"/>`;
  }
  if (kind === 'streaks') {   // long thin spindles in rows, running along the angle
    const R = Math.hypot(w, h) / 2 + S, rows = Math.ceil(2 * R / S);
    const step = rows > 400 ? 2 * R / 400 : S;
    for (let v = -R; v <= R; v += step) {
      let u = -R + rnd() * R * .6;
      while (u < R) {
        const L = (.15 + rnd() * .55) * R, th = z * step * (.25 + rnd() * .75), y = v + (rnd() - .5) * step * .4;
        d += `M${P2(u, y)}L${P2(u + L * .2, y - th / 2)}L${P2(u + L, y)}L${P2(u + L * .2, y + th / 2)}Z`;
        u += L + rnd() * R * .5;
      }
    }
    return `${clip}<g clip-path="url(#${id}c)"><path transform="translate(${r2(w / 2)} ${r2(h / 2)}) rotate(${r2(ang)})" d="${d}" fill="${c}"/></g>`;
  }
  // torn paper: the box filled, its top edge ragged (slow waves with small teeth on them)
  const depth = z * Math.min(h * .8, Math.max(S * 4, h * .3)), pts = [], step = Math.max(S, w / 2000);
  let wave = rnd(), next = rnd();
  for (let x = 0, i = 0; x <= w + step; x += step * (.5 + rnd()), i++) {
    if (i % 6 === 0) { wave = next; next = rnd(); }
    const t = (i % 6) / 6, sm = wave + (next - wave) * (t * t * (3 - 2 * t));
    pts.push([Math.min(x, w), depth * (.15 + .6 * sm + .25 * rnd())]);
  }
  return `<path d="M0 ${r2(h)}L${pts.map(q => P2(q[0], q[1])).join('L')}L${r2(w)} ${r2(h)}Z" fill="${c}"/>`;
}
function lineSVG(el, pg, mode) {
  const st = resolveColor(el.stroke, pg);
  let s = mode === 'edit' ? `<line x2="${el.w}" stroke="transparent" stroke-width="${Math.max(30, el.strokeW + 20)}"/>` : '';
  s += `<line x1="0" y1="0" x2="${el.w}" y2="0" stroke="${st}" stroke-width="${el.strokeW}" stroke-linecap="round"${el.dash ? ` stroke-dasharray="${el.strokeW * 3} ${el.strokeW * 4}"` : ''}/>`;
  return s;
}
/* A group's children, drawn in the group's own frame. In the editing view they carry no data-id (so a click lands on the group)
   unless the group is the one being edited from the inside. opts.foreground leaves artwork slots out, as the page does. */
function groupSVG(el, pg, mode, pfx, urls, opts) {
  const inside = mode === 'edit' && S.inGroup === el.id;
  return listSVG(el.children, pg, mode, pfx, urls, { ...opts, plain: !inside }, c => opts.foreground && c.type === 'image' && c.isArt);
}
/* ── shadow and outline on anything but text ──
   el.shadow {dx, dy, blur, color, opacity} is a drop shadow and el.outline {color, width} a sticker-style outline that follows what's
   painted (a cut-out picture's own edge, a star's points), both one SVG filter round the element. Text draws its own (textSVG). The
   outline is the element's alpha blurred and cut off sharply at twice the blur, which reaches out exactly `width` and keeps it round. */
function elementFx(el, pg, pfx) {
  const n = v => Number.isFinite(+v) ? +v : 0;
  const o = el.outline && n(el.outline.width) > 0 ? el.outline : null, sh = el.shadow && n(el.shadow.opacity) > 0 ? el.shadow : null;
  if (!o && !sh) return null;
  const id = `${pfx}fx_${el.id}`, b = aabb(el), ow = o ? n(o.width) : 0;
  const m = 20 + 2 * ow + (sh ? Math.abs(n(sh.dx)) + Math.abs(n(sh.dy)) + 3 * Math.max(0, n(sh.blur)) : 0);
  let p = '', body = 'SourceGraphic';
  if (o) {
    const c = resolveColor(o.color, pg);
    p += `<feGaussianBlur in="SourceAlpha" stdDeviation="${r2(ow / 2)}" result="ob"/><feComponentTransfer in="ob" result="oa"><feFuncA type="linear" slope="60" intercept="-0.868"/></feComponentTransfer>`
      + `<feFlood flood-color="${c === 'none' ? '#000' : c}"${c === 'none' ? ' flood-opacity="0"' : ''}/><feComposite in2="oa" operator="in" result="ol"/><feMerge result="body"><feMergeNode in="ol"/><feMergeNode in="SourceGraphic"/></feMerge>`;
    body = 'body';
  }
  if (sh) {
    const c = resolveColor(sh.color, pg), bl = Math.max(0, n(sh.blur));
    p += (bl > 0 ? `<feGaussianBlur in="${body}" stdDeviation="${r2(bl)}" result="sb"/>` : '') + `<feOffset in="${bl > 0 ? 'sb' : body}" dx="${r2(n(sh.dx))}" dy="${r2(n(sh.dy))}" result="so"/>`
      + `<feFlood flood-color="${c === 'none' ? '#000' : c}" flood-opacity="${c === 'none' ? 0 : clamp(n(sh.opacity), 0, 1)}"/><feComposite in2="so" operator="in" result="sh"/><feMerge><feMergeNode in="sh"/><feMergeNode in="${body}"/></feMerge>`;
  }
  return { id, def: `<filter id="${id}" filterUnits="userSpaceOnUse" x="${r2(b.x - m)}" y="${r2(b.y - m)}" width="${r2(b.w + 2 * m)}" height="${r2(b.h + 2 * m)}" color-interpolation-filters="sRGB">${p}</filter>` };
}
/* ── blend modes and clipping masks ──
   el.blend mixes an element into what's under it, as Photoshop's blend modes do (CSS mix-blend-mode, which every renderer and Inkscape read).
   el.clip === true is Photoshop's clipping mask: the element shows only where the nearest unclipped element below it (its base) is painted,
   so a picture can sit inside a star, a burst or the letters of a title. The base is drawn as usual; each clipped element is wrapped in a
   <g mask> whose mask is the base itself (a <use>, so a picture is never embedded twice), turned white so its alpha is what counts.
   A hidden base hides what's clipped to it; a clipped element with nothing below it is drawn as usual. */
const BLEND_MODES = [['normal', 'Normal'], ['multiply', 'Multiply'], ['darken', 'Darken'], ['color-burn', 'Color burn'], ['screen', 'Screen'], ['lighten', 'Lighten'], ['color-dodge', 'Color dodge'],
  ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['hard-light', 'Hard light'], ['difference', 'Difference'], ['exclusion', 'Exclusion'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Color'], ['luminosity', 'Luminosity']];
const BLEND_SET = new Set(BLEND_MODES.map(b => b[0]));
const blendOf = el => el.blend && el.blend !== 'normal' && BLEND_SET.has(el.blend) ? el.blend : null;
/* The index in list of what list[i] is clipped to, or -1 when it isn't clipped (or has nothing below it to clip to). */
function clipBaseIndex(list, i) { if (!list[i] || list[i].clip !== true) return -1; for (let j = i - 1; j >= 0; j--) if (list[j].clip !== true) return j; return -1; }
/* A list of elements (a page's, or a group's children) in stacking order, with clipping worked out. skip(el): leave it out (the foreground's artwork). */
function listSVG(list, pg, mode, pfx, urls, opts, skip) {
  let s = '', base = null;
  for (let i = 0; i < list.length; i++) {
    const el = list[i];
    if (el.clip === true && base) {
      if (!base.ok || el.hidden || skip(el)) continue;
      const mk = elementSVG(el, pg, mode, pfx, urls, { ...opts, noBlend: true });
      if (!mk) continue;
      const mid = `${pfx}cm_${base.el.id}`;
      if (!base.mask) {
        base.mask = true;
        const b = aabb(base.el), m = Math.max(b.w, b.h) * .5 + 200, R = `x="${r2(b.x - m)}" y="${r2(b.y - m)}" width="${r2(b.w + 2 * m)}" height="${r2(b.h + 2 * m)}"`;
        s += `<filter id="${mid}_w" filterUnits="userSpaceOnUse" ${R} color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter>`
          + `<mask id="${mid}" maskUnits="userSpaceOnUse" ${R}><use ${urls ? 'xlink:href' : 'href'}="#${pfx}${base.el.id}" filter="url(#${mid}_w)"/></mask>`;
      }
      const bl = blendOf(el);
      s += `<g mask="url(#${mid})"${bl ? ` style="mix-blend-mode:${bl}"` : ''}>${mk}</g>`;
      continue;
    }
    if (el.clip !== true) base = { el, ok: false };
    if (el.hidden || skip(el)) continue;
    const isBase = el.clip !== true && list[i + 1] && list[i + 1].clip === true;
    const mk = elementSVG(el, pg, mode, pfx, urls, isBase ? { ...opts, base: true } : opts);
    if (el.clip !== true) base.ok = !!mk;
    s += mk;
  }
  return s;
}
function elementSVG(el, pg, mode, pfx, urls, opts = {}) {
  let inner = '';
  if (el.type === 'group') inner = groupSVG(el, pg, mode, pfx, urls, opts);
  else if (el.type === 'text') inner = textSVG(el, pg, mode, pfx);
  else if (el.type === 'image') inner = imageSVG(el, pg, mode, pfx, urls);
  else if (el.type === 'vector') inner = vectorSVG(el, pg, pfx);
  else if (el.type === 'rect' || el.type === 'ellipse' || el.type === 'path') inner = shapeSVG(el, pg, mode, pfx);
  else if (el.type === 'line') inner = lineSVG(el, pg, mode);
  else if (el.type === 'texture') inner = textureSVG(el, pg, mode, pfx);
  if (!inner) return '';
  if ((el.type === 'vector' || el.type === 'path') && (el.flipX === true || el.flipY === true)) inner = `<g transform="translate(${el.flipX === true ? r2(el.w) : 0} ${el.flipY === true ? r2(el.h) : 0}) scale(${el.flipX === true ? -1 : 1} ${el.flipY === true ? -1 : 1})">${inner}</g>`;
  const tf = `translate(${r2(el.x)} ${r2(el.y)})${el.rot ? ` rotate(${r2(el.rot)})` : ''}`;
  const op = el.opacity != null && el.opacity < 1 ? ` opacity="${el.opacity}"` : '';
  const tag = mode === 'edit' ? (opts.plain ? '' : ` data-id="${el.id}"`) + (opts.base ? ` id="${pfx}${el.id}"` : '') : ` id="${pfx}${el.id}" inkscape:label="${esc(elementLabel(el))}"`;
  const bl = !opts.noBlend && blendOf(el), blS = bl ? ` style="mix-blend-mode:${bl}"` : '';
  const fx = el.type !== 'text' ? elementFx(el, pg, pfx) : null;
  if (!fx) return `<g${tag} transform="${tf}"${op}${blS}>${inner}</g>`;
  // the shadow and outline wrap the element from outside its own transform, so a turned piece still casts its shadow down the page
  return `${fx.def}<g filter="url(#${fx.id})"${blS}><g${tag} transform="${tf}"${op}>${inner}</g></g>`;
}
function artHoles(pg) {
  let d = '';
  const hole = e => { const pts = panelPoly(e), c = pts ? pts.map(q => toWorld(e, q[0], q[1])) : corners(e); d += `M${c.map(p => r2(p[0]) + ' ' + r2(p[1])).join('L')}Z`; };
  for (const e of pg.elements) {
    if (e.hidden) continue;
    if (e.type === 'image' && e.isArt) hole(e);
    else if (e.type === 'group') for (const c of e.children) if (c.type === 'image' && c.isArt && !c.hidden) hole(worldView(c, e));
  }
  return d;
}
/* mode: edit | thumb | export | foreground */
function pageInner(pg, { mode = 'edit', pfx = 's_', urls = null } = {}) {
  const W = pg.w, H = pg.h, paper = paintFor(pg.bg || '@paper', pg.gradient, pg, `${pfx}paper_grad`, { x: 0, y: 0, w: W, h: H }), bg = paper.fill;
  let out = `<defs><pattern id="${pfx}grain" width="320" height="320" patternUnits="userSpaceOnUse"><image width="320" height="320" ${urls ? 'xlink:href' : 'href'}="${GRAIN}"/></pattern>${paper.def}</defs>`;
  const gr = pg.grain ? ` opacity="${pg.grainOpacity ?? 1}"` : '';
  if (mode === 'foreground') {
    const d = `M0 0H${W}V${H}H0Z` + artHoles(pg);
    out += `<g id="${pfx}paper" inkscape:label="Paper"><path d="${d}" fill="${bg}" fill-rule="evenodd"/>${pg.grain ? `<path d="${d}" fill="url(#${pfx}grain)" fill-rule="evenodd"${gr}/>` : ''}</g>`;
  } else {
    out += `<g ${mode === 'edit' ? 'data-bg="1"' : `id="${pfx}paper" inkscape:label="Paper"`}><rect width="${W}" height="${H}" fill="${bg}"/>${pg.grain ? `<rect width="${W}" height="${H}" fill="url(#${pfx}grain)"${gr}/>` : ''}</g>`;
  }
  const fg = mode === 'foreground', skip = el => fg && el.type === 'image' && el.isArt, m = masterOf(pg);
  if (m) {   // the master's elements, under the page's own, drawn with this page's colours and number
    const mk = listSVG(m.elements, pg, fg ? 'export' : mode, pfx + 'M', urls, { foreground: fg, plain: true }, skip);
    if (mk) out += `<g${mode === 'edit' ? ' pointer-events="none" data-master="1"' : ` id="${pfx}master" inkscape:label="Master: ${esc(m.name)}"`}>${mk}</g>`;
  }
  return out + listSVG(pg.elements, pg, fg ? 'export' : mode, pfx, urls, { foreground: fg }, skip);
}
const SVG_OPEN = (w, h, extra = '', x = 0, y = 0) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="${x} ${y} ${w} ${h}" ${extra}>`;
/* The bleed: the strip round the page's edge that gets trimmed off after printing (the page size includes it). Kept within sense. */
const bleedOf = pg => clamp(+pg.bleed || 0, 0, Math.min(pg.w, pg.h) / 4);
/* opts.trim looks only at what's inside the bleed, for screens: the same drawing through a smaller window. */
function pageSVG(pg, opts = {}) {
  const { width = pg.w, height = pg.h, fontCSS = '', title = '', trim = false } = opts, b = trim ? bleedOf(pg) : 0;
  return SVG_OPEN(pg.w - 2 * b, pg.h - 2 * b, `width="${width}" height="${height}"`, b, b) +(title ? `<title>${esc(title)}</title>` : '') + (fontCSS ? `<style>${fontCSS}</style>` : '') + pageInner(pg, opts) + '</svg>';
}
function measureMarkup(mk) {
  const m = $('measure');
  m.innerHTML = `<g>${mk.replace(/url\(#__grain__\)/g, 'none')}</g>`;
  let b;
  try { b = m.firstChild.getBBox(); } catch (e) { b = { x: 0, y: 0, width: 100, height: 100 }; }
  m.innerHTML = '';
  return { x: r2(b.x), y: r2(b.y), w: r2(b.width) || 1, h: r2(b.height) || 1 };
}

/* ───────────────────────── geometry ───────────────────────── */
function toWorld(el, u, v) { const c = Math.cos(el.rot * DEG), s = Math.sin(el.rot * DEG); return [el.x + u * c - v * s, el.y + u * s + v * c]; }
function toLocal(el, X, Y) { const c = Math.cos(-el.rot * DEG), s = Math.sin(-el.rot * DEG), dx = X - el.x, dy = Y - el.y; return [dx * c - dy * s, dx * s + dy * c]; }
function corners(el) { const hh = el.type === 'line' ? 0 : el.h; return [[0, 0], [el.w, 0], [el.w, hh], [0, hh]].map(([u, v]) => toWorld(el, u, v)); }
function aabb(el) {
  const c = corners(el), xs = c.map(p => p[0]), ys = c.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
function unionBox(els) {
  if (!els.length) return null;
  const bs = els.map(aabb);
  const x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y));
  return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y };
}

/* ───────────────────────── groups ─────────────────────────
   A group is an element whose children live in its own frame (origin at its top-left; the group applies the rotation), so moving,
   rotating or resizing the group moves, rotates or resizes everything in it. Groups don't nest: grouping a group's members
   together with others merges them. While a group is edited from the inside (S.inGroup) its children are reached through
   worldView, which reads and writes page coordinates, so everything that moves, measures, aligns or lists selected elements
   treats a child like any other element. */
function eachElement(pg, fn) { for (const e of pg.elements) { fn(e, null); if (e.type === 'group') for (const c of e.children) fn(c, e); } }
function worldView(child, group) {
  return new Proxy(child, {
    get(t, k) {
      if (k === 'x' || k === 'y') { const w = toWorld(group, t.x, t.y); return k === 'x' ? w[0] : w[1]; }
      if (k === 'rot') return (group.rot || 0) + (t.rot || 0);
      return t[k];
    },
    set(t, k, v) {
      if (k === 'x' || k === 'y') { const w = toWorld(group, t.x, t.y), l = toLocal(group, k === 'x' ? v : w[0], k === 'y' ? v : w[1]); t.x = l[0]; t.y = l[1]; }
      else if (k === 'rot') t.rot = v - (group.rot || 0);
      else t[k] = v;
      return true;
    },
  });
}
function childrenBox(children) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of children) { const b = aabb(c); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/* A group of page-space elements (given in stacking order). The caller takes the originals off the page. */
function makeGroup(els, name) {
  const b = unionBox(els);
  return { id: uid(), type: 'group', name: name || 'Group', x: r2(b.x), y: r2(b.y), w: r2(b.w), h: r2(b.h), rot: 0, children: els.map(e => ({ ...clone(e), x: r2(e.x - b.x), y: r2(e.y - b.y) })) };
}
/* A group's children as page-space elements (same ids), for taking the group apart. */
function ungroupElement(g) {
  return g.children.map(c => {
    const [x, y] = toWorld(g, c.x, c.y), n = { ...clone(c), x: r2(x), y: r2(y), rot: r2((g.rot || 0) + (c.rot || 0)) };
    if (g.opacity != null && g.opacity < 1) n.opacity = r2((c.opacity ?? 1) * g.opacity);
    if (g.hidden) n.hidden = true;
    return n;
  });
}
/* Shrink-wrap a group around its children again (after one was moved or resized from the inside) without moving anything on the page. */
function refitGroup(g) {
  if (!g.children.length) return;
  const b = childrenBox(g.children);
  if (Math.abs(b.x) < .01 && Math.abs(b.y) < .01 && Math.abs(b.w - g.w) < .01 && Math.abs(b.h - g.h) < .01) return;
  const o = toWorld(g, b.x, b.y);
  for (const c of g.children) { c.x = r2(c.x - b.x); c.y = r2(c.y - b.y); }
  g.x = r2(o[0]); g.y = r2(o[1]); g.w = r2(b.w); g.h = r2(b.h);
}
function normalizeGroups(pg) {
  pg.elements = pg.elements.filter(e => e.type !== 'group' || (e.children && e.children.length));
  for (const e of pg.elements) if (e.type === 'group') refitGroup(e);
}
function pointInPoly(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/* The topmost visible child of a group under a page point. */
function childAt(g, p) {
  for (let i = g.children.length - 1; i >= 0; i--) { const c = g.children[i]; if (!c.hidden && pointInPoly(p, corners(worldView(c, g)))) return c; }
  return null;
}
/* Resize one child the way its group is being resized: positions and boxes by sx, sy; type sizes, strokes and effect sizes by their mean. */
function scaleChild(c, sx, sy) {
  const s = Math.sqrt(sx * sy), k = (o, key) => { if (o && o[key]) o[key] = r2(o[key] * s); };
  c.x = r2(c.x * sx); c.y = r2(c.y * sy); c.w = r2(c.w * sx);
  if (c.type !== 'text' && c.type !== 'line') c.h = r2(c.h * sy);
  if (c.type === 'text') for (const key of ['size', 'leading', 'tracking', 'paraSpace', 'gap']) k(c, key);
  for (const key of ['strokeW', 'radius', 'matte']) k(c, key);
  if (c.type === 'texture') k(c, 'spacing');
  if (c.type === 'image') { c.ox = r2((c.ox || 0) * sx); c.oy = r2((c.oy || 0) * sy); }
  if (c.shadow) for (const key of ['dx', 'dy', 'blur']) k(c.shadow, key);
  k(c.outline, 'width');
  if (c.highlight) for (const key of ['padX', 'padY', 'radius']) k(c.highlight, key);
  if (c.balloon) { for (const key of ['padX', 'padY', 'strokeW', 'radius']) k(c.balloon, key); for (const key of ['tx', 'ty']) if (c.balloon[key] != null) c.balloon[key] = r2(c.balloon[key] * (key === 'tx' ? sx : sy)); }
  return c;
}
/* o is the group as it was when the resize began; its children are scaled from there so the drag doesn't compound. */
function scaleGroup(g, o) {
  const sx = o.w ? g.w / o.w : 1, sy = o.h ? g.h / o.h : 1;
  g.children = o.children.map(c => scaleChild(clone(c), sx, sy));
}

/* ───────────────────────── fonts ───────────────────────── */
function hasFontInstalled(family) {
  if (String(family).includes(',')) return familyList(family).some(f => hasFontInstalled(f));
  const s = 'mmmmmmmmmmlliWWQ@#12345';
  const t = fb => { mctx.font = `40px ${fb}`; const b = mctx.measureText(s).width; mctx.font = `40px "${family}", ${fb}`; return Math.abs(mctx.measureText(s).width - b) > .05; };
  return t('monospace') || t('serif');
}
function uploadedFamilies() { return new Set([...assets.values()].filter(a => a.kind === 'font' && (P.fonts || []).includes(a.id)).map(a => a.family)); }
function fontStatus(family) {
  if (uploadedFamilies().has(family)) return 'uploaded';
  return hasFontInstalled(family) ? 'installed' : 'missing';
}
/* The headline and body fonts of a theme that can't be found anywhere in their stack, as readable names.
   forNewProject is for the start screen: fonts added to the current project don't count, because a new one starts without them.
   (A canvas can't tell an installed font from one this app registered, so those are excluded by name.) */
function themeMissingFonts(t, forNewProject = false) {
  const own = forNewProject ? uploadedFamilies() : null;
  const gone = f => forNewProject ? own.has(f) || !hasFontInstalled(f) : fontStatus(f) === 'missing';
  const out = [];
  for (const r of ['headline', 'body']) {
    const fams = t.fonts && t.fonts[r] ? familyList(t.fonts[r]) : [];
    if (fams.length && fams.every(gone) && !out.includes(fams[0])) out.push(fams[0]);
  }
  return out;
}
function familiesInUse() {
  const fams = new Map();
  for (const pg of P.pages) eachElement(pg, e => {
    if (e.type !== 'text') return;
    const f = resolveFont(e.font);
    if (!fams.has(f.family)) fams.set(f.family, f.role ? FONT_ROLE_LABEL[f.role] : 'Custom');
  });
  return fams;
}
function parseFontName(buf) {
  try {
    const dv = new DataView(buf), tag = dv.getUint32(0);
    if (![0x00010000, 0x4F54544F, 0x74727565].includes(tag)) return null;
    const n = dv.getUint16(4); let off = 0;
    for (let i = 0; i < n; i++) { const o = 12 + i * 16; if (dv.getUint32(o) === 0x6E616D65) { off = dv.getUint32(o + 8); break; } }
    if (!off) return null;
    const count = dv.getUint16(off + 2), so = off + dv.getUint16(off + 4), rec = {};
    for (let i = 0; i < count; i++) {
      const o = off + 6 + i * 12, pid = dv.getUint16(o), lid = dv.getUint16(o + 4), nid = dv.getUint16(o + 6), len = dv.getUint16(o + 8), so2 = so + dv.getUint16(o + 10);
      if (![1, 2, 16, 17].includes(nid)) continue;
      let s = '';
      if (pid === 3 || pid === 0) { if (rec[nid] && lid !== 0x409) continue; for (let j = 0; j < len; j += 2) s += String.fromCharCode(dv.getUint16(so2 + j)); }
      else if (pid === 1) { if (rec[nid]) continue; for (let j = 0; j < len; j++) s += String.fromCharCode(dv.getUint8(so2 + j)); }
      else continue;
      rec[nid] = s;
    }
    return { family: rec[1] || rec[16], sub: rec[2] || rec[17] || '', typo: rec[17] || '' };
  } catch (e) { return null; }
}
function guessStyle(sub) {
  const s = (sub || '').toLowerCase();
  const weight = /thin|hairline/.test(s) ? 100 : /extra ?light|ultra ?light/.test(s) ? 200 : /light/.test(s) ? 300 : /medium/.test(s) ? 500 : /semi ?bold|demi/.test(s) ? 600 : /extra ?bold|ultra ?bold/.test(s) ? 800 : /black|heavy/.test(s) ? 900 : /bold/.test(s) ? 700 : 400;
  return { weight, style: /italic|oblique/.test(s) ? 'italic' : 'normal' };
}
function fontDescriptors(a) {
  const peers = [...assets.values()].filter(b => b.kind === 'font' && b.family === a.family && b.style === a.style && (P.fonts || []).includes(b.id));
  return { style: a.style, weight: peers.length > 1 ? String(a.weight) : '1 1000' };
}
async function registerFont(a) {
  try {
    if (a.face) document.fonts.delete(a.face);
    const d = fontDescriptors(a);
    const face = new FontFace(a.family, await a.blob.arrayBuffer(), d);
    await face.load();
    document.fonts.add(face);
    a.face = face;
  } catch (e) { console.warn('Font failed', a.name, e); a.error = String(e.message || e); }
}
async function fontFaceCSS(families) {
  const names = new Set([...families].flatMap(familyList));   // a stack names several families; any of them may be one we have the file for
  let css = bundledFontCSS(names);
  for (const a of assets.values()) {
    if (a.kind !== 'font' || !(P.fonts || []).includes(a.id) || !names.has(a.family)) continue;
    const d = fontDescriptors(a);
    css += `@font-face{font-family:"${a.family}";font-style:${d.style};font-weight:${d.weight};src:url(${await blobToDataURL(a.blob)});}`;
  }
  return css;
}
function pageFamilies(pg) { const s = new Set(); eachDrawn(pg, e => { if (e.type === 'text' && !e.hidden) s.add(resolveFont(e.font).family); }); return s; }

/* ───────────────────────── storage (IndexedDB) ───────────────────────── */
const DB = { db: null, ok: false };
function idbOpen() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('peach-studio', 2);
      r.onupgradeneeded = () => { const d = r.result; for (const n of ['projects', 'assets', 'handles']) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); };
      r.onsuccess = () => { DB.db = r.result; DB.ok = true; res(true); };
      r.onerror = () => res(false);
      r.onblocked = () => res(false);
    } catch (e) { res(false); }
  });
}
function idbReq(store, mode, fn) {
  return new Promise((res, rej) => {
    if (!DB.ok) return res(null);
    let out;
    try {
      const tx = DB.db.transaction(store, mode);
      const r = fn(tx.objectStore(store));
      if (r) r.onsuccess = () => { out = r.result; };
      tx.oncomplete = () => res(out);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    } catch (e) { rej(e); }
  });
}
const idbGetAll = store => idbReq(store, 'readonly', s => s.getAll());
const idbGet = (store, id) => idbReq(store, 'readonly', s => s.get(id));
const idbPut = (store, v) => idbReq(store, 'readwrite', s => s.put(v));
const idbDel = (store, id) => idbReq(store, 'readwrite', s => s.delete(id));
const idbKeys = store => idbReq(store, 'readonly', s => s.getAllKeys());

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

async function imageSize(blob) {
  try { const bm = await createImageBitmap(blob); const s = { w: bm.width, h: bm.height }; bm.close && bm.close(); return s; }
  catch (e) {
    const url = URL.createObjectURL(blob);
    try { const img = new Image(); await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = url; }); return { w: img.naturalWidth || 1000, h: img.naturalHeight || 1000 }; }
    catch (e2) { return { w: 0, h: 0 }; } finally { URL.revokeObjectURL(url); }
  }
}
/* A small copy of a picture for lists (the Images tab), so showing dozens of full-size pictures doesn't mean decoding dozens of them. */
async function makeThumb(blob, max = 320) {
  try {
    const bm = await createImageBitmap(blob), k = Math.min(1, max / Math.max(bm.width, bm.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); if (bm.close) bm.close();
    return await new Promise(res => c.toBlob(res, 'image/webp', .82));
  } catch (e) { return null; }
}
/* Give an older picture (one made before thumbnails, or from a file) its thumbnail, once. Says whether it made one. */
async function ensureThumb(a) {
  if (a.kind !== 'image' || a.thumb instanceof Blob || a.thumbTried) return false;
  a.thumbTried = true;
  const t = await makeThumb(a.blob); if (!t) return false;
  a.thumb = t; a.thumbUrl = URL.createObjectURL(t);
  await idbPut('assets', stripAsset(a)).catch(() => { });
  return true;
}
async function addAsset(blob, meta) {
  const a = { id: uid('a'), mime: blob.type, blob, ...meta };
  if (a.kind === 'image') { const s = await imageSize(blob); a.w = s.w; a.h = s.h; a.thumb = (await makeThumb(blob)) || undefined; }
  await attachAsset(a);
  try { await idbPut('assets', stripAsset(a)); } catch (e) { setSaveState('Storage full — download the project file', true); }
  return a;
}
function stripAsset(a) { const { url, face, error, thumbUrl, thumbTried, ...rest } = a; return rest; }
async function attachAsset(a) {
  if (a.kind === 'image' && !a.url) a.url = URL.createObjectURL(a.blob);
  if (a.kind === 'image' && !a.thumbUrl && a.thumb instanceof Blob) a.thumbUrl = URL.createObjectURL(a.thumb);
  assets.set(a.id, a);
  if (a.kind === 'font') await registerFont(a);
}
function referencedAssets(p, withVersions) {
  const ids = new Set(p.fonts || []);
  for (const pg of p.pages) eachElement(pg, e => { if (e.asset) ids.add(e.asset); });
  if (withVersions) for (const v of p.versions || []) for (const pg of v.pages || []) eachElement(pg, e => { if (e.asset) ids.add(e.asset); });   // saved versions keep their pictures
  for (const t of p.tray || []) if (t && typeof t.asset === 'string') ids.add(t.asset);   // the Images tab's pictures are part of the project too
  return ids;
}
async function loadAssetsFor(p) {
  for (const id of referencedAssets(p)) {
    if (assets.has(id)) continue;
    const a = await idbGet('assets', id).catch(() => null);
    if (a) { await attachAsset(a); }
  }
  // re-register fonts so descriptors reflect the current project
  for (const id of p.fonts || []) { const a = assets.get(id); if (a) await registerFont(a); }
}
async function gcAssets() {
  if (!DB.ok) return;
  const keep = new Set(userFontIds); for (const p of projects) for (const id of referencedAssets(p, true)) keep.add(id);   // (userFontIds: fonts that came in a kit stay, whichever project uses them)
  if (P) for (const id of referencedAssets(P, true)) keep.add(id);
  for (const id of allPieceAssets()) keep.add(id);   // your Insert pieces' pictures
  for (const id of (await idbKeys('assets')) || []) if (!keep.has(id)) { await idbDel('assets', id); const a = assets.get(id); if (a) { if (a.url) URL.revokeObjectURL(a.url); if (a.thumbUrl) URL.revokeObjectURL(a.thumbUrl); if (a.face) document.fonts.delete(a.face); assets.delete(id); } }
}

let saveTimer = null;
function setSaveState(t, bad = false) { const s = $('saveState'); if (s) { s.textContent = t; s.classList.toggle('bad', bad); } }
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 700);
  markFileDirty();
  updateSaveState();
}
async function saveNow() {
  clearTimeout(saveTimer);
  if (!P) return;
  P.updatedAt = Date.now();
  if (P.placeholder && HIST.undo.length) delete P.placeholder;
  if (!DB.ok) return;
  try { await idbPut('projects', JSON.parse(JSON.stringify(P))); updateSaveState(); lsSet('peach-studio-active', P.id); }
  catch (e) { setSaveState('Browser storage full — press Ctrl+S to save a file', true); }
}

/* ───────────────────────── history ───────────────────────── */
const HIST = { undo: [], redo: [], key: null, t: 0 };
function snap() { return JSON.stringify({ pages: P.pages, themeId: P.themeId, customThemes: P.customThemes, swatches: P.swatches, textStyles: P.textStyles || [], name: P.name, pageId: page() && page().id, sel: S.sel }); }
function pushHistory() { HIST.undo.push(snap()); if (HIST.undo.length > 200) HIST.undo.shift(); HIST.redo.length = 0; }
function resetHistory() { HIST.undo.length = 0; HIST.redo.length = 0; HIST.key = null; }
/* ── text styles ──
   Named looks for text, kept in the project (P.textStyles [{id, name, props}]), like InDesign's paragraph styles. A text that uses
   one has tstyle: its id, and carries the look itself (props are copied onto it), so drawing never has to look a style up. Changing
   a style ("Update" from a text that differs) copies the new look onto every text in the project that uses it, in one undo step. */
const STYLE_KEYS = ['font', 'weight', 'style', 'size', 'leading', 'tracking', 'paraSpace', 'align', 'color', 'upper', 'scaleX', 'gradient', 'outline', 'highlight', 'shadow', 'arc'];
const textStyleById = id => id ? (P.textStyles || []).find(s => s.id === id) : null;
const styleProps = el => Object.fromEntries(STYLE_KEYS.map(k => [k, el[k] === undefined ? null : clone(el[k])]));
const styleDiffers = (el, st) => STYLE_KEYS.some(k => JSON.stringify(el[k] ?? null) !== JSON.stringify(st.props[k] ?? null));
function applyTextStyle(el, st) {
  for (const k of STYLE_KEYS) {
    const v = st.props[k];
    if (v != null) el[k] = clone(v);
    else if (k in TEXT_DEFAULTS) el[k] = clone(TEXT_DEFAULTS[k]);
    else delete el[k];
  }
  el.tstyle = st.id;
}
function textsUsingStyle(id) { const out = []; for (const pg of P.pages) eachElement(pg, e => { if (e.type === 'text' && e.tstyle === id) out.push(e); }); return out; }
function updateTextStyleFrom(el) {
  const st = textStyleById(el.tstyle); if (!st) return 0;
  let n = 0;
  mutate(() => { st.props = styleProps(el); for (const e of textsUsingStyle(st.id)) { applyTextStyle(e, st); n++; } }, null, { all: true, rebuild: true });
  return n;
}
function mutate(fn, key, opts) {
  const now = performance.now();
  if (!(key && key === HIST.key && (now - HIST.t < 1500 || (opts && opts.sticky)))) pushHistory();   // sticky: one undo step however slowly it goes (Try another layout)
  HIST.key = key || null; HIST.t = now;
  fn();
  changed(opts);
}
function restoreSnap(str) {
  const o = JSON.parse(str);
  P.pages = o.pages; P.themeId = o.themeId; P.customThemes = o.customThemes; P.swatches = o.swatches || []; P.textStyles = o.textStyles || []; P.name = o.name;
  const i = P.pages.findIndex(p => p.id === o.pageId);
  S.pageIdx = i >= 0 ? i : clamp(S.pageIdx, 0, P.pages.length - 1);
  S.inGroup = null; for (const pg of P.pages) normalizeGroups(pg);
  S.sel = (o.sel || []).filter(id => elById(id));
  S.crop = null;
  HIST.key = null;
  changed({ structure: true, all: true });
}
function undo() { if (!HIST.undo.length) return; HIST.redo.push(snap()); restoreSnap(HIST.undo.pop()); toast('Undone'); }
function redo() { if (!HIST.redo.length) return; HIST.undo.push(snap()); restoreSnap(HIST.redo.pop()); toast('Redone'); }

/* ───────────────────────── project lifecycle ───────────────────────── */
function makeProject(name, kind = 'blank', themeId = 'studio') {
  const p = { id: uid('proj'), name: name || 'Untitled project', themeId, customThemes: [], fonts: [], symbols: {}, swatches: [], recent: [], pages: [], dpi: 300, createdAt: Date.now(), updatedAt: Date.now() };
  const prev = P; P = p;
  if (kind === 'blank') p.pages.push(newPage());
  else if (kind === 'basics') BASICS.forEach((_, i) => p.pages.push(instantiateBasic(i)));
  else if (KIND_LAYOUTS[kind]) p.pages.push(...kindPages(kind));
  else if (HAS_PEACH) for (let i = 0; i < TEMPLATES.length; i++) p.pages.push(instantiateTemplate(i, kind === 'copy' && HAS_PEACH_COPY));
  else p.pages.push(newPage());
  P = prev;
  return p;
}
function serializeProject(p) { return JSON.parse(JSON.stringify(p)); }

/* legacy editor (v3 localStorage and PEACH-EDITOR-1/2 files) */
async function legacyToProject(o) {
  if (!HAS_PEACH) throw new Error('This file comes from an older editor that this version can’t open.');
  const p = makeProject(o.name || 'Imported project', 'templates', ['peach', 'coast', 'citrus', 'night'].includes(o.themeId) ? o.themeId : 'peach');
  const prev = P; P = p;
  try {
    for (let i = 0; i < p.pages.length && i < (o.states || []).length; i++) {
      const s = o.states[i] || {}, pg = p.pages[i];
      const by = r => pg.elements.find(e => e.role === r);
      const hd = by('headline'), bd = by('body'), ac = by('accent'), orn = by('ornaments'), art = by('art'), ins = by('inset');
      if (typeof s.name === 'string') hd.text = s.name;
      hd.hidden = s.showName === false;
      if (Array.isArray(s.paragraphs)) bd.text = s.paragraphs.join('\n\n');
      if (s.bodySize) bd.size = +s.bodySize;
      if (s.leading) bd.leading = +s.leading;
      if (typeof s.quote === 'string') ac.text = s.quote;
      if (s.quoteSize) { ac.size = +s.quoteSize; ac.leading = r2(ac.size * 1.1); }
      if (s.quoteAngle != null) ac.rot = +s.quoteAngle;
      if (s.quoteWidth) ac.w = +s.quoteWidth;
      if (s.quoteX != null && s.quoteY != null) { const a = ACC(ac); ac.x = r2(+s.quoteX + a * Math.sin(ac.rot * DEG)); ac.y = r2(+s.quoteY - a * Math.cos(ac.rot * DEG)); }
      ac.hidden = s.showQuote === false;
      orn.x += +s.ornX || 0; orn.y += +s.ornY || 0; orn.hidden = s.showOrnaments === false;
      for (const e of pg.elements) if (e.role === 'furniture') e.hidden = s.showFurniture === false;
      if (typeof s.art === 'string' && s.art.startsWith('data:')) {
        const a = await addAsset(await dataURLToBlob(s.art), { kind: 'image', name: 'Artwork ' + pad2(i + 1) });
        Object.assign(art, { asset: a.id, fit: 'contain', zoom: (+s.artZoom || 100) / 100, ox: +s.artDx || 0, oy: +s.artDy || 0 });
      }
      if (typeof s.inset === 'string' && s.inset.startsWith('data:')) {
        const a = await addAsset(await dataURLToBlob(s.inset), { kind: 'image', name: 'Inset ' + pad2(i + 1) });
        ins.asset = a.id;
      }
      ins.hidden = !(s.showInset && ins.asset);
      if (!o.blank && s.name && !/^Page \d+$/.test(s.name)) pg.name = s.name;
    }
  } finally { P = prev; }
  return p;
}
const ACC = e => ASC * e.size;

/* ───────────────────────── sample content for previews ───────────────────────── */
function sampleArt(el, pg, pfx) {
  const { w, h } = el, id = `${pfx}sa_${el.id}`;
  const a = resolveColor('@tint', pg), b = resolveColor('@secondary', pg), c = resolveColor('@headline', pg), k = resolveColor('@key', pg), p = resolveColor('@paper', pg);
  const r = Math.min(w, h);
  const pts = panelPoly(el);
  return `<clipPath id="${id}c">${pts ? `<polygon points="${polyAttr(pts)}"/>` : `<rect width="${w}" height="${h}"${el.radius ? ` rx="${el.radius}"` : ''}/>`}</clipPath>` +
    `<linearGradient id="${id}g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>` +
    `<g clip-path="url(#${id}c)"><rect width="${w}" height="${h}" fill="url(#${id}g)"/>` +
    `<circle cx="${w * .66}" cy="${h * .36}" r="${r * .26}" fill="${c}"/>` +
    `<path d="M0 ${h * .74} C ${w * .25} ${h * .6}, ${w * .5} ${h * .82}, ${w} ${h * .66} V${h} H0Z" fill="${k}" opacity=".85"/>` +
    `<path d="M0 ${h * .86} C ${w * .3} ${h * .78}, ${w * .62} ${h * .92}, ${w} ${h * .82} V${h} H0Z" fill="${p}" opacity=".18"/></g>`;
}
/* Render a page in a given theme with sample content, outside the active project. */
function renderSample(pg, themeId, pfx, projectName = 'Folio', extraSymbols = null) {
  const prev = P;
  P = { name: projectName, themeId, customThemes: prev ? prev.customThemes : [], symbols: { ...(prev ? prev.symbols : {}), ...Object.assign({}, ...TEMPLATES.map(t => t.symbols)), ...(extraSymbols || {}) }, swatches: [], pages: [pg], fonts: prev ? prev.fonts : [] };
  try { return `<svg viewBox="0 0 ${pg.w} ${pg.h}" xmlns="http://www.w3.org/2000/svg">${pageInner(pg, { mode: 'sample', pfx })}</svg>`; }
  finally { P = prev; }
}
