// shared/pcine-deckbeams.js (PCINE-SH, 2026-12-10): the PCI Northeast solid deck beams (PCINER-25-DB sheet DB 03) and the closure-joint
// geometry (sheet DB 09), moved from apps/ps-bridge (engine/sections.js PCINE_SDB; engine/pcine.js KEY, JOINT, UHPC_WC, joint) and now also
// loaded by lldf.html (type sdb). Checks: (1) the table equals the one in apps/ps-bridge/engine/sections.js before the move (git, the parent
// of this change) value for value; (2) joint() and jointLoads() against the hand check of PCINE-SDB-2 (7 SDB48-15 at 5'-1"): J 13.50 in,
// A 213.5625 in², interior 0.22246 klf, fascia 0.11123 klf at 0.150 kcf; (3) the PS app's joint is the shared one (one copy).
// PCINE-BOX (2026-12-22): (4) the 56 box and spread box deck beams (sheets DB 04, DB 05) against the outline of sheet DB 01 by the shoelace
// formula (a second, independent computation of A, I, y_b), the two misprinted I, the 8½ in against 6½ in top flange; the printed weights;
// (5) jointSpread() by hand.
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { loadShared, test, ROOT } from './harness.mjs';

const W = loadShared('pcine-deckbeams.js'), P = W.SharedPcine;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const BEFORE = '0ffdace2';   // origin/main before PCINE-SH (the table still in apps/ps-bridge/engine/sections.js)

test('the DB 03 table equals apps/ps-bridge/engine/sections.js before the move (16 beams, every value)', () => {
  let src; try { src = execFileSync('git', ['show', `${BEFORE}:apps/ps-bridge/engine/sections.js`], { cwd: ROOT, encoding: 'utf8' }); } catch (e) { src = null; }
  const m = src && /const PCINE_SDB = (\[[\s\S]*?\]\]\]\]);/.exec(src);
  assert.ok(m, "the old table found in git"); assert.equal(JSON.stringify(P.SDB), JSON.stringify(vm.runInNewContext(m[1])));
  assert.equal(P.beams().length, 16);
  const b = P.beam('SDB48-15'); assert.deepEqual({ ...b }, { name: 'SDB48-15', wNom: 48, w: 47.5, h: 15, A: 700, I: 13292, yb: 7.49, plf: 729 });
  assert.equal(P.beam('SDB99-1'), null);
});

test('joint and jointLoads: the PCINE-SDB-2 hand check (7 SDB48-15 at 61/12 ft, 0.150 kcf)', () => {
  const S = 61 / 12, j = P.joint(S, 47.5, 15);
  near(j.J, 13.5, 1e-9, 'J'); near(j.hk, 7.375, 1e-12, 'h_k'); near(j.A, 213.5625, 1e-9, 'A_j');
  const r = P.jointLoads(Array(6).fill(S), 47.5, 15, 0.150);
  near(r.w[3], 213.5625 / 144 * 0.150, 1e-12, 'interior'); near(r.w[0], 213.5625 / 2 / 144 * 0.150, 1e-12, 'fascia');
  near(r.w[0], 0.111230, 1e-6, 'fascia 0.11123'); near(r.w[3], 0.222461, 1e-6, 'interior 0.22246');
  near(r.w.reduce((a, v) => a + v, 0), 6 * 213.5625 / 144 * 0.150, 1e-12, 'Σ = every joint once');
  assert.deepEqual({ ...P.KEY }, { top: 3.125, bot: 3.75, t: 0.75 }); assert.equal(P.UHPC_WC, 0.155);
  assert.deepEqual([P.JOINT.conv.min, P.JOINT.conv.max, P.JOINT.uhpc.min, P.JOINT.uhpc.max], [13.5, 18, 7, 12]);
});

test('Prestressed Bridge Design reads the shared copy (sections.js PCINE_SDB, pcine.js joint)', () => {
  const A = path.join(ROOT, 'apps/ps-bridge/engine/sections.js');
  const C = loadShared(A);
  assert.equal(C.PSBSections.PCINE_SDB, C.SharedPcine.SDB);
  assert.ok(C.PSBSections.MD['PCINE SDB48-15'] && C.PSBSections.MD['PCINE SDB48-15'].A === 700);
});

/* the outline of sheet DB 01 (half, x from the beam's centerline; the void with its 3 × 3 in chamfers), A, I, y_b by the shoelace formula */
const poly = P => { let A = 0, Q = 0, I = 0; P.forEach(([x1, y1], i) => { const [x2, y2] = P[(i + 1) % P.length], c = x1 * y2 - x2 * y1; A += c / 2; Q += (y1 + y2) * c / 6; I += (y1 * y1 + y1 * y2 + y2 * y2) * c / 12; }); return A < 0 ? [-A, -Q, -I] : [A, Q, I]; };
const whole = h => h.concat(h.slice().reverse().map(p => [-p[0], p[1]]));
function outline(b, top) {
  const w = b.w / 2, h = b.h, k = 0.75, v = (b.w - 11.5) / 2, yt = h - top;
  const side = b.kind === 'box' ? [[w - k, 0], [w, k], [w, 3.75], [w - k, 4.5], [w - k, h - 3.875], [w, h - 3.125], [w, h]] : [[w - k, 0], [w, k], [w, h - 8.5], [w - k, h - 8.5], [w - k, h]];
  const o = poly(whole(side)), q = poly(whole([[v - 3, 5.5], [v, 8.5], [v, yt - 3], [v - 3, yt]])), A = o[0] - q[0], yb = (o[1] - q[1]) / A;
  return { A, yb, I: o[2] - q[2] - A * yb * yb };
}
test('PCINE-BOX: the 56 beams of DB 04 and DB 05 against the DB 01 outline; the two misprinted I; the BDB top flange 8½ in, not 6½ in', () => {
  const L = P.boxes(); assert.equal(L.length, 56); assert.deepEqual([L.filter(b => b.kind === 'box').length, L.filter(b => b.kind === 'spread').length], [28, 28]);
  assert.deepEqual({ ...P.box('BDB48-30') }, { name: 'BDB48-30', kind: 'box', wNom: 48, w: 47.5, h: 30, A: 832, I: 91863, Ip: null, yb: 15.99, plf: 867 });
  assert.deepEqual({ ...P.box('SBDB36-42') }, { name: 'SBDB36-42', kind: 'spread', wNom: 36, w: 35.5, h: 42, A: 824, I: 172219, Ip: null, yb: 21.95, plf: 858 });
  assert.equal(P.box('BDB48-25'), null);
  const mx = { box: [0, 0, 0], spread: [0, 0, 0] };
  L.forEach(b => { const q = outline(b, 8.5), d = [b.A / q.A - 1, b.I / q.I - 1, b.yb / q.yb - 1].map(Math.abs); d.forEach((v, i) => { mx[b.kind][i] = Math.max(mx[b.kind][i], v); });
    assert.ok(d[0] < 0.0025 && d[1] < 0.001 && d[2] < 0.0025, `${b.name}: ${d}`); assert.ok(Math.abs(b.A / 144 * 150 - b.plf) <= 1, `${b.name}: weight ${b.A / 144 * 150} vs ${b.plf}`); });
  assert.deepEqual(JSON.parse(JSON.stringify(L.filter(b => b.Ip != null).map(b => [b.name, b.Ip, b.I]))), [['BDB40-24', 40028, 42016], ['BDB36-30', 68774, 69773]]);
  L.filter(b => b.Ip != null).forEach(b => { const r = b.Ip / outline(b, 8.5).I - 1; assert.ok(r < -0.01, `${b.name}: the printed I is ${(r * 100).toFixed(2)} % off the outline`); });
  // with the 6½ in top flange dimensioned on DB 01 the printed A does not fit
  L.filter(b => b.kind === 'box').forEach(b => { const q = outline(b, P.TOP_BDB_DB01); assert.ok(b.A / q.A - 1 > 0.05, b.name); });
  console.log(`    largest differences, sheet against outline (A, I, y_b): ${Object.entries(mx).map(([k, v]) => `${k} ${v.map(x => (x * 100).toFixed(3)).join(' / ')} %`).join('; ')}`);
});
test('PCINE-BOX: jointSpread by hand: two SBDB48 at 7 ft: J = 84 − 23 − 23 = 38 in, A = 8.5 × 38 = 323 in²; different widths; the limits', () => {
  const j = P.jointSpread(7, 47.5, 47.5); assert.deepEqual([j.J, j.A, j.h, j.c, j.spread], [38, 323, 8.5, 42, true]);
  const q = P.jointSpread(6, 47.5, 35.5); near(q.J, 72 - 23 - 17, 1e-12, 'J'); near(q.A, 8.5 * 32, 1e-9, 'A'); near(q.c, 23 + 16, 1e-12, 'c');
  assert.deepEqual([P.JOINT_SPREAD.conv.min, P.JOINT_SPREAD.conv.max, P.JOINT_SPREAD.uhpc.min, P.JOINT_SPREAD.uhpc.max], [13.5, null, 7, 12]);
});
