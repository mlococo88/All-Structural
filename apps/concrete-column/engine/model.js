/* apps/concrete-column/engine/model.js — the project of the Concrete Column app: defaults, storage keys, file format (window.CCModel). Classic script, no DOM.
   Created 2027-01-01. { KEYS, SCHEMA, VERSION, FORMAT, NAME, BARS, CASES, defaults, newProject, normalize, toFile, fromFile, load, save, inputsText, get, set, setCode, copy, loadRow, caseRow }
   Storage keys (localStorage): concretecolumn.project.current, concretecolumn.projects.v1, concretecolumn.ui, concretecolumn.open, concretecolumn.project.unreadable.
   Never change them or the fields without a migration (CLAUDE.md §5).
   Axes: the section is b wide along x and h deep along y. M_x bends the column about the x axis (depth h), M_y about the y axis (depth b). V_y acts along h, V_x along b.
   Units: in for the section, ft for lengths, ksi, kcf, kip, kip-ft. P + in compression. End moments with the same sign bend the column in a single curve. */
(function () {
  'use strict';
  const SCHEMA = 'concretecolumn.project', FORMAT = 'concrete-column.project', VERSION = 1, NAME = 'Concrete Column Design';
  const KEYS = { current: 'concretecolumn.project.current', unreadable: 'concretecolumn.project.unreadable', projects: 'concretecolumn.projects.v1', ui: 'concretecolumn.ui', open: 'concretecolumn.open' };
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), copy = o => JSON.parse(JSON.stringify(o));
  const BARS = { 3: [0.375, 0.11], 4: [0.5, 0.2], 5: [0.625, 0.31], 6: [0.75, 0.44], 7: [0.875, 0.6], 8: [1, 0.79], 9: [1.128, 1], 10: [1.27, 1.27], 11: [1.41, 1.56], 14: [1.693, 2.25], 18: [2.257, 4] };   // diameter (in), area (in2)
  /* kinds of load case, by code: [key, name] */
  const CASES = {
    aci: [['D', 'Dead'], ['L', 'Live'], ['R', 'Roof live, snow or rain'], ['W', 'Wind'], ['E', 'Earthquake']],
    aashto: [['DC', 'DC, components'], ['DW', 'DW, wearing surface, utilities'], ['LL', 'LL, live load with IM, BR, CE'], ['W3', 'WS, wind of Strength III'], ['W5', 'WS, wind of Strength V'], ['W1', 'WS, wind of Service I'], ['WL', 'WL, wind on live load'], ['TU', 'TU, temperature'], ['EQ', 'EQ, earthquake'], ['CT', 'CT, collision']]
  };
  const ALL = CASES.aci.concat(CASES.aashto).map(c => c[0]);
  /* a factored load: end moments about x and y, top (t) and bottom (b); xs, ys: the part that comes from sidesway */
  const loadRow = o => Object.assign({ name: '', ls: 'str', P: 0, xt: 0, xb: 0, yt: 0, yb: 0, xst: 0, xsb: 0, yst: 0, ysb: 0, Vx: 0, Vy: 0, bd: 0.6 }, o || {});
  /* an unfactored load case; sway: its moments come from sidesway */
  const caseRow = o => Object.assign({ name: '', type: 'D', P: 0, xt: 0, xb: 0, yt: 0, yb: 0, Vx: 0, Vy: 0, sway: false }, o || {});
  const axis = o => Object.assign({ lu: 14, sway: false, kmode: 'k', kb: 1, ks: 2, pt: 1, pb: 1, sP: 1, sE: 1 }, o || {});   // clear length (ft); sidesway; K entered or from the stiffness ratios at the top and bottom; the braced and the unbraced K; loads and buckling loads of all the columns that sway together, over those of this one
  /* bending about one axis: he the ends held against rotation; hL height of the hinge shear (ft, 0: the clear length); bt, bb sum of the nominal strengths of the beams at the top and bottom joint; lt, lb the most the beams can deliver to each end (kip-ft); bar, hb the largest beam bar and the deepest beam (in); d displacement (in). 0: not entered */
  const seisAxis = () => ({ he: 'both', hL: 0, bt: 0, bb: 0, lt: 0, lb: 0, bar: 0, hb: 0, d: 0 });
  function defaults() {
    return {
      schema: SCHEMA, v: VERSION, title: { name: '', number: '', location: '', client: '', by: '', checker: '', date: '', rev: '' }, notes: '',
      code: 'aci',                                                                                            // 'aci' ACI 318-19 | 'aashto' AASHTO LRFD 10th Ed.
      sec: { shape: 'rect', b: 24, h: 24, D: 36 },                                                            // 'rect' | 'round'
      conc: { fc: 5, wc: 0.145, agg: 0.75 },                                                                  // f'c (ksi), density (kcf), largest aggregate (in)
      bars: { nb: 4, nh: 4, n: 12, size: 9, fy: 60 },                                                         // bars in each face along b and along h, corners in both; bars of a round column
      tie: { type: 'tie', size: 4, s: 10, fy: 60, cover: 1.5, lh: 4, lb: 4 },                                 // 'tie' | 'spiral'; spacing or pitch (in); clear cover on it; legs parallel to h and to b
      slen: { on: true, x: axis(), y: axis(), bds: 0 },                                                       // on: moments are magnified; off: the moments entered come from a second-order analysis
      lmode: 'fac',                                                                                           // 'fac' factored loads | 'case' load cases and the combinations of the code
      loads: [loadRow({ name: '1.2D + 1.6L', P: 850, xt: 110, xb: 90, yt: 40, yb: 30, Vx: 5, Vy: 14 }), loadRow({ name: '1.2D + 1.0W + 1.0L', P: 700, xt: 220, xb: -240, yt: 40, yb: 30, Vx: 5, Vy: 33, bd: 0.5 }), loadRow({ name: '0.9D + 1.0W', P: 380, xt: 190, xb: -215, yt: 20, yb: 15, Vx: 3, Vy: 29, bd: 0.7 })],
      cases: [caseRow({ name: 'Dead', type: 'D', P: 420, xt: 50, xb: 42, yt: 20, yb: 15, Vx: 3, Vy: 7 }), caseRow({ name: 'Live', type: 'L', P: 215, xt: 32, xb: 25, yt: 10, yb: 8, Vx: 1, Vy: 4 }), caseRow({ name: 'Wind', type: 'W', P: 25, xt: 150, xb: -170, Vy: 23, sway: true })],
      cmb: { fL: 1, gEQ: 0.5 },                                                                               // live load factor with wind or earthquake (ACI 5.3.3); live load in Extreme Event I
      /* ACI 'omf' | 'imf' | 'smf' frames, 'grav' outside the seismic system; AASHTO 'z1' | 'z2' | 'z34'; s: spacing in the end regions (in); vk: design shear from the moment strength of the ends ('hinge') or as entered ('ent');
         ok: gravity column whose moments and shears under the design displacement are within its strength; disc, pe, om: under a discontinued wall, its axial load from the earthquake (kip), with overstrength; nt, nb: columns that meet at the top and bottom joints */
      seis: { on: false, aci: 'smf', aashto: 'z34', s: 4, vk: 'hinge', ok: false, disc: false, pe: 0, om: false, nt: 2, nb: 2, x: seisAxis(), y: seisAxis() },
      join: { kind: 'none', at: 'mid', coat: false, top: 'hook', bot: 'hook', lt: 0, lb: 0 },                 // splices 'none' | 'lap' | 'mech', in the middle or at the bottom; epoxy coating; ends of the bars 'hook' | 'str', and the lengths provided into the members above and below (in; 0: only the length needed is worked)
      crit: {
        aci: { fc: 0.65, fs: 0.75, ft: 0.9, fv: 0.75, cover: 1.5, rmax: 0.08 },                                // phi: ties, spirals, tension-controlled, shear; least cover on the ties (in); most longitudinal steel
        aashto: { fc: 0.75, ft: 0.9, fv: 0.9, fx: 0.9, fk: 0.75, cover: 2, rmax: 0.08, ge: 0.75 }               // phi: compression, tension, shear, Extreme Event; stiffness reduction; cover; exposure factor for crack control
      }
    };
  }
  /* merge(d, s): the default's shape with the stored values of the same kind; unknown stored fields are kept (a newer version's file) */
  function merge(d, s) {
    if (Array.isArray(d)) return Array.isArray(s) ? s : d;
    if (isObj(d)) { const o = {}; Object.keys(d).forEach(k => { o[k] = isObj(s) && s[k] !== undefined ? merge(d[k], s[k]) : d[k]; }); if (isObj(s)) Object.keys(s).forEach(k => { if (!(k in o)) o[k] = s[k]; }); return o; }
    const num = typeof s === 'number' && isFinite(s); if (d === null) return num ? s : null; if (typeof d === 'number') return num ? s : d; return typeof s === typeof d ? s : d;
  }
  const get = (P, p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), P), set = (P, p, v) => { const ks = p.split('.'), last = ks.pop(), o = ks.reduce((a, k) => a[k], P); o[last] = v; };
  /* the other code: its load cases keep their numbers, and take the kind of the new code that is the same load. A kind without one stays, and is not used */
  const SAME = { aashto: { D: 'DC', L: 'LL', W: 'W3', E: 'EQ' }, aci: { DC: 'D', DW: 'D', LL: 'L', W3: 'W', EQ: 'E' } };
  function setCode(P, code) { P.code = code; P.cases.forEach(c => { c.type = SAME[code][c.type] || c.type; }); }
  /* the choices: a stored value that is not one of them goes back to the starting one */
  const ONE = { code: ['aci', 'aashto'], 'sec.shape': ['rect', 'round'], 'tie.type': ['tie', 'spiral'], lmode: ['fac', 'case'], 'slen.x.kmode': ['k', 'psi'], 'slen.y.kmode': ['k', 'psi'], 'seis.aci': ['omf', 'imf', 'smf', 'grav'], 'seis.aashto': ['z1', 'z2', 'z34'], 'seis.vk': ['hinge', 'ent'], 'seis.x.he': ['both', 'top', 'bot'], 'seis.y.he': ['both', 'top', 'bot'], 'seis.nt': [1, 2], 'seis.nb': [1, 2], 'join.kind': ['none', 'lap', 'mech'], 'join.at': ['mid', 'bot'], 'join.top': ['hook', 'str'], 'join.bot': ['hook', 'str'] };
  function normalize(p) {
    if (!isObj(p)) throw new Error(`not a ${NAME} project`); if (p.schema && p.schema !== SCHEMA) throw new Error(`not a ${NAME} project (${p.schema})`); if (p.v > VERSION) throw new Error(`saved by a newer version of this app (format ${p.v})`);
    const d = defaults(), o = merge(d, p); Object.keys(ONE).forEach(k => { if (!ONE[k].includes(get(o, k))) set(o, k, get(d, k)); });
    o.loads = (o.loads || []).filter(isObj).map(l => { const q = merge(loadRow(), l); if (!['str', 'svc', 'ext', 'ex2'].includes(q.ls)) q.ls = 'str'; return q; }); o.cases = (o.cases || []).filter(isObj).map(l => { const q = merge(caseRow(), l); if (!ALL.includes(q.type)) q.type = 'D'; return q; });
    if (!BARS[o.bars.size]) o.bars.size = d.bars.size; if (!BARS[o.tie.size]) o.tie.size = d.tie.size; ['nb', 'nh', 'n'].forEach(k => { o.bars[k] = Math.max(0, Math.round(o.bars[k])); }); ['lh', 'lb'].forEach(k => { o.tie[k] = Math.max(2, Math.round(o.tie[k])); });
    if (o.sec.shape === 'rect' && o.tie.type === 'spiral') o.tie.type = 'tie'; o.schema = SCHEMA; o.v = VERSION; return o;   // a spiral is for a round column
  }
  const toFile = p => ({ format: FORMAT, version: VERSION, project: p });
  function fromFile(f) { if (isObj(f) && f.format === FORMAT) return { project: normalize(f.project) }; if (isObj(f) && f.schema === SCHEMA) return { project: normalize(f) }; throw new Error(`not a ${NAME} project file`); }
  function loadFrom(st) {
    let raw = null; try { raw = st && st.getItem(KEYS.current); } catch (e) { raw = null; } if (!raw) return { project: defaults(), source: 'default' };
    try { return { project: normalize(JSON.parse(raw)), source: 'saved' }; } catch (e) { try { st.setItem(KEYS.unreadable, raw); } catch (x) { /* full */ } return { project: defaults(), source: 'default', unreadable: true, error: e.message }; }
  }
  const save = (st, p) => { try { st.setItem(KEYS.current, JSON.stringify(p)); return true; } catch (e) { return false; } };
  window.CCModel = { KEYS, SCHEMA, VERSION, FORMAT, NAME, BARS, CASES, defaults, newProject: defaults, loadRow, caseRow, normalize, toFile, fromFile, load: loadFrom, save, inputsText: p => JSON.stringify(p), get, set, setCode, copy };
})();
