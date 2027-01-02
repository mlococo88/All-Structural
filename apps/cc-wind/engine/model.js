/* apps/cc-wind/engine/model.js — the project of the Components and Cladding Wind app: defaults, storage keys, file format (window.CWModel). Classic script, no DOM.
   Created 2027-01-02. { KEYS, SCHEMA, VERSION, FORMAT, NAME, CODE, KINDS, ROOFS, defaults, newProject, comp, normalize, toFile, fromFile, load, save, inputsText, get, set, copy }
   Storage keys (localStorage): ccwind.project.current, ccwind.projects.v1, ccwind.ui, ccwind.open, ccwind.project.unreadable. Never change them or the fields without a
   migration (CLAUDE.md §5).
   Units: ft, mph, psf, ft2, degrees. A positive pressure acts toward the surface, a negative one away from it. */
(function () {
  'use strict';
  const SCHEMA = 'ccwind.project', FORMAT = 'cc-wind.project', VERSION = 1, NAME = 'Components and Cladding Wind';
  const KEYS = { current: 'ccwind.project.current', unreadable: 'ccwind.project.unreadable', projects: 'ccwind.projects.v1', ui: 'ccwind.ui', open: 'ccwind.open' };
  const CODE = { '7-16': 'ASCE 7-16', '7-22': 'ASCE 7-22' };
  const KINDS = [['fin', 'Fin or sunshade'], ['wall', 'Wall'], ['roof', 'Roof'], ['over', 'Roof overhang'], ['can', 'Attached canopy'], ['par', 'Parapet'], ['ent', 'Other: coefficients entered']];
  const ROOFS = [['gable', 'Flat or gable'], ['hip', 'Hip'], ['mono', 'One slope (monoslope)']];
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), copy = o => JSON.parse(JSON.stringify(o));
  /* a component. am: effective wind area 'min' (10 ft2, the largest coefficients) | 'span' (span times width) | 'ent'; z: height of its top above the ground.
     fin: fm 'wall' (the wall coefficients on its two faces) | 'ent' net coefficient entered (cf); ang: angle between the fin and the wall (90: square to it); at 'v' upright | 'h' level; b projection, len length, s spacing (drawing only).
     can: an attached canopy: z the mean height of the canopy h_c, b its projection, w the width along the wall one support carries, two: it has a separate soffit, so the surfaces are worked one by one too.
     ent: cp, cn the coefficients entered; q 'h' | 'z'; gi: the internal pressure is added; src: where the coefficients come from */
  const comp = o => Object.assign({ name: '', kind: 'wall', zone: 'all', z: 30, am: 'span', L: 10, w: 5, A: 50, fm: 'wall', cf: 2.4, at: 'v', ang: 90, b: 2, len: 12, s: 6, cp: 1, cn: -1, q: 'h', gi: true, two: false, src: '' }, o || {});
  function defaults() {
    return {
      schema: SCHEMA, v: VERSION, title: { name: '', number: '', location: '', client: '', by: '', checker: '', date: '', rev: '' }, notes: '',
      ed: '7-16',                                                                         // '7-16' | '7-22'
      site: { V: 115, rc: 'II', exp: 'C', elev: 0, topo: 'none', H: 60, Lh: 300, x: 0, side: 'up' },   // wind speed (mph, strength level) for the risk category; ground elevation (ft); hill: height, distance L_h, distance from the crest (ft)
      bldg: { B: 120, L: 80, h: 45, theta: 1, roof: 'gable', ridge: 'B', he: 0, hp: 0, encl: 'enc' },   // plan sides and mean roof height (ft), roof slope (degrees), its shape, the side the ridge (or the low eave) runs along, mean eave height (ft; 0: worked), top of the parapet above the ground (0: none), enclosure
      comps: [comp({ name: 'Vertical fins', kind: 'fin', L: 4, z: 40, am: 'span', b: 2, ang: 75, len: 24 }), comp({ name: 'Wall panels', kind: 'wall', L: 10, w: 4, z: 45 })],
      crit: { Kd: 0.85, pmin: 16, red: true, asd: 0.6 }                                    // directionality factor; least pressure (psf); wall coefficients less 10 % for a roof slope of 10 degrees or less; load factor on W in allowable stress design
    };
  }
  /* merge(d, s): the default's shape with the stored values of the same kind; unknown stored fields are kept (a newer version's file) */
  function merge(d, s) {
    if (Array.isArray(d)) return Array.isArray(s) ? s : d;
    if (isObj(d)) { const o = {}; Object.keys(d).forEach(k => { o[k] = isObj(s) && s[k] !== undefined ? merge(d[k], s[k]) : d[k]; }); if (isObj(s)) Object.keys(s).forEach(k => { if (!(k in o)) o[k] = s[k]; }); return o; }
    if (typeof d === 'number') return typeof s === 'number' && isFinite(s) ? s : d;
    return typeof s === typeof d ? s : d;
  }
  const get = (P, p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), P), set = (P, p, v) => { const ks = p.split('.'), last = ks.pop(), o = ks.reduce((a, k) => a[k], P); o[last] = v; };
  /* the choices: a stored value that is not one of them goes back to the starting one */
  const ONE = { ed: ['7-16', '7-22'], 'site.rc': ['I', 'II', 'III', 'IV'], 'site.exp': ['B', 'C', 'D'], 'site.topo': ['none', 'ridge', 'escarp', 'hill'], 'site.side': ['up', 'down'], 'bldg.encl': ['enc', 'popen', 'part', 'open'], 'bldg.roof': ROOFS.map(k => k[0]), 'bldg.ridge': ['B', 'L'] };
  const ONEC = { kind: KINDS.map(k => k[0]), zone: ['all', 'in', 'edge', 'corner'], am: ['min', 'span', 'ent'], fm: ['wall', 'ent'], at: ['v', 'h'], q: ['h', 'z'] };
  const pick = (o, d, T) => Object.keys(T).forEach(k => { if (!T[k].includes(get(o, k))) set(o, k, get(d, k)); });
  function normalize(p) {
    if (!isObj(p)) throw new Error(`not a ${NAME} project`); if (p.schema && p.schema !== SCHEMA) throw new Error(`not a ${NAME} project (${p.schema})`); if (p.v > VERSION) throw new Error(`saved by a newer version of this app (format ${p.v})`);
    const d = defaults(), o = merge(d, p); pick(o, d, ONE);
    o.comps = (o.comps || []).filter(isObj).map(c => { const q = merge(comp(), c); pick(q, comp(), ONEC); return q; });
    o.schema = SCHEMA; o.v = VERSION; return o;
  }
  const toFile = p => ({ format: FORMAT, version: VERSION, project: p });
  function fromFile(f) { if (isObj(f) && f.format === FORMAT) return { project: normalize(f.project) }; if (isObj(f) && f.schema === SCHEMA) return { project: normalize(f) }; throw new Error(`not a ${NAME} project file`); }
  function load(st) {
    let raw = null; try { raw = st && st.getItem(KEYS.current); } catch (e) { raw = null; } if (!raw) return { project: defaults(), source: 'default' };
    try { return { project: normalize(JSON.parse(raw)), source: 'saved' }; } catch (e) { try { st.setItem(KEYS.unreadable, raw); } catch (x) { /* full */ } return { project: defaults(), source: 'default', unreadable: true, error: e.message }; }
  }
  const save = (st, p) => { try { st.setItem(KEYS.current, JSON.stringify(p)); return true; } catch (e) { return false; } };
  window.CWModel = { KEYS, SCHEMA, VERSION, FORMAT, NAME, CODE, KINDS, ROOFS, defaults, newProject: defaults, comp, normalize, toFile, fromFile, load, save, inputsText: p => JSON.stringify(p), get, set, copy };
})();
