// apps/steel-bridge OGW (2026-11-30, engineer's decisions 2026-11-30): the owner geometry WARNINGS of this app, engine/ownergeo.js (window.SBDOwnerGeo:
// this project's geometry) on shared/owner-geometry.js (the rules). Warnings only. Made-up bridges (the default project, owner changed):
//   1. AASHTO gets nothing; RIDOT, CTDOT, MassDOT get their rules; the project is not changed;
//   2. RIDOT 9.4.1.4: o_lim = min(d, S/2, 4 ft; 3 ft where d < 5 ft), o/d > 0.6, d = D + t_ft + t_fb of the fascia line's plate girder (the
//      plate-of-line rule) = Auto design's ohLimit for the same depth; 2.2.1.7 sidewalk clear width and the derived shoulder; the texts;
//   3. CTDOT and MassDOT on this app's geometry (deck, haunch, girder lines, spacing, skews, span-to-depth, Part II tables);
//   4. saved data: curbW, curbH, ctState optional (absent in new projects), kept by export / import, invalid values are input errors;
//   5. the steel owner-rules rows: where texts point at the live warning; deck.hmin (was deck.haunch); the CTDOT spacing citation.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'barrier.js', 'owner-geometry.js',
  ...['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/analysis.js', 'engine/ownergeo.js'].map(E));
const M = W.SBDModel, G = W.SBDOwnerGeo, OW = W.SBDOwners, SG = W.SharedOwnerGeometry;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs hand ${b}`);
const prj = (owner, f) => { const P = M.defaultProject(); P.ownerRules.owner = owner; if (f) f(P); return P; };
const ids = R => [...R.items.map(q => q.id)];
const item = (R, id) => R.items.find(q => q.id === id);
const step = (R, id) => R.steps.find(s => s.id === id);

test('owners: AASHTO none; RIDOT / CTDOT / MassDOT run; the project is not changed', () => {
  assert.equal(G.check(prj('AASHTO', Q => { Q.xs.ohL = 6; })), null);
  ['RIDOT', 'CTDOT', 'MassDOT'].forEach(o => { const P = prj(o), t = JSON.stringify(P), R = G.check(P); assert.ok(R, o); assert.equal(R.owner, o); assert.equal(JSON.stringify(P), t, `${o}: project unchanged`); });
});

test('RIDOT overhang (9.4.1.4), default plates: d = 60 + 0.75 + 1.125 = 61.875 in; o_lim = min(5.156, 4.75, 4) = 4 ft; o/d = 3.25/5.156 = 0.630 > 0.6', () => {
  const R = G.check(prj('RIDOT'));
  assert.equal(step(R, 'og.ridot.oh.L.d').value, 61.875); assert.equal(step(R, 'og.ridot.oh.L.l4').value, 4); assert.equal(step(R, 'og.ridot.oh.L.lim').value, 4); assert.equal(step(R, 'og.ridot.oh.L.chk').value, 'OK');
  assert.equal(step(R, 'og.ridot.oh06.L').value, 'WARNING'); assert.deepEqual(ids(R), ['ridot.oh06.L', 'ridot.oh06.R', 'ridot.sh']);
  assert.equal(item(R, 'ridot.oh06.L').text, 'Left overhang to fascia girder depth o/d = 3.25/5.16 = 0.63 is over 0.6 (RIDOT BDM 9.4.1.4): State Bridge Engineer approval and a detailed torsional analysis are needed.');
  assert.equal(item(R, 'ridot.oh06.L').step, 'og.ridot.oh06.L'); assert.equal(item(R, 'ridot.oh06.L').level, 'warning');
  // the same limit as Auto design's (engine/autodesign.js ohLimit: the steel owner-rules row, the steel depth D + the thinnest flange pair)
  const v = OW.rule('RIDOT', 'deck.oh').value, d = 61.875 / 12; assert.equal(step(R, 'og.ridot.oh.L.lim').value, Math.min(d < v.dS / 12 ? v.maxS : v.max, d, 9.5 / 2));
});

test('RIDOT overhang over the limit: 4 ft branch, S/2 branch, 3 ft branch (d < 5 ft); the fascia line\'s own girder type', () => {
  let R = G.check(prj('RIDOT', P => { P.xs.ohL = 4.25; P.xs.bays = [9.5, 9.5, 9.5, 7.5]; }));
  assert.equal(step(R, 'og.ridot.oh.R.lim').value, 3.75, 'right: S/2 = 7.5/2'); assert.equal(step(R, 'og.ridot.oh.L.chk').value, 'WARNING');
  assert.equal(item(R, 'ridot.oh.L').text, 'Left deck overhang 4.25 ft is more than the RIDOT limit min(d, S/2, 4 ft) = min(5.16, 4.75, 4) = 4.00 ft (RIDOT BDM 9.4.1.4): State Bridge Engineer approval and a detailed torsional analysis are needed.');
  R = G.check(prj('RIDOT', P => P.girders[0].segments.forEach(s => { s.D = 48; })));   // d = 49.875 in = 4.156 ft < 5: L_4 = 3; o = 3.25 > 3
  assert.equal(step(R, 'og.ridot.oh.L.l4').value, 3); assert.equal(step(R, 'og.ridot.oh.L.lim').value, 3); assert.ok(ids(R).includes('ridot.oh.L'));
  R = G.check(prj('RIDOT', P => { const g = JSON.parse(JSON.stringify(P.girders[0])); g.id = 'GE'; g.label = 'GE'; g.position = 'exterior'; g.lines = [0, 4]; g.segments.forEach(s => { s.D = 72; }); P.girders.push(g); }));
  assert.equal(step(R, 'og.ridot.oh.L.d').value, 73.875); assert.equal(step(R, 'og.ridot.oh.R.d').value, 73.875);
});

test('RIDOT widths (2.2.1.7): sidewalk clear width w_sw − c_w/12 (6 in or the entered curb width); shoulder (W_cc − 12 N_L)/2', () => {
  let R = G.check(prj('RIDOT'));   // 44.5 ft deck, 1.5 ft barriers: W_cc = 41.5, N_L = 3: (41.5 − 36)/2 = 2.75 < 4
  assert.equal(step(R, 'og.ridot.wcc').value, 41.5); assert.equal(step(R, 'og.ridot.sh').value, 2.75);
  assert.equal(item(R, 'ridot.sh').text, 'Shoulder width (W_cc − N_L × 12 ft)/2 = (41.50 − 3 × 12)/2 = 2.75 ft is less than the RIDOT minimum 4 ft (5 ft preferred for a bicycle lane) (RIDOT BDM 2.2.1.7). Derived from 3 design lanes of 12 ft, which may differ from the actual striping.');
  assert.ok(R.notes.some(t => /^Lanes: 12 ft preferred; lanes narrower than 12 ft need State Bridge Engineer approval/.test(t)));
  const sw = P => { P.xs.sidewalks.L = { w: 5.5, t: 12, fence: null, fenceX: null }; P.xs.sidewalks.R = { w: 5.25, t: 12, fence: null, fenceX: null }; };
  R = G.check(prj('RIDOT', sw));   // clear 5.0 and 4.75; W_cc = 44.5 − 5.5 − 5.25 = 33.75, N_L = 2: s = 4.875 (a note: under the 5 ft preferred)
  assert.equal(step(R, 'og.ridot.sw.L').value, 5); assert.equal(step(R, 'og.ridot.sw.R').value, 4.75); assert.deepEqual(ids(R).filter(i => /sw/.test(i)), ['ridot.sw.R']);
  assert.equal(item(R, 'ridot.sw.R').text, 'Right sidewalk clear width 5.25 ft − 6.00 in curb = 4.75 ft is less than the RIDOT minimum 5 ft, not counting the curb (RIDOT BDM 2.2.1.7): State Bridge Engineer approval is needed.');
  assert.equal(step(R, 'og.ridot.wcc').value, 33.75); assert.equal(step(R, 'og.ridot.sh').value, 4.875); assert.ok(R.notes.some(t => /^Shoulder width 4\.88 ft .*5 ft is preferred for a bicycle lane/.test(t)));
  R = G.check(prj('RIDOT', P => { sw(P); P.xs.sidewalks.curbW = 3; })); assert.equal(step(R, 'og.ridot.sw.R').value, 5); assert.ok(!ids(R).includes('ridot.sw.R'));
  R = G.check(prj('RIDOT', P => { sw(P); P.xs.sidewalks.curbW = 0; })); assert.equal(step(R, 'og.ridot.sw.L').sub, '5.500 - \\frac{0.00}{12}');
});

test('CTDOT on this app: deck 8.5 in, haunch, four lines, 9 ft plate girder spacing (advisory), overhang min(4, d), 28 ft roadway behind its setting', () => {
  let R = G.check(prj('CTDOT')); assert.deepEqual(ids(R), []);   // the default project: t_s 8 in, t_deck 8.5 in, haunch 2 in, 5 girders at 9.5 ft
  R = G.check(prj('CTDOT', P => { P.deck.tdeck = 8; })); assert.deepEqual(ids(R), ['ct.deck']);
  assert.equal(item(R, 'ct.deck').text, 'Deck thickness 8.00 in is less than the CTDOT minimum 8.5 in (the top 0.5 in dead load only) (CTDOT BRSDM V2 9.7.1.1).');
  R = G.check(prj('CTDOT', P => { P.deck.tdeck = 8.5; P.deck.haunch = 0.5; P.xs.nb = 3; P.xs.bays = [8.5, 8.5]; P.xs.ohL = 4.5; }));
  assert.deepEqual(ids(R), ['ct.oh.L', 'ct.haunch', 'ct.nb', 'ct.sp', 'ct.road']); assert.equal(item(R, 'ct.sp').level, 'advisory');
  assert.equal(item(R, 'ct.oh.L').text, 'Left deck overhang 4.50 ft is more than the CTDOT limit min(4 ft, member depth 5.16 ft) = 4.00 ft (CTDOT BRSDM V2 9.7.1.5); over 4 ft the contract documents need special forming requirements against fascia rotation during the deck placement.');
  R = G.check(prj('CTDOT', P => { P.deck.tdeck = 8.5; P.deck.haunch = 5; })); assert.equal(item(R, 'ct.haunch.r').level, 'advisory');
  // 28 ft roadway: 4 girders at 7 ft, 2.75 ft overhangs: W = 2.75 + 21 + 2.75 = 26.5, W_cc = 26.5 − 1.5 − 1.5 = 23.5 < 28; setting "no": not applied
  const narrow = P => { P.deck.tdeck = 8.5; P.xs.nb = 4; P.xs.bays = [7, 7, 7]; P.xs.ohL = P.xs.ohR = 2.75; };
  R = G.check(prj('CTDOT', narrow)); assert.equal(step(R, 'og.ct.wcc').value, 23.5); assert.ok(ids(R).includes('ct.road'));
  R = G.check(prj('CTDOT', P => { narrow(P); P.xs.ctState = 'no'; })); assert.ok(!ids(R).includes('ct.road')); assert.ok(R.notes.some(t => /not applied \(setting/.test(t)));
});

test('MassDOT on this app: skews 40 / 50, span-to-depth 21 / 25 / 30 (L/(d_s + t_s)), Part II deck table, steel overhang 3\'-0", sidewalk items', () => {
  let R = G.check(prj('MassDOT'));   // L/d_o with d_o = d_s + t_s (the beam plus the design slab)
  const P0 = prj('MassDOT'), L = Math.max(...P0.spans.lengths), xo = L * 12 / (61.875 + 8);
  assert.equal(step(R, 'og.md.sd.0.o').value, xo); assert.ok(ids(R).includes('md.oh.L'), 'steel overhang 3.25 > 3.0: outside the Part II tables');
  assert.equal(step(R, 'og.md.deck').value, 'OK');   // S 9.5 ft: 8.0 in (Dwg. 7.2.1); t_s 8
  R = G.check(prj('MassDOT', P => { P.xs.skews = P.xs.skews.map(() => 45); })); assert.equal(item(R, 'md.skew').level, 'advisory');
  R = G.check(prj('MassDOT', P => { P.xs.skews = P.xs.skews.map(() => 55); })); assert.equal(item(R, 'md.skew').level, 'warning');
  R = G.check(prj('MassDOT', P => { P.xs.bays = [12, 12, 12, 12]; P.xs.ohL = P.xs.ohR = 3; })); assert.ok(ids(R).includes('md.deck'), '12 ft: 10.0 in > 8');
  assert.match(item(R, 'md.deck').text, /less than the 10\.0 in of MassDOT Part II Dwg\. 7\.2\.1 for beam spacing up to 12\.0 ft/);
  R = G.check(prj('MassDOT', P => { P.xs.sidewalks.L = { w: 13, t: 8, fence: null, fenceX: null }; }));
  assert.equal(item(R, 'md.ubiu.L').level, 'advisory'); assert.ok(!ids(R).includes('md.swext') && R.notes.some(t => /3\.5\.3\.11 are applied/.test(t)));   // MDSW2: a note (Case I and II applied), no longer a warning assert.equal(step(R, 'og.md.swslab.L').value, 16.5, '8.5 + 8 ≥ 11');
});

test('saved data: curbW, curbH, ctState optional; export / import keeps them; invalid values are input errors', () => {
  [M.defaultProject(), M.newProject()].forEach(P => { assert.equal('curbW' in P.xs.sidewalks, false); assert.equal('curbH' in P.xs.sidewalks, false); assert.equal('ctState' in P.xs, false); });
  const P = prj('CTDOT', Q => { Q.xs.sidewalks.curbW = 8; Q.xs.sidewalks.curbH = 7; Q.xs.ctState = 'no'; }), back = M.importJSON(M.exportJSON(P)); assert.equal(back.ok, true);
  assert.deepEqual([back.project.xs.sidewalks.curbW, back.project.xs.sidewalks.curbH, back.project.xs.ctState], [8, 7, 'no']); assert.deepEqual([...M.validate(P).errors].map(e => e.path), []);
  P.xs.sidewalks.curbW = -1; P.xs.sidewalks.curbH = 0; P.xs.ctState = 'maybe'; assert.deepEqual([...M.validate(P).errors].map(e => e.path), ['xs.sidewalks.curbW', 'xs.sidewalks.curbH', 'xs.ctState']);
  P.xs.sidewalks.curbW = null; P.xs.sidewalks.curbH = null; delete P.xs.ctState; assert.deepEqual([...M.validate(P).errors].map(e => e.path), []);
});

// RHMIN (2026-12-10, engineer: "they require 2 in min haunch"): RIDOT BDM 6.5.1 / 9.4.6 on this app's project: the default haunch 2 in passes;
// 1.5 in warns, and the warning's rule row is the 'shall-check' RIDOT deck.hmin row, so the Summary's "Owner approvals / waivers needed" lists it as "Not met".
test('RHMIN: RIDOT haunch 2 in minimum on this app (1.5 in warns; the waiver row is a shall row)', () => {
  assert.equal(item(G.check(prj('RIDOT')), 'ridot.haunch'), undefined);
  const q = item(G.check(prj('RIDOT', P => { P.deck.haunch = 1.5; })), 'ridot.haunch'); assert.ok(q, 'the warning');
  assert.equal(q.level, 'warning'); assert.equal(q.rule, 'deck.hmin'); assert.equal(q.text, 'Haunch 1.50 in is less than the RIDOT minimum 2 in (RIDOT BDM 6.5.1, 9.4.6).');
  assert.equal(OW.rule('RIDOT', q.rule).kind, 'shall-check');
  assert.equal(item(G.check(prj('MassDOT', P => { P.deck.haunch = 1.5; })), 'ridot.haunch'), undefined);
});

test('steel owner-rules rows: where texts point at the live warning; deck.hmin (was deck.haunch); CTDOT spacing cites 2.5.4.1 and C2.5.4.1', () => {
  [['RIDOT', 'deck.oh'], ['RIDOT', 'deck.oh06'], ['CTDOT', 'deck.oh'], ['CTDOT', 'deck.min'], ['CTDOT', 'deck.hmin'], ['CTDOT', 'spacing'], ['MassDOT', 'sd.ratio'], ['MassDOT', 'xf.skew40'], ['MassDOT', 'xf.skew50'], ['MassDOT', 'sw.ext']]
    .forEach(([o, id]) => { const r = OW.rule(o, id); assert.ok(r, `${o} ${id}`); assert.match(r.where, /Live warning \(OGW 2026-11-30\): shared\/owner-geometry\.js/, `${o} ${id}`); assert.doesNotMatch(r.where, /Preliminary sizing: check/); });
  assert.equal(OW.rule('CTDOT', 'deck.haunch'), null); assert.equal(OW.rule('CTDOT', 'spacing').sec, 'V2 2.5.4.1 (four lines), C2.5.4.1 (9 ft, commentary)');
  assert.equal(OW.RULES.rules.length, 129);   // 128 since HPSW (2026-12-03): RIDOT steel.hps added; 129 since RHMIN (2026-12-10): RIDOT deck.hmin
  const rh = OW.rule('RIDOT', 'deck.hmin'); assert.equal(rh.kind, 'shall-check'); assert.equal(rh.value, 2); assert.match(rh.where, /Live warning \(RHMIN 2026-12-10\): shared\/owner-geometry\.js/);
  assert.ok(SG);
});
