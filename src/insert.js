/* ───────────────────────── Insert library (the Insert tab) ─────────────────────────
   Ready-made pieces: text styles, shapes, badges, frames, ornaments. Like the layouts they name only theme roles (@key, @headline,
   ...), so they take on whatever theme and page colours are active. Each piece is built at the size it would have on a page 2400
   wide and scaled to the page it lands on; a piece of several parts goes in as a group. The previews in the panel are drawn by the
   page's own renderer (pageInner, 'sample' mode) in the current theme, so what you click is what you get.
   An item is { id, name, build() }; build() returns { els, rot?, name?, syms? }: fresh elements with their top-left near 0,0,
   an optional turn for the whole piece, a name for the group, and any vector symbols the elements use. */
const INSERT_TYPE = 'application/x-folio-insert';   // dataTransfer type for dragging a piece onto the page
const INSERT_BASE = 2400;                           // page width the pieces are designed for

/* ── text styles: [id, name, sample text, size in the panel, size on a 2400 page, properties] ── */
const INSERT_TEXT = [
  ['text-title', 'Title', 'Big title', 30, 300, { font: '@headline', weight: 900, upper: true, leading: 300, color: '@headline', w: 1900 }],
  ['text-heading', 'Heading', 'Heading', 21, 150, { font: '@headline', weight: 900, leading: 160, color: '@key', w: 1700 }],
  ['text-subheading', 'Subheading', 'A line that sets the scene', 16, 84, { font: '@body', style: 'italic', leading: 102, color: '@key', w: 1600 }],
  ['text-body', 'Body text', 'Body text sits here, in your theme’s body font. Leave a blank line between paragraphs.', 12, 52, { font: '@body', leading: 72, paraSpace: 30, color: '@key', w: 1000 }],
  ['text-caption', 'Caption', 'Caption · medium, year', 11, 36, { font: '@sans', leading: 50, color: '@key', opacity: .75, w: 1000 }],
  ['text-quote', 'Pull quote', '“A line worth pulling out.”', 18, 130, { font: '@headline', weight: 900, leading: 142, color: '@secondary', w: 1700 }],
  ['text-label', 'Label', 'NEW ISSUE', 11, 40, { font: '@sans', weight: 700, tracking: 8, upper: true, leading: 52, color: '@paper', highlight: { color: '@secondary', padX: 32, padY: 16, radius: 0 }, w: 900 }],
  ['text-number', 'Big number', '01', 46, 600, { font: '@headline', weight: 900, leading: 600, color: '@secondary', w: 1100 }],
].map(([id, name, sample, pv, size, props]) => ({ id, name, edit: true, pv, size, build: () => ({ els: [T(name, 0, 0, props.w, size, { text: '', placeholder: sample, ...clone(props) })] }) }));

/* ── shapes ── */
const insShape = (id, name, make) => ({ id, name, build: () => ({ els: [make()] }) });
const insEllipse = (name, props) => ({ ...newShape('ellipse', 0, 0, 720, 720), name, ...props });
const INSERT_SHAPES = [
  insShape('shape-rect', 'Rectangle', () => Box('Rectangle', 0, 0, 900, 620, { fill: '@secondary' })),
  insShape('shape-round', 'Rounded box', () => Box('Rounded box', 0, 0, 900, 620, { fill: '@headline', radius: 150 })),
  insShape('shape-circle', 'Circle', () => insEllipse('Circle', { fill: '@secondary' })),
  insShape('shape-outline', 'Outline box', () => Box('Outline box', 0, 0, 900, 620, { fill: 'none', stroke: '@key', strokeW: 14 })),
  insShape('shape-ring', 'Ring', () => insEllipse('Ring', { fill: 'none', stroke: '@key', strokeW: 14 })),
  insShape('shape-line', 'Line', () => Rule('Line', 0, 0, 1300, { stroke: '@key', strokeW: 10 })),
  insShape('shape-dashed', 'Dashed line', () => Rule('Dashed line', 0, 0, 1300, { stroke: '@key', strokeW: 10, dash: true })),
  insShape('shape-star', 'Star', () => Shape('Star', 'star', 380, 380, 760, 760, 0, { fill: '@secondary' })),
  insShape('shape-burst', 'Burst', () => Shape('Burst', 'burst', 400, 400, 800, 800, 0, { fill: '@headline' })),
  insShape('shape-triangle', 'Triangle', () => Shape('Triangle', 'triangle', 400, 350, 800, 700, 0, { fill: '@secondary' })),
  insShape('shape-arrow', 'Arrow', () => Shape('Arrow', 'arrow', 550, 210, 1100, 420, 0, { fill: '@key' })),
  insShape('shape-ribbon', 'Ribbon', () => Shape('Ribbon', 'ribbon', 600, 170, 1200, 340, 0, { fill: '@headline' })),
  insShape('shape-bubble', 'Speech bubble', () => Shape('Speech bubble', 'bubble', 520, 400, 1040, 800, 0, { fill: '@tint', stroke: '@key', strokeW: 12 })),
];

/* ── badges: a shape with its words, as a group (turned as a whole) ── */
const BADGE_TEXT = { font: '@headline', weight: 900, upper: true, color: '@paper' };
const INSERT_BADGES = [
  { id: 'badge-new', name: '“NEW!” burst', build: () => ({ rot: -8, els: [
    Shape('Burst', 'burst', 400, 400, 780, 780, 0, { fill: '@secondary', stroke: '@key', strokeW: 12 }),
    Label('Badge text', 400, 400, 560, 170, 0, { ...BADGE_TEXT, text: 'NEW!' })] }) },
  { id: 'badge-sale', name: 'Sale burst', build: () => ({ rot: 10, els: [
    Shape('Burst', 'burst', 400, 400, 800, 800, 0, { fill: '@headline', points: 20, inner: .8 }),
    Label('Badge number', 400, 345, 560, 250, 0, { ...BADGE_TEXT, text: '50%' }),
    Label('Badge text', 400, 520, 440, 100, 0, { ...BADGE_TEXT, font: '@sans', tracking: 10, text: 'OFF' })] }) },
  { id: 'badge-stamp', name: 'Circle stamp', build: () => ({ rot: -10, els: [
    { ...newShape('ellipse', 0, 0, 780, 780), name: 'Outer ring', fill: '@paper', stroke: '@secondary', strokeW: 20 },
    { ...newShape('ellipse', 80, 80, 620, 620), name: 'Inner ring', fill: 'none', stroke: '@secondary', strokeW: 6 },
    Shape('Star', 'star', 390, 215, 90, 90, 0, { fill: '@secondary' }),
    Label('Stamp text', 390, 395, 520, 120, 0, { ...BADGE_TEXT, color: '@secondary', text: 'ORIGINAL' }),
    Label('Stamp line', 390, 520, 460, 46, 0, { font: '@sans', weight: 700, tracking: 10, upper: true, color: '@secondary', text: 'HAND MADE' })] }) },
  { id: 'badge-ribbon', name: 'Ribbon banner', build: () => ({ els: [
    Shape('Ribbon', 'ribbon', 650, 170, 1300, 340, 0, { fill: '@secondary' }),
    Rule('Top line', 330, 95, 640, { stroke: '@paper', strokeW: 5 }),
    Rule('Bottom line', 330, 245, 640, { stroke: '@paper', strokeW: 5 }),
    Label('Banner text', 650, 170, 880, 116, 0, { ...BADGE_TEXT, tracking: 8, text: 'FEATURED' })] }) },
  { id: 'badge-bubble', name: 'Speech bubble', build: () => ({ els: [
    Shape('Bubble', 'bubble', 520, 400, 1040, 800, 0, { fill: '@tint', stroke: '@key', strokeW: 12 }),
    Label('Bubble text', 520, 312, 800, 190, 0, { font: '@script', color: '@key', text: 'Hello!' })] }) },
  { id: 'badge-number', name: 'Number badge', build: () => ({ els: [
    insEllipse('Disc', { w: 520, h: 520, fill: '@headline' }),
    Label('Number', 260, 260, 400, 300, 0, { ...BADGE_TEXT, text: '1' })] }) },
];

/* ── frames: picture slots ── */
const slot = (name, x, y, w, h, props = {}) => Img(name, x, y, w, h, { isArt: true, stroke: '@key', strokeW: 8, ...props });
const INSERT_FRAMES = [
  { id: 'frame-portrait', name: 'Portrait 2:3', build: () => ({ els: [slot('Portrait frame', 0, 0, 800, 1200)] }) },
  { id: 'frame-square', name: 'Square', build: () => ({ els: [slot('Square frame', 0, 0, 1000, 1000)] }) },
  { id: 'frame-circle', name: 'Circle', build: () => ({ els: [slot('Circle frame', 0, 0, 1000, 1000, { radius: 500 })] }) },
  { id: 'frame-wide', name: 'Wide 16:9', build: () => ({ els: [slot('Wide frame', 0, 0, 1600, 900)] }) },
  { id: 'frame-polaroid', name: 'Polaroid', build: () => ({ name: 'Polaroid', els: [
    Box('Card', 0, 0, 900, 1100, { fill: '@paper', stroke: '@key', strokeW: 8 }),
    slot('Photo', 60, 60, 780, 780, { strokeW: 0 }),
    T('Caption', 60, 880, 780, 110, { text: '', placeholder: 'A little caption', font: '@script', align: 'center', leading: 120, color: '@key' })] }) },
  { id: 'frame-matted', name: 'Matted frame', build: () => ({ name: 'Matted frame', els: [
    Box('Mat', 0, 0, 1000, 1300, { fill: '@tint', stroke: '@key', strokeW: 10 }),
    slot('Photo', 100, 100, 800, 1100, { strokeW: 6 })] }) },
];

/* ── ornaments: vector pieces whose colours are theme roles. Drawn in the Studio theme's colours; the palette says which is which ── */
const ORN = { K: '#161616', S: '#E5452B', H: '#1F3FD1', T: '#E3E8FF', P: '#FFFFFF' };
const ORN_PALETTE = { '#161616': 'key', '#E5452B': 'secondary', '#1F3FD1': 'headline', '#E3E8FF': 'tint', '#FFFFFF': 'paper' };
const SPARKLE = 'M200 0C215 120 280 185 400 200C280 215 215 280 200 400C185 280 120 215 0 200C120 185 185 120 200 0Z';
const sparkleAt = (x, y, size, fill, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot} ${size / 2} ${size / 2}) scale(${r2(size / 400)})" d="${SPARKLE}" fill="${fill}"/>`;
const starAt = (cx, cy, R, fill, rot = 0) => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, f = i % 2 ? R * .42 : R; return r2(cx + Math.cos(a) * f) + ' ' + r2(cy + Math.sin(a) * f); }).join(' ');
  return `<polygon transform="rotate(${rot} ${cx} ${cy})" points="${pts}" fill="${fill}" stroke="${fill}" stroke-width="${r2(R * .12)}" stroke-linejoin="round"/>`;
};
const strokeOf = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/* A strip of tape, w × h, with zigzag ends whose teeth are t high. */
function tapePath(w, h, t) {
  const n = Math.round(h / (t * 2)), pts = [`${t} 0`, `${w - t} 0`];
  for (let i = 0; i < n * 2; i++) pts.push(`${i % 2 ? w - t : w} ${(i + 1) * t}`);
  pts.push(`${t} ${h}`);
  for (let i = n * 2 - 1; i >= 0; i--) pts.push(`${i % 2 ? 0 : t} ${i * t}`);
  return 'M' + pts.join('L') + 'Z';
}
const ornVector = (id, name, w, h, rot) => ({ id: uid(), type: 'vector', name, symbol: 'ins_' + id, bx: 0, by: 0, bw: w, bh: h, x: 0, y: 0, w, h, rot, themed: true });
/* [id, name, width, height, markup, turn] */
const ORN_GENERIC = [
  ['orn-sparkle', 'Sparkle', 400, 400, sparkleAt(0, 0, 400, ORN.S)],
  ['orn-sparkles', 'Sparkles', 620, 520, sparkleAt(20, 120, 380, ORN.S) + sparkleAt(400, 10, 200, ORN.H, 12) + sparkleAt(450, 330, 120, ORN.K)],
  ['orn-stars', 'Stars', 700, 440, starAt(170, 250, 150, ORN.S, -10) + starAt(460, 130, 90, ORN.H, 14) + starAt(590, 330, 60, ORN.K, -6)],
  ['orn-dots', 'Confetti', 700, 500, [[90, 120, 34, 'S'], [260, 60, 20, 'H'], [420, 150, 40, 'K'], [600, 70, 26, 'S'], [150, 330, 24, 'K'], [330, 280, 44, 'S'], [520, 370, 30, 'H'], [640, 250, 18, 'K'], [60, 450, 16, 'H']].map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ORN[c]}"/>`).join('')],
  ['orn-squiggle', 'Squiggle', 900, 140, strokeOf('M20 70Q90 -5 160 70T300 70T440 70T580 70T720 70T880 70', ORN.S, 22)],
  ['orn-zigzag', 'Zigzag', 900, 160, strokeOf('M20 130L110 30L200 130L290 30L380 130L470 30L560 130L650 30L740 130L830 30', ORN.H, 22)],
  ['orn-loops', 'Loops', 900, 300, strokeOf('M20 220C110 220 130 50 80 50C30 50 50 220 200 220C290 220 310 50 260 50C210 50 230 220 380 220C470 220 490 50 440 50C390 50 410 220 560 220C650 220 670 50 620 50C570 50 590 220 740 220C800 220 840 200 880 170', ORN.K, 14)],
  ['orn-underline', 'Underline', 900, 120, `<path d="M10 78C200 22 520 18 890 58C600 50 300 62 20 104Z" fill="${ORN.S}"/>`],
  ['orn-arrow-curly', 'Curly arrow', 700, 500, strokeOf('M40 440C30 210 260 340 290 170C310 50 140 40 160 150C175 235 340 245 560 112M560 112L500 114M560 112L530 162', ORN.K, 16)],
  ['orn-arrow', 'Arrow', 800, 260, strokeOf('M30 150C200 110 450 100 740 130M740 130L664 72M740 130L660 192', ORN.K, 18)],
  ['orn-tape', 'Tape', 700, 200, `<path d="${tapePath(700, 200, 20)}" fill="${ORN.T}" fill-opacity=".92" stroke="${ORN.K}" stroke-opacity=".18" stroke-width="3"/>`, -4],
  ['orn-tape-striped', 'Striped tape', 700, 200, `<clipPath id="c"><path d="${tapePath(700, 200, 20)}"/></clipPath><path d="${tapePath(700, 200, 20)}" fill="${ORN.S}"/><g clip-path="url(#c)" stroke="${ORN.P}" stroke-opacity=".55" stroke-width="22">${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 60 - 120} 220L${i * 60 + 100} -20"/>`).join('')}</g>`, 3],
].map(([id, name, w, h, markup, rot = 0]) => ({ id, name, build: () => ({ els: [ornVector(id, name, w, h, rot)], syms: { ['ins_' + id]: { markup, palette: ORN_PALETTE } } }) }));

/* The illustrations from the original PEACH kit: a few pieces cut from each page's ornament drawing [name, set, its top-level nodes]. */
const PEACH_PIECES = [
  ['Soccer ball', 1, [3]], ['Wheat', 2, [3]], ['Sleeping mouse', 2, [4]], ['Dotted sun', 3, [3]], ['Leafy sprig', 4, [3]], ['Fish', 5, [3]], ['Fishing float', 5, [4]],
  ['Swim goggles', 6, [3]], ['Paw prints', 7, [4, 5]], ['Beach umbrella', 8, [3]], ['Moon and stars', 9, [3]], ['Ringed planet', 9, [4]],
  ['Postcard', 11, [4]], ['Ferris wheel', 12, [3]], ['Sunburst', 13, [3]],
];
const peachCache = new Map();
/* One piece's drawing: its markup (with the set's defs), its box and the set's palette. Cut on first use. */
function peachPiece(set, nodes) {
  const key = set + ':' + nodes.join(',');
  if (peachCache.has(key)) return peachCache.get(key);
  const sym = Object.values(TEMPLATES[set - 1].symbols)[0];
  const root = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${sym.markup}</svg>`, 'image/svg+xml').documentElement;
  const defs = [...root.children].filter(c => c.tagName === 'defs').map(d => d.outerHTML).join(''), kids = [...root.children].filter(c => c.tagName !== 'defs');
  const markup = defs + nodes.map(n => kids[n].outerHTML.replace(/\sxmlns="[^"]*"/g, '')).join('');
  const out = { markup, box: measureMarkup(markup), palette: sym.palette };
  peachCache.set(key, out);
  return out;
}
const ORN_PEACH = !HAS_PEACH ? [] : PEACH_PIECES.map(([name, set, nodes]) => {
  const id = 'orn-peach-' + name.toLowerCase().replace(/[^a-z]+/g, '-');
  return { id, name, build: () => {
    const p = peachPiece(set, nodes), b = p.box;
    return { els: [{ id: uid(), type: 'vector', name, symbol: 'ins_' + id, bx: b.x, by: b.y, bw: b.w, bh: b.h, x: 0, y: 0, w: b.w, h: b.h, rot: 0, themed: true }], syms: { ['ins_' + id]: { markup: p.markup, palette: p.palette } } };
  } };
});

/* ── comics: lettering. A balloon is a text element with a balloon behind it, so it grows with its words; its tail has a handle on the page.
   A sound effect is just heavy outlined type. Both open for typing straight away. ── */
const insBalloon = (id, name, kind, sample, size, w, props = {}) => ({ id, name, edit: true, balloon: true, size,
  build: () => ({ els: [T(name, 0, 0, w, size, { text: '', placeholder: sample, font: SYS.comic, weight: 700, upper: true, align: 'center', leading: Math.round(size * 1.18), paraSpace: 0, color: '@key', balloon: newBalloon(kind, size), ...props })] }) });
const INSERT_COMICS = [
  insBalloon('balloon-speech', 'Speech', 'speech', 'What was that?', 56, 520),
  insBalloon('balloon-whisper', 'Whisper', 'whisper', 'Keep your voice down', 50, 520, { weight: 400 }),
  insBalloon('balloon-thought', 'Thought', 'thought', 'I wonder...', 56, 520, { weight: 400, style: 'italic' }),
  insBalloon('balloon-shout', 'Shout', 'shout', 'Look out!', 84, 480, { weight: 400, font: SYS.sfx }),
  insBalloon('balloon-radio', 'Electric', 'radio', 'Incoming message', 52, 520),
  insBalloon('balloon-wavy', 'Wobbly', 'wavy', 'I... I don\'t know...', 54, 520, { weight: 400 }),
  insBalloon('balloon-caption', 'Caption box', 'caption', 'Meanwhile, across town...', 48, 640, { upper: false, align: 'left', weight: 400, balloon: { ...newBalloon('caption', 48), fill: '@tint' } }),
];
const INSERT_SOUND = [
  { id: 'sound-effect', name: 'Sound effect', edit: true, pv: 36, size: 260, build: () => ({ els: [T('Sound effect', 0, 0, 1300, 260, { text: '', placeholder: 'BOOM!', font: SYS.sfx, weight: 400, upper: true, align: 'center', leading: 260, color: '@headline', outline: { color: '@key', width: 20, only: false }, shadow: { dx: 14, dy: 14, blur: 0, color: '@key', opacity: 1 } })] }) },
  { id: 'sound-small', name: 'Small noise', edit: true, pv: 22, size: 120, build: () => ({ els: [T('Small noise', 0, 0, 800, 120, { text: '', placeholder: 'clack', font: SYS.comic, weight: 700, style: 'italic', upper: true, align: 'center', tracking: 8, leading: 120, color: '@key', outline: { color: '@paper', width: 8, only: false } })] }) },
];

/* ── textures: [id, name, w, h, settings] on a 2400 page ── */
const INSERT_TEXTURES = [
  ['tex-dots', 'Screentone', 1400, 1000, { kind: 'dots', spacing: 26, size: .45, angle: 45 }],
  ['tex-dots-fade', 'Screentone fade', 1400, 1000, { kind: 'dots', spacing: 26, size: .55, angle: 45, fade: .8, fadeAngle: 90 }],
  ['tex-halftone', 'Halftone fade', 1400, 1000, { kind: 'halftone', spacing: 40, size: 1, angle: 90 }],
  ['tex-lines', 'Hatching', 1400, 1000, { kind: 'lines', spacing: 20, size: .3, angle: -40, seed: 5 }],
  ['tex-cross', 'Crosshatch', 1400, 1000, { kind: 'cross', spacing: 26, size: .26, angle: 45, seed: 8 }],
  ['tex-speed', 'Speed lines', 1600, 1200, { kind: 'speed', spacing: 34, size: .6, inner: .45, seed: 7 }],
  ['tex-streaks', 'Streaks', 1600, 1000, { kind: 'streaks', spacing: 36, size: .5, angle: 0, seed: 3 }],
  ['tex-grain', 'Grain', 1400, 1000, { kind: 'grain', spacing: 5, size: .3, seed: 11 }],
  ['tex-mottle', 'Paper mottle', 1400, 1000, { kind: 'mottle', spacing: 40, size: .35, seed: 5 }],
  ['tex-torn', 'Torn paper', 2400, 520, { kind: 'torn', spacing: 16, size: .5, seed: 9 }],
].map(([id, name, w, hh, props]) => ({ id, name, build: () => ({ els: [{ id: uid(), type: 'texture', name, x: 0, y: 0, w, h: hh, rot: 0, color: '@key', ...props }] }) }));
const INSERT_CATS = [
  { id: 'text', name: 'Text', cols: 1, note: 'Set in your theme’s fonts and colours. Click one and start typing.', groups: [{ items: INSERT_TEXT }] },
  { id: 'shapes', name: 'Shapes', cols: 3, note: 'Colours follow your theme; change them in the inspector.', groups: [{ items: INSERT_SHAPES }] },
  { id: 'badges', name: 'Badges', cols: 2, note: 'Each badge is a group: move it as one, or double-click to edit its words.', groups: [{ items: INSERT_BADGES }] },
  { id: 'frames', name: 'Frames', cols: 2, note: 'Picture slots. Drop an image onto one, or double-click it.', groups: [{ items: INSERT_FRAMES }] },
  { id: 'comics', name: 'Comics', cols: 2, note: 'Lettering. A balloon grows with its words; drag the orange dot to aim its tail and the orange diamonds to resize it.', groups: [{ title: 'Balloons', items: INSERT_COMICS }, { title: 'Sound effects', items: INSERT_SOUND }] },
  { id: 'textures', name: 'Textures', cols: 3, note: 'Print and comic textures in your theme’s ink. Clip one into a shape (Ctrl+Alt+G) or set it to Multiply.', groups: [{ items: INSERT_TEXTURES }] },
  { id: 'yours', name: 'Yours', cols: 2, note: 'Your own pieces, kept for every project. Right-click one to rename, move or delete it.', get groups() { return [{ items: pieceItems() }]; } },
  { id: 'ornaments', name: 'Ornaments', cols: 3, note: 'Decoration that takes on your theme’s colours.', groups: HAS_PEACH ? [{ title: 'Sparkles, lines and tape', items: ORN_GENERIC }, { title: 'Summertime illustrations', items: ORN_PEACH }] : [{ items: ORN_GENERIC }] },
];
const findInsert = id => { for (const c of INSERT_CATS) for (const g of c.groups) { const it = g.items.find(x => x.id === id); if (it) return it; } return null; };

/* ── building a piece ── */
/* Turn an element about its own centre. */
function rotateAbout(el, deg) {
  const c = toWorld(el, el.w / 2, el.h / 2), a = deg * DEG, ca = Math.cos(a), sa = Math.sin(a);
  el.rot = deg; el.x = r2(c[0] - (el.w / 2 * ca - el.h / 2 * sa)); el.y = r2(c[1] - (el.w / 2 * sa + el.h / 2 * ca));
}
/* The piece as one element (a group when it has several parts), built fresh at scale k with its text laid out, and its top-left
   corner at 0,0. Single-line text is boxed at its natural width so it lands centred (it still wraps at its own width once typed in). */
function prepareInsert(item, k = 1) {
  const b = item.build(), pg = page();
  b.els.forEach(e => scaleWhole(e, k));   // (a group's children too: your own pieces can be groups)
  let natural = 0;
  for (const e of b.els) if (e.type === 'text') {
    const L = layoutText(e, pg, (e.text || '').trim() ? undefined : e.placeholder);
    e.h = r2(L.h); natural = Math.max(natural, L.natural * L.sx);
  }
  const box = unionBox(b.els);
  for (const e of b.els) { e.x = r2(e.x - box.x); e.y = r2(e.y - box.y); }
  const el = b.els.length === 1 ? b.els[0] : makeGroup(b.els, b.name || item.name);
  if (b.rot) rotateAbout(el, b.rot);
  const bb = aabb(el);
  el.x = r2(el.x - bb.x); el.y = r2(el.y - bb.y);
  const single = b.els.length === 1 && el.type === 'text' && !el.rot;
  return { el, syms: b.syms || {}, w: r2(single ? Math.min(bb.w, Math.max(natural, 40)) : bb.w), h: r2(bb.h) };
}
/* The middle of what's showing on the board, in page units, kept on the page. */
function viewCenter() {
  const sc = $('scroller').getBoundingClientRect(), r = stage().getBoundingClientRect(), pg = page();
  return [clamp((sc.left + sc.width / 2 - r.left) / S.zoom, 0, pg.w), clamp((sc.top + sc.height / 2 - r.top) / S.zoom, 0, pg.h)];
}
let lastInsert = null;   // { page, vc, el, n }: where the last click-to-insert went, so repeated clicks fan out instead of stacking exactly
/* Put a piece on the page. `at` is where its centre goes, in page units; by default the middle of the view, a little further along
   each time you click again without moving the view. Returns the new element. */
function insertPiece(id, at) {
  const item = findInsert(id); if (!item || !P) return null;
  if (S.preview) { toast('Leave preview to add things'); return null; }
  leaveGroup(); closeQuickEdit(); S.crop = null; setTool('select');
  const pg = page(), k = clamp(pg.w / INSERT_BASE, .2, 4), b = prepareInsert(item, k), el = b.el;
  let [cx, cy] = at || viewCenter(), n = 0;
  if (!at) {
    const vc = [cx, cy];
    if (lastInsert && lastInsert.page === pg.id && Math.hypot(lastInsert.vc[0] - cx, lastInsert.vc[1] - cy) < 2 && pg.elements.some(e => e.id === lastInsert.el)) n = (lastInsert.n + 1) % 6;
    cx += n * 40 * k; cy += n * 40 * k;
    lastInsert = { page: pg.id, vc, el: el.id, n };
  } else lastInsert = null;
  let ox = cx - b.w / 2, oy = cy - b.h / 2;
  if (!at) { if (b.w < pg.w) ox = clamp(ox, 0, pg.w - b.w); if (b.h < pg.h) oy = clamp(oy, 0, pg.h - b.h); }
  el.x = r2(el.x + ox); el.y = r2(el.y + oy);
  mutate(() => { ensureSymbols(b.syms); pg.elements.push(el); S.sel = [el.id]; });
  if (item.edit) requestAnimationFrame(() => openQuickEdit(el.id));
  return el;
}

/* ── previews ── */
const INSERT = { cat: lsGet('folio-insert-cat') || 'text', key: null, seq: 0 };
const PV_W = 240;   // width of a text preview in its own units (about one screen pixel each at the panel's usual width)
/* The piece drawn in the current theme, as an <svg> string. Text is drawn at a readable size of its own; everything else is fitted to a square. */
function insertPreview(item) {
  const pg0 = page(), n = ++INSERT.seq;
  let w, h, el, syms;
  if (item.balloon) {
    const b = prepareInsert(item, 22 / item.size);
    el = b.el; syms = b.syms; el.w = 150; el.x = 0; el.y = 0;
    const L = layoutText(el, pg0, el.placeholder); el.h = r2(L.h);
    const bd = balloonGeo(el, L).bounds;
    w = r2(bd.w + 24); h = r2(bd.h + 24); el.x = r2(12 - bd.x); el.y = r2(12 - bd.y);
  } else if (item.pv) {
    const b = prepareInsert(item, item.pv / item.size);
    el = b.el; syms = b.syms; el.w = PV_W - 20; el.x = 10; el.y = 10;
    el.h = r2(layoutText(el, pg0, el.placeholder).h);
    w = PV_W; h = el.h + 20;
  } else {
    const b = prepareInsert(item), s = Math.max(b.w, b.h) * 1.28;
    el = b.el; syms = b.syms; el.x = r2(el.x + (s - b.w) / 2); el.y = r2(el.y + (s - b.h) / 2);
    w = h = s;
  }
  const mini = { id: 'ipv', name: 'Preview', w, h, bg: pg0.bg || '@paper', gradient: pg0.gradient, grain: false, palette: clone(pg0.palette), ownColors: pg0.ownColors, elements: [el] };
  const prev = P;
  P = { ...prev, symbols: { ...prev.symbols, ...syms } };   // the previews' own symbols stay out of the project
  try { return `<svg viewBox="0 0 ${r2(w)} ${r2(h)}" xmlns="http://www.w3.org/2000/svg">${pageInner(mini, { mode: 'sample', pfx: `ip${n}_` })}</svg>`; }
  finally { P = prev; }
}
function insertKey() {
  const pg = page(), t = theme();
  return JSON.stringify([P.id, P.themeId, t && t.colors, t && t.fonts, pg.palette, pg.ownColors, pg.bg, pg.gradient, fontEpoch, P.swatches, INSERT.cat, PIECES_V]);
}
function renderInsert(force) {
  const root = $('insertPanel'); if (!root || !P || root.classList.contains('hidden')) return;
  const key = insertKey();
  if (!force && key === INSERT.key && root.firstChild) return;
  INSERT.key = key;
  const cat = INSERT_CATS.find(c => c.id === INSERT.cat) || INSERT_CATS[0], keep = root.scrollTop;
  const pills = h('div', { class: 'ipills', role: 'group', 'aria-label': 'Kinds of things to insert' },
    ...INSERT_CATS.map(c => h('button', { class: 'ipill', type: 'button', 'aria-pressed': String(c === cat), onclick: () => { INSERT.cat = c.id; lsSet('folio-insert-cat', c.id); root.scrollTop = 0; renderInsert(); } }, c.name)));
  const body = [h('div', { class: 'ihead' }, pills, h('p', { class: 'inote' }, cat.note))];
  if (cat.id === 'yours') {
    body.push(yoursDropZone());
    ensureAssetIds(allPieceAssets()).then(n => { if (n) renderInsert(true); });   // your pieces' pictures, for their previews
  }
  if (cat.id === 'comics') body.push(h('button', { class: 'btn wide', type: 'button', style: { margin: '0 12px 8px', width: 'calc(100% - 24px)' }, onclick: scriptDialog }, 'Letter from a script…'));
  const paper = resolveColor(page().bg || '@paper', page());
  for (const g of cat.groups) {
    if (g.title) body.push(h('h3', { class: 'igroup' }, g.title));
    body.push(h('div', { class: 'igrid c' + cat.cols }, ...g.items.map(item => insertTile(item, paper))));
  }
  root.replaceChildren(...body);
  root.scrollTop = keep;
}
function insertTile(item, paper) {
  // the page's paper colour sits behind the picture: Chromium can leave a few pixels at the edge of an inline SVG unpainted, and that mustn't show as a gap
  const prev = h('div', { class: 'iprev', style: { background: paper }, html: insertPreview(item) });
  const tile = h('button', { class: 'itile' + (item.pv ? ' text' : ''), type: 'button', draggable: 'true', 'data-insert': item.id, title: `${item.name} · click to add, or drag onto the page`, 'aria-label': `Insert ${item.name}` },
    prev, h('span', { class: 'iname' }, item.name));
  tile.addEventListener('click', ev => { insertPiece(item.id); if (ev.detail) tile.blur(); });
  if (item.piece) { tile.title += '. Right-click to rename, move or delete'; tile.addEventListener('contextmenu', ev => { ev.preventDefault(); pieceMenu(item.piece, ev.clientX, ev.clientY); }); }   // a mouse click lets go of the tile so Enter and Delete act on the page
  tile.addEventListener('dragstart', ev => {
    ev.dataTransfer.effectAllowed = 'copy'; ev.dataTransfer.setData(INSERT_TYPE, item.id); ev.dataTransfer.setData('text/plain', item.name);
    const r = prev.getBoundingClientRect(); ev.dataTransfer.setDragImage(prev, r.width / 2, r.height / 2);
  });
  return tile;
}
