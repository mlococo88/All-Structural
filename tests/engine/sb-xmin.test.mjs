// SBXMIN (2026-12-30, engineer; CLAUDE.md §4): "exterior not less than interior" is a requirement on the exterior girder's load-carrying capacity
// (AASHTO LRFD 10th Ed. Art. 2.5.2.7.1; ui/extcap.js, tests sb-ext-cap), never on its live load distribution factors. The former setting
// xs.lldf.extMin is kept in the saved data and no longer read: every exterior girder takes its own factors.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const W = load(), M = W.SBDModel, L = W.SBDLoads, J = x => JSON.parse(JSON.stringify(x));
const near = (a, b, t, w) => assert.ok(Math.abs(a - b) <= t, `${w || ''} ${a} vs ${b}`);
const proj = (extMin, f) => { const P = J(M.defaultProject()); P.xs.lldf.extMin = extMin; if (f) f(P); return P; };
const loads = P => { const m = L.fromModel(P); return L.compute(m.b, m.p); };
const sw8 = P => { for (const s of ['L', 'R']) P.xs.sidewalks[s] = { ...(P.xs.sidewalks[s] || {}), w: 8, t: 8, mount: 'no' }; };

test('hand check, shear: the built-in example (110-140-110 ft, 5 girders at 9.5 ft), saved with the former setting on: G1 keeps its own g_V', () => {
  const P = proj(true, Q => { Q.girders[0].line = 0; }), R = loads(P), [e, i] = R.regions[0].members;
  // own: max(lever 1.2(0.6579) = 0.7895, e(interior) = 0.7750(0.9180) = 0.7114, rigid, 2 lanes: 2/5 + 19(15.75 + 3.75)/902.5 = 0.8105) = 0.8105
  near(e.gV, 2 / 5 + 19 * 19.5 / 902.5, 1e-12, 'g_V,G1'); near(e.gM, 0.810526, 1e-6, 'g_M,G1');
  near(i.gV, 0.2 + 9.5 / 12 - (9.5 / 35) ** 2, 1e-12, 'g_V,int'); assert.ok(e.gV < i.gV, 'the interior factor 0.9180 is not taken (before: g_V,G1 = 0.9180)');
  // Strength I shear at the abutment: 1.25(45.925 + 13.413) + 1.50(8.161) + 1.75(117.476)(0.8105) = 253.0 kip (before, g_V = 0.9180: 275.1 kip)
  const A = W.SBDReportData.compute(P, 0, { want: { loads: true, an: true } }).an, dc = A.st.DC1.VR[0] + A.st.DC2.VR[0], dw = A.st.DW.VR[0], v = A.ll.perLane.VRmax[0];
  near(A.ll.gVR[0], e.gV, 1e-12, 'the analysis takes it'); near(A.ll.VRpos[0], 95.217, 5e-3, 'V_LL+I');
  near(1.25 * dc + 1.5 * dw + 1.75 * A.ll.VRpos[0], 253.04, 0.02, 'V_u'); near(1.25 * dc + 1.5 * dw + 1.75 * v * i.gV, 275.14, 0.02, 'V_u before');
});

test('hand check, moment: 8 ft sidewalks both sides, not mountable: G1 keeps its own g_M = 0.5368 (before: the interior 0.7080)', () => {
  const P = proj(true, Q => { sw8(Q); Q.girders[0].line = 0; }), [e, i] = loads(P).regions[0].members;
  // roadway 28.5 ft, 2 lanes 9.25 and -2.75 ft from the centroid: rigid 2/5 + 19(6.50)/902.5 = 0.5368; lever 1.2(0.1447) = 0.1737; e = 0.6601: 0.4674
  near(e.gM, 2 / 5 + 19 * 6.5 / 902.5, 1e-12, 'g_M,G1'); near(e.gV, e.gM, 1e-12, 'g_V,G1'); near(i.gM, 0.708035, 1e-6, 'g_M,int');
  // Strength I moment 44 ft into span 1: 1.25(880.5 + 738.4) + 1.50(108.6) + 1.75(2,592.7)(0.5368) = 4,622 kip-ft (before, g_M = 0.7080: 5,399 kip-ft)
  const A = W.SBDReportData.compute(P, 0, { want: { loads: true, an: true } }).an, k = A.x.findIndex(x => Math.abs(x - 44) < 1e-9), dl = 1.25 * (A.st.DC1.M[k] + A.st.DC2.M[k]) + 1.5 * A.st.DW.M[k];
  near(dl + 1.75 * A.ll.Mpos[k], 4622.4, 0.5, 'M_u'); near(dl + 1.75 * A.ll.perLane.Mmax[k] * i.gM, 5399.1, 0.5, 'M_u before');
});

test('the former setting changes nothing: AASHTO, RIDOT with its two live-load cases, MassDOT Case I', () => {
  for (const owner of ['AASHTO', 'RIDOT', 'MassDOT', 'CTDOT']) for (const f of [null, sw8, P => { for (const s of ['L', 'R']) P.xs.sidewalks[s] = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75; }]) {
    const g = P => { P.ownerRules = { ...(P.ownerRules || {}), owner }; P.project.owner = owner; if (f) f(P); }, a = loads(proj(true, g)), b = loads(proj(false, g));
    assert.equal(JSON.stringify(a), JSON.stringify(b), owner); assert.ok(!/\.policy"/.test(JSON.stringify(a)), owner + ': no step raises a factor'); }
});

test('the saved value is kept by export and import', () => {
  for (const v of [true, false]) { const s = M.exportJSON(proj(v)), Q = M.importJSON(s).project; assert.equal(Q.xs.lldf.extMin, v); assert.equal(JSON.parse(M.exportJSON(Q)).xs.lldf.extMin, v); }
});

test('the notes: capacity, not factors; the former setting named only for a project saved with it', () => {
  assert.match(L.XMIN_NOTE, /own live load distribution factors/); assert.match(L.XMIN_NOTE, /Art\. 2\.5\.2\.7\.1/); assert.doesNotMatch(L.XMIN_NOTE + L.XMIN_OLD, /pending/i);
  const rep = P => JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(P, 0, { want: { loads: true } }), {}).sections), a = rep(proj(true)), b = rep(proj(false)), q = s => JSON.stringify(s).slice(1, -1);
  assert.ok(a.includes(q(L.XMIN_NOTE)) && b.includes(q(L.XMIN_NOTE)), 'the Report states it'); assert.ok(a.includes(q(L.XMIN_OLD)) && !b.includes(q(L.XMIN_OLD)));
  assert.ok(!/raised to interior/.test(a));
});
