#!/usr/bin/env node
// EDSP / EDAB / EDAS / EDRH (2026-12-02): Bearing Assembly Design Module (elastomeric_design_module.html, retitled from the Elastomeric
// Bearing Design Module): the sole plate (bevel, thickness, bending and shear, welds) [AASHTO LRFD 10th Ed. 14.8.1, 14.8.2, 6.12.2.2.7,
// 6.13.3, 6.13.5.3; MassDOT Part II Dwgs 14.1.1-14.1.4], the anchor bolt load summary [14.8.3.1, 3.10.9.2; MassDOT §3.5.7.11], the
// assembly elevation, and the rotation helper pop-up with overrides. Headless Chromium, file://, made-up case (the default circular pad,
// D 16 in, P_DL 80, P_LL 55 kip; owner MassDOT; θ_pg 0.02, θ_DL 0.003, θ_c 0.005, θ_LL 0.004, seat 0.01; flange b_f 12 in):
//   β_req = 0.02 + 0.003 + 0.005 = 0.028, θ_long,st = seat 0.010 (the bevel takes the rest out); t_thin = 1.5 − 0.028·18/2 = 1.248;
//   P_u = 1.25·80 + 1.75·55 = 196.25, σ_u = 196.25/201.06 = 0.976 ksi, a = (16 − 12)/2 = 2, t = 1.5 − 0.028·8 = 1.276,
//   M_u = 0.976·2²/2 = 1.952 vs φM_n = 50·1.276²/4 = 20.352 (D/C 0.096); V_u 1.952 vs 0.58·50·1.276 = 37.004;
//   welds 2·17.5·min(0.6·0.8·70·0.707·0.3125 = 7.4235, 0.8·0.58·65·0.3125 = 9.425) = 259.8 kip;
//   anchors Zone 1 H_EQ = 0.15·80 = 12 kip, 6 kip per bolt (2 bolts).
// Helper: L 100 ft, E 29000; elevations 100 / 102 ft → θ_pg 0.0200; w 1.2 kip/ft, I 30000 → θ_DL 0.00828 (override 0.0042 used);
//   camber 1.25 in → 3.2·1.25/1200 = 0.00333; M_LL 1000 kip-ft, I_c 60000, k 3 → 144·1000·100/(3·29000·60000) = 0.00276.
// With every option off the results are the ones before the change (see the fix log probe).
//   node tests/smoke/edm-assembly.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

// <in-page> (runs in the page; kept self-contained)
async function CHECK() {
  const out = {};
  const base = () => { S = defaultState(); S.owner = 'MassDOT'; Object.assign(S.loads, { thetaProfile: 0.02, thetaDL: 0.003, thetaCamber: 0.005, thetaLL: 0.004, seatSlope: 0.01 }); };
  // off: no new item, the static rotation is the plain sum, no elevation
  base(); S.ui.tab = 'tab-in'; recalc();
  out.off = { st: LAST.rot.thLongStatic, bev: !!LAST.rot.bev, items: LAST.dash.filter(d => /^(sole|weld|anch)/.test(d.id)).length, asm: !!document.getElementById('asmSvg'), sole: !!LAST.sole, anch: !!LAST.anch,
    title: document.querySelector('.apptitle').textContent, doc: document.title, rep: edrModel().title };
  // on
  base(); S.sole.on = true; S.anch.on = true; S.sole.bf = 12; S.ui.tab = 'tab-in'; recalc();
  const sp = LAST.sole;
  out.on = { st: LAST.rot.thLongStatic, bReq: LAST.rot.bev.bReq, beta: sp.beta, tThin: sp.tThin, tPad: sp.tPad, Pu: sp.Pu, sigU: sp.sigU, a: sp.a, Mu: sp.Mu, Mr: sp.Mr, Vr: sp.Vr, dcM: sp.dcM,
    Lw: sp.wl.Lw, rW: sp.wl.rW, rB: sp.wl.rB, Rr: sp.wl.Rr, Heq: LAST.anch.Heq, vMax: LAST.anch.vMax,
    ids: LAST.dash.filter(d => /^(sole|weld|anch)/.test(d.id)).map(d => d.id).join(','),
    svg: (document.getElementById('asmSvg') || {}).innerHTML || '' };
  S.ui.tab = 'tab-des'; renderAll(); await new Promise(z => setTimeout(z, 100));
  out.on.des = document.getElementById('tab-des').innerText; out.on.ke = document.querySelectorAll('#tab-des .katex-error').length;
  const mj = JSON.stringify(edrModel()); out.on.rep = { fig: /data-edas=/.test(mj), weld: mj.includes('"title":"Sole plate to flange fillet welds (Strength I)"'), anch: mj.includes('Anchor bolt loads (summary'), sub: mj.includes('Sole plate, weld and anchor bolts'), st: mj.includes('Longitudinal static rotation after the bevel') };
  // minimum thickness (engineer, 2026-12-02: ¾ in): MassDOT 1½ / ¾ (Dwg 14.1.3); CTDOT, RIDOT, AASHTO ¾ in at the thin end; an entered value replaces it (not below 0.3125)
  out.tmin = {};
  for (const o of ['MassDOT', 'CTDOT', 'RIDOT', 'AASHTO']) { base(); S.owner = o; S.sole.on = true; S.sole.bf = 12; recalc(); out.tmin[o] = [LAST.sole.tmin.cl, LAST.sole.tmin.end, LAST.sole.tmin.ref]; }
  base(); S.owner = 'CTDOT'; S.sole.on = true; S.sole.bf = 12; S.sole.tMinEnd = 0.5; recalc(); out.tmin.ov = [LAST.sole.tmin.end, LAST.sole.tmin.user];
  S.sole.tMinEnd = 0.25; recalc(); out.tmin.floor = LAST.sole.tmin.end;
  // helper: Cancel changes nothing; Apply fills I-4 with the computed values and the override
  base(); S.ui.tab = 'tab-in'; recalc(); const before = JSON.stringify(S.loads);
  document.getElementById('edmRhOpen').click(); let d = document.getElementById('dlgRh');
  const set = (k, v) => { const el = d.querySelector(`[data-rh="${k}"]`); el.value = v; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
  set('pgMode', 'elev'); set('elB', 102); d.querySelector('[data-rh-act="cancel"]').click();
  out.cancel = JSON.stringify(S.loads) === before && !S.rh.used;
  document.getElementById('edmRhOpen').click(); d = document.getElementById('dlgRh');
  set('L', 100); set('pgMode', 'elev'); set('elA', 100); set('elB', 102); set('dlMode', 'udl'); set('w', 1.2); set('I', 30000); set('dlOv', '0.0042');
  set('cMode', 's32'); set('cam', 1.25); set('llMode', 'moment'); set('M', 1000); set('Ic', 60000);
  const P = edmRhCalc(RHW); out.calc = { pg: P.pg.th, dl: P.dl.th, c: P.c.th, ll: P.ll.th }; out.dlgText = d.innerText;
  d.querySelector('[data-rh-act="apply"]').click();
  out.app = { pg: S.loads.thetaProfile, dl: S.loads.thetaDL, c: S.loads.thetaCamber, ll: S.loads.thetaLL, note: document.getElementById('rhNote').innerText };
  S.loads.thetaCamber = 0.01; recalc(); out.edited = document.getElementById('rhNote').innerText;
  const rj = JSON.stringify(edrModel()); out.rhRep = { topic: rj.includes('Rotation helper: rotations from span data'), ov: rj.includes('override entered in the helper (used)'), ed: rj.includes('edited in panel I-4 after the helper') };
  return out;
}
// </in-page>

const t0 = Date.now(); let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const { b, p, errs } = await openPage(path.join(REPO, 'elastomeric_design_module.html'));
try {
  await p.waitForFunction(() => typeof S === 'object' && LAST && window.katex);
  const r = await p.evaluate(CHECK);
  assert.equal(r.off.bev, false); assert.equal(r.off.items, 0); assert.equal(r.off.asm, false); assert.equal(r.off.sole, false); assert.equal(r.off.anch, false);
  near(r.off.st, 0.02 + 0.003 + 0.005 + 0.01, 1e-12, 'θ_long,st off');
  assert.equal(r.off.title, 'Bearing Assembly Design Module'); assert.match(r.off.doc, /^Bearing Assembly Design Module/); assert.match(r.off.rep, /^Bearing Assembly Design/);
  ok('options off: no new checks, no elevation, θ_long,st = the plain sum; retitled on screen and in the Report');
  const o = r.on;
  near(o.bReq, 0.028, 1e-12, 'β_req'); near(o.beta, 0.028, 1e-12, 'β'); near(o.st, 0.01, 1e-12, 'θ_long,st after the bevel');
  near(o.tThin, 1.248, 1e-9, 't_thin'); near(o.tPad, 1.276, 1e-9, 't at the pad edge');
  near(o.Pu, 196.25, 1e-9, 'P_u'); near(o.sigU, 196.25 / (Math.PI * 64), 1e-9, 'σ_u'); near(o.a, 2, 1e-12, 'a');
  near(o.Mu, o.sigU * 2, 1e-9, 'M_u'); near(o.Mr, 50 * 1.276 ** 2 / 4, 1e-9, 'φM_n'); near(o.Vr, 0.58 * 50 * 1.276, 1e-9, 'φV_n'); near(o.dcM, o.Mu / o.Mr, 1e-12, 'D/C bending');
  near(o.Lw, 17.5, 1e-12, 'L_w'); near(o.rW, 0.6 * 0.8 * 70 * 0.707 * 0.3125, 1e-9, 'r_weld'); near(o.rB, 0.8 * 0.58 * 65 * 0.3125, 1e-9, 'r_base'); near(o.Rr, 2 * 17.5 * o.rW, 1e-9, 'R_r');
  near(o.Heq, 12, 1e-12, 'H_EQ Zone 1'); near(o.vMax, 6, 1e-12, 'V per bolt');
  assert.equal(o.ids, 'soleBev,soleT,solePl,soleM,soleV,weld,weldD,anch');
  ok(`sole plate: β ${o.beta}, t_thin ${o.tThin.toFixed(3)}, bending D/C ${o.dcM.toFixed(3)}, welds R_r ${o.Rr.toFixed(1)} kip; anchors 12 kip → 6 kip per bolt`);
  for (const k of ['data-edas="sole"', 'data-edas="pad"', 'data-edas="flange"', 'data-edas="bolt"', 'data-edas="seat"']) assert.ok(o.svg.includes(k), 'elevation ' + k);
  for (const tag of o.svg.match(/<(line|text|rect|polygon)\b[^>]*>/g)) { const names = [...tag.matchAll(/\s([\w-]+)="/g)].map(m => m[1]); assert.equal(new Set(names).size, names.length, 'duplicate attribute in ' + tag.slice(0, 60)); }
  ok('elevation: seat, pad, bevelled sole plate, flange and anchor bolts drawn; one value per SVG attribute');
  assert.match(o.des, /Sole Plate, Bevel & Weld/); assert.match(o.des, /Anchor Bolt Loads \(summary\)/); assert.match(o.des, /concrete anchorage .* checked separately/); assert.equal(o.ke, 0);
  for (const k of ['fig', 'weld', 'anch', 'sub', 'st']) assert.ok(o.rep[k], 'Report ' + k);
  { const m = r.tmin; assert.deepEqual([m.MassDOT[0], m.MassDOT[1]], [1.5, 0.75]); for (const o of ['CTDOT', 'RIDOT', 'AASHTO']) { assert.equal(m[o][1], 0.75, o + ' thin-end minimum'); assert.equal(m[o][0], 0.3125, o + ' centreline floor'); }
    assert.equal(m.ov[0], 0.5, 'entered minimum replaces ¾ in'); assert.equal(m.ov[1], true, 'entered minimum flagged'); assert.equal(m.floor, 0.3125, '6.7.3 floor'); ok('sole plate minimum: ¾ in thin end for CTDOT / RIDOT / AASHTO, MassDOT 1½ / ¾; entered 0.5 used; 0.25 floored at 0.3125'); }
  ok('Design Checks panels 2.2 / 2.3 worked without KaTeX errors; Report: elevation, sole plate, welds, anchor loads, static rotation after the bevel');
  assert.equal(r.cancel, true);
  near(r.calc.pg, 0.02, 1e-12, 'θ_pg'); near(r.calc.dl, 0.1 * 1200 ** 3 / (24 * 29000 * 30000), 1e-12, 'θ_DL'); near(r.calc.c, 3.2 * 1.25 / 1200, 1e-12, 'θ_c'); near(r.calc.ll, 144 * 1000 * 100 / (3 * 29000 * 60000), 1e-12, 'θ_LL');
  assert.match(r.dlgText, /Override \(blank = use computed\)/);
  near(r.app.pg, 0.02, 1e-6, 'applied θ_pg'); near(r.app.dl, 0.0042, 1e-9, 'applied θ_DL = override'); near(r.app.c, 0.003333, 1e-6, 'applied θ_c'); near(r.app.ll, 0.002759, 1e-6, 'applied θ_LL');
  assert.match(r.app.note, /θDL 0\.0042 \(override\)/); assert.match(r.edited, /edited here to 0\.0100, used/);
  for (const k of ['topic', 'ov', 'ed']) assert.ok(r.rhRep[k], 'Report helper ' + k);
  ok('rotation helper: Cancel changes nothing; Apply fills θ_pg, θ_DL (override), θ_c, θ_LL; later I-4 edits shown as used; Report topic');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`edm-assembly: ${n} groups passed (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
