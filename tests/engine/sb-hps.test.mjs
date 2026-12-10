// Steel Bridge HPSW (2026-12-03, engineer decision): RIDOT BDM 6.2.1, HPS steel (Grades HPS50W, HPS70W) only with the written approval of
// the State Bridge Engineer. Owner rule RIDOT steel.hps (kind should-warning, engine/owners.js) and SBDOwners.hps(P): a WARNING (model
// warning at materials.steel.<plate>, the Materials tab, the Report's Basis of design) when a RIDOT project uses an HPS grade on any plate;
// never an error, and no check result changes.
//   CHECK CASE: the default project, owner RIDOT, bottom flange HPS70W: one warning naming "HPS70W (bottom flange)", path
//   materials.steel.bot; no input error (the rule is read only by SBDOwners.hps). Owner AASHTO or CTDOT with HPS70W, or RIDOT with 50W
//   everywhere: no warning.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', ...['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
W.SBDReportData.install();
const M = W.SBDModel, OW = W.SBDOwners, J = v => JSON.parse(JSON.stringify(v));
const RIDOT = { owner: 'RIDOT', eta: { D: 'no', R: 'no', I: 'no', eD: 1, eR: 1, eI: 1 } };
const prj = (owner, bot) => { const P = J(M.defaultProject()); P.ownerRules = owner === 'RIDOT' ? J(RIDOT) : { owner, eta: {} }; P.materials.steel.bot = bot; return P; };

test('HPSW: RIDOT steel.hps rule (should-warning) and the warning on an HPS plate; none for other owners or grades', () => {
  const r = OW.rule('RIDOT', 'steel.hps'); assert.ok(r); assert.equal(r.kind, 'should-warning'); assert.equal(OW.cite(r), 'RIDOT BDM 6.2.1');
  assert.deepEqual(J(r.value.grades), ['HPS50W', 'HPS70W']); assert.equal(OW.rule('CTDOT', 'steel.hps'), null); assert.equal(OW.rule('MassDOT', 'steel.hps'), null);
  const P = prj('RIDOT', 'HPS70W'), V = M.validate(P), h = OW.hps(P);
  assert.equal(V.errors.length, 0, JSON.stringify(V.errors));
  const w = V.warnings.filter(q => /State Bridge Engineer/.test(q.msg)); assert.equal(w.length, 1); assert.equal(w[0].path, 'materials.steel.bot');
  assert.match(w[0].msg, /^RIDOT BDM 6\.2\.1: .*HPS70W \(bottom flange\).*Warning only/); assert.equal(h.msg, w[0].msg);
  const P2 = prj('RIDOT', '50W'); P2.materials.steel.web = 'HPS50W'; assert.match(OW.hps(P2).msg, /HPS50W \(web\)/);
  for (const Q of [prj('RIDOT', '50W'), prj('AASHTO', 'HPS70W'), prj('CTDOT', 'HPS70W')]) { assert.equal(OW.hps(Q), null); assert.equal(M.validate(Q).warnings.filter(q => /State Bridge Engineer/.test(q.msg)).length, 0); }
});

test('HPSW: the Report\'s Basis of design carries the warning (not with 50W)', () => {
  const P = prj('RIDOT', 'HPS70W'), B = W.SBDReportData.compute(P, 0, { src: 'analysis' }), m = W.SBDReportBuild.model(B, { detail: 'gov' }), tx = W.SharedReport.text(W.SharedReport.build(m));
  assert.match(tx, /Warning \(not a failure\): RIDOT BDM 6\.2\.1: High performance steel/);
  const tx0 = W.SharedReport.text(W.SharedReport.build(W.SBDReportBuild.model(W.SBDReportData.compute(prj('RIDOT', '50W'), 0, { src: 'analysis' }), { detail: 'gov' })));
  assert.doesNotMatch(tx0, /RIDOT BDM 6\.2\.1: High performance steel/);   // OWV (2026-12-10): not /State Bridge Engineer/: the Summary's "Owner approvals / waivers needed" quotes it for the RIDOT overhang
});

// OWHPS (2026-12-10, engineer: "the approval list doesn't include the high strength steel"): the HPS rule is listed in the owner approvals /
// waivers needed (Summary tab card, ui/summary.js waiveRows; the Report's section of the same name, report/builders.js), a Warning row
// "Materials: … State Bridge Engineer …" with the plates named; none without an HPS plate or for other owners.
test('OWHPS: the HPS approval is listed in the owner approvals / waivers (Summary and Report)', () => {
  const W2 = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'owner-geometry.js', ...['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
    'engine/ownergeo.js', 'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
    'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
    'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js', 'report/summary.js', 'ui/summary.js'].map(E));
  const rowsOf = P => (W2.SBDSummaryUI.waiveRows(P, []) || { rows: [] }).rows.filter(r => /^Materials: .*State Bridge Engineer/.test(r.what));
  const R = rowsOf(prj('RIDOT', 'HPS70W')); assert.equal(R.length, 1); assert.equal(R[0].sev, 'warn'); assert.match(R[0].what, /^Materials: .*HPS70W \(bottom flange\)$/);
  assert.equal(R[0].ref, 'RIDOT BDM 6.2.1'); assert.equal(R[0].tab, 'mat'); assert.equal(R[0].inTab, true);
  assert.equal(rowsOf(prj('RIDOT', '50W')).length, 0); assert.equal(W2.SBDSummaryUI.waiveRows(prj('AASHTO', 'HPS70W'), []), null);
  W2.SBDReportData.install();
  const T = P => { const B = W2.SBDReportData.compute(P, 0, { src: 'analysis' }); return W2.SharedReport.text(W2.SharedReport.build(W2.SBDReportBuild.model(B, {}))); };
  const t = T(prj('RIDOT', 'HPS70W')), i = t.search(/Owner approvals \/ waivers needed \(RIDOT\)/); assert.ok(i >= 0, 'the Report section');
  assert.match(t.slice(i, i + 20000), /Materials: High performance steel .*State Bridge Engineer\. This design: HPS70W \(bottom flange\)/);
  const t2 = T(prj('RIDOT', '50W')), i2 = t2.search(/Owner approvals \/ waivers needed \(RIDOT\)/); assert.doesNotMatch(t2.slice(i2, i2 + 20000), /Materials: High performance steel/);
});
