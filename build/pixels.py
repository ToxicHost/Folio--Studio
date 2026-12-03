"""Shared by the suites that check effects, layouts and groups on real pixels.

HELPERS is JavaScript to run in the page once (page.evaluate(HELPERS)): it adds __px (pixels at points), __row (a row of pixels),
__bbox (box around everything that isn't paper), __add (add a text element), __rect (add a rectangle), __el (find an element on page 1),
__shot / __diff (remember a picture of a page, then count the pixels that changed since) and __scr (page point to screen point, for mouse work).
Everything samples the real export pipeline (folio.rasterize), the same one PNG and PDF use."""
SANS="Arial, Liberation Sans, Helvetica, DejaVu Sans, sans-serif"
HELPERS=r"""(() => {
  // rasterize page pi and read pixels: __px gives RGBA at points, __row a whole row (page coordinates, sampled at `scale`)
  const raster = async (pi, scale) => { const bmp = await createImageBitmap(await folio.rasterize(folio.P.pages[pi], { scale })); const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0); return cx; };
  window.__px = async (pi, pts, scale) => { const cx = await raster(pi, scale); return pts.map(([x, y]) => Array.from(cx.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data)); };
  window.__row = async (pi, y, scale) => { const cx = await raster(pi, scale), w = cx.canvas.width, d = cx.getImageData(0, Math.round(y * scale), w, 1).data; const out = []; for (let i = 0; i < w; i++) out.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]]); return out; };
  window.__bbox = async (pi, scale) => { const cx = await raster(pi, scale), w = cx.canvas.width, h = cx.canvas.height, d = cx.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 600) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    return [x0 / scale, y0 / scale, (x1 + 1) / scale, (y1 + 1) / scale]; };   // box around everything that isn't paper
  // __shot keeps a picture of page pi under a name; __diff later counts the pixels that differ from it (a visible change, not antialiasing noise)
  const shots = {};
  window.__shot = async (name, pi, scale) => { const cx = await raster(pi, scale); shots[name] = cx.getImageData(0, 0, cx.canvas.width, cx.canvas.height); };
  window.__diff = async (name, pi, scale) => { const cx = await raster(pi, scale), a = shots[name], b = cx.getImageData(0, 0, cx.canvas.width, cx.canvas.height); let n = 0;
    for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 48) n++;
    return n; };
  window.__rect = (x, y, w, h, fill) => { const e = newShape('rect', x, y, w, h); e.fill = fill; folio.mutate(() => { folio.P.pages[0].elements.push(e); }, null, { structure: true }); return e.id; };
  window.__scr = (x, y) => { const r = document.getElementById('stage').getBoundingClientRect(); return [r.left + x * folio.S.zoom, r.top + y * folio.S.zoom]; };   // page point -> screen point
  window.__add = (props) => { const e = newText(props.x, props.y, props); folio.mutate(() => { folio.P.pages[0].elements.push(e); }, null, { structure: true }); return e.id; };
  window.__el = id => folio.P.pages[0].elements.find(e => e.id === id);
})()"""
PAL={'white':(255,255,255),'red':(255,0,0),'blue':(0,0,255),'green':(0,170,0),'yellow':(255,255,0),'black':(0,0,0),'cyan':(0,255,255),'magenta':(255,0,255)}
def near(px,pal):
    return min(pal,key=lambda n:sum(abs(a-b) for a,b in zip(px[:3],PAL[n])))
def runs(row,names,scale=.5):
    """Colour runs along a row as [(name, length in page px)], ignoring runs under 3 px (antialiasing)."""
    out=[]
    for px in row:
        n=near(px,names)
        if out and out[-1][0]==n: out[-1][1]+=1
        else: out.append([n,1])
    out=[r for r in out if r[1]>=3]
    merged=[]
    for n,c in out:
        if merged and merged[-1][0]==n: merged[-1][1]+=c
        else: merged.append([n,c])
    return [(n,round(c/scale)) for n,c in merged]
def fuzz(row,names):
    """How many pixels are neither of the pure colours: soft edges show up here."""
    return sum(1 for px in row if min(sum(abs(a-b) for a,b in zip(px[:3],PAL[n])) for n in names)>40)
