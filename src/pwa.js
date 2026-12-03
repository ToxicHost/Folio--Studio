/* ───────────────────────── the hosted, installable app (Phase 6.1, 6.3) ─────────────────────────
   Opened as a single file from disk, Folio has no service worker, install prompt or file handling: none of this runs. Served over
   http(s) (the hosted site, built by build/build_site.py) the browser can install it as an app that works offline; as an installed
   app it can open Folio files straight from the operating system. */
const HOSTED = /^https?:$/.test(location.protocol);
let installEvent = null;
if (HOSTED) {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });   // kept for the Help menu
  window.addEventListener('appinstalled', () => { installEvent = null; toast('Folio is installed'); });
}
async function installApp() {
  if (!installEvent) return toast('Use your browser’s menu to install Folio (look for “Install” or “Add to Home Screen”)');
  const e = installEvent; installEvent = null;
  e.prompt(); await e.userChoice;
}
/* The same app as one self-contained file, for keeping or sharing. */
async function downloadSingleFile() {
  try { const r = await fetch('Folio_Studio.html'); if (!r.ok) throw new Error('missing'); download(await r.blob(), 'Folio_Studio.html'); }
  catch (e) { toast('Couldn’t get the file. Are you offline?'); }
}
/* What the Help menu adds when Folio is hosted. */
const hostedHelp = () => HOSTED ? [installEvent ? { label: 'Install Folio as an app', run: installApp } : null, { label: 'Download the single-file version', run: downloadSingleFile }] : [];

/* Files opened from the operating system ("Open with Folio"): the browser hands them over through the launch queue, maybe before
   the app has finished starting, so they wait for appReady (resolved at the end of init). Any Folio file works: a project, theme, layout or kit. */
let appReadyResolve = null;
const appReady = new Promise(res => { appReadyResolve = res; });
if ('launchQueue' in window) window.launchQueue.setConsumer(async params => {
  await appReady;
  for (const handle of params.files || []) {
    try { await importProjectFile(await handle.getFile(), handle); } catch (e) { toast('Couldn’t open that file'); }
  }
});

/* The desktop app (desktop/, Electron) hands over files the system opened with Folio ("Open with", a second launch), through the
   bridge its preload script puts on window.folioDesktop. */
const DESKTOP = !!window.folioDesktop;
if (DESKTOP) window.folioDesktop.onOpenFile(async f => {
  await appReady;
  try { await importProjectFile(new File([f.data], f.name, { type: 'application/json' })); } catch (e) { toast('Couldn’t open that file'); }
});

/* ───────────────────────── pictures sent from other programs ─────────────────────────
   Opened through the launcher (src/launcher/launch.py), Folio can receive pictures another program on this computer sends it (Studio's
   Gallery: "Send to Folio"). The launcher holds them until this window collects them, and puts a token into the page it serves; only
   a page it served knows the token, which is what lets this window ask for them. Opened any other way there is no token and none of
   this runs. The contract is in docs/STUDIO_HANDSHAKE.md. */
const LAUNCHER = (() => { const m = document.querySelector('meta[name="folio-launcher"]'); return m && m.content ? { token: m.content } : null; })();
let inboxBusy = false, inboxFailures = 0, inboxTimer = null;
let studioListening = false;   // has a program (Studio) checked for picture requests lately? Only then does Folio offer to ask
async function collectInbox() {
  if (!LAUNCHER || inboxBusy || !P || homeIsOpen()) return;   // they wait at the launcher while the start screen is up, and go into whichever project you open or make
  inboxBusy = true;
  const headers = { 'X-Folio-Token': LAUNCHER.token };
  try {
    const r = await fetch('/__folio/inbox', { headers, cache: 'no-store' });
    if (!r.ok) throw new Error('inbox ' + r.status);
    const waiting = await r.json(); inboxFailures = 0;
    const got = [], done = [];
    for (const it of waiting) {
      const b = await fetch('/__folio/inbox/' + it.id, { headers, cache: 'no-store' });
      if (!b.ok) continue;
      got.push({ file: new File([await b.blob()], it.name || 'image', { type: it.mime }), note: it.note || '', from: it.from || '', for: it.for || '' });
      done.push(it.id);
    }
    const bySender = new Map();
    for (const g of got) bySender.set(g.from, [...(bySender.get(g.from) || []), g]);
    for (const [from, list] of bySender) {
      const n = await addToTray(list, from);
      if (n) toast(`${n} ${n > 1 ? 'pictures' : 'picture'} from ${from || 'another program'} in the Images tab`);
    }
    for (const id of done) await fetch('/__folio/inbox/' + id, { method: 'DELETE', headers });   // collected: the launcher can let go of them
    // after the answers are in: is Studio listening, and which of this project's frames wait for a request that's gone (Folio was closed)?
    const st = await fetch('/__folio/requests/listening', { headers, cache: 'no-store' });
    if (st.ok) { const o = await st.json(); studioListening = !!o.listening; dropStaleRequests(o.open || []); }
  } catch (e) {
    if (++inboxFailures === 3) { clearInterval(inboxTimer); toast('The Folio launcher has stopped, so pictures from other programs can’t arrive. Your work is still saved.'); }
  } finally { inboxBusy = false; }
}
/* Asking for a picture: a frame's description and its exact size go to the launcher, where a program like Studio can pick the
   request up (GET /__folio/requests) and answer it with a picture sent `for` the request. The frame remembers the request
   (studioRequest) and shows that it's waiting; when the answer arrives, addToTray puts it straight into the frame. */
function askForPicture(el) {
  if (!LAUNCHER) return;
  const pg = page(), k = (P.dpi || 300) / 300, w = Math.round(el.w * k), hh = Math.round(el.h * k);
  const ta = h('textarea', { class: 'txt', rows: 4, 'aria-label': 'What to draw', placeholder: 'A lighthouse at night, seen from the beach, in ink' });
  ta.value = el.studioPrompt || '';
  const neg = h('textarea', { class: 'txt', rows: 2, 'aria-label': 'Leave out', placeholder: 'Optional: blurry, text, watermark' });
  neg.value = el.studioNegative || '';
  const seed = h('input', { class: 'num', type: 'number', min: -1, step: 1, 'aria-label': 'Seed', placeholder: 'random' });
  if (Number.isInteger(el.studioSeed) && el.studioSeed >= 0) seed.value = el.studioSeed;
  for (const f of [ta, neg, seed]) f.addEventListener('keydown', e => e.stopPropagation());
  return modal({ title: 'Ask Studio for a picture', body: h('div', {}, h('label', { class: 'field' }, h('span', {}, 'What to draw'), ta),
    h('label', { class: 'field' }, h('span', {}, 'Leave out (negative prompt)'), neg),
    h('label', { class: 'field' }, h('span', {}, 'Seed (blank for random)'), seed),
    h('p', { class: 'note' }, `Studio is asked for a picture the shape of this frame (${w} × ${hh} px). ${STUDIO_STEPS.join(' ').replace('the request', 'your request')} It goes straight into this frame, and you can carry on working meanwhile.`)),
    actions: [{ label: 'Cancel', value: null }, { label: 'Ask Studio', primary: true, run: async () => {
      const prompt = ta.value.trim(); if (!prompt) { toast('Say what to draw first'); return false; }
      const negative = neg.value.trim(), sd = seed.value.trim() === '' ? -1 : Math.max(-1, Math.floor(+seed.value) || 0);
      try {
        const r = await fetch('/__folio/requests', { method: 'POST', headers: { 'X-Folio-Token': LAUNCHER.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, width: w, height: hh, label: `${P.name} · ${pg.name} · ${elementLabel(el)}`, ...(negative ? { negative_prompt: negative } : {}), seed: sd }) });
        if (!r.ok) throw new Error(String(r.status));
        const { id } = await r.json();
        mutate(() => { el.studioRequest = id; el.studioPrompt = prompt; if (negative) el.studioNegative = negative; else delete el.studioNegative; if (sd >= 0) el.studioSeed = sd; else delete el.studioSeed; }, null, { rebuild: true });
        toast('Asked Studio: find it above Studio’s prompt, under Requests from Folio.');
      } catch (e) { toast('The launcher didn’t take the request. Is Folio still running from its launcher?'); return false; }
    } }] });
}
/* Frames still marked as waiting for a request the launcher no longer has (Folio or the launcher was closed since) stop waiting.
   Opened without a launcher, nothing can answer, so every one stops. Not an undo step: it's tidying, not an edit. */
function dropStaleRequests(open) {
  if (!P) return;
  const keep = new Set(open); let n = 0;
  for (const pg of P.pages) eachElement(pg, e => { if (e.type === 'image' && e.studioRequest && !keep.has(e.studioRequest)) { delete e.studioRequest; n++; } });
  if (n) { scheduleSave(); changed({ structure: true, rebuild: true }); }
  return n;
}
async function cancelPictureRequest(el) {
  const id = el.studioRequest;
  mutate(() => { delete el.studioRequest; }, null, { rebuild: true });
  if (LAUNCHER && id) try { await fetch('/__folio/requests/' + encodeURIComponent(id), { method: 'DELETE', headers: { 'X-Folio-Token': LAUNCHER.token } }); } catch (e) { }
  toast('Request taken back');
}
function startInbox() {
  if (!LAUNCHER) return;
  inboxTimer = setInterval(collectInbox, 2000);
  window.addEventListener('focus', collectInbox);
  collectInbox();
}
