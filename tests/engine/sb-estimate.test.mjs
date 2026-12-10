// Steel Bridge: the Cost estimate's other items (SBEST, 2026-12-09) at the price list of SBPRICE (2026-12-09, engineer: a base price of Grade
// 50/50W girder plate × grade and component multipliers; studs, bolts and bearings each; splice plates covered by the lump price per field
// splice location; cross-frames by weight only). engine/estimate.js extras and report/builders.js costSec / allCost.
// (a) hand check of the built-in project (defaultProject: one girder type, no line assignment, priced on all N_b = 5 lines as the girder
//     steel is): every quantity from the plates of the Steel bill of materials (W = b t ℓ × 490/1728 lb), the stud zones, the splice bolts,
//     the frames and the supports, at made-up prices each; the summary (total weight, total cost, average unit cost);
// (b) the price of an item: c_b × m_comp × m_grade; a blank price each: not priced; a price that is not a number or negative: the default, listed;
// (c) estimate only: Auto design's cost (costOf / costNow) and every other report section unchanged by the prices each; the girders' cost
//     of the section equal to Auto design's "now" row; the section total = girders + other items;
// (d) studCount: Σ n_r⌊12L/p⌋ less the studs over the top flange splice plates (engine/studs.js r.lost); the every-girder report and
//     the girder's own report give the same estimate for a one-type project.
// Made-up bridges and prices only (the app's built-in example).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js', 'section-fill.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/splplace.js', 'engine/autodesign.js', 'engine/drawings.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js',
  'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js', 'engine/sheets.js', 'ui/deflection.js', 'ui/graphics.js', 'ui/gfxa.js', 'report/data.js', 'report/builders.js', 'engine/estimate.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel, AD = W.SBDAutoDesign, RB = W.SBDReportBuild, ES = W.SBDEstimate, J = v => JSON.parse(JSON.stringify(v));
const PRICES = { e_stud: '12', e_bolt: '9', e_brg: '2500' };   // made-up: $ each; the base price and the multipliers at their defaults (6.00; 50W, 36 1.00; m_stf 2.5, m_xf 2.0)
const withP = (c) => { const P = M.defaultProject(); P.autodesign = { price: { ...c } }; return P; };
const memo = new Map(), get = (k, f) => (memo.has(k) ? memo.get(k) : (memo.set(k, f()), memo.get(k)));
const build = P => { const B = W.SBDReportData.compute(P, 0), Md = RB.model(B, { detail: 'gov' }); return { B, Md, doc: W.SharedReport.build(Md) }; };
const base = () => get('base', () => build(withP({}))), priced = () => get('priced', () => build(withP(PRICES)));
const sec = Md => Md.sections.find(s => s.id === 'cost');
const stepV = (Md, id) => { for (const q of sec(Md).subs) for (const it of q.items) if (it.type === 'steps') { const s = it.steps.find(t => t.id === id); if (s) return s.value; } return NaN; };
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= (tol || 1e-6), `${m || ''} ${a} vs ${b}`);
const K = 490 / 1728;   // lb per in³

// the built-in project's quantities of one girder (Steel bill of materials), by hand
const V_INT = 62 * 6 * 0.5 * 60, V_CP = 15 * 6 * 0.5 * 60;   // type A (intermediate) 62, type B (connection plates) 15, 6 × 1/2 × 60 in: 11,160 and 2,700 in³
const V_BRG = 4 * 7 * 0.875 * 60 + 8 * 8 * 1 * 60;   // abutments 4 × 7 × 7/8 × 60 = 1,470; piers 8 × 8 × 1 × 60 = 3,840: 5,310 in³
const BOLTS = 4 * 100, STUDS = 1096, NB = 5, NSUP = 4, FRAMES = 16 + 52, WXF = 36644.759248400234;
const C_GIRD = 3029656.25;   // Auto design's girder cost (sb-report-cost.test.mjs (a)): 2,612,312.50 + 237,343.75 + 180,000

test('(a) built-in project: hand check of every other item and of the summary', () => {
  const { Md, doc } = priced(), it = RB.bomItems(priced().B);
  assert.deepEqual(J(doc.unresolved), []);
  near(V_CP * K, 765.625, 1e-9); near(V_BRG * K, 1505.729, 0.001);
  assert.equal(ES.studCount(priced().B.fat.SR).n, STUDS);
  near(it.xf.tot * 1000, WXF, 0.001, 'frames (bill of materials, allowance included)'); assert.equal(it.xf.rows.reduce((a, q) => a + q.n, 0), FRAMES);
  near(it.stf.filter(q => q.role === 'cp').reduce((a, q) => a + q.n * q.b * q.t * q.L, 0), V_CP, 1e-9, 'connection plates');
  near(it.stf.filter(q => q.role !== 'cp').reduce((a, q) => a + q.n * q.b * q.t * q.L, 0), V_INT, 1e-9, 'intermediate (priced with the girders)');
  const want = {
    cp: 6.00 * 2.5 * 1.00 * NB * V_CP * K,   // 15.00 $/lb × 5 × 765.625 = 57,421.88
    brg: 6.00 * 2.5 * 1.00 * NB * V_BRG * K,   // 15.00 × 5 × 1,505.729 = 112,929.69
    bolt: 9 * NB * BOLTS,   // 18,000
    stud: 12 * NB * STUDS,   // 65,760
    xf: 6.00 * 2.0 * 1.00 * WXF,   // 12.00 × 36,644.76 = 439,737.11 (grade 36, m = 1.00)
    brgs: 2500 * NB * NSUP   // 50,000
  };
  near(want.cp, 57421.875, 1e-6); near(want.brg, 112929.6875, 0.01); near(want.xf, 439737.111, 0.01);
  ['x0', 'x1', 'x2', 'x3', 'x4', 'x5'].forEach((id, i) => near(stepV(Md, id), Object.values(want)[i], 1e-6, id));
  const tx = Object.values(want).reduce((a, b) => a + b, 0);   // 743,848.67
  near(tx, 743848.67, 0.01); near(stepV(Md, 'xt'), tx); near(stepV(Md, 'all'), C_GIRD + tx, 1e-6, 'girders 3,029,656.25 + other items');
  // summary: W_tot = 435,385.42 + 15,822.92 + (3,828.13 + 7,528.65 + 36,644.76) = 499,209.86 lb; C_tot = 3,773,504.92; c_avg = 7.559 $/lb
  const Wt = 435385.4167 + 5 * 62 * 180 * K + NB * (V_CP + V_BRG) * K + WXF;
  near(Wt, 499209.86, 0.01); near(stepV(Md, 'tw'), Wt, 0.01, 'W_tot');
  near(stepV(Md, 'tc'), C_GIRD + tx, 1e-6, 'C_tot'); near(stepV(Md, 'tavg'), (C_GIRD + tx) / Wt, 1e-9, 'c_avg'); near((C_GIRD + tx) / Wt, 7.559, 0.001);
  const txt = W.SharedReport.text(doc);
  assert.match(txt, /Total, estimate \(girders \+ other items\)/); assert.match(txt, /Summary: total weight, total cost, average unit cost/);
});

test('(b) the price of an item: c_b × m_comp × m_g; a price each blank: not priced; not valid: the default, listed', () => {
  const R = AD.priceList({ base: '5', m_HPS70W: '1.2' });
  assert.deepEqual(J(ES.lbPrice(R, 'stf', '50W')), { p: 12.5, m: 2.5, mg: 1, g: '50W' });
  near(ES.lbPrice(R, 'xf', 'HPS70W').p, 5 * 2.0 * 1.2, 1e-12);
  const P = withP({}), U = [{ who: 'G1', n: 2, it: { stf: [{ role: 'cp', b: 6, t: 0.5, L: 60, n: 10 }, { role: 'int', b: 6, t: 0.5, L: 60, n: 40 }], brg: [], spl: [] }, studs: { n: 100, gross: 100, lost: 0 } }];
  const X = ES.extras(P, U, { xf: null, nb: 2, nSup: 3 }, { price: AD.settings(P).price });
  const r = X.rows.find(q => q.k === 'cp'); near(r.amt, 15 * 2 * 10 * 180 * K); near(r.qty, 2 * 10 * 180 * K, 1e-9, 'the intermediate stiffeners not here');
  assert.equal(X.rows.find(q => q.k === 'e_stud').amt, null); assert.equal(X.rows.find(q => q.k === 'e_brg').qty, 6);
  assert.deepEqual(J(X.notPriced), ['Shear studs, G1: 200', 'Bearing assemblies (pad / sole plate): 6']);
  const Y = ES.extras(withP({ e_bolt: 'x' }), [], {}, {}); assert.deepEqual(J(Y.bad), ['Field splice bolt: "x"']);
  // the grades: the modules' own (stiffeners gS, angles gA, diaphragm gr)
  const Q = M.defaultProject(); Q.stiffeners = Q.stiffeners || M.defaultStiffeners(); Q.stiffeners.transverse.gS = '50';
  const G = ES.grades(Q); assert.equal(G.stf, '50'); assert.equal(G.xf, '36');
});

test('(c) estimate only: Auto design and every other section unchanged; the girders = Auto design\'s "now" row', () => {
  const a = base(), b = priced(), P = withP(PRICES), P0 = withP({});
  const L0 = AD.layoutOf(P), L1 = AD.layoutOf(P0);
  assert.equal(AD.costOf(L0, AD.settings(P), 62).total, AD.costOf(L1, AD.settings(P0), 62).total, 'Auto design\'s cost: the prices each not read');
  near(AD.costOf(L0, AD.settings(P), 62).total, C_GIRD, 1e-6);
  near(stepV(b.Md, 'ad.cost'), C_GIRD); near(stepV(a.Md, 'ad.cost'), C_GIRD);
  const rest = Md => JSON.stringify(Md.sections.filter(s => s.id !== 'cost'));
  assert.equal(rest(b.Md), rest(a.Md)); assert.equal(JSON.stringify(b.Md.gov), JSON.stringify(a.Md.gov));
  // no price each entered: the steel items priced, the counted items not priced
  near(stepV(a.Md, 'xt'), 15 * NB * (V_CP + V_BRG) * K + 12 * WXF, 1e-6);
});

test('(d) studs over the splice plates left out; the every-girder report equals the girder report (one type)', () => {
  const S = ES.studCount({ zones: [{ name: 'Z', x1: 0, x2: 20, nr: 3, p: 12 }], gaps: [{ x: 10, a: 9, b: 11 }] });
  assert.deepEqual(J(S), { n: 54, gross: 60, lost: 6, zones: [{ name: 'Z', nr: 3, p: 12, L: 20, n: 60 }] });   // 3⌊240/12⌋ = 60; over 2 ft: 3⌈24/12⌉ = 6
  const { B, Md } = priced(), r = RB.govRows(B); assert.equal(r.studs.n, STUDS);
  const c = RB.allCost(B.P, [{ gi: 0, j: 1, label: 'Type: Girder 1', bom: r.bom, nst: r.nst, studs: r.studs, err: r.err }]);
  const step = (s, id) => { for (const q of s.subs) for (const it of q.items) if (it.type === 'steps') { const t = it.steps.find(z => z.id === id); if (t) return t.value; } return NaN; };
  near(step(c, 'all'), stepV(Md, 'all'));
  const cr = RB.costRow(B); assert.deepEqual(J(cr.bom), J(r.bom)); assert.equal(cr.nst, r.nst); assert.equal(cr.studs.n, STUDS);
});
