/* ───────────────────────── releases and "What's new" (Phase 6.4) ─────────────────────────
   APP_VERSION goes up when there's something worth telling people about, with a new entry at the top of WHATS_NEW. Someone who has
   used Folio before sees a small card once after an update; a brand-new user is just marked as up to date. Help → "What's new" shows the
   whole list any time. The version someone last saw is kept in localStorage ('folio-seen-version'). */
const APP_VERSION = '1.4';
const WHATS_NEW = [
  { version: '1.4', date: 'December 2026', title: 'Blend modes, masks, textures and more', items: [
    'Every element has a Blend mode under Opacity: Multiply, Screen, Overlay, Soft light and the rest of Photoshop’s list. They show while you work and in every export.',
    'Clipping masks, as in Photoshop: Ctrl+Alt+G (or Alt+click in Layers) clips something to the layer below, so a picture shows only inside a star, a circle or the letters of a title. Select a picture and a shape together and Ctrl+Alt+G puts the picture inside the shape, whichever was on top.',
    'Clipped layers are indented in Layers, under the one they’re clipped to. Hide that one and they hide with it; Ctrl+Alt+G again lets them go.',
    'Drop shadows and outlines on pictures, shapes, ornaments and groups (Shadow & outline in the inspector). The outline follows what’s drawn, so a cut-out character becomes a sticker.',
    'Curved text: Curve under Fitting bends a title into an arch or a smile.',
    'Insert → Textures: screentone, halftone, hatching, speed lines, grain, paper mottle and a torn paper edge, in your theme’s ink. Any texture can fade out.',
    'Text styles: make a named style from any text, use it on others, and change them all at once with Update.',
    'Master pages: make a page of shared page numbers, headers and borders a master (its ⋯ menu), then choose it under other pages. It isn’t exported itself.',
    'Print zines: Export → PDF for printing makes booklets in printer spreads, the classic 8-page one-sheet mini-zine, and crop marks.',
    'Versions (project menu): save a snapshot of your project before a big change, and go back to it whenever you like.',
    'Letter from a script (Insert → Comics): paste PAGE, PANEL and NAME: lines, and every panel gets its balloons, captions and sound effects.',
    'Two samples to explore: a finished zine and a short comic, from “Try a sample” on the start screen.',
    'Ask Studio for a picture: with Studio open, right-click a frame and say what to draw. The picture Studio makes goes straight into that frame (from the Windows app or the launcher).',
    'Folio as a Windows app, with its own window, Start menu entry and installer. Back up all projects (project menu) moves your work into it, or to another computer, in one file.',
    'Insert → Yours: save anything on a page as your own piece (right-click → Save as an Insert piece…), or drop PNG and SVG files in. They’re kept for every project and travel in kit files.',
    'Move a picture inside its frame without crop mode: hold Ctrl and drag it. (Double-click still opens crop mode, with the mouse wheel to zoom.)',
    'Try another layout (page settings): your words and pictures move into each layout the same size, one after another. Ctrl+Z goes back to your page.',
  ] },
  { version: '1.3', date: 'October 2026', title: 'Flip, and balloons you can reshape', items: [
    'Flip a picture, shape or group left-right or up-down (Arrange, or right-click). A picture turns over inside its frame; on a balloon, Flip swings the tail to the other side.',
    'Balloons have four orange diamonds on their edge: drag one to make the balloon bigger or smaller while the words stay put.',
    'A shout can have a tail, and its spikes can be fewer, more, or deeper. Speech balloons have Tail width and Tail curve, and caption boxes can have rounded corners.',
    'Two new balloons in Insert → Comics: Electric, with a zigzag tail for phones and robots, and Wobbly, for nervous speech.',
  ] },
  { version: '1.2', date: 'October 2026', title: 'Make comics', items: [
    'A Comic or manga kind, and eleven panel layouts. In the Images tab, put your pictures in order and Fill panels, or Make pages from all of them at once.',
    'Speech, whisper, thought, shout and caption balloons in Insert → Comics: they grow as you type, and you aim the tail by dragging its orange dot. Plus sound effects.',
    'Right-to-left reading for manga, Split panel in a frame’s right-click menu, and CBZ export for comic readers.',
    'The start screen now comes up every time you open Folio (close it to carry on where you were), and double-clicking a choice under "What are you making?" creates the project straight away. You choose the look next, in the Design tab, where the project opens.',
    'Drag the gap between two panels to resize both at once (Shift moves the whole line). Panels can have diagonal edges: lean them, drag their corners, or split on a slant, and there are two slanted page layouts.',
    'Balloons and sound effects are lettered in two new bundled comic fonts. Put *stars* round words for bold and _underscores_ for italic (or select them and press Ctrl+B or Ctrl+I). The Images tab now shows small thumbnails, so it stays quick with lots of big pictures.',
    'Your own layouts: a Panel grid dialog (how many panels in each row, the gutter and the margin) and a Gutter setting on the page. Layouts you save work in Make pages too.',
  ] },
  { version: '1.1', date: 'October 2026', title: 'An Images tab', items: [
    'A new Images tab keeps the pictures you bring in. Click one to place it on the page or into the selected picture frame, or drag it onto a frame.',
    'Opened with the launcher, Folio can receive pictures that other programs on your computer send it, such as Studio’s Gallery.',
  ] },
  { version: '1.0', date: 'October 2026', title: 'Folio’s first full release', items: [
    'A start screen that asks what you’re making (a character profile, a zine, a poster, a social post) and which look to start from.',
    'Themes you can build yourself, take from your art, and send to friends. Fonts you add travel with your projects and exports.',
    'Ready-made layouts: covers, profiles, posters and social sizes. Save any page as one of your own, and share it as a file.',
    'Kits: one file holding themes, layouts and fonts, so a friend gets your whole look at once.',
    'Text effects (outline, highlight boxes, soft shadows, gradients), picture filters, and star, burst, arrow, ribbon and speech-bubble shapes.',
    'An Insert tab with text styles, shapes, badges, frames and ornaments. Click one, or drag it onto the page.',
    'Groups (Ctrl+G): move, resize and rotate pieces as one, and double-click to edit inside.',
    'Smart guides that show equal gaps and catch edges while you resize, plus rulers and guides you pull out, margins and bleed for print.',
    'A spread view to see facing pages side by side, and panels that fold away when you don’t need them.',
  ] },
];
function whatsNewDialog() {
  lsSet('folio-seen-version', APP_VERSION); hideNews();
  return modal({ title: 'What’s new in Folio', wide: false, actions: [{ label: 'Close', primary: true }],
    body: h('div', {}, ...WHATS_NEW.map(r => h('div', { class: 'news' },
      h('h3', {}, `Folio ${r.version}`, h('small', {}, r.date)), h('p', { class: 'newsTitle' }, r.title), h('ul', {}, ...r.items.map(i => h('li', {}, i)))))) });
}
function hideNews() { const n = $('news'); if (n) n.remove(); }
/* After an update, a card with the headline and a way in. isNew: this is the first time anyone has opened Folio here. */
function checkWhatsNew(isNew) {
  const seen = lsGet('folio-seen-version');
  if (seen === APP_VERSION) return;
  if (seen == null && isNew) { lsSet('folio-seen-version', APP_VERSION); return; }   // nothing to catch up on
  hideNews();
  $('board').append(h('div', { id: 'news', role: 'status' }, h('span', {}, `Folio ${APP_VERSION}: ${WHATS_NEW[0].title}.`),
    h('button', { class: 'btn primary', type: 'button', onclick: whatsNewDialog }, 'See what’s new'),
    h('button', { class: 'btn', type: 'button', onclick: () => { lsSet('folio-seen-version', APP_VERSION); hideNews(); } }, 'Not now')));
}
