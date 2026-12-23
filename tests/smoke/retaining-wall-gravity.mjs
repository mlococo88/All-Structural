#!/usr/bin/env node
// Retaining Wall Designer: mass-concrete gravity wall (GRAV, 2026-12-22). Headless Chromium, file://, pinned libraries.
//  1. parity: a wall with vertical faces and a footing (the cantilever calculation leaves out the soil on a battered back), run through the cantilever calculation (calcAll) and the
//     gravity calculation, gives the same stability results in both code modes (static, water, slope, seismic, collision);
//  2. the page: inputs and tabs of each type, no NaN / undefined, no KaTeX error, the Report, old saves, save and reopen, the error banner;
//  3. switching back to the cantilever wall gives the results of before.
//   node tests/smoke/retaining-wall-gravity.mjs [--shots <dir>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
import { checkStep } from '../step-check.mjs';

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let bad = 0; const check = (ok, m) => { console.log((ok ? '  ok   ' : '  FAIL ') + m); if (!ok) bad++; };
const { b, p, errs } = await openPage(path.join(REPO, 'Retaining Wall Designer.html'), { vw: 1600, vh: 1100, dsf: shots ? 2 : 1 });
await p.waitForTimeout(1500);
await p.evaluate(() => { window.gset = o => { for (const [k, v] of Object.entries(o)) { const e = document.getElementById(k); if (!e) throw new Error('no input ' + k); if (e.type === 'checkbox') e.checked = v; else e.value = v; } syncConditionalUI(); }; window.F0 = snapshotFields(); });

console.log('parity with the cantilever calculation');
const base = { Hs: 10, tf: 24, ts_bot: 48, ts_top: 48, Lt: 1.5, Lh: 1.5, fc: 4000, phi: 32, grav_H: 12, grav_bt: 4, grav_xf: 0, grav_xb: 0, grav_tf: 24, grav_Lt: 1.5, grav_Lh: 1.5, grav_Df: 2, aashto_ep_method: 'rankine' };
const cases = [['static', {}], ['water and slope', { wt_depth: 5, beta: 10 }], ['triangular uplift, passive', { wt_depth: 6, uplift_mode: 'triangular', incl_passive: true }], ['seismic', { kh: 0.12, kv: 0.03, delta_mo: 10, aashto_gamma_eq: 0.5 }], ['dead reaction on top', { col_DL: 2, col_Ldist: 1 }], ['η = 1.05, bearing on rock', { aashto_eta: 1.05, aashto_ecc_limit: 'rock' }], ['at rest', { aashto_ep_cond: 'atrest', grav_ep: 'atrest' }], ['collision and barrier', { aashto_ct_enable: true, bar_enable: true, aashto_ct_eh: 'full' }]];
for (const mode of ['ACI', 'AASHTO']) for (const [nm, o0] of cases) {
  const o = mode === 'AASHTO' && o0.kv ? { ...o0, kv: 0 } : o0;   // GRAVK (2026-12-23): in Extreme Event I the gravity wall takes k_v on the weights too, the cantilever wall in P_AE only (pending RVW-33)
  if (mode === 'ACI' && /rock|rest|collision/.test(nm)) continue;
  const d = await p.evaluate(({ mode, o, base }) => {
    restoreFields(window.F0); gset({ ...base, ...o, design_basis: mode, wall_type: 'cantilever' }); const c = calcAll(getInputs());
    gset({ wall_type: 'gravity' }); const g = window._R; if (g.fatal || c.fatal) return [['fatal ' + JSON.stringify(g.errors || c.errors), 1, 0]];
    if (mode === 'ACI') { const S = g.st, L = [['ΣV', S.svc.V, c.SumV], ['FS overturning', S.FOT, c.FOS_OT], ['FS sliding', S.FSL, c.FOS_SL]];
      if (!o.kh && !o.incl_passive) L.push(['e', S.e, c.e], ['q_max', S.q.max, c.q_max]); if (o.kh) L.push(['ΔP_E', g.base.S.dPE, c.Pe_inc]); return L; }
    const S = g.lr, a = c.aashtoR, L = [['H', S.mn.H, a.H_drive_str], ['R', S.Rs, a.R_slide], ['e', S.e, a.e_A], ['q I', S.qx.q, a.q_ult_A], ['q Ia', S.qi.q, a.q_ult_Ia], ['q_R', S.qR, a.q_R_A]];
    if (o.beta) { L.splice(1, 2, ['R less the 1.50 against 0.90 on P_v (GRAVF)', S.Rs - g.g.a.phi_tau * S.tan * (S.Fn.EHv - 0.9) * g.base.L.find(l => l.id === 'EHv').V, a.R_slide]); L.splice(3, 1); }   // sloping fill: the gravity wall factors the vertical part of the thrust as the horizontal
    if (S.ee1) S.ee1.cs.forEach((k, i) => { const q = a.ee1[i ? 'c2' : 'c1']; L.push(['EE I sliding ' + i, k.dS, q.dcS], ['EE I e ' + i, k.e, q.e], ['EE I bearing ' + i, k.dB, q.dcB]); });
    if (S.ee2) { const q = a.ct.ee2; L.push(['EE II sliding', S.ee2.gS.dS, q.sliding_dcr_ct], ['EE II e', S.ee2.gE.e, q.e_ct], ['EE II q', S.ee2.gB.q.q, q.q_ult_ct]); }
    return L; }, { mode, o, base });
  const off = d.filter(([, x, y]) => !(Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(y)) || (x === Infinity && y === Infinity)));   // RWRU: the resultant off the base is Infinity in both engines (was 999999 in the cantilever's)
  check(!off.length, `${mode} ${nm}: ${d.length} results equal` + (off.length ? ' — ' + JSON.stringify(off) : ''));
}

console.log('the page');
const TABS = ['overview', 'stability', 'stem', 'footing', 'diagram', 'threed', 'drawings', 'report'];
const pages = [['ACI default', {}], ['AASHTO default', { design_basis: 'AASHTO' }], ['ACI everything', { grav_use: 'existing', grav_tens: 'none', grav_loss: 2, beta: 10, wt_depth: 5, q_sur: 100, kh: 0.1, incl_passive: true, col_DL: 2 }],
  ['AASHTO everything', { design_basis: 'AASHTO', grav_loss: 1, wt_depth: 5, q_sur: 100, kh: 0.1, incl_passive: true, aashto_ct_enable: true, bar_enable: true, aashto_ecc_limit: 'rock', heel_basis: 'norelief' }],
  // RVTS: a printed line that rounds these inputs does not give its value
  ['ACI, inputs with decimals', { gamma_s: 122.5, phi: 32.5, gamma_c: 147.5, q_sur: 252.5, beta: 7.5, wt_depth: 5.5, kh: 0.075, qa: 3250.5, grav_H: 11.25, grav_bt: 1.75, grav_xb: 2.25, grav_tf: 19.5, grav_Lt: 1.25, grav_Lh: 0.75 }], ['AASHTO, inputs with decimals', { design_basis: 'AASHTO', gamma_s: 122.5, phi: 32.5, gamma_c: 147.5, q_sur: 252.5, beta: 7.5, wt_depth: 5.5, kh: 0.075, qa: 3250.5, grav_H: 11.25, grav_bt: 1.75, grav_xb: 2.25, grav_tf: 19.5, grav_Lt: 1.25, grav_Lh: 0.75 }],
  ['Coulomb, no footing', { grav_ep: 'coulomb', grav_tf: 0, grav_Lt: 0, grav_Lh: 0, kh: 0.1 }], ['very weak wall', { grav_xb: 0, grav_Lt: 0, grav_Lh: 0, grav_H: 18, grav_tf: 0, grav_tens: 'none' }],
  ['Resultant in front of the toe', { design_basis: 'AASHTO', aashto_base_fric: 'full', aashto_qn_mode: 'estimate', grav_xb: 2 }], ['Coulomb, long toe, no tension', { grav_ep: 'coulomb', grav_delta: 20, grav_Lt: 3, grav_Lh: 0, kh: 0.1, beta: 8, q_sur: 100, grav_tens: 'none' }],
  ['at rest, long heel, water', { grav_ep: 'atrest', grav_Lt: 4, grav_Lh: 5, wt_depth: 4, uplift_mode: 'triangular' }], ['k_v and live reaction', { grav_Lt: 2, grav_Lh: 2, kh: 0.1, kv: 0.1, col_DL: 30, col_LL: 20, col_SL: 5, col_Ldist: 10 }]];
for (const [nm, o] of pages) {
  await p.evaluate(o => { restoreFields(window.F0); gset({ wall_type: 'gravity', ...o }); }, o);
  const out = [], n = await p.evaluate(() => { const c = Object.values(window._R.checks); return [window._R.fatal, c.length, c.filter(x => !x.ok).length]; });
  for (const t of TABS) { await p.click(`.tab-btn[data-tab="${t}"]`); await p.waitForTimeout(120);
    const q = await p.evaluate(t => { const e = document.getElementById('tab-' + t), x = e.innerText; return { len: x.length, nan: /NaN|undefined|\[object|∞/.test(x) ? (x.match(/.{0,40}(NaN|undefined|\[object|∞).{0,20}/s) || ['?'])[0] : '', kx: [...e.querySelectorAll('.katex-error,.rp-bad')].map(q => (q.title || '') + q.textContent).join(' ; '), cant: /cantilever retaining/i.test(x) }; }, t);
    if (q.len < 60 || q.nan || q.kx || q.cant) out.push(t + ' ' + JSON.stringify(q));
    if (shots) await p.screenshot({ path: path.join(shots, `${nm.replace(/\W+/g, '-')}-${t}.png`) }); }
  // GRAVU (2026-12-23): every worked step of the Report computes, with its units, to the value shown
  const st = await p.evaluate(() => RWRP.doc.model.sections.flatMap(s => s.subs.flatMap(q => q.items.filter(i => i.type === 'steps').flatMap(i => i.steps.map(t => ({ at: q.title, id: t.id, sub: t.sub, value: t.value, unit: t.unit, d: t.d }))))));
  const wr = st.map(x => [x, checkStep(x)]).filter(x => x[1]), wd = st.filter(x => x.sub).length;
  check(wd >= 15 && !wr.length, `${nm}: ${wd} substituted lines of the Report give their values, with units` + (wr.length ? ' — ' + wr.slice(0, 4).map(([x, m]) => x.at + ' [' + x.id + '] ' + m).join(' | ') : ''));
  check(!n[0] && !out.length, `${nm}: ${n[1]} checks (${n[2]} fail), every tab and the Report clean` + (out.length ? ' — ' + out.join(' | ') : ''));
}
// GRAVU: the nominal bearing resistance in numbers under its source; the friction choice of the other code is not shown; unstable wording
const hq = await p.evaluate(() => { const o = [], t = () => document.getElementById('hint_qn_val').innerText.replace(/\s+/g, ' ').trim(), sh = id => getComputedStyle(document.getElementById(id)).display !== 'none'; restoreFields(window.F0);
  for (const w of ['gravity', 'cantilever']) { gset({ wall_type: w, design_basis: 'AASHTO', aashto_qn_mode: 'estimate', qa: 2500, aashto_phi_b: 0.45 }); o.push(t()); gset({ aashto_qn_mode: 'manual', aashto_qR: 4500 }); o.push(t(), sh('grp_mu_method')); gset({ design_basis: 'ACI', mu_method: 'custom' }); o.push(sh('grp_mu_method') && sh('grp_mu')); gset({ design_basis: 'AASHTO' }); o.push(sh('grp_mu')); gset({ mu_method: 'twothirds' }); }
  restoreFields(window.F0); gset({ wall_type: 'gravity', design_basis: 'AASHTO', grav_xb: 2, aashto_qn_mode: 'estimate' }); o.push(document.getElementById('rwDash').innerText.replace(/\s+/g, ' ')); return o; });
for (const i of [0, 5]) check(/3 × 2,500 psf = 7,500 psf.*0\.45 × 7,500 psf = 3,375 psf/.test(hq[i]) && /4,500 psf, as entered.*4,500 psf \/ 0\.45 = 10,000 psf/.test(hq[i + 1]) && hq[i + 2] === false && hq[i + 3] === true && hq[i + 4] === false, `${i ? 'cantilever' : 'gravity'}: q_n helper text and the friction choice of its own code: ` + JSON.stringify(hq.slice(i, i + 5)));
check(/unstable: the resultant is \d\.\d\d ft in front of the base/.test(hq[10]) && !/∞/.test(hq[10]), 'resultant in front of the toe: said in words in the check summary');
// GRAVD (2026-12-23): the drawings, the Analysis diagram and the 3D view
const gd = await p.evaluate(async () => { restoreFields(window.F0); gset({ wall_type: 'gravity' }); const r = window._R, go = t => document.querySelector(`.tab-btn[data-tab="${t}"]`).click(), w = ms => new Promise(q => setTimeout(q, ms)), o = {};
  go('drawings'); await w(200); const D = document.getElementById('tab-drawings'); o.sheets = [...D.querySelectorAll('select')].map(e => e.options.length); o.svg = !!D.querySelector('svg'); o.dxf = SharedDxf.validate(rwdwBuild(r, { fill: 'color' }).D.toDXF({ ltscale: 1, insunits: 1 })).ok; o.rebar = /RW-REBAR|bar list|dowel/i.test(D.innerText);
  go('diagram'); await w(200); const G = document.getElementById('tab-diagram'); o.dia = !!G.querySelector('svg') && /base pressure/i.test(G.innerText);
  go('threed'); await w(600); const T = document.getElementById('tab-threed'), sel = T.querySelector('select'); o.combos = sel ? sel.options.length : 0; o.meshes = 0; _3d.scene.traverse(m => { if (m.isMesh) o.meshes++; });
  o.fig = ['overview', 'stability'].every(t => document.querySelector('#tab-' + t + ' svg'));
  gset({ wall_type: 'cantilever' }); go('drawings'); await w(200); o.back = rwdwBuild(window._R, { fill: 'off' }).S.length; gset({ wall_type: 'gravity' }); return o; });
check(gd.sheets.includes(3) && gd.svg && gd.dxf && !gd.rebar && gd.dia && gd.combos >= 1 && gd.meshes > 5 && gd.fig && gd.back > 3, 'drawings, Analysis diagram and 3D view: ' + JSON.stringify(gd));
// GWSCR (2026-12-23): a click on a check summary card scrolls the output panel only: the header and the tabs stay in the window
await p.setViewportSize({ width: 1400, height: 640 });
for (const o of [{ wall_type: 'cantilever' }, { wall_type: 'gravity' }, { wall_type: 'gravity', design_basis: 'AASHTO', wt_depth: 5, aashto_ct_enable: true }]) {
  const q = await p.evaluate(async o => { restoreFields(window.F0); gset(o); const w = ms => new Promise(q => setTimeout(q, ms)), y0 = document.querySelector('.tab-bar').getBoundingClientRect().top, C = [...document.querySelectorAll('#rwDash [data-chk], #rwDash [data-gwgo]')], off = []; let moved = 0;
    for (const c of C) { c.click(); await w(o.wall_type === 'gravity' ? 80 : 60); const y = document.querySelector('.tab-bar').getBoundingClientRect().top; if (Math.abs(y - y0) > 0.5 || document.documentElement.scrollTop || document.documentElement.scrollHeight > innerHeight) off.push(c.textContent.trim().slice(0, 20) + ' ' + y); if (document.querySelector('.tab-panels').scrollTop > 0) moved++; }
    return { n: C.length, off, moved }; }, o);
  check(q.n > 5 && !q.off.length && q.moved > 0, `${o.wall_type} ${o.design_basis || 'ACI'}: ${q.n} summary cards clicked, the tabs stay in place` + (q.off.length ? ' — ' + q.off.join(' | ') : ''));
}
await p.setViewportSize({ width: 1400, height: 1000 });
const vis = await p.evaluate(() => { restoreFields(window.F0); gset({ wall_type: 'gravity' }); const v = s => [...document.querySelectorAll(s)].filter(e => getComputedStyle(e).display !== 'none').map(e => e.dataset.tab || e.id); return { tabs: v('.tab-btn'), pops: v('.main .spPopBtn').length, geom: getComputedStyle(document.getElementById('sec-geom')).display, dash: document.querySelectorAll('#rwDash .rwdCh').length, n: Object.keys(window._R.checks).length }; });
check(vis.tabs.join() === 'overview,stability,stem,footing,diagram,threed,drawings,report,manual' && vis.pops === 9 && vis.geom === 'none' && vis.dash === vis.n, 'tabs, pop-out arrows, inputs and check summary of the gravity wall: ' + JSON.stringify(vis));
const e = await p.evaluate(() => { gset({ grav_H: '' }); const o = { f: window._R.fatal, b: ['overview', 'stability', 'stem', 'footing'].every(t => document.querySelector('#tab-' + t + ' .rwie-box')), m: document.getElementById('grav_H').dataset.rwie }; return o; });
check(e.f && e.b && e.m === 'e', 'blank height: banner on every tab, field marked');
const wl = await p.evaluate(() => { restoreFields(window.F0); gset({ wall_type: 'gravity', col_WL: 2 }); const e = document.getElementById('col_WL'); return window._R.fatal && e.dataset.rwie === 'e' && !e.closest('.canti-only'); });
check(wl, 'wind reaction on top: refused, on a field that is shown');
const sv = await p.evaluate(() => { restoreFields(window.F0); const a = JSON.stringify(snapshotFields()); gset({ wall_type: 'gravity', grav_H: 13 }); const s = snapshotFields(); restoreFields(window.F0); const back = document.getElementById('wall_type').value + document.getElementById('grav_H').value;
  const c = calcAll(getInputs()); restoreFields(s); const re = window._R.gravity && window._R.H; restoreFields(window.F0); return { same: a === JSON.stringify(window.F0), keys: Object.keys(window.F0).filter(k => /^grav_|wall_type/.test(k)), s: [s.wall_type, s.grav_H], back, re, cant: !window._R.gravity && window._R.FOS_OT === c.FOS_OT, stem: document.querySelector('.tab-btn[data-tab="stem"]').textContent }; });
check(sv.same && !sv.keys.length && sv.s.join() === 'gravity,13' && sv.back === 'cantilever10' && sv.re === 13 && sv.cant && /^Stem design/.test(sv.stem), 'saved only when used; an older project opens as a cantilever; a gravity project reopens: ' + JSON.stringify(sv));
await p.evaluate(() => { gset({ wall_type: 'gravity', grav_H: 13 }); }); await p.waitForTimeout(1500);   // autosave, then a results window
const w = await p.context().newPage(); await w.goto(p.url().split(/[?#]/)[0] + '?popout=stem'); await w.waitForTimeout(2500);
const po = await w.evaluate(() => ({ g: !!window._R.gravity, H: window._R.H, t: document.getElementById('tab-stem').classList.contains('active') && /Sections up the wall/i.test(document.getElementById('tab-stem').innerText) })); await w.close();
check(po.g && po.H === 13 && po.t, 'reopened from the autosave in a results window: ' + JSON.stringify(po));
check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
await b.close(); console.log(bad ? `${bad} failure(s)` : 'all ok'); process.exit(bad ? 1 : 0);
