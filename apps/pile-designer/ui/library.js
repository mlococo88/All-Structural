/* apps/pile-designer/ui/library.js — browser storage: autosave keys, the project library (IndexedDB), save, undo. */
const STORAGE_KEY = "micropile_lrfd_inputs_v1";
const LPILE_STORAGE_KEY = "micropile_lrfd_lpile_v1";
function loadSavedLpile() {
  try {
    const raw = window.localStorage ? window.localStorage.getItem(LPILE_STORAGE_KEY) : null;
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p && p.ok) {
      p._restored = true;
      return p;
    }
    return null;
  } catch (e) {
    return null;
  }
}

/* ============================================================
   IndexedDB project library — save/recall/overwrite/delete
============================================================ */
const IDB_NAME = "micropile_lrfd_db";
const IDB_STORE = "projects";
const IDB_VERSION = 1;
function idbOpen() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        const os = db.createObjectStore(IDB_STORE, {
          keyPath: "id"
        });
        os.createIndex("updatedAt", "updatedAt", {
          unique: false
        });
      }
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror = e => reject(e.target.error);
  });
}
async function idbPut(record) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
async function idbGetAll() {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).getAll();
    req.onsuccess = () => {
      db.close();
      resolve(req.result || []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}
async function idbDelete(id) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
/* PLIB (2026-11-02): Undo / Redo (shared/projects.js history, shared/projects-ui.js buttons and Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z).
   Display only: snapshots of the inputs I (the LPILE import, the output tab and the open modules are not steps), session only,
   nothing stored. set = setI() of the step. One step per change: recorded by the input autosave (debounced 500 ms). Opening a
   project from the library or a file starts a new history; Reset to defaults ("Reset inputs" since RSTI, 2026-11-06) is a step (it can be undone). PDPL_I mirrors the
   rendered I so the history reads the inputs outside React. */
var PDPL = null, PDPL_I = null, PDPL_SET = null, PDPL_NEW = false;
function pdPlibInit(setI, bu, br) {
  if (PDPL || !window.SharedProjects || !window.SharedProjectsUI || !bu || !br) return;
  const h = SharedProjects.history({ get: () => PDPL_I == null ? null : JSON.stringify(PDPL_I),
    set: t => { PDPL_I = JSON.parse(t); if (PDPL_SET) PDPL_SET(PDPL_I); } });
  PDPL_SET = setI;
  SharedProjectsUI.undoRedo(h, { undo: bu, redo: br });
  h.reset(); PDPL = { h };
}
/* PLIB: IndexedDB write errors as text (a full store says so) */
function pdIdbErr(e, what) {
  if (window.SharedProjects && SharedProjects.isQuota(e)) return what + " Browser storage is full. Nothing was changed. Use \u2193 Save .json to keep the project, or delete saved projects you no longer need.";
  return what + " IndexedDB refused the write (private window or blocked site data?). Nothing was changed.";
}
function newId() {
  return "p_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
}
/* STDS-P (2026-11-06): the standard save (shared/projects-ui.js projectBar; engineer-approved standard, 2026-11-05) over the IndexedDB
   project library above (engineer: keep IndexedDB; database micropile_lrfd_db, store "projects", records { id, name, inputs, lpile,
   updatedAt }: unchanged, duplicate names allowed as before). Header chip · Undo · Redo · Save (Ctrl+S) · Saved projects…; the Project
   tab's first card "Save and open"; the standard Saved projects dialog; GitHub sync (shared/github-sync.js, off until set up).
   - recs: an in-memory copy of every record, read once at start-up (idbGetAll) and changed by every write here (the shared dialog and
     the GitHub sync read lists synchronously). A write changes the copy at once and IndexedDB right after; a refused write puts the
     copy back as it was, says why (pdIdbErr) and redraws. IndexedDB blocked: the list is empty and Save says so (Export JSON works).
   - vStore (the dialog): every record is a row; the newest record of a name is listed under the name, an older one with the same name
     under "<name> (older, saved <Eastern time>)" (a list name only: nothing is stored or renamed). Save as does not make a new
     duplicate name ("Replace it" saves over the record listed under that name).
   - ghStore (the GitHub sync, cloud.store): the newest record of each name. File projects/pile-designer/<name>.json = the Export JSON
     format without its time stamp: { _type: "micropile_lrfd_project", _version: 1, inputs, lpile } (Import JSON reads it).
   - Home page: a by-name list mirror in localStorage micropile_lrfd_index_v1 = { v: 1, items: [{ id, name, updatedAt, size }] } (NEW key,
     names and times only, written after each change of the list; never read by this tool), read by shared/project-registry.js (the
     home page cannot read this IndexedDB safely: opening it from another page could create it empty). */
var PDLIB = (function () {
  const IDXK = "micropile_lrfd_index_v1";
  const H = {};   // hooks set by the app component: I(), lp(), apply(rec, merged), newProject(), exportProject(), importProject(file), reset()
  let recs = [], failed = false, cur = null, curSnap = null, pb = null;
  const clean = n => String(n == null ? "" : n).trim();
  const canon = v => window.SharedProjects && SharedProjects.canon ? SharedProjects.canon(v) : JSON.stringify(v);
  const snapOfState = (inputs, lp) => canon({ i: inputs, l: lp && lp.ok ? lp : null });
  function mergedQuiet(inputs) { const keep = LAST_LOAD_NOTES; try { return mergeSavedInputs(inputs); } finally { LAST_LOAD_NOTES = keep; } }
  function mirror() {
    let txt = null; try { txt = localStorage.getItem(IDXK); } catch (e) { return; }
    if (!recs.length && txt == null) return;   // nothing saved and no mirror yet: no key written
    const t = JSON.stringify({ v: 1, items: recs.map(r => ({ id: r.id, name: r.name, updatedAt: r.updatedAt || null, size: (() => { try { return JSON.stringify(r).length; } catch (e) { return 0; } })() })) });
    if (t !== txt) { try { localStorage.setItem(IDXK, t); } catch (e) { /* the home page list is not updated; the library itself is */ } }
  }
  const sorted = () => recs.slice().sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  function view() {
    const items = sorted(), used = new Set(items.map(r => r.name)), seen = new Set(), byV = new Map(), vOf = new Map();
    items.forEach(r => {
      let v = r.name;
      if (seen.has(r.name)) { const t = window.SharedProjects ? SharedProjects.etTime(r.updatedAt) : "", base = `${r.name} (older${t ? ", saved " + t : " copy"})`; v = base; let k = 2; while (used.has(v) || byV.has(v)) v = `${base} #${k++}`; }
      seen.add(r.name); byV.set(v, r); vOf.set(r.id, v);
    });
    return { byV, vOf };
  }
  const vItem = v => view().byV.get(v), vName = id => id ? view().vOf.get(id) || null : null;
  function redraw() { if (pb) { pb.refresh(); pb.dialog.refresh(); } }
  const BLOCKED = { ok: false, error: "storage", message: "The project library needs IndexedDB, which this browser does not allow here (private window or blocked site data?). Nothing was saved. Use Export JSON to keep the project." };
  /* put(rec) / del(id): the in-memory copy now, IndexedDB right after; a refused write restores the copy and says so */
  function put(rec, what) {
    if (failed) return BLOCKED;
    const i = recs.findIndex(r => r.id === rec.id), prev = i >= 0 ? recs[i] : null;
    if (i >= 0) recs[i] = rec; else recs.push(rec); mirror();
    Promise.resolve().then(() => idbPut(rec)).catch(e => { const j = recs.indexOf(rec); if (j >= 0) { if (prev) recs[j] = prev; else recs.splice(j, 1); } mirror(); redraw(); alert(pdIdbErr(e, what)); });
    return { ok: true };
  }
  function del(id, what) {
    if (failed) return BLOCKED;
    const i = recs.findIndex(r => r.id === id); if (i < 0) return { ok: true };
    const prev = recs[i]; recs.splice(i, 1); mirror();
    Promise.resolve().then(() => idbDelete(id)).catch(e => { if (!recs.some(r => r.id === id)) recs.push(prev); mirror(); redraw(); alert(pdIdbErr(e, what)); });
    return { ok: true };
  }
  const MISS = { ok: false, error: "missing", message: "That saved project is not in this browser any more." };
  const EXISTS = n => ({ ok: false, error: "exists", message: `A saved project named "${n}" already exists.` });
  const now = () => new Date().toISOString();
  const vStore = { key: IDXK,
    keys: () => [IDXK],
    read: () => ({ ok: !failed, error: failed ? "storage" : undefined, map: {} }),
    list: () => [...view().byV].map(([v, r]) => ({ name: v, saved: r.updatedAt || null, size: (() => { try { return JSON.stringify(r).length; } catch (e) { return 0; } })() })),
    has: v => view().byV.has(v),
    item: v => vItem(v),
    get: v => { const r = vItem(v); return r ? { inputs: r.inputs, lpile: r.lpile } : null; },
    save: v => pbSave(v),
    rename: (v, to, o) => { const { byV } = view(), r = byV.get(v); if (!r) return MISS; to = clean(to); if (!to) return { ok: false, error: "empty", message: "Enter a name." };
      if (to === v) return { ok: true, name: to };
      const t = byV.get(to); if (t && t.id !== r.id && !(o && o.replace)) return EXISTS(to);
      const w = put({ ...r, name: to }, "The project was not renamed."); if (!w.ok) return w;   // the record unchanged apart from its name (as before)
      if (t && t.id !== r.id) del(t.id, "The replaced project was not deleted.");
      return { ok: true, name: vName(r.id) }; },
    duplicate: (v, to, o) => { const { byV } = view(), r = byV.get(v); if (!r) return MISS; to = clean(to) || vStore.copyName(v);
      const t = byV.get(to); if (t && !(o && o.replace)) return EXISTS(to);
      const c = { ...JSON.parse(JSON.stringify(r)), id: newId(), name: to };   // a new id, the same inputs, LPILE import and saved time (as before)
      const w = put(c, "The project was not duplicated."); if (!w.ok) return w;
      if (t) del(t.id, "The replaced project was not deleted."); return { ok: true, name: vName(c.id) }; },
    remove: v => { const r = vItem(v); if (!r) return { ok: true }; const w = del(r.id, "The project was not deleted."); if (w.ok && cur === r.id) { cur = null; curSnap = null; } return w; },
    copyName: v => { const m = view().byV, base = (m.get(v) || { name: v }).name; let n = `${base} (copy)`, k = 2; while (m.has(n)) n = `${base} (copy ${k++})`; return n; },
    stamp: () => JSON.stringify(recs.map(r => [r.id, r.name, r.updatedAt])) };
  /* the sync's list: the newest record of each name (as the Steel Bridge app, #823) */
  const ghIds = () => { const m = new Map(); sorted().forEach(r => { if (!m.has(r.name)) m.set(r.name, r); }); return m; };
  const ghStore = { key: IDXK, read: () => ({ ok: !failed, map: {} }), list: () => [...ghIds().keys()].map(name => ({ name })),
    has: n => ghIds().has(n), item: n => ghIds().get(n),
    save: (n, q) => { const o = ghIds().get(n), rec = { id: o ? o.id : newId(), name: n, inputs: q.inputs, lpile: q.lpile && q.lpile.ok ? q.lpile : null, updatedAt: now() };
      const w = put(rec, "The project from GitHub was not saved."); return w.ok ? { ok: true, name: n } : w; },
    duplicate: (n, to) => { const r = ghIds().get(n); if (!r) return MISS; const w = put({ ...JSON.parse(JSON.stringify(r)), id: newId(), name: to }, "The project was not duplicated."); return w.ok ? { ok: true, name: to } : w; },
    stamp: vStore.stamp };
  /* pbSave(v): Save (v = the open record's list name: that record) or Save as (another name: the record listed under it after "Replace
     it", else a new record). The record's name is its list name; the title block's project name is an input, not the list name. */
  function pbSave(v) {
    const r = vItem(v), I = H.I(), lp = H.lp(), rec = { id: r ? r.id : newId(), name: r ? r.name : clean(v), inputs: I, lpile: lp && lp.ok ? lp : null, updatedAt: now() };
    const w = put(rec, "The project was not saved."); if (!w.ok) return w;
    cur = rec.id; curSnap = snapOfState(I, lp); return { ok: true, name: vName(rec.id) };
  }
  function open(v) {
    const r = vItem(v); if (!r) return false;
    const merged = mergeSavedInputs(r.inputs);   // sets LAST_LOAD_NOTES (the load notes), as the old Load did
    H.apply(r, merged); cur = r.id; curSnap = snapOfState(merged, r.lpile && r.lpile.ok ? r.lpile : null); return true;
  }
  async function start(hdr) {
    try { recs = await idbGetAll(); } catch (e) { failed = true; recs = []; }
    mirror();
    if (!window.SharedProjectsUI || !SharedProjectsUI.projectBar) return;
    const B = (t, ti) => { const b = SharedProjectsUI.button(t, ti, { sp: "pdfile" }); return b; };
    const bEx = B("Export JSON", "Save the inputs (and the LPILE import) as a .json file"), bIm = B("Import JSON", "Open a Pile Designer .json file"), bRs = B("Reset inputs", "Every input back to its default (asks first). Keeps the LPILE import and the load notes; New also clears them and starts a new project");   // RSTI (2026-11-06): was "⟲ Reset to defaults"
    const fIn = document.createElement("input"); fIn.type = "file"; fIn.accept = "application/json,.json"; fIn.hidden = true; fIn.setAttribute("data-sp", "pdfile");
    fIn.addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) { H.importProject(f); cur = null; curSnap = null; redraw(); } });
    bEx.addEventListener("click", () => H.exportProject()); bRs.addEventListener("click", () => H.reset());
    bIm.addEventListener("click", () => pb.importJSON());
    document.body.appendChild(fIn);
    pb = SharedProjectsUI.projectBar({ store: vStore, storage: (() => { try { return window.localStorage; } catch (e) { return null; } })(), label: "Pile Designer", id: "pdLibDlg", askUnsaved: "always",
      snapshot: () => snapOfState(H.I(), H.lp()),
      snapOf: v => { const r = vItem(v); if (!r) return null; if (r.id === cur && curSnap != null) return curSnap; return snapOfState(mergedQuiet(r.inputs), r.lpile && r.lpile.ok ? r.lpile : null); },
      current: () => vName(cur) || "",
      setCurrent: v => { const r = v ? vItem(v) : null; if (r && r.id !== cur) { cur = r.id; curSnap = snapOfState(H.I(), H.lp()); } else if (!v) { cur = null; curSnap = null; } },
      displayName: () => clean(H.I().projName),
      save: pbSave, open,
      newProject: () => H.newProject(),
      exportFile: () => H.exportProject(),
      importFile: () => fIn.click(),
      fileButtons: [bEx, bIm], extras: [bRs],
      header: hdr.box, chipBefore: hdr.undo, headerBefore: hdr.before, card: true,
      /* HDRS (2026-11-06, engineer: every app's header as in Spread Footing #884): the header has the chip only (no Save / Saved
         projects… buttons: they are in the "Save and open" card; Ctrl+S / Ctrl+Shift+S work from anywhere). A chip click opens the Project rail tab (the card first, then the title block), as the hidden header link #hdrProj does (PDHD, pdGoTitleBlock). */
      headerSave: false, chipClick: () => { const a = document.getElementById("hdrProj"); if (a) a.click(); }, chipHint: "the Project tab (Save and open)",
      deleted: () => { if (cur && !recs.some(r => r.id === cur)) { cur = null; curSnap = null; } },
      ghNote: v => { const r = vItem(v); return r && v !== r.name ? '<span class="spNote" data-sp="gh-cell">not synced: a newer saved project has the same name (Rename this one to sync it)</span>' : ""; },
      cloud: { tool: "pile-designer", label: "Pile Designer", space: 2, toFile: r => ({ _type: "micropile_lrfd_project", _version: 1, inputs: r.inputs, lpile: r.lpile && r.lpile.ok ? r.lpile : null }), store: ghStore,
        fromFile: j => { if (!j || typeof j !== "object" || (j._type != null && j._type !== "micropile_lrfd_project") || !j.inputs || typeof j.inputs !== "object") throw new Error("not a Pile Designer project file"); return { inputs: j.inputs, lpile: j.lpile && j.lpile.ok ? j.lpile : null }; } } });
    if (H.mountHost) pb.mount(H.mountHost());
  }
  return { H, start, mount: el => { if (pb && el) pb.mount(el); }, refresh: redraw, bar: () => pb, recs: () => recs.slice(), failed: () => failed, current: () => cur };
})();
