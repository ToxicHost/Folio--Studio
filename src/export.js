/* ───────────────────────── binary helpers ───────────────────────── */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function download(blob, name) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
function safeName(s) { return (s || 'Folio').normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || 'Folio'; }
async function pngWithDPI(blob, dpi) {
  const b = new Uint8Array(await blob.arrayBuffer());
  const ppm = Math.round(dpi / 0.0254), c = new Uint8Array(21), dv = new DataView(c.buffer);
  dv.setUint32(0, 9); c.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); c[16] = 1; dv.setUint32(17, crc32(c.subarray(4, 17)));
  const out = new Uint8Array(b.length + 21); out.set(b.subarray(0, 33)); out.set(c, 33); out.set(b.subarray(33), 54);
  return new Blob([out], { type: 'image/png' });
}
async function jpegWithDPI(blob, dpi) {
  const b = new Uint8Array(await blob.arrayBuffer());
  if (b[2] === 0xFF && b[3] === 0xE0 && String.fromCharCode(...b.subarray(6, 10)) === 'JFIF') { b[13] = 1; b[14] = dpi >> 8; b[15] = dpi & 255; b[16] = dpi >> 8; b[17] = dpi & 255; }
  return new Blob([b], { type: 'image/jpeg' });
}
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data, crc = crc32(data);
    const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true); lv.setUint16(10, time, true); lv.setUint16(12, date, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true); lh.set(name, 30);
    const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(12, time, true); cv.setUint16(14, date, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, off, true); ch.set(name, 46);
    parts.push(lh, data); central.push(ch); off += lh.length + data.length;
  }
  const csize = central.reduce((s, c) => s + c.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, csize, true); ev.setUint32(16, off, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}
function makePDF(pages, title) {
  // pages: [{jpeg: Uint8Array, pw, ph (pixels), wpt, hpt (points)}]
  const enc = new TextEncoder(), chunks = [], offs = [];
  let pos = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); pos += b.length; };
  const obj = (n, body) => { offs[n] = pos; push(`${n} 0 obj\n`); for (const b of [].concat(body)) push(b); push('\nendobj\n'); };
  push(new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 226, 227, 207, 211, 10]));
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  pages.forEach((p, i) => {
    const pn = 3 + i * 3, cn = pn + 1, im = pn + 2, w = r2(p.wpt), hh = r2(p.hpt);
    obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${hh}] /Resources << /XObject << /Im${i} ${im} 0 R >> >> /Contents ${cn} 0 R >>`);
    const content = `q ${w} 0 0 ${hh} 0 0 cm /Im${i} Do Q`;
    obj(cn, [`<< /Length ${content.length} >>\nstream\n`, content, '\nendstream']);
    obj(im, [`<< /Type /XObject /Subtype /Image /Width ${p.pw} /Height ${p.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`, p.jpeg, '\nendstream']);
  });
  const info = 3 + n * 3;
  obj(info, `<< /Title (${String(title).replace(/[()\\]/g, '\\$&').replace(/[^\x20-\x7E]/g, '')}) /Producer (Folio page studio) >>`);
  const xref = pos, count = info + 1;
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${count} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

/* ───────────────────────── page rendering for export ───────────────────────── */
async function assetDataURLs(pg) {
  const m = new Map();
  const ids = []; eachDrawn(pg, e => { if (e.asset) ids.push(e.asset); });
  for (const id of ids) if (!m.has(id)) { const a = assets.get(id); if (a) { a.dataURL = a.dataURL || await blobToDataURL(a.blob); m.set(id, a.dataURL); } }
  return m;
}
async function exportSVGString(pg, { foreground = false, embedFonts = true, pixels = false, trim = false } = {}) {
  const dpi = P.dpi || 300, tw = pg.w - 2 * (trim ? bleedOf(pg) : 0), th = pg.h - 2 * (trim ? bleedOf(pg) : 0);
  const urls = await assetDataURLs(pg);
  const fontCSS = embedFonts ? await fontFaceCSS(pageFamilies(pg)) : '';
  eachElement(pg, e => { if (e.type === 'text') layoutText(e, pg); });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + pageSVG(pg, { mode: foreground ? 'foreground' : 'export', pfx: 'x_', urls, fontCSS, trim, width: pixels ? tw : r2(tw / dpi * 10000) / 10000 + 'in', height: pixels ? th : r2(th / dpi * 10000) / 10000 + 'in', title: `${P.name} — ${pg.name}` });
}
async function rasterize(pg, { foreground = false, scale = 1, type = 'image/png', quality = .92, trim = false } = {}) {
  const svg = await exportSVGString(pg, { foreground, embedFonts: true, pixels: true, trim }), b = trim ? bleedOf(pg) : 0;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('The browser couldn’t draw this page. Try SVG export instead.')); img.src = url; });
    await sleep(30);
    const cv = document.createElement('canvas');
    cv.width = Math.round((pg.w - 2 * b) * scale); cv.height = Math.round((pg.h - 2 * b) * scale);
    const cx = cv.getContext('2d');
    if (type === 'image/jpeg') { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cv.width, cv.height); }
    cx.drawImage(img, 0, 0, cv.width, cv.height);
    const blob = await new Promise(r => cv.toBlob(r, type, quality));
    if (!blob) throw new Error('The page was too large to export as an image.');
    const dpi = Math.round((P.dpi || 300) * scale);
    return type === 'image/png' ? pngWithDPI(blob, dpi) : jpegWithDPI(blob, dpi);
  } finally { URL.revokeObjectURL(url); }
}

/* ───────────────────────── printing: booklets, mini-zines, crop marks ─────────────────────────
   imposeOrder(n, how) says which page (0-based, null for a blank) goes where on each printed sheet side:
   'booklet' is saddle stitching: the page count rounded up to a multiple of 4, then printer spreads 8|1, 2|7, 6|3, 4|5 (for 8 pages),
     each a sheet side with two pages side by side; reading right to left swaps each pair.
   'mini' is the classic one-sheet, eight-page zine: a landscape sheet of 4 × 2 panels, the top row upside down (5 4 3 2), the bottom
     row 6 7, back cover, front cover; fold it in half lengthways, cut the middle of the fold, and fold it into a booklet.
   'pages' is one page per sheet. */
function imposeOrder(n, how) {
  const at = i => i < n ? i : null;
  if (how === 'mini') return [{ cols: 4, rows: 2, slots: [[4, true], [3, true], [2, true], [1, true], [5, false], [6, false], [7, false], [0, false]].map(([i, flip]) => ({ page: at(i), flip })) }];
  if (how === 'booklet') {
    const N = Math.max(4, Math.ceil(n / 4) * 4), out = [], rtl = readingRTL();
    for (let k = 0; k < N / 2; k++) {
      let pair = k % 2 === 0 ? [N - 1 - k, k] : [k, N - 1 - k];
      if (rtl) pair = [pair[1], pair[0]];
      out.push({ cols: 2, rows: 1, slots: pair.map(i => ({ page: at(i), flip: false })) });
    }
    return out;
  }
  return Array.from({ length: n }, (_, i) => ({ cols: 1, rows: 1, slots: [{ page: i, flip: false }] }));
}
/* Crop marks round a trim box (x, y, w, h on the sheet): short hairlines in the margin outside it, set off so they never touch the bleed. */
function drawCropMarks(cx, x, y, w, hh, off, len, lw) {
  cx.save(); cx.strokeStyle = '#000'; cx.lineWidth = lw; cx.beginPath();
  for (const [X, sx] of [[x, -1], [x + w, 1]]) for (const [Y, sy] of [[y, -1], [y + hh, 1]]) {
    cx.moveTo(X + sx * off, Y); cx.lineTo(X + sx * (off + len), Y);
    cx.moveTo(X, Y + sy * off); cx.lineTo(X, Y + sy * (off + len));
  }
  cx.stroke(); cx.restore();
}
/* The printed sheets for some pages, as JPEG pages for makePDF. Imposed pages are trimmed (their bleed would only overlap each other);
   one page per sheet keeps its bleed when the marks are on, so the printer can trim to the marks. */
async function printSheets(pages, how, { scale = 1, quality = .92, marks = false, onPage } = {}) {
  const dpi = P.dpi || 300, px = dpi * scale, plan = imposeOrder(pages.length, how), first = pages[0];
  const imposed = how !== 'pages', bl = pg => imposed ? 0 : bleedOf(pg);
  const slotW = imposed ? (first.w - 2 * bleedOf(first)) * scale : 0, slotH = imposed ? (first.h - 2 * bleedOf(first)) * scale : 0;
  const slug = marks ? Math.round(.5 * px) : 0, gap = .0625 * px, lw = Math.max(1, .25 / 72 * px);
  const cache = new Map(), bitmap = async i => { if (!cache.has(i)) cache.set(i, await createImageBitmap(await rasterize(pages[i], { scale, type: 'image/png', trim: imposed }))); return cache.get(i); };
  const out = [];
  for (let s = 0; s < plan.length; s++) {
    const sh = plan[s], one = !imposed && pages[sh.slots[0].page];
    const cw = imposed ? slotW : one.w * scale, ch = imposed ? slotH : one.h * scale, W = Math.round(cw * sh.cols + 2 * slug), H = Math.round(ch * sh.rows + 2 * slug);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, W, H);
    for (let k = 0; k < sh.slots.length; k++) {
      const sl = sh.slots[k]; if (sl.page == null) continue;
      if (onPage) onPage(s, plan.length);
      const bmp = await bitmap(sl.page), x = slug + (k % sh.cols) * cw, y = slug + Math.floor(k / sh.cols) * ch;
      const f = Math.min(cw / bmp.width, ch / bmp.height), dw = bmp.width * f, dh = bmp.height * f, ox = x + (cw - dw) / 2, oy = y + (ch - dh) / 2;   // a page of another size is fitted to the slot
      cx.save();
      if (sl.flip) { cx.translate(x + cw / 2, y + ch / 2); cx.rotate(Math.PI); cx.drawImage(bmp, -dw / 2, -dh / 2, dw, dh); }
      else cx.drawImage(bmp, ox, oy, dw, dh);
      cx.restore();
    }
    if (marks) { const b = imposed ? 0 : bl(one) * scale; drawCropMarks(cx, slug + b, slug + b, W - 2 * slug - 2 * b, H - 2 * slug - 2 * b, b + gap, slug - b - gap * 2, lw); }
    const jpeg = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', quality))).arrayBuffer());
    out.push({ jpeg, pw: W, ph: H, wpt: W / px * 72, hpt: H / px * 72 });
  }
  return out;
}

/* ───────────────────────── export dialog ───────────────────────── */
/* The metadata comic readers look for inside a CBZ. */
function comicInfoXML(title, pages, rtl) {
  return `<?xml version="1.0" encoding="utf-8"?>\n<ComicInfo xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">\n  <Title>${esc(title)}</Title>\n  <PageCount>${pages}</PageCount>\n  <Manga>${rtl ? 'YesAndRightToLeft' : 'No'}</Manga>\n</ComicInfo>\n`;
}
async function exportDialog() {
  await saveNow();
  const real = P.pages.map((p, i) => i).filter(i => !isMaster(P.pages[i])), n = real.length;   // master pages aren't exported
  const fmtSel = h('select', { class: 'sel' },
    h('option', { value: 'png' }, 'PNG — full page'),
    h('option', { value: 'fg' }, 'PNG — foreground (transparent artwork window)'),
    h('option', { value: 'jpg' }, 'JPEG — full page'),
    h('option', { value: 'svg' }, 'SVG — editable live text'),
    h('option', { value: 'pdf' }, 'PDF — all chosen pages in one file'),
    h('option', { value: 'print' }, 'PDF for printing — booklet, mini-zine, crop marks'),
    h('option', { value: 'cbz' }, 'CBZ — comic book file (one JPEG per page)'));
  fmtSel.value = exportDialog.last || 'png';
  const range = (v, label, checked) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'rng', value: v, checked: checked ? true : null }), h('div', {}, h('b', {}, label)));
  const from = h('input', { class: 'num', type: 'number', min: 1, max: n, value: 1, style: { width: '70px' } });
  const to = h('input', { class: 'num', type: 'number', min: 1, max: n, value: n, style: { width: '70px' } });
  const rngWrap = h('div', {}, range('cur', isMaster(page()) ? `This master page (${page().name})` : `This page (${real.indexOf(S.pageIdx) + 1} · ${page().name})`, true), range('all', `All ${n} pages`), h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'rng', value: 'some' }), h('div', { class: 'row' }, h('b', {}, 'Pages'), from, 'to', to)));
  const scaleSel = h('select', { class: 'sel' });
  const dpiIn = h('input', { class: 'num', type: 'number', min: 72, max: 1200, value: P.dpi || 300 });
  const qual = h('input', { type: 'range', min: .5, max: 1, step: .01, value: .92 });
  const embed = h('input', { type: 'checkbox', checked: true });
  const trimBox = h('input', { type: 'checkbox' });   // only offered when a page has a bleed
  const impo = h('select', { class: 'sel', 'aria-label': 'Print layout' }, h('option', { value: 'pages' }, 'One page per sheet'), h('option', { value: 'booklet' }, 'Booklet: printer spreads, to fold and staple'), h('option', { value: 'mini' }, 'Mini-zine: 8 pages on one sheet'));
  const marksBox = h('input', { type: 'checkbox', checked: true, 'aria-label': 'Crop marks' });
  impo.value = exportDialog.impo || 'pages';
  const note = h('p', { class: 'note' });
  const prog = h('div', { class: 'progress hidden' }, h('i'));
  const status = h('p', { class: 'note' });
  const refresh = () => {
    const f = fmtSel.value, pg = page(), dpi = +dpiIn.value || 300, tb = trimBox.checked ? 2 * bleedOf(pg) : 0;
    scaleSel.replaceChildren(...[1, .5, .25].map(s => h('option', { value: s }, `${Math.round(s * 100)}% — ${Math.round((pg.w - tb) * s)} × ${Math.round((pg.h - tb) * s)} px${s === 1 ? ` · ${dpi} ppi` : ''}`)));
    trimBox.parentElement.classList.toggle('hidden', !P.pages.some(p => bleedOf(p) > 0));
    scaleSel.parentElement.classList.toggle('hidden', f === 'svg');
    qual.parentElement.classList.toggle('hidden', !(f === 'jpg' || f === 'pdf' || f === 'cbz' || f === 'print'));
    impo.parentElement.classList.toggle('hidden', f !== 'print'); marksBox.parentElement.classList.toggle('hidden', f !== 'print');
    if (f === 'print') trimBox.parentElement.classList.add('hidden');
    embed.parentElement.classList.toggle('hidden', f !== 'svg');
    note.textContent = {
      png: 'A flat image of the page, exactly as Preview shows it.',
      fg: 'Paper, type and ornaments with the artwork slots cut out as transparent windows. Put your illustration on a layer underneath in Krita or Photoshop.',
      jpg: 'Smaller files for sharing. No transparency.',
      svg: 'Live text and vector ornaments for Inkscape or Illustrator. Placed images are embedded. Text wraps are fixed as positioned lines.'
        + ((P.fonts || []).length ? ' Fonts you added are embedded for web browsers, but Inkscape and Illustrator ignore embedded fonts: install them on your computer to edit the text there.' : ''),
      pdf: 'One PDF, one page per page, sized for print at the resolution below. Pages are high-resolution images, so text isn’t selectable.',
      print: {
        pages: 'One page per sheet, for a print shop or your own printer. With crop marks the page keeps its bleed, and the marks show where to trim.',
        booklet: 'Printer spreads for a folded, stapled booklet: print them double-sided (flip on the short edge), stack, fold and staple. The page count is rounded up to a multiple of 4 with blank pages.',
        mini: 'The classic one-sheet zine: the first 8 pages on one landscape sheet, the top row upside down. Fold it in half lengthways, cut along the middle of the fold, and fold it into a booklet. Pages the size of a quarter of your sheet work best.',
      }[impo.value],
      cbz: 'A comic book archive for reading apps (Kavita, Komga, CDisplay, Panels…): one JPEG per page, numbered in order, with the title and the reading direction (' + (readingRTL() ? 'right to left' : 'left to right') + ') inside.',
    }[f];
  };
  const body = h('div', {},
    h('label', { class: 'field' }, h('span', {}, 'Format'), fmtSel), note,
    h('div', { style: { marginTop: '14px' } }, rngWrap),
    h('div', { class: 'grid2' }, h('label', { class: 'field' }, h('span', {}, 'Size'), scaleSel), h('label', { class: 'field' }, h('span', {}, 'Resolution (ppi)'), dpiIn)),
    h('label', { class: 'field', style: { marginTop: '10px' } }, h('span', {}, 'JPEG quality'), qual),
    h('label', { class: 'check', style: { marginTop: '10px' } }, embed, 'Embed added font files in the SVG'),
    h('label', { class: 'check', style: { marginTop: '10px' } }, trimBox, 'Trim the bleed off (for screens; leave it on for the printer)'),
    h('label', { class: 'field', style: { marginTop: '10px' } }, h('span', {}, 'Print layout'), impo),
    h('label', { class: 'check', style: { marginTop: '10px' } }, marksBox, 'Crop marks'),
    prog, status);
  trimBox.addEventListener('change', refresh);
  impo.addEventListener('change', () => { exportDialog.impo = impo.value; if (impo.value !== 'pages') body.querySelector('input[name=rng][value=all]').checked = true; refresh(); });
  fmtSel.addEventListener('change', () => { if (fmtSel.value === 'cbz') body.querySelector('input[name=rng][value=all]').checked = true; refresh(); });   // a comic file is the whole comic
  dpiIn.addEventListener('input', refresh);
  refresh();
  const run = async () => {
    const f = fmtSel.value; exportDialog.last = f;
    const rv = body.querySelector('input[name=rng]:checked').value;
    let idx = rv === 'cur' ? [S.pageIdx] : rv === 'all' ? real : (() => { const a = clamp(+from.value || 1, 1, n), b = clamp(+to.value || n, 1, n); const o = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) o.push(real[i - 1]); return o; })();
    const dpi = clamp(+dpiIn.value || 300, 72, 1200);
    if (dpi !== (P.dpi || 300)) { P.dpi = dpi; scheduleSave(); }
    const scale = +scaleSel.value || 1, q = +qual.value;
    const buttons = $('dlg').querySelectorAll('.dfoot button'); buttons.forEach(b => b.disabled = true);
    prog.classList.remove('hidden');
    const bar = prog.firstChild;
    const missing = [...new Set(idx.flatMap(i => [...pageFamilies(P.pages[i])]))].filter(fm => fontStatus(fm) === 'missing');
    try {
      const files = [];
      const pdfPages = [];
      if (f === 'print') {   // imposed and marked sheets, in one PDF
        const how = impo.value, chosen = (how === 'mini' ? idx.slice(0, 8) : idx).map(i => P.pages[i]);
        const sheets = await printSheets(chosen, how, { scale, quality: q, marks: marksBox.checked, onPage: (s, of) => { status.textContent = `Printing sheet ${s + 1} of ${of}…`; bar.style.width = (s / of * 100) + '%'; } });
        download(makePDF(sheets, P.name), safeName(P.name) + { pages: '_print', booklet: '_booklet', mini: '_minizine' }[how] + '.pdf');
        toast(`Exported ${sheets.length} sheet${sheets.length === 1 ? '' : 's'} for printing` + (how === 'mini' && idx.length > 8 ? ' (a mini-zine takes the first 8 pages)' : ''));
        return true;
      }
      for (let k = 0; k < idx.length; k++) {
        const pg = P.pages[idx[k]];
        status.textContent = `Rendering page ${idx[k] + 1} of ${n}…`;
        bar.style.width = (k / idx.length * 100) + '%';
        await sleep(10);
        const base = `${safeName(P.name)}_${pad2(idx[k] + 1)}_${safeName(pg.name)}`;
        const trim = trimBox.checked, tw = pg.w - (trim ? 2 * bleedOf(pg) : 0), th = pg.h - (trim ? 2 * bleedOf(pg) : 0);
        if (f === 'svg') files.push({ name: base + '.svg', blob: new Blob([await exportSVGString(pg, { embedFonts: embed.checked, trim })], { type: 'image/svg+xml' }) });
        else if (f === 'pdf') {
          const b = await rasterize(pg, { scale, type: 'image/jpeg', quality: q, trim });
          pdfPages.push({ jpeg: new Uint8Array(await b.arrayBuffer()), pw: Math.round(tw * scale), ph: Math.round(th * scale), wpt: tw / dpi * 72, hpt: th / dpi * 72 });
        } else {
          const type = f === 'jpg' ? 'image/jpeg' : 'image/png';
          if (f === 'cbz') files.push({ name: String(k + 1).padStart(Math.max(3, String(idx.length).length), '0') + '.jpg', blob: await rasterize(pg, { scale, type: 'image/jpeg', quality: q, trim }) });   // numbered, so every reader keeps them in order
          else files.push({ name: base + (f === 'fg' ? '_Foreground' : '') + (f === 'jpg' ? '.jpg' : '.png'), blob: await rasterize(pg, { foreground: f === 'fg', scale, type, quality: q, trim }) });
        }
      }
      bar.style.width = '100%';
      status.textContent = 'Packaging…';
      if (f === 'pdf') download(makePDF(pdfPages, P.name), safeName(P.name) + (idx.length === 1 ? '_' + pad2(idx[0] + 1) : '') + '.pdf');
      else if (f === 'cbz') {
        const pages = await Promise.all(files.map(async x => ({ name: x.name, data: new Uint8Array(await x.blob.arrayBuffer()) })));
        download(makeZip([...pages, { name: 'ComicInfo.xml', data: new TextEncoder().encode(comicInfoXML(P.name, files.length, readingRTL())) }]), safeName(P.name) + '.cbz');
      }
      else if (files.length === 1) download(files[0].blob, files[0].name);
      else download(makeZip(await Promise.all(files.map(async x => ({ name: x.name, data: new Uint8Array(await x.blob.arrayBuffer()) })))), `${safeName(P.name)}_${f === 'fg' ? 'foregrounds' : f}.zip`);
      toast(`Exported ${idx.length === 1 ? 'page ' + (idx[0] + 1) : idx.length + ' pages'}${missing.length ? ' — with stand-in fonts for ' + missing.join(', ') : ''}`);
      return true;
    } catch (e) {
      status.textContent = e.message || String(e); status.classList.add('st-bad');
      buttons.forEach(b => b.disabled = false);
      return false;
    }
  };
  await modal({ title: 'Export', body, actions: [{ label: 'Cancel', value: null }, { label: 'Export', primary: true, run }] });
}
