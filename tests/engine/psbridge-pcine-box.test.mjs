// apps/ps-bridge PCINE-BOX (2026-12-22): the PCI Northeast box deck beams (BDB, sheet DB 04) and spread box deck beams (SBDB, sheet DB 05) of
// the Northeast Deck Beam Guide Details, PCINER-25-DB 1st Ed. (issue date 12/15/2025), and the PCI Northeast sections in Auto design. The
// table and the outline of sheet DB 01 are checked in shared-pcine-deckbeams.test.mjs.
//   (1) the library: 56 beams, their picker groups, the drawn outline and voids; every one computes, worked steps = the engine;
//   (2) the 6½ in top flange option (sheet DB 01) by hand, with and without the ½ in grinding allowance; off by default;
//   (3) BDB: DB 06 distribution, joints of the full depth, distribution bars, as the solid beams; (4) SBDB: type (b) / (c) of Tables 4.6.2.2.2b-1
//       and 4.6.2.2.3a-1 by hand, joints 8½ in deep (hand), no distribution-bar check;
//   (5) the strand pattern of sheet DB 08: caps, the second row 1 in below the void accepted, too many strands or draped strands flagged;
//   (6) Auto design: the beams of the same kind (and width), straight strands in the pattern's two rows; the joint width of DB 09 for a spread box.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const S = W.PSBSections, PC = W.PSBPcine, IC = W.PSBInputCheck, J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const NAMES = Object.keys(S.MD).filter(n => /^PCINE S?BDB/.test(n));
/* 5 beams at S ft, one span L ft, no topping, straight rows */
function run(name, L, sp, rows, f) {
  const P = W.PSBModel.newProject(); P.base.girder = name; P.base.harp.n = 0; P.base.ts = 0; P.types.forEach(T => { T.ovr = {}; }); P.base.rows = rows; P.xs.bays = Array(4).fill(sp); P.spans.lengths = [L]; if (f) f(P);
  const inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)); return { P, inp, R };
}
const row = (n, y) => ({ n, y, nd: 0, dbnd: 0 });
const pairsOK = (wk, m) => { assert.ok(wk.pairs.length > 0, m); wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), `${m} ${q.id}: ${q.shown} vs ${q.engine}`)); };

test('PCINE-BOX (1): 56 beams in two groups; outline and voids; every beam computes, no input error, worked steps = engine', () => {
  assert.equal(NAMES.length, 56); assert.equal(S.group('PCINE BDB48-24'), 'PCI Northeast — box deck beams (PCINER-25-DB sheet DB 04)'); assert.equal(S.group('PCINE SBDB36-42'), 'PCI Northeast — spread box deck beams (PCINER-25-DB sheet DB 05)');
  NAMES.forEach(n => { const m = S.MD[n], spr = m.src.fam === 'spread', { P, inp, R } = run(n, 60, spr ? 6 : (m.src.w + 15) / 12, [row(14, 2.5)]), g = R.g, q = W.SharedPcine.box(m.src.beam);
    assert.equal(R.error, null, n); assert.deepEqual([g.A, g.I, g.yb, g.h], [q.A, q.I, q.yb, q.h], n);
    assert.deepEqual(J(W.sectionVoids(g)).map(v => [v.x, v.y, v.w, v.h]), [[0, 5.5 + (q.h - 14) / 2, q.w - 11.5, q.h - 14]], n + ': the void');
    const hp = W.halfPolygon(g), wAt = Math.max(...hp.map(p => p[0])); assert.equal(wAt, q.w / 2, n); if (spr) { assert.deepEqual([g.btf, g.bbf, g.bw, g.d[0]], [q.w - 1.5, q.w, 11.5, 8.5], n); assert.equal(Math.max(...hp.filter(p => p[1] >= q.h - 1e-9).map(p => p[0])), q.w / 2 - 0.75, n + ': recessed top'); }
    pairsOK(W.PSBWorked.section(inp, R), n); pairsOK(W.PSBWorked.loads(inp, R), n); assert.deepEqual(J(IC.collect(P).errors.map(x => x.msg)), [], n); });
});

test('PCINE-BOX (2): the 6½ in top flange option: BDB48-30 by hand, 832 / 91,863 / 15.99 → 760 / 88,719 / 15.397; with grinding too; spread boxes and solid beams unchanged', () => {
  const off = run('PCINE BDB48-30', 60, 62.5 / 12, [row(20, 2.5)]).R.g, on = run('PCINE BDB48-30', 60, 62.5 / 12, [row(20, 2.5)], P => { P.base.pcjT65 = true; }), g = on.R.g;
  assert.deepEqual([off.A, off.I, off.yb, off.thin], [832, 91863, 15.99, undefined], 'off by default');
  // the void 2 in higher: − 36 × 2 in strip centred 22.5 in up, + 9 in² (two 3 × 3 chamfers) moved from 20.5 to 22.5 in
  const A = 832 - 72, Q = 832 * 15.99 - 72 * 22.5 + 9 * 2, yb = Q / A, I = 91863 + 832 * 15.99 ** 2 - (36 * 8 / 12 + 72 * 22.5 ** 2) + 9 * (22.5 ** 2 - 20.5 ** 2) - A * yb * yb;
  near(g.A, A, 1e-9, 'A'); near(g.yb, yb, 1e-9, 'y_b'); near(g.I, I, 1e-6, 'I'); near(yb, 15.3969, 1e-4, 'y_b'); near(I, 88718.7, 0.1, 'I'); near(g.wsw, off.wsw * 760 / 832, 1e-12, 'the self-weight falls with the concrete');
  const v = J(W.sectionVoids(g))[0]; assert.deepEqual([v.h, v.y], [18, 14.5], 'the void drawn 18 in high');
  const wk = W.PSBWorked.section(on.inp, on.R); pairsOK(wk, 'T65'); ['sec.g.tA', 'sec.g.tyb', 'sec.g.tI'].forEach(id => assert.ok(wk.steps.some(s => s.id === id), id));
  // with the ½ in grinding allowance: the strip off the thinned section; the self-weight before grinding
  const b = run('PCINE BDB48-30', 60, 62.5 / 12, [row(20, 2.5)], P => { P.base.pcjT65 = true; P.base.pcjGrind = true; }), s = 0.5 * 47.5, A2 = A - s, y2 = (A * yb - s * 29.75) / A2, I2 = I + A * (yb - y2) ** 2 - (47.5 * 0.125 / 12 + s * (29.75 - y2) ** 2);
  near(b.R.g.A, A2, 1e-9, 'A ground'); near(b.R.g.yb, y2, 1e-9, 'y_b ground'); near(b.R.g.I, I2, 1e-6, 'I ground'); near(b.R.g.wsw, g.wsw, 1e-12, 'w'); pairsOK(W.PSBWorked.section(b.inp, b.R), 'T65 and grinding');
  const sp = run('PCINE SBDB48-30', 60, 7, [row(20, 2.5)], P => { P.base.pcjT65 = true; }).R.g; assert.deepEqual([sp.A, sp.I], [854, 91962], 'not for a spread box');
  const card = (n, id) => { const q = run(n, 60, 7, [row(14, 2.5)]); return W.PSBInputsUI.cards('gird', q.P, q.R, c => c === 'shape').includes(id); };
  assert.ok(card('PCINE BDB48-30', 'base.pcjT65')); assert.ok(!card('PCINE SBDB48-30', 'base.pcjT65') && !card('PCINE SDB48-15', 'base.pcjT65'), 'the option only for the box deck beams');
  assert.match(S.pcineSec('PCINE BDB48-30'), /8½ in/); assert.match(S.pcineSec('PCINE BDB48-30'), /6½ in/); assert.match(S.pcineSec('PCINE BDB40-24'), /40,028/);
  console.log(`    check case BDB48-30, 6½ in top flange: A 832 → ${A} in², y_b 15.990 → ${yb.toFixed(3)} in, I 91,863 → ${I.toFixed(0)} in⁴; and ground ½ in: A ${A2.toFixed(2)}, y_b ${y2.toFixed(3)}, I ${I2.toFixed(0)}`);
});

test('PCINE-BOX (3): a box deck beam: the DB 06 equivalent strip, full-depth joints and the 5.12.2.1 bars, as the solid beams', () => {
  const { inp, R } = run('PCINE BDB48-30', 60, 5.25, [row(20, 2.5)]), p = R.df.pci, pc = R.pcine.pc; assert.ok(p && !R.df.bc && !R.df.fg); assert.equal(pc.fam, 'box');
  // W = 4 × 5.25 + 6 = 27 ft: E_1 = 10 + 5 √(60 × 27) = 211.25 in; E_2 = min(84 + 1.44 √(60 × 27) = 141.96, 12 W / N_L = 162) in; g = 12 (5.25) / 141.96 = 0.4438
  const E2 = Math.min(84 + 1.44 * Math.sqrt(60 * 27), 12 * 27 / 2); near(R.df.dfm, 63 / E2, 1e-9, 'DF_M'); near(R.df.dfv, 63 / E2, 1e-9, 'DF_V'); near(R.df.dfm, 0.4438, 1e-4, 'DF');
  // J = 63 − 47.5 = 15.5 in; A_j = 15.5 (30) + 2 (0.75)(30 − 3.125 − 3.75 − 0.75) = 498.5625 in²; w = A_j / 144 × 0.150
  near(pc.jl.J, 15.5, 1e-9, 'J'); near(pc.w, 498.5625 / 144 * 0.150, 1e-9, 'w_cj'); assert.ok(PC.bars(inp, R), 'the bars are checked');
  pairsOK(W.PSBWorked.loads(inp, R), 'loads');
});

test('PCINE-BOX (4): a spread box deck beam: type (b) / (c) by hand with t_s = 0, square and at 30° skew; joints 8½ in deep; no bar check', () => {
  const { inp, R } = run('PCINE SBDB48-30', 70, 7, [row(20, 2.5)]), sd = 7 * 30, L = 70;
  const m1 = (7 / 3) ** 0.35 * (sd / (12 * L * L)) ** 0.25, m2 = (7 / 6.3) ** 0.6 * (sd / (12 * L * L)) ** 0.125, v1 = (7 / 10) ** 0.6 * (30 / (12 * L)) ** 0.1, v2 = (7 / 7.4) ** 0.8 * (30 / (12 * L)) ** 0.1;
  assert.ok(R.df.bc && !R.df.pci && !R.df.fg && !R.df.ns); near(R.df.dfm, Math.max(m1, m2), 1e-9, 'M'); near(R.df.dfv, Math.max(v1, v2), 1e-9, 'V'); near(R.df.dfm, 0.5267, 1e-4, 'M'); near(R.df.dfv, 0.6855, 1e-4, 'V');
  // J = 84 − 2 (23.75 − 0.75) = 38 in; A_j = 8.5 (38) = 323 in²; w = 323 / 144 × 0.150 = 0.33646 klf (half of each of the two joints)
  const pc = R.pcine.pc; assert.equal(pc.fam, 'spread'); near(pc.jl.J, 38, 1e-9, 'J'); near(pc.w, 323 / 144 * 0.150, 1e-12, 'w_cj'); assert.equal(PC.bars(inp, R), null, 'no 5.12.2.1 bar check');
  const wk = W.PSBWorked.loads(inp, R); pairsOK(wk, 'loads'); assert.ok(wk.steps.some(s => s.id === 'ld.pc.w') && wk.steps.some(s => s.id === 'ld.bc.gM') && !wk.steps.some(s => /^ld\.pc\.(df|pct|Areq)/.test(s.id)));
  // a 30° skew: r_M = 1.05 − 0.25 tan θ ≤ 1 on the moment (Table 4.6.2.2.2e-1), as a MassDOT spread box with a deck
  const sk = run('PCINE SBDB48-30', 70, 7, [row(20, 2.5)], P => { P.xs.skews = [30, 30]; }); near(sk.R.df.dfm, Math.max(m1, m2) * Math.min(1, 1.05 - 0.25 * Math.tan(Math.PI / 6)), 1e-9, 'r_M at 30°');
  const html = W.PSBUiLoads.output({ P: run('PCINE SBDB48-30', 70, 7, [row(20, 2.5)]).P, inp, R, W: { loads: wk }, ui: {} });
  assert.ok(html.includes('id="pcineDfNote"') && html.includes('the 8½ in flange and the closure concrete as the deck') && html.includes('id="pcjCard"') && !html.includes('id="pciDfCard"'), 'the cards');
  assert.ok(!/undefined|NaN/.test(html), 'no undefined or NaN');
});

test('PCINE-BOX (5): the strand pattern of sheet DB 08: 20 + 22 / 18 + 20 / 16 + 18 / 14 + 16; the second row 1 in below the void fits; more strands and draped strands flagged', () => {
  assert.deepEqual(['48', '44', '40', '36'].map(s => J(S.pcineRows(`PCINE BDB${s}-30`)).map(r => [r.y, r.cap])), [[[2.5, 20], [4.5, 22]], [[2.5, 18], [4.5, 20]], [[2.5, 16], [4.5, 18]], [[2.5, 14], [4.5, 16]]]);
  assert.equal(S.pcineRows('MassDOT B48-30 adj.'), null); assert.deepEqual([S.voidMin('PCINE BDB48-30'), S.voidMin('PCINE SBDB48-30'), S.voidMin('PCINE SDB48-15'), S.voidMin('MassDOT B48-30 adj.')], [1, 1, null, null]);
  NAMES.forEach(n => { const c = S.pcineRows(n), sp = S.MD[n].src.fam === 'spread' ? 6 : (S.MD[n].src.w + 15) / 12, q = run(n, 60, sp, [row(c[0].cap, 2.5), row(c[1].cap, 4.5)]); assert.deepEqual(J(IC.collect(q.P).errors.map(x => x.msg)), [], n + ': the full pattern fits'); assert.ok(!q.R.warns.some(t => /strand pattern/.test(t)), n); });
  const over = run('PCINE BDB48-30', 60, 5.25, [row(22, 2.5), row(22, 4.5)]); assert.ok(over.R.warns.some(t => /44 straight strands in the lower half of the beam are more than the 20 \+ 22 = 42/.test(t)));
  const dr = run('PCINE BDB48-30', 60, 5.25, [row(16, 2.5)], P => { P.base.harp = Object.assign({}, P.base.harp, { n: 2, yEnd: 20, yMid: 5 }); }); assert.ok(dr.R.warns.some(t => /2 draped strands are entered; sheet DB 08 does not permit draped strands/.test(t)));
  // a MassDOT box keeps the 1¼ in to a void
  const e = run('MassDOT B48-30 adj.', 60, 4, [row(10, 2.25), row(10, 5)]); assert.ok(IC.collect(e.P).errors.some(x => /is 1 in from a void \(less than 1\.25 in\)/.test(x.msg)), 'the MassDOT void starts 6 in up');
});

test('PCINE-BOX (6): Auto design: the same kind (and width), whatever the owner; straight strands in the two rows; a passing design; the spread box joint limit', () => {
  const AD = W.PSBAutoDesign, go = (n, sp, L, vars, f) => { const q = run(n, L, sp, [row(10, 2.5)], f); q.P.autodesign = { vars: Object.assign({ relAs: 'auto' }, vars) }; return { P: q.P, list: AD.runSync(q.P, AD.settings(q.P)).spans[0] }; };
  const cand = (n, sp, f) => { const q = run(n, 60, sp, [row(10, 2.5)], f), L = AD.sections(q.P, 1, AD.settings(q.P)); return { names: J(L.list.map(e => e.name)), why: L.why }; };
  const a = go('PCINE BDB48-36', 5.25, 60, { conc: 'lock' }); assert.deepEqual(cand('PCINE BDB48-36', 5.25).names.sort().join(), [24, 27, 30, 33, 36, 39, 42].map(h => `PCINE BDB48-${h}`).join(), 'the box deck beams 47.5 in wide');
  const best = a.list.sections.filter(e => e.pass); assert.ok(best.length > 0, 'one passes at least');
  best.forEach(e => e.types.forEach(t => { const b = t.res.best, c = S.pcineRows(e.name); assert.equal(b.nh, 0, 'no draped strand'); b.rows.forEach(r => { const q = c.find(x => x.y === r.y); assert.ok(q && r.n <= q.cap, `${e.name}: ${r.n} at ${r.y}`); }); assert.ok(/PCI Northeast deck beams.*straight strands with debonding only.*DB 08/.test(t.res.md), t.res.md); }));
  assert.match(cand('PCINE BDB48-36', 5.25).why, /PCI Northeast box deck beams, 47\.5 in wide/); assert.equal(cand('PCINE SDB40-15', 4.7).names.join(), ['12', '15', '18', '21'].map(h => `PCINE SDB40-${h}`).join(), 'solid: the same width');
  assert.equal(cand('PCINE BDB48-36', 5.25, P => { P.base.owner = 'MassDOT'; }).names.length, 7, 'whatever the owner');
  // 5 ft: J = 60 − (b − 1.5) = 14 in for the 47.5 in beams, wider for the others: all 28; at 4.9 ft they leave 12.8 in (< 13½): only the entered one of them
  assert.equal(cand('PCINE SBDB48-36', 5).names.length, 28); const s49 = cand('PCINE SBDB48-36', 4.9).names; assert.deepEqual(s49.filter(n => /48-/.test(n)), ['PCINE SBDB48-36']); assert.equal(s49.length, 22);
  // other sections: the PCI Northeast beams are still not candidates
  assert.ok(!cand('MassDOT B48-36 adj.', 4).names.some(n => /PCINE/.test(n))); assert.ok(!cand('MassDOT B48-36 adj.', 4, P => { P.base.owner = 'MassDOT'; }).names.some(n => /PCINE/.test(n)));
  console.log(`    lightest passing BDB48 at 60 ft: ${best[0].name}, ${JSON.stringify(best[0].types[0].res.best.rows.map(r => [r.n, r.y]))}`);
});
