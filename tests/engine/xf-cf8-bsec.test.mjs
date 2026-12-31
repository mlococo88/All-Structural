// SBBS (2026-11-13; display only): apps/steel-bridge engine/crossframes.js checks CF8 — the web distortion stiffness β_sec is a term of the
// torsional brace system stiffness β_T (AASHTO LRFD 10th Ed. Eq. 6.7.4.2.2-6, springs in series), not a requirement of its own (the requirement
// is Eq. 6.7.4.2.2-1, (β_T)act ≥ (β_T)req). Its item had the status 'pass' hard-coded and was shown "OK" at any ratio (1.235 in the three-type
// 30 / 36 / 42 case). Now: no status of its own ('na'), labelled "component (see β_T)" on the tab and in the Report; the ratio is shown as before.
// The check's status and governing item are unchanged (β_T ≤ β_sec, so the system row's ratio is always the larger).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js'].map(E)));
const M = W.SBDModel, FUI = W.SBDFramingUI;
const setD = (P, gi, D) => P.girders[gi].segments.forEach(s => { s.D = D; });
const three = () => { const P = M.newProject(); P.xs.nb = 6; P.xs.bays = [9.5, 9.5, 9.5, 9.5, 9.5];
  M.setLines(P, 1, [0, 5]); M.setLines(P, 0, [1, 4]); P.girders[0].label = 'Mid'; setD(P, 1, 30); setD(P, 0, 36);
  const c = M.addType(P, 0, { label: 'Core', lines: [2, 3] }); setD(P, c, 42); return P; };
// SBPSB (2026-12-31): with β_sec by Eq. -12 the three-type case has a β_sec ratio of 0.01; a very shallow frame (h = 6 in, connection plate 3.5 in wide, 60 in web) has one above 1
const low = () => { const P = M.defaultProject(); P.crossframes.h = 6; P.stiffeners.transverse.types.B.bt = 3.5; return P; };
const NO = Object.fromEntries(['exec', 'basis', 'sum', 'proj', 'loads', 'an', 'defl', 'sec', 'flex', 'shear', 'fat', 'cn', 'spl', 'wd', 'rt', 'bom', 'sign'].map(k => [k, false]));

test('a very shallow frame: a β_sec ratio above 1 is labelled a component of β_T, not "OK"; the system row fails, CF8 fails', () => {
  const B = FUI.build({ P: low(), g: 0 }), c = B.C.find(q => q.id === 'CF8'), [br, sec, g, T] = c.items;
  assert.equal(sec.loc, 'Web distortion, β_sec'); assert.equal(sec.st, 'na'); assert.equal(sec.lbl, 'component (see β_T)'); assert.equal(sec.step, 'cf.sb.bsec');
  // h_t = (60 + 1.125 − 0.75 − 6)/2 = 27.1875, h_b = 26.8125 in; t_s b_s³/12 = 0.5(3.5)³/12 = 1.7865
  const f = x => 3.3 * 29000 / x * (60 / x) ** 2 * (1.5 * x * 0.5625 ** 3 / 12 + 0.5 * 3.5 ** 3 / 12), bs = 1 / (1 / f(27.1875) + 1 / f(26.8125)); assert.ok(Math.abs(sec.capacity - bs) < 1e-3 && Math.abs(sec.r - B.R.SB.bReq / bs) < 1e-9, `r = ${sec.r}`); assert.ok(sec.r > 1); assert.equal(sec.cells[2], sec.r.toFixed(2));
  assert.equal(T.loc, 'System, β_T'); assert.equal(T.st, 'fail'); assert.ok(T.r > sec.r, 'β_T ≤ β_sec: the system ratio is the larger');
  assert.equal(c.status, 'fail'); assert.equal(c.gov, 3, 'the system row governs'); assert.equal(br.st, 'na'); assert.equal(g.st, 'na'); assert.equal(br.lbl, 'component (see β_T)'); assert.equal(g.lbl, 'component (see β_T)');   // SBBG (2026-11-13): β_br and β_g too (were 'pass')
  // the Report's check table: the status cell of the β_sec row is the label
  const RB = W.SBDReportData.compute(low(), 0, { want: { frm: true } }), Mo = W.SBDReportBuild.model(RB, { detail: 'gov', include: NO });
  const rows = Mo.sections[0].subs.find(s => s.id === 'ck').items.find(i => i.type === 'table').rows.filter(r => /^CF8 /.test(r[0]));
  assert.equal(rows.length, 4); assert.equal(rows[1][5], 'component (see β_T)'); assert.equal(rows[3][5], 'Fail'); assert.equal(rows[0][5], 'component (see β_T)'); assert.equal(rows[2][5], 'component (see β_T)');   // SBBG
});

test('β_sec below the requirement (Exterior) and β_sec infinite (bracing ≥ 0.8 of the girder depth): the same label; CF8 passes', () => {
  const c = FUI.build({ P: three(), g: 1 }).C.find(q => q.id === 'CF8'), sec = c.items[1];
  assert.equal(sec.lbl, 'component (see β_T)'); assert.ok(sec.r < 1); assert.equal(c.status, 'pass'); assert.equal(c.items[c.gov].loc, 'System, β_T');
  const d = FUI.build({ P: M.defaultProject(), g: 0 }).C.find(q => q.id === 'CF8'), s0 = d.items[1];
  assert.equal(s0.lbl, 'component (see β_T)'); assert.equal(s0.cells[0], '∞'); assert.equal(d.items[d.gov].loc, 'System, β_T');
});
