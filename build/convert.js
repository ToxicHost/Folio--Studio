// Runs inside Chromium at build time. Turns each SVG master into a list of editable elements.
window.convertMasters = function (masters) {
  const NS = 'http://www.w3.org/2000/svg';
  const ASC = 0.8; // first-baseline offset as a fraction of font size (must match app.js)
  const host = document.createElementNS(NS, 'svg');
  host.setAttribute('width', '2400'); host.setAttribute('height', '3200');
  host.style.position = 'absolute'; host.style.left = '-99999px';
  document.body.appendChild(host);
  const r2 = v => Math.round(v * 100) / 100;
  const roleFor = (colors) => {
    const map = {};
    for (const [role, hex] of Object.entries(colors)) map[hex.toUpperCase()] = role;
    return map;
  };
  const colorTok = (hex, pal) => {
    if (!hex) return null;
    const r = pal[hex.toUpperCase()];
    return r ? '@' + r : hex;
  };
  const fontRole = {
    body: ['@body', 'normal', 400],
    italic: ['@body', 'italic', 400],
    script: ['@script', 'oblique', 400],
    calligraphy: ['@calligraphy', 'italic', 500],
  };
  const famTok = fam => ({ 'Lato': '@sans', 'EB Garamond': '@body', 'Noto Serif Display ExtraCondensed Black': '@headline', 'Purisa': '@script', 'Z003': '@calligraphy' }[fam] || fam);

  function clean(markup) {
    return markup
      .replace(/\s(inkscape|sodipodi):[a-z-]+="[^"]*"/g, '')
      .replace(/\sxmlns(:\w+)?="[^"]*"/g, '')
      .replace(/url\(#papergrain\)/g, 'url(#__grain__)')
      .replace(/xlink:href=/g, 'href=');
  }

  return masters.map((master, i) => {
    const m = master.meta;
    const doc = new DOMParser().parseFromString(master.svg, 'image/svg+xml');
    const pal = roleFor(m.colors);
    const n = String(i + 1).padStart(2, '0');
    const els = [];
    const symbols = {};
    let k = 0;
    const id = (s) => `t${n}_${s || ++k}`;

    // Main artwork slot
    const a = m.main_art;
    els.push({ id: id('art'), type: 'image', name: 'Main artwork', role: 'art', x: a.x, y: a.y, w: a.width, h: a.height, rot: 0,
      asset: null, fit: 'cover', zoom: 1, ox: 0, oy: 0, isArt: true, stroke: 'none', strokeW: 0, matte: 0, radius: 0 });

    // Ornaments: pull out any live text, keep the rest as one vector piece
    const orn = doc.getElementById('ornaments');
    const ornTexts = [];
    for (const t of [...orn.querySelectorAll(':scope > text')]) { ornTexts.push(t); t.remove(); }
    const defs = doc.querySelector('defs');
    const patDefs = [...defs.querySelectorAll('pattern')].filter(p => p.id !== 'papergrain').map(p => p.outerHTML).join('');
    const inner = [...orn.childNodes].map(c => c.outerHTML || '').join('');
    const markup = clean((patDefs ? '<defs>' + patDefs + '</defs>' : '') + inner);
    host.innerHTML = '<g id="measure">' + markup.replace(/url\(#__grain__\)/g, 'none') + '</g>';
    const bb = host.querySelector('#measure').getBBox();
    const symId = `tpl${n}_ornaments`;
    symbols[symId] = { markup, palette: pal };
    els.push({ id: id('orn'), type: 'vector', name: 'Ornaments', role: 'ornaments', symbol: symId,
      bx: r2(bb.x), by: r2(bb.y), bw: r2(bb.width), bh: r2(bb.height),
      x: r2(bb.x), y: r2(bb.y), w: r2(bb.width), h: r2(bb.height), rot: 0, themed: true });

    for (const t of ornTexts) {
      const size = +t.getAttribute('font-size');
      els.push({ id: id(), type: 'text', name: t.textContent.trim(), role: 'ornament-text',
        x: +t.getAttribute('x'), y: r2(+t.getAttribute('y') - ASC * size), w: 600, h: size, rot: 0,
        text: t.textContent, font: famTok(t.getAttribute('font-family')), weight: +t.getAttribute('font-weight') || 400,
        style: t.getAttribute('font-style') || 'normal', size, leading: Math.round(size * 1.2),
        tracking: +(t.getAttribute('letter-spacing') || 0), paraSpace: 0, align: 'left',
        color: colorTok(t.getAttribute('fill'), pal), upper: false, scaleX: 1, fit: false, cols: 1, gap: 60, shadow: null });
    }

    // Headline
    const hg = doc.querySelector('#headline > g');
    const tr = hg.getAttribute('transform');
    const [, hx, hy] = tr.match(/translate\(([-\d.]+),([-\d.]+)\)/).map(Number);
    const sx = Number(tr.match(/scale\(([-\d.]+),/)[1]);
    const echo = doc.getElementById('headline-echo');
    const hsize = m.headline.size_px;
    els.push({ id: id('headline'), type: 'text', name: 'Headline', role: 'headline', placeholder: 'Name',
      x: hx, y: r2(hy - ASC * hsize), w: m.headline.target_width, h: hsize, rot: 0,
      text: '', font: '@headline', weight: 900, style: 'normal', size: hsize, leading: hsize,
      tracking: 0, paraSpace: 0, align: 'left', color: '@headline', upper: true, scaleX: r2(sx * 1000) / 1000, fit: true, cols: 1, gap: 60,
      shadow: { dx: r2(+echo.getAttribute('x') * sx), dy: +echo.getAttribute('y'), color: '@secondary', opacity: +echo.getAttribute('opacity') } });

    // Body copy
    const P = m.profile, p0 = P[0], bsize = p0.size_px;
    const two = m.body_layout === 'two_columns';
    const bodyW = two ? (P[1].x + P[1].width) - p0.x : p0.width;
    els.push({ id: id('body'), type: 'text', name: 'Profile', role: 'body', placeholder: 'Profile text. Leave a blank line between paragraphs.',
      x: p0.x, y: r2(p0.y - ASC * bsize), w: bodyW, h: 400, rot: 0,
      text: '', font: '@body', weight: 400, style: 'normal', size: bsize, leading: p0.leading_px,
      tracking: 0, paraSpace: p0.paragraph_after_px, align: 'left', color: '@key', upper: false, scaleX: 1, fit: false,
      cols: two ? 2 : 1, gap: two ? P[1].x - (p0.x + p0.width) : 60, shadow: null });

    // Featured copy: the master rotates around its first baseline; the studio rotates around the box's top-left
    const ac = m.accent, fr = fontRole[ac.font_role] || fontRole.body;
    const rad = ac.rotation_deg * Math.PI / 180, asc = ASC * ac.size_px;
    els.push({ id: id('accent'), type: 'text', name: ac.role === 'editorial' ? 'Editorial accent' : 'Pull quote', role: 'accent',
      placeholder: ac.role === 'editorial' ? 'Editorial accent' : '“Pull quote”',
      x: r2(ac.x + asc * Math.sin(rad)), y: r2(ac.y - asc * Math.cos(rad)), w: ac.width, h: ac.size_px, rot: ac.rotation_deg,
      text: '', font: fr[0], weight: fr[2], style: fr[1], size: ac.size_px, leading: r2(ac.size_px * 1.1),
      tracking: 0, paraSpace: 0, align: 'left', color: ac.role.startsWith('quote') ? '@headline' : '@secondary',
      upper: false, scaleX: 1, fit: false, cols: 1, gap: 60, shadow: null });

    // Furniture: labels, rules and folio
    const names = ['Masthead', 'Issue label', 'Footer mark', 'Folio'];
    let ti = 0, li = 0;
    for (const node of doc.getElementById('furniture').children) {
      if (node.tagName === 'text') {
        const size = +node.getAttribute('font-size');
        const anchorEnd = node.getAttribute('text-anchor') === 'end';
        const bw = 700, X = +node.getAttribute('x');
        const isFolio = /^\d+$/.test(node.textContent.trim());
        els.push({ id: id(), type: 'text', name: names[ti++] || 'Label', role: 'furniture',
          x: anchorEnd ? X - bw : X, y: r2(+node.getAttribute('y') - ASC * size), w: bw, h: size, rot: 0,
          text: isFolio ? '{page}' : node.textContent, font: famTok(node.getAttribute('font-family')),
          weight: +node.getAttribute('font-weight') || 400, style: 'normal', size, leading: Math.round(size * 1.2),
          tracking: +(node.getAttribute('letter-spacing') || 0), paraSpace: 0, align: anchorEnd ? 'right' : 'left',
          color: colorTok(node.getAttribute('fill'), pal), upper: false, scaleX: 1, fit: false, cols: 1, gap: 60, shadow: null });
      } else if (node.tagName === 'line') {
        const x1 = +node.getAttribute('x1'), x2 = +node.getAttribute('x2'), y1 = +node.getAttribute('y1');
        els.push({ id: id(), type: 'line', name: li++ ? 'Footer rule' : 'Header rule', role: 'furniture',
          x: x1, y: y1, w: x2 - x1, h: 0, rot: 0, stroke: colorTok(node.getAttribute('stroke'), pal),
          strokeW: +node.getAttribute('stroke-width'), dash: false });
      }
    }

    // Optional inset (hidden until an image is placed)
    const ins = m.optional_inset;
    els.push({ id: id('inset'), type: 'image', name: 'Detail inset', role: 'inset', hidden: true,
      x: ins.x, y: ins.y, w: ins.width, h: ins.height, rot: 0, asset: null, fit: 'cover', zoom: 1, ox: 0, oy: 0,
      isArt: false, stroke: '@secondary', strokeW: 2, matte: 12, radius: 0 });

    return { index: i, palette: m.colors, w: 2400, h: 3200, elements: els, symbols };
  });
};
