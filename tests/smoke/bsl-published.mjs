#!/usr/bin/env node
// Bridge Substructure Loading (SubLoads): the pier loads checked against a published worked example (verification run 2026-12-08, pending
// item "Verification against published worked examples"). Headless Chromium, file://. Source (local copy; cited, numbers only, no text copied):
//   FHWA-NHI-04-043, "LRFD Design Example for Prestressed Concrete Girder Superstructure Bridge" (Modjeski and Masters, Nov. 2003; AASHTO LRFD
//   2nd Ed. 1998 with interims through 2002), Design Step 7.2.1, intermediate pier loads, pp. 7-38 to 7-50. The FHWA steel example's pier
//   step (FHWA-NHI-04-041, Design Step 8) is not among the local sources (its local copies hold Design Steps 6 and 7 only), so it is not compared.
// Bridge rebuilt here: two 110 ft spans, skew 20° at every support, six AASHTO Type VI girders (72 in) at 9'-8", overhangs 3'-6 1/4", parapets
//   1'-8 1/4" wide and 42 in high (roadway 52 ft: 4 design lanes), deck 8 in + 4 in haunch (exposed depth 10.5 ft); pier: multi-column bent,
//   cap 4 x 4 ft, 58.93 ft long along the skew, four 3.5 ft round columns 18 ft high at 14'-1" along the skew, 12 x 12 x 3 ft footings; the pier
//   bearings fixed (the only longitudinal restraint, as the example's "1 fixed support"), the abutment bearings expansion (steel, no shear
//   stiffness), every bearing fixed transversely.
// Compared (published -> app, by hand):
//   Column and footing self-weight: pi 1.75^2 x 0.150 x 18 = 25.98 kip (pub 25.9, from 1.44 kip/ft rounded); 12 x 12 x 3 x 0.150 = 64.8 kip (match).
//   BR (3.6.4, same rule in the 10th Ed.): 25 % of the truck axles 0.25 x 72 = 18 kip per lane, x 4 lanes x m 0.65 = 46.8 kip, governing over
//   5 % of truck + lane 0.05 (72 + 0.64 x 220) = 10.6 and tandem + lane 9.54 kip; all of it at the pier; arm 6 ft above the deck + 7.0 ft to the
//   bottom of the girders = 13.0 ft (the example measures it to the top of the cap, ignoring the bearing height); 7.8 kip per girder (match).
//   WS on the superstructure: the example uses the 2nd Ed. base pressure P_B = 0.050 ksf (V_B = 100 mph, Table 3.8.1.2.2-1). The 10th Ed. uses
//   P_z = 2.56e-6 V^2 K_z G C_D (Eq. 3.8.1.2.1-1); to compare, V is chosen so that P_z = 0.050 ksf (C_D 1.3, G 1.0, K_z at the app's Z), and the
//   skew ratios of Table 3.8.1.2.3a-1 (1.0 / 0.88 / 0.82 / 0.66 / 0.34 and 0 / 0.12 / 0.24 / 0.32 / 0.38) equal the old table's pressures / 0.050.
//   Transverse 0.050 x 10.5 x 110 = 57.8 kip at 0°, 50.8 at 15°, 47.4 at 30°, 38.1 at 45°, 19.6 at 60°; longitudinal 0.050 x 0.12 x 10.5 x 220
//   = 13.9 at 15° ... 43.9 kip at 60° (match). On the pier axes (skew 20°): 0°: 54.3 in the plane of the bent, 19.8 normal to it; 60°: 48.0
//   normal (match as the envelope over the app's signed wind directions: the example adds the two components' magnitudes, so its 60° pair 48.0 /
//   33.4 is the envelope of two directions, 47.96 / -3.44 and 34.53 / 33.46 in the app). Height: 10.5/2 = 5.25 ft above the bottom of the
//   girders = 1.75 ft below the top of the deck (match).
//   WL (3.8.1.3, Table 3.8.1.3-1 unchanged): 0.100 x 110 = 11.0 kip at 0°; 60°: 0.034 x 110 = 3.74 transverse, 0.038 x 220 = 8.36 longitudinal
//   (match); 6 ft above the deck.
//   TU and SH: zero at the pier by symmetry (match: the app's TU forces at the pier are zero).
// Not compared: the cap self-weight (the example's cap has tapered ends, 0.6 to 2.4 kip/ft over 13.17 ft; the app's cap is prismatic, and the
//   example's own sum, 115.7 kip, drops the cap width in the tapered term); the wind on the substructure (the example applies 0.040 ksf to
//   end and front faces without resolving the skew); the live load (the example's reactions come from its own computer analysis).
//   node tests/smoke/bsl-published.mjs
import assert from 'assert/strict';
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = process.env.BSL_FILE || path.join(REPO, 'Bridge Substructure Loading.html');
let fails = 0;
const ok = async (m, f) => { try { await f(); console.log('  ok   ' + m); } catch (e) { fails++; console.log('  FAIL ' + m + ': ' + String(e.message).slice(0, 400)); } };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b} (tol ${t})`);

const { b, p, errs } = await openPage(FILE);
try {
  await p.waitForFunction(() => typeof MODEL !== 'undefined' && MODEL && MODEL.G); await p.waitForTimeout(800);
  const R = await p.evaluate(() => {
    P = defP(); const b = P.br;
    Object.assign(b, { spans: [110, 110], skews: [20, 20, 20], elev: [100, 100, 100], joint: ['', 'cont', ''], bays: [1, 2, 3, 4, 5].map(() => 9 + 8 / 12),
      ohL: 3 + 6.25 / 12, ohR: 3 + 6.25 / 12, barL: 1 + 8.25 / 12, barR: 1 + 8.25 / 12, barH: 42, ts: 8, haunch: 4, d: 72, wc: 0.150,
      traffic: 'future', nBR: 0, exp: 'C', Gf: 1, CDsup: 1.3, subWind: 'component', transDist: 'trib', Rc: 0 });
    syncSupports();
    P.units.forEach((u, k) => { u.rows.forEach(r => { r.trans = 'fix'; if (k !== 1) { r.long = 'exp'; r.brg = 'steel'; } }); });
    const u = P.units[1]; u.type = 'mcb'; u.rows[0].long = 'fix'; u.rows[0].brg = 'steel';
    Object.assign(u.cap, { b: 4, h: 4 }); Object.assign(u.col, { n: 4, shape: 'round', D: 3.5, s: 14 + 1 / 12 }); Object.assign(u.ftg, { type: 'indiv', Bi: 12, Wi: 12, t: 3 });
    MODEL.cacheEE = null; recompute();
    let G = MODEL.G, S = G.sup[1]; const sMax = Math.max(...S.rows[0].brg.map(q => q.s)), sMin = Math.min(...S.rows[0].brg.map(q => q.s));
    u.capE = (58.93 - (sMax - sMin)) / 2; MODEL.cacheEE = null; recompute();
    u.topFtg = MODEL.UG[1].capBot - 18; u.ground = u.topFtg; P.units.forEach((x, k) => { if (k !== 1) { x.ground = Math.min(x.ground, 95); } });
    MODEL.cacheEE = null; recompute(); G = MODEL.G;
    const Z = wsZ(G); b.V = Math.sqrt(0.050 / (2.56e-6 * Kz(Z, 'C') * 1 * 1.3)); MODEL.cacheEE = null; recompute(); G = MODEL.G; S = G.sup[1];
    const UG = MODEL.UG, D = MODEL.dist || (MODEL.dist = distrib(G, UG)), p3 = phase3(1), p4 = phase4(1), W = windSuper(G, 'III');
    const lc = spec => { const c = superCase(G, D, 1, spec); return { Hn: c.rows[0].Hn, Ht: c.rows[0].Ht }; };
    const Ls = 220, wind = [0, 1, 2, 3, 4].map(i => { const T = W.wT[i] * 110, L = W.wL[i] * Ls, cs = [];
      [1, -1].forEach(sT => [1, -1].forEach(sL => cs.push(lc({ FL: () => sL * W.wL[i] * Ls, wT: sT * W.wT[i], dz: W.dz })))); return { T, L, Hn: Math.max(...cs.map(c => Math.abs(c.Hn))), Ht: Math.max(...cs.map(c => Math.abs(c.Ht))) }; });
    const wl = [0, 4].map(i => ({ T: WLT[i] * 110, L: WLL[i] * Ls }));
    const comps = UG[1].comps.map(c => ({ name: c.name, wt: c.wt })), br = p3.br, brLc = lc({ FL: si => br.brSeg[si].tot, dz: 6 });
    const zB = S.rows[0].brg.reduce((a, q) => a + q.zGb, 0) / S.rows[0].brg.length;
    const tu = p4.TU.map(v => Math.max(...Array.from(v).map(Math.abs)));
    return { NL: G.NL, rw: G.rw, D: W.D, Pz: W.Pz, dz: W.dz, Z, V: b.V, capLen: UG[1].capLen, H: UG[1].H, comps, br: { n: br.BL.n, f: br.bm.f, c: br.brSeg[0].c, g: br.brSeg[0].g, tot: br.brSeg[0].tot, fL: D.rows.filter(r => r.k === 1).map(r => r.fL), fT: D.rows.filter(r => r.k === 1).map(r => r.fT) },
      brLc, arm: S.deckZ + 6 - zB, wind, wl, wlLc: [lc({ wT: WLT[0], dz: 6 }), lc({ FL: () => WLL[4] * Ls, wT: -WLT[4], dz: 6 })], tu, err: p3.err || p4.err || null, issues: UG[1].iss };
  });
  await ok('bridge rebuilt: roadway 52.0 ft, 4 design lanes, exposed depth 10.5 ft, cap 58.93 ft, columns 18 ft, no unit errors', () => {
    assert.equal(R.err, null); assert.deepEqual(R.issues.filter(i => i[0] === 'fail'), []);
    near(R.rw, 52.0, 1e-9, 'roadway'); assert.equal(R.NL, 4); near(R.D, 10.5, 1e-9, 'D'); near(R.capLen, 58.93, 1e-9, 'cap length'); near(R.H, 18, 1e-9, 'column height'); });
  await ok('self-weight: each column 25.98 kip, each footing 64.8 kip (pub 25.9 / 64.8)', () => {
    const col = R.comps.filter(c => /^Column/.test(c.name)), ftg = R.comps.filter(c => /^Footing/.test(c.name));
    assert.equal(col.length, 4); assert.equal(ftg.length, 4); col.forEach(c => near(c.wt, 25.98, 0.005, c.name + ' (pub 25.9 = 1.44 kip/ft rounded x 18; unrounded 1.4432 x 18 = 25.98)')); ftg.forEach(c => near(c.wt, 64.8, 1e-9, c.name)); });
  await ok('BR: 18 kip per lane (25 % of the truck) x 4 lanes x 0.65 = 46.8 kip, all at the pier; 5 % truck + lane 10.6, tandem + lane 9.54; arm 13.0 ft', () => {
    assert.equal(R.br.n, 4); near(R.br.f, 2.6, 1e-12, 'Σ m'); near(R.br.g[1], 18, 1e-12, 'per lane'); near(R.br.tot, 46.8, 1e-9, 'BR total (pub 46.8)');
    near(R.br.c[2][1], 10.6, 0.05, '5 % truck + lane (pub 10.6)'); near(R.br.c[3][1], 9.54, 0.005, '5 % tandem + lane (pub 9.54)');
    assert.deepEqual(R.br.fL, [1], 'all longitudinal force to the pier'); near(Math.hypot(R.brLc.Hn, R.brLc.Ht), 46.8, 1e-9, 'BR at the pier');
    near(R.br.tot / 6, 7.8, 1e-9, 'per girder (pub 7.8)'); near(R.arm, 13.0, 1e-9, 'arm above the bottom of the girders (pub 13.0)'); });
  await ok('WS on the superstructure (P_z = 0.050 ksf): transverse 57.8 / 50.8 / 47.4 / 38.1 / 19.6 kip, longitudinal 0 / 13.9 / 27.7 / 37.0 / 43.9 kip', () => {
    near(R.Pz, 0.050, 1e-9, 'P_z'); near(R.br.fT[0], 0.5, 1e-9, 'pier transverse share = 110 / 220');
    [57.8, 50.8, 47.4, 38.1, 19.6].forEach((v, i) => near(R.wind[i].T, v, 0.06, `transverse ${15 * i}°`));
    [0, 13.9, 27.7, 37.0, 43.9].forEach((v, i) => near(R.wind[i].L, v, 0.06, `longitudinal ${15 * i}°`));
    near(R.dz, -1.75, 1e-9, 'height: 5.25 ft above the bottom of the girders'); });
  await ok('WS on the pier axes (skew 20°): 0° in plane 54.3, normal 19.8; 60° normal 48.0, in plane 33.4 (envelopes)', () => {
    near(R.wind[0].Ht, 54.3, 0.05, '0° in plane'); near(R.wind[0].Hn, 19.8, 0.06, '0° normal'); near(R.wind[4].Hn, 48.0, 0.05, '60° normal'); near(R.wind[4].Ht, 33.4, 0.07, '60° in plane'); });
  await ok('WL: 11.0 kip at 0°; 60°: 3.74 transverse, 8.36 longitudinal (pub 11 / 3.74 / 8.36)', () => {
    near(R.wl[0].T, 11.0, 1e-9, 'WL 0°'); near(R.wl[0].L, 0, 0, 'WL 0° long.'); near(R.wl[1].T, 3.74, 1e-9, 'WL 60° T'); near(R.wl[1].L, 8.36, 1e-9, 'WL 60° L');
    near(Math.hypot(R.wlLc[0].Hn, R.wlLc[0].Ht), 11.0, 1e-9, 'WL at the pier, 0° (0.100 klf x 220 ft x share 0.5)'); });
  await ok('TU at the pier: zero by symmetry (pub: no force at the intermediate bent)', () => R.tu.forEach((v, i) => near(v, 0, 1e-6, 'TU ' + i)));
  await ok('0 console errors', () => assert.deepEqual(errs, []));
  console.log(`  (V for P_z = 0.050 ksf: ${R.V.toFixed(2)} mph at Z = ${R.Z.toFixed(2)} ft)`);
} finally { await b.close(); }
if (fails) { console.log(`${fails} failure(s)`); process.exit(1); }
console.log('all passed');
