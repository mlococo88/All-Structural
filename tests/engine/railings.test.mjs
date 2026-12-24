// shared/railings.js (SBRAIL, 2026-12-09): MassDOT Bridge Manual Part II Ch. 12 (April 2024) standard railings and barriers.
// Hand checks (in, kcf 0.150; HMA X; areas by horizontal strips, as an engineer would work them):
//   CF-MTL5, X = 3 in (H = 45): back x = 4y/45; strips 0–6: 21.25(6) − 2(36)/45 = 125.900; 6–13: 18.75(7) − (4/45)(169 − 36)/2 = 125.339;
//     13–45: 14.625(32) − (4/45)(2025 − 169)/2 = 385.511; A = 636.750 in², w = 636.75/144(0.150) = 0.66328 klf; Note 10 644 lb/ft: +3.0 %.
//     X = 2 in: 617.50 in², 0.64323 klf (−0.1 %).
//   CP-MTL3 on safety curb, X = 3: cap 0–10 below the top (14 → 15 wide) 145; 10–14 (15 → 11) 52; 14–24 (11) 110; curb 8 in (13 → 14) 108;
//     below the HMA (14 × 3) 42; A = 457.00 in², 0.47604 klf; Note 10 459: +3.7 %.  On a sidewalk: 145 + 52 + 11(18) = 395.00 in², 0.41146 klf (+2.9 %).
//   S3-MTL4 safety curb, X = 3 (H = 11): 19.5(3) + 19(8) − 2(2)/2 = 208.50 in², 0.21719 klf (no Note 10 value for the curb); railing 85 lb/ft (Note 10).
//   CT-MTL2 on safety curb, X = 3 (H = 45): rail 12(4) + 11(1) = 59; wall 10(29) = 290; flare 13(1) = 13; base 14(10) = 140; A_g = 502.00 in²;
//     openings A_v = 6(22)(10)/18 = 73.333; A = 428.667 in², 0.44653 klf; Note 10 444: +0.6 %; pilasters 892/(1000 × 21) = 0.042476 klf.
//     On a sidewalk: A_g = 502 − 14(3) = 460.00, A = 386.667, 0.40278 klf; Note 10 435: −7.4 %.
// Each gross outline also equals shared/barrier.js's shoelace (shifted to x ≥ 0 for the CP-MTL3 cap), area and centroid.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const W = loadShared('units.js', 'steps.js', 'barrier.js', 'railings.js'), R = W.SharedRailings, B = W.SharedBarrier;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('hand checks: CF-MTL5, CP-MTL3, S3-MTL4, CT-MTL2 areas, weights and the Note 10 differences', () => {
  const c = (id, o) => { const C = R.compute(id, o); assert.equal(C.ok, true, JSON.stringify(C.errors)); return C; };
  let C = c('MD-CF-MTL5', {}); near(C.hma, 3, 0, 'HMA minimum'); assert.equal(C.hmaBy, 'minimum'); near(C.Ag, 125.9 + 125.33889 + 385.51111, 1e-9, 'CF A'); near(C.wc, 0.66328, 5e-6, 'CF w'); near(C.w, C.wc, 0, 'CF: the outline governs (N10MAX)'); assert.equal(C.wBy, 'outline'); near(C.chk.d, 2.99, 0.01, 'CF +3.0 %'); near(C.bDeck, 21.25 / 12, 1e-12, 'face');
  C = c('MD-CF-MTL5', { hma: 2 }); near(C.A, 617.5, 1e-9, 'CF X=2'); near(C.wc, 0.64323, 5e-6, 'CF X=2 w'); near(C.w, 0.644, 1e-12, 'CF X=2: Note 10 governs, 0.644 > 0.64323 (N10MAX)'); assert.equal(C.wBy, 'note10'); assert.equal(C.hmaBy, 'project');
  C = c('MD-CP-MTL3-SC', { metal: 0 }); near(C.A, 457, 1e-9, 'CP SC'); near(C.wc, 0.47604, 5e-6, 'CP SC w'); near(C.w, C.wc, 0, 'CP SC: outline'); near(C.chk.d, 3.71, 0.01, 'CP +3.7 %'); near(C.bDeck, 17 / 12, 1e-12, 'W.P.'); assert.equal(C.parts.length, 0, 'a 0 klf rail adds no load');
  C = c('MD-CP-MTL3-SW', { metal: 0.02, hma: 5 }); near(C.A, 395, 1e-9, 'CP SW (no HMA)'); near(C.wc, 0.41146, 5e-6, 'CP SW w'); near(C.w, C.wc, 0, 'CP SW: outline'); near(C.parts[0].w, 0.02, 0, 'rail'); near(C.parts[0].x, 7 / 12, 1e-12, 'rail x');
  C = c('MD-S3-MTL4-SC', {}); near(C.A, 208.5, 1e-9, 'S3 curb'); near(C.w, 0.21719, 5e-6, 'S3 w'); assert.equal(C.chk, null); near(C.parts[0].w, 0.085, 1e-15, 'S3 railing Note 10'); near(C.bDeck, 19.5 / 12, 1e-12, 'W.P.');
  C = c('MD-S3-MTL4-SW', {}); assert.equal(C.pts, null); near(C.w, 0, 0, 'no concrete'); near(C.parts[0].w, 0.09, 1e-15, 'S3 SW railing'); near(C.bDeck, 16.5 / 12, 1e-12, 'rail face');
  C = c('MD-CT-MTL2-SC', { pil: true }); near(C.Ag, 502, 1e-9, 'CT Ag'); near(C.Av, 73.33333, 5e-6, 'openings'); near(C.wc, 0.44653, 5e-6, 'CT w'); near(C.w, C.wc, 0, 'CT SC: outline (+0.6 %)'); near(C.chk.d, 0.57, 0.01, 'CT +0.6 %'); near(C.pil.w, 0.892 / 21, 1e-15, 'pilasters');
  near(C.xc, (502 * C.xgIn - 73.33333333 * 9) / 428.66666667 / 12, 1e-9, 'net centroid');
  C = c('MD-CT-MTL2-SW', {}); near(C.Ag, 460, 1e-9, 'CT SW'); near(C.wc, 0.40278, 5e-6, 'CT SW w'); near(C.w, 0.435, 1e-12, 'CT SW: Note 10 governs, max(0.40278, 0.435) = 0.435 (N10MAX)'); assert.equal(C.wBy, 'note10'); near(C.chk.d, -7.41, 0.01, 'CT SW −7.4 %'); assert.equal(C.pil, null, 'no pilasters unless asked');
});

test('every outline = shared/barrier.js (area, centroid, height); every preset steps parse into ids', () => {
  for (const P of R.LIST) for (const hma of [0, 2, 3, 4.5]) {
    const C = R.compute(P.id, { hma, metal: 0.01 }); assert.equal(C.ok, true, P.id); if (!C.pts) continue;
    const s = Math.max(0, -Math.min(...C.pts.map(q => q[0]))), G = B.compute(B.spec({ bShape: 'poly', bPts: C.pts.map(q => [q[0] + s, q[1]]) }));
    assert.equal(G.ok, true, `${P.id}: ${JSON.stringify(G.errors)}`); near(C.Ag, G.A, 1e-9, `${P.id} A`); near(C.xgIn, G.xcIn - s, 1e-9, `${P.id} x̄`); near(C.h, G.h, 0, `${P.id} h`); near(C.bIn, G.bIn - s, 1e-12, `${P.id} b`);
    const st = R.steps(C, { prefix: 'dl', base: 'load.barL.pre', wId: 'load.barL' }), ids = st.map(q => q.id);
    assert.equal(new Set(ids).size, ids.length, `${P.id}: unique ids`); assert.ok(ids.includes('dl.load.barL') && ids.includes('dl.load.barL.pre.b'), ids.join());
    near(st.find(q => q.id === 'dl.load.barL').value, C.w, 0, 'w step');
  }
});

test('inputs: unknown preset, the CP-MTL3 top rail required, bad HMA, γ and pilaster spacing', () => {
  const e = (id, o) => JSON.parse(JSON.stringify(R.compute(id, o).errors.map(x => [x.key, x.msg])));
  assert.deepEqual(e('nope', {}).map(x => x[0]), ['preset']);
  assert.match(e('MD-CP-MTL3-SC', {})[0][1], /^the metal top rail weight must be entered/);
  assert.deepEqual(e('MD-CP-MTL3-SW', { metal: -1 }).map(x => x[0]), ['metal']);
  assert.deepEqual(e('MD-CF-MTL5', { hma: -1, gam: 0 }).map(x => x[0]), ['hma', 'gam']);
  assert.deepEqual(e('MD-CT-MTL2-SC', { pil: true, pilSp: 0 }).map(x => x[0]), ['pilSp']);
  assert.deepEqual(e('MD-CF-MTL5', { gam: 0.145 }), []); near(R.compute('MD-CF-MTL5', { gam: 0.145 }).wc, 636.75 / 144 * 0.145, 1e-12, 'γ entered'); near(R.compute('MD-CF-MTL5', { gam: 0.145 }).w, 0.644, 1e-12, 'γ entered: 0.64117 < Note 10 0.644, Note 10 used (N10MAX)');
  assert.equal(R.OPTIONS.length, 7); R.LIST.forEach(P => assert.equal(P.owner, 'MassDOT'));
});

// RLFNC (2026-12-24): the drawings and fences, from the MassDOT standard drawings of April 2024. Hand checks: the CF-MTL5 widened for a fence
// (Dwg. 12.5.7) is about 62 in² larger than the typical one (Note 10: 706 − 644 = 62 lb/ft = 59.5 in² at 0.150 kcf, its chamfers left out here).
test('RLFNC: S3-MTL4 tubes and heights, the fences of Note 10, the CF-MTL5 widened for a fence, where a fence stands', () => {
  const S = R.metalParts('MD-S3-MTL4-SW'), t = S.filter(q => q.t === 'tube').map(q => [q.p[0][0], q.p[0][1], q.p[2][0], q.p[2][1]]);
  assert.equal(t.length, 3); near(2.5 + 11.5 + 13 + 15 + 0.125, 42.125, 1e-9, 'the sheet\'s dimensions add up'); near((t[2][1] + t[2][3]) / 2, 15.125, 1e-9, 'lowest tube 15 in over the pad'); near(t[0][3], 42.125, 1e-9, "3'-6 1/8\" over a sidewalk"); near(t[0][2] - t[0][0], 4, 1e-9, 'HSS5x4 top rail'); near(t[1][2], 16.5, 1e-9, 'rail face 16.5 in'); near((t[0][1] + t[0][3] - t[1][1] - t[1][3]) / 2, 11.5, 1e-9, 'tube centres'); near((t[1][1] - t[2][1]), 13, 1e-9, 'tube centres');
  near(R.seat('MD-S3-MTL4-SC').top, 34.125, 1e-9, "2'-10 1/8\" over a curb"); assert.equal(R.metalParts('MD-CF-MTL5').length, 0);
  assert.equal(R.FENCES.map(q => [q.lbft, q.h]).join(' '), '11,37 47,82 21,73 34,108');
  for (const q of R.FENCES) for (const z of R.fenceParts(q.id)) assert.ok(z.p.length > 3 && z.p.flat().every(Number.isFinite));
  for (const hma of [0, 3]) { const a = R.compute('MD-CF-MTL5', { hma }), c = R.compute('MD-CF-MTL5', { hma, fence: true }); assert.ok(c.A - a.A > 59.5 && c.A - a.A < 63); near(c.bDeck, a.bDeck, 1e-12, 'the traffic face does not move'); near(c.w, Math.max(c.A / 144 * 0.15, 0.706), 1e-12); }
  for (const P of R.LIST) if (P.sys !== 'CF-MTL5') assert.equal(JSON.stringify(R.compute(P.id, { metal: 0, fence: true })), JSON.stringify(R.compute(P.id, { metal: 0 })), P.id + ': fence changes nothing');
  near(R.seat('MD-CP-MTL3-SC', { hma: 3 }).x, 7.25, 1e-9, 'CP-MTL3: front bolts 4 in from the 14 in top face, plate middle 2 3/4 in behind them');
});

// N10MAX (2026-12-10, engineer: "if we're lower, then we should use whatever MassDOT provides"): the concrete weight used is
// max(outline, Note 10). Check case, CT-MTL2 on a sidewalk (Dwg. 12.2.11): A = 460 − 73.33 = 386.67 in², w_c = 386.67/144 × 0.150 =
// 0.40278 klf; Note 10 0.435 klf (−7.4 %); w = max(0.40278, 0.435) = 0.435 klf (before: 0.40278 klf). The worked step wg carries the DC2 id.
test('N10MAX: CT-MTL2 on a sidewalk takes Note 10 (0.435 klf), its step wg carries the load id; the check compares the outline', () => {
  const R = W.SharedRailings, C = R.compute('MD-CT-MTL2-SW', {});
  near(C.wc, 0.40278, 5e-6, 'outline'); near(C.w, 0.435, 1e-12, 'used'); near(C.wTot, 0.435, 1e-12, 'no pilasters: the total is the concrete');
  near(C.xc, R.compute('MD-CT-MTL2-SW', {}).xcIn / 12, 1e-12, 'the load point stays the outline centroid');
  const st = R.steps(C, { prefix: 'dl', base: 'load.barL.pre', wId: 'load.barL' });
  const g = st.find(q => q.id === 'dl.load.barL'), wc = st.find(q => q.id === 'dl.load.barL.pre.w'), ck = st.find(q => q.id === 'dl.load.barL.pre.chk');
  near(g.value, 0.435, 1e-12, 'the DC2 step is the larger'); assert.match(g.eq, /max/); near(wc.value, C.wc, 0, 'outline step'); assert.match(ck.sub, /0\.4028/);
  const S = R.compute('MD-S3-MTL4-SC', {}), ss = R.steps(S, { prefix: 'dl', base: 'x.pre', wId: 'x' });
  near(S.w, S.wc, 0, 'S3-MTL4 has no Note 10 concrete weight: the outline'); assert.ok(ss.some(q => q.id === 'dl.x') && !ss.some(q => q.id === 'dl.x.pre.wg'), 'no wg step without Note 10');
});
