// SBSIMP (2026-12-02; display only, no computed result changes): small Steel Bridge Design display fixes found by an audit
// (fixlog/steel-bridge.md SBSIMP).
// 1. Rating tab topics (ui/rating.js TOPICS): the MBE articles the topic's steps already cite; dc and ll stay '' (no MBE article in their steps).
// 2. Shear & stiffeners report: the layout rows carry no Δf, so CP2 is not checked there; the note names the Fatigue & studs tab (detail
//    Cp-stiff) and links the Fatigue details subsection (key fat.fa) when the report has it.
// 3. Report: the distribution factor sketches of every region of R.regions (before: regions[0] only).
// 4. Erection sheet: the detail allowance to 0.1 % ("2.5%", "3%"; before rounded to an integer, "3%" for 2.5 %).
// 6. Cross-frames: the text cells hidden behind a number (CF6 gage, β breakdown, CFD basis) appended after it (ui/framing.js ckXtra).
// 7. Girder section sheet: the transverse bar spacing whenever one is available (entered, else engine/deck.js DEF), deck design on or off.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js', 'section-fill.js', 'deck.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/autodesign.js', 'engine/drawings.js', 'engine/deck.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js', 'engine/sheets.js', 'ui/deflection.js', 'ui/graphics.js', 'ui/gfxa.js', 'report/data.js', 'report/builders.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, J = o => JSON.parse(JSON.stringify(o));
let base = null; const get = () => { if (!base) { const B = W.SBDReportData.compute(M.defaultProject(), 0), Md = W.SBDReportBuild.model(B, { detail: 'gov' }), doc = W.SharedReport.build(Md); base = { B, Md, doc }; } return base; };

test('SBSIMP 1: Rating topics carry the MBE articles their steps cite', () => {
  const T = Object.fromEntries(W.SBDRatingUI.TOPICS.x().map(t => [t.key, t.ref]));
  assert.equal(T.phi, 'MBE 4th Ed. Eq. 6A.4.2.1-3; Art. 6A.4.2.4; Tables 6A.4.2.3-1, 6A.4.2.4-1');
  assert.equal(T.cap, 'MBE 4th Ed. Eq. 6A.4.2.1-2; Art. 6A.6.4.2.2');
  assert.equal(T.rf, 'MBE 4th Ed. Eq. 6A.4.2.1-1; Table 6A.4.2.2-1');
  assert.equal(T.dc, ''); assert.equal(T.ll, '');
  assert.equal(W.SBDRatingUI.TOPICS.v()[0].ref, 'MBE 4th Ed. Arts. 6A.4.4.4, 6A.8.3');
});

test('SBSIMP 2: the Shear section says CP2 is checked on the Fatigue & studs tab (Cp-stiff), linked to the Fatigue details subsection', () => {
  const { Md, doc } = get(), ts = Md.sections.find(s => s.id === 'shear').subs.find(q => q.id === 'ts'), t = ts.items[0].text;
  assert.match(t, /CP2 \(fatigue at the weld toes\) is not checked from these rows/); assert.match(t, /\[\[tab:fat\|Fatigue & studs tab\]\] \(detail Cp-stiff\), see \[\[fat\.fa\]\]\./);
  assert.equal(Md.sections.find(s => s.id === 'fat').subs.find(q => q.id === 'fa').key, 'fat.fa'); assert.deepEqual(J(doc.unresolved), []);
  assert.match(W.SharedReport.text(doc), /\(detail Cp-stiff\), see §\d+\.\d+\./);
  // the Fatigue & studs section left out: the tab link only, no § reference
  const B = W.SBDReportData.compute(M.defaultProject(), 0), M2 = W.SBDReportBuild.model(B, { detail: 'gov', include: { fat: false } }), d2 = W.SharedReport.build(M2);
  const t2 = M2.sections.find(s => s.id === 'shear').subs.find(q => q.id === 'ts').items[0].text;
  assert.match(t2, /\(detail Cp-stiff\)\.$/); assert.deepEqual(J(d2.unresolved), []);
});

test('SBSIMP 3: the distribution factor sketches of every region', () => {
  const { B, Md } = get(), R = B.loads, dk = Md.sections.find(s => s.id === 'loads').subs.find(q => q.id === 'dfsk');
  assert.ok(R.regions.length > 1, 'the built-in project has several regions');
  R.regions.forEach(rg => assert.ok(dk.items.some(i => i.caption.includes(`, ${rg.label}: `)), `a sketch of ${rg.label}`));
  const per = dk.items.filter(i => i.caption.includes(`, ${R.regions[0].label}: `)).length;
  assert.equal(dk.items.length, per * R.regions.length, `${per} sketches per region × ${R.regions.length} regions`);
  console.log(`       ${R.regions.length} regions (${R.regions.map(r => r.label).join(', ')}), ${dk.items.length} sketches`);
});

const erect = P => { const G = DW.model(P); return SH.build(G, null, { paper: 'D', only: ['erect'], date: '2026-12-02' }).D.E.filter(e => e.t === 'TEXT').map(e => e.s); };
test('SBSIMP 4: erection sheet: the detail allowance to 0.1 % (2.5 % reads 2.5, 3 % reads 3)', () => {
  const P = J(M.defaultProject()); P.framing = { ...M.defaultFraming(), splices: [82] };
  P.xs.allow = 2.5; assert.ok(erect(P).includes('WITH 2.5% DETAIL ALLOWANCE (KIP)'), '2.5 %'); assert.ok(!erect(P).includes('WITH 3% DETAIL ALLOWANCE (KIP)'), 'not rounded to 3 %');
  P.xs.allow = 3; assert.ok(erect(P).includes('WITH 3% DETAIL ALLOWANCE (KIP)'), '3 % (no ".0")');
});

test('SBSIMP 6: cross-frames: the hidden text cells after the number (ckXtra), in the Report table', () => {
  const X = (...a) => J(W.SBDFramingUI.ckXtra(...a));   // J: arrays of the test realm
  // CF6 edge distance: the demand is the number m.edge; its cell holds the gage
  assert.deepEqual(X({ id: 'CF6' }, { cells: ['1 1/4 in (g = 1 3/4)', '1 to 3 in'], demand: 1.25, capacity: 3 }, 0), ['1 1/4 in (g = 1 3/4)']);
  assert.deepEqual(X({ id: 'CF6' }, { cells: ['1 1/4 in (g = 1 3/4)', '1 to 3 in'], demand: 1.25, capacity: 3 }, 1), []);
  // CFD β_T: the resistance cell's breakdown; the ratio cell (a number) is not repeated
  assert.deepEqual(X({ id: 'CFD' }, { cells: ['β_T,req = 900 kip-in/rad', 'β_T = 1200 (β_br = 2000, β_sec = ∞, β_g = 5000)', '0.75'], demand: 900, capacity: 1200 }, 1), ['β_T = 1200 (β_br = 2000, β_sec = ∞, β_g = 5000)']);
  // a cell already shown (no number) is not appended; plain numbers (CF1) are not appended; CF10's texts are ckRec's
  assert.deepEqual(X({ id: 'CF11' }, { cells: ['S/d = 1.50, X-frame', 'X when …'] }, 0), []);
  assert.deepEqual(X({ id: 'CF1' }, { cells: ['10.00', '50.00', '80.00', '120.00', '0.08'], demand: 10, capacity: 120 }, 1), []);
  assert.deepEqual(X({ id: 'CF10' }, { cells: ['30.00 in (web D)', '45.00 in', 'K (bottom)-frame (S/h = 2.19)', 'X-frame'], demand: 30, capacity: 45 }, 1), []);
  assert.deepEqual(X({ id: 'CF10' }, { cells: ['30.00 in (web D)', '45.00 in', 'K (bottom)-frame (S/h = 2.19)', 'X-frame'], demand: 30, capacity: 45 }, 0), ['30.00 in (web D)']);
  // the Report: every CF6 edge-distance row carries its gage after the number
  const { B, Md } = get(), ck = Md.sections.find(s => s.id === 'frm').subs.find(q => q.id === 'ck'), rows = ck.items.find(i => i.type === 'table').rows;
  const edge = rows.filter(r => /^CF6 /.test(r[0]) && /edge distance$/.test(r[1]));
  assert.ok(edge.length > 0, 'CF6 edge rows'); edge.forEach(r => assert.match(r[2].t, /^\d+\.\d\d; .*\(g = /, r[2].t));
  const it = B.frm.C.find(c => c.id === 'CF6').items.find(q => /edge distance$/.test(q.loc));
  assert.equal(edge[0][2].t.split('; ')[0], W.SharedUnits.fmt(it.demand, 2), 'the number as before');
});

test('SBSIMP 7: girder section sheet: the transverse bar spacing whenever one is available', () => {
  const tx = (Wd, P) => { const B = Wd.SBDSheets.build(Wd.SBDDrawings.model(P), null, { paper: 'D', date: '2026-12-02', only: ['gsec0'] }), s = B.sheets[0];
    return B.D.E.slice(s.i0, s.iC).filter(e => e.t === 'TEXT' && /TRANSV\./.test(e.s)).map(e => e.s); };
  const P = J(M.defaultProject()); assert.equal(P.deckDesign.on, false); assert.equal(P.deckDesign.sTop, undefined);
  // deck design off, no spacing entered: the deck design's default (engine/deck.js DEF: 6 in), as the Deck card shows it
  const T0 = tx(W, P); assert.ok(T0.length && T0.every(t => /^ON #5 TRANSV\. @ 6", CLR\. /.test(t)), T0.join(' | '));
  // entered, deck design off: the entered spacing
  const P1 = J(P); Object.assign(P1.deckDesign, { sTop: 7.5, sBot: 9 }); const T1 = tx(W, P1);
  assert.ok(T1.some(t => /^ON #5 TRANSV\. @ 7 1\/2", CLR\. 2 1\/2"/.test(t)) && T1.some(t => /^ON #5 TRANSV\. @ 9", CLR\. 1"/.test(t)), T1.join(' | '));
  // no spacing at all (engine/deck.js not loaded, none entered): as before, no spacing
  const T2 = tx(load(), P); assert.ok(T2.length && T2.every(t => /^ON #5 TRANSV\., CLR\. /.test(t)), T2.join(' | '));
});
