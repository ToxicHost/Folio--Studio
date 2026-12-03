/* ───────────────────────── Basics layout pack ─────────────────────────
   Generic, theme-driven layouts. Every colour and font is a theme role, so they
   take on whatever theme or page colours are active. Sizes are for 2400 × 3200. */
function T(name, x, y, w, size, props = {}) {
  return { ...clone(TEXT_DEFAULTS), id: uid(), name, x, y, w, h: size, size, leading: Math.round(size * 1.18), paraSpace: Math.round(size * .6), ...props };
}
function Img(name, x, y, w, h, props = {}) { return { ...clone(IMAGE_DEFAULTS), id: uid(), name, x, y, w, h, ...props }; }
function Rule(name, x, y, w, props = {}) { return { id: uid(), type: 'line', name, x, y, w, h: 0, rot: 0, stroke: '@key', strokeW: 3, dash: false, ...props }; }
function Box(name, x, y, w, h, props = {}) { return { id: uid(), type: 'rect', name, x, y, w, h, rot: 0, fill: '@secondary', stroke: 'none', strokeW: 0, radius: 0, ...props }; }
/* Where to put a w × h box so that, rotated by rot degrees about its own corner (as elements are), its centre lands on (cx, cy). */
function At(cx, cy, w, h, rot = 0) {
  const a = rot * DEG, c = Math.cos(a), s = Math.sin(a);
  return { x: Math.round(cx - (w / 2) * c + (h / 2) * s), y: Math.round(cy - (w / 2) * s - (h / 2) * c), w, h, rot };
}
/* A path shape (star, burst, ...) centred on (cx, cy). */
function Shape(name, kind, cx, cy, w, h, rot, props = {}) { return { id: uid(), type: 'path', kind, name, ...At(cx, cy, w, h, rot), fill: '@secondary', stroke: 'none', strokeW: 0, ...props }; }
/* One line of centred text whose letters, not its box, are centred on (cx, cy): for badges, stickers and strips. */
function Label(name, cx, cy, w, size, rot, props = {}) {
  const a = rot * DEG, k = size * .1, p = At(cx - k * Math.sin(a), cy + k * Math.cos(a), w, size * 1.08, rot);
  return T(name, p.x, p.y, w, size, { rot, align: 'center', ...props });
}
function furniture(W, H, onArt = false) {
  const c = onArt ? '@paper' : '@key';
  return [
    T('Masthead', 120, 84, 900, 34, { text: '{project}', font: '@sans', weight: 700, tracking: 4, upper: true, color: c, role: 'furniture' }),
    Rule('Header rule', 120, 150, W - 240, { strokeW: 2, stroke: c, role: 'furniture' }),
    Rule('Footer rule', 120, H - 150, W - 240, { strokeW: 2, stroke: c, role: 'furniture' }),
    T('Folio', W - 520, H - 116, 400, 34, { text: '{page}', font: '@sans', weight: 700, tracking: 2, align: 'right', color: c, role: 'furniture' }),
    T('Section label', 120, H - 116, 900, 30, { text: '', placeholder: 'Section', font: '@sans', tracking: 3, upper: true, color: c, role: 'furniture' }),
  ];
}
const BASICS = [
  {
    name: 'Cover',
    build: (W, H) => [
      Img('Cover artwork', 0, 0, W, H, { isArt: true, role: 'art' }),
      Box('Title band', 0, 0, W, 700, { fill: '@key', opacity: .55, role: 'band' }),
      T('Title', 120, 130, W - 240, 360, { text: '', placeholder: 'Title', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', role: 'headline' }),
      T('Issue line', 120, 600, 1400, 48, { text: '', placeholder: 'Issue 01 · Season, Year', font: '@sans', weight: 700, tracking: 4, upper: true, color: '@paper', role: 'furniture' }),
      Box('Bottom band', 0, H - 860, W, 860, { fill: '@key', opacity: .55, role: 'band' }),
      Box('Accent bar', 120, H - 760, 260, 24, { fill: '@headline' }),
      T('Cover line', 120, H - 700, 1600, 130, { text: '', placeholder: 'The cover story in a few words', font: '@headline', weight: 900, leading: 140, color: '@paper', role: 'accent' }),
      T('Cover kicker', 120, H - 260, 1600, 46, { text: '', placeholder: 'Also inside: names, features, notes', font: '@sans', tracking: 1, color: '@paper', role: 'furniture' }),
    ],
  },
  {
    name: 'Feature, image right',
    build: (W, H) => [
      Img('Artwork', 1120, 330, 1160, 1740, { isArt: true, role: 'art' }),
      T('Headline', 120, 300, 920, 300, { text: '', placeholder: 'Name', font: '@headline', weight: 900, upper: true, fit: true, color: '@headline', role: 'headline' }),
      T('Deck', 120, 700, 900, 64, { text: '', placeholder: 'A one-line introduction that sets the scene', font: '@body', style: 'italic', leading: 78, color: '@key', role: 'deck' }),
      Rule('Accent rule', 120, 920, 200, { stroke: '@secondary', strokeW: 8 }),
      T('Body', 120, 1000, 900, 50, { text: '', placeholder: 'Body text. Leave a blank line between paragraphs.', font: '@body', leading: 64, paraSpace: 30, color: '@key', role: 'body' }),
      T('Pull quote', 120, 2280, W - 240, 120, { text: '', placeholder: '“A line worth pulling out.”', font: '@headline', weight: 900, leading: 132, color: '@secondary', role: 'accent' }),
      ...furniture(W, H),
    ],
  },
  {
    name: 'Feature, image left',
    build: (W, H) => [
      Img('Artwork', 120, 330, 1160, 1740, { isArt: true, role: 'art' }),
      T('Headline', 1360, 300, 920, 300, { text: '', placeholder: 'Name', font: '@headline', weight: 900, upper: true, fit: true, color: '@headline', role: 'headline' }),
      T('Deck', 1360, 700, 920, 64, { text: '', placeholder: 'A one-line introduction that sets the scene', font: '@body', style: 'italic', leading: 78, color: '@key', role: 'deck' }),
      Rule('Accent rule', 1360, 920, 200, { stroke: '@secondary', strokeW: 8 }),
      T('Body', 1360, 1000, 920, 50, { text: '', placeholder: 'Body text. Leave a blank line between paragraphs.', font: '@body', leading: 64, paraSpace: 30, color: '@key', role: 'body' }),
      T('Pull quote', 120, 2280, W - 240, 120, { text: '', placeholder: '“A line worth pulling out.”', font: '@headline', weight: 900, leading: 132, color: '@secondary', role: 'accent', align: 'right' }),
      ...furniture(W, H),
    ],
  },
  {
    name: 'Article, two columns',
    build: (W, H) => [
      T('Headline', 120, 230, W - 240, 340, { text: '', placeholder: 'Headline', font: '@headline', weight: 900, upper: true, fit: true, color: '@headline', role: 'headline' }),
      T('Deck', 120, 640, 1700, 66, { text: '', placeholder: 'A standfirst that tells the reader why to keep going', font: '@body', style: 'italic', leading: 80, color: '@key', role: 'deck' }),
      Img('Lead image', 120, 860, W - 240, 1000, { role: 'art', isArt: true }),
      T('Caption', 120, 1890, 1400, 34, { text: '', placeholder: 'Caption for the lead image', font: '@sans', color: '@key', opacity: .75, role: 'caption' }),
      T('Body', 120, 2000, W - 240, 48, { text: '', placeholder: 'Body text flows across two balanced columns. Leave a blank line between paragraphs.', font: '@body', leading: 62, paraSpace: 28, cols: 2, gap: 110, color: '@key', align: 'justify', role: 'body' }),
      ...furniture(W, H),
    ],
  },
  {
    name: 'Full image + caption',
    build: (W, H) => [
      Img('Artwork', 240, 300, W - 480, 2400, { isArt: true, role: 'art', stroke: '@key', strokeW: 4 }),
      T('Caption title', 240, 2780, W - 480, 72, { text: '', placeholder: 'Title of the piece', font: '@headline', weight: 900, align: 'center', color: '@headline', role: 'headline' }),
      T('Caption', 240, 2890, W - 480, 46, { text: '', placeholder: 'Medium, year · a short note about the work', font: '@body', style: 'italic', align: 'center', color: '@key', role: 'accent' }),
      T('Folio', W / 2 - 200, H - 116, 400, 34, { text: '{page}', font: '@sans', weight: 700, tracking: 2, align: 'center', color: '@key', role: 'furniture' }),
    ],
  },
  {
    name: 'Grid of four',
    build: (W, H) => {
      const out = [T('Headline', 120, 230, W - 240, 220, { text: '', placeholder: 'Gallery', font: '@headline', weight: 900, upper: true, color: '@headline', role: 'headline' })];
      const cw = (W - 240 - 80) / 2, ch = 1090;   // two rows plus captions end above the footer rule
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([c, r], i) => {
        const x = 120 + c * (cw + 80), y = 560 + r * (ch + 200);
        out.push(Img('Image ' + (i + 1), x, y, cw, ch, { isArt: true, role: 'art' }));
        out.push(T('Caption ' + (i + 1), x, y + ch + 36, cw, 40, { text: '', placeholder: 'Caption', font: '@sans', color: '@key', role: 'caption' }));
      });
      return [...out, ...furniture(W, H)];
    },
  },
];
/* Social posts are 1080 × 1350; sizes below are in those pixels. */
const SOCIAL = [
  {
    name: 'Social: art + title',
    build: (W, H) => [
      Img('Artwork', 0, 0, W, H, { isArt: true, role: 'art' }),
      Box('Shade', 0, H - 420, W, 420, { fill: '@key', opacity: .6 }),
      T('Title', 60, H - 360, W - 120, 120, { text: '', placeholder: 'Title', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', role: 'headline' }),
      T('Subtitle', 60, H - 190, W - 120, 40, { text: '', placeholder: 'A line about the piece', font: '@body', style: 'italic', color: '@paper', role: 'accent' }),
      T('Handle', 60, H - 100, W - 120, 26, { text: '{project}', font: '@sans', weight: 700, tracking: 3, upper: true, color: '@paper', role: 'furniture' }),
    ],
  },
  {
    name: 'Social: framed art',
    build: (W, H) => [
      Img('Artwork', 90, 90, W - 180, 960, { isArt: true, role: 'art', stroke: '@key', strokeW: 4 }),
      T('Title', 90, 1100, W - 180, 76, { text: '', placeholder: 'Title', font: '@headline', weight: 900, color: '@headline', role: 'headline' }),
      T('Caption', 90, 1200, W - 180, 34, { text: '', placeholder: 'A short caption', font: '@body', color: '@key', role: 'accent' }),
      T('Handle', 90, 1270, W - 180, 24, { text: '{project}', font: '@sans', weight: 700, tracking: 3, upper: true, color: '@secondary', align: 'right', role: 'furniture' }),
    ],
  },
];
const LAYOUT_PACKS = [
  { id: 'basics', name: 'Features & articles', note: 'follow your theme’s colours and fonts', w: 2400, h: 3200, layouts: BASICS },
  { id: 'social', name: 'Social posts', note: 'portrait, square and story, 1080 px wide', w: 1080, h: 1350, layouts: SOCIAL },
];
const KIND_LAYOUTS = {
  profile: ['Profile: Classic'],
  zine: ['Cover: Classic masthead', 'Feature, image right', 'Feature, image left', 'Article, two columns'],
  poster: ['Poster: Art print'],
  social: ['Social: art + title'],
  comic: ['Comic: Wide top, two below', 'Comic: Four panels', 'Comic: Six panels'],
};
/* A layout may set its own size (w, h) and the name its page gets (page). Names are unique across packs. */
const SECTION_PREFIX = /^(Social|Cover|Profile|Poster|Comic): /;
function layoutLabel(L) { return L.name.replace(SECTION_PREFIX, ''); }   // as shown under its pack's heading
function findLayout(name) { for (const pack of LAYOUT_PACKS) { const L = pack.layouts.find(l => l.name === name); if (L) return [pack, L]; } return null; }
function instantiateLayout(pack, L) {
  const w = L.w || pack.w, h = L.h || pack.h;
  return { id: uid('p'), name: L.page || layoutLabel(L), w, h, bg: '@paper', grain: false, grainOpacity: .6, palette: clone(DEFAULT_PALETTE), template: null, pack: pack.id, elements: L.build(w, h) };
}
function instantiateBasic(i) { return instantiateLayout(LAYOUT_PACKS[0], BASICS[i]); }
