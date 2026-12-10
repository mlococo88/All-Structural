// Steel Bridge Report: Cost estimate (SBCOST, 2026-12-07, engineer's request "Girder steel, as Auto design"; a new reported value, no check
// and no existing result changed). The girder steel priced by Auto design's price list (P.autodesign.cost, engine/autodesign.js DEF.cost) and
// its formula (engine/autodesign.js costNow = costOf + candSteps): C = c_s W + N(c_tr n_tr + c_sp n_sp + c_st n_st).
// (a) hand check of the built-in project (defaultProject, one girder, no line assignment: Auto design's "now" row) and of a new project
//     (newProject: Interior on G2–G4, Exterior on G1, G5, the same plates): the quantities and the total;
// (b) the report's number equals Auto design's current-design cost (run()'s cur: costOf(layoutOf(P), settings(P), evaluate(P).nStiff); for
//     girder types, the "now" row of each type's run, typeProject, × its lines / N_b), and the report's n_st equals evaluate's count;
// (c) a price changes the cost only: every other section of the report is unchanged;
// (d) the section is in the Report tab's section list (a saved section choice without the key: on), left out with include.cost = false and
//     not in the Summary's cells model; the every-girder report has it too, with the same total.
// Made-up bridges only (the app's built-in example).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js', 'section-fill.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/splplace.js', 'engine/autodesign.js', 'engine/drawings.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js', 'engine/sheets.js', 'ui/deflection.js', 'ui/graphics.js', 'ui/gfxa.js', 'report/data.js', 'report/builders.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel, AD = W.SBDAutoDesign, RB = W.SBDReportBuild, J = v => JSON.parse(JSON.stringify(v));
const build = (P, g, o) => { const B = W.SBDReportData.compute(P, g || 0), Md = RB.model(B, { detail: 'gov', ...(o || {}) }), doc = W.SharedReport.build(Md); return { B, Md, doc, txt: W.SharedReport.text(doc) }; };
const memo = new Map(), get = (k, f) => (memo.has(k) ? memo.get(k) : (memo.set(k, f()), memo.get(k)));
const P0 = () => M.defaultProject(), PN = () => M.newProject();
const one = () => get('one', () => build(P0())), two = () => get('two', () => build(PN()));
const sec = Md => Md.sections.find(s => s.id === 'cost');
const table = Md => sec(Md).subs.find(q => q.id === 't').items.find(i => i.type === 'table');
const totalOf = Md => +String(table(Md).rows[table(Md).rows.length - 1].cells[3].t).replace(/,/g, '');
const stepV = (Md, id) => { for (const q of sec(Md).subs) for (const it of q.items) if (it.type === 'steps') { const s = it.steps.find(t => t.id === id); if (s) return s.value; } return NaN; };
// Auto design's current design, as run() prices it (cur = { L: layoutOf(P), E: evaluate(P, screen), cost: costOf(L, S, E.nStiff) })
const adNow = Q => { const L0 = AD.layoutOf(Q), E0 = AD.evaluate(Q, { level: 'screen', ctx: { L0, maxIt: 10, ll: new Map() } }); return { E0, c: AD.costOf(L0, AD.settings(Q), E0.nStiff) }; };

test('(a) built-in project: C = c_b m_g W + c_b m_stf m_g W_st + N_b(c_tr n_tr + c_sp n_sp), hand check (SBPRICE)', () => {
  const { Md, doc } = one(), P = P0();
  assert.deepEqual(J(doc.unresolved), []);
  // plates (Girders & plates): 16 × 3/4 top, 60 × 9/16 web, 16 × 1 1/8 bottom over 0–88, 128–232, 272–360 ft (280 ft): A = 12 + 33.75 + 18 = 63.75 in²;
  // pier zones 18 × 1 1/2, 60 × 9/16, 18 × 2 over 88–128, 232–272 ft (80 ft): A = 27 + 33.75 + 36 = 96.75 in²
  const Wline = (63.75 * 280 + 96.75 * 80) * 490 / 144;   // 25,590 in²·ft × 3.403 = 87,077.08 lb
  assert.ok(Math.abs(Wline - 87077.0833) < 0.01);
  // N_b = 5; n_tr = 8 (top and bottom at 88, 128, 232, 272 ft; the field splices at 82, 145, 215, 278 ft are away from them); n_sp = 4;
  // n_st = 62 (the Shear & stiffeners bays: 4,4,4,4,3,4,4,4,4,4,4,4,4,4,4,3)
  assert.equal(P.xs.nb, 5); assert.deepEqual(J(P.framing.splices), [82, 145, 215, 278]);
  // SBPRICE (2026-12-09): 50W throughout (m_g = 1.00), base 6.00 $/lb; stiffener type A 6 × 1/2 one side, length D = 60 in:
  // W_st = 5(62)(1)(6)(0.5)(60)(490/1728) = 15,822.92 lb; C = 6.00(435,385.42) + 6.00(2.5)(15,822.92) + 5(1,500(8) + 6,000(4))
  //   = 2,612,312.50 + 237,343.75 + 180,000 = 3,029,656.25   (before SBPRICE: 3.00 W + 5(1,500(8) + 6,000(4) + 150(62)) = 1,532,656.25)
  const Wst = 5 * 62 * 6 * 0.5 * 60 * 490 / 1728, C = 6.00 * 5 * Wline + 6.00 * 2.5 * Wst + 5 * (1500 * 8 + 6000 * 4);
  assert.ok(Math.abs(Wst - 15822.9167) < 0.001); assert.ok(Math.abs(C - 3029656.25) < 0.01);
  assert.ok(Math.abs(stepV(Md, 'ad.wLine') - Wline) < 1e-6); assert.ok(Math.abs(stepV(Md, 'ad.w') - 5 * Wline) < 1e-6); assert.ok(Math.abs(stepV(Md, 'ad.cost') - C) < 1e-6);
  const R = table(Md).rows.map(r => (Array.isArray(r) ? r : r.cells).map(c => (c && typeof c === 'object' ? c.t : c)));
  assert.deepEqual(J(R.slice(0, 7)), [['Girder plates, top flange (grade 50W)', '93,917 lb', '6.00 per lb', '563,500'], ['Girder plates, bottom flange (grade 50W)', '134,750 lb', '6.00 per lb', '808,500'],
    ['Girder plates, web (grade 50W)', '206,719 lb', '6.00 per lb', '1,240,313'], ['Intermediate transverse stiffeners (grade 50W)', '15,823 lb', '15.00 per lb', '237,344'],
    ['Flange transitions', '5 × 8 = 40', '1,500 each', '60,000'], ['Field splice locations', '5 × 4 = 20', '6,000 each', '120,000'], ['Total, girders (plates, intermediate stiffeners, transitions, splices)', '', '', '3,029,656']]);
  const t = sec(Md).subs.map(q => q.title);
  assert.deepEqual(J(t), ['Summary: total weight, total cost, average unit cost', 'Price list (Costs tab)',   /* SBEST (2026-12-09): the prices are entered on the Costs input tab */  `Girder steel: Type: ${P.girders[0].label || P.girders[0].id} plates on all 5 girder lines`, 'Quantities, prices and amounts', 'Scope and assumptions']);
});

test('(a) new project (two girder types on their lines): each type × its lines, added', () => {
  const { Md, doc } = two(), Wline = (63.75 * 280 + 96.75 * 80) * 490 / 144, per = 6.00 * Wline + 6.00 * 2.5 * 62 * 180 * 490 / 1728 + 1500 * 8 + 6000 * 4;   // 522,462.50 + 47,468.75 + 36,000 = 605,931.25 per girder line
  assert.deepEqual(J(doc.unresolved), []);
  assert.ok(Math.abs(stepV(Md, 'ad.cost') - 3 * per) < 1e-6, 'Interior, 3 lines: 1,817,793.75');   // the first steps found: the Interior type
  assert.ok(Math.abs(totalOf(Md) - Math.round(5 * per)) < 0.5, '3 + 2 lines = 3,029,656.25');
  assert.match(W.SharedReport.text(doc), /Type: Interior on G2, G3, G4[\s\S]*Type: Exterior on G1, G5/);
});

test('(b) equal to Auto design\'s current-design cost (the "now" row), and n_st equal to its count', () => {
  const P = P0(), A = adNow(P), { Md, B } = one();
  assert.equal(A.E0.nStiff, 62); assert.equal(stepV(Md, 'ad.cost'), A.c.total); assert.ok(Math.abs(A.c.total - 3029656.25) < 1e-6);
  assert.equal(B.shear.bays.reduce((a, q) => a + q.n, 0), A.E0.nStiff, 'report n_st (its Shear & stiffeners result) = evaluate\'s');
  assert.equal(W.SBDShearUI.stiffCount(P, 0), A.E0.nStiff, 'stiffCount (no analysis) = evaluate\'s');
  // girder types: the "now" row of each type's run (typeProject) prices the type on N_b lines; the report: × N_t / N_b, added
  const Q = PN(), N = Q.xs.nb, T = Q.girders.map((g, t) => adNow(AD.typeProject(J(Q), t))), { Md: M2, B: B2 } = two();
  const want = T.reduce((a, r, t) => a + r.c.total * M.typeLines(Q, t).length / N, 0);
  assert.ok(Math.abs(totalOf(M2) - Math.round(want)) < 0.5, `${totalOf(M2)} vs ${want}`);
  T.forEach((r, t) => assert.equal(W.SBDShearUI.stiffCount(Q, t), r.E0.nStiff, `type ${t}: n_st`));
  assert.equal(B2.shear.bays.reduce((a, q) => a + q.n, 0), T[0].E0.nStiff);
});

test('stiffCount equals the Shear & stiffeners result: per-bay entries and an unstiffened web', () => {
  const P = P0(); P.stiffeners = P.stiffeners || M.defaultStiffeners(); const ly = P.stiffeners.layout;
  ly.mode = 'bays'; ly.bays = [{ g: 1, a: 0, b: 22, n: 7 }];   // a made-up entry: the first bay with 7 stiffeners (needs a bay 0–22 ft; else the uniform count)
  const S1 = W.SBDShearUI.build({ P: J(P), g: 0, src: 'analysis' }); assert.equal(W.SBDShearUI.stiffCount(P, 0), S1.bays.reduce((a, q) => a + q.n, 0));
  const U = P0(); U.stiffeners = U.stiffeners || M.defaultStiffeners(); U.stiffeners.layout.web = 'unstiffened';
  assert.equal(W.SBDShearUI.stiffCount(U, 0), 0); assert.equal(W.SBDShearUI.build({ P: J(U), g: 0, src: 'analysis' }).bays.reduce((a, q) => a + q.n, 0), 0);
});

test('(c) a price changes the cost only: every other section unchanged', () => {
  const P = P0(); P.autodesign = { price: { base: '7.00' } };   // made-up base price: 7.00 dollars per lb
  const a = one(), b = build(P), Wb = 5 * (63.75 * 280 + 96.75 * 80) * 490 / 144, Wst = 5 * 62 * 180 * 490 / 1728;
  assert.ok(Math.abs(stepV(b.Md, 'ad.cost') - stepV(a.Md, 'ad.cost') - 1.00 * (Wb + 2.5 * Wst)) < 1e-6, 'ΔC = Δc_b (W + m_stf W_st)');
  assert.equal(stepV(b.Md, 'ad.w'), stepV(a.Md, 'ad.w'));
  const rest = Md => JSON.stringify(Md.sections.filter(s => s.id !== 'cost'));
  assert.equal(rest(b.Md), rest(a.Md));
  assert.equal(JSON.stringify(b.Md.gov), JSON.stringify(a.Md.gov));
});

test('(d) section list, include, the Summary\'s cells model and the every-girder report', () => {
  const ids = RB.SECTIONS.map(s => s[0]); assert.equal(ids.slice(-4).join(' '), 'bom cost dbas sign');   // DBAS (2026-12-09): the design-basis appendix before the sign-off
  const { B, Md } = one();
  assert.ok(sec(Md), 'on by default: a saved section choice without the key (ui/report.js incOf: absent = on)');
  assert.ok(!RB.model(B, { detail: 'gov', include: { cost: false } }).sections.some(s => s.id === 'cost'), 'left out when unticked');
  assert.ok(!RB.model(B, { detail: 'gov', cells: true }).sections.some(s => s.id === 'cost'), 'not in the Summary\'s cells model (SPD)');
  const r = RB.govRows(B); assert.equal(r.nst, 62);
  const A = RB.allModel(B.P, [{ gi: 0, j: 1, label: 'Type: Girder 1', rows: r.rows, err: r.err, sum: r.sum, bom: r.bom, nst: r.nst }]), c = A.sections.find(s => s.id === 'cost');
  assert.ok(c); assert.equal(A.sections[A.sections.length - 1].id, 'cost');
  assert.equal(totalOf({ sections: [c] }), totalOf(Md));
});
