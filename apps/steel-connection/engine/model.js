/* apps/steel-connection/engine/model.js — the Steel Connection project: defaults, tables, normalize, file format, storage keys (window.SCModel). No DOM.
   Saved data (CLAUDE.md §5): localStorage keys stconn.* only.
     stconn.project.current    the open project (autosave)
     stconn.project.unreadable an autosave that could not be read (kept, never overwritten by a good one)
     stconn.projects.v1        the saved-project list { name: project } (shared/projects.js mapStore)
     stconn.ui, stconn.open    the open tabs and connection; the open project's name
   Units: in, kip, ksi; moments kip-ft in the load table; weld sizes in sixteenths of an inch. */
(function () {
  'use strict';
  const SCHEMA = 'stconn.project', VERSION = 2;   // a project is written as format 2 only when it holds an HSS joint (stamp), so an earlier copy of the app refuses it instead of opening it wrong
  const KEYS = { current: 'stconn.project.current', unreadable: 'stconn.project.unreadable', list: 'stconn.projects.v1', ui: 'stconn.ui', open: 'stconn.open' };

  const KINDS = {
    spl: { label: 'Single plate (shear tab)', short: 'Single plate', fam: 'shear' }, da: { label: 'Double angle', short: 'Double angle', fam: 'shear' }, ep: { label: 'Shear end plate', short: 'Shear end plate', fam: 'shear' },
    dwf: { label: 'Directly welded flanges', short: 'Welded flange', fam: 'moment' }, bfp: { label: 'Bolted flange plates', short: 'Flange plate', fam: 'moment' }, eep: { label: 'Extended end plate, 4 bolts', short: 'Extended end plate', fam: 'moment' },
    hb: { label: 'HSS beam butt welded to an HSS', short: 'HSS beam', fam: 'hss' }, hs: { label: 'HSS splice, end to end', short: 'HSS splice', fam: 'hss' }, ht: { label: 'HSS T, Y or cross joint', short: 'HSS T, Y, cross', fam: 'hss' }, hk: { label: 'HSS K or N joint', short: 'HSS K, N', fam: 'hss' }
  };
  const FAMS = { shear: 'Beam shear', moment: 'Beam moment', hss: 'HSS to HSS, welded' }, SUP = { cf: 'Column flange', cw: 'Column web', gw: 'Girder web' }, HSUP = { hc: 'HSS column', hg: 'HSS girder' };
  const MATS = { A992: { label: 'A992', Fy: 50, Fu: 65 }, 'A572-50': { label: 'A572 Gr. 50', Fy: 50, Fu: 65 }, A36: { label: 'A36', Fy: 36, Fu: 58 }, 'A529-50': { label: 'A529 Gr. 50', Fy: 50, Fu: 65 }, 'A572-55': { label: 'A572 Gr. 55', Fy: 55, Fu: 70 }, 'A913-65': { label: 'A913 Gr. 65', Fy: 65, Fu: 80 }, custom: { label: 'Other (enter)' } };
  /* HSS steels; nom: the design wall is the nominal wall (AISC 360-16 Section B4.2) */
  const HMATS = { 'A500-C': { label: 'A500 Gr. C', Fy: 50, Fu: 62 }, 'A500-B': { label: 'A500 Gr. B', Fy: 46, Fu: 58 }, A1085: { label: 'A1085', Fy: 50, Fu: 65, nom: true }, custom: MATS.custom };
  /* AISC 360-16 Table J3.2 (ksi), Table J3.1 (kips), Table J3.3 (in), Table J3.4 (in) */
  const BOLT = { A: { label: 'Group A (A325)', Fnt: 90, N: 54, X: 68 }, B: { label: 'Group B (A490)', Fnt: 113, N: 68, X: 84 } };
  const SIZES = [
    { d: 0.625, t: '5/8', std: 0.6875, slot: 0.875, edge: 0.875, A: 19, B: 24 }, { d: 0.75, t: '3/4', std: 0.8125, slot: 1, edge: 1, A: 28, B: 35 }, { d: 0.875, t: '7/8', std: 0.9375, slot: 1.125, edge: 1.125, A: 39, B: 49 },
    { d: 1, t: '1', std: 1.125, slot: 1.3125, edge: 1.25, A: 51, B: 64 }, { d: 1.125, t: '1 1/8', std: 1.25, slot: 1.5, edge: 1.5, A: 64, B: 80 }, { d: 1.25, t: '1 1/4', std: 1.375, slot: 1.625, edge: 1.625, A: 81, B: 102 }, { d: 1.5, t: '1 1/2', std: 1.625, slot: 1.875, edge: 1.875, A: 118, B: 148 }];
  const size = d => SIZES.find(q => Math.abs(q.d - d) < 1e-6) || SIZES[1];
  const mat = k => { const m = MATS[k] || HMATS[k]; return { mat: k, Fy: m.Fy, Fu: m.Fu }; };

  const load = (name, o) => Object.assign({ name, V: 0, N: 0, M: 0, M2: 0, Pc: 0, Vs: 0, Vh: 0, Mh: 0, T: 0, N2: 0, Po: 0, Mc: 0 }, o);
  const base = () => ({
    id: '', mark: 'C1', kind: 'spl', note: '',
    sup: Object.assign({ type: 'cf', shape: 'W14X90', top: null, drop: 0 }, mat('A992')),   // top: top of the column to the top of the beam, null = far below it; drop: top of the beam below the top of the girder
    beam: Object.assign({ shape: 'W16X50', sb: 0.5, under: 0.25, ct: 0, dct: 0, cb: 0, dcb: 0 }, mat('A992')),   // sb: setback of the beam end from the support face; under: allowance for a short beam; ct × dct, cb × dcb: copes at the top and the bottom, length × depth
    bolts: { d: 0.75, grp: 'A', thr: 'N', type: 'brg', surf: 'A', hole: 'STD', def: true, n: 4, nc: 1, s: 3, sh: 3, y1: 3 },   // y1: top of the beam to the first row; def: deformation at the holes at service load is a design consideration
    plate: Object.assign({ t: 0.25, lev: 1.25, leh: 1.5, a: 3, w: 3, b: 8.5, g: 5.5 }, mat('A572-50')),   // single plate and shear end plate: a = weld to the first bolt column; b, g = width and gage of an end plate
    ang: Object.assign({ t: 0.3125, lw: 3.5, lo: 5, web: 'bolt', out: 'bolt', gw: 2.25, go: 2.75, lev: 1.25, ww: 3, wo: 5, L: 11.5 }, mat('A572-50')),   // lw, lo: legs on the beam web and on the support; gw, go: heel to the bolts; ww, wo: welds; L: length when both sides are welded
    fp: Object.assign({ t: 0.75, b: 7, n: 4, s: 3, g: 4, a: 2, lev: 1.5, d: 0.875, weld: 'fillet', w: 6 }, mat('A572-50')),   // flange plates: n rows of 2 bolts at gage g; a: column face to the first bolts; lev: end of the plate
    epm: Object.assign({ t: 0.75, b: 8.5, g: 5.5, pfo: 1.75, pfi: 1.75, de: 1.5, d: 0.875, weld: 'cjp', wf: 6, ww: 5 }, mat('A572-50')),
    col: Object.assign({ stiff: false, bs: 4, ts: 0.5, full: true, clip: 0.75, ws: 5, ww: 4, dbl: 0, inel: false, opp: '' }, mat('A572-50')),   // stiffener pair bs × ts, doubler thickness (total), opp: beam on the other flange ('' = the same shape)
    /* HSS joints: the supporting member or chord is sup, the beam or branch is beam, a second branch is b2. turnS, turnB, turn2: the section turned on its side; far: what is on the other side of the chord ('none', 'bal' equal forces,
       'unb' other forces); ang, ang2: angles to the chord; end: branch to the end of the chord (null = far), cap: a cap plate there; side / ends: welds along / across the chord with size w, we (sixteenths) or throat E, Ee (in);
       proc: the process of a flare weld; meth: 'eff' effective lengths (K5) or 'dev' the welds develop the branch; lay: 'gap' (gap, in) or 'lap' (ov, %), over: the overlapping branch; rest: what an unbalanced force does ('Y' or 'X');
       joint: the splice weld ('pjp' E, 'cjp', 'plate' tp with fillets w) */
    hs: { turnS: false, turnB: false, turn2: false, far: 'none', ang: 90, ang2: 45, end: null, cap: false, side: 'fillet', w: 5, E: 0.25, ends: 'fillet', we: 5, Ee: 0.25, proc: 'G', meth: 'eff',
      b2: Object.assign({ shape: 'HSS4X4X1/4' }, mat('A500-C')), side2: 'fillet', w2: 4, E2: 0.1875, lay: 'gap', gap: 2, ov: 50, over: 2, rest: 'Y', joint: 'pjp', tp: 0.5 },
    loads: [load('Envelope', { V: 49.6 })]
  });
  const hm = shape => Object.assign({ shape }, mat('A500-C'));
  const K = { spl: () => ({}),
    da: () => ({ beam: { shape: 'W18X50' }, bolts: { n: 4 }, loads: [load('Envelope', { V: 75 })] }),
    ep: () => ({ sup: { type: 'gw', shape: 'W21X62' }, beam: { shape: 'W18X50', sb: 0, under: 0, ct: 4, dct: 2 }, bolts: { n: 3, y1: 3.25 }, plate: { b: 8, g: 5.5, w: 3, lev: 1.25 }, loads: [load('Envelope', { V: 60 })] }),
    dwf: () => ({ sup: { shape: 'W14X99' }, beam: { shape: 'W18X50' }, bolts: { d: 0.875, n: 3, y1: 6 }, plate: { t: 0.375, lev: 1.5, leh: 2, a: 2.5, w: 4 }, loads: [load('Envelope', { V: 42, M: 230 })] }),
    bfp: () => ({ sup: { shape: 'W14X99' }, beam: { shape: 'W18X50' }, bolts: { d: 0.875, n: 3, y1: 6 }, plate: { t: 0.375, lev: 1.5, leh: 2, a: 2.5, w: 4 }, loads: [load('Envelope', { V: 42, M: 252 })] }),
    eep: () => ({ sup: { shape: 'W14X99' }, beam: { shape: 'W18X50', sb: 0, under: 0 }, loads: [load('Envelope', { V: 42, M: 180 })] }),
    hb: () => ({ sup: Object.assign({ type: 'hc' }, hm('HSS8X8X1/2')), beam: hm('HSS8X4X3/8'), hs: { w: 6, we: 6 }, loads: [load('Envelope', { V: 20, N: 10, M: 15, Vh: 3, Mh: 4, T: 3 })] }),
    hs: () => ({ sup: Object.assign({ type: 'sp' }, hm('HSS8X6X3/8')), beam: hm('HSS8X6X3/8'), hs: { E: 0.25 }, loads: [load('Envelope', { V: 25, N: 20, M: 25, Vh: 4, Mh: 5, T: 5 })] }),
    ht: () => ({ sup: Object.assign({ type: 'ch' }, hm('HSS8X8X3/8')), beam: hm('HSS5X5X1/4'), hs: { w: 4, we: 4 }, loads: [load('Envelope', { N: 40, Po: -60 })] }),
    hk: () => ({ sup: Object.assign({ type: 'ch' }, hm('HSS8X8X3/8')), beam: hm('HSS5X5X1/4'), hs: { ang: 45, ang2: 45, w: 4, w2: 4, b2: hm('HSS5X5X1/4') }, loads: [load('Envelope', { N: 70, N2: -70, Po: -100 })] }) };

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), copy = v => JSON.parse(JSON.stringify(v));
  /* merge(d, s): the default's shape with the stored values of the same kind; unknown stored fields are kept (a newer version's file) */
  function merge(d, s) {
    if (Array.isArray(d)) return Array.isArray(s) ? copy(s) : copy(d);
    if (isObj(d)) { const o = {}; Object.keys(d).forEach(k => { o[k] = isObj(s) && s[k] !== undefined ? merge(d[k], s[k]) : (d[k] && typeof d[k] === 'object' ? copy(d[k]) : d[k]); }); if (isObj(s)) Object.keys(s).forEach(k => { if (!(k in o)) o[k] = s[k]; }); return o; }
    if (d === null) return s === undefined ? null : s;
    if (typeof d === 'number') return typeof s === 'number' && isFinite(s) ? s : d;
    return typeof s === typeof d ? s : d;
  }
  function connection(kind, o) { const c = merge(merge(base(), K[kind || 'spl']()), o || {}); c.kind = kind || 'spl'; return c; }
  /* the same connection as another type: the members, the loads, the notes and the kind of bolts stay; the plates start from that type's defaults */
  function rekind(c, kind) {
    if (c.kind === kind) return c; const o = connection(kind), was = KINDS[c.kind].fam, fam = KINDS[kind].fam; if (was === 'hss' || fam === 'hss') return rehss(c, o, was === fam); const sb = o.beam.sb, un = o.beam.under; ['id', 'mark', 'note', 'loads'].forEach(k => { o[k] = copy(c[k]); }); o.sup = copy(c.sup); o.beam = Object.assign(copy(c.beam), { sb, under: un });
    ['grp', 'thr', 'type', 'surf', 'def'].forEach(k => { o.bolts[k] = c.bolts[k]; }); if (fam === 'shear' && was === 'shear') ['d', 'n', 's', 'y1'].forEach(k => { o.bolts[k] = c.bolts[k]; }); if (fam === 'moment') { o.col = copy(c.col); if (o.sup.type !== 'cf') { o.sup.type = 'cf'; o.sup.drop = 0; } Object.assign(o.beam, { ct: 0, dct: 0, cb: 0, dcb: 0 }); }
    return o;
  }
  /* to, from or between HSS joints: between them the members, the welds and the loads stay; otherwise the members and the loads start again, because the shapes and the loads of one are not those of the other */
  function rehss(c, o, both) {
    ['id', 'mark', 'note'].forEach(k => { o[k] = copy(c[k]); }); if (!both) return o;
    const d = o.sup, a = o.hs; o.beam = copy(c.beam); o.loads = copy(c.loads); o.hs = Object.assign(copy(c.hs), { ang: a.ang, ang2: a.ang2 });
    o.sup = Object.assign(copy(o.kind === 'hs' ? c.beam : c.kind === 'hs' ? d : c.sup), { type: d.type }); return o;   // a splice joins two members of one size, so it takes the beam's
  }
  /* the copes that let the beam pass the flanges of the girder, with 1/2 in to spare along the beam, in 1/4 in steps; none for a beam at a column. The first row of bolts moves below the top cope */
  function fitCopes(c) {
    const p = window.SharedAiscW.get(c.sup.shape), s = window.SharedAiscW.get(c.beam.shape), b = c.beam, up = v => Math.ceil(v * 4 - 1e-9) / 4; Object.assign(b, { ct: 0, dct: 0, cb: 0, dcb: 0 }); if (c.sup.type !== 'gw' || !p || !s) return c;
    const cn = (p.bf - p.tw) / 2 - b.sb, bot = c.sup.drop + s.d; if (cn > 0 && c.sup.drop < p.tf) { b.ct = up(cn + 0.5); b.dct = up(p.kdes - c.sup.drop); } if (cn > 0 && b.dct > 0 && bot > p.d - p.tf && c.sup.drop < p.d) { b.cb = up(cn + 0.5); b.dcb = up(bot - (p.d - p.kdes)); }
    const lev = c.kind === 'da' ? (c.ang.web === 'weld' && c.ang.out === 'weld' ? 0 : c.ang.lev) : c.plate.lev, lo = Math.max(b.dct || s.kdes, p.kdes - c.sup.drop) + lev; if (c.bolts.y1 < lo) c.bolts.y1 = up(lo); return c;
  }
  /* a new id and mark for a connection added to the project */
  const stamp = P => { P.v = P.conns.some(c => (KINDS[c.kind] || {}).fam === 'hss') ? 2 : 1; return P; };
  function nextMark(P) { let i = P.conns.length + 1; while (P.conns.some(c => c.mark === 'C' + i || c.id === 'c' + i)) i++; return i; }
  function add(P, c) { const i = nextMark(P); c.id = 'c' + i; c.mark = 'C' + i; P.conns.push(c); stamp(P); return P.conns.length - 1; }
  function defaults() {
    const P = { schema: SCHEMA, v: 1, title: { name: '', number: '', location: '', client: '', by: '', checker: '', date: '', rev: '' }, notes: '', method: 'LRFD', conns: [] };
    add(P, connection('spl')); return P;
  }
  function normalize(p) {
    if (!isObj(p)) throw new Error('not a Steel Connection project');
    if (p.schema && p.schema !== SCHEMA) throw new Error(`not a Steel Connection project (${p.schema})`);
    if (p.v > VERSION) throw new Error(`saved by a newer version of this app (format ${p.v})`);
    const o = merge(defaults(), p); o.method = o.method === 'ASD' ? 'ASD' : 'LRFD';
    const L = Array.isArray(p.conns) ? p.conns.filter(isObj) : []; o.conns = [];
    L.forEach(c => { const q = connection(KINDS[c.kind] ? c.kind : 'spl', c); q.loads = (Array.isArray(c.loads) && c.loads.length ? c.loads : q.loads).map(l => merge(load('', {}), l)); if (!q.id || o.conns.some(x => x.id === q.id)) q.id = 'c' + (o.conns.length + 1) + 'x'; const fm = KINDS[q.kind].fam; if (fm === 'moment') q.sup.type = 'cf'; if (fm === 'hss') { const z = connection(q.kind); if (!(q.sup.type in HSUP) || q.kind !== 'hb') q.sup.type = z.sup.type; [[q.sup, z.sup], [q.beam, z.beam], [q.hs.b2, z.hs.b2]].forEach(([a, b]) => { if (!window.SharedAiscHss.find(a.shape)) Object.assign(a, { shape: b.shape, mat: b.mat, Fy: b.Fy, Fu: b.Fu }); }); } o.conns.push(q); });
    if (!o.conns.length) add(o, connection('spl'));
    o.schema = SCHEMA; return stamp(o);
  }
  const newProject = () => defaults(), toFile = p => ({ format: 'steel-connection.project', version: 1, project: stamp(p) });
  function fromFile(f) {
    if (isObj(f) && f.format === 'steel-connection.project') return { project: normalize(f.project) };
    if (isObj(f) && f.schema === SCHEMA) return { project: normalize(f) };
    throw new Error('not a Steel Connection project file');
  }
  function loadCur(st) {
    let raw = null; try { raw = st && st.getItem(KEYS.current); } catch (e) { raw = null; }
    if (!raw) return { project: defaults(), source: 'default' };
    try { return { project: normalize(JSON.parse(raw)), source: 'saved' }; }
    catch (e) { try { st.setItem(KEYS.unreadable, raw); } catch (x) { /* full */ } return { project: defaults(), source: 'default', unreadable: true, error: e.message }; }
  }
  function save(st, p) { stamp(p); try { st.setItem(KEYS.current, JSON.stringify(p)); return true; } catch (e) { return false; } }
  /* the load rows of pasted text (from a spreadsheet): tab, comma or semicolon separated; a first cell that is not a number is the name, a first row of
     headings (no number in it) is left out. cols: the fields in the table's order. -> { rows, bad: [line numbers] } */
  function parseLoads(text, cols) {
    const rows = [], bad = [], lines = String(text || '').split(/\r?\n/), num = s => { const t = s.trim().replace(/^\((.*)\)$/, '-$1').replace(/−/g, '-').replace(/(\d),(?=\d{3}(\D|$))/g, '$1'); return t === '' ? 0 : /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? +t : NaN; };
    lines.forEach((ln, i) => {
      if (!ln.trim()) return; const c = ln.split(ln.includes('\t') ? '\t' : ln.includes(';') ? ';' : ',').map(x => x.trim());
      const nm = isNaN(num(c[0])) || c[0] === '' ? c.shift() : null, v = c.slice(0, cols.length).map(num);
      if (!v.length || v.every(x => isNaN(x))) { if (rows.length || i > 1) bad.push(i + 1); return; } if (v.some(x => isNaN(x))) { bad.push(i + 1); return; }
      const o = load(nm || `Row ${rows.length + 1}`, {}); cols.forEach((k, j) => { if (j < v.length) o[k] = v[j]; }); rows.push(o);
    });
    return { rows, bad };
  }
  window.SCModel = { SCHEMA, VERSION, KEYS, KINDS, FAMS, SUP, HSUP, MATS, HMATS, matOf: k => MATS[k] || HMATS[k], stamp, BOLT, SIZES, size, load, connection, rekind, fitCopes, add, nextMark, defaults, normalize, newProject, toFile, fromFile, loadCur, save, parseLoads, copy, inputsText: p => JSON.stringify(p),
    get: (P, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), P), set: (P, path, v) => { const ks = path.split('.'), last = ks.pop(), o = ks.reduce((a, k) => a[k], P); o[last] = v; } };
})();
