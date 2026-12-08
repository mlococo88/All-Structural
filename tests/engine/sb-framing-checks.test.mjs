// F-4 (2026-12-08): apps/steel-bridge engine/framing.js xChecks, the framing checks X1–X5 ported from Preliminary sizing's framingChecks
// (archived Steel Bridge Design, pl-src; parity on 1320 layouts in framing.test.mjs). Here: they follow CF1–CF11 in the Cross-frames check list
// (ui/framing.js build), the Report's check table and the Summary: an X1 failure (no ratio) is the Cross-frames cell's FAIL and the verdict's;
// X2–X5 warnings make the cell REVIEW and are listed; a layout that passes leaves the cell as before. Hand checks on the built-in project.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E)));
W.SBDReportData.install();
const M = W.SBDModel, FUI = W.SBDFramingUI, S = W.SBDSummary;
const proj = (sk, orient) => { const P = M.newProject(); if (!P.framing) P.framing = M.defaultFraming(); if (sk != null) P.xs.skews = P.xs.skews.map(() => sk); if (orient) P.framing.orient = orient; return P; };
const sum = (P, gi) => { const k = S.modOf('cf').k; return S.cells(P, gi, { [k]: S.run(P, gi, k) }); };
const NO = Object.fromEntries(['exec', 'basis', 'sum', 'proj', 'loads', 'an', 'defl', 'sec', 'flex', 'shear', 'fat', 'cn', 'spl', 'wd', 'rt', 'bom', 'sign'].map(k => [k, false]));
const rptRows = (P, gi) => { const B = W.SBDReportData.compute(P, gi, { want: { frm: true } }), Mo = W.SBDReportBuild.model(B, { detail: 'gov', include: NO });
  return Mo.sections[0].subs.find(s => s.id === 'ck').items.find(i => i.type === 'table').rows.filter(r => /^X[1-5] /.test(r[0])); };
const X = C => C.filter(c => /^X[1-5]$/.test(c.id));

test('built-in project (no skew): X1–X5 follow CF1–CF11; X1, X2, X4 pass, X3 and X5 not applicable; the Summary cell is not changed by them', () => {
  const P = proj(), C = FUI.build({ P, g: 0 }).C, ids = [...C.map(c => c.id)];
  assert.deepEqual([...ids.slice(-5)], ['X1', 'X2', 'X3', 'X4', 'X5']); assert.ok(ids.indexOf('CF11') < ids.indexOf('X1'));
  assert.deepEqual([...X(C).map(c => c.status)], ['pass', 'pass', 'na', 'pass', 'na']);
  // X2 hand check: span 1, 25 ft target spacing, frames at L/(n+1): L_b = 24.20 ft ≤ 25 ft; X4: frames 2.20 ft from the top flange transition at 88 ft ≥ 2.00 ft
  const x2 = X(C)[1].items[0], x4 = X(C)[3].items[0]; assert.equal(x2.cells[0], 'L_b = 24.20 ft'); assert.equal(x4.cells[0], 'd = 2.20 ft'); assert.equal(x4.cells[1], '≥ 2.00 ft');
  const G = sum(P, 0); assert.ok(!/^X/.test(G.cells.cf.check || ''), G.cells.cf.check); assert.ok(!G.warn.some(w => / X[1-5] /.test(w)));
  assert.equal(rptRows(P, 0).length, 3 + 3 + 1 + 5 + 1, 'X1 3 spans, X2 3 spans, X3 n/a, X4 5 girders, X5 n/a');
});

test('hand check, 28° skews with the orientation set Parallel: X1 fails every span (6.7.4.2.1: normal over 20°); Summary FAIL on X1; Report FAIL', () => {
  const P = proj(28, 'parallel'), C = FUI.build({ P, g: 0 }).C, x1 = X(C)[0];
  assert.equal(x1.status, 'fail'); assert.equal(x1.items.length, 3);
  x1.items.forEach((it, k) => { assert.equal(it.loc, `Span ${k + 1} (θ = 28.00°)`); assert.deepEqual([...it.cells], ['parallel to the skew', 'normal (θ > 20°)']); assert.equal(it.st, 'fail'); assert.equal(it.r, undefined); });
  const G = sum(P, 0); assert.equal(G.cells.cf.st, 'fail'); assert.match(G.cells.cf.check, /^X1 Intermediate cross-frame orientation/);
  const V = S.overall(P, [G]); assert.ok(V.n.fail >= 1 || /FAIL/i.test(JSON.stringify(V).slice(0, 4000)));
  const R = rptRows(P, 0).filter(r => /^X1 /.test(r[0])); assert.equal(R.length, 3); R.forEach(r => assert.match(String(r[r.length - 1]), /FAIL/i));
});

test('hand check, 28° skews, orientation Automatic: X1 normal passes; X5 d_1 = 9.45 ft ≥ max(4b_f = 6.00, 0.4L_b = 9.45); X4 warns 1.66 ft < 2.00 ft at the splices (listed; the cell is governed by CF3 1.055 as before)', () => {
  const P = proj(28), C = FUI.build({ P, g: 0 }).C, [x1, , x3, x4, x5] = X(C);
  assert.equal(x1.status, 'pass'); assert.equal(x3.status, 'pass');
  const a1 = x5.items[0]; assert.equal(a1.loc, 'Span 1, Abut. 1 end, G5'); assert.equal(a1.cells[0], 'd₁ = 9.45 ft'); assert.equal(a1.cells[1], '≥ 9.45 ft (4b_f = 6.00, 0.4L_b = 9.45)'); assert.equal(a1.st, 'pass');
  // 4b_f: b_f = 18 in → 4(18)/12 = 6.00 ft; L_b: the first to the second intermediate frame on G5, 23.63 ft → 0.4(23.63) = 9.45 ft
  const w = x4.items.filter(it => it.st === 'warn'); assert.deepEqual([...w.map(it => it.loc)], ['G1, field splice at 278.00 ft', 'G5, field splice at 82.00 ft']); w.forEach(it => assert.equal(it.cells[0], 'd = 1.66 ft'));
  const G = sum(P, 0); assert.ok(!/^X/.test(G.cells.cf.check || ''), 'warnings do not govern'); assert.ok(G.cells.cf.nWarn >= 2);
  assert.ok(G.warn.some(t => /X4 Clearance from cross-frames to field splices and flange transitions, G1, field splice at 278\.00 ft: Warning\./.test(t)), G.warn.join('\n'));
});

test('owner rule (CTDOT, 28° skews): Automatic follows it (normal, staggered), X1 passes; Normal frames set by hand contiguous fail X1 (BRSDM V2 6.7.4.2)', () => {
  const P = proj(28); P.ownerRules = { ...(P.ownerRules || {}), owner: 'CTDOT' };
  const x1 = X(FUI.build({ P, g: 0 }).C)[0]; assert.match(x1.ref, /6\.7\.4\.2\.1; .*CTDOT/); assert.equal(x1.status, 'pass', JSON.stringify(x1.items));
  const Q = proj(28, 'normal'); Q.ownerRules = { ...(Q.ownerRules || {}), owner: 'CTDOT' }; Q.framing.arrange = 'contiguous';
  const y1 = X(FUI.build({ P: Q, g: 0 }).C)[0]; assert.equal(y1.status, 'fail'); assert.equal(y1.items[0].cells[1], 'normal, staggered');
});
