// Steel Bridge: the Cost estimate's other items (SBEST, 2026-12-09, engineer's request: "Add to estimate only"; prices per item type and per
// grade ("Both"); studs, splice bolts, cross-frames or diaphragms and bearings each; the prices on a Costs input tab). engine/estimate.js
// extras and report/builders.js costSec / allCost.
// (a) hand check of the built-in project (defaultProject: one girder type, no line assignment, priced on all N_b = 5 lines as the girder
//     steel is): every quantity from the plates of the Steel bill of materials (W = b t ℓ × 490/1728 lb), the stud zones, the splice bolts,
//     the frames and the supports, at made-up prices;
// (b) the price of an item: its type's price, else its grade's (p_<grade>), else the Steel price; a blank lump price: not priced; a price
//     that is not a number or negative: not used and listed;
// (c) estimate only: Auto design's cost (costOf / costNow) and every other report section unchanged by the estimate's prices; the girder
//     steel of the section equal to Auto design's "now" row; the section total = girder steel + other items;
// (d) studCount: Σ n_r⌊12L/p⌋ less the studs over the top flange splice plates (engine/studs.js r.lost); the every-girder report and
//     the girder's own report give the same estimate for a one-type project.
// Made-up bridges and prices only (the app's built-in example).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/splplace.js', 'engine/autodesign.js', 'engine/drawings.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js',
  'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js', 'engine/sheets.js', 'ui/deflection.js', 'ui/graphics.js', 'ui/gfxa.js', 'report/data.js', 'report/builders.js', 'engine/estimate.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel, AD = W.SBDAutoDesign, RB = W.SBDReportBuild, ES = W.SBDEstimate, J = v => JSON.parse(JSON.stringify(v));
const PRICES = { t_stf: '4.50', t_brg: '3.20', e_stud: '12', e_bolt: '9', e_brg: '2500' };   // made-up: $/lb, $ each; t_spl, t_xf, e_frame blank
const withP = (c) => { const P = M.defaultProject(); P.autodesign = { cost: { ...c } }; return P; };
const memo = new Map(), get = (k, f) => (memo.has(k) ? memo.get(k) : (memo.set(k, f()), memo.get(k)));
const build = P => { const B = W.SBDReportData.compute(P, 0), Md = RB.model(B, { detail: 'gov' }); return { B, Md, doc: W.SharedReport.build(Md) }; };
const base = () => get('base', () => build(withP({}))), priced = () => get('priced', () => build(withP(PRICES)));
const sec = Md => Md.sections.find(s => s.id === 'cost');
const stepV = (Md, id) => { for (const q of sec(Md).subs) for (const it of q.items) if (it.type === 'steps') { const s = it.steps.find(t => t.id === id); if (s) return s.value; } return NaN; };
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= (tol || 1e-6), `${m || ''} ${a} vs ${b}`);
const K = 490 / 1728;   // lb per in³

// the built-in project's quantities of one girder (Steel bill of materials), by hand
const V_STF = (62 + 15) * 6 * 0.5 * 60;   // type A 62 + type B 15 plates, 6 × 1/2 × 60 in: 13,860 in³
const V_BRG = 4 * 7 * 0.875 * 60 + 8 * 8 * 1 * 60;   // abutments 4 × 7 × 7/8 × 60 = 1,470; piers 8 × 8 × 1 × 60 = 3,840: 5,310 in³
const V_SPL = 4 * (16 * 0.4375 * 19.5 + 2 * 6.75 * 0.5625 * 19.5 + 16 * 0.625 * 25.5 + 2 * 6.75 * 0.75 * 25.5 + 2 * 57 * 0.4375 * 13.5);   // 4 splices × 1,471.078: 5,884.3125 in³
const BOLTS = 4 * 100, STUDS = 1096, NB = 5, NSUP = 4, FRAMES = 16 + 52;

test('(a) built-in project: hand check of every other item', () => {
  const { Md, doc } = priced(), P = withP(PRICES), it = RB.bomItems(priced().B);
  assert.deepEqual(J(doc.unresolved), []);
  near(V_STF, 13860); near(V_BRG, 5310); near(V_SPL, 5884.3125);
  near(V_STF * K, 3930.208, 0.001); near(V_BRG * K, 1505.729, 0.001); near(V_SPL * K, 1668.584, 0.001);
  assert.equal(ES.studCount(priced().B.fat.SR).n, STUDS);
  near(it.xf.tot * 1000, 36644.759, 0.001, 'frames (bill of materials, allowance included)'); assert.equal(it.xf.rows.reduce((a, q) => a + q.n, 0), FRAMES);
  const want = {
    stf: 4.50 * NB * V_STF * K,   // 88,429.69
    brg: 3.20 * NB * V_BRG * K,   // 24,091.67
    spl: 3.00 * NB * V_SPL * K,   // 25,028.76 (no type price, no grade 50W price: c_s = 3.00 default)
    bolt: 9 * NB * BOLTS,   // 18,000
    stud: 12 * NB * STUDS,   // 65,760
    xf: 3.00 * it.xf.tot * 1000,   // 109,934.28 (grade 36: no price; c_s)
    brgs: 2500 * NB * NSUP   // 50,000
  };
  near(want.stf, 88429.6875, 0.01); near(want.brg, 24091.6667, 0.01); near(want.spl, 25028.7598, 0.01); near(want.xf, 109934.2777, 0.01);
  const ids = ['x0', 'x1', 'x2', 'x3', 'x4', 'x5', 'x7'], keys = ['stf', 'brg', 'spl', 'bolt', 'stud', 'xf', 'brgs'];   // x6: the frames each, not priced
  ids.forEach((id, i) => near(stepV(Md, id), want[keys[i]], 1e-6, id + ' ' + keys[i]));
  const tx = Object.values(want).reduce((a, b) => a + b, 0);   // 381,244.39
  near(tx, 381244.3917, 0.01); near(stepV(Md, 'xt'), tx); near(stepV(Md, 'all'), 1532656.25 + tx, 1e-6, 'girder steel 1,532,656.25 + other items');
  const txt = W.SharedReport.text(doc);
  assert.match(txt, /Counted but not priced \(no price entered\): Cross-frames \(each\): 68/);
  assert.match(txt, /Total, estimate \(girder steel \+ other items\)/);
});

test('(b) the price of an item: type, else grade, else Steel; lump blank: not priced; not valid: listed', () => {
  const C = { steel: 3, p_50W: '3.40', t_stf: '' };
  assert.deepEqual(J(ES.lbPrice(C, 't_stf', '50W')), { p: 3.4, src: 'grade', g: '50W' });
  assert.deepEqual(J(ES.lbPrice({ ...C, t_stf: '5' }, 't_stf', '50W')), { p: 5, src: 'type', g: '50W' });
  assert.deepEqual(J(ES.lbPrice(C, 't_xf', '36')), { p: 3, src: 'steel', g: '36' });
  assert.deepEqual(J(ES.priceOf({ e_stud: 'abc' }, 'e_stud')), { v: null, bad: true }); assert.deepEqual(J(ES.priceOf({ e_stud: '-1' }, 'e_stud')), { v: null, bad: true });
  assert.deepEqual(J(ES.priceOf({ e_stud: '0' }, 'e_stud')), { v: 0, bad: false }); assert.deepEqual(J(ES.priceOf({}, 'e_stud')), { v: null, bad: false });
  const P = withP({ p_50W: '3.40' }), U = [{ who: 'G1', n: 2, it: { stf: [{ b: 6, t: 0.5, L: 60, n: 10 }], brg: [], spl: [] }, studs: { n: 100, gross: 100, lost: 0 } }];
  const X = ES.extras(P, U, { xf: null, nb: 2, nSup: 3 }, { cost: AD.settings(P).cost });
  const r = X.rows.find(q => q.k === 't_stf'); near(r.amt, 3.40 * 2 * 10 * 180 * K); assert.equal(r.src, 'grade');
  assert.equal(X.rows.find(q => q.k === 'e_stud').amt, null); assert.equal(X.rows.find(q => q.k === 'e_brg').qty, 6);
  assert.deepEqual(J(X.notPriced), ['Shear studs, G1: 200', 'Bearings: 6']);
  const Y = ES.extras(withP({ e_bolt: 'x' }), [], {}, {}); assert.deepEqual(J(Y.bad), ['Field splice bolt (e_bolt): "x"']);
  // the grades: the modules' own (stiffeners gS, splice gP or the top flange, angles gA, diaphragm gr)
  const Q = M.defaultProject(); Q.stiffeners = Q.stiffeners || M.defaultStiffeners(); Q.stiffeners.transverse.gS = '50'; Q.splices = { ...(Q.splices || {}), gP: 'HPS70W' };
  const G = ES.grades(Q); assert.equal(G.stf, '50'); assert.equal(G.spl, 'HPS70W'); assert.equal(G.xf, '36');
});

test('(c) estimate only: Auto design and every other section unchanged; the girder steel = Auto design\'s "now" row', () => {
  const a = base(), b = priced(), P = withP(PRICES), P0 = withP({});
  const L0 = AD.layoutOf(P), L1 = AD.layoutOf(P0);
  assert.equal(AD.costOf(L0, AD.settings(P), 62).total, AD.costOf(L1, AD.settings(P0), 62).total, 'Auto design\'s cost: the estimate\'s prices not read');
  assert.equal(AD.costOf(L0, AD.settings(P), 62).total, 1532656.25);
  near(stepV(b.Md, 'ad.cost'), 1532656.25); near(stepV(a.Md, 'ad.cost'), 1532656.25);
  const rest = Md => JSON.stringify(Md.sections.filter(s => s.id !== 'cost'));
  assert.equal(rest(b.Md), rest(a.Md)); assert.equal(JSON.stringify(b.Md.gov), JSON.stringify(a.Md.gov));
  // no prices entered: the steel items at the Steel price, the counted items not priced
  const tx0 = 3.00 * NB * (V_STF + V_BRG + V_SPL) * K + 3.00 * 36644.759248400234;
  near(stepV(a.Md, 'xt'), tx0, 1e-6);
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
