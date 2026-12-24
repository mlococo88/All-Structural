// Pile Designer.html, calculation review of 2026-12-24 (fixlog/Pile Designer.md): one hand or limit case for each change.
// The page's main script runs in a vm context as in pile-group-uplift.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT, loadShared } from './harness.mjs';

const FILE = path.join(ROOT, 'Pile Designer.html');
const NAMES = ['computeAll', 'computeCapDist', 'computeCapDistAt', 'caseLoadList', 'stemTopZ', 'pdFrameMoments', 'pdFrameOn', 'pdCapNote', 'pupUpliftRow', 'iabNonlinearSolve', 'iabLayeredSoilAt', 'IAB_SECTIONS',
  'MASSDOT_IAB', 'pyGeorgiadis', 'pyMatchedLfOf', 'pyVmaxOf', 'pmRowSummary', 'DEFAULT_INPUTS', 'pdUni', 'pdRaw', 'PD_SUB_RE', 'pdPmEnv', 'pdCapOff', 'pdrPM', 'hpInteract', 'PHI_PRESETS', 'EXTREME_PHI'];
function loadPage() {
  const lines = fs.readFileSync(FILE, 'utf8').split('\n');
  let a = -1;
  for (let j = 0; j < lines.length - 1; j++) if (lines[j].trim() === 'const {' && lines[j + 1].trim() === 'useState,') { a = j; break; }
  assert.ok(a > 0, 'main script found');
  let b = a; while (!/^\s*<\/script>/.test(lines[b])) b++;
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? (() => '') : any(), apply: () => any(), construct: () => any() });
  const store = {};
  const React = new Proxy({ useState: v => [typeof v === 'function' ? v() : v, () => {}], useEffect() {}, useLayoutEffect() {}, useRef: v => ({ current: v }),
    useMemo: f => f(), useCallback: f => f, useReducer: (r, v) => [v, () => {}], createElement: () => null, Fragment: 'F', forwardRef: f => f, memo: f => f,
    createContext: v => ({ Provider: 'P', _v: v }), useContext: c => c && c._v }, { get: (t, k) => k in t ? t[k] : any() });
  const ctx = loadShared('steps.js');
  Object.assign(ctx, { setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, React, ReactDOM: any(), THREE: any(), Plotly: any(),
    document: any(), navigator: { userAgent: '' }, addEventListener() {}, removeEventListener() {}, location: { href: 'file:///x', search: '', hash: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
  vm.runInContext(lines.slice(a, b).join('\n') + `\n;globalThis.__pd = { ${NAMES.join(', ')}, setFrame: f => { PD_FRAME = f; } };`, ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage(), D = P.DEFAULT_INPUTS;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const run = (o, opts) => P.computeAll(JSON.parse(JSON.stringify({ ...D, loadCases: [], ...o })), opts);
// HP12x53-like section used below
const HP = { pileType: 'hpile', hpD: 11.8, hpBf: 12, hpTf: 0.435, hpTw: 0.435, hpAxis: 'strong', solverFree: 0, solverLembed: 40 };

test('PDIG: one sand typed as 4 layers gives the same integral-pile moment as 1 layer (HP10x57, 0.5 in, 150 kip)', () => {
  const s = P.IAB_SECTIONS.HP10X57, ly = t => ({ topDepth: t, type: 'sand', gamma: 120, phi: 34, k: 90 });
  const M = L => { const b = P.iabLayeredSoilAt({ soilLayers: L }, s.d, 0), r = P.iabNonlinearSolve({ sect: s, soil: P.MASSDOT_IAB.soils[0], deltaT_in: 0.5, pileLen_ft: 40, scour_ft: 0, axial_kip: 150, soilAtOverride: b.soilAt, Ipile: s.Iy, Dpy: s.d }); assert.ok(r.ok); near(Math.abs(r.yHead_in), 0.5, 0.005, 'head at delta_T'); return Math.abs(r.Mmax_kipft); };
  const m1 = M([ly(0)]), m4 = M([0, 3, 6, 10].map(ly));
  near(m4, m1, 0.05, '4 layers = 1 layer'); near(m1, 80.9, 0.2, 'M, kip-ft');   // before: 50.5 for the 4 layers
});

test('PDWR: weak rock under 10 ft of sand takes no equivalent depth; a sand layer below still does', () => {
  const sand = z0 => ({ model: 'sand', prm: { phi: 32, gamma: 120 / 1728, k: 90, D: 7, zTop: z0, cyclic: false }, z0, z1: z0 + 120, thick: 120 });
  const rock = { model: 'weakrock', prm: { qu: 0.5, Em: 100, rqd: 50, krm: 0.0005, alpha: 0.67, D: 7, zTop: 120 }, z0: 120, z1: 240, thick: 120 };
  const r = [sand(0), rock]; P.pyGeorgiadis(r); assert.equal(r[1].prm.zeOff, 0);   // before: 14.99 in
  const q = [sand(0), { ...sand(120), prm: { ...sand(120).prm, phi: 38 } }]; P.pyGeorgiadis(q); assert.ok(q[1].prm.zeOff !== 0);
});

test('PDT2: the integral-pile check takes the larger interaction; a typed-in moment is used alone', () => {
  const o = { pileType: 'iab', iabTier2: true, iabDL: 60, iabLL: 40, iabNlSoilSource: 'massdot', iabDeltaSource: 'direct', iabDeltaT: 0.5, iabSection: 'HP10X57', iabSoilType: 1 };
  const t = run(o).iab.tier2; assert.ok(t.nl && t.nl.ok); near(t.interaction_gov, Math.max(t.interaction, t.interaction_nl), 1e-12, 'max'); assert.ok(t.interaction_nl > t.interaction && t.nlGov);
  near(t.interaction_nl, t.Pu_dem / t.Pr + 8 / 9 * t.Muy_nl / (t.thetaWeak * t.Mry), 1e-9, 'worked'); assert.equal(t.t2_pass, t.interaction_gov <= 1);
  const e = run({ ...o, iabMoments_ext: 40 }).iab.tier2; assert.equal(e.interaction_gov, e.interaction); assert.equal(e.nlGov, false);
});

test('PDCM: CFST M_r is on the factored curve: phi M_SB(P_u/phi), P_u 250 kip', () => {
  const c = run({ cfstEnable: true, STL: 250, solverFree: 0 }, { pyMmax: 30 }).cfst, phi = c.phi_c_cfst;
  near(c.Mr_cfst, phi * c._MSB(250 / phi), 1e-9, 'definition'); near(c.Mr_cfst, 77.63, 0.05, 'M_r, kip-ft'); near(phi * c._MSB(250), 80.89, 0.05, 'before');
});

test('PDVU: H-pile V_u = the largest shear along the pile, not less than the head shear', () => {
  assert.equal(run({ ...HP, STL: 100, Plat: 10 }, { pyMmax: 60, pyVmax: 14.2, zVmax: 8 }).hpileStruct.Vu, 14.2);
  assert.equal(run({ ...HP, STL: 100, Plat: 10 }, { pyMmax: 60, pyVmax: 6 }).hpileStruct.Vu, 10);
  assert.equal(run({ ...HP, STL: 100, Plat: 10 }, { pyMmax: 60 }).hpileStruct.Vu, 10);
  const v = P.pyVmaxOf({ V: [10000, -13500, 200], z: [0, 60, 120] }, 24); near(v.V, 13.5, 1e-12, 'V'); near(v.z, 3, 1e-12, 'z below grade');
});

test('PDTF: tension + flexure, 6.8.2.3: H-pile by hand; micropile only with the casing counted in tension', () => {
  const r = run({ ...HP, STL: 0, Tu: 150, Plat: 10, activeCase: 0, loadCases: [{ name: 'u', type: 'tension', STL: 150, Plat: 10 }] }, { pyMmax: 120 }), t = r.tfx, h = r.hpileStruct;
  near(t.TuPr, 150 / h.phiPn_tension, 1e-12, 'T_u/P_r'); near(t.MuMr, 120 / h.Mr, 1e-12, 'M_u/M_r');
  near(t.ratio, t.compact ? (t.TuPr < 0.2 ? t.TuPr / 2 + t.MuMr : t.TuPr + 8 / 9 * t.MuMr) : t.TuPr + t.MuMr, 1e-12, 'interaction'); assert.ok(t.ratio > h.comb_ratio);
  assert.equal(run({ ...HP, STL: 200, Tu: 0 }, { pyMmax: 120 }).tfx, null, 'compression case: none');
  const m = { pileType: 'micropile', STL: 0, Tu: 60, Plat: 8 };
  assert.equal(run({ ...m, casingJointTenEff: 0 }, { pyMmax: 10 }).tfx, null, 'joint efficiency 0: bar and casing checked apart');
  const c = run({ ...m, casingJointTenEff: 50 }, { pyMmax: 10 }); near(c.tfx.TuPr, 60 / c.tension.phiPn_tension_cased, 1e-12, 'cased tension');
  const big = run({ ...m, casingJointTenEff: 50 }, { pyMmax: 60 }); assert.equal(big.tfx.pass, false); assert.equal(big.allPass, false);
});

test('PDCV: casing shear at the joint by hand (7 in x 0.453 in casing, 1/16 in corrosion, joint wall t_r/2)', () => {
  const r = run({ pileType: 'micropile', OD: 7, tc: 0.453, corr: 0.0625, fyc: 80, Plat: 10 }, { pyMmax: 17, pyVmax: 13.1 }), v = r.casShear;
  const OD = 6.875, t = (0.453 - 0.0625) / 2, A = Math.PI / 4 * (OD ** 2 - (OD - 2 * t) ** 2), Dt = OD / t, F = Math.min(0.78 * 29000 / Dt ** 1.5, 0.58 * 80);
  near(v.Agv, A, 1e-6, 'A_g'); near(v.Fcr, F, 1e-6, 'F_cr'); near(v.phiVn, 0.5 * F * A * v.phi, 1e-6, 'phi V_n'); assert.equal(v.Vu, 13.1); assert.equal(v.pass, true);
  assert.equal(run({ pileType: 'micropile', Plat: 200 }, { pyMmax: 1 }).casShear.pass, false);
});

test('PDSG: the 0.80 small-group factor is not on the Extreme Event static resistance', () => {
  const o = { ...HP, STL: 100, soilLayers: [{ topDepth: 0, type: 'sand', staticType: 'sand', N60: 20, gamma: 120, phi: 32, k: 60, nh: 60, kh: 150, su: 0, eps50: 0.02 }] }, x = { extremePhi: true };
  assert.ok(run(o).hpileGeo.phiRn_comp > 50);
  near(run({ ...o, hpSmallGroup: true }, x).hpileGeo.phiRn_comp, run({ ...o, hpSmallGroup: false }, x).hpileGeo.phiRn_comp, 1e-9, 'Extreme Event');
  near(run({ ...o, hpSmallGroup: true }).hpileGeo.phiRn_comp, 0.8 * run({ ...o, hpSmallGroup: false }).hpileGeo.phiRn_comp, 1e-9, 'Strength');
});

test('PDLF: matched L_f excludes the whole unsupported length: 5 ft stickup + 5 ft scour, L 17 ft -> L_f 7 ft', () => {
  const EI = 1e6, V = 10, L = 17 * 12, y = V * L ** 3 / (3 * EI), I = { solverHead: 'free', solverFree: 5, scourDepth: 5, LuFree: 0 };
  near(P.pyMatchedLfOf(I, V, y, EI, 0), 7, 1e-6, 'L_f'); near(P.pyMatchedLfOf({ ...I, scourDepth: 0 }, V, y, EI, 0), 12, 1e-6, 'no scour');
  near(P.pyMatchedLfOf(I, V, y + 20 * 12 * L ** 2 / (2 * EI), EI, 20), 7, 1e-6, 'with a head moment'); assert.equal(P.pyMatchedLfOf({ ...I, LuFree: 18 }, V, y, EI, 0), null);
});

const six = { groupPiles: [0, 4].flatMap(y => [0, 4, 8].map(x => ({ x, y }))) };   // 2 rows of 3 at 4 ft
test('PDTQ: a shear 2 ft off the centroid of 6 piles: T = 120 kip-ft, J = 88 ft2, largest pile 15.69 kip (10 average)', () => {
  const c = P.computeCapDist(six, {}, [{ P: 600, Vy: 60, x: 6, y: 2 }]), q = c.piles[2];
  near(c.Tz, 120, 1e-9, 'T'); near(c.Jpolar, 88, 1e-9, 'J'); near(q.Vx, 120 * 2 / 88, 1e-9, 'V_x'); near(q.Vy, 10 + 120 * 4 / 88, 1e-9, 'V_y'); assert.equal(c.vRow, q);
  near(c.piles.reduce((a, p) => a + p.Vy, 0), 60, 1e-9, 'sum V_y'); near(c.piles.reduce((a, p) => a + p.x * p.Vy - p.y * p.Vx, 0), 120, 1e-9, 'sum T');
  const s = P.computeCapDist(six, {}, [{ P: 600, Vx: 30, x: 4, y: 2 }]); assert.equal(s.torOn, false); assert.ok(s.piles.every(p => p.Vres === 5)); assert.equal(s.vRow, s.sel);
  const pick = P.computeCapDist({ ...six, groupSelPile: 1 }, {}, [{ P: 600, Vy: 60, x: 6, y: 2 }]); assert.equal(pick.vRow.id, 1, 'a pile picked by the user keeps its own shear');
});

test('PDCL: piles in one line: the moment along the line only, and the rest is reported', () => {
  const g = (p, M) => P.computeCapDist({ groupPiles: p }, {}, [{ ...M, x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }]);
  let c = g([{ x: 0, y: 0 }, { x: 4, y: 0 }], { P: 100, Mx: 10, My: 20 }); near(c.piles[1].axial, 55, 1e-9, 'x line'); near(c.unresM, 10, 1e-9, 'M_x left');
  c = g([{ x: 0, y: 0 }, { x: 4, y: 4 }], { P: 0, Mx: 10, My: 10 }); near(c.piles[1].axial, Math.hypot(10, 10) / Math.hypot(4, 4), 1e-9, 'inclined line: M / distance'); near(c.unresM, 0, 1e-9, 'none left');   // before: 5.0
  assert.match(P.pdCapNote({}, g([{ x: 0, y: 0 }, { x: 4, y: 0 }], { Mx: 10 })), /10\.0 kip·ft about that line/);
});

test('PDZT: a load at the stem top acts at cap thickness + stem height above the pile heads', () => {
  assert.equal(P.stemTopZ({ stemEnable: true, stemH: 12, capThk: 3 }), 15); assert.equal(P.stemTopZ({ stemEnable: true, stemH: 12 }), 12); assert.equal(P.stemTopZ({ stemH: 12 }), null);
});

test('PDFH: fixed heads: 4 piles at 4 ft, V 20 kip and M_h 78.5 kip-ft per pile -> 39.25 kip more on each pile; off and pinned unchanged', () => {
  const I = { groupEnable: true, solverHead: 'fixed', lateralSource: 'py', pileType: 'hpile', groupPiles: [0, 4].flatMap(y => [0, 4].map(x => ({ x, y }))), loadPoints: [{ id: 1, name: 'L', x: 2, y: 2, z: 0 }], groupCases: [{ id: 7, name: 'S', type: 'strength', mags: { 1: { P: 400, Vx: 80 } } }] };
  const calls = [], f = P.pdFrameMoments(I, {}, (V, Pa) => { calls.push([V, Pa]); return 78.5; });
  assert.equal(JSON.stringify(calls), '[[20,100]]'); near(f[7].My, 4 * 78.5, 1e-9, 'n M_h'); near(f[7].Mx, 0, 1e-12, 'M_x');
  const dist = () => P.computeCapDist(I, {}, P.caseLoadList(I.loadPoints, I.groupCases[0], null));
  try { P.setFrame(f); const ax = dist().piles.map(p => p.axial); near(ax[1], 100 + 314 * 2 / 16, 1e-9, 'leading'); near(ax[0], 100 - 39.25, 1e-9, 'trailing'); } finally { P.setFrame(null); }
  assert.ok(dist().piles.every(p => p.axial === 100));
  assert.equal(P.pdFrameOn({ ...I, groupFixedMom: false }), false); assert.equal(P.pdFrameOn({ ...I, solverHead: 'free' }), false); assert.equal(P.pdFrameOn(I), true);
  const y = P.pdFrameMoments({ ...I, groupCases: [{ ...I.groupCases[0], mags: { 1: { P: 400, Vx: -30, Vy: 40 } } }] }, {}, () => 50)[7]; near(y.My, -4 * 50 * 0.6, 1e-9, 'signs'); near(y.Mx, 4 * 50 * 0.8, 1e-9, 'signs');
});

// ---------- options of 2026-12-24, off unless turned on ----------
const CLAY = [{ topDepth: 0, type: 'clay', staticType: 'clay', Su: 1.0, su: 1000, alpha: 0.8, gamma: 120, eps50: 0.01, k: 100 }];
const GRP = { groupEnable: true, groupNrows: 2, groupNcols: 3, groupSpacingIn: 36 };
const flat = o => JSON.stringify(o, (k, v) => typeof v === 'function' ? undefined : v);

test('PDMG: marginal ground, 20 % lower table factors (10.5.5.2.5): bond, uplift, group block, group uplift; not at Extreme Event', () => {
  const o = { ...GRP, soilLayers: CLAY, STL: 120, Tu: 40, phiGeo: 0.70, phiUp: 0.60 }, a = run(o), b = run({ ...o, mpMarginal: true });
  assert.equal(flat(run({ ...o, mpMarginal: false })), flat(a), 'off = field missing'); assert.equal(a.mg, undefined);
  near(b.geo.phi_geo, 0.56, 1e-12, 'phi_geo'); near(b.geo.phiPn_geo, 0.56 * b.geo.Pn_geo, 1e-9, 'phi P_n'); assert.equal(b.geo.Pn_geo, a.geo.Pn_geo);
  near(b.geo.Lb_req, a.geo.Lb_req / 0.8, 1e-9, 'L_b,req'); near(b.axial.Pt_c, 0.8 * a.axial.Pt_c, 1e-9, 'P_t of the plunge');
  near(b.tension.phiPn_up, 0.48 * b.tension.Pn_up_bond, 1e-9, 'uplift'); near(b.group.phiBlock, 0.48 * b.group.Pn_block, 1e-9, 'block'); near(b.group.upl.phiBlk, 0.40 * b.group.upl.Rug_blk, 1e-9, 'group uplift');
  assert.equal(b.axial.phiRn_cased, a.axial.phiRn_cased, 'structural factors unchanged');
  // hand: d_h 9.625 in, beta 2.0 ksf (13.89 psi), L_b 25 ft: P_n = pi(9.625)(0.013889)(300) = 126.0 kip; phi 0.70 -> 88.2, 0.56 -> 70.6
  const h = { OD: 9.625, dhBondSeparate: false, beta: 2.0, LbProvided: 25, scourDepth: 0, solverFree: 0 }; near(run(h).geo.phiPn_geo, 88.19, 0.01, 'before'); near(run({ ...h, mpMarginal: true }).geo.phiPn_geo, 70.55, 0.01, 'after');
  const X = { extremePhi: true }, e = run({ ...o, mpMarginal: true }, X), e0 = run(o, X); assert.equal(e.geo.phiPn_geo, e0.geo.phiPn_geo); assert.equal(e.group.phiGroupBond, e0.group.phiGroupBond); assert.equal(e.mg.f, 1);
  const hp = { ...HP, STL: 100 }; assert.equal(flat(run({ ...hp, mpMarginal: true })), flat(run(hp)), 'H-pile: not used');
});

test('PDHW: H-pile weight, HP14x117, 60 ft: W = 0.490(34.4/144)(60) = 7.02 kip, 1.25 W = 8.78 kip; soil checks only', () => {
  const o = { ...HP, hpShape: 'HP14X117', hpD: 14.2, hpBf: 14.9, hpTf: 0.805, hpTw: 0.805, solverLembed: 60, STL: 300, hpResMethod: 'dyn_qc', soilLayers: CLAY, ...GRP, groupSpacingIn: 48 };
  const a = run(o), b = run({ ...o, hpSelfWt: true }); assert.equal(flat(run({ ...o, hpSelfWt: false })), flat(a), 'off = field missing'); assert.equal(a.hpileGeo.STL, 300);
  near(b.hpileGeo.wt.W, 7.023, 0.001, 'W'); near(b.hpileGeo.STL, 308.78, 0.005, 'STL + 1.25 W'); assert.equal(b.hpileGeo.phiRn_comp, a.hpileGeo.phiRn_comp, 'resistance unchanged');
  near(a.hpileGeo.drv.Rn_req, 461.54, 0.01, 'R_n before = 300/0.65'); near(b.hpileGeo.drv.Rn_req, 475.04, 0.01, 'R_n after = 308.78/0.65');
  near(b.group.groupDemand, 6 * 308.779, 0.01, 'group'); near(b.group.dem1, b.hpileGeo.STL, 0, 'per pile'); assert.equal(b.hpileStruct.STL, 300, 'structural checks at STL'); assert.equal(b.hpileStruct.comb_ratio, a.hpileStruct.comb_ratio);
  near(run({ ...o, hpSelfWt: true, solverFree: 10 }).hpileGeo.wt.L, 70, 1e-12, 'stickup counted'); near(run({ ...o, hpSelfWt: true }, { extremePhi: true }).hpileGeo.STL, 307.02, 0.005, 'Extreme Event 1.00');
  const t = run({ ...o, hpSelfWt: true, STL: 0, Tu: 50 }); assert.equal(t.hpileGeo.STL, 0, 'uplift case: not added, no credit'); assert.equal(t.hpileGeo.phiRn_up, run({ ...o, STL: 0, Tu: 50 }).hpileGeo.phiRn_up);
  const s = a.hpileGeo.phiRn_comp; assert.equal(run({ ...o, STL: s - 5 }).hpileGeo.comp_pass, true); assert.equal(run({ ...o, STL: s - 5, hpSelfWt: true }).hpileGeo.comp_pass, false, 'the weight can govern');
});

test('PDSC: phi_c presets: steel only 0.95, composite micropile 0.90; the default 0.80 stays (6.5.4.2)', () => {
  const q = re => P.PHI_PRESETS.struct.options.find(x => re.test(x.name)).set.phiC;
  assert.equal(q(/^General steel member/), 0.95); assert.equal(q(/^Micropile structural/), 0.90); assert.equal(q(/^Extreme/), 1.00); assert.equal(D.phiC, 0.80);
});

// ---------- display (no result changes) ----------
test('PDSB: symbols read as base + subscript; file names, case names and plain words are left alone', () => {
  const f = t => P.pdUni(t).replace(P.PD_SUB_RE, (q, a, b, c) => `${a}${b}<${c.replace(/[{}]/g, '')}>`);
  for (const [a, b] of [['M_u', 'M<u>'], ['φPn ≥ Pu', 'φP<n> ≥ P<u>'], ['φstat·Rn', 'φ<stat>·R<n>'], ['L_b,eff', 'L<b,eff>'], ['M\u2098\u2090\u2093', 'M<max>'], ['F\u1d67A', 'F<y>A'], ['F\u1d67b', 'F<yb>'], ['P\u1d04\u0280', 'P<cr>'],
    ['ℓ_d', 'ℓ<d>'], ['EI/h\u2090', 'EI/h<a>']]) assert.equal(f(a), b, a);
  for (const t of ['my_pile_file', 'case_1.json', 'HP12x53_v2', 'As built, by others', 'Pier 2, Abut. 1', '(M+V)/2']) assert.equal(f(t), t, t);
  P.pdRaw({ projBy: 'Lu', loadCases: [{ name: 'Pu max' }] }); assert.equal(P.pdUni('Lu'), 'Lu', 'initials as typed'); assert.equal(P.pdUni('Pu max'), 'Pu max'); assert.equal(P.pdUni('Lu = 3'), 'L_u = 3'); P.pdRaw({}); assert.equal(P.pdUni('Lu'), 'L_u');
});

test('PDPM: every corner of the drawn envelope has D/C = 1.0 by the equation of the check', () => {
  for (const compact of [true, false]) { const env = P.pdPmEnv(compact); assert.equal(env.length, compact ? 3 : 2);
    for (const [x, y] of env) near(P.hpInteract(y, x, compact).ratio, 1, 1e-12, `${compact} ${x},${y}`);
    for (let i = 1; i < env.length; i++) near(P.hpInteract((env[i - 1][1] + env[i][1]) / 2, (env[i - 1][0] + env[i][0]) / 2, compact).ratio, 1, 1e-12, 'middle of a side'); }
});

test('Report, combined loading: the substituted fractions add up to the D/C of the check', () => {
  const val = t => { const F = t.replace(/\\frac\{([\d.]+)\}\{(?:([\d.]+)|2\(([\d.]+)\))\}/g, (q, a, b, c) => ` (${a}/${b || `(2*${c})`}) `).replace(/\\left\(/g, '*(').replace(/\\right\)/g, ')').replace(/\) {2}\(/g, ')*('); return Function('return ' + F)(); };
  for (const [Pu, compact] of [[140, false], [140, true], [30, true]]) { const h = P.hpInteract(Pu / 329, 69.5 / 266.2, compact); near(val(P.pdrPM(h.branch, Pu, 329, [69.5, 266.2])[1]), h.ratio, 1e-9, h.branch); }
  const b = P.hpInteract(140 / 329, 60 / 266.2 + 20 / 120, true); near(val(P.pdrPM(b.branch, 140, 329, null, { Mux: 60, Mrx: 266.2, Muy: 20, Mry: 120 })[1]), b.ratio, 1e-9, 'two axes');
});

test('PDGP: piles with their centre outside the cap outline are listed', () => {
  const piles = [{ id: 1, xg: 0, yg: 0 }, { id: 2, xg: 4, yg: 0 }, { id: 3, xg: 9, yg: 0 }];
  assert.deepEqual([...P.pdCapOff({ capL: 10, capW: 6, capCx: 3, capCy: 0 }, piles)].map(p => p.id ?? p), [3]);
  assert.equal(P.pdCapOff({ capL: 14, capW: 6, capCx: 4, capCy: 0 }, piles).length, 0);
});
