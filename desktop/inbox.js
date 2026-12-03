/* Pictures from other programs, inside the desktop app: the same contract the Python launcher keeps (docs/STUDIO_HANDSHAKE.md,
   protocol 1, with section 5's requests), so Studio's "Send to Folio" works unchanged. Other programs reach it over HTTP on 127.0.0.1;
   Folio's own window reaches it through the app's private folio:// scheme (main.js), with the same token. Everything is in memory. */
'use strict';
const http = require('http');
const PROTOCOL = 1;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 100 * 1024 * 1024, MAX_INBOX_ITEMS = 200, MAX_INBOX_BYTES = 500 * 1024 * 1024, MAX_REQUESTS = 100;
const LISTEN_SECONDS = parseFloat(process.env.FOLIO_LISTEN_SECONDS) || 30;   // a program that listed requests this recently is listening for them

const printable = c => c === '\n' || !/[\p{C}]/u.test(c);
const cleanText = (s, limit) => [...String(s || '')].filter(printable).join('').slice(0, limit).trim();
const cleanName = s => [...String(s || '').replace(/\\/g, '/').split('/').pop()].filter(c => !/[\p{C}]/u.test(c)).join('').slice(0, 120).trim() || 'image';
function looksLike(mime, b) {
  if (mime === 'image/png') return b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]));
  if (mime === 'image/jpeg') return b.length >= 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF;
  if (mime === 'image/gif') return ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('latin1'));
  if (mime === 'image/webp') return b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP';
  return false;
}

class Hub {
  constructor(token) { this.token = token; this.items = []; this.requests = []; this.nextItem = 1; this.nextReq = 1; this.lastListed = null; }
  listening() { return this.lastListed != null && Date.now() - this.lastListed < LISTEN_SECONDS * 1000; }
  tokenOk(sent) { const a = Buffer.from(String(sent || '')), b = Buffer.from(this.token); return a.length === b.length && require('crypto').timingSafeEqual(a, b); }
  add(name, mime, note, from, data, answers) {
    if (this.items.length >= MAX_INBOX_ITEMS || this.items.reduce((n, i) => n + i.data.length, 0) + data.length > MAX_INBOX_BYTES) return null;
    const it = { id: String(this.nextItem++), name, mime, note, from, data, ...(answers ? { for: answers } : {}) };
    this.items.push(it);
    if (answers) this.requests = this.requests.filter(r => r.id !== answers);   // a picture made for one of Folio's requests answers it
    return it;
  }
  listing() { return this.items.map(i => ({ id: i.id, name: i.name, mime: i.mime, size: i.data.length, note: i.note, from: i.from, ...(i.for ? { for: i.for } : {}) })); }
  remove(id) { const n = this.items.length; this.items = this.items.filter(i => i.id !== id); return this.items.length < n; }
  ask(o) {
    if (!o || typeof o !== 'object') return { status: 400, body: { error: 'not a JSON object' } };
    const prompt = cleanText(typeof o.prompt === 'string' ? o.prompt : '', 1000), w = parseInt(o.width, 10), h = parseInt(o.height, 10);
    if (!prompt || !(w >= 16 && w <= 20000 && h >= 16 && h <= 20000)) return { status: 400, body: { error: 'a prompt and a size from 16 to 20000 are required' } };
    if (this.requests.length >= MAX_REQUESTS) return { status: 507, body: { error: 'too many requests waiting' } };
    const r = { id: 'r' + this.nextReq++, prompt, width: w, height: h, label: cleanText(typeof o.label === 'string' ? o.label : '', 80), created: Math.floor(Date.now() / 1000) };
    const neg = cleanText(typeof o.negative_prompt === 'string' ? o.negative_prompt : '', 1000);   // optional: what to leave out, and a seed (-1 for random)
    if (neg) r.negative_prompt = neg;
    if (Number.isInteger(o.seed) && o.seed >= -1 && o.seed <= 4294967295) r.seed = o.seed;
    this.requests.push(r);
    return { status: 201, body: { id: r.id } };
  }
  drop(id) { const n = this.requests.length; this.requests = this.requests.filter(r => r.id !== id); return this.requests.length < n; }
}

/* The page's side, answered through folio:// (main.js turns a Request into these calls). Returns {status, body (Buffer|object|null), type}. */
async function pageApi(hub, method, pathname, headers, readBody) {
  if (!hub.tokenOk(headers['x-folio-token'])) return { status: 401, body: { error: 'missing or wrong token' } };
  const item = pathname.match(/^\/__folio\/inbox\/(\d+)$/), req = pathname.match(/^\/__folio\/requests\/(r\d+)$/);
  if (method === 'GET' && pathname === '/__folio/inbox') return { status: 200, body: hub.listing() };
  if (method === 'GET' && item) { const it = hub.items.find(i => i.id === item[1]); return it ? { status: 200, body: it.data, type: it.mime } : { status: 404, body: { error: 'no such image' } }; }
  if (method === 'DELETE' && item) return hub.remove(item[1]) ? { status: 204, body: null } : { status: 404, body: { error: 'no such image' } };
  if (method === 'GET' && pathname === '/__folio/requests') return { status: 200, body: hub.requests };
  if (method === 'GET' && pathname === '/__folio/requests/listening') return { status: 200, body: { listening: hub.listening(), open: hub.requests.map(r => r.id) } };
  if (method === 'POST' && pathname === '/__folio/requests') {
    const raw = await readBody(8192); if (!raw) return { status: 400, body: { error: 'a small JSON body is required' } };
    let o; try { o = JSON.parse(raw.toString('utf8')); } catch (e) { return { status: 400, body: { error: 'not JSON' } }; }
    return hub.ask(o);
  }
  if (method === 'DELETE' && req) return hub.drop(req[1]) ? { status: 204, body: null } : { status: 404, body: { error: 'no such request' } };
  return { status: 404, body: { error: 'not found' } };
}

/* The other programs' side: HTTP on 127.0.0.1, as the launcher answers it. */
function makeServer(hub) {
  return http.createServer((rq, rs) => {
    const send = (status, body, type) => {
      const buf = body == null ? Buffer.alloc(0) : Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
      rs.writeHead(status, { 'Content-Type': type || (Buffer.isBuffer(body) || typeof body === 'string' ? 'text/plain' : 'application/json'), 'Content-Length': buf.length, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
      rs.end(rq.method === 'HEAD' || status === 204 ? undefined : buf);
    };
    const host = String(rq.headers.host || '').replace(/:\d+$/, '').toLowerCase();
    if (host !== '127.0.0.1' && host !== 'localhost') return send(403, 'Forbidden');
    const url = new URL(rq.url, 'http://127.0.0.1'), p = url.pathname, m = rq.method;
    if ((m === 'GET' || m === 'HEAD') && p === '/__folio') return send(200, { app: 'folio', protocol: PROTOCOL, features: ['requests'] });
    if (!p.startsWith('/__folio/')) return send(404, 'Not found');
    if (rq.headers.origin !== undefined) return send(403, { error: 'requests from web pages are not accepted' });   // only programs, never a web page
    if (!hub.tokenOk(rq.headers['x-folio-token'])) return send(401, { error: 'missing or wrong token' });
    const readBody = limit => new Promise(res => { const chunks = []; let n = 0; rq.on('data', c => { n += c.length; if (n <= limit) chunks.push(c); }); rq.on('end', () => res(n > limit ? null : Buffer.concat(chunks))); rq.on('error', () => res(null)); });
    if (m === 'POST' && p === '/__folio/inbox') {
      const mime = String(rq.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (!IMAGE_TYPES.includes(mime)) return send(400, { error: 'unsupported type; send ' + IMAGE_TYPES.join(', ') });
      if (rq.headers['content-length'] === undefined) return send(411, { error: 'Content-Length is required' });
      const size = parseInt(rq.headers['content-length'], 10) || 0;
      if (size <= 0) return send(400, { error: 'empty body' });
      if (size > MAX_IMAGE_BYTES) { send(413, { error: 'larger than 100 MB' }); rq.destroy(); return; }
      return readBody(size).then(data => {
        if (!data || data.length !== size || !looksLike(mime, data)) return send(400, { error: 'the bytes are not a ' + mime });
        const q = url.searchParams, it = hub.add(cleanName(q.get('name')), mime, cleanText(q.get('note'), 500), cleanText(q.get('from'), 40), data, cleanText(q.get('for'), 40));
        if (!it) return send(507, { error: 'the inbox is full' });
        send(201, { id: it.id, queued: hub.items.length });
      });
    }
    // listing and answering requests; a program may also list and collect the inbox, as with the launcher's page calls
    if (m === 'GET' && p === '/__folio/requests' && hub.tokenOk(rq.headers['x-folio-token'])) hub.lastListed = Date.now();   // a program listening for requests
    return pageApi(hub, m, p, { 'x-folio-token': rq.headers['x-folio-token'] }, readBody).then(r => send(r.status, r.body, r.type));
  });
}
module.exports = { Hub, pageApi, makeServer, PROTOCOL, looksLike, cleanName, cleanText };
