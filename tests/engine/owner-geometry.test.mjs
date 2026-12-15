// shared/owner-geometry.js (window.SharedOwnerGeometry; OGW 2026-11-30, engineer's decisions 2026-11-30): the owner geometry rules as warnings,
// on a made-up geometry G (no app): each rule's limit by hand, its level (warning / advisory), the beam types it applies to, and the values pinned:
//   - each number once: the Steel Bridge owner-rules rows of the same rules (engine/owners.js, read by Auto design) hold the same values;
//   - lanes(w) = shared/lldf.js geometry's N_L (AASHTO 3.6.1.1.1); the MassDOT Part II deck tables and the AASHTO Table 2.5.2.6.3-1 rows.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const W = loadShared('steps.js', 'lldf.js', 'owner-geometry.js', path.join(ROOT, 'apps/steel-bridge/engine/owners.js'));
const S = W.SharedOwnerGeometry, OW = W.SBDOwners;
const ids = R => [...R.items.map(q => q.id)], item = (R, id) => R.items.find(q => q.id === id), step = (R, id) => R.steps.find(s => s.id === id);
const fas = (kind, d, o) => ({ label: 'GX', line: 0, kind, fam: '', d, bTop: null, w: null, ...(o || {}) });
/* a plain 5-girder steel bridge: 9.5 ft bays, 3.25 ft overhangs, d = 61.875 in, 8 / 8.5 in deck, 2 in haunch, no skew, no sidewalk */
function geo(o) {
  const G = { app: 'steel', nb: 5, bays: [9.5, 9.5, 9.5, 9.5], skewMax: 0, kinds: ['steel-i'], fams: [],
    side: { L: { oh: 3.25, S: 9.5, fascia: fas('steel-i', 61.875) }, R: { oh: 3.25, S: 9.5, fascia: fas('steel-i', 61.875, { line: 4 }) } },
    deck: { cip: true, ts: 8, tTot: 8.5, haunch: 2 }, depth: [{ label: 'G1', kind: 'steel-i', L: 120, cont: false, d: 61.875, dO: 72.375, dSlab: 69.875 }],
    sw: { L: null, R: null }, curbW: null, curbH: null, ctState: true, road: { Wd: 44.5, cL: 1.5, cR: 1.5, med: 0, NL: 3, roadway: 41.5 } };
  return Object.assign(G, typeof o === 'function' ? o(G) || {} : o || {});
}

test('the rule table: owners, articles, a text and a builder for every rule; cite(); no rule for AASHTO', () => {
  assert.equal(S.check('AASHTO', geo()), null); assert.deepEqual([...S.rules('AASHTO')], []);
  assert.deepEqual([...S.rules('RIDOT').map(r => r.id)], ['deck.oh', 'deck.oh06', 'br.width', 'deck.hmin']);
  assert.deepEqual([...S.rules('CTDOT').map(r => r.id)], ['deck.oh', 'sw.min', 'deck.min', 'deck.hmin', 'nb.min', 'sp.min', 'skew.butt', 'sd.mand', 'road.28', 'curb.h']);
  assert.deepEqual([...S.rules('MassDOT').map(r => r.id)], ['skew.std', 'skew.ps45', 'sd.ratio', 'deck.tab', 'sw.ubiu', 'oh.tab', 'sw.slab', 'sw.ext']);
  S.RULES.forEach(r => { assert.ok(r.text && r.sec && typeof r.run === 'function', r.id); assert.ok(S.EDITION[r.owner]); });
  assert.equal(S.cite(S.rule('CTDOT', 'deck.oh')), 'CTDOT BRSDM V2 9.7.1.5'); assert.equal(S.cite(S.rule('RIDOT', 'br.width')), 'RIDOT BDM 2.2.1.7');
});

test('each number once: the Steel Bridge owner-rules rows of the same rules hold the shared values (Auto design reads those rows)', () => {
  const v = (o, id) => JSON.parse(JSON.stringify(OW.rule(o, id).value)), sv = (o, id) => JSON.parse(JSON.stringify(S.rule(o, id).value));
  assert.deepEqual(v('RIDOT', 'deck.oh'), sv('RIDOT', 'deck.oh')); assert.equal(v('RIDOT', 'deck.oh06'), sv('RIDOT', 'deck.oh06')); assert.equal(v('RIDOT', 'deck.hmin'), sv('RIDOT', 'deck.hmin').min);
  assert.deepEqual(v('CTDOT', 'deck.oh'), sv('CTDOT', 'deck.oh')); assert.deepEqual(v('CTDOT', 'deck.min'), sv('CTDOT', 'deck.min'));
  assert.equal(v('CTDOT', 'deck.hmin'), sv('CTDOT', 'deck.hmin').min); assert.deepEqual(v('CTDOT', 'spacing'), { nb: sv('CTDOT', 'nb.min'), s: sv('CTDOT', 'sp.min') });
  assert.deepEqual(v('MassDOT', 'sd.ratio'), sv('MassDOT', 'sd.ratio')); assert.equal(v('MassDOT', 'xf.skew40'), sv('MassDOT', 'skew.std').std); assert.equal(v('MassDOT', 'xf.skew50'), sv('MassDOT', 'skew.std').big);
});

test('lanes(w) = shared/lldf.js geometry N_L (3.6.1.1.1: INT(w/12), 20 to 24 ft two lanes)', () => {
  const geometry = W.SharedLLDF.geometry;
  [12, 19.9, 20, 22, 24, 24.1, 35.9, 36, 41.5, 60].forEach(w => { const g = geometry({ spacings: [10], Nb: 2, OL: (w + 2) / 2 - 5, OR: (w + 2) / 2 - 5, rL: 1, rR: 1 }); assert.equal(Math.abs(g.roadway - w) < 1e-9, true); assert.equal(S.lanes(w), g.NL, `w = ${w}`); });
});

test('RIDOT 9.4.1.4 by hand: o_lim = min(d, S/2, 4 ft; 3 ft for a steel fascia less than 5 ft deep; 4 ft for concrete), o/d > 0.6 steel only', () => {
  let R = S.check('RIDOT', geo()); assert.equal(step(R, 'og.ridot.oh.L.lim').value, 4); assert.deepEqual(ids(R), ['ridot.oh06.L', 'ridot.oh06.R', 'ridot.sh']);
  R = S.check('RIDOT', geo(G => { G.side.L.fascia.d = 49.875; G.side.L.oh = 3.1; }));   // d = 4.156 ft < 5: 3 ft governs
  assert.equal(step(R, 'og.ridot.oh.L.l4').value, 3); assert.equal(step(R, 'og.ridot.oh.L.lim').value, 3); assert.ok(ids(R).includes('ridot.oh.L'));
  // a concrete fascia beam 54 in deep (4.5 ft): L_4 = 4 (the 3 ft is for steel fascia girders); o/d not checked
  R = S.check('RIDOT', geo(G => { G.kinds = ['ps-i']; G.app = 'ps'; ['L', 'R'].forEach(sd => { G.side[sd].fascia = fas('ps-i', 54); G.side[sd].oh = 4.25; }); }));
  assert.equal(step(R, 'og.ridot.oh.L.l4').value, 4); assert.equal(step(R, 'og.ridot.oh.L.lim').value, 4); assert.ok(ids(R).includes('ridot.oh.L')); assert.equal(step(R, 'og.ridot.oh06.L'), undefined);
});

test('RIDOT 6.5.1 / 9.4.6 (RHMIN): haunch 2 in minimum; 1.5 in warns, 2 in is at the minimum (no warning)', () => {
  let R = S.check('RIDOT', geo(G => { G.deck.haunch = 1.5; }));
  assert.equal(item(R, 'ridot.haunch').level, 'warning');
  assert.equal(item(R, 'ridot.haunch').text, 'Haunch 1.50 in is less than the RIDOT minimum 2 in (RIDOT BDM 6.5.1, 9.4.6).');
  assert.match(step(R, 'og.ridot.haunch').label, /WARNING/);
  R = S.check('RIDOT', geo()); assert.equal(item(R, 'ridot.haunch'), undefined); assert.match(step(R, 'og.ridot.haunch').label, /at least the minimum/);
});

test('RIDOT 2.2.1.7: sidewalk clear width with the curb width (default 6 in); shoulder from N_L lanes of 12 ft; the lane note', () => {
  const R = S.check('RIDOT', geo({ sw: { L: { w: 5.4, t: 8 }, R: { w: 5.6, t: 8 } }, curbW: 7, road: { Wd: 44.5, cL: 5.4, cR: 5.6, med: 0, NL: 2, roadway: 33.5 } }));
  assert.ok(Math.abs(step(R, 'og.ridot.sw.L').value - (5.4 - 7 / 12)) < 1e-12); assert.ok(ids(R).includes('ridot.sw.L')); assert.ok(!ids(R).includes('ridot.sw.R'), '5.6 − 7/12 = 5.017');
  assert.equal(step(R, 'og.ridot.wcc').value, 33.5); assert.equal(step(R, 'og.ridot.sh').value, 4.75); assert.ok(!ids(R).includes('ridot.sh'));
  assert.ok(R.notes.some(t => /4\.75 ft .*5 ft is preferred for a bicycle lane/.test(t)));
  const E = S.check('RIDOT', geo({ road: { err: 'no deck edges' } })); assert.ok(E.notes.some(t => /^Roadway width: not derived \(no deck edges\)/.test(t)));
});

test('CTDOT by hand: overhang min(4, d), sidewalk 5 ft, deck 8.5 in, haunch 1 / 2 in (bulb tee) and 4 / 6 in advisories, 4 lines, 9 ft (advisory), butted units 45°, 28 ft behind its setting, curb height', () => {
  let R = S.check('CTDOT', geo()); assert.deepEqual(ids(R), []);
  R = S.check('CTDOT', geo(G => { G.side.L.oh = 4.5; G.deck.tTot = 8; G.deck.haunch = 0.75; G.nb = 3; G.bays = [8.75, 9]; G.sw.L = { w: 5.25, t: 7 }; }));
  assert.deepEqual(ids(R), ['ct.oh.L', 'ct.sw.L', 'ct.deck', 'ct.haunch', 'ct.nb', 'ct.sp', 'ct.curb.L']);
  assert.deepEqual([...R.items.map(q => q.level)], ['warning', 'warning', 'warning', 'warning', 'warning', 'advisory', 'advisory']);
  assert.equal(item(R, 'ct.sw.L').text, 'Left sidewalk clear width 5.25 ft − 6.00 in curb = 4.75 ft is less than the CTDOT minimum 5 ft, not counting the curb (CTDOT BRSDM V2 13.11.2).');   // decided 2026-11-30: clear of the curb
  assert.equal(item(R, 'ct.curb.L').text, 'Left bridge curb height 7.00 in (the sidewalk thickness) differs from the approach curb reveal 6.00 in (CTDOT setting; 6 in where the approaches have no curb): the curb on the structure should match the approach curbing (CTDOT BRSDM V2 13.11.2).');
  ['deck.oh', 'sw.min', 'road.28', 'curb.h'].forEach(id => assert.match(S.ruleNote(S.rule('CTDOT', id)), /^ \(Decided by the engineer 2026-11-30: /, id)); assert.match(item(R, 'ct.oh.L').text, /special forming requirements/);
  R = S.check('CTDOT', geo(G => { G.kinds = ['ps-bt']; G.app = 'ps'; G.deck.haunch = 1.5; ['L', 'R'].forEach(sd => { G.side[sd].fascia = fas('ps-bt', 72); }); G.depth = []; }));
  assert.equal(item(R, 'ct.haunch').text, 'Haunch 1.50 in is less than the CTDOT minimum 2 in (prestressed bulb tee) (CTDOT BRSDM V2 9.7.1.1.1CT).');
  assert.equal(item(R, 'ct.oh.L'), undefined, '3.25 ≤ min(4, 72/12)');
  R = S.check('CTDOT', geo(G => { G.deck.haunch = 6.5; })); assert.equal(item(R, 'ct.haunch.r').level, 'advisory'); assert.match(item(R, 'ct.haunch.r').text, /detailed by the designer/);
  R = S.check('CTDOT', geo(G => { G.kinds = ['ps-box-adj']; G.app = 'ps'; G.skewMax = 46; G.side.L.fascia = fas('ps-box-adj', 27); G.side.R.fascia = fas('ps-box-adj', 27); G.side.L.oh = G.side.R.oh = 2; G.deck.cip = false; G.depth = []; }));
  assert.ok(ids(R).includes('ct.skew')); assert.ok(!ids(R).includes('ct.deck'));
  R = S.check('CTDOT', geo({ road: { Wd: 30, cL: 1.5, cR: 1.5, med: 0, NL: 2, roadway: 27 } })); assert.ok(ids(R).includes('ct.road')); assert.equal(step(R, 'og.ct.wcc').value, 27);
  R = S.check('CTDOT', geo({ ctState: false, road: { Wd: 30, cL: 1.5, cR: 1.5, med: 0, NL: 2, roadway: 27 } })); assert.ok(!ids(R).includes('ct.road'));
  // span-to-depth mandatory: steel 120 ft simple, d_o 72.375 ≥ 0.040(120)(12) = 57.6, d_s 61.875 ≥ 47.52: none; a 50 in steel section: d_s < 47.52 → warning
  R = S.check('CTDOT', geo(G => { G.depth = [{ label: 'G1', kind: 'steel-i', L: 150, cont: false, d: 55, dO: 65.5 }]; }));
  assert.deepEqual(ids(R), ['ct.sd.0.0', 'ct.sd.0.1']); assert.equal(step(R, 'og.ct.sd.0.0').sub, '0.04(150.00)(12) = 72.00\\ \\text{in}\\ \\gt\\ 65.50');
});

test('MassDOT by hand: skew 40 (advisory) / 50 (warning) / 45 for adjacent and spread boxes and NEBT; 3.6.1.3; Part II deck tables; UBIU; Part II overhangs; sidewalk slab; 3.5.3.11 steel only', () => {
  let R = S.check('MassDOT', geo()); assert.deepEqual(ids(R), ['md.oh.L', 'md.oh.R']);
  assert.equal(item(R, 'md.oh.L').text, 'Left overhang 3.25 ft (from the fascia stringer centerline) is outside the MassDOT Part II deck tables (max 3.0 ft for steel stringers): design the overhang to AASHTO Section 13 (Part II Dwg 7.3.6).');   // L/d_o = 1440/69.875 = 20.6 (≤ 21: no item); o = 3.25 > 3.0 ft
  R = S.check('MassDOT', geo({ depth: [{ label: 'G1', kind: 'steel-i', L: 125, cont: false, d: 61.875, dO: 72.375, dSlab: 69.875 }] })); assert.equal(item(R, 'md.sd.0.o').level, 'advisory');   // 1500/69.875 = 21.5
  R = S.check('MassDOT', geo({ skewMax: 42 })); assert.equal(item(R, 'md.skew').level, 'advisory'); R = S.check('MassDOT', geo({ skewMax: 51 })); assert.equal(item(R, 'md.skew').level, 'warning');
  // Part II tables: 7.2.1 steel at S = 12.2 ft -> the 12.5 ft row 10.5 in; 7.2.2 at 12.2 -> 8.5 in; outside 5–15 ft: an advisory
  assert.deepEqual(JSON.parse(JSON.stringify(S.mdDeck('steel', 12.2))), { Srow: 12.5, t: 10.5, dwg: '7.2.1', name: 'steel stringers' }); assert.equal(S.mdDeck('nebt', 12.2).t, 8.5);
  assert.equal(S.mdDeck('steel', 9.5).t, 8); assert.equal(S.mdDeck('steel', 15).t, 13); assert.equal(S.mdDeck('nebt', 15).t, 10.5); assert.equal(S.mdDeck('steel', 15.1), null);
  R = S.check('MassDOT', geo({ bays: [16, 16] })); assert.equal(item(R, 'md.deck').level, 'advisory');
  R = S.check('MassDOT', geo(G => { G.sw.L = { w: 12.5, t: 2 }; })); assert.equal(item(R, 'md.ubiu.L').level, 'advisory'); assert.ok(ids(R).includes('md.swslab.L'), '8.5 + 2 = 10.5 < 11'); assert.ok(!ids(R).includes('md.swext') && R.notes.some(t => /3\.5\.3\.11 are applied/.test(t)));   // MDSW2: a note, no longer a warning
  // spread box: from the outside face, o − w/2 = 3.25 − 47.5/24 = 1.27 ≤ 2.5; NEBT: o − b_f/2 = 3.25 − 47.24/24 = 1.28 ≤ 2.0; 3.5 ft NEXT; PS: no 3.5.3.11 item
  R = S.check('MassDOT', geo(G => { G.app = 'ps'; G.kinds = ['ps-bt']; G.fams = ['nebt']; G.skewMax = 46; G.depth = []; ['L', 'R'].forEach(sd => { G.side[sd].fascia = fas('ps-bt', 47.24, { fam: 'nebt', bTop: 47.24 }); G.side[sd].oh = 3.5; }); G.sw.L = { w: 6, t: 8 }; }));
  assert.ok(ids(R).includes('md.skew45')); assert.ok(Math.abs(step(R, 'og.md.oh.L').sub.split(' ')[0] - (3.5 - 47.24 / 24)) < 1e-3); assert.ok(!ids(R).includes('md.swext'));
});

test('AASHTO Table 2.5.2.6.3-1 rows (k L × 12, slabs ≥ 6.5 in)', () => {
  const r = q => JSON.parse(JSON.stringify(S.sdRows(q).map(z => [z.row, z.k, Math.round(z.need * 1e6) / 1e6])));
  assert.deepEqual(r({ kind: 'ps-i', L: 100, cont: false, d: 54, dO: 64 }), [['Prestressed concrete: precast I-beams', 0.045, 54]]);
  assert.deepEqual(r({ kind: 'ps-box-adj', L: 60, cont: true, d: 27 }), [['Prestressed concrete: adjacent box beams', 0.025, 18]]);
  assert.deepEqual(r({ kind: 'ps-slab-adj', L: 15, cont: false, d: 12 }), [['Prestressed concrete: slabs', 0.03, 6.5]]);
  assert.deepEqual(r({ kind: 'steel-i', L: 100, cont: true, d: 40, dO: 50 }), [['Steel: overall depth of composite I-beam', 0.032, 38.4], ['Steel: depth of I-beam portion of composite I-beam', 0.027, 32.4]]);
});

test('MDTAB: the MassDOT Part II deck tables, reinforcement columns (Dwg 7.2.1, 7.2.2, April 2024), mdDeckBars', () => {
  // 7.2.2: #4 transverse to 7'-0", #5 from 7'-6"; 7.2.1: #4 to 6'-6", #5 from 7'-0"; longitudinal #4 on every row; every bar at 6 in
  const b = (t, S) => { const q = S0.mdDeckBars(t, S); return q && [q.Srow, q.t, q.trB, q.trT, q.lgB, q.lgT, q.s, +q.AsTr.toFixed(4), +q.AsLg.toFixed(4)]; };
  const S0 = S;
  assert.deepEqual(b('nebt', 7.0), [7.0, 8, 4, 4, 4, 4, 6, 0.4, 0.4]); assert.deepEqual(b('nebt', 7.2), [7.5, 8, 5, 5, 4, 4, 6, 0.62, 0.4]);
  assert.deepEqual(b('nebt', 5), [5, 8, 4, 4, 4, 4, 6, 0.4, 0.4]); assert.deepEqual(b('nebt', 15), [15, 10.5, 5, 5, 4, 4, 6, 0.62, 0.4]); assert.deepEqual(b('nebt', 11.2), [11.5, 8.5, 5, 5, 4, 4, 6, 0.62, 0.4]);
  assert.deepEqual(b('steel', 6.5), [6.5, 8, 4, 4, 4, 4, 6, 0.4, 0.4]); assert.deepEqual(b('steel', 6.6), [7.0, 8, 5, 5, 4, 4, 6, 0.62, 0.4]); assert.deepEqual(b('steel', 12.2), [12.5, 10.5, 5, 5, 4, 4, 6, 0.62, 0.4]);
  assert.equal(S.mdDeckBars('nebt', 4.9), null); assert.equal(S.mdDeckBars('nebt', 15.1), null); assert.equal(S.mdDeckBars('x', 9), null);
  // the thickness function is unchanged
  assert.deepEqual(JSON.parse(JSON.stringify(S.mdDeck('nebt', 7.2))), { Srow: 7.5, t: 8, dwg: '7.2.2', name: 'NEBT beams and 36 in / 48 in box beams' });
});
