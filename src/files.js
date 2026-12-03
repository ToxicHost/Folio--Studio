/* ───────────────────────── project files on disk ─────────────────────────
   Chrome and Edge can write straight to a file the user chooses (File System Access).
   Elsewhere, Save falls back to downloading a copy. Browser storage stays as a cache. */
const FILE_FORMAT = 'FOLIO-1';
const FS_OK = typeof window.showSaveFilePicker === 'function';
const fileHandles = new Map();            // projectId → FileSystemFileHandle
const FILE = { dirty: false, timer: null, busy: false, lastError: null };
const FILE_TYPES = [{ description: 'Folio project', accept: { 'application/json': ['.json'] } }];

async function loadHandles() {
  if (!DB.ok || !FS_OK) return;
  try { for (const r of (await idbGetAll('handles')) || []) if (r.handle) fileHandles.set(r.id, r.handle); } catch (e) { }
}
async function projectFileBlob(p = P) {
  const list = [];
  for (const id of referencedAssets(p)) {
    const a = assets.get(id); if (!a) continue;
    a.b64 = a.b64 || await blobToB64(a.blob);
    list.push({ id: a.id, kind: a.kind, mime: a.mime, name: a.name, w: a.w, h: a.h, family: a.family, style: a.style, weight: a.weight, data: a.b64 });
  }
  const pj = serializeProject(p); delete pj.versions;   // saved versions stay on this computer: a project file is the project as it is
  const out = { format: FILE_FORMAT, app: 'Folio page studio', savedAt: new Date().toISOString(), project: pj, assets: list };
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}
async function writeHandle(hnd) {
  const w = await hnd.createWritable();
  await w.write(await projectFileBlob());
  await w.close();
}
async function ensurePermission(hnd, ask) {
  const o = { mode: 'readwrite' };
  if ((await hnd.queryPermission(o)) === 'granted') return true;
  if (!ask) return false;
  return (await hnd.requestPermission(o)) === 'granted';
}
async function saveToFile(as = false) {
  await saveNow();
  if (!FS_OK) { await downloadProjectFile(); return; }
  let hnd = !as && fileHandles.get(P.id);
  try {
    if (!hnd) {
      hnd = await window.showSaveFilePicker({ suggestedName: safeName(P.name) + '.folio.json', types: FILE_TYPES });
      fileHandles.set(P.id, hnd);
      idbPut('handles', { id: P.id, handle: hnd }).catch(() => { });
    }
    if (!(await ensurePermission(hnd, true))) { toast('Folio needs permission to write that file'); return; }
    FILE.busy = true; updateSaveState('Saving to file…');
    await writeHandle(hnd);
    FILE.dirty = false; FILE.lastError = null;
    P.fileName = hnd.name; saveNow();
    toast(`Saved to ${hnd.name}`);
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    FILE.lastError = e; toast('Couldn’t save the file: ' + (e.message || e));
  } finally { FILE.busy = false; updateSaveState(); }
}
function markFileDirty() {
  if (!fileHandles.has(P.id)) return;
  FILE.dirty = true;
  clearTimeout(FILE.timer);
  FILE.timer = setTimeout(autoSaveFile, 4000);
}
async function autoSaveFile() {
  const hnd = fileHandles.get(P.id);
  if (!hnd || !FILE.dirty || FILE.busy) return;
  try {
    if (!(await ensurePermission(hnd, false))) { updateSaveState(); return; }
    FILE.busy = true; updateSaveState('Saving to file…');
    await writeHandle(hnd);
    FILE.dirty = false; FILE.lastError = null;
  } catch (e) { FILE.lastError = e; }
  finally { FILE.busy = false; updateSaveState(); }
}
function updateSaveState(override) {
  const el = $('saveState'); if (!el || !P) return;
  const hnd = fileHandles.get(P.id);
  let text, title, bad = false;
  if (override) text = override;
  else if (!DB.ok && !hnd) { text = 'Not saved — press Ctrl+S'; bad = true; }
  else if (hnd && FILE.lastError) { text = 'File save failed — press Ctrl+S'; bad = true; }
  else if (hnd && FILE.dirty) { text = 'Unsaved changes'; title = `Autosaves to ${hnd.name} shortly. Press Ctrl+S to save now.`; }
  else if (hnd) { text = 'Saved to ' + hnd.name; title = 'Saved to your file and in this browser.'; }
  else { text = 'Saved in browser'; title = FS_OK ? 'Kept in this browser only. Press Ctrl+S to save it as a file on your computer.' : 'Kept in this browser only. Use Download a copy to keep a file.'; }
  el.textContent = text; el.title = title || ''; el.classList.toggle('bad', bad);
}
async function openFromFile() {
  if (!FS_OK) { $('fileProject').value = ''; $('fileProject').click(); return; }
  try {
    const [hnd] = await window.showOpenFilePicker({ types: FILE_TYPES, multiple: false });
    await importProjectFile(await hnd.getFile(), hnd);
  } catch (e) { if (!e || e.name !== 'AbortError') toast('Couldn’t open that file'); }
}
async function requestPersistence() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch (e) { return null; }
}
