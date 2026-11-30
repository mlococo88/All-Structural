// apps/steel-bridge OGW (2026-11-30, engineer's decision 2026-11-30): the owner's geometry WARNINGS of the cross-section, engine/ownergeo.js
// (window.SBDOwnerGeo). RIDOT Bridge Design Manual (April 2026) 9.4.1.4 (overhang) and 2.2.1.7 (widths); warnings only. Made-up bridges:
//   1. only RIDOT: AASHTO, CTDOT and MassDOT get nothing (null), the project is not changed;
//   2. the overhang limit min(d, S/2, 4 ft; 3 ft where d < 5 ft) and o/d > 0.6 by hand, d = D + t_ft + t_fb of the fascia line's plate girder;
//      the same limit as Auto design's ohLimit for the same depth;
//   3. the widths: sidewalk clear width w_sw − c_w/12 against 5 ft (c_w = xs.sidewalks.curbW, blank = 6 in), shoulder (W_cc − 12 N_L)/2
//      against 4 ft; the warning texts;
//   4. saved data: curbW optional (absent in new and old projects), kept by export / import; a negative value is an input error;
//   5. the owner rules table: br.width added, deck.oh / deck.oh06 name the new place; nothing computed reads the warnings.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'barrier.js',
  ...['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/analysis.js', 'engine/ownergeo.js'].map(E));
const M = W.SBDModel, G = W.SBDOwnerGeo, OW = W.SBDOwners;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs hand ${b}`);
const prj = (owner, f) => { const P = M.defaultProject(); P.ownerRules.owner = owner; if (f) f(P); return P; };

test('only RIDOT: the other owners get no warning; the project is not changed', () => {
  ['AASHTO', 'CTDOT', 'MassDOT'].forEach(o => { const P = prj(o, Q => { Q.xs.ohL = 6; Q.xs.sidewalks.L.w = 3; }); assert.equal(G.check(P), null, o); });
  const P = prj('RIDOT'), t = JSON.stringify(P), R = G.check(P); assert.ok(R); assert.equal(JSON.stringify(P), t, 'project unchanged');
  assert.equal(R.owner, 'RIDOT'); assert.equal(R.cite.oh, 'RIDOT BDM 9.4.1.4'); assert.equal(R.cite.w, 'RIDOT BDM 2.2.1.7');
});

test('overhang (9.4.1.4), default plates: d = 60 + 0.75 + 1.125 = 61.875 in = 5.156 ft; o_lim = min(5.156, 9.5/2, 4) = 4 ft; o/d = 3.25/5.156 = 0.630 > 0.6', () => {
  const R = G.check(prj('RIDOT'));
  ['L', 'R'].forEach(sd => { const q = R.oh[sd]; assert.equal(q.d, 61.875); near(q.dft, 5.15625, 1e-12, 'd'); assert.equal(q.l4, 4); assert.equal(q.lim, 4); assert.equal(q.warn, false);
    near(q.r, 3.25 / 5.15625, 1e-12, 'o/d'); assert.equal(q.warn06, true); });
  assert.deepEqual([...R.warns.map(q => q.id)], ['oh06.L', 'oh06.R', 'sh']);
  assert.equal(R.warns[0].text, 'Left overhang to fascia girder depth o/d = 3.25/5.16 = 0.63 is over 0.6 (RIDOT BDM 9.4.1.4): State Bridge Engineer approval and a detailed torsional analysis are needed.');
  assert.equal(R.warns[0].step, 'og.oh.L.r06'); assert.ok(R.steps.some(s => s.id === 'og.oh.L.r06' && s.value === 'WARNING'));
  // the same limit as Auto design's (engine/autodesign.js ohLimit: the RIDOT rule with the steel depth D + the thinnest flange pair)
  const v = OW.rule('RIDOT', 'deck.oh').value, d = 61.875 / 12, ad = Math.min(d < v.dS / 12 ? v.maxS : v.max, d, 9.5 / 2); assert.equal(R.oh.L.lim, ad);
});

test('overhang over the limit, 4 ft branch and 3 ft branch (fascia girder less than 5 ft deep); each side its own fascia line and bay', () => {
  let R = G.check(prj('RIDOT', P => { P.xs.ohL = 4.25; P.xs.bays = [9.5, 9.5, 9.5, 7.5]; }));
  assert.equal(R.oh.L.lim, 4); assert.equal(R.oh.L.warn, true); assert.equal(R.oh.R.lim, 3.75, 'right: S/2 = 7.5/2 governs'); assert.equal(R.oh.R.warn, false);
  assert.equal(R.warns.find(q => q.id === 'oh.L').text, 'Left deck overhang 4.25 ft is more than the RIDOT limit min(d, S/2, 4 ft) = min(5.16, 4.75, 4) = 4.00 ft (RIDOT BDM 9.4.1.4): State Bridge Engineer approval and a detailed torsional analysis are needed.');
  // web 48 in: d = 48 + 0.75 + 1.125 = 49.875 in = 4.156 ft < 5 ft: L_4 = 3 ft; o_lim = min(4.156, 4.75, 3) = 3; o = 3.25 > 3; o/d = 0.782
  R = G.check(prj('RIDOT', P => P.girders[0].segments.forEach(s => { s.D = 48; })));
  assert.equal(R.oh.L.d, 49.875); assert.equal(R.oh.L.l4, 3); assert.equal(R.oh.L.lim, 3); assert.equal(R.oh.L.warn, true); near(R.oh.L.r, 3.25 / (49.875 / 12), 1e-12, 'o/d');
  // a type assigned to the exterior lines only (plate-of-line rule): the fascia depth is that type's
  R = G.check(prj('RIDOT', P => { const g = JSON.parse(JSON.stringify(P.girders[0])); g.id = 'GE'; g.label = 'GE'; g.position = 'exterior'; g.lines = [0, 4]; g.segments.forEach(s => { s.D = 72; }); P.girders.push(g); }));
  assert.equal(R.oh.L.d, 73.875); assert.equal(R.oh.R.d, 73.875);
});

test('widths (2.2.1.7): sidewalk clear width without the 6 in curb (or the entered curb width); shoulder from N_L lanes of 12 ft', () => {
  // default deck 3.25 + 38 + 3.25 = 44.5 ft, 1.5 ft barriers: W_cc = 41.5, N_L = 3: s = (41.5 − 36)/2 = 2.75 < 4
  let R = G.check(prj('RIDOT')); assert.equal(R.sh.Wcc, 41.5); assert.equal(R.sh.NL, 3); assert.equal(R.sh.s, 2.75); assert.equal(R.sh.warn, true);
  assert.equal(R.warns.find(q => q.id === 'sh').text, 'Shoulder width (W_cc − N_L × 12 ft)/2 = (41.50 − 3 × 12)/2 = 2.75 ft is less than the RIDOT minimum 4 ft (5 ft preferred for a bicycle lane) (RIDOT BDM 2.2.1.7). Derived from 3 design lanes of 12 ft, which may differ from the actual striping.');
  assert.ok(R.notes.some(t => /^Lanes: 12 ft preferred; lanes narrower than 12 ft need State Bridge Engineer approval/.test(t)));
  assert.equal(Object.keys(R.sw).length, 0, 'no sidewalk, no sidewalk item');
  // sidewalks: left 5.5 ft (clear 5.0: no warning), right 5.25 ft (clear 4.75: warning); curb faces at the sidewalk edges: W_cc = 44.5 − 5.5 − 5.25 = 33.75,
  // N_L = 2 (the app's lanes, the 12 in sidewalks not mountable): s = (33.75 − 24)/2 = 4.875 (≥ 4, under the 5 ft preferred: a note)
  const sw = P => { P.xs.sidewalks.L = { w: 5.5, t: 12, fence: null, fenceX: null }; P.xs.sidewalks.R = { w: 5.25, t: 12, fence: null, fenceX: null }; };
  R = G.check(prj('RIDOT', sw)); assert.equal(R.curb.w, 6); assert.equal(R.curb.entered, false);
  assert.equal(R.sw.L.c, 5); assert.equal(R.sw.L.warn, false); assert.equal(R.sw.R.c, 4.75); assert.equal(R.sw.R.warn, true);
  assert.equal(R.warns.find(q => q.id === 'sw.R').text, 'Right sidewalk clear width 5.25 ft − 6.00 in curb = 4.75 ft is less than the RIDOT minimum 5 ft, not counting the curb (RIDOT BDM 2.2.1.7): State Bridge Engineer approval is needed.');
  assert.equal(R.sh.Wcc, 33.75); assert.equal(R.sh.NL, 2); assert.equal(R.sh.s, 4.875); assert.equal(R.sh.warn, false); assert.ok(R.notes.some(t => /^Shoulder width 4\.88 ft .*5 ft is preferred for a bicycle lane/.test(t)));
  // an entered curb width: 3 in -> right clear 5.0, no warning; 0 in -> the full width
  R = G.check(prj('RIDOT', P => { sw(P); P.xs.sidewalks.curbW = 3; })); assert.equal(R.curb.entered, true); assert.equal(R.sw.R.c, 5); assert.equal(R.sw.R.warn, false);
  R = G.check(prj('RIDOT', P => { sw(P); P.xs.sidewalks.curbW = 0; })); assert.equal(R.sw.L.c, 5.5);
  const st = R.steps.find(s => s.id === 'og.sw.L'); assert.equal(st.sub, '5.500 - \\frac{0.00}{12} = 5.500'); assert.equal(st.value, 5.5);
});

test('saved data: curbW optional (absent in new, default and old projects), kept by export / import; a negative value is an input error', () => {
  [M.defaultProject(), M.newProject()].forEach(P => assert.equal('curbW' in P.xs.sidewalks, false));
  const P = prj('RIDOT', Q => { Q.xs.sidewalks.curbW = 8; }), back = M.importJSON(M.exportJSON(P)); assert.equal(back.ok, true); assert.equal(back.project.xs.sidewalks.curbW, 8);
  assert.deepEqual([...M.validate(P).errors].map(e => e.path), []);
  P.xs.sidewalks.curbW = -1; assert.deepEqual([...M.validate(P).errors].map(e => e.path), ['xs.sidewalks.curbW']);
  P.xs.sidewalks.curbW = null; assert.deepEqual([...M.validate(P).errors].map(e => e.path), []); assert.equal(G.curbOf(P).w, 6);
});

test('owner rules table: br.width (RIDOT 2.2.1.7, a warning); deck.oh / deck.oh06 name the new place; the rule values unchanged', () => {
  const b = OW.rule('RIDOT', 'br.width'); assert.equal(b.kind, 'should-warning'); assert.equal(b.sec, '2.2.1.7'); assert.deepEqual({ ...b.value }, { sw: 5, sh: 4, shBike: 5, lane: 12 });
  ['deck.oh', 'deck.oh06'].forEach(id => { const r = OW.rule('RIDOT', id); assert.match(r.where, /Cross-section tab, card "Owner geometry warnings"/); assert.doesNotMatch(r.where, /Preliminary sizing/); });
  assert.deepEqual({ ...OW.rule('RIDOT', 'deck.oh').value }, { half: true, max: 4, maxS: 3, dS: 60 }); assert.equal(OW.rule('RIDOT', 'deck.oh').kind, 'shall-check'); assert.equal(OW.rule('RIDOT', 'deck.oh06').value, 0.6);
  assert.equal(OW.rule('CTDOT', 'br.width'), null); assert.equal(OW.rule('MassDOT', 'br.width'), null);
});
