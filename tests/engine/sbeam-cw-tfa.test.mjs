// Steel Beam Design - AISC 15th.html, engineer decisions 2026-12-13 (fixlog/Steel Beam Design - AISC 15th.md, SBM-2 and SBM-3):
//   SBM-2: C_w of a built-up I-shape from the plates is the flanges' value, t_f b_f^3 h_o^2/24 (AISC 360-16 F2.2, Eq. F2-7 and its User Note);
//   SBM-3: tension field option, interior panels: phi V_n = max(phi_v V_n,G2.1, 0.90 V_n,G2.2) with each method's own phi (AISC 360-16 G1,
//          G2.1(a), G2.2).
// The app's own functions run in Node (sbeam-source.mjs). E = 29,000 ksi.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { sbEngine } from './sbeam-source.mjs';

const sb = sbEngine();
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
sb.run(`var __bu=(d,bf,tf,tw)=>{const keep=S.section;S.section={family:'W',label:'W18X50',grade:'A992',builtUp:true,plates:true,ovr:{d,bf,tf,tw}};try{return resolveSection();}finally{S.section=keep;}}`);

test('SBM-2: built-up d 24, b_f 6, t_f 0.5, t_w 1.0 (A992): C_w 2,749.7 -> 2,485.1 in^6, r_ts 1.2346 -> 1.2038 in', () => {
  const p = sb.run('__bu(24,6,0.5,1.0)');
  near(p.ho, 23.5, 1e-12, 'h_o'); near(p.Iy, 18 + 23 * 1 / 12, 1e-12, 'I_y = 2(0.5)(6^3)/12 + 23(1^3)/12 = 19.917');
  assert.equal(p._src.Cw, 'plates');
  near(p.Cw, 0.5 * 216 * 23.5 * 23.5 / 24, 1e-9, 'C_w = t_f b_f^3 h_o^2/24'); near(p.Cw, 2485.125, 1e-9, 'C_w after');
  near(19.916666666666668 * 23.5 * 23.5 / 4, 2749.745, 5e-4, 'C_w before = I_y h_o^2/4');
  near(p.rts, Math.sqrt(Math.sqrt(p.Iy * p.Cw) / p.Sx), 1e-12, 'r_ts (F2-7)'); near(p.rts, 1.20375, 5e-5, 'r_ts after');
});

test('SBM-2: the same girder, L_b = 15 ft, C_b = 1 (F2-3/F2-4): F_cr 29.355 -> 28.473 ksi, M_n 375.58 -> 364.29 kip-ft', () => {
  const f = sb.run('flexMajorIC(__bu(24,6,0.5,1.0),180,1)'), d = f.ls.find(l => /Lateral/.test(l.name)).d;
  assert.equal(d.reg, 'Lb > Lr (F2-3/4)');
  const p = sb.run('__bu(24,6,0.5,1.0)'), E = 29000, lr = 180 / p.rts;
  const Fcr = Math.PI ** 2 * E / lr ** 2 * Math.sqrt(1 + 0.078 * p.J / (p.Sx * p.ho) * lr ** 2);
  near(d.Fcr, Fcr, 1e-9, 'F_cr hand'); near(d.Fcr, 28.4725, 5e-4, 'F_cr after');
  near(f.Mn / 12, 364.294, 5e-3, 'M_n after'); near(f.phiMn / 12, 0.9 * 364.294, 5e-3, 'phi M_n after');
  // before (pinned by hand): r_ts = 1.23459 in with C_w 2,749.7: F_cr = 29.355 ksi, M_n = 29.355 (153.535)/12 = 375.58 kip-ft
  const rb = Math.sqrt(Math.sqrt(p.Iy * 2749.744791666667) / p.Sx), lb = 180 / rb;
  const Fb = Math.PI ** 2 * E / lb ** 2 * Math.sqrt(1 + 0.078 * p.J / (p.Sx * p.ho) * lb ** 2);
  near(Fb, 29.3547, 5e-4, 'F_cr before'); near(Fb * p.Sx / 12, 375.581, 5e-3, 'M_n before');
});

test('SBM-2: a rolled shape keeps the tabulated C_w (W18X50: 3,040 in^6)', () => {
  const p = sb.run(`sectionFor('W','W18X50','A992')`); assert.equal(p.Cw, 3040);
});

test('SBM-3: W24X62 (A992), a = 60 in, TFA on: interior panels phi V_n 275.2 -> 305.7 kip (G2.1(a), phi_v = 1.00)', () => {
  const r = sb.run(`(()=>{const p=sectionFor('W','W24X62','A992'),st={on:true,a:60,tfa:true},sh=shearMajor(p,null,st);return {sh,t:shearTFA(p,st,sh)}})()`);
  assert.equal(r.sh.route, 'G2.1(a)'); assert.equal(r.sh.phi, 1);
  near(r.sh.Vn, 0.6 * 50 * 23.7 * 0.43, 1e-9, 'V_n G2.1 = 0.6 F_y A_w C_v1 = 305.73');
  assert.equal(r.t.eq, 'G2-6'); near(r.t.VnTFA, 305.73, 1e-9, 'V_n G2.2 (G2-6)');
  near(r.t.phiG21, 305.73, 1e-9, '1.00 x 305.73'); near(r.t.phiG22, 275.157, 1e-9, '0.90 x 305.73');
  near(r.t.phiVnInt, 305.73, 1e-9, 'interior phi V_n after'); assert.equal(r.t.usesTFA, false);
  near(r.t.phi * r.t.Vn, 275.157, 1e-9, 'before: 0.90 max(V_n,G2.1, V_n,G2.2)');
});

test('SBM-3: a built-up girder (phi_v = 0.90 in G2.1) is unchanged: phi V_n = 0.90 max(V_n,G2.1, V_n,G2.2)', () => {
  const r = sb.run(`(()=>{const p=__bu(66,14,2,0.5),st={on:true,a:150,tfa:true},sh=shearMajor(p,null,st);return {sh,t:shearTFA(p,st,sh)}})()`);
  assert.equal(r.sh.phi, 0.9);
  near(r.t.phiVnInt, 0.9 * Math.max(r.sh.Vn, r.t.VnTFA), 1e-9, 'same as before'); assert.equal(r.t.usesTFA, r.t.VnTFA > r.sh.Vn);
});
