#!/usr/bin/env node
// EDOW (2026-12-01): Elastomeric Bearing Design Module (elastomeric_design_module.html), the bridge owner selector. Headless Chromium, file://.
// Made-up pad: circular D 13, h_ri 0.375, 4 interior layers, covers 0.25, θ_LL 0.0154, seat slope 0.005.
//   1. An old autosave (no owner field; tolerance 0.03, Method B): opens "as saved" (owner "", the select offers "As saved"), every value kept,
//      θ_s = √(0.005 + 0.0154)² + 0.03 = 0.0504 rad; the tolerance source says "as saved".
//   2. Owner RIDOT (the select): the confirm lists the values that differ from no owner's default (accepted); θ_tol 0.005 (source RIDOT BDM
//      §14.2.2), Method A, limit 5.0, h_s,min 0.0747; θ_s = 0.0254 rad; the check "Layers n = 4 ≤ 10"; the uplift step shows the substitution
//      with 0.0254; the rotation card shows θ_tol and its source; the Report lists the owner and the sources.
//   3. RIDOT with Method B: the RIDOT Method B warning, not a failed check; γ_r,st = 0.375(13/0.375)²(0.0100/5.0) = 0.901 worked with θ_st (EDNB: n = 5).
//   4. θ_tol edited to 0.010, then owner MassDOT: the confirm names the edited value; OK → 0.03; MassDOT defaults.
//   5. New project: owner AASHTO (engineer 2026-12-01). 6. Rectangular: θ_tol once to the resultant for MassDOT (and as-saved 0.03) only.
//   7. MassDOT hints (Part II cover limits, Fig 3.5.7-5) for MassDOT only. 0 console errors.
//   node tests/smoke/edm-owner.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now(); let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const sel = (q, v) => p.evaluate(([q, v]) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [q, v]);
const OLD = { proj: { name: 'Owner test (made up)' }, padType: 'circRein', method: 'B', geom: { D: 13, hri: 0.375, nLayer: 4, cover: 0.25, tSteel: 0.1196, edge: 0.25 },
  loads: { Pdl: 80, Pll: 55, thetaProfile: 0, thetaDL: 0, thetaLL: 0.0154, thetaCamber: 0, thetaTrans: 0, seatSlope: 0.005, deltaS: 0.35, deltaScy: 0, Pmin: 0 },
  tog: { combLimit: 4.75, rotTol: 0.03, thermalFactor: 1.2, hsMin: 0.1196 }, ui: { tab: 'tab-des', collapse: {} } };
const { b, p, errs, dialogs } = await openPage(path.join(REPO, 'elastomeric_design_module.html'), { ls: { edm_v1_autosave: JSON.stringify(OLD) } });
try {
  await p.waitForFunction(() => typeof S === 'object' && LAST && window.katex);
  // 1. old project
  let r = await p.evaluate(() => ({ own: S.owner, sel: document.getElementById('edmOwner').value, opts: [...document.getElementById('edmOwner').options].map(o => o.value), tol: S.tog.rotTol, m: S.method, th: LAST.rot.thTotal,
    src: document.querySelector('[data-src="tog.rotTol"]').textContent, inp: !!document.querySelector('#inputPanel input[data-path="tog.rotTol"]') }));
  assert.equal(r.own, ''); assert.equal(r.sel, ''); assert.deepEqual(r.opts, ['', 'RIDOT', 'MassDOT', 'CTDOT', 'AASHTO']); assert.equal(r.tol, 0.03); assert.equal(r.m, 'B');
  near(r.th, 0.0504, 1e-9, 'θ_s'); assert.match(r.src, /^as saved/); assert.ok(r.inp, 'θ_tol is a labelled number input');
  ok('old project: as saved (no owner), θ_tol 0.03 kept, θ_s 0.0504 rad');
  // 2. RIDOT
  const d0 = dialogs.length;
  await sel('#edmOwner', 'RIDOT'); await p.waitForTimeout(300);
  assert.ok(dialogs.length > d0 && /Bridge owner RIDOT/.test(dialogs.at(-1)) && /θ_tol/.test(dialogs.at(-1)), 'confirm before replacing saved values: ' + dialogs.at(-1));
  await p.evaluate(() => { S.ui.tab = 'tab-des'; renderAll(); }); await p.waitForTimeout(300);
  r = await p.evaluate(() => ({ own: S.owner, tol: S.tog.rotTol, m: S.method, lim: S.tog.combLimit, hs: S.tog.hsMin, th: LAST.rot.thTotal, lay: LAST.dash.find(d => d.id === 'layers'),
    src: document.querySelector('[data-src="tog.rotTol"]').textContent, opts: [...document.getElementById('edmOwner').options].map(o => o.value),
    upl: [...document.querySelectorAll('#tab-des .ktx')].map(k => k.dataset.tex).filter(t => /\\sigma_s \\ge/.test(t)).join(' '),
    th2: [...document.querySelectorAll('#tab-des .ktx')].map(k => k.dataset.tex).filter(t => /\\theta_s = \\sqrt/.test(t)).join(' '),
    upA: LAST.methodA.upliftA, rpt: JSON.stringify(edrModel()) }));
  assert.equal(r.own, 'RIDOT'); assert.equal(r.tol, 0.005); assert.equal(r.m, 'A'); assert.equal(r.lim, 5); assert.equal(r.hs, 0.0747); near(r.th, 0.0254, 1e-9, 'θ_s');
  assert.deepEqual(r.opts, ['RIDOT', 'MassDOT', 'CTDOT', 'AASHTO']); assert.match(r.src, /RIDOT default — RIDOT BDM §14\.2\.2/);
  assert.equal(r.lay.pass, true); assert.match(r.lay.name, /Layers n = 4 ≤ 10 \[RIDOT BDM §14\.4\.2\]/);
  assert.match(r.th2, /0\.0050\+0\.0154\)\^2\+0\.0000\^2\} \+ 0\.005 = 0\.0254/); near(r.upA, 0.75 * 0.2 * (13 / 1.5) * (13 / 0.375) ** 2 * 0.0254 / 4, 1e-9, 'uplift');
  assert.match(r.upl, /\(0\.200\)\(8\.667\)/); assert.match(r.upl, /\\dfrac\{0\.0254\}\{4\}/);
  assert.match(r.rpt, /Bridge owner and owner-driven values/); assert.match(r.rpt, /RIDOT default — RIDOT BDM §14\.2\.2/);
  await p.evaluate(() => { S.ui.tab = 'tab-rot'; renderAll(); });
  assert.match(await p.evaluate(() => document.getElementById('tab-rot').innerText), /Allowance for uncertainties θtol = 0\.005 rad — RIDOT default/);
  ok(`RIDOT: θ_tol 0.005 (RIDOT BDM §14.2.2), Method A, θ_s 0.0254 rad, uplift ${r.upA.toFixed(3)} ksi worked with θ_s; layers check; rotation card and Report`);
  // 3. RIDOT, Method B
  await sel('#inputPanel select[data-path="method"]', 'B'); await p.evaluate(() => { S.ui.tab = 'tab-des'; renderAll(); }); await p.waitForTimeout(300);
  r = await p.evaluate(() => ({ w: LAST.warn.map(x => x.msg).filter(m => /RIDOT: Method A is required/.test(m)).length, fails: LAST.dash.filter(d => d.pass === false).map(d => d.id), gr: LAST.strain.gr_st,
    tex: [...document.querySelectorAll('#tab-des .ktx')].map(k => k.dataset.tex).join(' ') }));
  assert.equal(r.w, 1); near(r.gr, 0.375 * (13 / 0.375) ** 2 * 0.01 / 5, 1e-9, 'γ_r,st'); assert.match(r.tex, /\\theta_\{st\} = .*\+ 0\.005 = 0\.0100/); assert.match(r.tex, /\\dfrac\{0\.0100\}\{5\.0\} = 0\.901/);   // EDNB: n = 4 + ½ + ½ = 5 in Method B
  ok(`RIDOT Method B: warning (not a check; failed: ${r.fails.join(', ') || 'none'}); γ_r,st ${r.gr.toFixed(3)} worked with θ_st = 0.005 + 0.005`);
  // 4. edited value, then MassDOT
  await p.evaluate(() => { const e = document.querySelector('#inputPanel input[data-path="tog.rotTol"]'); e.value = '0.01'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(200);
  assert.match(await p.evaluate(() => document.querySelector('[data-src="tog.rotTol"]').textContent), /^edited \(the RIDOT default is 0\.005/);
  const d1 = dialogs.length; await sel('#edmOwner', 'MassDOT'); await p.waitForTimeout(300);
  assert.ok(dialogs.length === d1 + 1 && /θ_tol \(rad\): 0\.01 → MassDOT 0\.03/.test(dialogs.at(-1)), 'confirm names the edited value: ' + dialogs.at(-1));
  r = await p.evaluate(() => ({ tol: S.tog.rotTol, lim: S.tog.combLimit, m: S.method, hs: S.tog.hsMin }));
  assert.deepEqual(r, { tol: 0.03, lim: 4.75, m: 'B', hs: 0.1196 });
  ok('edited θ_tol 0.010 → MassDOT: asked first (OK), MassDOT defaults 0.03 / 4.75 / Method B / 0.1196');
  // 6. rectangular pad: θ_tol added once to the resultant only for MassDOT (and as-saved projects with θ_tol = 0.03, as before); per axis otherwise
  r = await p.evaluate(() => [['', 0.03], ['', 0.005], ['RIDOT', 0.03], ['AASHTO', 0.03], ['MassDOT', 0.005]].map(([own, tol]) => { S = defaultState(); S.owner = own; S.padType = 'rectRein'; S.method = 'B';
    Object.assign(S.geom, { L: 14, W: 22, hri: 0.375, nLayer: 5, cover: 0.25 }); Object.assign(S.loads, { thetaLL: 0.0154, seatSlope: 0.005, thetaTrans: 0.004 }); S.tog.rotTol = tol; S.tog.combLimit = 5.0;
    const R = computeEDM(); return [R.rot.resL, R.rot.tolW, +R.strain.thSt.toFixed(4), +R.strain.grW_st.toFixed(3)]; }));
  assert.deepEqual(r, [[true, 0, 0.0364, 1.147], [false, 0.005, 0.01, 2.581], [false, 0.03, 0.035, 9.752], [false, 0.03, 0.035, 9.752], [true, 0, 0.0114, 1.147]]);   // EDNB: γ_r,W with n = 5 + ½ + ½ = 6 (Method B)
  ok('rectangular: θ_tol once to the resultant for MassDOT and as-saved 0.03 only; RIDOT / AASHTO 0.03 per axis (θ_st 0.035, γ_r,W 9.752 with n = 6)');
  // 7. owner-aware hints: the cover note (MassDOT Part II limits as a note) and the h_rt citation
  r = await p.evaluate(() => { const o = {}; for (const own of ['AASHTO', 'MassDOT']) { S = defaultState(); S.owner = own; S.method = 'A'; S.ui.tab = 'tab-des'; recalc(); const d = document.getElementById('tab-des').innerText;
    S.ui.tab = 'tab-in'; renderAll(); o[own] = { md: /Dwg\. 14\.1\.3, note 6/.test(d) && /70 %/.test(d) && /0\.375 in/.test(d), aa: /The AASHTO limit is the check \[14\.7\.5\.1/.test(d), fig: /MassDOT Fig 3\.5\.7-5/.test(document.getElementById('tab-in').innerText) }; } return o; });
  assert.deepEqual(r, { AASHTO: { md: false, aa: true, fig: false }, MassDOT: { md: true, aa: false, fig: true } });
  ok('owner-aware: the MassDOT Part II cover limits and Fig 3.5.7-5 for MassDOT only; AASHTO wording otherwise');
  // 5. new project
  r = await p.evaluate(() => { const s = edmNewState(); return { own: s.owner, def: EDM_OWNER_NEW }; });
  assert.equal(r.own, r.def);
  assert.equal(r.own, 'AASHTO'); ok(`new project: owner ${r.own} (engineer 2026-12-01)`);
  assert.deepEqual(errs, [], 'console errors');
  console.log(`edm-owner: ${n} checks OK (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
