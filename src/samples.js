/* ───────────────────────── sample projects ─────────────────────────
   Two finished projects to open from the start screen, so a first look at Folio shows what it can do rather than empty frames:
   "Low Tide", a four-page zine, and "The Signal", a two-page comic. Their pictures are painted here with the canvas (nothing is
   downloaded): a few seeded scenes of a coast, a lighthouse, leaves and a town at night. The copy is written for Folio. Each sample is
   built from the ordinary layouts, so it changes with the theme like any other project. */
const SAMPLE_PALETTES = {
  dusk: ['#1D2B53', '#7E2553', '#FF77A8', '#FFCCAA', '#FFEC27'],
  night: ['#0B1026', '#1B2A4A', '#3B5B8C', '#F2E8C9', '#FFD166'],
  leaf: ['#F4EEDC', '#2F5D50', '#4F8A5B', '#9CC27A', '#E07A3F'],
};
/* Paint a scene into a w × h canvas and hand it back as a JPEG blob. */
async function paintScene(kind, w, h, seed = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'), rnd = seededRandom(seed), lin = (y0, y1, stops) => { const g = cx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; };
  const ridge = (y, amp, step, color) => {   // a hilly horizon: a smoothed random walk, filled down to the bottom
    cx.fillStyle = color; cx.beginPath(); cx.moveTo(0, h);
    let v = y; for (let x = 0; x <= w + step; x += step) { v += (rnd() - .5) * amp; v = clamp(v, y - amp * 2, y + amp * 2); cx.lineTo(x, v); }
    cx.lineTo(w, h); cx.closePath(); cx.fill();
  };
  const lighthouse = (x, base, s, body, light) => {
    cx.fillStyle = body; cx.beginPath(); cx.moveTo(x - 40 * s, base); cx.lineTo(x - 24 * s, base - 300 * s); cx.lineTo(x + 24 * s, base - 300 * s); cx.lineTo(x + 40 * s, base); cx.closePath(); cx.fill();
    cx.fillRect(x - 34 * s, base - 340 * s, 68 * s, 40 * s);
    cx.beginPath(); cx.moveTo(x - 40 * s, base - 340 * s); cx.lineTo(x, base - 380 * s); cx.lineTo(x + 40 * s, base - 340 * s); cx.closePath(); cx.fill();
    if (light) { cx.fillStyle = light; cx.fillRect(x - 18 * s, base - 334 * s, 36 * s, 26 * s); }
  };
  if (kind === 'coast' || kind === 'beam') {
    const night = kind === 'beam', P5 = night ? SAMPLE_PALETTES.night : SAMPLE_PALETTES.dusk, hz = h * .62;
    cx.fillStyle = lin(0, hz, night ? [P5[0], P5[1], P5[2]] : [P5[0], P5[1], P5[2], P5[3]]); cx.fillRect(0, 0, w, hz);
    if (night) for (let i = 0; i < 160; i++) { cx.fillStyle = `rgba(255,255,240,${.3 + rnd() * .7})`; const r = rnd() * 2.2 * w / 1200; cx.beginPath(); cx.arc(rnd() * w, rnd() * hz * .9, r, 0, 7); cx.fill(); }
    const sr = w * .2, sx = w * .62, sy = hz - sr * .35;   // the sun (or the moon), cut by stripes as it sets
    cx.fillStyle = night ? P5[3] : P5[4]; cx.beginPath(); cx.arc(sx, sy, night ? sr * .5 : sr, 0, 7); cx.fill();
    if (!night) { cx.fillStyle = P5[2]; for (let i = 0; i < 6; i++) cx.fillRect(sx - sr, sy + sr * (.1 + i * .16), sr * 2, sr * (.02 + i * .018)); }
    cx.fillStyle = lin(hz, h, night ? ['#132143', '#060A18'] : ['#4E3A6B', '#1D2B53']); cx.fillRect(0, hz, w, h - hz);
    for (let i = 0; i < 26; i++) { const y = hz + (h - hz) * (i / 26) ** 1.3, len = w * (.05 + rnd() * .2) * (1 - i / 40); cx.fillStyle = night ? 'rgba(242,232,201,.35)' : 'rgba(255,204,170,.45)'; cx.fillRect(sx - len / 2 + (rnd() - .5) * sr, y, len, Math.max(2, h / 400)); }
    if (night) {   // the beam
      cx.fillStyle = 'rgba(255,209,102,.28)'; cx.beginPath(); const bx = w * .2, by = hz - h * .2; cx.moveTo(bx, by); cx.lineTo(w * 1.05, by - h * .2); cx.lineTo(w * 1.05, by + h * .05); cx.closePath(); cx.fill();
    }
    cx.fillStyle = night ? '#05070F' : '#1A1433'; cx.beginPath(); cx.moveTo(0, h); cx.lineTo(0, hz - h * .04); cx.quadraticCurveTo(w * .18, hz - h * .08, w * .36, hz + h * .05); cx.lineTo(w * .44, h); cx.closePath(); cx.fill();
    lighthouse(w * .2, hz - h * .05, w / 1400, night ? '#05070F' : '#1A1433', night ? P5[4] : P5[4]);
    cx.strokeStyle = night ? 'rgba(242,232,201,.7)' : '#1A1433'; cx.lineWidth = Math.max(2, w / 500);
    for (let i = 0; i < 5; i++) { const bx = w * (.45 + rnd() * .4), by = h * (.12 + rnd() * .25), s = w * (.012 + rnd() * .01); cx.beginPath(); cx.moveTo(bx - s, by - s * .4); cx.quadraticCurveTo(bx - s * .4, by - s * .7, bx, by); cx.quadraticCurveTo(bx + s * .4, by - s * .7, bx + s, by - s * .4); cx.stroke(); }
  } else if (kind === 'leaves') {
    const P5 = SAMPLE_PALETTES.leaf;
    cx.fillStyle = P5[0]; cx.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w, y = rnd() * h, L = Math.min(w, h) * (.12 + rnd() * .22), a = rnd() * Math.PI * 2;
      cx.save(); cx.translate(x, y); cx.rotate(a);
      cx.fillStyle = P5[1 + Math.floor(rnd() * 3)]; cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(L * .5, -L * .32, L, 0); cx.quadraticCurveTo(L * .5, L * .32, 0, 0); cx.fill();
      cx.strokeStyle = 'rgba(244,238,220,.55)'; cx.lineWidth = Math.max(1.5, L / 80); cx.beginPath(); cx.moveTo(L * .05, 0); cx.lineTo(L * .92, 0); cx.stroke();
      cx.restore();
    }
    for (let i = 0; i < 14; i++) { cx.fillStyle = P5[4]; cx.beginPath(); cx.arc(rnd() * w, rnd() * h, Math.min(w, h) * (.012 + rnd() * .014), 0, 7); cx.fill(); }
  } else if (kind === 'town') {
    const P5 = SAMPLE_PALETTES.night;
    cx.fillStyle = lin(0, h, [P5[0], P5[2]]); cx.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { cx.fillStyle = `rgba(255,255,240,${.3 + rnd() * .6})`; cx.fillRect(rnd() * w, rnd() * h * .5, 2, 2); }
    cx.fillStyle = P5[3]; cx.beginPath(); cx.arc(w * .82, h * .22, h * .1, 0, 7); cx.fill();
    ridge(h * .62, h * .04, w / 30, '#16223F');
    let x = 0;
    while (x < w) {
      const bw = w * (.04 + rnd() * .05), bh = h * (.14 + rnd() * .22), base = h * .9;
      cx.fillStyle = '#0A1020'; cx.fillRect(x, base - bh, bw, bh + h);
      cx.beginPath(); cx.moveTo(x - bw * .05, base - bh); cx.lineTo(x + bw / 2, base - bh - bw * .45); cx.lineTo(x + bw * 1.05, base - bh); cx.fill();
      for (let wy = base - bh + bw * .2; wy < base - bw * .2; wy += bw * .36) for (let wx = x + bw * .18; wx < x + bw * .8; wx += bw * .36) if (rnd() < .45) { cx.fillStyle = P5[4]; cx.fillRect(wx, wy, bw * .16, bw * .2); }
      x += bw + w * .004;
    }
    cx.fillStyle = '#05080F'; cx.fillRect(0, h * .9, w, h * .1);
  } else {   // 'figure': someone looking out to sea, in big simple shapes
    const P5 = SAMPLE_PALETTES.dusk;
    cx.fillStyle = lin(0, h, [P5[2], P5[3]]); cx.fillRect(0, 0, w, h);
    cx.fillStyle = P5[4]; cx.beginPath(); cx.arc(w * .7, h * .3, Math.min(w, h) * .18, 0, 7); cx.fill();
    ridge(h * .72, h * .02, w / 40, '#4E3A6B');
    const s = Math.min(w, h) / 1000, fx = w * .38, fy = h * .98;
    cx.fillStyle = '#1A1433';
    cx.beginPath(); cx.ellipse(fx, fy - 520 * s, 120 * s, 140 * s, 0, 0, 7); cx.fill();
    cx.beginPath(); cx.moveTo(fx - 330 * s, fy); cx.quadraticCurveTo(fx - 300 * s, fy - 380 * s, fx, fy - 400 * s); cx.quadraticCurveTo(fx + 300 * s, fy - 380 * s, fx + 330 * s, fy); cx.closePath(); cx.fill();
    cx.fillStyle = P5[1]; cx.beginPath(); cx.ellipse(fx - 40 * s, fy - 560 * s, 130 * s, 60 * s, -.3, 0, 7); cx.fill();   // a scarf of hair in the wind
  }
  return await new Promise(r => cv.toBlob(r, 'image/jpeg', .9));
}
const SAMPLE_COPY = {
  zine: [
    { Masthead: 'LOW TIDE', 'Issue line': 'Issue 03 · Late Summer', 'Cover lines': 'Night swimming\nThe lighthouse keepers\nA field guide to rockpools', 'Badge text': 'FREE', Kicker: 'Also inside: tide tables, a map of the bay, one short story' },
    { Headline: 'Rockpools', Deck: 'What the sea leaves behind twice a day, and who stays on when it goes.', Body: 'Walk out at low tide and the shore turns into a hundred small aquariums. Anemones close like fists, crabs reverse under ledges, and shrimps the colour of glass hang perfectly still.\n\nLook before you lift. Every stone is somebody’s roof, so put it back the way it was, and leave the pool a little emptier of you than you found it.\n\nThe best hour is the last one before the water turns. Bring a bucket only for looking into.', 'Pull quote': '“Every pool is a small, salty world.”', 'Section label': 'Field guide' },
    { Headline: 'The keepers', Deck: 'For ninety years someone climbed these stairs every evening. Then the light went automatic.', Body: 'The last keeper still lives in the cottage below the tower. She wound the clockwork by hand until 1987, and she can tell a ship by its lights from the kitchen window.\n\n“People think it was lonely,” she says. “It was the opposite. Every boat out there was company.”\n\nThe lamp turns on its own now, but she still looks up at dusk to check.', 'Pull quote': '“Every boat out there was company.”', 'Section label': 'People' },
    { Headline: 'Night swimming', Deck: 'A short story about the warmest night of the year, and the cold water that made it bearable.', Caption: 'The bay after dark, from the harbour wall.', Body: 'Nobody planned it. Someone said the water would be warmer than the air by now, and someone else said that was impossible, and then all six of us were walking down the slipway in the dark, laughing at nothing.\n\nThe first step was a shock and the second was worse. By the third we had stopped talking. The sea was black and smooth and full of small green lights that followed our hands.\n\nWe floated on our backs and counted the beam from the lighthouse as it went round: eleven seconds, every time, like the slowest heartbeat in the world.\n\nAfterwards we sat on the warm stones in our towels and nobody wanted to be the first to say it was time to go home.', 'Section label': 'Stories' },
  ],
  comic: `PAGE 1
PANEL 1
CAPTION: Every night for ninety years, the light went round.
PANEL 2
MIRA (thought): Eleven seconds. Always eleven.
PANEL 3
MIRA: Gran? The light's stopped.
GRAN (whisper): Then somebody's out there.
PAGE 2
PANEL 1
SFX: KRASH!
PANEL 2
MIRA (shout): HOLD ON!
PANEL 3
GRAN (radio): Coastguard, this is the lighthouse...
PANEL 4
MIRA: Eleven seconds. Like it never stopped.`,
};
async function createSample(which) {
  const comic = which === 'comic', p = makeProject(comic ? 'The Signal (sample comic)' : 'Low Tide (sample zine)', comic ? 'comic' : 'zine', comic ? 'mono' : 'coast');
  const prev = P; P = p;
  try {
    if (comic) p.pages = [instantiateLayout(...findLayout('Comic: Wide top, two below')), instantiateLayout(...findLayout('Comic: Four panels'))];
    const scenes = comic ? [['beam', 1], ['figure', 2], ['town', 3], ['coast', 4], ['figure', 5], ['beam', 6], ['coast', 7]] : [['coast', 1], ['leaves', 2], ['figure', 3], ['town', 4]];
    let n = 0;
    for (const [pi, pg] of p.pages.entries()) {
      const copy = !comic && SAMPLE_COPY.zine[pi];
      const frames = []; eachElement(pg, e => { if (e.type === 'image') frames.push(e); });
      for (const f of readingOrder(frames)) {
        const [kind, seed] = scenes[n++ % scenes.length], r = f.w / f.h;
        const a = await addAsset(await paintScene(kind, Math.round(r >= 1 ? 1400 : 1400 * r), Math.round(r >= 1 ? 1400 / r : 1400), seed), { kind: 'image', name: `Sample ${kind}.jpg` });
        Object.assign(f, { asset: a.id, zoom: 1, ox: 0, oy: 0 });
        if (comic) Object.assign(f, { filter: 'mono', contrast: 25 });
      }
      if (copy) eachElement(pg, e => { if (e.type === 'text' && copy[e.name] != null && !(e.text || '').trim()) e.text = copy[e.name]; });
      if (copy && pi === 0) eachElement(pg, e => { if (e.type === 'path') e.outline = { color: '@paper', width: 14 }; });   // the badge as a sticker
    }
    if (comic) {   // speed lines over the crash, screentone in the sky of the first panel; then the words, from a script
      const pg2 = p.pages[1], crash = readingOrder(pg2.elements.filter(e => e.type === 'image'))[0];
      pg2.elements.splice(pg2.elements.indexOf(crash) + 1, 0, { id: uid(), type: 'texture', name: 'Speed lines', kind: 'speed', x: crash.x, y: crash.y, w: crash.w, h: crash.h, rot: 0, color: '@key', spacing: 30, size: .7, inner: .4, seed: 4, clip: true });
      const pg1 = p.pages[0], wide = readingOrder(pg1.elements.filter(e => e.type === 'image'))[0];
      pg1.elements.splice(pg1.elements.indexOf(wide) + 1, 0, { id: uid(), type: 'texture', name: 'Screentone', kind: 'halftone', x: wide.x, y: wide.y, w: wide.w, h: wide.h * .5, rot: 0, color: '@key', spacing: 34, size: .8, angle: -90, clip: true, blend: 'multiply', opacity: .6 });
    }
  } finally { P = prev; }
  projects.push(p);
  closeHome();
  await activateProject(p);
  if (comic) { goPage(0); letterScript(SAMPLE_COPY.comic); S.sel = []; resetHistory(); }
  await saveNow();
  toast(`Opened the sample ${comic ? 'comic' : 'zine'}. Change anything: it’s your copy.`);
}
