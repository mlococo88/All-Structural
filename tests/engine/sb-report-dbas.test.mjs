// DBAS (2026-12-09; engineer, F-11: "build from the app"): the Report's "Appendix: design basis by module", generated from the report's own
// sections (report/builders.js dbasis). Report only, no calculation. The app's built-in example.
//   1. one subsection per module section included, in report order, after "How this appendix is made"; before the Sign-off;
//   2. each lists the articles that section's worked steps cite (the same set as citedRefs of that section), its subsections as §n.m links,
//      and its assumption notes with a link to where each is stated; every link resolves;
//   3. a module left out of the report is left out of the appendix; the appendix off: no section, the other sections unchanged.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js', 'section-fill.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/autodesign.js', 'engine/drawings.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js', 'engine/sheets.js', 'ui/deflection.js', 'ui/graphics.js', 'ui/gfxa.js', 'report/data.js', 'report/builders.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel, RB = W.SBDReportBuild, SR = W.SharedReport, J = v => JSON.parse(JSON.stringify(v));
const B = W.SBDReportData.compute(M.defaultProject(), 0);
const MODS = ['loads', 'an', 'defl', 'sec', 'hyb', 'flex', 'shear', 'fat', 'cn', 'frm', 'spl', 'wd', 'dk', 'rt'];

test('DBAS: one subsection per module, in report order, each with its articles, its subsections linked and its assumptions; every link resolves', () => {
  const Md = RB.model(B, { detail: 'gov' }), doc = SR.build(Md), ids = Md.sections.map(s => s.id);
  assert.equal(ids[ids.length - 2], 'dbas'); const A = Md.sections.find(s => s.id === 'dbas');
  const mods = ids.filter(k => MODS.includes(k)); assert.deepEqual(J(A.subs.map(q => q.id)), J(['i', ...mods]));
  mods.forEach(k => { const sc = Md.sections.find(s => s.id === k), q = A.subs.find(u => u.id === k), t = q.items.map(it => it.text).join(' | ');
    assert.equal(q.title, sc.title); assert.match(t, /^Specification: /);
    sc.subs.forEach(u => { assert.ok(u.key, `${k}/${u.id} has an anchor`); assert.ok(t.includes(`${u.title} [[${u.key}]]`), `${k}: ${u.title} linked`); }); });
  const flex = A.subs.find(q => q.id === 'flex').items[0].text; assert.match(flex, /AASHTO LRFD 10th Ed\. \(2024\), Arts\. .*6\.10/);
  assert.ok(A.subs.some(q => /Assumptions and decisions stated in this section: .+\(stated in \[\[/.test((q.items[2] || {}).text || '')), 'some section states assumptions');
  assert.deepEqual(J(doc.dup || []), [], 'no duplicate anchor'); assert.deepEqual(J(doc.unresolved || []), [], 'every link resolves');
});

test('DBAS: a module left out is not in the appendix; the appendix off leaves the other sections unchanged', () => {
  const Mx = RB.model(B, { detail: 'gov', include: { flex: false } }), A = Mx.sections.find(s => s.id === 'dbas'); assert.ok(!A.subs.some(q => q.id === 'flex'));
  const M0 = RB.model(B, { detail: 'gov', include: { dbas: false } }), M1 = RB.model(B, { detail: 'gov' });
  assert.ok(!M0.sections.some(s => s.id === 'dbas'));
  assert.equal(JSON.stringify(M0.gov), JSON.stringify(M1.gov), 'the governing rows unchanged');
});
