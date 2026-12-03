/* ───────────────────────── Covers, profiles, posters, social sizes ─────────────────────────
   More layout packs, built from the same helpers as the basics (layouts.js). Nothing here names a colour or a font:
   everything is a theme role. Text that sits on artwork is on a @key band, on a highlight box, or outlined, so it
   reads on any picture in any theme. Sizes are for 2400 × 3200 unless a layout sets its own. */
const Tape = (name, cx, cy, rot) => { const p = At(cx, cy, 360, 112, rot); return Box(name, p.x, p.y, p.w, p.h, { rot: p.rot, fill: '@tint', opacity: .85, role: 'tape' }); };
const KEYBOX = { color: '@key', padX: 32, padY: 16, radius: 0 };   // the usual highlight: a @key box behind @paper type

const COVERS = [
  {
    name: 'Cover: Classic masthead', page: 'Cover',
    build: (W, H) => [
      Img('Cover artwork', 0, 0, W, H, { isArt: true, role: 'art' }),
      T('Masthead', 120, 120, W - 240, 400, { text: '', placeholder: 'MASTHEAD', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', outline: { color: '@key', width: 16, only: false }, shadow: { dx: 0, dy: 18, blur: 28, color: '@key', opacity: .6 }, role: 'headline' }),
      T('Issue line', 120, 590, W - 240, 44, { text: '', placeholder: 'Issue 01 · Season, Year', font: '@sans', weight: 700, tracking: 6, upper: true, align: 'center', color: '@paper', highlight: { ...KEYBOX, padX: 36, padY: 14 }, role: 'furniture' }),
      T('Cover lines', 120, 1500, 1300, 100, { text: '', placeholder: 'The big story\nA second headline\nAnd one more', font: '@headline', weight: 900, leading: 176, paraSpace: 0, color: '@paper', highlight: KEYBOX, role: 'accent' }),
      Shape('Burst badge', 'burst', W - 500, 2200, 620, 620, 12, { fill: '@secondary', stroke: '@key', strokeW: 10, role: 'badge' }),
      Label('Badge text', W - 500, 2200, 480, 160, 12, { text: '', placeholder: 'NEW!', font: '@headline', weight: 900, upper: true, color: '@paper', role: 'badge' }),
      T('Kicker', 120, H - 330, 1700, 44, { text: '', placeholder: 'Also inside: names, features, notes', font: '@sans', weight: 700, tracking: 2, color: '@paper', highlight: { ...KEYBOX, padX: 28, padY: 12 }, role: 'furniture' }),
    ],
  },
  {
    name: 'Cover: Giant type', page: 'Cover',
    build: (W, H) => [
      T('Title line 1', 120, 60, W - 240, 1240, { text: '', placeholder: 'GIANT', font: '@headline', weight: 900, upper: true, fit: true, leading: 1240, color: '@headline', role: 'headline' }),
      T('Title line 2', 120, 1023, W - 240, 1240, { text: '', placeholder: 'TITLE', font: '@headline', weight: 900, upper: true, fit: true, leading: 1240, color: '@key', role: 'headline' }),
      Img('Cover artwork', 1020, 1880, 1260, 1200, { isArt: true, role: 'art', stroke: '@paper', strokeW: 24 }),
      Rule('Accent bar', 120, 2190, 600, { stroke: '@secondary', strokeW: 14 }),
      T('Cover line', 120, 2260, 800, 72, { text: '', placeholder: 'The cover story in a few words', font: '@body', style: 'italic', leading: 96, color: '@key', role: 'accent' }),
      T('Kicker', 120, 2700, 800, 40, { text: '', placeholder: 'Also inside: names, features, notes', font: '@sans', leading: 54, color: '@key', role: 'furniture' }),
      T('Issue line', 120, 3000, 800, 34, { text: '', placeholder: 'Issue 01 · Season, Year', font: '@sans', weight: 700, tracking: 5, upper: true, color: '@secondary', role: 'furniture' }),
    ],
  },
  {
    name: 'Cover: Split', page: 'Cover',
    build: (W, H) => [
      Box('Colour half', 0, 0, W / 2, H, { fill: '@headline', role: 'band' }),
      Img('Cover artwork', W / 2, 0, W / 2, H, { isArt: true, role: 'art' }),
      T('Issue line', 120, 130, 960, 36, { text: '', placeholder: 'Issue 01', font: '@sans', weight: 700, tracking: 6, upper: true, color: '@paper', role: 'furniture' }),
      Rule('Top rule', 120, 214, 960, { stroke: '@paper', strokeW: 6, role: 'furniture' }),
      T('Title', 355, 2760, 2300, 560, { text: '', placeholder: 'TITLE', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', rot: -90, role: 'headline' }),
      T('Cover line', 120, 2860, 960, 54, { text: '', placeholder: 'The cover story in a few words', font: '@body', style: 'italic', leading: 70, color: '@paper', role: 'accent' }),
    ],
  },
  {
    name: 'Cover: Framed', page: 'Cover',
    build: (W, H) => [
      Rule('Top rule', 120, 140, W - 240, { strokeW: 10 }),
      Rule('Top rule, thin', 120, 172, W - 240, { strokeW: 3 }),
      T('Masthead', 120, 212, W - 240, 56, { text: '{project}', font: '@sans', weight: 700, tracking: 12, upper: true, align: 'center', color: '@key', role: 'furniture' }),
      Rule('Masthead rule', 120, 328, W - 240, { strokeW: 3 }),
      Box('Mat', 240, 420, W - 480, 2020, { fill: '@tint', stroke: '@key', strokeW: 8, role: 'band' }),
      Img('Cover artwork', 340, 520, W - 680, 1820, { isArt: true, role: 'art', stroke: '@key', strokeW: 6 }),
      T('Title', 120, 2530, W - 240, 190, { text: '', placeholder: 'Title', font: '@headline', weight: 900, upper: true, align: 'center', color: '@headline', role: 'headline' }),
      T('Cover line', 360, 2790, W - 720, 56, { text: '', placeholder: 'The cover story in a few words', font: '@body', style: 'italic', leading: 74, align: 'center', color: '@key', role: 'accent' }),
      Rule('Bottom rule', 120, 3020, W - 240, { strokeW: 3 }),
      T('Issue line', 120, 3052, W - 240, 34, { text: '', placeholder: 'Issue 01 · Season, Year', font: '@sans', weight: 700, tracking: 6, upper: true, align: 'center', color: '@key', role: 'furniture' }),
    ],
  },
  {
    name: 'Cover: Minimal', page: 'Cover',
    build: (W, H) => [
      Img('Cover artwork', 0, 0, W, H, { isArt: true, role: 'art' }),
      T('Title', 120, H - 470, 1700, 130, { text: '', placeholder: 'Title', font: '@headline', weight: 900, upper: true, tracking: 3, color: '@paper', highlight: { ...KEYBOX, padX: 48, padY: 24 }, role: 'headline' }),
      T('Issue line', 120, H - 270, 1700, 44, { text: '', placeholder: 'Issue 01 · Season, Year', font: '@sans', weight: 700, tracking: 6, upper: true, color: '@key', highlight: { color: '@paper', padX: 32, padY: 14, radius: 0 }, role: 'accent' }),
    ],
  },
  {
    name: 'Cover: Collage', page: 'Cover',
    build: (W, H) => [
      Img('Cover artwork', 0, 0, W, H, { isArt: true, role: 'art', filter: 'duotone' }),
      Label('Title strip', W / 2, 640, 2100, 420, -5, { text: '', placeholder: 'COLLAGE', font: '@headline', weight: 900, upper: true, color: '@key', highlight: { color: '@paper', padX: 64, padY: 26, radius: 0 }, role: 'headline' }),
      Label('Strip', W / 2 + 120, 1130, 1800, 130, 4, { text: '', placeholder: 'Cut, paste, repeat', font: '@sans', weight: 700, tracking: 5, upper: true, color: '@paper', highlight: { ...KEYBOX, padX: 48, padY: 22 }, role: 'accent' }),
      Label('Issue strip', 760, 2840, 1200, 60, -3, { text: '', placeholder: 'Issue 01 · Season, Year', font: '@sans', weight: 700, tracking: 5, upper: true, color: '@key', highlight: { color: '@tint', padX: 36, padY: 16, radius: 0 }, role: 'furniture' }),
      Tape('Tape 1', 360, 470, -38), Tape('Tape 2', W - 330, 800, 34),
      Shape('Burst sticker', 'burst', W - 520, 2280, 660, 660, -14, { fill: '@secondary', stroke: '@paper', strokeW: 14, role: 'badge' }),
      Label('Sticker text', W - 520, 2280, 500, 170, -14, { text: '', placeholder: 'NEW', font: '@headline', weight: 900, upper: true, color: '@paper', role: 'badge' }),
    ],
  },
];

const PROFILES = [
  {
    name: 'Profile: Classic', page: 'Profile',
    build: (W, H) => [
      T('Name', 120, 230, W - 240, 700, { text: '', placeholder: 'NAME', font: '@headline', weight: 900, upper: true, fit: true, color: '@headline', role: 'headline' }),
      T('Deck', 120, 1060, 940, 62, { text: '', placeholder: 'A one-line introduction that sets the scene', font: '@body', style: 'italic', leading: 78, color: '@key', role: 'deck' }),
      Rule('Accent rule', 120, 1330, 200, { stroke: '@secondary', strokeW: 8 }),
      T('Body', 120, 1410, 940, 50, { text: '', placeholder: 'Body text. Leave a blank line between paragraphs.', font: '@body', leading: 64, paraSpace: 30, color: '@key', role: 'body' }),
      Img('Artwork', 1180, 1060, 1100, 1650, { isArt: true, role: 'art' }),
      T('Pull quote', 120, 2790, W - 240, 100, { text: '', placeholder: '“A line worth pulling out.”', font: '@calligraphy', style: 'italic', leading: 120, color: '@secondary', role: 'accent' }),
      ...furniture(W, H),
    ],
  },
  {
    name: 'Profile: Split', page: 'Profile',
    build: (W, H) => [
      Img('Artwork', 0, 0, 1120, H, { isArt: true, role: 'art' }),
      Box('Name block', 1120, 0, W - 1120, 1000, { fill: '@headline', role: 'band' }),
      T('Role', 1240, 170, W - 1360, 38, { text: '', placeholder: 'Role · Place', font: '@sans', weight: 700, tracking: 6, upper: true, color: '@paper', role: 'furniture' }),
      T('Name', 1240, 290, W - 1360, 520, { text: '', placeholder: 'NAME', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', role: 'headline' }),
      T('Deck', 1240, 1130, W - 1360, 60, { text: '', placeholder: 'A one-line introduction that sets the scene', font: '@body', style: 'italic', leading: 76, color: '@key', role: 'deck' }),
      Rule('Accent rule', 1240, 1420, 200, { stroke: '@secondary', strokeW: 8 }),
      T('Body', 1240, 1500, W - 1360, 48, { text: '', placeholder: 'Body text. Leave a blank line between paragraphs.', font: '@body', leading: 62, paraSpace: 28, color: '@key', role: 'body' }),
      T('Pull quote', 1240, 2650, W - 1360, 88, { text: '', placeholder: '“A line worth pulling out.”', font: '@headline', weight: 900, leading: 108, color: '@secondary', role: 'accent' }),
      T('Folio', W - 520, H - 116, 400, 34, { text: '{page}', font: '@sans', weight: 700, tracking: 2, align: 'right', color: '@key', role: 'furniture' }),
    ],
  },
  {
    name: 'Profile: Trading card', page: 'Profile',
    build: (W, H) => {
      const x = 300, w = W - 600, stats = [['Age', '19'], ['From', 'Somewhere nice'], ['Likes', 'Long walks'], ['Power', '9000']];
      return [
        Box('Card', x, 200, w, 2800, { fill: '@paper', stroke: '@key', strokeW: 20, radius: 110, role: 'band' }),
        Box('Name banner', x + 70, 270, w - 140, 280, { fill: '@key', radius: 60, role: 'band' }),
        T('Name', x + 130, 305, w - 260, 200, { text: '', placeholder: 'NAME', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', role: 'headline' }),
        Img('Artwork', x + 70, 620, w - 140, 1080, { isArt: true, role: 'art', stroke: '@key', strokeW: 10, radius: 50 }),
        T('Type', x + 70, 1735, w - 140, 38, { text: '', placeholder: 'Type · Species · Class', font: '@sans', weight: 700, tracking: 5, upper: true, align: 'center', color: '@secondary', role: 'furniture' }),
        Box('Stats block', x + 70, 1840, w - 140, 560, { fill: '@tint', radius: 50, role: 'band' }),
        ...stats.flatMap(([label, value], i) => {
          const y = 1900 + i * 125;
          return [
            T('Stat ' + (i + 1) + ' label', x + 130, y + 6, 600, 38, { text: '', placeholder: label, font: '@sans', weight: 700, tracking: 5, upper: true, color: '@key', role: 'furniture' }),
            T('Stat ' + (i + 1) + ' value', x + 730, y, w - 860, 48, { text: '', placeholder: value, font: '@headline', weight: 900, align: 'right', color: '@headline', role: 'accent' }),
            ...(i < stats.length - 1 ? [Rule('Stat rule ' + (i + 1), x + 130, y + 84, w - 260, { strokeW: 2, opacity: .5 })] : []),
          ];
        }),
        T('Bio', x + 90, 2450, w - 180, 38, { text: '', placeholder: 'A few lines about them. Leave a blank line between paragraphs.', font: '@body', leading: 52, paraSpace: 22, color: '@key', role: 'body' }),
        T('Card footer', x + 70, 2900, w - 140, 30, { text: '{project} · No. {page}', font: '@sans', weight: 700, tracking: 4, upper: true, align: 'center', color: '@key', role: 'furniture' }),
      ];
    },
  },
];

const POSTERS = [
  {
    name: 'Poster: Event', page: 'Poster',
    build: (W, H) => [
      T('Title', 120, 130, W - 240, 700, { text: '', placeholder: 'EVENT', font: '@headline', weight: 900, upper: true, fit: true, color: '@headline', role: 'headline' }),
      Img('Artwork', 120, 960, W - 240, 1370, { isArt: true, role: 'art' }),
      Box('Date band', 0, 2410, W, 440, { fill: '@key', role: 'band' }),
      T('Date', 120, 2490, W - 240, 240, { text: '', placeholder: 'SAT 12 JULY', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', role: 'accent' }),
      T('Time', 120, 2760, W - 240, 52, { text: '', placeholder: 'Doors 7 pm · Music 8 pm', font: '@sans', weight: 700, tracking: 5, upper: true, color: '@paper', role: 'furniture' }),
      T('Venue', 120, 2950, 1000, 46, { text: '', placeholder: 'Venue name\nStreet, City', font: '@body', leading: 64, paraSpace: 0, color: '@key', role: 'body' }),
      T('Tickets', W - 1120, 2950, 1000, 46, { text: '', placeholder: 'Tickets £10\nexample.com', font: '@body', leading: 64, paraSpace: 0, align: 'right', color: '@key', role: 'body' }),
    ],
  },
  {
    name: 'Poster: Art print', page: 'Poster',
    build: (W, H) => [
      Img('Artwork', 240, 240, W - 480, 2540, { isArt: true, role: 'art' }),
      Rule('Credit rule', 240, 2890, W - 480, { strokeW: 2 }),
      T('Artist', 240, 2940, 1000, 36, { text: '', placeholder: 'Artist name', font: '@sans', weight: 700, tracking: 6, upper: true, color: '@key', role: 'headline' }),
      T('Title and year', W - 1240, 2934, 1000, 40, { text: '', placeholder: 'Title of the piece, 2026', font: '@body', style: 'italic', align: 'right', color: '@key', role: 'accent' }),
    ],
  },
  {
    name: 'Poster: Type-led', page: 'Poster',
    build: (W, H) => [
      T('Line 1', 120, 90, W - 240, 760, { text: '', placeholder: 'MAKE', font: '@headline', weight: 900, upper: true, fit: true, leading: 760, color: '@headline', role: 'headline' }),
      T('Line 2', 120, 697, W - 240, 760, { text: '', placeholder: 'SOME', font: '@headline', weight: 900, upper: true, fit: true, leading: 760, color: '@key', role: 'headline' }),
      T('Line 3', 120, 1304, W - 240, 760, { text: '', placeholder: 'NOISE', font: '@headline', weight: 900, upper: true, fit: true, leading: 760, color: '@secondary', role: 'headline' }),
      Img('Art circle', W - 900, H - 1080, 740, 740, { isArt: true, role: 'art', radius: 370, stroke: '@key', strokeW: 10 }),
      T('Small print', 120, H - 900, 1100, 46, { text: '', placeholder: 'A line or two about it.\nWhere, when, who.', font: '@body', leading: 64, paraSpace: 0, color: '@key', role: 'body' }),
      T('Handle', 120, H - 320, 1100, 34, { text: '{project}', font: '@sans', weight: 700, tracking: 5, upper: true, color: '@secondary', role: 'furniture' }),
    ],
  },
];

/* Social posts in the other common sizes: square (1080 × 1080) and story (1080 × 1920, keeping clear of the top and bottom the app covers). */
SOCIAL.push(
  {
    name: 'Square: art + title', w: 1080, h: 1080,
    build: (W, H) => [
      Img('Artwork', 0, 0, W, H, { isArt: true, role: 'art' }),
      Box('Shade', 0, H - 340, W, 340, { fill: '@key', opacity: .6, role: 'band' }),
      T('Title', 60, H - 300, W - 120, 120, { text: '', placeholder: 'Title', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', role: 'headline' }),
      T('Subtitle', 60, H - 165, W - 120, 40, { text: '', placeholder: 'A line about the piece', font: '@body', style: 'italic', color: '@paper', role: 'accent' }),
      T('Handle', 60, H - 95, W - 120, 26, { text: '{project}', font: '@sans', weight: 700, tracking: 3, upper: true, color: '@paper', role: 'furniture' }),
    ],
  },
  {
    name: 'Square: framed art', w: 1080, h: 1080,
    build: (W, H) => [
      Img('Artwork', 80, 80, W - 160, 700, { isArt: true, role: 'art', stroke: '@key', strokeW: 4 }),
      T('Title', 80, 830, W - 160, 76, { text: '', placeholder: 'Title', font: '@headline', weight: 900, color: '@headline', role: 'headline' }),
      T('Caption', 80, 925, W - 160, 34, { text: '', placeholder: 'A short caption', font: '@body', color: '@key', role: 'accent' }),
      T('Handle', 80, 1000, W - 160, 24, { text: '{project}', font: '@sans', weight: 700, tracking: 3, upper: true, color: '@secondary', align: 'right', role: 'furniture' }),
    ],
  },
  {
    name: 'Story: art + title', w: 1080, h: 1920,
    build: (W, H) => [
      Img('Artwork', 0, 0, W, H, { isArt: true, role: 'art' }),
      T('Handle', 60, 270, W - 120, 28, { text: '{project}', font: '@sans', weight: 700, tracking: 4, upper: true, color: '@paper', highlight: { ...KEYBOX, padX: 22, padY: 10 }, role: 'furniture' }),
      Box('Shade', 0, H - 700, W, 700, { fill: '@key', opacity: .6, role: 'band' }),
      T('Title', 60, H - 640, W - 120, 220, { text: '', placeholder: 'Title', font: '@headline', weight: 900, upper: true, fit: true, color: '@paper', role: 'headline' }),
      T('Subtitle', 60, H - 380, W - 120, 52, { text: '', placeholder: 'A line about the piece', font: '@body', style: 'italic', leading: 68, color: '@paper', role: 'accent' }),
    ],
  },
  {
    name: 'Story: framed art', w: 1080, h: 1920,
    build: (W, H) => [
      Img('Artwork', 90, 280, W - 180, 1040, { isArt: true, role: 'art', stroke: '@key', strokeW: 4 }),
      T('Title', 90, 1390, W - 180, 120, { text: '', placeholder: 'Title', font: '@headline', weight: 900, upper: true, fit: true, color: '@headline', role: 'headline' }),
      T('Caption', 90, 1550, W - 180, 44, { text: '', placeholder: 'A short caption', font: '@body', style: 'italic', leading: 60, color: '@key', role: 'accent' }),
      T('Handle', 90, 190, W - 180, 28, { text: '{project}', font: '@sans', weight: 700, tracking: 4, upper: true, color: '@secondary', role: 'furniture' }),
    ],
  }
);

/* ── Comic pages: a grid of panels for your pictures, 2400 × 3600 (2:3). A panel is an empty picture frame with an ink border; the gutter
   between panels is the paper, so a theme's colours show through. Panels are numbered in reading order (rows from the top, then across). ── */
const COMIC_MARGIN = 120, COMIC_GUTTER = 48;
const Panel = (name, x, y, w, h) => Img(name, x, y, w, h, { isArt: true, role: 'art', stroke: '@key', strokeW: 12 });
/* rows: [[height weight, [width weights of the panels across it]], ...] spread over the page inside its margin, with a gutter between. */
function panelGrid(W, H, rows, margin = COMIC_MARGIN, gutter = COMIC_GUTTER) {
  const inner = H - margin * 2 - gutter * (rows.length - 1), total = rows.reduce((s, r) => s + r[0], 0), out = [];
  let y = margin;
  rows.forEach(([weight, cols], r) => {
    const h = r === rows.length - 1 ? H - margin - y : Math.round(inner * weight / total), across = W - margin * 2 - gutter * (cols.length - 1), sum = cols.reduce((s, c) => s + c, 0);
    let x = margin;
    cols.forEach((c, i) => { const w = i === cols.length - 1 ? W - margin - x : Math.round(across * c / sum); out.push(Panel('Panel ' + (out.length + 1), x, y, w, h)); x += w + gutter; });
    y += h + gutter;
  });
  return out;
}
const COMICS = [
  ['Comic: Splash page', [[1, [1]]]],
  ['Comic: Two stacked', [[1, [1]], [1, [1]]]],
  ['Comic: Three rows', [[1, [1]], [1, [1]], [1, [1]]]],
  ['Comic: Four-row strip', [[1, [1]], [1, [1]], [1, [1]], [1, [1]]]],
  ['Comic: Four panels', [[1, [1, 1]], [1, [1, 1]]]],
  ['Comic: Six panels', [[1, [1, 1]], [1, [1, 1]], [1, [1, 1]]]],
  ['Comic: Wide top, two below', [[1.25, [1]], [1, [1, 1]]]],
  ['Comic: Two above, wide below', [[1, [1, 1]], [1.25, [1]]]],
  ['Comic: Five panels', [[1, [1, 1]], [1.15, [1]], [1, [1, 1]]]],
  ['Comic: Cinematic', [[1, [1]], [2, [1]], [1, [1]]]],
].map(([name, rows]) => ({ name, page: 'Comic page', build: (W, H) => panelGrid(W, H, rows) }));
COMICS.push({
  name: 'Comic: Tall left, three right', page: 'Comic page',
  build: (W, H) => {
    const m = COMIC_MARGIN, g = COMIC_GUTTER, inner = H - m * 2, lw = Math.round((W - m * 2 - g) * .45), rx = m + lw + g, rh = Math.round((inner - g * 2) / 3);
    return [Panel('Panel 1', m, m, lw, inner), Panel('Panel 2', rx, m, W - m - rx, rh), Panel('Panel 3', rx, m + rh + g, W - m - rx, rh), Panel('Panel 4', rx, m + (rh + g) * 2, W - m - rx, inner - (rh + g) * 2)];
  },
});

/* Panels with slanted gutters: pts are the panel's corners in page pixels; the frame's box is whatever holds them and its shape the corners. */
const frac4 = v => Math.round(v * 10000) / 10000;
function PolyPanel(name, pts) {
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x0 = Math.round(Math.min(...xs)), y0 = Math.round(Math.min(...ys)), w = Math.round(Math.max(...xs)) - x0, h = Math.round(Math.max(...ys)) - y0;
  const el = Panel(name, x0, y0, w, h);
  el.poly = pts.map(([x, y]) => [frac4((x - x0) / w), frac4((y - y0) / h)]);
  return el;
}
COMICS.push({
  name: 'Comic: Slanted pair', page: 'Comic page',   // two panels side by side with a diagonal gutter between them
  build: (W, H) => {
    const m = COMIC_MARGIN, g = COMIC_GUTTER, top = m, bot = H - m, hh = bot - top, s = 420, tx = W / 2 + s / 2, bx = W / 2 - s / 2, dx = (g / 2) * Math.hypot(hh, s) / hh;
    return [PolyPanel('Panel 1', [[m, top], [tx - dx, top], [bx - dx, bot], [m, bot]]), PolyPanel('Panel 2', [[tx + dx, top], [W - m, top], [W - m, bot], [bx + dx, bot]])];
  },
});
COMICS.push({
  name: 'Comic: Slanted rows', page: 'Comic page',   // three rows with diagonal gutters between them
  build: (W, H) => {
    const m = COMIC_MARGIN, g = COMIC_GUTTER, n = 3, s = 260, across = W - 2 * m, inner = H - 2 * m, dy = (g / 2) * Math.hypot(across, s) / across, out = [];
    const cut = k => m + k * inner / n;   // the middle of the gutter between row k-1 and row k, where it crosses the page's middle
    for (let i = 0; i < n; i++) {
      const topL = i ? cut(i) + s / 2 + dy : m, topR = i ? cut(i) - s / 2 + dy : m, botL = i < n - 1 ? cut(i + 1) + s / 2 - dy : H - m, botR = i < n - 1 ? cut(i + 1) - s / 2 - dy : H - m;
      out.push(PolyPanel('Panel ' + (i + 1), [[m, topL], [W - m, topR], [W - m, botR], [m, botL]]));
    }
    return out;
  },
});

LAYOUT_PACKS.splice(1, 0,
  { id: 'covers', name: 'Covers', note: 'six looks for the front of a zine or magazine', w: 2400, h: 3200, layouts: COVERS },
  { id: 'profiles', name: 'Character profiles', note: 'a name, a bio and your art', w: 2400, h: 3200, layouts: PROFILES },
  { id: 'posters', name: 'Posters & prints', note: 'events, art prints and type', w: 2400, h: 3200, layouts: POSTERS },
  { id: 'comics', name: 'Comic pages', note: 'panels for your pictures, numbered in reading order', w: 2400, h: 3600, layouts: COMICS });
