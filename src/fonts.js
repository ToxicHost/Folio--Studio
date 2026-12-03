/* ───────────────────────── bundled fonts (Phase 6.2) ─────────────────────────
   Nine open-licence families come inside Folio (BUNDLED_FONTS, from src/fonts/ by build.py), so the built-in themes look the same on
   every computer. They're registered with the FontFace API when Folio starts, like fonts you add yourself, and embedded in exports the
   same way (fontFaceCSS). The theme stacks in core.js name them first, with the usual system fonts after them as a fallback.
   PEACH's headline font, the Extra Condensed Black cut of Noto Serif Display, is the same bundled file under that name, with its width
   and weight axes pinned (BUNDLED_ALIASES). */
const bundledFaces = () => [...BUNDLED_FONTS.map(f => ({ ...f })), ...BUNDLED_ALIASES.flatMap(a => BUNDLED_FONTS.filter(f => f.family === a.family).map(f => ({ ...f, family: a.alias, weight: a.weight, stretch: a.stretch })))];
const BUNDLED_FAMILIES = [...new Set(BUNDLED_FONTS.map(f => f.family))].sort();
const isBundled = family => BUNDLED_FAMILIES.includes(family) || BUNDLED_ALIASES.some(a => a.alias === family);
let bundledBytes = null;
function bundledBuffer(f) {   // the font file as bytes, decoded once per file
  bundledBytes = bundledBytes || new Map();
  if (!bundledBytes.has(f.data)) { const bin = atob(f.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); bundledBytes.set(f.data, u); }
  return bundledBytes.get(f.data);
}
async function registerBundledFonts() {
  await Promise.all(bundledFaces().map(async f => {
    try {
      const desc = { style: f.style, weight: f.weight }; if (f.stretch) desc.stretch = f.stretch;
      const face = new FontFace(f.family, bundledBuffer(f), desc);
      await face.load(); document.fonts.add(face);
    } catch (e) { console.warn('Bundled font failed', f.family, e); }
  }));
  fontEpoch++; layoutCache.clear();
}
/* @font-face rules (as CSS text) for the bundled fonts whose family is among `names`, with the file inline, for exports. */
function bundledFontCSS(names) {
  let css = '';
  for (const f of bundledFaces()) if (names.has(f.family)) css += `@font-face{font-family:"${f.family}";font-style:${f.style};font-weight:${f.weight};${f.stretch ? `font-stretch:${f.stretch};` : ''}src:url(data:${f.mime || 'font/woff2'};base64,${f.data}) format("${f.format || 'woff2'}");}`;
  return css;
}
/* Help → "Fonts and licences": what comes with Folio, and the licence each font's makers asked to travel with it. */
function fontLicencesDialog() {
  const rows = BUNDLED_FAMILIES.map(fam => h('details', { class: 'licRow' }, h('summary', {}, h('b', {}, fam), h('small', {}, 'SIL Open Font License 1.1')), h('pre', { class: 'licText' }, BUNDLED_LICENCES[fam])));
  return modal({ title: 'Fonts and licences', wide: false, actions: [{ label: 'Close', primary: true }],
    body: h('div', {}, h('p', { style: { margin: '0 0 12px', lineHeight: 1.5 } }, 'These fonts come with Folio so your themes look the same on every computer. Each is free and open: you may use them in anything you make, including work you sell. Their licences, as their makers wrote them, are below.'), ...rows) });
}
