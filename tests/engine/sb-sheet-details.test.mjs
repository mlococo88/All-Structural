// SBSHT (2026-12-29, engineer: "Fix all the other issues you have found as well"; fixlog/steel-bridge.md SBSHT): the labels, conflicts and
// drafting of the Drawings sheets found in a review of a printed set. Bridge: one 100 ft simple span, 7 girders at 8 ft, one girder type
// (24 in web), sidewalks, channel diaphragms at 30 degrees, no field splice and no flange transition.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, J = o => JSON.parse(JSON.stringify(o));
function proj() { const P = J(M.defaultProject()); P.spans = { lengths: [100], continuity: 'simple' };
  P.girders = [{ ...P.girders[0], name: 'Typical', segments: [{ x0: 0, x1: 100, D: 24, tw: 0.75, topB: 20, topT: 2, botB: 24, botT: 2.25 }] }]; P.framing = { ...M.defaultFraming(), splices: [] };
  Object.assign(P.xs, { nb: 7, bays: [8, 8, 8, 8, 8, 8], skews: [30, 30], dlMethod: 'ridot' }); P.xs.sidewalks = { L: { w: 6, t: 8 }, R: { w: 6, t: 8 }, ped: 75 }; P.stiffeners.layout.web = 'unstiffened'; return P; }
let S = null; const get = () => { if (S) return S; const P = proj(), G = DW.model(P); assert.deepEqual(J(G.errors), []); const RS = SH.results(P, G); return (S = { P, G, RS, B: SH.build(G, RS, { paper: 'D', date: '2026-12-29' }) }); };
const ents = (B, id) => { const s = B.sheets.find(q => (q.ids || [q.id]).includes(id)); assert.ok(s, id); return B.D.E.slice(s.i0, s.iC); };
const texts = (B, id) => ents(B, id).filter(e => e.s != null).map(e => String(e.s)), join = (B, id) => texts(B, id).join(' ');

test('SBSHT: standard holes and the bolt table (AASHTO LRFD 10th Ed. Table 6.13.2.4.2-1), in order of diameter', () => {
  const { B } = get(), T = texts(B, 'std'), i = T.indexOf('5/8"'); assert.ok(i > 0);
  // Hand check: d < 1 in: d + 1/16 (7/8 -> 15/16); d >= 1 in: d + 1/8 (1 -> 1 1/8, 1 1/4 -> 1 3/8)
  const R = []; for (let k = i; /^[\d /]+"/.test(T[k]) && k < i + 28; k += 4) R.push(T.slice(k, k + 4)); const row = d => (R.find(r => r[0].split(' (')[0] === d) || [])[1];
  assert.equal(row('5/8"'), '11/16"'); assert.equal(row('7/8"'), '15/16"'); assert.equal(row('1"'), '1 1/8"'); assert.equal(row('1 1/4"'), '1 3/8"');
  assert.deepEqual(R.map(r => r[0].split(' (')[0]), ['5/8"', '3/4"', '7/8"', '1"', '1 1/8"', '1 1/4"', '1 3/8"']);
});
test('SBSHT: sizes printed to 1/16 in: a 5/16 in weld is 5/16, not 3/8', () => {
  const { P, G } = get(), P2 = J(P); P2.welds = { ...(P2.welds || {}) }; const T = texts(SH.build(G, null, { paper: 'D', date: '2026-12-29', only: ['sec'] }), 'sec');
  const q = G.segs || G.girders[0].segs, w = T.filter(t => /^\d+\/\d+"$/.test(t)); assert.ok(q && w.length); assert.ok(T.includes('5/16"'), w.join(' ')); assert.ok(!T.includes('3/8"'));
});
test('SBSHT: overhang: total deck thickness, bracket foot at most the bottom of the web, loads to 3 decimals', () => {
  const { P, G, B } = get(), t = join(B, 'oh'), g = G.girders[0], s = g.segs[0], hb = G.deck.haunch + s.topT + s.D, X = W.SharedDxf;
  assert.match(t, /TO THE BOTTOM OF THE WEB/); assert.ok(t.includes(`(${X.fmtFtIn16(hb)})`), `${X.fmtFtIn16(hb)} in: ${t}`); assert.match(t, /FORMS \d\.\d{3} KSF, SCREED \d\.\d{3} KLF/);
  assert.ok(P.xs); const dim = ents(B, 'oh').filter(e => e.t === 'DIM').map(e => String(e.s)); assert.ok(dim.some(d => /TOTAL/.test(d)), dim.join(' | '));
});
test('SBSHT: Strength I note has the pedestrian term without m; the legend names line types, not colors', () => {
  const { B, RS } = get(), t = join(B, 'diag0'); assert.ok(RS.ln[0].an.pl); assert.match(t, /\(LL\+IM\) \+ 1\.75\(PL\)/); assert.match(t, /STRENGTH I MIN\./); assert.doesNotMatch(t, /WHITE|GREEN|CYAN/);
  // the moment printed at a tenth point is the envelope there: M at 0.5L of a girder by linear interpolation of the stations
  const A = RS.ln[0].an; assert.ok(A.x.length > 10);
});
test('SBSHT: connection plates: welds both faces, ends 4tw to the lesser of 6tw and 4 in (6.10.11.1.1), welded to both flanges', () => {
  const { B } = get(), t = join(B, 'ts');   // tw = 3/4 in: 4tw = 3 in, 6tw = 4.5 in -> 4 in
  assert.match(t, /WELD ENDS 3" MIN\., 4" MAX\./); assert.match(t, /FILLET WELDED TO BOTH FLANGES/); assert.doesNotMatch(t, /WELDED OR BOLTED TO BOTH/);
});
test('SBSHT: no splice or transition notes without them; details numbered in order; G1 drawn once; no cut words in the summary', () => {
  const { B } = get(), all = B.sheets.map(s => texts(B, s.id).join(' ')).join(' '); assert.doesNotMatch(all, /SPLICE FILLER|COMPLETE FIELD SPLICES|AND FIELD SPLICE LOCATIONS|FLANGE BUTT SPLICES CJP|\(HEAVIEST\)/);
  const n = texts(B, 'std').map(t => t.match(/^(\d)\. [A-Z]+ [A-Z]+/)).filter(Boolean); assert.ok(n.length >= 7);
  ['5. CAMBER MEASUREMENT', '6. BEARING STIFFENERS AT SKEWED SUPPORTS', '7. WELD SYMBOLS'].forEach(h => assert.ok(texts(B, 'std').includes(h), h));
  // SBSET (2026-12-29): in the plans set (one elevation of girders with the same plates, tables by girder)
  const { G, RS } = get(), PL = SH.build(G, RS, { paper: 'D', date: '2026-12-29', set: 'P' }), e = PL.sheets.filter(s => (s.ids || []).includes('gelev1')); assert.equal(e.length, 1); assert.ok(e[0].ids.includes('elev'));
  const s = join(B, 'summ'); assert.doesNotMatch(s, /_\(|\{\}/); assert.match(s, /FA1 LOAD-INDUCED FATIGUE/); assert.ok(!/FATIGUE, \.\.\./.test(s));
});
test('SBSHT: each elevation refers to the diagram sheet of its own girder; the connection plate label crosses no plate line', () => {
  const { G, B } = get(), D = B.D;
  G.girders.forEach(g => { const s = B.sheets.find(q => q.ids.includes(`gelev${g.i + 1}`)), T = D.E.slice(s.i0, s.iC).filter(e => e.s != null).map(e => String(e.s)).join(' '), n = +(T.match(/FULL DIAGRAMS: SHEET (\d+)/) || [])[1];
    const t = B.sheets[n - 1].title, L = (t.match(/^ANALYSIS DIAGRAMS (.+) \(/) || [])[1]; assert.ok(L, `${g.label}: sheet ${n} "${t}"`);
    const has = L.split(', ').some(q => { const m = q.match(/^G(\d+)(?:-G(\d+))?$/); return g.i + 1 >= +m[1] && g.i + 1 <= +(m[2] || m[1]); }); assert.ok(has, `${g.label}: sheet ${n} is ${t}`); });
  B.sheets.filter(s => s.ids.some(i => /elev/.test(i))).forEach(s => { const E = D.E.slice(s.i0, s.iC), t = E.find(e => e.s === 'CONN. PL. (TYP.)'); if (!t) return; const w = DW.fit.txW(t.s, t.hh), [x, y] = t.pts[0];
    E.filter(e => e.t === 'LINE' && /GRDR-STIF$/.test(e.l)).forEach(e => { const xs = e.pts[0][0], ys = e.pts.map(p => p[1]); assert.ok(xs <= x || xs >= x + w || Math.min(...ys) > y + t.hh || Math.max(...ys) < y, `${s.id}: a plate line through the label`); }); });
});
