/* shared/project-registry.js — where each tool keeps its saved-project list (window.SharedProjectRegistry). Classic script, no DOM.
   Added 2026-11-05 (HSP: "Saved projects" on the home page tools.html; engineer request 2026-11-05).

   One small entry per tool, so a page that is not the tool (the home page) can list the tool's saved projects without running the
   tool's code. Listing only reads; it never chooses or changes a key or a stored format (CLAUDE.md §5). engine() (HSP PR 2) is the
   tool's own GitHub sync engine (shared/github-sync.js) over the same list, bookkeeping key and file text, so the home page and the
   tool agree on the status and never upload two different files for one project. Each entry
   repeats what the tool itself passes to shared/projects.js mapStore (its own key and its `time` / `sort` options) and to
   shared/projects-ui.js libraryDialog ctx.cloud (`tool`, `label`); tests/smoke/home-projects.mjs checks the home page lists what each
   tool's own Saved projects dialog lists.

   Entry: { tool    the tool's GitHub sync folder (its ctx.cloud.tool),
            label   its ctx.cloud.label,
            name    the name shown on the home page,
            href    the page to open (relative to the repository root, URL-encoded),
            key     the tool's own saved-project list key (a mapStore: one JSON object { "<project name>": item }),
            time    item -> saved time (ms or ISO) or null: the tool's own mapStore `time` option (none: no date); for a tool with
                    its own Projects dialog, the time and order that dialog shows,
            sort    the tool's mapStore `sort` option ('saved' = newest first; default by name),
            space   its ctx.cloud.space (JSON indent of the GitHub file; default 1, as shared/github-sync.js),
            toFile  its ctx.cloud.toFile(item, name) (the GitHub file = the tool's Export JSON; default: the stored item itself),
            view    (optional, GHS2 2026-11-05) storage -> a read-only by-name store for a list that is not a mapStore (the
                    Steel Bridge app: items by id); the same interface as mapStore (key, read, list, has, item), and save /
                    duplicate refuse ("open the app"): a conflict found from the home page keeps nothing and uploads nothing,
            def     (optional, BSS 2026-11-06) the file that holds the tool's ctx.cloud and key when it is not the page itself (a list
                    shared by several pages: the Bridge Suite, shared/bridge-suite-projects.js),
            sync    false: list only on the home page (the tool's file cannot be made safely outside the tool; "open the app to
                    sync"); default true: the home page may upload this tool's projects with the same file text as the tool }
   toFile is a copy of the tool's own one-line wrapper (no calculation). tests/smoke/home-sync.mjs proves, for every entry with sync,
   that after the home page uploads, the tool itself finds the GitHub file byte-identical to its own file ("synced", no upload).
   Order: the order of the cards on the home page.

   Adding a tool: one entry with the same key / time / sort / tool / label / space / toFile as the tool's own mapStore and ctx.cloud,
   and its key in tests/smoke/home-projects.mjs FOLDER (the tests then cover it). When its toFile calls the tool's own code (more than
   wrapping the stored item), give sync: false instead of a toFile.

   API: all() -> the entries; get(tool) -> one entry or null; store(entry, storage) -> SharedProjects.mapStore (projects.js loaded
   first); list(entry, storage) -> { ok, error?, items: [{ name, saved, size }] } (an unreadable list is reported, never changed);
   fileText(entry, item, name) -> the text of the GitHub file (null when the entry has sync: false);
   engine(entry, storage, fetch, o) -> SharedGitHubSync.engine for this tool (github-sync.js loaded; o: onNotice, now, device), or null
   for sync: false. It never downloads into the tool's list (fromFile refuses: "open the app"); uploads follow the tool's rules. */
(function () {
  'use strict';
  const t_ = i => i && i.t || null;   // { t, d } items (Section Property, Shear & Moment, Steel Beam, Timber)
  const TOOLS = [
    { tool: 'moving-load-generator', label: 'Moving Load Generator', name: 'Moving Load Generator', href: 'Moving%20Load%20Generator.html',
      key: 'movingLoadGen.projects.v1', time: d => d && d.savedAt || null, sort: 'saved', space: 1 },
    { tool: 'bridge-substructure-loading', label: 'Bridge Substructure Loading', name: 'Bridge Substructure Loading', href: 'Bridge%20Substructure%20Loading.html',
      key: 'subloads_projects_v1', space: 1 },
    { tool: 'asce7-load-generator', label: 'ASCE7-16 Load Generator', name: 'ASCE 7-16 Load Generator', href: 'ASCE7-16%20Load%20Generator.html',
      key: 'asce7bldg.projects', space: 2 },
    { tool: 'shear-moment-diagrams', label: 'Shear and Moment Diagrams', name: 'Shear & Moment Diagrams', href: 'Shear%20and%20Moment%20Diagrams.html',
      key: 'smd_saves_v1', time: t_, sort: 'saved', space: 1, toFile: i => i.d },
    { tool: 'stone-arch-rating', label: 'Stone Masonry Arch Load Rating', name: 'Stone Masonry Arch Load Rating', href: 'Stone%20Masonry%20Arch%20Load%20Rating.html',
      key: 'stoneArchLR.projects', time: i => i && (i.saved || i.ts) || null, space: 2 },
    { tool: 'gusset-plate-rating', label: 'Gusset Plate Rating', name: 'Gusset Plate Rating', href: 'Gusset%20Plate%20Rating.html',
      key: 'gussetRating.projects.v1', space: 2,
      // the tool: toFile: i => { const e = GPR.exportProject(i); delete e.savedAt; return e; }, exportProject(P) = { _schema: SCHEMA, version: (P.members || []).some(m => m.pattern === 'custom') ? 2 : 1, app, savedAt, data: P }
      toFile: i => ({ _schema: 'gusset-rating-project', version: (i.members || []).some(m => m.pattern === 'custom') ? 2 : 1, app: 'Gusset Plate Rating', data: i }) },
    { tool: 'abutment-calculator', label: 'Abutment Calculator', name: 'Abutment Calculator', href: 'abutment_calculator.html',
      key: 'abutcalc_v1_projects', time: i => i && i.ts || null, sort: 'saved', space: 2, toFile: i => i.state },   // its own Projects dialog: newest first by ts
    { tool: 'elastomeric-bearing', label: 'Bearing Assembly Design', name: 'Elastomeric Bearing Design', href: 'elastomeric_design_module.html',
      key: 'edm_v1_projects', time: i => i && i.ts || null, sort: 'saved', space: 2, toFile: i => i.state },   // its own Projects dialog: newest first by ts
    { tool: 'retaining-wall-designer', label: 'Retaining Wall Designer', name: 'Retaining Wall Designer', href: 'Retaining%20Wall%20Designer.html',
      key: 'retaincalcpro.projects.v1', time: i => i && i.ts || null, space: 2,
      toFile: (i, n) => ({ format: 'RetainCalcPro.project', version: 1, name: n, fields: i.fields }) },
    { tool: 'spread-footing', label: 'Shallow Foundation Design', name: 'Shallow Foundation Design', href: 'Spread%20Footing.html',
      key: 'sfd_projects' },
    { tool: 'light-pole-sign-post', label: 'Light Pole and Sign Post', name: 'Light Pole & Sign Post', href: 'Light%20Pole%20and%20Sign%20Post.html',
      key: 'lpp_projects_v1', space: 1,
      toFile: (i, n) => ({ tool: 'Light Pole and Sign Post', format: 'lpp-project', version: 1, name: n, state: i }) },
    { tool: 'base-plate-anchor', label: 'Base Plate & Anchor Designer', name: 'Base Plate & Anchor Designer', href: 'BasePlateAnchorDesigner.html',
      key: 'bpad_projects_v1', space: 2, toFile: i => Object.assign({ _bpad: 'project', _bpadVersion: 1 }, i) },
    { tool: 'steel-beam-aisc', label: 'Steel Beam Design', name: 'Steel Beam Design', href: 'Steel%20Beam%20Design%20-%20AISC%2015th.html',
      key: 'sbd_projects_v1', time: t_, sort: 'saved', space: 1, toFile: i => i.d },
    { tool: 'timber-beam-check', label: 'Timber Beam Check', name: 'Timber Beam Check', href: 'Timber%20Beam%20Check.html',
      key: 'tbc_projects_v1', time: t_, sort: 'saved', space: 2, toFile: i => i.d },
    { tool: 'section-property-calculator', label: 'Section Property Calculator', name: 'Section Property Calculator', href: 'Section%20Property%20Calculator.html',
      key: 'spc_projects_v1', time: t_, sort: 'saved', space: 2, toFile: i => i.d },
    { tool: 'concrete-beam-capacity', label: 'Concrete Beam Capacity', name: 'Beam Capacity (Concrete Beam Design Suite)', href: 'Concrete%20Beam%20Capacity.html#capacity',
      key: 'rcbeam_v2_projects', time: i => i && i.__savedAt || null, sort: 'saved', space: 2 },   // STDS (2026-11-06): the Beam Capacity tab (the file = the stored record)
    { tool: 'concrete-beam-asd', label: 'Concrete Beam ASD Rating', name: 'ASD Beam Rating (Concrete Beam Design Suite)', href: 'Concrete%20Beam%20Capacity.html#asd',
      key: 'asd_v1_projects', time: i => i && i.when || null, space: 2, toFile: i => i.data },   // STDS (2026-11-06): the ASD tab ({ when, data }; the file = data, its Export JSON)
    { tool: 'aci-rebar-development', label: 'ACI Rebar Development Length', name: 'Rebar Development & Splices (Concrete Beam Design Suite)', href: 'Concrete%20Beam%20Capacity.html#dev',
      key: 'rebar_aci_projects_v1', space: 2 },
    { tool: 'bridge-geometry', label: 'Bridge Geometry', name: 'Bridge Geometry', href: 'Bridge%20Geometry.html',
      key: 'bridgeGeomEngine.library.v1', time: i => i && i.savedAt || null, space: 2,   // its own library panel: by name, "Saved" = savedAt
      toFile: (i, n) => { const o = Object.assign({}, i, { name: n }); delete o.savedAt; return o; } },
    // Crane Pick Analyzer (apps/crane-pick, C1 2026-11-16): its mapStore over crane.projects.v1 (newest first by savedAt); toFile = its own
    // ui/project.js toFile (engine/model.js toFile without images: { format, version, project }); def: the file with its ctx.cloud
    { tool: 'crane-pick', label: 'Crane Pick Analyzer', name: 'Crane Pick Analyzer', href: 'apps/crane-pick/index.html', def: 'apps/crane-pick/ui/project.js',
      key: 'crane.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'crane-pick.project', version: 1, project: i }) },
    // Suspension Bridge Deflection Theory (SSAVE, 2026-12-19): its mapStore over susbridge.v1.projects ({ name: { savedAt, model } }, newest
    // first by savedAt); toFile = its ctx.cloud toFile, the Export JSON file { app: 'susbridge', v: SUS_VERSION (1), model }
    { tool: 'suspension-bridge', label: 'Suspension Bridge Deflection Theory', name: 'Suspension Bridge Deflection Theory', href: 'Suspension%20Bridge%20Deflection%20Theory.html',
      key: 'susbridge.v1.projects', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ app: 'susbridge', v: 1, model: i.model }) },
    // GRS-IBS Abutment Design (apps/grs-ibs, 2026-12-30): its mapStore over grsibs.projects.v1 (newest first by savedAt); toFile = its own
    // engine/model.js toFile; def: the file with its ctx.cloud
    { tool: 'grs-ibs', label: 'GRS-IBS Abutment Design', name: 'GRS-IBS Abutment Design', href: 'apps/grs-ibs/index.html', def: 'apps/grs-ibs/ui/project.js',
      key: 'grsibs.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'grs-ibs.project', version: 1, project: i }) },
    // Sheet Pile Wall Design and Soldier Pile Wall Design (apps/sheet-pile-wall, apps/soldier-pile-wall, 2026-12-31): their mapStores (newest
    // first by savedAt); toFile = shared/shoring-model.js toFile; def: the file with their ctx.cloud
    { tool: 'sheet-pile-wall', label: 'Sheet Pile Wall Design', name: 'Sheet Pile Wall Design', href: 'apps/sheet-pile-wall/index.html', def: 'shared/shoring-app.js',
      key: 'spwall.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'sheet-pile-wall.project', version: 1, project: i }) },
    { tool: 'soldier-pile-wall', label: 'Soldier Pile Wall Design', name: 'Soldier Pile Wall Design', href: 'apps/soldier-pile-wall/index.html', def: 'shared/shoring-app.js',
      key: 'soldierwall.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'soldier-pile-wall.project', version: 1, project: i }) },
    // Steel Connection Design (apps/steel-connection, 2026-12-31): its mapStore over stconn.projects.v1 (newest first by savedAt); toFile = its
    // own engine/model.js toFile; def: the file with its ctx.cloud
    { tool: 'steel-connection', label: 'Steel Connection Design', name: 'Steel Connection Design', href: 'apps/steel-connection/index.html', def: 'apps/steel-connection/ui/project.js',
      key: 'stconn.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'steel-connection.project', version: 1, project: i }) },
    // MSE Wall Design (apps/mse-wall, 2026-12-31): its mapStore over msewall.projects.v1 (newest first by savedAt); toFile = its own
    // engine/model.js toFile; def: the file with its ctx.cloud
    { tool: 'mse-wall', label: 'MSE Wall Design', name: 'MSE Wall Design', href: 'apps/mse-wall/index.html', def: 'apps/mse-wall/ui/app.js',
      key: 'msewall.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'mse-wall.project', version: 1, project: i }) },
    // Drilled Shaft Design (apps/drilled-shaft, 2027-01-01): its mapStore over drilledshaft.projects.v1 (newest first by savedAt); toFile = its own
    // engine/model.js toFile; def: the file with its ctx.cloud
    { tool: 'drilled-shaft', label: 'Drilled Shaft Design', name: 'Drilled Shaft Design', href: 'apps/drilled-shaft/index.html', def: 'apps/drilled-shaft/ui/app.js',
      key: 'drilledshaft.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'drilled-shaft.project', version: 1, project: i }) },
    // Concrete Column Design (apps/concrete-column, 2027-01-01): its mapStore over concretecolumn.projects.v1 (newest first by savedAt); toFile = its
    // own engine/model.js toFile; def: the file with its ctx.cloud
    { tool: 'concrete-column', label: 'Concrete Column Design', name: 'Concrete Column Design', href: 'apps/concrete-column/index.html', def: 'apps/concrete-column/ui/app.js',
      key: 'concretecolumn.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'concrete-column.project', version: 1, project: i }) },
    // Components and Cladding Wind (apps/cc-wind, 2027-01-02): its mapStore over ccwind.projects.v1 (newest first by savedAt); toFile = its own
    // engine/model.js toFile; def: the file with its ctx.cloud
    { tool: 'cc-wind', label: 'Components and Cladding Wind', name: 'Components and Cladding Wind', href: 'apps/cc-wind/index.html', def: 'apps/cc-wind/ui/app.js',
      key: 'ccwind.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'cc-wind.project', version: 1, project: i }) }
  ];
  /* sbd2View(storage): apps/steel-bridge's list (engine/library.js: sbd2.lib.index { schema: 'sbd2.library', items: [{ id, name, saved,
     size }] } + one key sbd2.lib.p.<id> per item, holding the Export JSON text) by name, as the app's own sync (index.html ghStore) sees
     it: each name is its newest item (by saved, the app's list order). Reads only. */
  function sbd2View(storage) {
    const IDX = 'sbd2.lib.index', PRE = 'sbd2.lib.p.';
    function idx() {
      let raw = null; try { raw = storage ? storage.getItem(IDX) : null; } catch (e) { return { ok: false, error: 'storage', items: [] }; }
      if (raw == null || raw === '') return { ok: true, items: [] };
      try { const o = JSON.parse(raw); if (o && o.schema === 'sbd2.library' && Array.isArray(o.items)) return { ok: true, items: o.items.filter(i => i && typeof i.id === 'string') }; } catch (e) { /* below */ }
      return { ok: false, error: 'unreadable', items: [] };
    }
    function byName() { const r = idx(), m = new Map();
      r.items.slice().sort((a, b) => a.saved < b.saved ? 1 : a.saved > b.saved ? -1 : 0).forEach(i => { if (!m.has(i.name)) m.set(i.name, i); });
      return { r, m }; }
    const no = () => ({ ok: false, error: 'readonly', message: 'Open Steel Bridge Design to change its saved projects.' });
    return { key: IDX,
      read: () => { const r = idx(); return r.ok ? { ok: true, map: {} } : { ok: false, error: r.error, map: {} }; },
      list: () => [...byName().m.values()].map(i => ({ name: i.name, saved: i.saved && i.saved > '1971' ? i.saved : null, size: i.size || 0 })),
      has: n => byName().m.has(n),
      item: n => { const i = byName().m.get(n); if (!i) return undefined; let t = null; try { t = storage.getItem(PRE + i.id); } catch (e) { t = null; } return t == null ? undefined : t; },
      get: () => null, save: no, duplicate: no, rename: no, remove: no };
  }
  TOOLS.unshift({ tool: 'steel-bridge-app', label: 'Steel Bridge Design', name: 'Steel Bridge Design', href: 'apps/steel-bridge/index.html',
    key: 'sbd2.lib.index', toFile: t => t, view: sbd2View });   // card order: before Moving Load Generator; its own list (items by id): the file is the stored item text (= Export JSON)
  /* psb2View(storage) (PS5-D3, 2026-11-14): apps/ps-bridge's list, the same structure as the Steel Bridge app's (its engine/library.js is an
     adapted copy: psb2.lib.index { schema: 'psb2.library', items: [{ id, name, number, saved, size }] } + one key psb2.lib.p.<id> per item,
     holding the Export JSON text), by name as the app's own sync (apps/ps-bridge/index.html ghStore) sees it: each name is its newest item.
     A copy of sbd2View above with the app's keys and name (sbd2View is unchanged). Reads only. */
  function psb2View(storage) {
    const IDX = 'psb2.lib.index', PRE = 'psb2.lib.p.';
    function idx() {
      let raw = null; try { raw = storage ? storage.getItem(IDX) : null; } catch (e) { return { ok: false, error: 'storage', items: [] }; }
      if (raw == null || raw === '') return { ok: true, items: [] };
      try { const o = JSON.parse(raw); if (o && o.schema === 'psb2.library' && Array.isArray(o.items)) return { ok: true, items: o.items.filter(i => i && typeof i.id === 'string') }; } catch (e) { /* below */ }
      return { ok: false, error: 'unreadable', items: [] };
    }
    function byName() { const r = idx(), m = new Map();
      r.items.slice().sort((a, b) => a.saved < b.saved ? 1 : a.saved > b.saved ? -1 : 0).forEach(i => { if (!m.has(i.name)) m.set(i.name, i); });
      return { r, m }; }
    const no = () => ({ ok: false, error: 'readonly', message: 'Open Prestressed Bridge Design (new app) to change its saved projects.' });
    return { key: IDX,
      read: () => { const r = idx(); return r.ok ? { ok: true, map: {} } : { ok: false, error: r.error, map: {} }; },
      list: () => [...byName().m.values()].map(i => ({ name: i.name, saved: i.saved && i.saved > '1971' ? i.saved : null, size: i.size || 0 })),
      has: n => byName().m.has(n),
      item: n => { const i = byName().m.get(n); if (!i) return undefined; let t = null; try { t = storage.getItem(PRE + i.id); } catch (e) { t = null; } return t == null ? undefined : t; },
      get: () => null, save: no, duplicate: no, rename: no, remove: no };
  }
  // card order: right after the Steel Bridge app's card. tool / label / toFile = the app's own ctx.cloud (apps/ps-bridge/index.html projectBar:
  // tool 'ps-bridge-app', label 'Prestressed Bridge Design (new app)', toFile t => t: the file is the stored item text = Export JSON)
  TOOLS.splice(TOOLS.findIndex(e => e.tool === 'steel-bridge-app') + 1, 0, { tool: 'ps-bridge-app', label: 'Prestressed Bridge Design (new app)',
    name: 'Prestressed Bridge Design (new app)', href: 'apps/ps-bridge/index.html', key: 'psb2.lib.index', toFile: t => t, view: psb2View });
  /* sbdPairView(storage) (STDS-G, 2026-11-06): Steel Bridge Design's saved projects. One project = the modules' part in
     girderdetail_projects_v1 and Preliminary sizing's part in plateline_projects_v1, under the same name (both keys and formats as
     before). By name, as the tool's own store (Steel Bridge Design.html sbdPairStore) sees them: item = { gd?: <first list's item>,
     pl?: <second list's item> } (only the parts that exist). Reads only. */
  function sbdPairView(storage) {
    const G = 'girderdetail_projects_v1', L = 'plateline_projects_v1', own = Object.prototype.hasOwnProperty;
    const raw = k => { try { return storage ? storage.getItem(k) : null; } catch (e) { return null; } };
    function one(k) {
      let t = null; try { t = storage ? storage.getItem(k) : null; } catch (e) { return { ok: false, error: 'storage', map: {} }; }
      if (t == null || t === '') return { ok: true, map: {} };
      try { const m = JSON.parse(t); if (m && typeof m === 'object' && !Array.isArray(m)) return { ok: true, map: m }; } catch (e) { /* below */ }
      return { ok: false, error: 'unreadable', map: {} };
    }
    function read() { const a = one(G), b = one(L); if (!a.ok || !b.ok) return { ok: false, error: !a.ok ? a.error : b.error, map: {} };
      const map = {}; Object.keys(a.map).forEach(n => { map[n] = { gd: a.map[n] }; }); Object.keys(b.map).forEach(n => { if (!own.call(map, n)) map[n] = {}; map[n].pl = b.map[n]; });
      return { ok: true, map }; }
    const item = n => { const m = read().map; return own.call(m, n) ? m[n] : undefined; };
    const len = v => { if (v === undefined) return 0; try { return JSON.stringify(v).length; } catch (e) { return 0; } };
    const no = () => ({ ok: false, error: 'readonly', message: 'Open Steel Bridge Design to change its saved projects.' });
    return { key: G, keys: () => [G, L], read,
      list: () => { const m = read().map; return Object.keys(m).map(name => ({ name, saved: null, size: len(m[name].gd) + len(m[name].pl) }))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })); },
      has: n => own.call(read().map, n), item, get: n => { const i = item(n); return i === undefined ? null : i; },
      save: no, duplicate: no, rename: no, remove: no, stamp: () => raw(G) + '\u0000' + raw(L) };
  }
  // card order: first (GirderDetail's card comes before the new app's). SBDA (2026-11-19): the old single-file app is archived; this entry
  // stays for its saved-project lists (unchanged keys) and opens the archived copy. toFile = the tool's own sbdPairFile (v = its SBD_V, 1;
  // tests/smoke/home-sync.mjs fails if they differ): { app, v, name, data (the modules' part, when saved), pl (Preliminary sizing's
  // part as its own file { app: 'PlateLine', v: 1, name, data }, when saved) }; a project with the modules' part only gives the GHS2 file
  TOOLS.unshift({ tool: 'steel-bridge-design', label: 'Steel Bridge Design', name: 'Steel Bridge Design (archived)', href: 'archive/Steel%20Bridge%20Design%20(archived%202026-11-19).html',
    key: 'girderdetail_projects_v1', space: 2, view: sbdPairView,
    toFile: (i, n) => { const f = { app: 'SteelBridgeDesign', v: 1, name: n }; if (i.gd !== undefined) f.data = i.gd; if (i.pl !== undefined) f.pl = { app: 'PlateLine', v: 1, name: n, data: i.pl }; return f; } });
  /* pileView(storage) (STDS-P, 2026-11-06): Pile Designer's list. Its projects are in IndexedDB (micropile_lrfd_db, which another page
     must not open: opening it before the tool has created it would make it empty); the tool writes a list of names and times to
     micropile_lrfd_index_v1 ({ v: 1, items: [{ id, name, updatedAt, size }] }) after each change, and this view reads that. By name, as
     the tool's sync sees it: each name is its newest record. Reads only; no file text (sync: false: "open the app to sync"). */
  function pileView(storage) {
    const IDX = 'micropile_lrfd_index_v1';
    function idx() {
      let raw = null; try { raw = storage ? storage.getItem(IDX) : null; } catch (e) { return { ok: false, error: 'storage', items: [] }; }
      if (raw == null || raw === '') return { ok: true, items: [] };
      try { const o = JSON.parse(raw); if (o && o.v === 1 && Array.isArray(o.items)) return { ok: true, items: o.items.filter(i => i && typeof i.id === 'string' && typeof i.name === 'string') }; } catch (e) { /* below */ }
      return { ok: false, error: 'unreadable', items: [] };
    }
    function byName() { const r = idx(), m = new Map();
      r.items.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))).forEach(i => { if (!m.has(i.name)) m.set(i.name, i); });
      return { r, m }; }
    const no = () => ({ ok: false, error: 'readonly', message: 'Open Pile Designer to change its saved projects.' });
    return { key: IDX,
      read: () => { const r = idx(); return r.ok ? { ok: true, map: {} } : { ok: false, error: r.error, map: {} }; },
      list: () => [...byName().m.values()].map(i => ({ name: i.name, saved: i.updatedAt || null, size: i.size || 0 })),
      has: n => byName().m.has(n), item: () => undefined,
      get: () => null, save: no, duplicate: no, rename: no, remove: no };
  }
  TOOLS.push({ tool: 'pile-designer', label: 'Pile Designer', name: 'Pile Designer', href: 'apps/pile-designer/index.html', def: 'apps/pile-designer/ui/library.js', key: 'micropile_lrfd_index_v1', view: pileView, sync: false, space: 2,
    toFile: r => ({ _type: 'micropile_lrfd_project', _version: 1, inputs: r.inputs, lpile: r.lpile && r.lpile.ok ? r.lpile : null }) });   // the tool's own (not used here: sync false)
  /* suiteView(storage) (BSS, 2026-11-06): the Bridge Suite's shared list (index.html, lldf.html, Prestressed Bridge Design.html; the
     bootstrap's bridgeSuite.v1.projects = { "<id>": { name, savedAt, slices, demands? } }, duplicate names allowed) by name, as the
     suite's own sync (shared/bridge-suite-projects.js ghStore) sees it: each name is its newest entry (savedAt). Reads only. */
  function suiteView(storage) {
    const KP = 'bridgeSuite.v1.projects', clean = n => String(n == null ? '' : n).trim();
    function raw() {
      let t = null; try { t = storage ? storage.getItem(KP) : null; } catch (e) { return { ok: false, error: 'storage', map: {} }; }
      if (t == null || t === '') return { ok: true, map: {} };
      try { const m = JSON.parse(t); if (m && typeof m === 'object' && !Array.isArray(m)) return { ok: true, map: m }; } catch (e) { /* below */ }
      return { ok: false, error: 'unreadable', map: {} };
    }
    function byName() { const r = raw(), m = new Map();
      Object.keys(r.map).filter(id => r.map[id] && typeof r.map[id] === 'object').map(id => r.map[id])
        .sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || ''))).forEach(e => { const n = clean(e.name) || 'Untitled'; if (!m.has(n)) m.set(n, e); });
      return { r, m }; }
    const no = () => ({ ok: false, error: 'readonly', message: 'Open the MCT generator, LL & DL Distribution or Prestressed Bridge Design to change the Bridge Suite projects.' });
    return { key: KP,
      read: () => { const r = raw(); return r.ok ? { ok: true, map: {} } : { ok: false, error: r.error, map: {} }; },
      list: () => [...byName().m].map(([n, e]) => ({ name: n, saved: e.savedAt || null, size: (() => { try { return JSON.stringify(e).length; } catch (x) { return 0; } })() })),
      has: n => byName().m.has(n),
      item: n => byName().m.get(n),
      get: () => null, save: no, duplicate: no, rename: no, remove: no };
  }
  // card order: after Steel Bridge Design. toFile = the suite's own (shared/bridge-suite-projects.js toFile; tests/smoke/home-sync.mjs fails if they differ)
  TOOLS.splice(Math.max(0, TOOLS.findIndex(e => e.tool === 'steel-bridge-app') + 1), 0, { tool: 'bridge-suite', label: 'Bridge Suite (MCT, LL & DL, Prestressed)',
    name: 'Bridge Suite (MCT generator, LL & DL, Prestressed)', href: 'index.html', def: 'shared/bridge-suite-projects.js', key: 'bridgeSuite.v1.projects', view: suiteView,
    toFile: (e, n) => ({ app: 'BridgeSuite', v: 1, name: n, savedAt: e && e.savedAt || null, slices: e && e.slices || {} }) });
  const all = () => TOOLS.slice();
  const get = tool => TOOLS.find(e => e.tool === tool) || null;
  function store(e, storage) {
    if (e.view) return e.view(storage);
    const P = window.SharedProjects; if (!P || !P.mapStore) throw new Error('project-registry: load shared/projects.js first');
    const o = {}; if (e.time) o.time = e.time; if (e.sort) o.sort = e.sort;
    return P.mapStore(storage, e.key, o);
  }
  function list(e, storage) {
    let s; try { s = store(e, storage); } catch (x) { return { ok: false, error: 'storage', items: [] }; }
    const r = s.read(); if (!r.ok) return { ok: false, error: r.error, items: [] };
    return { ok: true, items: s.list() };
  }
  /* fileText(e, item, name): exactly what shared/github-sync.js engine fileText() makes for the tool (deep copy, toFile, JSON indent) */
  function fileText(e, item, name) {
    if (e.sync === false || item === undefined) return null;
    const it = JSON.parse(JSON.stringify(item)), f = e.toFile ? e.toFile(it, name) : it;
    return typeof f === 'string' ? f : JSON.stringify(f, null, e.space == null ? 1 : e.space);
  }
  function engine(e, storage, fetchFn, o) {
    const G = window.SharedGitHubSync; if (!G || e.sync === false) return null;
    o = o || {};
    return G.engine({ tool: e.tool, label: e.label, store: store(e, storage), storage, fetch: fetchFn, toFile: e.toFile, space: e.space,
      fromFile: () => { throw new Error(`open ${e.name} to bring a GitHub version into this browser`); },
      now: o.now, device: o.device, onNotice: o.onNotice });
  }
  window.SharedProjectRegistry = { all, get, store, list, fileText, engine };
})();
