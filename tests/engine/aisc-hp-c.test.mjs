// shared/aisc-hp-c.js (window.SharedAiscHpC): the AISC HP, C and MC shapes as data (soldier piles, double-channel wales).
//   1. the tables are the HP, C and MC tables of "Steel Beam Design - AISC 15th.html" (AISC Shapes Database v16.0), value for value;
//   2. every row against its own dimensions, to catch a wrong value. Limits stated from what was measured:
//        HP, three plates alone against A: 0.954 to 0.992 (the fillets are left out); plates plus fillets of radius k_des - t_f: 0.998 to 1.007 for
//        HP12 and deeper, up to 1.023 for HP10 and HP8, because k_des is the largest value for detailing and overstates their fillets;
//        channels, three plates (mean flange thickness) against A: within 3.5 %; weight against A x 490/144 within 2.2 %, but C3X3.5 5.6 %: its
//        area agrees with its dimensions (1.7 %), so it is the nominal weight of the designation that is low;
//   3. hand case HP14X117: d 14.2, b_f 14.9, t_f = t_w = 0.805, A 34.4, I_x 1220.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test, loadShared, ROOT } from './harness.mjs';

const A = loadShared('aisc-hp-c.js').SharedAiscHpC;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('tables: 22 HP, 32 C, 40 MC, unique names, lookup by any spelling', () => {
  assert.deepEqual(['HP', 'C', 'MC'].map(t => A.names(t).length), [22, 32, 40]);
  const all = ['HP', 'C', 'MC'].flatMap(t => Array.from(A.names(t))); assert.equal(new Set(all).size, 94);
  assert.equal(A.get('hp 14 x 117').type, 'HP'); assert.equal(A.get('MC18x58').type, 'MC'); assert.equal(A.get('HP99X1'), null); assert.equal(A.get(null), null);
});

test('same values as the HP, C and MC tables of Steel Beam Design - AISC 15th.html', () => {
  const t = fs.readFileSync(path.join(ROOT, 'Steel Beam Design - AISC 15th.html'), 'utf8');
  assert.match(t, /const DBVER="AISC Shapes Database v16\.0";/); assert.equal(A.VERSION, 'AISC Shapes Database v16.0');
  const K = JSON.parse(/const DBKEYS=(\{.*?\});/.exec(t)[1]), src = { name: 'lbl', W: 'Wt' };
  for (const ty of ['HP', 'C', 'MC']) {
    const m = new RegExp(`[\\],\\s]"?${ty}"?:(\\[\\[[^]*?\\]\\])`).exec(t.slice(t.indexOf('const DB={W:[['))); assert.ok(m, ty); const R = JSON.parse(m[1]), k = K[ty === 'HP' ? 'I' : 'C'];
    assert.equal(R.length, A.ROWS[ty].length, ty);
    R.forEach((r, i) => A.COLS[ty].forEach((c, j) => assert.equal(A.ROWS[ty][i][j], r[k.indexOf(src[c] || c)], `${r[0]} ${c}`)));
  }
});

test('every row against its own dimensions', () => {
  for (const ty of ['HP', 'C', 'MC']) for (const n of A.names(ty)) { const s = A.get(n);
    near(s.Sx / (2 * s.Ix / s.d), 1, 0.02, n + ' Sx'); near(s.rx / Math.sqrt(s.Ix / s.A), 1, 0.015, n + ' rx'); near(s.ry / Math.sqrt(s.Iy / s.A), 1, 0.02, n + ' ry');
    near(s.W / (s.A * 490 / 144), 1, n === 'C3X3.5' ? 0.057 : 0.022, n + ' weight');
    const a3 = 2 * s.bf * s.tf + (s.d - 2 * s.tf) * s.tw;
    if (ty === 'HP') { const r = s.kdes - s.tf, af = a3 + 4 * (1 - Math.PI / 4) * r * r; assert.ok(a3 / s.A > 0.95 && a3 / s.A < 1, n + ' plates'); near(af / s.A, 1, s.d > 11 ? 0.008 : 0.023, n + ' plates plus fillets'); }
    else near(a3 / s.A, 1, 0.035, n + ' plates'); }
});

test('hand case HP14X117', () => { const s = A.get('HP14X117'); assert.deepEqual([s.W, s.A, s.d, s.bf, s.tf, s.tw, s.Ix], [117, 34.4, 14.2, 14.9, 0.805, 0.805, 1220]); });
