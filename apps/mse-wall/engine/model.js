/* apps/mse-wall/engine/model.js — the project of the MSE Wall app: defaults, storage keys, file format (window.MSEModel). Classic script, no DOM.
   Created 2026-12-31. { KEYS, SCHEMA, VERSION, FORMAT, defaults, newProject, normalize, toFile, fromFile, load, save, inputsText, get, set, copy, CLASS, rtype, layer }
   Storage keys (localStorage): msewall.project.current, msewall.projects.v1, msewall.ui, msewall.open, msewall.project.unreadable. Never change
   them or the fields without a migration (CLAUDE.md §5).
   Units: ft, psf, pcf, degrees, ksf, kip; in for steel, panels and blocks; mils for zinc. null = not entered (a default is worked, or a check stays open). */
(function () {
  'use strict';
  const SCHEMA = 'msewall.project', FORMAT = 'mse-wall.project', VERSION = 1, NAME = 'MSE Wall Design';
  const KEYS = { current: 'msewall.project.current', unreadable: 'msewall.project.unreadable', projects: 'msewall.projects.v1', ui: 'msewall.ui', open: 'msewall.open' };
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), copy = o => JSON.parse(JSON.stringify(o));
  /* the reinforcement classes: ext true = extensible (geosynthetic) */
  const CLASS = {
    strip: { name: 'Ribbed steel strips', one: 'strip', ext: false }, twowire: { name: 'Two-wire steel strips', one: 'two-wire strip', ext: false }, grid: { name: 'Welded wire or bar mats', one: 'mat', ext: false },
    sheet: { name: 'Geogrid or geotextile', one: 'sheet', ext: true }, geostrip: { name: 'Geosynthetic strips', one: 'strip', ext: true }
  };
  /* one size or grade of reinforcement: every type has the fields of every class (a change of class loads the types of TYPES) */
  const rtype = o => Object.assign({ name: 'Type 1',
    b: 2, t: 0.15625, D: 0.374, nL: 4, SL: 6, Dt: 0.374, St: 12, Fy: 60,                             // width of one element (in); strip thickness; wire diameter, longitudinal wires and their spacing, transverse wire diameter and spacing (in); Fy (ksi)
    Tult: 9.87, RFid: 1.1, RFcr: 2.6, RFd: 1.1, J: 57.9, Ci: 0.67, al: 0.8 }, o || {});                 // geosynthetic: kip/ft of its width, reduction factors, stiffness at 2 % strain and 1,000 hours (kip/ft), pullout Ci and alpha
  const TYPES = {
    strip: () => [rtype({ name: '2 in × 5/32 in, Grade 60', b: 2, t: 0.15625, Fy: 60 })],
    twowire: () => [rtype({ name: '2-W11', b: 2, nL: 2, SL: 2, D: 0.374, Dt: 0.374, St: 12, Fy: 65 })],
    grid: () => [rtype({ name: '4-W11 at 6 in', b: 18, nL: 4, SL: 6, D: 0.374, Dt: 0.374, St: 12, Fy: 65 })],
    sheet: () => [rtype({ name: 'Geogrid A', b: 60, Tult: 4.8, J: 23.8 }), rtype({ name: 'Geogrid B', b: 60, Tult: 9.87, J: 57.9 }), rtype({ name: 'Geogrid C', b: 60, Tult: 11.99, J: 69.6 })],
    geostrip: () => [rtype({ name: 'Polyester strip', b: 3.5, Tult: 38, RFcr: 1.6, J: 420, al: 0.8 })]
  };
  const layer = o => Object.assign({ z: 1.25, n: 2, k: 0 }, o || {});   // depth from the top of the wall (ft), elements in one module, index of the type
  /* layers at a regular spacing, from the bottom up */
  const spread = (H, s, bot, n, k) => { const o = []; for (let z = H - bot; z > 0.5 * s - 1e-9 && o.length < 60; z -= s) o.unshift(layer({ z: Math.round(z * 1000) / 1000, n, k: k || 0 })); return o; };

  /* even(layers, H): { s, bot } when the layers are evenly spaced; place(layers, H0, H1, s, bot): layers evenly spaced in a wall of height H1, each
     with the number and type of the old layer nearest to it in height above the leveling pad */
  function even(L, H) { if (L.length < 2) return null; const s = L[1].z - L[0].z; return s > 0.05 && L.every((l, i) => !i || Math.abs(l.z - L[i - 1].z - s) < 0.011) ? { s: Math.round(s * 1000) / 1000, bot: Math.round((H - L[L.length - 1].z) * 1000) / 1000 } : null; }
  const place = (L, H0, H1, s, bot) => spread(H1, s, bot, 2).map(q => { const y = H1 - q.z, o = L.reduce((a, b) => (!a || Math.abs(H0 - b.z - y) < Math.abs(H0 - a.z - y) ? b : a), null); return o ? Object.assign({}, o, { z: q.z }) : q; });

  function defaults() {
    return {
      schema: SCHEMA, v: VERSION,
      title: { name: '', number: '', location: '', client: '', by: '', checker: '', date: '', rev: '' }, notes: '',
      geom: { H: 20, L: 15, len: 200, el: 100, batter: 0, emb: 2, front: 'level', sup: false },          // design height from the top of the leveling pad; reinforcement length; length of wall; elevation of the top; batter (degrees); embedment; slope in front; supports a structure
      back: { type: 'level', beta: 20, S: 8 },                                                        // 'level' | 'broken' | 'infinite'; slope (degrees), height of the crest above the wall (ft)
      load: { q: 250, x: 0, qD: 0 },                                                                   // live surcharge (psf) from x (ft) behind the face; dead surcharge over everything (psf)
      soil: { r: { g: 125, phi: 34, Cu: null }, b: { g: 120, phi: 30, ges: null }, f: { g: 120, phi: 30, c: 0, cu: null, zw: null, local: false, rock: false, qn: null, qs: null } },   // reinforced, retained (ges: slope fill, null = as the reinforced fill), foundation: c and cu in psf, water below the base (ft), entered nominal and service bearing resistance (ksf)
      frost: 0, scour: 0,                                                                               // depths below the ground in front (ft)
      face: { type: 'panel', hp: 5, wp: 5, t: 5.5, d: 2.75, As: 0.2, fc: 4, fy: 60, z1: 1.25, z2: 2.5,       // panel: height, width (ft), thickness, depth to the vertical bars (in), bars (in2/ft), ksi, top edge to the first anchor and anchor to anchor (ft)
        hu: 8, Wu: 12, gu: 130, Phi: 1 },                                                              // block: height, depth front to back (in), unit weight with its infill (pcf); facing stiffness factor of the Stiffness Method
      rein: { cls: 'strip', steel: 'cgm', geo: 'ssm', life: 75, fill: 'std', zinc: 3.4, F0: null, F20: null, types: TYPES.strip() },   // method for steel 'cgm' | 'sm', for geosynthetics 'ssm' | 'sm'; design life (years); corrosion rates 'std' | 'high'; zinc (mils); F* from tests at the top and at 20 ft
      layers: spread(20, 2.5, 1.25, 2),
      conn: { Rn: null, a: null, lam: null, Tmax: null, RFcr: null },                                     // one connection, nominal (kip); block connection tests: intercept (kip/ft), angle (degrees), largest (kip/ft), creep factor
      eq: { on: false, PGA: 0.2, S1: 0.08, site: 'D', kh: null, PAE: null, gLL: 0.5, ya: null },             // kh, PAE (kip/ft) used if entered; ya: height of PAE, part of h (null 1/3)
      ct: { on: false, type: 'slab' },                                                                 // 'slab' barrier on a moment slab | 'post' post and beam rail
      stab: { gs: null, cs: null, method: '', dS: null },                                              // safety factors entered; differential settlement (in per 100 ft)
      crit: { EV: 1.35, EVm: 1, EH: 1.5, EHm: 0.9, ES: 1.5, ESm: 0.75, LS: 1.75, EHv: 1.5, EVsf: 1.2, LSsf: 1, LSct: 0.5,
        phiS: 1, phiB: 0.65, phiBx: 0.9, FS: null, ecc: null, phiT: null, phiTx: null, phiP: null, phiPx: 1, phiSf: 1, eps: null, phiF: 0.9, phiV: 0.9 }     // null: the value of AASHTO Table 11.5.7-1 for the class and method (engine/internal.js); FS: the safety factor of global stability, null 1.3 or 1.5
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
  const ONE = { 'geom.front': ['level', 's3', 's2', 's15'], 'back.type': ['level', 'broken', 'infinite'], 'face.type': ['panel', 'block', 'large', 'wire'], 'rein.cls': Object.keys(CLASS), 'rein.steel': ['cgm', 'sm'], 'rein.geo': ['ssm', 'sm'], 'rein.fill': ['std', 'high'], 'eq.site': ['A', 'B', 'C', 'D', 'E'], 'ct.type': ['slab', 'post'] };
  function normalize(p) {
    if (!isObj(p)) throw new Error(`not an ${NAME} project`); if (p.schema && p.schema !== SCHEMA) throw new Error(`not an ${NAME} project (${p.schema})`); if (p.v > VERSION) throw new Error(`saved by a newer version of this app (format ${p.v})`);
    const d = defaults(), o = merge(d, p); Object.keys(ONE).forEach(k => { if (!ONE[k].includes(get(o, k))) set(o, k, get(d, k)); });
    o.rein.types = (o.rein.types || []).filter(isObj).map(t => merge(rtype(), t)); if (!o.rein.types.length) o.rein.types = TYPES[o.rein.cls]();
    o.layers = (o.layers || []).filter(isObj).map(l => merge(layer(), l)); o.layers.forEach(l => { l.k = Math.max(0, Math.min(o.rein.types.length - 1, Math.round(l.k))); l.n = Math.max(1, Math.round(l.n)); }); o.layers.sort((a, b) => a.z - b.z);
    o.schema = SCHEMA; o.v = VERSION; return o;
  }
  const toFile = p => ({ format: FORMAT, version: VERSION, project: p });
  function fromFile(f) { if (isObj(f) && f.format === FORMAT) return { project: normalize(f.project) }; if (isObj(f) && f.schema === SCHEMA) return { project: normalize(f) }; throw new Error(`not an ${NAME} project file`); }
  function load(st) {
    let raw = null; try { raw = st && st.getItem(KEYS.current); } catch (e) { raw = null; } if (!raw) return { project: defaults(), source: 'default' };
    try { return { project: normalize(JSON.parse(raw)), source: 'saved' }; } catch (e) { try { st.setItem(KEYS.unreadable, raw); } catch (x) { /* full */ } return { project: defaults(), source: 'default', unreadable: true, error: e.message }; }
  }
  const save = (st, p) => { try { st.setItem(KEYS.current, JSON.stringify(p)); return true; } catch (e) { return false; } };
  window.MSEModel = { KEYS, SCHEMA, VERSION, FORMAT, NAME, CLASS, TYPES, defaults, newProject: defaults, rtype, layer, spread, even, place, normalize, toFile, fromFile, load, save, inputsText: p => JSON.stringify(p), get, set, copy };
})();
