/* shared/shoring-model.js — the project of the Sheet Pile Wall and Soldier Pile Wall apps: defaults, storage keys, file format
   (window.SharedShoringModel). Classic script, no DOM. Created 2026-12-31. of(kind) -> the model of one app, kind 'sheet' | 'soldier':
     { kind, KEYS, SCHEMA, VERSION, FORMAT, defaults, support(type), normalize, newProject, toFile, fromFile, load, save, inputsText, get, set,
       sections(P), openSection(P, i), addSection(P), dropSection(P, i) }
   Design sections: one project holds several, each with its own excavation, soil, loads, wall and supports (SEC, below); the basis, the factors and
   the title block are the project's. The fields of the open one stand at the top of the project, where every other file reads them. P.secs lists
   all of them, [{ name, d }], d the fields of one that is not open, null for the open one (P.at); [] for a project with one section.
   Storage keys (localStorage): spwall.* (Sheet Pile Wall) and soldierwall.* (Soldier Pile Wall): project.current, projects.v1, ui, open,
   project.unreadable. Never change them or the fields without a migration (CLAUDE.md §5).

   Units: ft, psf (surcharges), pcf, degrees, ksf (pressures), kip, in for steel sizes. null = not entered (a default is worked, or a check stays open). */
(function () {
  'use strict';
  const APPS = {
    sheet: { pre: 'spwall', SCHEMA: 'spwall.project', FORMAT: 'sheet-pile-wall.project', ext: 'spwall', name: 'Sheet Pile Wall Design', cloud: 'sheet-pile-wall' },
    soldier: { pre: 'soldierwall', SCHEMA: 'soldierwall.project', FORMAT: 'soldier-pile-wall.project', ext: 'soldierwall', name: 'Soldier Pile Wall Design', cloud: 'soldier-pile-wall' }
  };
  const VERSION = 1, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), copy = o => JSON.parse(JSON.stringify(o));

  /* ya, yp: movement of the wall that brings active and passive pressure (in), null: the values of shoring-springs.js ref() */
  const layer = o => Object.assign({ name: 'Sand', t: 20, kind: 'sand', g: 120, gs: 125, phi: 32, c: 0, su: 1000, da: 0, dp: 0, Ka: null, Kp: null, ya: null, yp: null }, o || {});
  const local = o => Object.assign({ type: 'strip', kind: 'LL', q: 500, x1: 5, x2: 15, Q: 2, P: 20, x: 5, y: 0, E: 80, S: 20, H1: 0 }, o || {});   // E, S, H1: a railroad track (shoring-soil.js rail)
  /* one support level: the fields of every type are kept, so a change of type and back loses nothing */
  const support = (type, o) => Object.assign({
    type: type || 'tieback', z: 6, sx: 8, wale: true, lock: null,           // lock: load at which it is locked off or preloaded, % of its service load (soil springs), null: 75 for a tieback, else 0; depth (ft), horizontal spacing of the supports (ft), on a wale (soldier piles may take one support at each pile)
    ws: { type: '2C', name: 'C12X20.7', Fy: 50, Lb: null, gap: 8 },         // wale, its webs level: '2C' two channels back to back, gap (in) clear between their webs | 'W' | 'HP'; Lb null = the support spacing
    ang: 15, tendon: { type: 'strand', n: 4, A: 0.217, fu: 270, fy: 60 }, dia: 6, tau: 15, q: null, rock: false, Lu: 15, Lb: 25,   // tieback: hole (in), ultimate bond (psi), bond per foot entered (kip/ft)
    rod: { d: 2, Fy: 50 }, h1: 3, h2: 9, x: 45, dL: 6, dg: 120, dphi: 32,  // deadman: rod root diameter (in), block from h1 to h2 (ft), its distance and length (ft), its soil
    len: 30, sec: { type: 'W', name: 'W12X65', Fy: 50 }, rang: 45, qb: 4,  // strut or raker: length (ft), section, raker angle, bearing under its block (ksf, factored or allowable)
    con: { pb: 14, pd: 14, pt: 1.5, pFy: 50, ph: 3.5, hd: 5, tr: 4.5, tie: true, st: false, pst: false, sts: 0.5, bFy: 36, bn: 2, bt: 0.5, bd: 10, bw: 0.3125, bs: 8, fc: 4 }   // connections (in, ksi; shoring-connect.js): anchor plate width, height, thickness, Fy; its hole, the nut or wedge plate, the anchor where it crosses the wale (diameters); separators between the channels; stiffeners of the wale, of the pile, their thickness; brackets: Fy, plates, thickness, height, weld leg, spacing on sheet piles (ft); f'c of the deadman
  }, o || {});

  const step = o => Object.assign({ name: 'Base slab', z: null, n: 1 }, o || {});   // one step of taking the supports out: the permanent brace set first (its name, its depth in ft; null: none), then how many of the lowest supports are removed

  const SEC = ['geom', 'soil', 'water', 'sur', 'eq', 'method', 'sup', 'rem', 'De', 'sheet', 'pile', 'vert', 'lag', 'stab'], cut = P => { const o = {}; SEC.forEach(k => { o[k] = P[k]; }); return o; };

  function defaults(kind) {
    const sheet = kind === 'sheet';
    return {
      schema: APPS[kind].SCHEMA, v: VERSION, kind,
      title: { name: '', number: '', location: '', client: '', by: '', checker: '', date: '', rev: '' }, notes: '',
      basis: 'lrfd',                       // 'lrfd' (AASHTO LRFD 10th Ed.) | 'asd' (service loads, safety factors)
      use: 'temp',                         // 'temp' | 'perm': permanent adds the section loss, the earthquake and the permanent facing
      geom: { H: 18, L: 100, el: 100, beta: 0, over: 2 },   // depth of the excavation, length of the wall, elevation of its top, slope behind (degrees), excavation below a support before it is set
      soil: { layers: [layer({ name: 'Fill, medium sand', t: 8, g: 120, gs: 125, phi: 30 }), layer({ name: 'Dense sand', t: 40, g: 125, gs: 130, phi: 34 })], ka: 'rankine', kp: 'rankine', clayMin: true, ign: 0 },
      water: { on: false, zr: 12, zf: null, flow: 'none' },
      sur: { qD: 0, qL: 250, local: [] },
      eq: { on: false, kh: 0.1, kv: 0, Kae: null },   // Kae: horizontal active coefficient with the earthquake from another analysis, null: Mononobe-Okabe
      secs: [], at: 0,                     // the design sections, and the open one (above)
      spr: { on: true, ka: 1 },            // deflection by soil springs, stage by stage (shoring-springs.js); ka: the part of the active pressure above the excavation the springs take. A project saved without this field opens with it off
      conn: true,                          // design the connections of the supports; a project saved before 2026-12-31 without this field opens with it off
      method: { one: 'free', app: 'auto', coef: 0.3, sub: null, d: 0, inc: 1.2, inc1: 1.0 },   // one support: 'free' | 'app' (apparent pressure); app: soil of the apparent diagram 'auto' | 'sand' | 'stiff' | 'soft'
      sup: [support('tieback', { z: 6, sx: sheet ? 9 : 8, ang: 20, tau: 20, ws: { type: '2C', name: 'C12X20.7', Fy: 50, Lb: null, gap: 10 } })],
      rem: [],                             // the supports taken out as the permanent structure is built: [step]
      De: 10,                              // embedment provided (ft)
      sheet: { name: 'PZC 18', S: 33.5, I: 255.5, A: 7.12, w: 24.2, h: 15.25, B: 25, tf: 0.375, tw: 0.375, Fy: 50 },
      pile: { type: 'HP', name: 'HP14X73', Fy: 50, s: 8, drilled: true, hole: 30, bMode: 'hole', arch: null, Lb: 0 },   // arch: widths of the pile that the passive resistance acts on, null: 0.08 phi, at most 3
      loss: 0.0625,                        // steel lost over the service life, each face (in), permanent walls
      vert: { PD: 0, PL: 0, e: 0, fs: null, qp: null },   // vertical load at the top (kip per pile, or per ft of sheet piles), its eccentricity towards the excavation (in); ultimate side and end resistance (ksf)
      lag: { type: 'timber', soil: '', arch: 0.67, t: 4, Fb: 1000, Fv: 180, CD: 1.25, CM: 0.85, CMv: 0.97, CFu: 1.15, Ci: 1, h: 8, d: 5, As: 0.31, fc: 4, fy: 60, tp: 0.5, S: null, Fys: 36, archP: 1,
        sd: 0.75, shd: 1.25, shef: 6, sv: 12, sg: 6, scap: 65 },   // soil: 'comp' | 'diff' | 'dang' of the FHWA thickness table, '' not chosen; type 'timber' | 'precast' | 'cip' (over timber lagging) | 'plate'; arch, archP: part of the pressure left on the timber, on the steel; panel or facing: thickness, depth of the bars (in), steel (in2/ft); plate thickness, or section modulus of a sheeting (in3/ft); studs of the facing: shank, head, embedment, spacing down the pile, gauge (in), tensile strength (ksi)
      stab: { B: null, Lx: null, gs: null, gsMethod: '', gsReq: null, heave: 1.5, pipe: 1.5 },   // width and length of the excavation (basal heave), global stability safety factor entered
      crit: { EH: 1.5, AEP: 1.35, ES: 1.5, LS: 1.75, WA: 1, phiP: 0.75, DC: 1.25, LL: 1.75,
        EHx: 1, ESx: 1, LSx: 0.5, WAx: 1, EQx: 1, phiPx: 1,
        fsP: 1.5, fsPx: 1.2,
        phiF: 0.9, phiB: 0.9, phiV: 1, phiC: 0.9, phiT: 0.8, phiTb: 0.9, phiBond: 1, phiS: 0.45, omB: 1.67, omV: 1.5, omC: 1.67, fT: 0.6, fsBond: 2, test: 1.33, tMax: 0.8, fsS: 2, defl: null, fbPerm: 'gec4', rail: true }   // fbPerm: bending of a permanent wall in allowable stress, 'gec4' 0.55 Fy | 'aisc'; rail: hold a wall beside a track to the BNSF/UPRR limits
    };
  }

  /* merge(d, s): the default's shape with the stored values of the same kind; unknown stored fields are kept (a newer version's file) */
  function merge(d, s) {
    if (Array.isArray(d)) return Array.isArray(s) ? s : d;
    if (isObj(d)) { const o = {}; Object.keys(d).forEach(k => { o[k] = isObj(s) && s[k] !== undefined ? merge(d[k], s[k]) : d[k]; }); if (isObj(s)) Object.keys(s).forEach(k => { if (!(k in o)) o[k] = s[k]; }); return o; }
    const num = typeof s === 'number' && isFinite(s); if (d === null) return num ? s : null; if (typeof d === 'number') return num ? s : d; return typeof s === typeof d ? s : d;
  }
  /* the choices: a stored value that is not one of them goes back to the starting one */
  const ONE = { basis: ['lrfd', 'asd'], use: ['temp', 'perm'], 'soil.ka': ['rankine', 'coulomb'], 'soil.kp': ['rankine', 'wall'], 'water.flow': ['none', 'seep'], 'method.one': ['free', 'app'], 'method.app': ['auto', 'sand', 'stiff', 'soft'], 'pile.type': ['HP', 'W'], 'pile.bMode': ['hole', 'flange'], 'lag.type': ['timber', 'precast', 'cip', 'plate'], 'lag.soil': ['', 'comp', 'diff', 'dang'], 'crit.fbPerm': ['gec4', 'aisc'] },
    ROW = { rem: {}, sup: { type: ['tieback', 'deadman', 'strut', 'raker'], 'ws.type': ['2C', 'W', 'HP'], 'sec.type': ['W', 'HP', 'HSS'], 'tendon.type': ['strand', 'bar', 'mild'] }, layer: { kind: ['sand', 'clay'] }, local: { type: ['strip', 'line', 'point', 'rail'], kind: ['LL', 'DL'] } };
  const pick = (o, d, L) => { Object.keys(L).forEach(p => { if (!L[p].includes(get(o, p))) set(o, p, get(d, p)); }); return o; };
  const get = (P, p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), P), set = (P, p, v) => { const ks = p.split('.'), last = ks.pop(), o = ks.reduce((a, k) => a[k], P); o[last] = v; };

  function of(kind) {
    const A = APPS[kind], KEYS = { current: `${A.pre}.project.current`, unreadable: `${A.pre}.project.unreadable`, projects: `${A.pre}.projects.v1`, ui: `${A.pre}.ui`, open: `${A.pre}.open` };
    function normalize(p) {
      if (!isObj(p)) throw new Error(`not a ${A.name} project`); if (p.schema && p.schema !== A.SCHEMA) throw new Error(`not a ${A.name} project (${p.schema})`); if (p.v > VERSION) throw new Error(`saved by a newer version of this app (format ${p.v})`);
      const d0 = defaults(kind), o = pick(merge(d0, p), d0, ONE); if (typeof p.conn !== 'boolean') o.conn = false; if (!isObj(p.spr)) o.spr.on = false; const row = (mk, k) => s => pick(merge(mk(), s), mk(), ROW[k]); o.sup = (Array.isArray(p.sup) ? p.sup : o.sup).filter(isObj).map(s => row(() => support(ROW.sup.type.includes(s.type) ? s.type : 'tieback'), 'sup')(s)); o.soil.layers = (o.soil.layers || []).filter(isObj).map(row(() => layer(), 'layer')); if (!o.soil.layers.length) o.soil.layers = [layer()];
      o.rem = (o.rem || []).filter(isObj).map(row(() => step(), 'rem')); o.sur.local = (o.sur.local || []).filter(isObj).map(row(() => local(), 'local')); o.schema = A.SCHEMA; o.v = VERSION; o.kind = kind;
      const L = (Array.isArray(p.secs) ? p.secs : []).filter(isObj), at = Number.isInteger(p.at) && L[p.at] ? p.at : 0, S = L.map((s, i) => ({ name: typeof s.name === 'string' && s.name.trim() ? s.name : `Section ${i + 1}`, on: i === at, d: i === at ? null : isObj(s.d) ? cut(normalize(Object.assign({}, p, cut(defaults(kind)), s.d, { secs: [], at: 0 }))) : 0 })).filter(s => s.d !== 0);
      o.secs = S.length > 1 ? S.map(s => ({ name: s.name, d: s.d })) : []; o.at = o.secs.length ? S.findIndex(s => s.on) : 0; return o;
    }
    /* every design section as a project of its own: [{ i, name, open, P }]; one section: itself, with no name */
    const sections = P => (P.secs.length ? P.secs.map((s, i) => ({ i, name: s.name, open: i === P.at, P: Object.assign({}, P, s.d || {}, { secs: [], at: 0 }) })) : [{ i: 0, name: '', open: true, P }]);
    function openSection(P, i) { if (!P.secs[i] || i === P.at) return; P.secs[P.at].d = copy(cut(P)); Object.assign(P, P.secs[i].d); P.secs[i].d = null; P.at = i; }
    function addSection(P) { if (!P.secs.length) { P.secs = [{ name: 'Section 1', d: null }]; P.at = 0; } let n = P.secs.length + 1; while (P.secs.some(s => s.name === `Section ${n}`)) n++; P.secs.push({ name: `Section ${n}`, d: copy(cut(P)) }); openSection(P, P.secs.length - 1); }   // a copy of the open one, then open
    function dropSection(P, i) { if (!P.secs[i]) return; if (i === P.at) openSection(P, i ? i - 1 : 1); P.secs.splice(i, 1); if (P.at > i) P.at--; if (P.secs.length < 2) { P.secs = []; P.at = 0; } }
    const toFile = p => ({ format: A.FORMAT, version: VERSION, project: p });
    function fromFile(f) { if (isObj(f) && f.format === A.FORMAT) return { project: normalize(f.project) }; if (isObj(f) && f.schema === A.SCHEMA) return { project: normalize(f) }; throw new Error(`not a ${A.name} project file`); }
    function load(st) {
      let raw = null; try { raw = st && st.getItem(KEYS.current); } catch (e) { raw = null; } if (!raw) return { project: defaults(kind), source: 'default' };
      try { return { project: normalize(JSON.parse(raw)), source: 'saved' }; } catch (e) { try { st.setItem(KEYS.unreadable, raw); } catch (x) { /* full */ } return { project: defaults(kind), source: 'default', unreadable: true, error: e.message }; }
    }
    const save = (st, p) => { try { st.setItem(KEYS.current, JSON.stringify(p)); return true; } catch (e) { return false; } };
    return { kind, KEYS, SCHEMA: A.SCHEMA, VERSION, FORMAT: A.FORMAT, name: A.name, ext: A.ext, cloud: A.cloud, defaults: () => defaults(kind), newProject: () => defaults(kind), support, layer, local, step, normalize, toFile, fromFile, load, save, inputsText: p => JSON.stringify(p), get, set, copy, sections, openSection, addSection, dropSection };
  }
  window.SharedShoringModel = { of, APPS, layer, local, support, step };
})();
