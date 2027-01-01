/* apps/drilled-shaft/engine/model.js — the project of the Drilled Shaft app: defaults, storage keys, file format (window.DSModel). Classic script, no DOM.
   Created 2027-01-01. { KEYS, SCHEMA, VERSION, FORMAT, NAME, TYPES, BARS, defaults, newProject, normalize, toFile, fromFile, load, save, inputsText, get, set, copy, layer, load }
   Storage keys (localStorage): drilledshaft.project.current, drilledshaft.projects.v1, drilledshaft.ui, drilledshaft.open, drilledshaft.project.unreadable.
   Never change them or the fields without a migration (CLAUDE.md §5).
   Units: ft for lengths, pcf, ksf for soil and rock strength, ksi for concrete, steel and the rock mass modulus, kip, kip-ft; in for bars, cover and movements.
   Depths are below the ground surface. null = not entered (a default is worked, or a check stays open). */
(function () {
  'use strict';
  const SCHEMA = 'drilledshaft.project', FORMAT = 'drilled-shaft.project', VERSION = 1, NAME = 'Drilled Shaft Design';
  const KEYS = { current: 'drilledshaft.project.current', unreadable: 'drilledshaft.project.unreadable', projects: 'drilledshaft.projects.v1', ui: 'drilledshaft.ui', open: 'drilledshaft.open' };
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), copy = o => JSON.parse(JSON.stringify(o));
  const TYPES = { clay: 'Clay', sand: 'Sand', gravel: 'Gravel', igm: 'Cohesive IGM (clay shale, mudstone)', rock: 'Rock', none: 'No resistance' };
  const BARS = { 3: [0.375, 0.11], 4: [0.5, 0.2], 5: [0.625, 0.31], 6: [0.75, 0.44], 7: [0.875, 0.6], 8: [1, 0.79], 9: [1.128, 1], 10: [1.27, 1.27], 11: [1.41, 1.56], 14: [1.693, 2.25], 18: [2.257, 4] };   // diameter (in), area (in2)
  const layer = o => Object.assign({ name: '', top: 0, type: 'clay', g: 120,                                  // depth of the top (ft), total unit weight (pcf)
    su: 1.5, al: null, e50: null,                                                                            // clay: undrained shear strength (ksf); alpha and strain at half strength, null = worked
    N: 20, silty: false, phi: null, k: null, liq: false,                                                     // sand, gravel: N60; m = 0.8 instead of 0.6; friction angle (deg) and p-y modulus k (pci), null = worked; liquefies in the Extreme Event
    qu: 50, rqd: 80, open: false, side: 'smooth', tip: 'intact', gsi: 60, mi: 10, dist: 0, Em: null, krm: 0.0005 }, o || {});   // IGM, rock: unconfined strength (ksf), RQD (%), open joints, socket wall, tip, Hoek-Brown GSI, m_i, D; rock mass modulus (ksi), null = worked; Reese's k_rm
  const load = o => Object.assign({ name: '', ls: 'str', P: 0, V: 0, M: 0 }, o || {});                       // one shaft, factored, at its top: 'str' | 'svc' | 'ext'; P + down
  function defaults() {
    return {
      schema: SCHEMA, v: VERSION,
      title: { name: '', number: '', location: '', client: '', by: '', checker: '', date: '', rev: '' }, notes: '',
      geom: { el: 100, stick: 0, D: 5, L: 65, zw: 15, scour: 0, scourX: 0, skip: 5 },                          // elevation of the ground; top of the shaft above it (- below); diameter; length; water; scour for strength and service, for Extreme Event; top length of clay with no side resistance
      sock: { on: false, z: 50, D: 4.5 },                                                                    // rock socket: depth of its top, its diameter
      cas: { on: false, L: 20, k: 0.6, t: 0.5 },                                                             // permanent casing: length from the top of the shaft, factor on side resistance, wall (in)
      layers: [layer({ name: 'Silty sand', type: 'sand', g: 115, N: 9, silty: true }), layer({ name: 'Sand', top: 15, type: 'sand', g: 125, N: 27 }), layer({ name: 'Stiff clay', top: 33, type: 'clay', g: 125, su: 2.5 })],
      loads: [load({ name: 'Strength I', ls: 'str', P: 780, V: 35, M: 420 }), load({ name: 'Service I', ls: 'svc', P: 560, V: 22, M: 260 }), load({ name: 'Extreme Event I', ls: 'ext', P: 540, V: 60, M: 800 })],
      head: 'free',                                                                                          // 'free' | 'fixed' against rotation
      tip: { side: true, base: true, over: true },                                                           // what is counted: side resistance, tip resistance, side resistance of the soil above rock
      wt: 'none',                                                                                            // weight of the shaft in the factored loads: 'none' | 'net' (less the soil it replaces) | 'eff' (effective)
      drag: { on: false, P: null, S: 3, z: 30 },                                                             // drag load: permanent load (kip), settlement of the ground surface (in), depth where the ground no longer settles
      sLT: 0,                                                                                                // long-term settlement worked elsewhere (in)
      conc: { fc: 4, wc: 0.145, agg: 0.75, colD: null },                                                     // f'c (ksi), density for E_c (kcf), largest aggregate (in), column diameter (ft)
      bars: { n: 20, size: 11, fy: 60, cover: 6, two: false, z: 40, n2: 10 },                                 // cover to the longitudinal bars (in); fewer bars below a depth from the top of the shaft
      tie: { type: 'hoop', size: 5, s: 6, fy: 60, lap: false },                                              // 'hoop' | 'spiral'; spacing or pitch (in); lapped (not welded) hoops
      group: { on: false, nx: 2, ny: 2, sx: 15, sy: 15, firm: false, kind: 'auto', pm: null },                 // shafts along (nx) and across (ny) the lateral load, spacings (ft); cap in firm contact; 'auto' | 'clay' | 'sand' | 'none'; p-multiplier entered
      py: { cyclic: false },
      crit: {                                                                                                // resistance factors and limits
        cs: 0.45, ct: 0.4, ss: 0.55, st: 0.5, is: 0.6, it: 0.55, rs: 0.55, rt: 0.5,                             // compression: clay, sand, IGM, rock; side, tip
        uc: 0.35, us: 0.45, ui: 0.35, ur: 0.4, ug: 0.45, blk: 0.55, ux: 0.8, single: false,                     // uplift; group uplift; clay block; uplift in the Extreme Event; one shaft carries a whole pier (-20 %)
        gDC: 1.25, gDCm: 0.9, gDR: 1.1,                                                                      // load factors: weight of the shaft, the least value for uplift, drag load
        lat: 0.67, latX: 0.8, yP: 10, yS: 1, sMax: 1,                                                          // pushover: resistance factors, limit (% of the diameter); service: deflection of the top (in), settlement (in)
        fc: 0.75, ft: 0.9, fx: 0.9, fv: 0.9 }                                                                          // concrete: compression-controlled, tension-controlled, axial load and bending in the Extreme Event, shear
    };
  }
  /* merge(d, s): the default's shape with the stored values of the same kind; unknown stored fields are kept (a newer version's file) */
  function merge(d, s) {
    if (Array.isArray(d)) return Array.isArray(s) ? s : d;
    if (isObj(d)) { const o = {}; Object.keys(d).forEach(k => { o[k] = isObj(s) && s[k] !== undefined ? merge(d[k], s[k]) : d[k]; }); if (isObj(s)) Object.keys(s).forEach(k => { if (!(k in o)) o[k] = s[k]; }); return o; }
    const num = typeof s === 'number' && isFinite(s); if (d === null) return num ? s : null; if (typeof d === 'number') return num ? s : d; return typeof s === typeof d ? s : d;
  }
  const get = (P, p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), P), set = (P, p, v) => { const ks = p.split('.'), last = ks.pop(), o = ks.reduce((a, k) => a[k], P); o[last] = v; };
  /* the choices: a stored value that is not one of them goes back to the starting one */
  const ONE = { head: ['free', 'fixed'], wt: ['none', 'net', 'eff'], 'tie.type': ['hoop', 'spiral'], 'group.kind': ['auto', 'clay', 'sand', 'none'] }, LONE = { type: Object.keys(TYPES), side: ['smooth', 'caving'], tip: ['intact', 'jointed'] };
  function normalize(p) {
    if (!isObj(p)) throw new Error(`not a ${NAME} project`); if (p.schema && p.schema !== SCHEMA) throw new Error(`not a ${NAME} project (${p.schema})`); if (p.v > VERSION) throw new Error(`saved by a newer version of this app (format ${p.v})`);
    const d = defaults(), o = merge(d, p); if (isObj(p.geom) && p.geom.zw === null) o.geom.zw = null;   // no groundwater
    Object.keys(ONE).forEach(k => { if (!ONE[k].includes(get(o, k))) set(o, k, get(d, k)); });
    o.layers = (o.layers || []).filter(isObj).map(l => { const q = merge(layer(), l); Object.keys(LONE).forEach(k => { if (!LONE[k].includes(q[k])) q[k] = layer()[k]; }); return q; }); if (!o.layers.length) o.layers = d.layers; o.layers.sort((a, b) => a.top - b.top);
    o.loads = (o.loads || []).filter(isObj).map(l => { const q = merge(load(), l); if (!['str', 'svc', 'ext'].includes(q.ls)) q.ls = 'str'; return q; });
    if (!BARS[o.bars.size]) o.bars.size = d.bars.size; if (!BARS[o.tie.size]) o.tie.size = d.tie.size; ['n', 'n2'].forEach(k => { o.bars[k] = Math.max(0, Math.round(o.bars[k])); }); ['nx', 'ny'].forEach(k => { o.group[k] = Math.max(1, Math.round(o.group[k])); });
    o.schema = SCHEMA; o.v = VERSION; return o;
  }
  const toFile = p => ({ format: FORMAT, version: VERSION, project: p });
  function fromFile(f) { if (isObj(f) && f.format === FORMAT) return { project: normalize(f.project) }; if (isObj(f) && f.schema === SCHEMA) return { project: normalize(f) }; throw new Error(`not a ${NAME} project file`); }
  function loadFrom(st) {
    let raw = null; try { raw = st && st.getItem(KEYS.current); } catch (e) { raw = null; } if (!raw) return { project: defaults(), source: 'default' };
    try { return { project: normalize(JSON.parse(raw)), source: 'saved' }; } catch (e) { try { st.setItem(KEYS.unreadable, raw); } catch (x) { /* full */ } return { project: defaults(), source: 'default', unreadable: true, error: e.message }; }
  }
  const save = (st, p) => { try { st.setItem(KEYS.current, JSON.stringify(p)); return true; } catch (e) { return false; } };
  window.DSModel = { KEYS, SCHEMA, VERSION, FORMAT, NAME, TYPES, BARS, defaults, newProject: defaults, layer, loadRow: load, normalize, toFile, fromFile, load: loadFrom, save, inputsText: p => JSON.stringify(p), get, set, copy };
})();
