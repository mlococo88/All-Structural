// apps/ps-bridge CADPS (2026-12-22): the MassDOT CAD items of the drawings (the Steel Bridge app's CAD-2 to CAD-5), display / export only:
//   1. every text of every sheet, title block included, at least 0.125 in plotted (before: 0.06 to 0.10 in); every sheet fits its paper; no two texts overlap;
//   2. the sections numbered in sheet order; a cut's bubble gives the sheet its section is drawn on, the title's bubble the sheet it is cut on;
//   3. girder types drawn alike share a sheet and small sheets of one kind share a paper D sheet; every table cell and dimension of the
//      one-sheet-per-drawing set (combine: false) is still in the set;
//   4. the deck sheet's top bars at the engine's effective depth above the soffit (before: near the bottom of the slab);
//   5. no note cut at 250 characters (before: the notes were cut there before they were broken into lines).
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';
import { textBoxes, textOverlaps, describe } from './overlap.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));   // the page's own scripts, in its order
const X = W.SharedDxf, SH = W.PSBSheets, BR = W.PSBBridge, J = v => JSON.parse(JSON.stringify(v)), DATE = '2026-12-22';
const newP = () => W.PSBModel.newProject(), close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${m}: ${a} vs ${b}`);
function projects() {
  const o = {}, types = P => { P.types = BR.newTypes(P); BR.syncSpans(P); return P; };
  o.newProject = newP();
  { const P = newP(); Object.assign(P.project, { name: 'Example Road over the Example River', number: 'B-123', owner: 'Town of Example' }); P.spans.lengths = [80, 110, 80]; P.spans.continuity = 'composite'; P.xs.skews = [15, 15, 15, 15]; P.xs.nb = 6; P.xs.bays = [8, 9, 9.5, 9, 8];
    P.base.deck.on = true; P.base.loads.diaph = [{ a: 27, P: 2.1 }, { a: 54, P: 2.1 }]; o.threeSpans = types(P); }
  { const P = newP(); P.base.owner = 'MassDOT'; P.base.girder = 'MassDOT S48-21'; P.base.ts = 5; P.base.harp.n = 0; P.base.rows = [{ n: 20, y: 2, nd: 4, dbnd: 6 }]; P.xs.nb = 11; P.xs.bays = Array(10).fill(4); P.spans.lengths = [42]; o.deckBeams = types(P); }
  { const P = newP(); P.base.girder = 'PCINE SDB48-15'; P.base.ts = 0; P.base.harp.n = 0; P.base.rows = [{ n: 20, y: 2.5, nd: 0, dbnd: 0 }]; P.xs.bays = Array(4).fill(61 / 12); P.spans.lengths = [35]; o.short = types(P); }
  Object.values(o).forEach(P => BR.fill(P)); return o;
}
const PR = projects(), build = (P, paper, x) => SH.build(J(P), { paper, date: DATE, ...x }), part = (B, i0, i1) => ({ ...B.D, E: B.D.E.slice(i0, i1) });
// sheets of the set, and of the set with one drawing a sheet: [paper D, combine: false, paper B]
const COUNT = { newProject: [11, 17, 18], threeSpans: [21, 42, 39], deckBeams: [11, 17, 18], short: [11, 17, 18] };

test('CADPS: every text at least 0.125 in plotted, every sheet fits, no two texts overlap (paper D and B)', () => {
  for (const [name, P] of Object.entries(PR)) ['D', 'B'].forEach((paper, i) => {
    const B = build(P, paper); assert.equal(B.sheets.length, COUNT[name][2 * i], `${name} ${paper}: sheets`); let n = 0;
    B.sheets.forEach(s => { const D = part(B, s.i0, s.i1), tb = textBoxes(D, X); n += tb.length; assert.ok(!s.over, `${name} ${paper} ${s.id} fits`);
      tb.forEach(b => assert.ok(b.hh / s.k >= 0.125 - 1e-9, `${name} ${paper} ${s.id}: "${b.s}" ${(b.hh / s.k).toFixed(3)} in`));
      assert.deepEqual(textOverlaps(D, X).map(describe), [], `${name} ${paper} ${s.id}: overlaps`); });
    assert.ok(X.validate(B.D.toDXF({ ltscale: 1 })).ok); console.log(`       ${name} paper ${paper}: ${B.sheets.length} sheets, ${n} texts`);
  });
});

test('CADPS: the sections numbered in sheet order; each cut names the sheet of its section and each section the sheet it is cut on', () => {
  for (const [name, P] of Object.entries(PR)) for (const paper of ['D', 'B']) {
    const B = build(P, paper), tags = B.sheets.flatMap(s => B.D.E.slice(s.i0, s.i1).filter(e => e.sec).map(e => ({ ...e.sec, s: e.s, n: s.n }))), keys = [...new Set(tags.map(t => t.key))];
    assert.ok(keys.length >= 2, name);
    keys.forEach((k, i) => { const q = tags.filter(t => t.key === k), on = r => q.filter(t => t.role === r && t.part === 'sh');
      q.filter(t => t.part === 'n').forEach(t => assert.equal(t.s, String(i + 1), `${name} ${paper} ${k}: its number`));
      assert.equal(on('title').length, 1, `${name} ${paper} ${k}: drawn once`); assert.ok(on('cut').length >= 1, `${name} ${paper} ${k}: cut on an elevation`);
      on('cut').forEach(t => assert.equal(t.s, String(on('title')[0].n))); assert.equal(on('title')[0].s, String(on('cut')[0].n)); });
  }
});

test('CADPS: girder types drawn alike and small sheets share a sheet; nothing of the one-drawing-a-sheet set is lost', () => {
  for (const [name, P] of Object.entries(PR)) {
    const A = build(P, 'D', { combine: false }), B = build(P, 'D'); assert.equal(A.sheets.length, COUNT[name][1], name);
    const ids = B.sheets.flatMap(s => s.ids); assert.deepEqual(J(ids).sort(), J(A.sheets.map(s => s.id)).sort(), `${name}: every drawing is on a sheet of the set`);
    /* the section bubbles left out: their sheet numbers follow the set */ const cells = Q => new Set(Q.sheets.filter(s => !/^cover/.test(s.id)).flatMap(s => textBoxes({ ...Q.D, E: Q.D.E.slice(s.i0, s.iC).filter(e => !e.sec) }, X).map(b => b.s)).filter(t => /\d/.test(t) && t.length < 40)), b = cells(B);
    const lost = [...cells(A)].filter(t => !b.has(t) && !/\(G\d+\)|TYPE|LINES|SPAN|SHEET/.test(t)); assert.deepEqual(lost, [], `${name}: values not in the combined set`);
    // the types on one elevation have the same girder, strands and span
    B.sheets.filter(s => /^strd|^elev/.test(s.id)).forEach(s => { const T = SH.typeModels(J(P), {}).types.filter(t => s.ids.includes(s.id.slice(0, 4) + t.k)); if (s.id.startsWith('strd')) T.forEach(t => assert.deepEqual(J([t.girder, t.rows, t.nh]), J([T[0].girder, T[0].rows, T[0].nh]))); });
  }
});

test('CADPS: the deck sheet: top bars at the engine\'s d from the soffit, bottom bars at its d from the top of the slab', () => {
  const P = PR.threeSpans, B = build(P, 'D'), s = B.sheets.find(q => q.id === 'deck'), E = B.D.E.slice(s.i0, s.iC), t = SH.typeModels(J(P), {}).types.find(q => q.lines.includes(1)), Dk = t.R.deck;
  const soffit = Math.min(...E.filter(e => e.t === 'PL' && e.l === 'S-DECK').flatMap(e => e.pts.map(p => p[1]))), ys = E.filter(e => e.t === 'LINE' && e.l === 'S-REBAR').map(e => e.pts[0][1] - soffit).sort((a, b) => b - a);
  assert.equal(ys.length, 2); close(ys[0], Dk.neg.dEff, 'top bars above the soffit'); close(ys[1], Dk.ts - Dk.pos.dEff, 'bottom bars above the soffit');
  // by hand: t_s 8 in, 2.5 in top and 1 in bottom clear cover, 0.31 in2 bars (d_b = sqrt(4 x 0.31 / pi) = 0.628 in): 8 - 2.5 - 0.314 = 5.186 in; 1 + 0.314 = 1.314 in
  assert.ok(Math.abs(ys[0] - 5.186) < 0.001 && Math.abs(ys[1] - 1.314) < 0.001, ys.join(' '));
});

test('CADPS: no note cut at 250 characters', () => {
  for (const paper of ['D', 'B']) { const B = build(PR.threeSpans, paper), txt = re => B.sheets.filter(s => re.test(s.id)).flatMap(s => B.D.E.slice(s.i0, s.iC).filter(e => e.t === 'TEXT').map(e => e.s)).join(' ').replace(/\s+/g, ' ');
    assert.ok(txt(/^camb\d/).includes('OTHER LINES OF THIS TYPE: THAT TAB WITH THAT LINE.'), 'camber'); assert.ok(txt(/^endz\d/).includes('AASHTO LRFD 10TH ED. 5.9.4.4.'), 'end zone');
    assert.ok(txt(/^summ/).includes('A RATIO UP TO 1.0 PASSES.'), 'design summary'); assert.ok(txt(/^diag/).includes('THE SHEARS AT THE ENDS.'), 'diagrams'); }
});
