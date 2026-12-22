// Moving Load Generator, MLHX (2026-12-22): the lane-type legal load model with its two trucks exactly 30 ft apart (AASHTO MBE 4th Ed.
// Fig. D6A-5), or at every headway of 30 ft and more (projects saved before). The page passes m.mHmax to shared/moving-load.js; here the two
// headway rules are checked on two-span girders against a brute-force search that shares no code with the engine: the closed-form pier
// influence lines of a two-span beam with constant EI (three-moment equation), axles 0.1 ft apart in position, headways 0.5 ft apart.
//   load P at a from the outer support of the span L, other span L': M_B = -P a (L^2 - a^2) / (2 L (L + L')),
//   R_B = P a / L + |M_B| (1/L + 1/L').
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const w = loadShared('vehicles.js', 'moving-load.js'), P = w.SharedVehicles.build().presets, ML = w.SharedMovingLoad;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const p = P['Legal-Lane'], IM = 1.33;
const model = (spans, o) => ({ spans, E: 29000, segs: [{ len: 0, bt: 16, tt: 1, D: 54, tw: 0.5625, bb: 18, tb: 1.5, Io: 50000, I: 50000, bad: false }], axles: p.axles.map(a => [...a]), short: 'Legal-Lane',
  stdLane: null, udl: { ...p.udl }, vK: 0, vMin: 0, vMax: 0, neglect: p.neglect, dirs: [1, -1], secondary: '', multi: true, mScale: 1, mHmin: 30, mFixed: 0,
  imp: { method: 'const', val: IM, S: 6.5, bal: false, onUdl: false }, llf: 1, dfM: spans.map(() => 1), dfV: spans.map(() => 1), dfNeg: 0, step: 1, hStep: 2, rail: false, ...o });
const engine = (spans, o) => { const R = ML.analyze(model(spans, o), {}), x = spans[0], at = t => R.res[R.effs.findIndex(e => e.t === t && Math.abs(e.x - x) < 1e-6)], m = at('M').minG, r = at('R');
  return { M: at('M').min, Hm: m.lab, R: r.max, Hr: r.maxG.lab }; };

// brute force: no engine code
const AX = [[9, 0], [9, 15], [9, 19], [12, 34], [10.5, 50], [10.5, 54]];   // 75 % of the Type 3-3: 80 k x 0.75 = 60 k, 54 ft long (Fig. D6A-5)
const brute = ([L1, L2], Hs) => {
  const M = x => { if (x <= 0 || x >= L1 + L2) return 0; const [a, L, K] = x <= L1 ? [x, L1, L2] : [L1 + L2 - x, L2, L1]; return a * (L * L - a * a) / (2 * L * (L1 + L2)) * (K > 0 ? 1 : 0); };
  const Rb = x => { if (x <= 0 || x >= L1 + L2) return 0; const a = x <= L1 ? x / L1 : (L1 + L2 - x) / L2; return a + M(x) * (1 / L1 + 1 / L2); };
  let laneM = 0, laneR = 0; const h = 0.01; for (let x = h / 2; x < L1 + L2; x += h) { laneM += 0.2 * M(x) * h; laneR += 0.2 * Rb(x) * h; }
  const best = f => { let v = 0, H0 = 0; for (const H of Hs) { const t = [...AX, ...AX.map(([q, o]) => [q, o + 54 + H])], T = 108 + H;
    for (const d of [1, -1]) for (let s = -T; s <= L1 + L2 + T; s += 0.1) { let e = 0; for (const [q, o] of t) e += q * f(s - d * o); if (e > v) { v = e; H0 = H; } } } return [v, H0]; };
  const [m, hm] = best(M), [r, hr] = best(Rb); return { M: -(IM * m + laneM), hm, R: IM * r + laneR, hr }; };
const range = (a, b, s) => { const r = []; for (let v = a; v <= b + 1e-9; v += s) r.push(v); return r; };

for (const [L, Hs, Mfix, Mall, Hall, R0] of [[100, range(30, 50, 0.5), -1535.06, -1543.10, 'H=36.5', 143.27], [150, range(60, 95, 1), -2430.22, -2701.70, 'H=76.5', 177.31]])
  test(`two ${L} ft spans, IM 33 %, per lane: pier moment ${Mall} (30 ft and more) and ${Mfix} kip-ft (exactly 30 ft); engine vs brute force`, () => {
    const s = [L, L], f = engine(s, { mHmax: 30 }), a = engine(s, {}), z = engine(s, { mHmax: 0 }), bf = brute(s, [30]), ba = brute(s, Hs);
    assert.equal(f.Hm, '1×2 Legal-Lane H=30'); assert.equal(f.Hr, '1×2 Legal-Lane H=30'); assert.equal(a.Hm, '1×2 Legal-Lane ' + Hall); assert.deepEqual(z, a, 'mHmax 0 (the page, 30 ft and more in the report list) = absent');
    near(f.M, Mfix, 0.01, 'pinned M at 30 ft'); near(a.M, Mall, 0.01, 'pinned M at 30 ft and more'); near(f.R, R0, 0.01, 'pinned R'); near(a.R, R0, 0.01, 'pinned R');
    near(f.M, bf.M, 2e-4 * Math.abs(bf.M), 'M at 30 ft vs brute force'); near(f.R, bf.R, 2e-4 * bf.R, 'R at 30 ft vs brute force'); near(a.M, ba.M, 2e-4 * Math.abs(ba.M), 'M at 30 ft and more vs brute force');
  });

test('the page: exactly 30 ft for a newly picked Legal-Lane preset, 30 ft and more for a project saved without the choice', () => {
  const h = fs.readFileSync(path.join(ROOT, 'Moving Load Generator.html'), 'utf8'), has = t => assert.ok(h.includes(t), t);
  has("$('mHx').value=k==='Legal-Lane'?'fix':'range';"); has("if(!('mHx' in f)){$('mHx').value='range';$('mHxLane').value='range';}");
  has("...($('mHx').value==='fix'?{mHmax:Math.max(0.001,num('mHmin',50))}:{})"); has("mHmax:k==='Legal-Lane'&&$('mHxLane').value==='fix'?p.multi.hmin:0");
  assert.equal(p.multi.hmin, 30); assert.equal(p.multi.hmax, undefined, 'shared/vehicles.js unchanged');
});
