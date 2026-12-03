// SBLAT (2026-12-03; engineer decision 2026-12-03, ENGINEER_CHECKS GD6; a note, no check): apps/steel-bridge engine/crossframes.js endLat —
// the end diaphragms at the bearing lines (CFE) are not checked for the superstructure wind / seismic (3.10.9.2) forces transferred to the
// bearings. CFE carries a note saying so (on the Cross-frames tab and in the Report, every check's note) and one informational item.
// SBLAT2 (engineer 2026-12-03, "note only, no REVIEW"): the item has no status ('na', was 'warn'), labelled "Note: not checked"; CFE's
// status and the Summary are those of the other items. Cross-frame projects (no CFE): nothing.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js'].map(E)));
const M = W.SBDModel, CF = W.SBDCrossframes, FUI = W.SBDFramingUI;
const setD = (P, gi, D) => P.girders[gi].segments.forEach(s => { s.D = D; });
const dia = (P, v) => { FUI.ensure(P); FUI.setBrace(P, v); return P; };
const three = () => { const P = M.newProject(); P.xs.nb = 6; P.xs.bays = [9.5, 9.5, 9.5, 9.5, 9.5];
  M.setLines(P, 1, [0, 5]); M.setLines(P, 0, [1, 4]); P.girders[0].label = 'Mid'; setD(P, 1, 30); setD(P, 0, 36);
  const c = M.addType(P, 0, { label: 'Core', lines: [2, 3] }); setD(P, c, 42); return P; };
const NO = Object.fromEntries(['exec', 'basis', 'sum', 'proj', 'loads', 'an', 'defl', 'sec', 'flex', 'shear', 'fat', 'cn', 'spl', 'wd', 'rt', 'bom', 'sign'].map(k => [k, false]));

test('a channel / W end diaphragm: CFE has the note and one informational line (no status, no ratio); CFD has neither', () => {
  for (const v of ['ch', 'w']) {
    const C = FUI.build({ P: dia(M.defaultProject(), v), g: 0 }).C, e = C.find(c => c.id === 'CFE'), d = C.find(c => c.id === 'CFD');
    const L = e.items.filter(i => i.lat); assert.equal(L.length, 1); const it = L[0];
    assert.equal(it.st, 'na'); assert.equal(it.lbl, 'Note: not checked'); assert.equal(it.step, 'cf.cfe.lat'); assert.ok(it.r == null && !isFinite(it.demand));
    assert.match(it.loc, /superstructure wind \(3\.8\.1\.2\) and seismic connection force \(3\.10\.9\.2\)/);
    assert.ok(e.note.endsWith(CF.END_LAT)); assert.match(CF.END_LAT, /not checked for the lateral \(transverse\) forces/);
    const RK = { na: 0, pass: 1, adv: 2, warn: 3, fail: 4 }, w0 = e.items.filter(i => !i.lat).reduce((a, i) => (RK[i.st] > RK[a] ? i.st : a), 'na'); assert.equal(e.status, w0, 'the status of the other items (no REVIEW from the note)'); assert.ok(!e.items[e.gov].lat);
    assert.ok(!d.items.some(i => i.lat) && !String(d.note).includes(CF.END_LAT));
    assert.equal(C.indexOf(e), C.indexOf(d) + 1, 'the order of the checks unchanged');
  }
});

test('bay depth groups: one line and one note for CFE (not one per group)', () => {
  const C = FUI.build({ P: dia(three(), 'w'), g: 0 }).C, e = C.find(c => c.id === 'CFE');
  assert.equal(e.items.filter(i => i.lat).length, 1); assert.equal(e.note.split(CF.END_LAT).length, 2);
});

test('cross-frames (no end diaphragm): no CFE, no line', () => {
  const C = FUI.build({ P: M.defaultProject(), g: 0 }).C; assert.ok(!C.some(c => c.id === 'CFE')); assert.ok(!C.some(c => c.items.some(i => i.lat)));
});

test('the Report: the CFE row "Note: not checked" and the note in the Framing section', () => {
  const RB = W.SBDReportData.compute(dia(M.defaultProject(), 'w'), 0, { want: { frm: true } }), Mo = W.SBDReportBuild.model(RB, { detail: 'gov', include: NO });
  const ck = Mo.sections[0].subs.find(s => s.id === 'ck'), rows = ck.items.find(i => i.type === 'table').rows.filter(r => /^CFE /.test(r[0]));
  assert.ok(rows.some(r => r[5] === 'Note: not checked'));
  assert.ok(ck.items.some(i => i.type === 'note' && /not checked for the lateral \(transverse\) forces/.test(i.text || '')));
});
