// Pile Designer.html, axial, group and cap review of 2026-12-31 (fixlog/Pile Designer.md, PDGB, PDLP, PDPD, PDKL, PDCF, PDMS, PDSG2, PDEM, PDAF):
// one hand or limit case for each change. The page's main script runs in a vm context as in pile-calc-review.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT, loadShared } from './harness.mjs';

const NAMES = ['computeAll', 'computeCapDist', 'pupUpliftRow', 'pdgbCompRow', 'capOther', 'capPairNote', 'groupListed', 'groupLayTxt', 'mpMinSpacing', 'mpMinSpTxt', 'mergeSavedInputs', 'DEFAULT_INPUTS', 'checkNoFor', 'moduleForCheck'];
function loadPage() {
  const lines = fs.readFileSync(path.join(ROOT, 'Pile Designer.html'), 'utf8').split('\n');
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
  vm.runInContext(lines.slice(a, b).join('\n') + `\n;globalThis.__pd = { ${NAMES.join(', ')}, notes: () => LAST_LOAD_NOTES };`, ctx, { filename: 'Pile Designer.html' });
  return ctx.__pd;
}
const P = loadPage(), D = P.DEFAULT_INPUTS;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const J = o => JSON.parse(JSON.stringify(o)), run = (o, opts) => P.computeAll(J({ ...D, loadCases: [], ...o }), opts || { pyMmax: 5, Mbelow: 0 });
const G = { nRows: 3, nCols: 3, nPiles: 9, s_in: 36 }, base = { ...D, groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingIn: 36 };
const load = (type, L, o = {}) => { const l = [{ name: 'L', x: 3, y: 3, z: 0, P: 0, Vx: 0, Vy: 0, Mx: 0, My: 0, ...L }]; l.caseType = type; return P.computeCapDist(J({ ...base, ...o }), G, l); };

test('PDGB: compression governs, no cap weight: the uplifted pile gets a row (3 x 3 at 3 ft, P 270, M_y 1200)', () => {
  // hand: P/n +- M x / sum x^2 = 270/9 +- 1200(3)/(6 x 3^2) = 30 +- 66.67
  const cd = load('strength', { P: 270, My: 1200 }), gc = { id: 7, name: 'S1', type: 'strength' };
  near(cd.sel.axial, 96.667, 0.01, 'governing'); near(cd.upAlt.axial, -36.667, 0.01, 'uplift pile'); assert.equal(cd.cmpAlt, undefined);
  const u = P.pupUpliftRow(gc, cd); assert.equal(u.type, 'tension'); near(u.STL, 36.667, 0.01, 'row'); assert.match(u.name, /^Group ▦ S1 · P\d \(uplift\)$/); assert.equal(u._pileId, cd.upAlt.selId); assert.equal(u._groupCaseId, 7);
  assert.equal(P.pdgbCompRow(gc, cd), null); assert.match(P.capPairNote(cd), /most uplifted pile P\d \(-36\.7 kip\) in a second row/);
  const all = load('strength', { P: 270, My: 200 }); assert.equal(all.upAlt, undefined); assert.equal(P.pupUpliftRow(gc, all), null); assert.equal(P.capPairNote(all), '');   // every pile in compression: one row
});
test('PDGB: uplift governs: the most compressed pile gets a row; with cap weight at the maximum factor', () => {
  const cd = load('strength', { P: -90, My: 1200 }), gc = { id: 1, name: 'S2', type: 'strength' };   // -10 +- 66.67
  near(cd.sel.axial, -76.667, 0.01, 'governing'); near(cd.cmpAlt.axial, 56.667, 0.01, 'compression pile'); assert.equal(cd.upAlt, undefined); assert.equal(P.pupUpliftRow(gc, cd), null);
  const c = P.pdgbCompRow(gc, cd); assert.equal(c.type, 'strength'); near(c.STL, 56.667, 0.01, 'row'); assert.match(c.name, /\(compression\)$/);
  // cap 9 x 9 x 3 ft: 36.45 kip, 1.25 x 36.45/9 = 5.0625 kip per pile on the compression side (0.90 on the uplift side: 3.645)
  const w = load('strength', { P: -90, My: 1200 }, { capIncludeWeight: true, capL: 9, capW: 9, capThk: 3 });
  near(w.sel.axial, -76.667 + 3.645, 0.02, 'governing, 0.90'); near(w.cmpAlt.axial, 56.667 + 5.0625, 0.02, 'compression, 1.25'); assert.match(P.pdgbCompRow(gc, w).name, /compression, γDC 1\.25\)/);
  const ee = load('extreme', { P: -90, My: 1200 }); near(ee.cmpAlt.axial, 56.667, 0.01, 'extreme'); assert.equal(P.pdgbCompRow({ id: 1, name: 'E', type: 'extreme' }, ee).type, 'extreme');
});
test('PDGB: a case entered as uplift is checked on its uplifted pile, not on the largest load', () => {
  const cd = load('tension', { P: 270, My: 1200 }); near(cd.sel.axial, -36.667, 0.01, 'uplift pile'); near(cd.cmpAlt.axial, 96.667, 0.01, 'and the compression row');
  const no = load('tension', { P: 270, My: 200 }); assert.ok(no.sel.axial > 0); assert.equal(no.cmpAlt, undefined);   // no uplifted pile: the row is a compression row (groupCasesEmitted)
});

const clay = [{ topDepth: 0, type: 'stiffclay', staticType: 'clay', gamma: 120, phi: 0, k: 90, su: 1000, Su: 1, eps50: 0.01, alpha: 0.5 }], list = [];
for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) list.push({ x: i * 3, y: j * 3 });
const HP = { pileType: 'hpile', hpD: 11.8, hpBf: 12, hpTf: 0.435, hpTw: 0.435, solverFree: 0, solverLembed: 40, STL: 40, Plat: 0, hpCapEmbed: 12, groupEnable: true, groupNrows: 2, groupNcols: 6, groupSpacingIn: 36, soilLayers: clay };
test('PDLP: the axial group checks use the listed piles, not the grid', () => {
  const L = P.groupListed({ groupPiles: list }); assert.deepEqual(J([L.n, L.Lx, L.Ly, L.sMin, L.pair]), [12, 180, 36, 36, [1, 2]]); assert.equal(P.groupListed({ groupPiles: [] }), null);
  const g = run(HP).group, same = run({ ...HP, groupPiles: list, groupSpacingIn: 60 }).group, part = run({ ...HP, groupPiles: list.slice(0, 5) }).group;
  assert.equal(g.listed, null); near(same.phiBlock, g.phiBlock, 1e-6, 'same 12 piles, spacing field 60'); near(same.eta, g.eta, 1e-12, 'eta'); near(same.groupDemand, 480, 1e-9, 'demand');
  assert.equal(part.nPiles, 5); near(part.groupDemand, 200, 1e-9, '5 piles x 40 kip'); near(part.By_ft, 1, 0.02, 'one line: one pile width'); near(part.Bx_ft, 13, 0.02, '4 x 3 ft + 1 ft');
  assert.match(P.groupLayTxt(part), /^5 listed piles, outer piles 12\.00 × 0\.00 ft apart \(x × y\), smallest spacing = 3\.0× .* \(36\.0 in, P1–P2\)$/); assert.match(P.groupLayTxt(g), /^12 piles \(2×6\), spacing = 3\.0× /);
  const mp = o => run({ groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingIn: 36, STL: 50, soilLayers: clay, ...o }).group; assert.equal(mp({ groupPiles: list.slice(0, 5) }).groupDemand, 250); assert.equal(mp({}).groupDemand, 450);
});

test('PDPD: punching uses the concrete above the pile head (default inputs: t_cap 32 in, h_e 12 in)', () => {
  // h = t_cap - h_e, d_v = max(0.9 h, 0.72 h) = 0.9 h; b_o = min(pi(OD + d_v), pi(OD + d_v)/4 + 2 d_edge); V_n = 0.126 sqrt(f'c) b_o d_v
  for (const he of [1, 1.5, 2]) {
    const r = run({ he1: he, he2: he }), h = r.bearing.tcap - he * 12, dv = 0.9 * h, bo = Math.min(Math.PI * (D.OD + dv), Math.PI * (D.OD + dv) / 4 + 2 * r.bearing.d_edge);
    near(r.punch.dv, dv, 1e-9, 'd_v'); near(r.punch.phiVn, 0.9 * 0.126 * Math.sqrt(D.fc / 1000) * bo * dv, 1e-6, 'phi V_n'); assert.ok(r.punch.dv < h);
  }
  near(run({}).punch.phiVn, 186.3, 0.1, 'default inputs (was 259.2)');
  assert.equal(run({ he1: 1.5 }).bearing.he, 18); near(run({ he1: 1.5 }).punch.phiVn, 118.3, 0.1, 'the entered embedment is used (he2 has no field)'); assert.equal(run({ he1: 3 }).punch.phiVn, 0);
});

test('PDKL: KL/r above 120 and an undeveloped fixed head fail a micropile, as they do an H-pile', () => {
  const ok = { Lplunge: 5, Ab: 1.56, AbVerf: 4, STL: 80 }; assert.equal(run(ok).allPass, true);
  let r = run({ ...ok, solverHead: 'fixed' }); assert.equal(r.headFix.develops, false); assert.equal(r.allPass, false); assert.equal(run({ ...ok, solverHead: 'fixed', capEmbed: 14 }).allPass, true);
  r = run({ ...ok, STL: 20, solverFree: 15, Lcased: 30 }); assert.ok(r.buckling.slender_b > 120 && r.buckling.buck_pass); assert.equal(r.allPass, false);
  assert.equal(P.checkNoFor('Slenderness KL/r (unsupported length)'), '10');
});

test('PDCF: the CFST column length includes the stickup and the scour', () => {
  const c = (o, op) => run({ cfstEnable: true, ...o }, { pyMmax: 5, Mbelow: 0, ...op }).cfst, L0 = c({ solverFree: 0 });
  near(L0.L_cfst, L0.Lf_cfst, 1e-9, 'no unsupported length: as before'); near(c({ solverFree: 10, scourDepth: 10 }).L_cfst, L0.Lf_cfst + 20, 1e-9, 'closed form: L_f + 10 + 10');
  near(c({ solverFree: 10, scourDepth: 10 }, { layered: true, solvedFixity: 16 }).L_cfst, 26, 1e-9, 'solver depth is below the original grade: 16 + 10'); near(c({ solverFree: -3 }).L_cfst, L0.Lf_cfst, 1e-9, 'head below grade');
  near(c({ solverFree: 10 }).Pe_cfst / L0.Pe_cfst, (L0.Lf_cfst / (L0.Lf_cfst + 10)) ** 2, 1e-9, 'P_e');
});

test('Notes: spacing minimum, small group, embedment entered twice, default alpha, hand-picked pile, load notes', () => {
  const has = (o, re) => run(o).inputNotes.some(t => re.test(t)), g = { groupEnable: true, groupNrows: 2, groupNcols: 2, groupSpacingIn: 21 };
  assert.ok(has(g, /Minimum spacing .* provided 21\.0 in: below/)); assert.ok(!has({ ...g, groupSpacingIn: 36 }, /Minimum spacing/)); assert.equal(run({ ...g, groupSpacingIn: 36 }).group.minSp.req, 30);
  const s = { ...HP, groupNrows: 2, groupNcols: 2, groupSpacingIn: 48 }; assert.ok(has(s, /fewer than five driven piles/)); assert.ok(!has({ ...s, hpSmallGroup: true }, /fewer than five/)); assert.ok(!has(HP, /fewer than five/));
  assert.ok(has({ capEmbed: 8, he1: 1 }, /Two different cap embedments/)); assert.ok(!has({ capEmbed: 12, he1: 1 }, /Two different/)); assert.ok(!has({}, /Two different/)); assert.ok(!has(HP, /Two different/));
  const na = J(clay); delete na[0].alpha; na[0].Su = 3; assert.ok(has({ ...HP, soilLayers: na }, /α is not entered for layer 1 \(S_u 3\.00 ksf\)/)); assert.ok(!has(HP, /α is not entered/));
  const pick = { ...g, groupSpacingIn: 36, groupNrows: 3, groupNcols: 3, groupSelPile: 2, loadPoints: [{ id: 1, name: 'L', x: 3, y: 3, z: 0 }], groupCases: [{ id: 1, name: 'S1', type: 'strength', mags: { 1: { P: 270, Vx: 0, Vy: 0, Mx: 0, My: 1200 } } }], groupActiveCase: 1 };
  assert.ok(has(pick, /Pile P2 \(30\.0 kip\) is picked as the design pile, but P\d carries more/)); assert.ok(!has({ ...pick, groupSelPile: 0 }, /is picked as the design pile/));
  const N = o => { P.mergeSavedInputs(J({ pdaRev: 10, hpPhiRev: 2, ...o })); return [...P.notes()].filter(t => /2026-12-31/.test(t)); };
  assert.equal(N({ pileType: 'hpile' }).length, 0); assert.equal(N({ pileType: 'micropile', solverFree: 0 }).length, 1); assert.equal(N({ pileType: 'micropile', solverFree: 3 }).length, 2); assert.match(N({ pileType: 'micropile', he1: 1.5, he2: 1 })[0], /entered cap embedment of 1\.50 ft/); assert.equal(N({ pileType: 'micropile', pdaRev: 11 }).length, 0);
  assert.ok(N({ pileType: 'hpile', groupEnable: true, groupPiles: list }).some(t => /12 piles in the list/.test(t)));
});
