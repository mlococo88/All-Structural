// LP14: soil resistance to the torsion of the shaft by side friction, IBC §1810.3.3.1.4 (allowable: q_a/6, at most 500 psf), IBC mode.
import { test } from './harness.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const src = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'Light Pole and Sign Post.html'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const lppSoilTorsion = new Function('lppGwS1', cut('const LPP_FS_MAX=500;', 'function lppSoilTorsionHTML') + '\nreturn lppSoilTorsion;')(inp => inp.gwOn ? 0.5 : 1);
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const I = { b: 2, qAllow: 2, shaftShape: 'round', torFs: null, torZ: null, gwOn: false }, run = (o, d, T) => lppSoilTorsion({ ...I, ...o }, d, [{ name: 'D', T: 0 }, { name: 'D + 0.6W', T }, { name: 'D + 0.45W', T: 0.75 * T }]);

test('LP14 check case: 24 in round shaft, d = 5 ft, q_a = 2 ksf, T = 229 lb·ft', () => {
  const s = run({}, 5, 229.2);
  near(s.fs, 2000 / 6, 1e-9, 'f_s'); assert.equal(s.z0, 2); assert.equal(s.L, 3); near(s.t1, 2094.4, 0.05, 'T_a per ft'); near(s.Ta, 6283.2, 0.1, 'T_a');
  near(s.ratio, 0.0365, 5e-5, 'D/C'); near(s.dReq, 2.1094, 1e-4, 'depth needed'); assert.ok(s.ok); assert.equal(s.name, 'D + 0.6W');
});
test('LP14: T_a equals the friction integrated around the perimeter, round and square', () => {
  const n = 20000; let sq = 0; const b = 2.5;   // square: tangential friction along each face, moment r × f about the axis
  for (let k = 0; k < n; k++) { const s = -b / 2 + (k + 0.5) * b / n; const [x, y, fx, fy] = [b / 2, s, 0, 1]; sq += 4 * (x * fy - y * fx) * b / n; }
  near(run({ b, shaftShape: 'square', torZ: 0 }, 1, 1).Ta, sq * 2000 / 6, 1e-6, 'square, per ft'); let c = 0;
  for (let k = 0; k < n; k++) c += (b / 2) * (b / 2) * 2 * Math.PI / n; near(run({ b, torZ: 0 }, 1, 1).Ta, c * 2000 / 6, 1e-6, 'round, per ft');
});
test('LP14: 500 psf limit, groundwater, an entered f_s, an entered depth', () => {
  assert.equal(run({ qAllow: 12 }, 5, 1).fs, 500); near(run({ gwOn: true }, 5, 1).fs, 1000 / 6, 1e-9, 'q_a × 0.5');
  assert.equal(run({ torFs: 650, gwOn: true }, 5, 1).fs, 650); assert.equal(run({ torZ: 0 }, 5, 1).L, 5); assert.equal(run({ torZ: 3 }, 5, 1).L, 2);
});
test('LP14: no torsion gives no check; a shaft not deeper than the top soil left out is NG with the depth needed', () => {
  assert.equal(run({}, 5, 0), null); const s = run({}, 1.8, 500); assert.equal(s.Ta, 0); assert.equal(s.ok, false); assert.equal(s.ratio, Infinity); near(s.dReq, 2 + 500 / s.t1, 1e-12, 'depth needed');
  const x = run({}, s.dReq, 500); near(x.ratio, 1, 1e-9, 'D/C at the depth needed');
});
