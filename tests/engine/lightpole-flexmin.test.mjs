// Light Pole and Sign Post, LP11 (2026-12-25): minimum vertical steel of the shaft as a flexural member (ACI 318-19 §9.3.3.1, §9.6.1.2, §9.6.1.3).
// The A_s required is checked against an independent strain-compatibility calculation written here, not the tool's.
//   node tests/engine/run.mjs lightpole-flexmin
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { lpEngine, lpDefaultInp } from './lp-source.mjs';

const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
// φM_n (kip·ft) of a round tied section, total steel As (in²) in n bars on radius rb, axial load P (kip); φ = 0.9 (tension-controlled, asserted)
function phiMn(As, n, rb, R, fc, fy, P) {
  const b1 = Math.min(0.85, Math.max(0.65, 0.85 - 0.05 * (fc - 4)));
  const ev = c => { const a = Math.min(b1 * c, 2 * R), N = 4000; let F = 0, M = 0, et = 0;
    for (let i = 0; i < N; i++) { const y = R - (i + 0.5) * a / N, w = 2 * Math.sqrt(R * R - y * y), f = 0.85 * fc * w * a / N; F += f; M += f * y; }   // stress block by strips
    for (let k = 0; k < n; k++) { const y = rb * Math.cos(2 * Math.PI * k / n), di = R - y, e = 0.003 * (c - di) / c; let s = Math.max(-fy, Math.min(fy, 29000 * e)); if (di <= a) s -= 0.85 * fc; F += s * As / n; M += s * As / n * y; et = Math.max(et, -e); }
    return { F, M, et }; };
  let lo = 1e-4, hi = 2 * R; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (ev(m).F < P) lo = m; else hi = m; }
  const x = ev(hi); assert.ok(x.et >= fy / 29000 + 0.003); return 0.9 * x.M / 12;
}
const run = (over, Mu, Pu) => { const inp = { ...lpDefaultInp(), b: 2, cover: 3, rebarMode: 'manual', manBarSize: '#4', manBarN: 7, manTieBar: '#3', manTieS: 8, minSteel: 'flex', ...over };
  const lp = lpEngine(), reo = lp.call('designRebar', inp, Mu, Pu, 4126); return { lp, inp, reo, fx: reo.flex }; };

/* Hand case, the engineer's shaft: b 24 in, (7) #4 (1.40 in²), #3 ties, cover 3 in, f'c 4, f_y 60, M_u 9,536 lb·ft, P_u 2.9 kip.
   0.10f'cA_g = 0.10(4)(452.4) = 181 kip. §9.6.1.2: max(189.7, 200)/60,000 × 24 × 19.2 = 1.536 in² in tension, 3.07 in² total.
   r_bar = 12 − 3 − 0.375 − 0.25 = 8.375 in; A_s,req = 0.182 in² → 4/3 = 0.243 in² (§9.6.1.3 governs). 0.5 % minimum before: 2.26 in². */
test('LP11: 24 in shaft, (7) #4: qualifies, minimum 0.243 in² by §9.6.1.3; NG by the 0.5 % basis, as before', () => {
  const { fx, reo, lp } = run({}, 9536, 2900);
  near(fx.Plim / 1000, 180.96, 0.01, '0.10f′cA_g'); assert.ok(fx.ok && fx.et > 0.0051); near(fx.As1, 1.536, 1e-3, '§9.6.1.2, tension side');
  near(phiMn(fx.req, 7, 8.375, 12, 4, 60, 0), 9.536, 0.01, 'φM_n at A_s,req'); near(fx.req, 0.1823, 5e-4, 'A_s,req'); near(reo.AsMin, 0.2431, 7e-4, 'A_s,min');
  assert.equal(fx.gov, '9.6.1.3'); assert.ok(reo.long.checks.rhoMin && reo.long.ok); assert.match(lp.call('lppMinBasis', reo).code, /§9\.6\.1\.3 \(flexural member\)/);
  const h = run({ minSteel: 'half' }, 9536, 2900).reo; near(h.AsMin, 2.262, 1e-3, '0.5 %'); assert.equal(h.long.checks.rhoMin, false); assert.ok(!('flex' in h));
  near(run({ minSteel: 'full' }, 9536, 2900).reo.AsMin, 4.524, 1e-3, '1 %');
});
test('LP11: a large moment: §9.6.1.2 governs when 4/3 of the required steel is more, and never less than the steel required', () => {
  const a = run({ manBarSize: '#7', manBarN: 8 }, 110000, 2900), rb = 12 - 3 - 0.375 - 0.4375;
  near(phiMn(a.fx.req, 8, rb, 12, 4, 60, 0), 110, 0.15, 'φM_n at A_s,req'); assert.ok(4 / 3 * a.fx.req > 3.072 && a.fx.req < 3.072); assert.equal(a.fx.gov, '9.6.1.2'); near(a.reo.AsMin, 3.072, 1e-3, '2A_s,min');
  const b = run({ manBarSize: '#7', manBarN: 8 }, 150000, 2900); assert.ok(b.fx.req > 3.072); near(b.reo.AsMin, b.fx.req, 1e-9, 'the steel required');
});
test('LP11: does not qualify at P_u ≥ 0.10f′cA_g: the 0.5 % column minimum is used', () => {
  const y = run({}, 9536, 180900), n = run({}, 9536, 181000); assert.ok(y.fx.okP); assert.equal(n.fx.ok, false); near(n.reo.AsMin, 2.262, 1e-3, '0.5 %'); assert.equal(n.reo.long.checks.rhoMin, false);
  assert.match(n.lp.call('lppMinBasis', n.reo).code, /§10\.3\.1\.2/); assert.match(n.lp.call('rebarWorkedHTML', n.reo, n.inp, 9536, 181000, 4126), /does not qualify/);
});
test('LP11: part above grade: p ≤ 3b qualifies with a review statement, p > 3b uses the 0.5 % column minimum', () => {
  const a = run({ pProj: 6 }, 9536, 2900), c = run({ pProj: 6.1 }, 9536, 2900); assert.ok(a.fx.ok && a.fx.okH); near(a.reo.AsMin, 0.2431, 7e-4, 'p = 3b'); assert.equal(c.fx.okH, false); near(c.reo.AsMin, 2.262, 1e-3, 'p > 3b');
  const h = x => x.lp.call('rebarWorkedHTML', x.reo, x.inp, 9536, 2900, 4126); assert.match(h(a), /§13\.4\.4\.2[^]*engineer’s decision[^]*It qualifies/); assert.match(h(c), /does not qualify/); assert.doesNotMatch(h(run({}, 9536, 2900)), /13\.4\.4\.2/);
});
test('LP11: the largest P_u of any combination decides, the largest M_u sets the steel required', () => {
  const lp = lpEngine(), inp = { ...lpDefaultInp(), b: 2, rebarMode: 'manual', manBarSize: '#4', manBarN: 7, manTieBar: '#3', manTieS: 8, minSteel: 'flex' };
  const r = lp.call('designRebar', inp, 9536, 2000, 0, [{ Mu: 9536, Pu: 2000 }, { Mu: 100, Pu: 190000 }]); assert.equal(r.flex.okP, false);
  near(lp.call('designRebar', inp, 1, 1, 0, [{ Mu: 5000, Pu: 2000 }, { Mu: 9536, Pu: 2900 }]).flex.req, 0.1823, 5e-4, 'M_u,max');
});
test('LP11: design mode: a 36 in shaft with a small moment takes fewer bars than with 0.5 %; both meet their own minimum', () => {
  const lp = lpEngine(), go = m => lp.call('designRebar', { ...lpDefaultInp(), b: 3, rebarMode: 'auto', minSteel: m }, 22500, 3000, 6600), f = go('flex'), h = go('half');
  assert.ok(h.long.As >= 5.089 && f.long.As < h.long.As && f.long.As >= f.AsMin && f.long.phiMn >= 22500 && !f.long.over); assert.equal(f.long.n, 6);
});
