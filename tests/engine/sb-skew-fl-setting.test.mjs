// Steel Bridge (apps/steel-bridge), SKOFF (engineer's request 2026-12-01; CLAUDE.md §4): the project setting "Flange lateral bending from
// skew (C6.10.1 estimate)", saved as framing.flSkOn ('no' = off; absent = on, the default and the behaviour before), and the label fix of
// the compact positive flexure check GS6 (AASHTO LRFD 10th Ed. Eq. 6.10.7.1.1-1, p. 6-202; was labelled -2). Made-up bridges only: the
// app's built-in example with every support skewed 28° and staggered normal cross-frames (lines discontinuous over the whole span).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'engine/autodesign.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'ui/welds.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel, FR = W.SBDFraming, J = o => JSON.parse(JSON.stringify(o)), near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
/* the synthetic skewed bridge: built-in, 28° at every support, normal frames staggered; off: the setting switched off */
const skewed = (off, f) => { const P = M.defaultProject(); P.xs.skews = P.xs.skews.map(() => 28); P.framing.arrange = 'staggered'; if (off) P.framing.flSkOn = 'no'; if (f) f(P); return P; };
const flex = P => { const F = W.SBDFlexureUI.build({ P, g: 0, src: 'analysis', method: 'auto' }); assert.ok(!F.err, F.err); return F; };
const memo = {}, flexOf = off => memo[off] || (memo[off] = flex(skewed(off)));   // each flexure run takes some seconds: once per state
const gs6At = (F, x) => { const r = F.rows.find(q => Math.abs(q.x - x) < 1e-6); return { r, c: r.checks.find(c => c.id === 'GS6') }; };

test('default: no field saved, the setting reads on, nothing added to the results (absent = "yes")', () => {
  const P = M.defaultProject();
  assert.equal(P.framing.flSkOn, undefined, 'a new project has no field'); assert.equal(FR.skOn(P.framing), true); assert.equal(FR.skOn(undefined), true, 'no framing: on');
  assert.equal(FR.skewOff(P), null); assert.equal(M.exportJSON(P).includes('flSkOn'), false, 'the export text has no field');
  assert.equal(FR.settings(P).flSkOn, undefined, 'not in DEF: settings() as before');
  const A = skewed(false), B = skewed(false, Q => { Q.framing.flSkOn = 'yes'; });
  const dA = FR.design(A, 0), dB = FR.design(B, 0), F = flexOf(false);
  assert.equal(dA.flS.off, undefined); assert.equal(dA.flS.est, undefined); assert.equal(dA.flS.steps.some(s => s.id === 'flsk.off'), false, 'no added step');
  assert.deepEqual(J(dA.flS), J(dB.flS), 'any value but "no" is on'); assert.deepEqual(J(F.rows.map(r => dA.locFl(r.x))), J(F.rows.map(r => dB.locFl(r.x))), 'the same f_ℓ at every location');
});

test('off: the estimate is 0 in design(), still worked in steps flsk (labelled not used), and stated per girder (skewOff)', () => {
  const on = FR.design(skewed(false), 0), off = FR.design(skewed(true), 0);
  // on (interior girder, design line G2): f0 = 10 ksi, deck placement γ f0 = 1.25(10) = 12.50 ksi; location at x = 43 ft: { fl 12.5, flSk 10 }
  assert.equal(on.flS.f0, 10); assert.equal(on.fl, 12.5); assert.deepEqual(J(on.locFl(43)), { fl: 12.5, flSk: 10 });
  // off: 0 everywhere, the estimate kept as est
  assert.equal(off.flS.off, true); assert.equal(off.flS.est, 10); assert.equal(off.flS.f0, 0); assert.equal(off.fl, 0);
  assert.equal(off.flAt(43), 0); assert.deepEqual(J(off.locFl(43)), { fl: 0 }, 'no flSk: Strength I and Service II take f_ℓ = 0');
  const st = id => off.flS.steps.find(s => s.id === id);
  assert.equal(st('flsk.f0').value, 10); assert.match(st('flsk.f0').label, /not used/); assert.equal(st('flsk.off').value, 0); assert.equal(st('flsk.fl').value, 0);
  assert.match(FR.flWhy(off.flS), /excluded by the project setting.*would be 10\.00 ksi unfactored/);
  // the per-girder estimate left out: exterior G1, G5 2.0 ksi (whole span discontinuous), interior G2–G4 10 ksi
  const S = FR.skewOff(skewed(true));
  assert.deepEqual(J(S.rows.map(q => q.est)), [2, 10, 10, 10, 2]); assert.equal(S.max, 10); assert.equal(S.warn, true);
  assert.equal(S.text, 'Flange lateral bending from skew (AASHTO LRFD 10th Ed. C6.10.1) excluded by setting; the estimate would be 10.00 ksi unfactored at G2, G3 and G4; 2.00 ksi unfactored at G1 and G5.');
  // where the estimate is 0 anyway (skew 15°, or frames parallel to the skew): a note, not a warning
  const N = FR.skewOff(skewed(true, Q => { Q.xs.skews = Q.xs.skews.map(() => 15); }));
  assert.equal(N.warn, false); assert.equal(N.max, 0); assert.match(N.text, /would be 0 at every girder here/);
  assert.equal(FR.skewOff(skewed(true, Q => { Q.framing.orient = 'parallel'; })).warn, false);
});

test('off: Flexure Strength I / Service II f_ℓ = 0; GS6 hand check at x = 43.00 ft (interior), Eq. 6.10.7.1.1-1', () => {
  const A = gs6At(flexOf(false), 43), B = gs6At(flexOf(true), 43);
  // on: f_ℓ = f_ℓ,skew Σγ|f| / Σ|f| = 10(1.25·9.5835 + 1.25·1.2992 + 1.50·1.0761 + 1.75·11.4007) / 23.3595 = 10(35.1688)/23.3595 = 15.055 ksi
  near(A.r.flSk, 10, 0, 'flSk'); near(A.r.fl, 15.055, 0.001, 'Strength I f_ℓ');
  // M_u + (1/3) f_ℓ S_xt = 5008.13 + (1/3)(15.055)(1773.50)/12 = 5008.13 + 741.69 = 5749.82 ≤ φ_fM_n = 9606.46 kip-ft: 0.5985
  near(A.r.Mu, 5008.13, 0.01, 'M_u'); near(A.r.Sxt, 1773.50, 0.01, 'S_xt'); near(A.r.Mn, 9606.46, 0.01, 'φM_n');
  near(A.c.demand, 5749.82, 0.01, 'demand on'); near(A.c.ratio, 0.5985, 0.0001, 'ratio on');
  // off: f_ℓ = 0: M_u + 0 = 5008.13 ≤ 9606.46: 0.5213 (still OK)
  assert.equal(B.r.fl, 0); assert.equal(B.r.flSv, 0); assert.equal(B.r.flSk, undefined); assert.equal(B.r.flp, undefined);
  near(B.c.demand, 5008.13, 0.01, 'demand off'); near(B.c.ratio, 0.5213, 0.0001, 'ratio off');
  // the label (no value change): Eq. 6.10.7.1.1-1 in the check and in its worked step
  assert.match(A.c.ref, /Eq\. 6\.10\.7\.1\.1-1, 6\.10\.7\.1\.2/);
  const s = A.r.steps.find(q => /mn\.ok$/.test(q.id)); assert.ok(s, 'the worked step mn.ok'); assert.match(s.ref, /Eq\. 6\.10\.7\.1\.1-1$/);
  const src = fs.readFileSync(E('engine/flexure.js'), 'utf8'); assert.equal(src.includes('6.10.7.1.1-2'), false, 'no -2 label left');
  // every location off: no skew f_ℓ anywhere
  assert.ok(flexOf(true).rows.every(r => r.fl === 0 && r.flSv === 0)); assert.ok(flexOf(false).rows.some(r => r.fl > 0));
});

test('off: an f_ℓ entered on the Flexure or Constructibility tab is used as entered', () => {
  const F = flex(skewed(true, Q => { Q.flexure = { ...(Q.flexure || {}), fl: 3 }; }));
  assert.ok(F.rows.every(r => r.fl === 3 && r.flSv === 3), 'Flexure: entered 3 ksi');
  const C = W.SBDConstrUI.build({ P: skewed(true, Q => { Q.constr = { ...(Q.constr || {}), flC: 2 }; }), g: 0, src: 'project' }); assert.ok(!C.err, C.err);
  assert.ok(C.rows.every(q => q.flC === 2), 'Constructibility: entered 2 ksi');
});

test('off: Constructibility (deck placement) γ f_ℓ,skew 12.50 -> 0; Auto design flexure f_ℓ 0', () => {
  const on = W.SBDConstrUI.build({ P: skewed(false), g: 0, src: 'project' }), off = W.SBDConstrUI.build({ P: skewed(true), g: 0, src: 'project' });
  assert.ok(on.rows.every(q => q.flC === 12.5)); assert.ok(off.rows.every(q => q.flC === 0));
  near(on.govAll.ratio, 0.70496, 0.00001, 'deck placement governing ratio on'); near(off.govAll.ratio, 0.45496, 0.00001, 'off');
  const b = W.SBDAutoDesign.evaluate(skewed(true), { level: 'screen' });   // (on: the skew f_ℓ per location, sb-flskew-appl and autodesign tests)
  assert.ok(b.mods.flex0.rows.length > 10 && b.mods.flex0.rows.every(r => r.fl === 0 && r.flSv === 0), 'Auto design off: 0');
});

test('saved data: the switch writes framing.flSkOn only when off, removes it when back on; a project file keeps it', () => {
  const P = M.defaultProject(), el = v => ({ dataset: { path: 'framing.flSkOn', kind: 'sel' }, value: v });
  assert.equal(W.SBDFramingUI.onChange(el('no'), P), true); assert.equal(P.framing.flSkOn, 'no');
  const q = M.importJSON(M.exportJSON(P)); assert.ok(q.ok, q.error); assert.equal(q.project.framing.flSkOn, 'no', 'round trip');
  assert.equal(W.SBDFramingUI.onChange(el('yes'), P), true); assert.equal('flSkOn' in P.framing, false, 'back on: the field removed');
  assert.equal(M.exportJSON(P), M.exportJSON(M.defaultProject()), 'the same text as a project never switched');
});

test('warning text: Flexure / Constructibility / Summary helper, and the Report (warning row, notes, no unresolved link)', () => {
  const H = W.SBDFramingUI.skewOffHtml;
  assert.equal(H(skewed(false), {}), '', 'on: nothing');
  const w = H(skewed(true), { id: 'fx-skoff' });
  assert.match(w, /^<div class="alert" id="fx-skoff" data-skoff="warn"><b>WARNING<\/b>/); assert.match(w, /10\.00 ksi unfactored at G2, G3 and G4/);
  assert.match(w, /data-sbset="framing\.flSkOn"/); assert.match(w, /data-gotab="cf"/);
  assert.match(H(skewed(true), { fl: 3, what: 'Flexure' }), /^<p class="note".*f<sub>ℓ<\/sub> = 3\.00 ksi is entered and used/, 'entered: a note');
  assert.match(H(skewed(true, Q => { Q.xs.skews = Q.xs.skews.map(() => 15); }), {}), /^<p class="note"[^>]*data-skoff="note"/);
  // the Report of the girder: warning notes in Flexure and Constructibility, the WARNING row of the Executive summary, the Framing kv
  const S = W.SharedReport, Bd = W.SBDReportData.compute(skewed(true), 0, { src: 'analysis' }), Md = W.SBDReportBuild.model(Bd, { detail: 'gov' }), doc = S.build(Md);
  assert.deepEqual(J(doc.unresolved), []);
  const txt = S.text(doc);
  assert.ok(txt.includes('excluded by setting; the estimate would be 10.00 ksi unfactored at G2, G3 and G4'));
  const notes = sec => Md.sections.find(q => q.id === sec).subs.flatMap(q => q.items).filter(it => it.type === 'note' && /excluded by setting/.test(it.text));
  assert.ok(notes('flex').length === 1 && notes('flex')[0].warn, 'Flexure: a warning note'); assert.ok(notes('cn').length === 1 && notes('cn')[0].warn, 'Constructibility: a warning note');
  assert.match(notes('flex')[0].text, /\[\[tab:set:framing\.flSkOn\|/); assert.match(notes('flex')[0].text, /\[\[flsk\.f0\]\], \[\[flsk\.off\]\]/);
  const ex = Md.sections.find(q => q.id === 'exec'), tb = ex.subs.flatMap(q => q.items).filter(it => it.type === 'table').flatMap(t => t.rows.map(r => (r.cells || r)));
  assert.ok(tb.some(r => r[1] === 'WARNING' && /excluded by setting/.test(r[0])), 'Executive summary: a WARNING row (not in the verdict)');
  // on: the report has none of it
  const Md0 = W.SBDReportBuild.model(W.SBDReportData.compute(skewed(false), 0, { src: 'analysis' }), { detail: 'gov' });
  assert.equal(JSON.stringify(Md0).includes('excluded by'), false);
});
