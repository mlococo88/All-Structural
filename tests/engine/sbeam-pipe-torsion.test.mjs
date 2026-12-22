// Steel Beam Design - AISC 15th: SBPC (pipe torsional constant C = 2J/D) and SBLX (batch rows of round HSS / pipe with Lx blank).
// AISC 360-16 H3.1 (Eqs. H3-1, H3-2a, H3-2b), G5 (Eqs. G5-1, G5-2a, G5-2b), B4.2 User Note (A53 Gr. B pipe as a round HSS).
// Expected values are worked by hand here; nothing is read back from the tool except the shape rows (J, OD, t_des).
//   node tests/engine/run.mjs sbeam-pipe-torsion
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sbEngine } from './sbeam-source.mjs';

const sb = sbEngine(), E = 29000;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${m || ''} ${a} vs ${b}`);
const row = o => sb.run(`(()=>{const R=batchCheckRow(${JSON.stringify(o)});return {phiTn:R.phiTn,dcrT:R.dcrT,phiVnx:R.phiVnx,warns:R.warns,blockers:R.blockers};})()`);

test('SBPC: every pipe has C = 2J/D; Pipe8XS equals the tabulated HSS8.625X0.500 (same wall)', () => {
  const r = sb.run(`DB.PIPE.map(x=>{const p=sectionFor('PIPE',x[0],'A53B');return [p.lbl,p.J,p.OD,p.Cc,p._src.Cc];})`);
  assert.ok(r.length > 30);
  for (const [l, J, D, C, s] of r) { near(C, 2 * J / D, 1e-12, l); assert.equal(s, '2J/D', l); }
  // Pipe 8 x-strong: D 8.625, t_des 0.465. C from the geometry: Di = 7.695, J = pi/32 (8.625^4 - 7.695^4) = 199.1 in^4,
  // C = 2(199.1)/8.625 = 46.2 in^3 = the AISC table value of HSS8.625X0.500
  const p = r.find(x => x[0] === 'Pipe8XS'), J = Math.PI / 32 * (8.625 ** 4 - 7.695 ** 4);
  near(p[3], 2 * J / 8.625, 0.002, 'C from the geometry');
  near(p[3], sb.run(`sectionFor('HSSP','HSS8.625X0.500','A500B_P').Cc`), 0.002, 'C of the same round HSS');
});

test('SBPC: Pipe8XS torsion: phi Tn = 0.9(0.6)(35)(46.14)/12 = 72.7 kip-ft (was 0), member mode and batch', () => {
  // D/t = 8.625/0.465 = 18.5: H3-2b = 0.6(29000)/18.55^1.5 = 217.8 ksi > 0.6 Fy = 21 ksi, so the cap governs
  const hand = 0.9 * 0.6 * 35 * (2 * 199 / 8.625) / 12; near(hand, 72.68, 1e-3, 'hand');
  near(sb.call('torsionHSS', sb.call('sectionFor', 'PIPE', 'Pipe8XS', 'A53B'), 144).phiTn / 12, hand, 1e-9, 'engine');
  const R = row({ size: 'Pipe8XS', Lbx: 12, Lx: 12, Tu: 40 });
  near(R.phiTn, hand, 1e-9, 'batch'); near(R.dcrT, 40 / hand, 1e-9, 'DCR'); assert.equal(R.warns.length, 0);
});

test('SBPC: an entered C wins; an entered J changes C; round and rectangular HSS keep the table value', () => {
  const C = ovr => sb.run(`(()=>{const k=S.section;S.section={family:'PIPE',label:'Pipe8XS',grade:'A53B',ovr:${JSON.stringify(ovr)}};try{const p=resolveSection();return [p.Cc,p._src.Cc];}finally{S.section=k;}})()`);
  assert.deepEqual([...C({ Cc: 40 })], [40, 'ovr']); near(C({ J: 180 })[0], 2 * 180 / 8.625, 1e-12, 'J entered');
  assert.equal(sb.run(`sectionFor('HSSP','HSS8.625X0.500','A500B_P').Cc`), 46.2);
  assert.equal(sb.run(`sectionFor('HSSR','HSS12X6X1/2','A500B_R')._src.Cc`), 'db');
});

test('SBLX: batch round HSS with Lx blank: lower bound, not Lbx (HSS20.000X0.250 Gr. C, Lbx 10 ft: phi Tn 231.4, was 291.9)', () => {
  const Dt = 20 / 0.233, F1 = 1.23 * E / (Math.sqrt(720 / 20) * Dt ** 1.25), F2 = 0.60 * E / Dt ** 1.5;
  const base = { size: 'HSS20.000X0.250', grade: 'A500C_P', Lbx: 10, Tu: 100 };
  const a = row(base), b = row({ ...base, Lx: 60 }), c = row({ ...base, Lx: 10 });
  near(a.phiTn, 0.9 * F2 * 141 / 12, 1e-9, 'blank: H3-2b'); near(a.phiTn, 231.4, 0.001, 'blank');
  near(b.phiTn, 0.9 * F1 * 141 / 12, 1e-9, 'Lx 60 ft: H3-2a'); near(b.phiTn, 240.6, 0.001, '60 ft');
  near(c.phiTn, 291.87, 1e-4, 'Lx 10 ft entered: 0.6Fy cap');
  assert.ok(a.warns.some(w => /Lx blank/.test(w) && /H3-2a/.test(w))); assert.equal(b.warns.length, 0); assert.equal(c.warns.length, 0);
});

test('SBLX: batch round HSS shear with Lx blank: G5-2b, not G5-2a with Lbx (HSS26.000X0.313 Gr. C)', () => {
  const p = sb.call('sectionFor', 'HSSP', 'HSS26.000X0.313', 'A500C_P'), Dt = p.OD / p.tdes, F2 = 0.78 * E / Dt ** 1.5;
  assert.ok(F2 < 0.6 * 46);
  const a = row({ size: 'HSS26.000X0.313', grade: 'A500C_P', Lbx: 5, Vux: 50 }), c = row({ size: 'HSS26.000X0.313', grade: 'A500C_P', Lbx: 5, Lx: 5, Vux: 50 });
  near(a.phiVnx, 0.9 * F2 * p.A / 2, 1e-6, 'G5-1, G5-2b'); assert.ok(a.phiVnx < c.phiVnx); assert.ok(a.warns.some(w => /G5-2a/.test(w)));
  // a standard wall: the cap 0.6Fy governs with and without a length, no warning for shear alone
  const s = row({ size: 'HSS8.625X0.500', grade: 'A500C_P', Lbx: 5, Vux: 50 }); assert.equal(s.warns.length, 0);
  // rectangular HSS and W-shapes have no such length
  assert.equal(row({ size: 'HSS12X6X1/2', Lbx: 5, Vux: 50, Tu: 10 }).warns.length, 0);
});
