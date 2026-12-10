// shared/pcine-deckbeams.js (PCINE-SH, 2026-12-10): the PCI Northeast solid deck beams (PCINER-25-DB sheet DB 03) and the closure-joint
// geometry (sheet DB 09), moved from apps/ps-bridge (engine/sections.js PCINE_SDB; engine/pcine.js KEY, JOINT, UHPC_WC, joint) and now also
// loaded by lldf.html (type sdb). Checks: (1) the table equals the one in apps/ps-bridge/engine/sections.js before the move (git, the parent
// of this change) value for value; (2) joint() and jointLoads() against the hand check of PCINE-SDB-2 (7 SDB48-15 at 5'-1"): J 13.50 in,
// A 213.5625 in², interior 0.22246 klf, fascia 0.11123 klf at 0.150 kcf; (3) the PS app's joint is the shared one (one copy).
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
