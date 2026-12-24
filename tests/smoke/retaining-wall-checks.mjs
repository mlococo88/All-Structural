#!/usr/bin/env node
// Retaining Wall Designer: required inputs (RWIE, engineer 2026-11-06). Headless Chromium, file://, pinned libraries from tests/libs.
// For each blank or invalid input below:
//   1. there are no results (window._R.fatal) and the check summary, every output tab, the Drawings and the Report show the common
//      banner "Input error: no results" naming the input;
//   2. the field is outlined (data-rwie="e") with its reason under it, and the banner's link focuses that field;
//   3. 0 console / page errors.
// A doubtful value (REVIEW) is marked but does not block the results. A saved autosave holding a blank value opens on the banner
// (no crash). The default project has no banner and no mark.
// RWSC (2026-11-07): the self-consistency panel passes on representative walls, reports MISMATCH on a tampered result, hides on error.
// RWPR (2026-11-07): the Report prints alone, with every section, the overview figures and the input echo; 0 KaTeX errors.
// RWKX (2026-11-07): the tabs' equations are all set by KaTeX, none in error; MathJax is not loaded.
// RWPL (2026-11-07): pile-supported footing (Phase 8c) input errors and results are in CASES and AUD.
// RVWA, RVWB, RVWC (2026-12-23): member design; collision spread, column arm, bearing and railing force; column load cases of the 2026-12-23 review, in AUD.
// Audit items (2026-11-07, table AUD): the new checks of the calculation audit on their check cases (RWS13 stem S1/S3 layout, RWEC ACI eccentricity limit, RWFF front-face T&S, RWSK shear key, RWE1 AASHTO Extreme Event I, RWIB ACI/IBC 0.7E, RWSQ stem seismic, RWCV EE II vertical earth thrust, RWUP ACI uplift split, RWPC partial-contact soil block, ...).
// CASES and AUD run three at a time (2026-12-23): one after another they took 1,440 of the 1,500 s CI gives a smoke, most of it fixed waits. Each case has
// its own browser (openPage) and prints after its last await, so its lines stay together; only the order of the cases varies.
//   node tests/smoke/retaining-wall-checks.mjs [--file <file or git ref>]
import path from 'path';
import { openPage, resolveFile } from '../lib.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) { if (!av[i].startsWith('--')) continue; const k = av[i].slice(2); args[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true; }
const TOOL = 'Retaining Wall Designer.html';
const SRC = resolveFile(args.file || TOOL, TOOL);
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) failures++; };
const pool = (list, fn, n = 3) => { const q = [...list]; return Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };

// [name, inputs to set, field expected marked, 'e' error | 'r' review]
const CASES = [
  ['default project', {}, null],
  ['stem height H_s blank', { Hs: '' }, 'Hs', 'e'],
  ['stem height H_s negative', { Hs: -3 }, 'Hs', 'e'],
  ['footing thickness t_f blank', { tf: '' }, 'tf', 'e'],
  ['stem cover beyond the stem thickness', { cov_stem: 20 }, 'cov_stem', 'e'],
  ["f'c blank", { fc: '' }, 'fc', 'e'],
  ['friction angle φ = 95°', { phi: 95 }, 'phi', 'e'],
  ['allowable bearing q_a blank', { qa: '' }, 'qa', 'e'],
  ['column loads with distribution length blank', { col_DL: 20, col_Ldist: '' }, 'col_Ldist', 'e'],
  ['bar override #12', { ovr_bar_s1: 12 }, 'ovr_bar_s1', 'e'],
  ['backfill β ≥ φ (the analysis\' own check)', { beta: 35 }, 'beta', 'e'],
  ['AASHTO: manual q_R blank', { design_basis: 'AASHTO', aashto_qn_mode: 'manual', aashto_qR: '' }, 'aashto_qR', 'e'],
  ['AASHTO: variable height high < low', { design_basis: 'AASHTO', vh_enable: true, vh_hlo: 10, vh_hhi: 6 }, 'vh_hhi', 'e'],
  ['AASHTO: collision joint spacing blank', { design_basis: 'AASHTO', aashto_ct_enable: true, aashto_ct_tl: 'manual', aashto_ct_ljoint: '' }, 'aashto_ct_ljoint', 'e'],
  ['REVIEW: β < 0', { beta: -5 }, 'beta', 'r'],
  ['RWPL pile row outside the footing', { fnd_type: 'pile', pile_x2: 20 }, 'pile_x2', 'e'],
  ['RWPL two pile rows at the same x', { fnd_type: 'pile', pile_x2: 1.5 }, 'pile_x2', 'e'],
  ['RWPL embedment + clear ≥ t_f', { fnd_type: 'pile', pile_embed: 16 }, 'pile_embed', 'e'],
  ['RWTE pile t_f 8 in ≤ embedment + clear + 2 (was a throw)', { fnd_type: 'pile', tf: 8 }, 'pile_embed', 'e'],
  ['RWTE pile t_f 17 in = embedment 12 + clear 3 + 2 (d_p ≤ 0)', { fnd_type: 'pile', tf: 17 }, 'pile_embed', 'e'],
  ['RWPL AASHTO φ_c > 1', { fnd_type: 'pile', design_basis: 'AASHTO', pile_phic: 1.2 }, 'pile_phic', 'e'],
  ['RWHP stem projection leaves < 1 ft retained (H_s 12, h_p 11.5)', { h_proj: 11.5 }, 'h_proj', 'e'],
  ['RWHP stem projection negative', { h_proj: -1 }, 'h_proj', 'e'],
  ['RWHP variable height: h_p beyond the low end (H_low 8, h_p 7.5)', { vh_enable: true, vh_hlo: 8, vh_hhi: 16, h_proj: 7.5 }, 'h_proj', 'e'],
];
const TABS = ['overview', 'stability', 'stem', 'footing', 'rebar', 'diagram', 'threed', 'drawings', 'report'];

async function run(name, set, id, kind, ls) {
  const { b, p, errs } = await openPage(SRC.file, ls ? { ls } : {});
  await p.waitForTimeout(2500);
  const o = await p.evaluate(async ({ set, TABS }) => {
    for (const [k, v] of Object.entries(set)) { const el = document.getElementById(k); if (!el) return { missing: k }; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true })); }
    if (Object.keys(set).length) { if (typeof syncConditionalUI === 'function') syncConditionalUI(); onInputChange(); }
    await new Promise(r => setTimeout(r, 600));
    const banner = sel => { const e = document.querySelector(sel + ' .rwie-box'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; };
    const tabs = {};
    for (const t of TABS) { document.querySelector(`.tab-btn[data-tab="${t}"]`).click(); await new Promise(r => setTimeout(r, t === 'report' ? 2500 : 300)); tabs[t] = banner('#tab-' + t); }
    const marks = [...document.querySelectorAll('[data-rwie]')].map(e => [e.id, e.dataset.rwie]);
    const msg = [...document.querySelectorAll('.rwie-msg')].map(e => e.textContent).join(' / ');
    const dash = banner('#rwDash');
    let focused = '';
    const a = document.querySelector('#rwDash .rwie-go'); if (a) { a.click(); await new Promise(r => setTimeout(r, 300)); focused = document.activeElement ? document.activeElement.id : ''; }
    return { fatal: !!(window._R && window._R.fatal), dash, tabs, marks, msg, focused };
  }, { set, TABS });
  await b.close();
  console.log(name);
  if (o.missing) { check(false, 'input not found: ' + o.missing); return; }
  if (!id) {
    check(!o.fatal && !o.dash && TABS.every(t => !o.tabs[t]) && !o.marks.length, 'results shown, no banner, no mark');
  } else if (kind === 'r') {
    check(!o.fatal && !o.dash, 'REVIEW does not block the results');
    check(o.marks.some(m => m[0] === id && m[1] === 'r') && /REVIEW/.test(o.msg), `${id} marked REVIEW: ${o.msg.slice(0, 120)}`);
  } else {
    check(o.fatal, 'no results (window._R.fatal)');
    check(/Input error: no results/.test(o.dash), 'check summary banner: ' + o.dash.slice(0, 140));
    const miss = TABS.filter(t => !/Input error: no results/.test(o.tabs[t]));
    check(!miss.length, 'banner on every output tab' + (miss.length ? ' — missing on ' + miss.join(', ') : ''));
    check(o.marks.some(m => m[0] === id && m[1] === 'e'), `${id} outlined with its reason: ${o.msg.slice(0, 120)}`);
    check(o.focused === id, `the banner link focuses ${id} (focused: ${o.focused || 'none'})`);
  }
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
}
console.log(`retaining-wall-checks: ${SRC.label}`);
await pool(CASES, ([name, set, id, kind]) => run(name, set, id, kind));
// a saved autosave holding blank values (an older project saved with an invalid value) opens on the banner
{
  const { b, p } = await openPage(SRC.file); await p.waitForTimeout(2500);
  const ls = await p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  await b.close();
  const k = Object.keys(ls).find(x => /^retaincalcpro\.autosave/.test(x));
  if (!k) check(false, 'no autosave key found');
  else {
    const o = JSON.parse(ls[k]); let n = 0; const walk = x => { if (x && typeof x === 'object') for (const kk in x) { if (kk === 'Hs' || kk === 'fc') { x[kk] = ''; n++; } else walk(x[kk]); } }; walk(o);
    check(n > 0, `autosave ${k}: H_s and f'c set blank (${n})`);
    await run('saved autosave with H_s blank', {}, 'Hs', 'e', { [k]: JSON.stringify(o) });
  }
}
// RWSC: the self-consistency panel (independent recomputations) passes on representative walls, says MISMATCH and opens when a
// shown value is made inconsistent, and is empty while an input is in error
const SC = [['ACI default', {}], ['ACI water + seismic + column + surcharge + β + key', { Hs: 16, wt_depth: 6, incl_hydro: true, incl_passive: true, kh: 0.15, col_DL: 20, col_LL: 10, col_Ldist: 1, q_sur: 250, beta: 10, use_shear_key: true }],
  ['ACI triangular bearing', { Hs: 18, Lt: 1, Lh: 6 }], ['AASHTO barrier + collision + variable height', { design_basis: 'AASHTO', vh_enable: true, bar_enable: true, aashto_ct_enable: true }],
  ['AASHTO rock + water + η 1.05', { design_basis: 'AASHTO', aashto_ecc_limit: 'rock', wt_depth: 6, incl_hydro: true, aashto_eta: 1.05 }]];
for (const [name, set] of SC) {
  const { b, p, errs } = await openPage(SRC.file); await p.waitForTimeout(2500);
  const o = await p.evaluate(async set => {
    for (const [k, v] of Object.entries(set)) { const el = document.getElementById(k); if (el.type === 'checkbox') el.checked = !!v; else el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true })); }
    if (typeof syncConditionalUI === 'function') syncConditionalUI(); onInputChange(); await new Promise(r => setTimeout(r, 500));
    const sum = () => { const e = document.querySelector('#rwSelf summary'); return e ? e.innerText : ''; };
    const ok = sum(), n = rwSelfChecks(window._R).length;
    const R = Object.assign({}, window._R, { SumV: window._R.SumV + 100 }); rwSelfRender(R);
    const ng = sum(), open = !!document.querySelector('#rwSelf details[open]');
    rwSelfRender(window._R);
    document.getElementById('fc').value = ''; onInputChange(); const gone = !document.querySelector('#rwSelf details');
    return { ok, n, ng, open, gone };
  }, set);
  await b.close();
  console.log('self-consistency: ' + name);
  check(/all \d+ passed/.test(o.ok) && o.n >= 10, o.ok + ` (${o.n} checks)`);
  check(/MISMATCH/.test(o.ng) && o.open, 'ΣV made inconsistent: ' + o.ng + (o.open ? ' (opened)' : ''));
  check(o.gone, 'no panel while an input is in error');
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
}
// RWPR (2026-11-07): the Report in print (Print report, window.print stubbed, print media, page.pdf): the report alone, every section,
// the overview figures, the input echo with the Project tab dates, 0 KaTeX errors, a multi-page PDF; the page comes back after printing
for (const [name, set] of [['ACI, water + column + seismic', { proj_name: 'Main St Wall', proj_date: '2026-11-06', proj_chkdate: '2026-11-07', Hs: 14, wt_depth: 6, incl_hydro: true, col_DL: 20, col_LL: 10, kh: 0.1, ovr_bar_s1: 6, ovr_spc_s1: 8 }],
  ['AASHTO, barrier + collision + variable height + key', { design_basis: 'AASHTO', bar_enable: true, aashto_ct_enable: true, vh_enable: true, use_shear_key: true }]]) {
  const { b, p, errs } = await openPage(SRC.file); await p.waitForTimeout(2500);
  await p.evaluate(async set => {
    for (const [k, v] of Object.entries(set)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = !!v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }
    if (typeof syncConditionalUI === 'function') syncConditionalUI(); onInputChange();
    document.querySelector('.tab-btn[data-tab="report"]').click(); await new Promise(r => setTimeout(r, 6000));
    window.__printed = 0; window.print = () => { window.__printed++; };
  }, set);
  await p.click('[data-rpact="print"]'); await p.waitForFunction(() => window.__printed > 0);
  await p.emulateMedia({ media: 'print' }); await p.waitForTimeout(1000);
  const o = await p.evaluate(() => { const box = document.getElementById('rp-print'), vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0, t = box ? box.innerText : '';
    return { box: vis(box), app: vis(document.getElementById('app')), kerr: box ? box.querySelectorAll('.katex-error').length : -1, t,
      img3d: !!(box && box.querySelector('img[alt="3D model of the wall"]')), svgs: box ? box.querySelectorAll('figure svg').length : 0 }; });
  const pdf = await p.pdf({ format: 'Letter', preferCSSPageSize: true }), pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  const back = await p.evaluate(() => !document.body.classList.contains('rp-printing'));
  await b.close();
  console.log('print: ' + name);
  check(o.box && !o.app, 'the report alone on the page');
  const secs = ['DESIGN SUMMARY', 'OVERVIEW OF THE WALL', 'INPUT PARAMETERS', 'STABILITY', 'STEM DESIGN', 'FOOTING DESIGN', 'REINFORCEMENT SCHEDULE', 'ASSUMPTIONS AND WARNINGS', 'REFERENCES', 'APPENDIX: FIGURES OF THE RESULT TABS'];
  const miss = secs.filter(x => !o.t.toUpperCase().includes(x));
  check(!miss.length, 'every section printed' + (miss.length ? ' — missing ' + miss.join(', ') : ''));
  check(o.img3d && o.svgs >= 5, `overview 3D image and ${o.svgs} drawn figures`);
  check(/Checked date/.test(o.t) && /Bar overrides/.test(o.t), 'input echo: Project dates and bar overrides');
  if (set.proj_date) check(o.t.includes('2026-11-06') && o.t.includes('S1 #6 @ 8'), 'input echo values: date 2026-11-06, S1 #6 @ 8 in');
  check(o.kerr === 0, `0 KaTeX errors (${o.kerr})`);
  check(pages >= 15, `${pages} printed pages`);
  check(back, 'the page comes back after printing');
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
}
// RWKX (2026-11-07): the result tabs' worked steps are set by KaTeX (MathJax removed): every equation typeset, none in error or red
// (an unsupported command), no $$ left, and MathJax not loaded
for (const [name, set] of [['ACI water + seismic + key + passive', { Hs: 14, wt_depth: 6, incl_hydro: true, kh: 0.15, beta: 8, use_shear_key: true, incl_passive: true }],
  ['AASHTO collision + interface shear + Coulomb + LS', { design_basis: 'AASHTO', bar_enable: true, aashto_ct_enable: true, yl_enable: true, aashto_ish_enable: true, aashto_ep_method: 'coulomb', aashto_ll_surcharge: true }]]) {
  const { b, p, errs } = await openPage(SRC.file); await p.waitForTimeout(2500);
  const o = await p.evaluate(async set => {
    for (const [k, v] of Object.entries(set)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = !!v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }
    if (typeof syncConditionalUI === 'function') syncConditionalUI(); onInputChange();
    const out = { mj: !!window.MathJax || !!document.querySelector('script[src*="mathjax"]'), tabs: {} };
    for (const t of ['stability', 'stem', 'footing']) {
      document.querySelector(`.tab-btn[data-tab="${t}"]`).click(); await new Promise(r => setTimeout(r, 900));
      const P = document.getElementById('tab-' + t);
      out.tabs[t] = { eq: P.querySelectorAll('.eq-math').length, kx: P.querySelectorAll('.eq-math .katex-display').length, err: P.querySelectorAll('.katex-error').length,
        red: [...P.querySelectorAll('.katex')].filter(k => /cc0000/i.test(k.innerHTML)).length, left: (P.innerText.match(/\$\$/g) || []).length };
    }
    return out;
  }, set);
  await b.close();
  console.log('KaTeX: ' + name);
  check(!o.mj, 'MathJax not loaded');
  for (const [t, x] of Object.entries(o.tabs)) check(x.eq > 10 && x.kx === x.eq && !x.err && !x.red && !x.left, `${t}: ${x.kx} of ${x.eq} equations by KaTeX, ${x.err} errors, ${x.red} red, ${x.left} $$ left`);
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
}
// Audit items (2026-11-07): the new checks, their values on the decisions' check cases, their rows on the dashboard, tab and Report.
// [name, inputs, [[JS expression on R (window._R) / T (tab texts) / P (Report text), label]]]
// RVWG: in the page, the traces and layout that a chart function gives to Plotly: GR(f)[element id] = { t, l }
const GR = '(f => { const G = {}, o = Plotly.react, g = document.getElementById; Plotly.react = (e, t, l) => { G[e.id] = { t, l }; }; document.getElementById = i => /^plt-/.test(i) ? { id: i, clientWidth: 1000 } : g.call(document, i); try { f(R); } finally { Plotly.react = o; document.getElementById = g; } return G; })';
const AUD = [
  ['RWS13 ACI default: S3–S1 lap 14.8 in, S1 ends 7.23 ft above the joint', {}, [
    ['R.checks.stemS3Lap.ok && R.checks.stemMAlong.ok', 'both new checks pass'], ['Math.abs(R.s13_lst - 14.80) < 0.01', 'ℓst = 14.8 in'],
    ['Math.abs(R.z_s1_end - 7.233) < 0.01 && !R.s1_full', 'S1 ends 7.23 ft'], ['R.z_cutoff === undefined', 'no alternate-bar cut-off'],
    ['/Mid Step 3 — S3–S1 Lap/i.test(T.stem) && !/Alternate-bar cutoff/i.test(T.stem)', 'Stem tab: Mid Step 3, no cut-off step'],
    ['/Stem S3–S1 lap/.test(T.overview) && /Stem moment along the height/.test(T.overview)', 'dashboard rows'], ['/Mid Step 3 — S3–S1 lap/.test(P)', 'Report: Mid Step 3']]],
  ['RWS13 AASHTO default: S3 #3 / S1 #5, ℓst = max(14.78, 12.0)', { design_basis: 'AASHTO' }, [
    ['R.s13_diff && R.s13_big === "S1" && Math.abs(R.s13_lst - 14.78) < 0.01', 'ℓst = ℓd(#5) = 14.78 in'], ['Math.abs(R.s1_ext - 13.42) < 0.01', 'extension max(d, 15d_b, L/20) = 13.42 in (d at z_req; S3 #3 @ 8 with the T&S floor, RVWA)'],
    ['R.checks.stemS3Lap.ok && R.checks.stemMAlong.ok', 'both new checks pass']]],
  ['RWEC ACI default: middle third by default, e −0.22 ft, D/C 0.105', {}, [
    ['document.getElementById("aci_ecc_limit").value === "b6" && R.checks.ecc && R.checks.ecc.ok', 'select b6, check passes'], ['Math.abs(Math.abs(R.e) / R.ecc_lim_aci - 0.105) < 0.001', 'D/C 0.105'],
    ['/Eccentricity/.test(T.overview) && /Eccentricity limit e ≤ B\\/6 \\(middle third, full contact\\): the engineer/i.test(T.stability)', 'dashboard row and Stability Step 6'], ['/Eccentricity limit \\(service\\)/.test(P) && /Eccentricity limit e ≤ B\\/6/.test(P)', 'Report input echo and Step 6']]],
  ['RWEC ACI variant L_t 2, L_h 3, t_f 24, key 36 in, passive: e 1.366 > B/6 → FAIL 1.26', { Lt: 2, Lh: 3, tf: 24, use_shear_key: true, dk: 36, incl_passive: true, qa: 4000 }, [
    ['!R.checks.ecc.ok && Math.abs(Math.abs(R.e) / R.ecc_lim_aci - 1.261) < 0.001', 'FAIL, D/C 1.261']]],
  ['RWEC same variant with B/4: PASS 0.84', { Lt: 2, Lh: 3, tf: 24, use_shear_key: true, dk: 36, incl_passive: true, qa: 4000, aci_ecc_limit: 'b4' }, [
    ['R.checks.ecc.ok && Math.abs(Math.abs(R.e) / R.ecc_lim_aci - 0.841) < 0.001', 'PASS, D/C 0.841']]],
  ['RWEC an autosave saved before the option opens with "No eccentricity limit" (old behaviour)', {}, [
    ['document.getElementById("aci_ecc_limit").value === "none" && !R.checks.ecc && R.ecc_lim_aci === null', 'set to none, no ecc check row'], ['/saved before the option existed/.test(T.stability)', 'the notice on Stability Step 6']], { strip: ['aci_ecc_limit'] }],
  ['RWFF AASHTO default: S4 front-face verticals 0.1733 in²/ft, #3@7', { design_basis: 'AASHTO' }, [
    ['Math.abs(R.As_ff_stem - 0.1733) < 0.0001 && R.sel_ff.bar.num === 3 && R.sel_ff.spacing === 7 && R.checks.tsFF.ok', 'S4 #3@7 ≥ 0.1733'],
    ['/Stem front face T&S \\(S4\\)/i.test(T.overview) && /S4 \\(front-face vertical/i.test(T.stem)', 'dashboard row and Stem Step 6'], ['/Bar selection S4/.test(P)', 'Report Step 6']]],
  ['RWFF AASHTO f_y 80 ksi: Eq. 5.10.6-1 with f_y = 75 ksi (S2, S4, F3 0.1387 / 0.1393)', { design_basis: 'AASHTO', fy: 80000 }, [
    ['R.fy_TS === 75 && Math.abs(R.As_temp_stem - 0.1387) < 0.0001 && Math.abs(R.As_ff_stem - 0.1387) < 0.0001 && Math.abs(R.As_ftg_long - 0.1393) < 0.0001', 'capped f_y']]],
  ['RWFF ACI: no S4, note only', {}, [['R.sel_ff === null && !R.checks.tsFF && /no vertical bars are required/i.test(T.stem)', 'note on Stem Step 6']]],
  ['RWSK ACI 12-in key, passive on: plain concrete, D/C 0.167 / 0.190', { use_shear_key: true, dk: 12, incl_passive: true }, [
    ['R.keyR.plain && Math.abs(R.keyR.Mu - 528) < 0.5 && Math.abs(R.keyR.phiMn_pl - 3162) < 1 && Math.abs(R.keyR.phiVn_pl - 6072) < 1 && R.checks.keyFlex.ok && R.checks.keyShear.ok && !R.checks.keyDev', 'plain: M_u 528 ≤ φM_n 3162, V_u 1152 ≤ φV_n 6072'],
    ['/Shear Key — Structural Design/i.test(T.footing) && /Key flexure/.test(T.overview)', 'Footing card and dashboard row'], ['/Shear key \\(bk = 12\\.0 in/.test(P) && /Passive pressure at the top of the key/.test(P)', 'Report sub']]],
  ['RWSK ACI 36-in key: M_u 6480 > 3162 → reinforced K1 #4@9', { use_shear_key: true, dk: 36, incl_passive: true }, [
    ['!R.keyR.plain && R.keyR.rf.sel.bar.num === 4 && R.keyR.rf.sel.spacing === 9 && R.checks.keyFlex.ok && R.checks.keyShear.ok && R.checks.keyDev.ok', 'K1 #4@9, flexure, shear and development OK']]],
  ['RWSK AASHTO 12-in key: reinforced, K1 hooked both ends', { design_basis: 'AASHTO', use_shear_key: true, dk: 12, incl_passive: true }, [
    ['!R.keyR.plain && R.keyR.rf.hook_bot && R.checks.keyDev.ok && Math.abs(R.keyR.Mu - 495) < 0.5', 'M_u 495, K1 #3@18 hooked at the key bottom']]],
  ['RWSK key with passive off: no sliding credit note, key still designed; key width b_k 18 in', { use_shear_key: true, dk: 12, key_bk: 18 }, [
    ['R.keyR.no_credit && R.keyR.bk === 18 && /gives no sliding credit/.test(T.stability) && /gives no sliding credit/.test(T.footing)', 'notes on Stability and Footing'],
    ['getComputedStyle(document.getElementById("hint_key_pp")).display !== "none"', 'note under the key input']]],
  ['RWSK walls without a key: no key rows', {}, [['R.keyR === null && !R.checks.keyFlex', 'no key design']]],
  ['RWE1 AASHTO k_h 0.10: Extreme Event I sliding 0.856 / 0.879, e 0.284 / 0.411, q 1390 / 1420', { design_basis: 'AASHTO', kh: 0.10 }, [
    ['Math.abs(R.aashtoR.ee1.c1.dcS - 0.856) < 0.001 && Math.abs(R.aashtoR.ee1.c2.dcS - 0.879) < 0.001 && Math.abs(R.aashtoR.ee1.c1.e - 0.284) < 0.001 && Math.abs(R.aashtoR.ee1.c2.q - 1420) < 1', 'both cases'],
    ['R.checks.eeSliding.ok && R.checks.eeEcc.ok && R.checks.eeBearing.ok && !R.warnings.some(w => /not evaluated/.test(w))', 'checks pass, no "not evaluated" warning'],
    ['/Step 7a — Extreme Event I/i.test(T.stability) && /Earthquake: sliding/.test(T.overview) && /Step 7a — Extreme Event I/.test(P)', 'Stability card, dashboard, Report']]],
  ['RWE1 AASHTO k_h 0.20: sliding 1.153 FAIL', { design_basis: 'AASHTO', kh: 0.20 }, [['!R.checks.eeSliding.ok && Math.abs(R.aashtoR.ee1.sliding_dcr - 1.153) < 0.001', 'FAIL, DCR 1.153']]],
  ['RWIB ACI k_h 0.10: static FS 7.54 / 1.656 (≥ 1.5), with 0.7E 6.09 / 1.462 → 4.475 / 1.141 (≥ 1.1; RVIR)', { kh: 0.10 }, [
    ['Math.abs(R.FOS_OT - 7.54) < 0.005 && Math.abs(R.FOS_SL - 1.656) < 0.001 && Math.abs(R.FOS_OT_E - 4.475) < 0.001 && Math.abs(R.FOS_SL_E - 1.141) < 0.001', 'static and 0.7E factors of safety'],
    ['R.checks.sliding.ok && R.checks.slidingE.ok && R.checks.otE.ok', 'all pass (sliding failed before: 1.392 < 1.5)'],
    ['/With earthquake: 0\\.7E, E = ΔPE \\+ PIR, FOS ≥ 1\\.1/.test(T.stability) && /Sliding \\(0\\.7E\\)/.test(T.overview) && /IBC 2018 §1807\\.2\\.3 Exception/.test(P) && !/IBC 2021/.test(P + T.stability)', 'tab, dashboard, Report; IBC 2018 cited']]],
  ['RWSQ ACI k_h 0.10: stem M_u 18432 → 22365 (U = 1.2D + 1.0E + 1.6H governs); RVIR: + 225(5.6) = 23625', { kh: 0.10 }, [
    ['Math.abs(R.Mu_stem_eq - 23625) < 1 && R.stem_eq_governs && Math.abs(R.Mu_stem_lbft - 23625) < 1', 'M_u 23625, seismic governs'],
    ['/Seismic combination U = 1\\.2D \\+ 1\\.0E \\+ 1\\.6H/.test(T.stem) && /Seismic combination U = 1\\.2D/.test(P)', 'Stem Step 1 and Report']]],
  ['RWSQ AASHTO k_h 0.10: stem Extreme Event I 14335 < Strength I 32274', { design_basis: 'AASHTO', kh: 0.10 }, [
    ['Math.abs(R.Mu_stem_eq - 14335) < 1 && !R.stem_eq_governs && Math.abs(R.Mu_stem_lbft - 32274) < 1', 'EE I computed, does not govern'],
    ['/Extreme Event I at the stem base/.test(T.stem)', 'Stem Step 1']]],
  ['RWCV AASHTO collision, β 10° Rankine, MassDOT γ_EH = 0: P_a,V drops from the EE II resisting load (V 18166 → 17347)', { design_basis: 'AASHTO', beta: 10, aashto_ep_method: 'rankine', aashto_ct_enable: true, aashto_ct_eh: 'zero' }, [
    ['Math.abs(R.aashtoR.ct.ee2.V_ct_min - 17347) < 1 && Math.abs(R.aashtoR.ct.ee2.sliding_dcr_ct - 0.256) < 0.001', 'V 17347, sliding DCR 0.256']]],
  ['RWCV same with γ_EH "full": unchanged (V 18166)', { design_basis: 'AASHTO', beta: 10, aashto_ep_method: 'rankine', aashto_ct_enable: true, aashto_ct_eh: 'full' }, [
    ['Math.abs(R.aashtoR.ct.ee2.V_ct_min - 18166) < 1', 'V 18166']]],
  ['RWCV AASHTO collision, Coulomb δ 20°, MassDOT: V 17694 → 16583, sliding 0.232, e −0.257; Step 7b M_r worked', { design_basis: 'AASHTO', aashto_delta: 20, aashto_ct_enable: true, aashto_ct_eh: 'zero' }, [
    ['Math.abs(R.aashtoR.ct.ee2.V_ct_min - 16583) < 1 && Math.abs(R.aashtoR.ct.ee2.sliding_dcr_ct - 0.232) < 0.001 && Math.abs(R.aashtoR.ct.ee2.e_ct + 0.257) < 0.001', 'V 16583, DCR 0.232, e −0.257'],
    ['/Resisting moment about the toe/.test(T.stability)', 'Stability Step 7b M_r']]],
  ['RWUP ACI water 2 ft below the top, triangular uplift: uplift split (toe γ_U 1.6, heel 0.9): toe M_u 9250 → 12344, heel 28267 → 27772', { wt_mode: 'depth', wt_depth: 2, uplift_mode: 'triangular' }, [
    ['Math.abs(R.Mu_toe_net - 12344.3) < 1 && R.toe_min_governs && Math.abs(R.Mu_heel_net - 27772.1) < 1 && R.tcG_up && R.tcG_up.sp.kind === "toe"', 'toe 12344 (0.9D + 1.6H), heel 27772'],
    ['/Soil reaction without the water/.test(T.footing) && /Moment of the soil reaction about the stem face/.test(T.footing) && /split out/.test(T.footing)', 'Footing Heel / Toe Step 1–2 worked'], ['/Soil reaction without the water/.test(P)', 'Report']]],
  ['RWUP ACI water 6 ft (uniform): heel 19032; RVD4: toe 7325 → (1945.8 − 315)(4.5) + (1977.9 − 1945.8)(3) = 7435 with U = 1.4D', { wt_mode: 'depth', wt_depth: 6 }, [
    ['Math.abs(R.Mu_toe_net - 7434.8) < 1 && R.toe_col.key === "u14" && Math.abs(R.Mu_heel_net - 19032) < 1 && R.upS', 'toe 7435, heel 19032']]],
  ['RWUP ACI no water: no split', {}, [['R.upS === null && !/Soil reaction without the water/.test(T.footing)', 'no split']]],
  ['RWUP AASHTO with water: no split', { design_basis: 'AASHTO', wt_mode: 'depth', wt_depth: 6 }, [['R.upS === null', 'no split']]],
  ['RWPL ACI default wall on 2 pile rows (x 1.5 / 11.0 ft, s 6 ft): P 47.45 / 52.04 kip (D + H + L), 32.62 / 27.08 (0.6D + H)', { fnd_type: 'pile' }, [
    ['Math.abs(R.pile.g.N - 1 / 3) < 1e-12 && Math.abs(R.pile.g.xbar - 6.25) < 1e-9 && Math.abs(R.pile.g.I - 7.520833) < 1e-5', 'N, x̄, I'],
    ['Math.abs(R.pile.comb[0].L.rows[0].P - 47.455) < 0.001 && Math.abs(R.pile.comb[0].L.rows[1].P - 52.040) < 0.001 && Math.abs(R.pile.comb[1].L.rows[0].P - 32.617) < 0.001', 'pile loads'],
    ['Math.abs(R.pile.govH.L.rows[0].h - 10.935) < 0.001 && !R.checks.pileLat.ok && R.checks.pileComp.ok && R.checks.pileUplift.ok', 'H/N 10.94 > H_a 8 (placeholder) FAIL; compression, uplift pass'],
    ['!R.checks.ot && !R.checks.sliding && !R.checks.bearing && !R.checks.ecc', 'soil checks replaced'],
    ['/Pile Step 2 — Pile Reactions and Checks/i.test(T.piles) && /Largest pile load \\(row/i.test(T.piles) && !/Largest pile load \\(row/i.test(T.stability) && /Pile-Supported Footing — Summary/i.test(T.stability) && /Not applicable: pile-supported footing/i.test(T.stability) && /Pile Compression/i.test(T.overview) && /Pile Step 2 — Pile reactions and checks/.test(P)', 'Piles tab cards (RWPT: moved from Stability), Stability summary and N/A notes, dashboard, Report']]],
  ['RWPL AASHTO default wall on 2 pile rows: Strength I max 83.60 / 77.66 kip, φ_cR_n 195', { fnd_type: 'pile', design_basis: 'AASHTO' }, [
    ['Math.abs(R.pile.comb[0].L.rows[0].P - 83.604) < 0.001 && Math.abs(R.pile.comb[0].L.rows[1].P - 77.664) < 0.001 && Math.abs(R.pile.govC.cap.c - 195) < 1e-9', 'Strength I max'],
    ['R.checks.pileSpacing.ok && R.checks.pileEdge.ok && R.checks.pileEmbed.ok && !R.checks.eeSliding && !R.warnings.some(w => /^AASHTO bearing/.test(w))', 'detailing checks (Art. 10.7.1.2), no soil notes']]],
  ['RWPL 8d ACI t_f 36 in on piles: toe M_u 17521.6 (q 12896 at 1.5 ft; RVD4: 1.4D gives q = 27153(11 − 5.957)/9.5 = 14414, M_u = 14414(1.5) − 1.4(450)(4.5) = 18786), heel M_up 44434.6 (U = 0.9D + 1.6H), punching 77.38 ≤ 403.0 kip', { fnd_type: 'pile', tf: 36 }, [
    ['Math.abs(R.pileFtg.cmax.rows[0].q - 12896.05) < 0.1 && Math.abs(R.Mu_toe_net - 18785.72) < 0.1 && R.toe_col.key === "u14" && Math.abs(R.Vu_toe - 12523.82) < 0.1 && Math.abs(R.d_toe - 32.625) < 1e-9 && R.cov_bot === 3 && R.cov_ph === 15 && R.checks.crackToe.ok && R.checks.toeShear.ok', 'toe from the pile row; RWPB: bottom bars at c_c (d 32.625), crack and shear pass'],
    ['R.heel_min_governs && Math.abs(R.Mu_heel_up - 44434.60) < 0.1 && Math.abs(R.Mu_heel_net - 9997.40) < 0.1', 'heel'],
    ['Math.abs(R.pilePunch.dp - 20.25) < 1e-9 && Math.abs(R.pilePunch.rows[0].bo - 129) < 1e-9 && Math.abs(R.pilePunch.rows[0].phiVc - 403012.3) < 1 && R.checks.pilePunch.ok && R.checks.pileCapD.ok', 'punching, cap depth'],
    ['/Pile Cap — Punching around the Piles/i.test(T.footing) && /Worked in: pile reactions/i.test(T.footing) && /Pile cap — punching around the piles/.test(P)', 'Footing tab and Report']]],
  ['RWPL 8d AASHTO t_f 36 in on piles: punching φV_n = 0.90(0.126)√f\'c b_o d_v', { fnd_type: 'pile', tf: 36, design_basis: 'AASHTO' }, [
    ['R.pilePunch && Math.abs(R.pilePunch.rows[0].phiVc - 0.9 * 0.126 * Math.sqrt(4) * R.pilePunch.rows[0].bo * R.pilePunch.dvp * 1000) < 1 && !R.checks.pileCapD', 'AASHTO two-way shear; no ACI cap-depth row']]],
  ['RWPL spread footing unchanged: no pile results', {}, [['!R.pile && !(\'pile\' in R) && R.checks.bearing && R.checks.ot', 'spread footing checks, no pile field in the results']]],
  ['RWPC ACI L_t 2, L_h 3, t_f 24 (no water, e_u > B/6): soil block 3x̄ — toe 57755 → 13589, heel 5151 → 9396; RVD4: heel with 1.4D 2436(4.5) − 1217.3(1.062²)/6 = 10733', { Lt: 2, Lh: 3, tf: 24 }, [
    ['Math.abs(R.Mu_toe_net - 13589.1) < 1 && Math.abs(R.Mu_heel_net - 10733.2) < 1 && R.heel_col.key === "u14" && R.tcG_up && R.tcG_up.sp.g === 0 && R.tcG_up.sp.kind === "toe"', 'toe 13589, heel 10733'],
    ['/its resultant lies outside the kern/.test(T.footing) && /resultant outside the kern: triangular distribution/.test(T.stability)', 'Footing Step 1 and Stability Step 7']]],
  ['RWPC AASHTO Rankine β 20° (Strength Ia beyond the kern): heel 36600 → 44966; RVWA: + 0.90(2340.5)(8) = 16852 → 61818, #7 @ 7', { design_basis: 'AASHTO', beta: 20, aashto_ep_method: 'rankine' }, [
    ['Math.abs(R.Mu_heel_net - 61817.8) < 1 && R.sel_heel.label === \'#7 @ 7" o.c.\'', 'heel 61818, #7 @ 7']]],
  ['RWPC default (full contact): no block', {}, [['R.hcG_up === null && (R.tcG_up === null || R.tcG_up.sp.kind === "full") && Math.abs(R.Mu_toe_net - 6678.6) < 1 && Math.abs(R.Mu_heel_net - 15533) < 1', 'full contact, no triangular block; RVD4: toe 6572 → 6679']]],
  ['RW2H5 AASHTO default + collision TL-4: EE II bearing φ_b 0.8 (Art. 11.5.8): q_R 9000 → 7200, D/C 0.171 → 0.213; sliding φ 1.0', { design_basis: 'AASHTO', aashto_ct_enable: true }, [
    ['Math.abs(R.aashtoR.ct.ee2.q_R_ct - 7200) < 0.5 && R.aashtoR.ct.ee2.phi_b_ct === 0.8 && R.aashtoR.ct.ee2.phi_ct === 1 && Math.abs(R.aashtoR.ct.ee2.q_ult_ct / R.aashtoR.ct.ee2.q_R_ct - 0.213) < 0.001', 'q_R 7200, D/C 0.213'],
    ['/φb = 0\\.80 bearing/.test(T.stability) && /φb qn = 0\\.80 × 9\\.00 = 7\\.20 ksf/.test(P)', 'Stability Step 7b and Report']]],
  ['RW2H4 AASHTO default η = 1.05 (Art. 1.3.2.1): stem M_u 32274 → 33888, V_u 7160; sliding 1.486 → 1.560 (1/η on the minimum loads)', { design_basis: 'AASHTO', aashto_eta: 1.05 }, [
    ['Math.abs(R.Mu_stem_lbft - 33887.7) < 0.5 && Math.abs(R.Vu_stem - 7160.0) < 0.5 && Math.abs(R.aashtoR.sliding_dcr - 1.5599) < 0.0005 && Math.abs(R.aashtoR.V_resist_min - 15310.7) < 0.5', 'stem and sliding'],
    ['R.heel_min_governs && Math.abs(R.Md_heel - 52560 / 1.05) < 0.5 && Math.abs(R.wu_toe_down - 0.9 * 150 * 1.5 / 1.05) < 1e-6', 'heel Ia and toe self-weight × 1/η'],
    ['/Load modifier η on the Strength I demand/.test(T.stem) && /Load modifier η on the Strength I demand/.test(P) && /1\\/η/.test(T.stability)', 'Stem Step 1, Report, Stability Step 4'],
    ['/all \\d+ passed/.test(document.getElementById("rwSelf").innerText)', 'self-consistency panel passes']]],
  ['RW2H4 AASHTO default η = 1.00 unchanged', { design_basis: 'AASHTO' }, [
    ['Math.abs(R.Mu_stem_lbft - 32274) < 0.5 && Math.abs(R.aashtoR.sliding_dcr - 1.41488) < 0.0001 && Math.abs(R.Mu_heel_net - 27579.9) < 0.5 && !/Load modifier η on the Strength I/.test(T.stem)', 'unchanged']]],
  ['RW2H1 ACI default k_h 0.02: bearing and e for the static case and the 1.0E case; static governs: q 1346 (e −0.030) → 1466 psf, e −0.219', { kh: 0.02 }, [
    ['R.brgAlt && R.brgAlt.gov === "static" && Math.abs(R.q_max - 1466.0) < 0.5 && Math.abs(R.e + 0.2189) < 0.0005 && Math.abs(R.brgAlt.q_max - 1345.8) < 0.5 && Math.abs(R.brgAlt.e + 0.0301) < 0.0005', 'static governs'],
    ['/Earthquake included/.test(T.stability) && /static case \\(governs/.test(T.stability)', 'Stability Step 6'], ['/static case \\(governs/.test(P)', 'Report Step 6'],
    ['/all \\d+ passed/.test(document.getElementById("rwSelf").innerText)', 'self-consistency panel passes']]],
  ['RW2H1 ACI without seismic: one case, unchanged', {}, [['R.brgAlt === null && Math.abs(R.q_max - 1466.0) < 0.5 && !/Earthquake included/.test(T.stability)', 'unchanged']]],
  ['RW2H2 ACI variant β 15°, q_s 250, water, key, k_h 0.20: ΔP_E on H′ = 15.778 ft: 2880 → 3934 lb/ft; M_o,E 3934.2(9.4665) = 37243, RVIR + 3644.8(6.8397) = 62173; FS_OT,E 1.374; FS_SL,E = 6596.8/(8075.7 + 1750.2 (RVKC) + 0.7[3934.2(1.1992) + 3644.8]) = 0.421', { beta: 15, q_sur: 250, wt_depth: 6, use_shear_key: true, dk: 18, incl_passive: true, kh: 0.2 }, [
    ['Math.abs(R.Pae - 9937.3) < 0.5 && Math.abs(R.Pe_inc - 3934.2) < 0.5 && Math.abs(R.Mo_dPE - 37243.4) < 1 && Math.abs(R.Mo_seis - 62172.9) < 1 && Math.abs(R.FOS_OT_E - 1.3744) < 0.0005 && Math.abs(R.FOS_SL_E - 0.4207) < 0.0005', 'ΔP_E, M_o,E, FS'],
    ['Math.abs(R.Mu_stem_eq - 52738.2) < 1', 'stem seismic M_u: ΔP_E,s = ΔP_E(H_s/H′)², + 0.2(2250)(5.6)'],
    ['/0\\.6H′/.test(T.stability) && /P_AE − P_a,MO|P_\\{AE\\} \\\\minus P_\\{a,MO\\}|PAE−Pa,MO/.test(P + T.stability)', 'Stability and Report at H′']]],
  ['RW2H2 ACI k_h 0.10 level backfill: ΔP_E unchanged', { kh: 0.1 }, [['Math.abs(R.Pe_inc - 691.33) < 0.05 && Math.abs(R.Mo_dPE - 5599.7) < 0.1', 'unchanged']]],
  ['RW2H3 ACI on piles, t_f 36, water 6 ft: piles take V − γ_U U, uplift on the heel (0.9): heel M_u 15633 → 19992; toe (total routing) 19128, RVD4 with 1.4D: q = 27825(11 − 5.7045)/9.5 = 15510, M_u = 15510(1.5) − 2835 = 20430', { fnd_type: 'pile', tf: 36, wt_depth: 6 }, [
    ['Math.abs(R.Mu_heel_up - 36167.6) < 1 && Math.abs(R.Mu_heel_net - 19992.4) < 1 && R.heelPile.water && R.heelPile.water.g === 0.9 && !R.toePile.water && Math.abs(R.Mu_toe_net - 20430.2) < 1 && R.toe_col.key === "u14" && Math.abs(R.heelPile.water.M - 16174.1) < 0.5', 'heel M_up 36168 (piles + water 16174), M_u 19992'],
    ['/Water uplift on the heel underside/.test(T.footing) && /Water uplift on the heel underside/.test(P) && /Factored pile-row reactions behind the back face/.test(P)', 'Footing tab and Report (heel pile steps now in the Report)']]],
  ['RW2H3 AASHTO on piles, water 6 ft: heel M_u 24996 → 29840 (γ_WA 1.0)', { design_basis: 'AASHTO', fnd_type: 'pile', tf: 36, wt_depth: 6 }, [
    ['Math.abs(R.Mu_heel_net - 29840.1) < 1 && R.heelPile.water.g === 1', 'heel M_u 29840']]],
  ['RW2M2 AASHTO default: heel / toe crack control from the Service I base reaction: heel M_s 64704 → 15496, toe 6298 → 6100; no spurious f_ss warning', { design_basis: 'AASHTO' }, [
    ['Math.abs(R.aashtoR.serv.M_serv_heel - 15496.5) < 1 && Math.abs(R.aashtoR.serv.M_serv_toe - 6099.7) < 1 && R.aashtoR.serv.heel.crack.fss_ok && !R.warnings.some(w => /Heel service steel stress/.test(w))', 'Service I moments, f_ss ≤ 0.6f_y, no warning'],
    ['/Service I heel and toe moments \\(all γ = 1\\.0\\)/.test(T.stability) && /Service I heel and toe moments \\(all γ = 1\\.0\\)/.test(P)', 'Stability Step 9 and Report']]],
  ['RW2M3 ACI on piles, water 2 ft: a pile in tension → Pile–Cap Tension FAIL with T and the embedment; no uplift → no row', { fnd_type: 'pile', tf: 36, wt_depth: 2 }, [
    ['R.checks.pileCapT && !R.checks.pileCapT.ok && /T=10\\.4k, embed 12\\.0/.test(R.checks.pileCapT.val) && R.warnings.some(w => /^Pile uplift: P_min/.test(w))', 'FAIL row and warning'],
    ['/Pile–cap tension \\(not designed\\): FAIL/.test(T.piles) && /Pile–cap tension connection for T = /.test(P) && /Notes on the Piles tab/.test(P)', 'Piles tab Pile Step 2 and Report (RWPT: the note follows the card)']]],
  ['RW2M3 piles without uplift: no tension row', { fnd_type: 'pile', tf: 36 }, [['!R.checks.pileCapT', 'no row']]],
  ['RW2M1 AASHTO default k_h 0.20 + collision: heel / toe checked for EE I and EE II (φ = 1.0): heel 22994 ≤ M_n 33.4 k, toe 7.46 k', { design_basis: 'AASHTO', kh: 0.2, aashto_ct_enable: true }, [
    ['R.eeFtg && R.checks.heelEE.ok && R.checks.toeEE.ok && Math.abs(R.eeFtg.gH.Mh - 22993.5) < 1 && Math.abs(R.eeFtg.gT.Mt - 7460) < 5 && R.eeFtg.cases.length === 4', 'governing EE I case 2; duplicate min rows merged'],
    ['/Heel and Toe — Extreme Event I \\/ II Check/i.test(T.footing) && /Heel and toe: Extreme Event I \\/ II check/.test(P)', 'Footing card and Report']]],
  ['RW2M1 ACI and AASHTO without EE: no row', { design_basis: 'AASHTO' }, [['!R.eeFtg && !R.checks.heelEE', 'no row']]],
  ['RW2L1 ACI t_f 8 in, cover 3 in: footing d = 4.75 < 6 in → FAIL (ACI 318-19 §13.3.1.2); pile cap depth cites §13.4.6.1', { tf: 8, cov_ftg: 3 }, [
    ['R.checks.ftgDepth && !R.checks.ftgDepth.ok && /d=4\\.75<6/.test(R.checks.ftgDepth.val)', 'FAIL d 4.75']]],
  ['RW2L1 pile cap depth citation', { fnd_type: 'pile', tf: 36 }, [['/§13\\.4\\.6\\.1/.test(R.checks.pileCapD.ref) && !R.checks.ftgDepth', '§13.4.6.1; no shallow-footing row on piles']]],
  ['RW2L2 AASHTO Rebar tab: AASHTO labels, S1D and K1 in the schedule, S1D with ℓdh', { design_basis: 'AASHTO', use_shear_key: true, dk: 12, incl_passive: true }, [
    ['/AASHTO LRFD 10th Ed\\. · f.c = 4000 psi/.test(T.rebar) && /S1D\\s+Stem dowel/.test(T.rebar) && /K1\\s+Shear key/.test(T.rebar) && /AASHTO §5\\.10\\.6/.test(T.rebar) && !/ACI §24\\.4\\.3/.test(T.rebar) && /S1D dowel hook/.test(T.rebar)', 'labels and schedule']]],
  ['RW2L5 AASHTO H_s 3 ft, t_bot 18 in: stem shear by the general procedure (3d_v rule is for footings only)', { design_basis: 'AASHTO', Hs: 3, ts_bot: 18, ts_top: 12 }, [
    ['/General procedure/.test(R.shearStem.method) && /β = 2\\.0/.test(R.shearToe.method)', 'stem general, toe β = 2']]],
  ['RW2L6 ACI option: λ_s = 1 for the heel and toe (§13.2.6.2); default off', { aci_ftg_nolams: true }, [
    ['R.shearToe.lam_s === 1 && R.shearHeel.lam_s === 1 && R.shearStem.lam_s < 1 && Math.abs(R.Vc_toe - 11752.3) < 1', 'λ_s = 1 on footing only']]],
  ['RW2L6 default: λ_s applied', {}, [['R.shearToe.lam_s < 1 && Math.abs(R.Vc_toe - 10564.5) < 1', 'λ_s 0.899']]],
  ['RW2L7 AASHTO piles k_h 0.20 (γ_EQ 0): one EE I row per case', { design_basis: 'AASHTO', fnd_type: 'pile', tf: 36, kh: 0.2 }, [['R.pile.comb.filter(c => /^ee1_/.test(c.key)).length === 2', 'two EE I rows']]],
  ['RW2L4 / RW2L8 ACI default: S3 crack control and joint shear friction', {}, [
    ['R.checks.crackStemT.ok && Math.abs(R.sfJ.phiVn - 10800) < 1 && R.checks.ishAci.ok', 'S3 s_max, φV_n 10800 ≥ 4608'], ['/Shear friction at the stem–footing construction joint/.test(T.stem)', 'Stem tab Step 4']]],
  ['RW2L4 AASHTO default: S3 crack control at mid-height', { design_basis: 'AASHTO' }, [['R.checks.crackStemT && R.checks.crackStemT.ok && R.aashtoR.serv.M_serv_stemT > 0', 'S3 row']]],
  // RWHP (2026-11-07): stem projection above the retained grade h_p — hand checks (fixlog RWHP) on the default walls, h_p = 3 ft (H_ret = 10.5 ft)
  ['RWHP ACI default h_p 0: as before (FS_OT 7.540, FS_SL 1.656, q_max 1466, M_u 18432)', {}, [
    ['R.h_p === 0 && R.H_ret === R.H && Math.abs(R.FOS_OT - 7.5399) < 1e-4 && Math.abs(R.FOS_SL - 1.6558) < 1e-4 && Math.abs(R.q_max - 1465.99) < 0.01 && Math.abs(R.Mu_stem_lbft - 18432) < 0.01', 'unchanged'],
    ['!/H_ret|H_\{ret\}|Retained height/.test(T.stability + T.stem + P)', 'no retained-height step at h_p = 0']]],
  ['RWHP ACI default h_p 3 ft: P_a 2205, M_o 7717.5, FS_OT 12.853, FS_SL 2.262, q_max 1320.3, M_u,stem 7776', { h_proj: 3 }, [
    ['Math.abs(R.H_ret - 10.5) < 1e-9 && Math.abs(R.Pa_tri - 2205) < 1e-6 && Math.abs(R.Mo - 7717.5) < 1e-6 && Math.abs(R.Wsoil - 8640) < 1e-6 && Math.abs(R.Wstem - 2250) < 1e-6', 'P_a on H_ret; W_soil on H_s − h_p; W_stem full'],
    ['Math.abs(R.FOS_OT - 12.8530) < 1e-4 && Math.abs(R.FOS_SL - 2.2618) < 1e-4 && Math.abs(R.q_max - 1320.26) < 0.01 && Math.abs(R.Mu_stem_lbft - 7776) < 1e-6 && Math.abs(R.Vu_stem - 2592) < 1e-6 && Math.abs(R.Mu_stemT_lbft - 288) < 1e-6', 'FS_OT, FS_SL, q_max, stem M_u / V_u, S3 M_u 288'],
    ['/Hret = 10\\.500 ft/.test(T.stability) && /Retained height/.test(T.stability) && /Retained height on the stem/.test(T.stem) && /Retained height/.test(P) && /Stem projection above the retained grade/.test(P)', 'worked H_ret (Stability, Stem, Report)'],
    ['rwSelfChecks(R).every(c => c.ok)', 'self-consistency panel passes']]],
  ['RWHP AASHTO default h_p 0: as before (sliding 1.415, e 1.428, q 2212)', { design_basis: 'AASHTO' }, [
    ['Math.abs(R.aashtoR.sliding_dcr - 1.41488) < 1e-4 && Math.abs(R.aashtoR.e_A - 1.42815) < 1e-4 && Math.abs(R.aashtoR.q_ult_A - 2212.17) < 0.01 && Math.abs(R.heq - 2.975) < 1e-9 && Math.abs(R.Mu_stem_lbft - 32274) < 0.01', 'unchanged']]],
  ['RWHP AASHTO default h_p 3 ft: h_eq 3.425 on H_ret 10.5, P_LS 1438.5, sliding 1.213, e 0.807, q 1994.3, M_u,stem 17000', { design_basis: 'AASHTO', h_proj: 3 }, [
    ['Math.abs(R.heq - 3.425) < 1e-9 && Math.abs(R.aashtoR.P_LS - 1438.5) < 1e-6 && Math.abs(R.aashtoR.ls_half - 5.25) < 1e-9 && Math.abs(R.aashtoR.P_EH - 2205) < 1e-6', 'Table 3.11.6.4.1-2 on H_ret, H_ret/2 rule'],
    ['Math.abs(R.aashtoR.H_drive_str - 5824.875) < 1e-6 && Math.abs(R.aashtoR.sliding_dcr - 1.21275) < 1e-4 && Math.abs(R.aashtoR.e_A - 0.80714) < 1e-4 && Math.abs(R.aashtoR.q_ult_A - 1994.27) < 0.01 && Math.abs(R.Mu_stem_lbft - 16999.875) < 1e-6', 'sliding, eccentricity, bearing, stem M_u'],
    ['/Retained height/.test(T.stability) && /Retained height on the stem/.test(T.stem)', 'worked H_ret']]],
  ['RWHP water, seismic, slope, collision and piles at h_p 3 ft: no NaN, self-checks pass', { design_basis: 'AASHTO', h_proj: 3, wt_depth: 6, kh: 0.15, beta: 10, aashto_ct_enable: true, q_sur: 200 }, [
    ['isFinite(R.Mu_stem_lbft) && isFinite(R.aashtoR.ee1.c1.e) && Math.abs(R.wt_r - 3) < 1e-9 && Math.abs(R.hw - 7.5) < 1e-9 && Math.abs(R.Hp - (10.5 + (8 + 1.5 - R.t_g / 12) * Math.tan(10 * Math.PI / 180))) < 1e-9', 'wt_r = d_WT − h_p, h_w = H_ret − wt_r, H′ from the grade'],
    ['rwSelfChecks(R).every(c => c.ok)', 'self-consistency panel passes']]],
  ['RWHP ACI piles h_p 3 ft: pile loads from the corrected lateral loads', { fnd_type: 'pile', h_proj: 3 }, [
    ['R.pile && !R.pile.err && Math.abs(R.Fh - 2205) < 1e-6 && rwSelfChecks(R).every(c => c.ok)', 'F_h 2205 to the piles']]],
  // RWHP part 2 (graphics): the grade drawn h_p below the stem top, the projection dimensioned; nothing new at h_p = 0
  ['RWHP graphics h_p 0: no grade / h_p marks', {}, [
    ['!/hp=|h_p=/.test(buildOverviewSVG(R) + buildCrossSection(R) + buildElevationSVG(R)) && !/RETAINED GRADE/.test(rwdwBuild(R).D.toDXF({ ltscale: 1, insunits: 1 }))', 'as before']]],
  ['RWHP graphics ACI h_p 3 ft, water, slope, surcharge: grade and h_p on the section, overview, elevation, DXF', { h_proj: 3, wt_depth: 6, beta: 10, q_sur: 200 }, [
    ['/hp=3\\.00/.test(buildOverviewSVG(R)) && /hp=3\\.00/.test(buildCrossSection(R))', 'h_p dimensioned (overview, analysis section)'],
    ['(d => /RETAINED GRADE/.test(d) && /Hp = /.test(d) && SharedDxf.validate(d).ok !== false)(rwdwBuild(R).D.toDXF({ ltscale: 1, insunits: 1 }))', 'DXF: retained grade and H_P dimension'],
    ['/Retained height H/.test(T.overview) && /Stem projection above retained grade/.test(T.overview)', 'Overview geometry rows']]],
  ['RWHP graphics AASHTO h_p 3 ft + collision: elevation and 3D build', { design_basis: 'AASHTO', h_proj: 3, aashto_ct_enable: true }, [
    ['/RETAINED GRADE \\(BEHIND\\)/.test(buildElevationSVG(R)) && /h_?p ?= ?3\\.00/.test(buildElevationSVG(R).replace(/<\\/?tspan[^>]*>/g, "")) && rw3Cases(R).find(c => c.key === "EV").items[0].y === R.H_ret', 'grade on the elevation; soil load arrow on the grade (3D)']]],
  ['RWHP an autosave without h_proj opens with h_p = 0', {}, [['document.getElementById("h_proj").value === "0" && R.h_p === 0', 'h_p = 0']], { strip: ['h_proj'] }],
  ['RWEC AASHTO unchanged by the ACI select', { design_basis: 'AASHTO', aci_ecc_limit: 'b6' }, [['R.ecc_lim_aci === null && /e=1\\.43/.test(R.checks.ecc.val)', 'AASHTO e check as before']]],
  // RWHL (engineer 2026-12-08, replaces RWHK λrc = 1.0): AASHTO 10th Art. 5.10.8.2.4a, every hook's ℓd takes λrc of Eq. 5.10.8.2.1c-2
  // at the HOOK's location, c_b = min(c + db/2, s/2), βt = ktr = 0, 0.3 ≤ λrc ≤ 1.0; Art. 5.10.8.2.4b: no 20 % reduction.
  // Before (RWHK): λrc 1.0 → S1D ℓdh 34.74 in (D/C 2.316); #8 @ 12: 55.48 in (D/C 3.699).
  ['RWHL AASHTO default #5 @ 7: S1D hook c_b 3.3125 (footing cover 3), λrc 0.189 → 0.30, ℓdh 12.17 ≤ 15.0 in, D/C 0.812 PASS', { design_basis: 'AASHTO' }, [
    ['R.sel_stem.bar.num === 5 && R.sel_stem.spacing === 7 && R.ldhA_stem.cover === 3 && Math.abs(R.ldhA_stem.cb - 3.3125) < 1e-12 && Math.abs(R.ldhA_stem.lam_rc_raw - 0.188679) < 1e-6 && R.ldhA_stem.lam_rc === 0.3', 'c_b = min(3 + 0.3125, 7/2) = 3.3125, λrc = 0.189 → 0.30'],
    ['Math.abs(R.ldhA_stem.Fh - 3.5547) < 1e-4 && Math.abs(R.ldhA_stem.ldb - 32.2437) < 1e-4 && Math.abs(R.ldhA_stem.ld - 9.6731) < 1e-4', 'F_h 3.555 kip, ℓ_db 32.24, ℓ_d = 32.24(0.30) = 9.67 in'],
    ['Math.abs(R.ldh_stem - 12.1731) < 1e-4 && R.ldh_avail === 15 && R.hook_ok && R.checks.stemHook.ok && Math.abs(R.ldh_stem / R.ldh_avail - 0.8115) < 1e-4', 'ℓ_dh = 9.67 + 2.1875 + 0.3125 = 12.17 in ≤ 15.0 in, PASS, D/C 0.812'],
    ['Math.abs(R.ldA_stem.lam_rc - 0.3) < 1e-12 && Math.abs(R.ld_stem - 14.7839) < 1e-4 && Math.abs(R.lst_stem - 19.2191) < 1e-4', 'straight ℓ_d (stem cover, λ_rc 0.30) 14.78 in and lap ℓ_st 19.22 in unchanged'],
    ['/Stem S1D hook basis/.test(T.stem) && /taken at the hook.s location, on the bottom mat of the footing/.test(T.stem) && /20 % reduction of ℓdh is not taken/.test(T.stem) && /not at a discontinuous end/.test(T.stem) && !/λrc = 1\.0: no cover/.test(T.stem)', 'Stem Step 5: hook worked with c_b and λrc; basis note (Art. 5.10.8.2.4b)'],
    ['/Stem S1D hook basis/.test(P) && /Splitting cover at the hook/.test(P) && /Reinforcement confinement factor at the hook/.test(P) && !/λ_rc = 1\.0 in the hook/.test(P)', 'Report Step 5: c_b and λ_rc at the hook, basis note']]],
  ['RWHL AASHTO #8 @ 12: S1D hook c_b 3.5 (was the stem cover 2.5), λrc 0.286 → 0.30, ℓdh 19.44 > 15.0 in, D/C 1.296', { design_basis: 'AASHTO', ovr_bar_s1: 8, ovr_spc_s1: 12 }, [
    ['R.sel_stem.bar.num === 8 && R.sel_stem.spacing === 12 && Math.abs(R.ldA_stem.cb - 2.5) < 1e-12 && Math.abs(R.ldA_stem.lam_rc - 0.4) < 1e-12 && Math.abs(R.ld_stem - 31.5391) < 1e-4', 'straight: c_b 2.5 (stem cover), λ_rc 0.40, ℓ_d 31.54 in (unchanged)'],
    ['Math.abs(R.ldhA_stem.cb - 3.5) < 1e-12 && R.ldhA_stem.lam_rc === 0.3 && Math.abs(R.ldhA_stem.R - 3.5) < 1e-12 && Math.abs(R.ldhA_stem.Fh - 9.1) < 1e-9 && Math.abs(R.ldhA_stem.ldb - 51.4790) < 1e-4 && Math.abs(R.ldhA_stem.ld - 15.4437) < 1e-4 && Math.abs(R.ldh_stem - 19.4437) < 1e-4', 'hook: c_b = min(3.5, 6) = 3.5, λ_rc 0.30, ℓ_d 15.44, ℓ_dh 19.44 in'],
    ['!R.checks.stemHook.ok && Math.abs(R.ldh_stem / R.ldh_avail - 1.2962) < 1e-4', 'FAIL, D/C 1.296']]],
  ['RWHL AASHTO footing cover 1.5 in: S1D c_b 1.8125, λrc 0.345 (above the floor), ℓdh 13.62 ≤ 16.5 in', { design_basis: 'AASHTO', cov_ftg: 1.5 }, [
    ['R.sel_stem.bar.num === 5 && R.sel_stem.spacing === 7 && Math.abs(R.ldhA_stem.cb - 1.8125) < 1e-12 && Math.abs(R.ldhA_stem.lam_rc - 0.344828) < 1e-6 && Math.abs(R.ldhA_stem.ld - 11.1185) < 1e-4 && Math.abs(R.ldh_stem - 13.6185) < 1e-4 && R.ldh_avail === 16.5 && R.hook_ok', 'λ_rc = 0.625/1.8125 = 0.345, ℓ_d 11.12, ℓ_dh 13.62 in']]],
  ['RWHL AASHTO toe hook + key + cover 1.5 in: F2 and K1 hooks worked at their location, low-cover tie notes', { design_basis: 'AASHTO', toe_hook: true, use_shear_key: true, incl_passive: true, cov_ftg: 1.5 }, [
    ['(H => H.discEnd && H.tie_cov && H.cover === 1.5 && Math.abs(H.cb - Math.min(1.5 + H.db / 2, R.sel_toe.spacing / 2)) < 1e-12 && Math.abs(H.lam_rc - Math.min(1, Math.max(0.3, H.db / H.cb))) < 1e-12 && Math.abs(R.ldh_toe - Math.max(H.ldb * H.lam_rc + H.R + H.db / 2, 8 * H.db, 6)) < 1e-9)(R.ldhA_toe)', 'F2: c_b at the toe end, λ_rc, ℓ_dh; discontinuous end, cover < 2.5 in'],
    ['(q => q && q.ldhA && !q.ldhA.discEnd && Math.abs(q.ldhA.cb - Math.min(1.5 + q.sel.bar.db / 2, q.sel.spacing / 2)) < 1e-12 && Math.abs(q.ldh - q.ldhA.ldh) < 1e-12)(R.keyR.rf)', 'K1: c_b in the footing, ℓ_dh'],
    ['/Toe F2 hook basis/.test(T.footing) && /enclose the hooks in ties or stirrups/.test(T.footing) && /Shear key K1 hook basis/.test(T.footing)', 'Footing tab: F2 and K1 hooks worked, notes'],
    ['/Toe F2 hook basis/.test(P) && /Shear key K1 hook basis/.test(P)', 'Report: F2 and K1 notes']]],
  ['RWHL ACI #8 @ 12: hook unchanged (Eq. 25.4.3.1 has no λrc), ℓdh 23.92 in', { ovr_bar_s1: 8, ovr_spc_s1: 12 }, [
    ['R.ldhA_stem === null && Math.abs(R.ldh_stem - 23.9183) < 1e-4 && !/hook basis/.test(T.stem)', 'ACI ℓ_dh 23.92 in, no AASHTO note']]],
  ['RWHL ACI toe hook + key: ACI hooks unchanged, no AASHTO notes', { toe_hook: true, use_shear_key: true, incl_passive: true }, [
    ['R.ldhA_toe === null && !/hook basis/.test(T.footing) && isFinite(R.ldh_toe)', 'ACI F2 hook, no note']]],
  // RVWA (2026-12-23): member design. P_a,V on the heel; φ and f_s from the strain; each limit state with its own φ; Art. 5.10.6 on the main bars; γ3 by grade
  ['RVWA ACI β 26.565°: P_a,V on the heel, 80919 + 1.2(15795) + 5809(9) − 99561: M_u 21304 → 52593, V_u 3113 → 6381', { Hs: 12, tf: 18, ts_bot: 18, ts_top: 12, Lt: 3.5, Lh: 9, phi: 34, beta: 26.565, qa: 4000, mu_method: 'custom', custom_mu: 0.55 }, [
    ['Math.abs(R.Pv_heel - 1.6 * 3630.62) < 0.1 && Math.abs(R.Mu_heel_net - 52593.3) < 1 && Math.abs(R.Vu_heel - 6380.9) < 1', 'M_u 52593, V_u 6381'], ['R.sel_heel.bar.num === 6 && R.sel_heel.spacing === 6 && R.checks.heelFlex.ok', '#6 @ 6 (was #4 @ 6, D/C 2.02 on it)'],
    ['/Factored vertical component of the active thrust/.test(T.footing) && /Vertical thrust on the heel/.test(T.footing)', 'Footing tab: worked and noted'], ['/Factored vertical component of the active thrust/.test(P)', 'Report']]],
  ['RVWA AASHTO β 26.565° Rankine: heel M_u 18023 → 48723; Service I 0 → 32007', { design_basis: 'AASHTO', Hs: 12, tf: 18, ts_bot: 18, ts_top: 12, Lt: 3.5, Lh: 9, phi: 34, beta: 26.565, aashto_ep_method: 'rankine', aashto_ll_surcharge: false }, [
    ['Math.abs(R.Mu_heel_net - 48722.8) < 1 && Math.abs(R.Pv_heel - 1.5 * 3630.62) < 0.1', 'M_u 48723'], ['Math.abs(R.aashtoR.serv.M_serv_heel - 32007.1) < 1 && Math.abs(R.aashtoR.serv.svc.Md_heel - 83227.5 - 3630.62 * 9) < 1', 'Service I: + P_a,V L_h']]],
  ['RVWA AASHTO collision, β 15°, γ_EH "full": the EE II heel carries P_a,V too (M 20381 → 31914)', { design_basis: 'AASHTO', beta: 15, aashto_ep_method: 'rankine', aashto_ct_enable: true, aashto_ct_eh: 'full' }, [
    ['R.eeFtg.gH.key === "ee2_min" && Math.abs(R.eeFtg.gH.Mh - 31914.3) < 1 && R.eeFtg.gH.Pv > 0', 'M 31914']]],
  ['RVWA ACI thin stem #8 @ 3: ε_t 0.0014, not tension-controlled: FAIL (was OK, φM_n 62.6 k-ft/ft with f_s = f_y, φ 0.90; now 0.65(58.7) = 38.2 against 56.1, and 58.8 with the inertia of the stem, 0.15(2125 lb/ft)(8.5 ft) = 2.71 k-ft/ft, RVIR)', { Hs: 17, tf: 48, ts_bot: 10, ts_top: 10, Lt: 4, Lh: 10.5, Df_add: 0.5, phi: 37, beta: 5, mu_method: 'custom', custom_mu: 0.45, fc: 3000, kh: 0.15, incl_passive: true }, [
    ['!R.checks.stemFlex.ok && !R.checks.stemMAlong.ok && Math.abs(R.epst_stem - 0.00144) < 1e-5 && Math.abs(R.secStem.c - 5.069) < 0.001', 'stem flexure FAIL, ε_t 0.0014, c 5.069 in'], ['Math.abs(R.phiMn_stem / 12 - 38176.7) < 1 && Math.abs(R.s13_dc - 1.5403) < 0.0005', 'φM_n 38177, 58804 / 38177 = 1.540 along the height'],
    ['/not tension-controlled: not permitted for a one-way slab/.test(T.stem) && /not tension-controlled \\(εt = 0.0014 < 0.0050/.test(rwResultRows(R).find(x => x.label === rwCkName(R.checks.stemFlex)).note)', 'Stem tab and check summary note'], ['/not tension-controlled/.test(buildScorecard(R))', 'Overview scorecard'], ['/not tension-controlled: not permitted for a one-way slab/.test(P)', 'Report']]],
  ['RVWA AASHTO TL-5, S1 #10 @ 5: φ 0.823 at ε_t 0.0035 (D/C 1.040); V_u Strength I on φ 0.90, 14927 / 13963 = 1.069 (was φ 1.0, 0.962)', { design_basis: 'AASHTO', Hs: 22, ts_bot: 14, ts_top: 12, tf: 48, phi: 34, Lh: 14, Lt: 4, ovr_bar_s1: 10, ovr_spc_s1: 5, aashto_ct_enable: true, aashto_ct_tl: 'tl5', aashto_ct_h: 80, aashto_ct_wh: 10, aashto_ct_h_app: 34, aashto_ct_ljoint: 30 }, [
    ['!R.checks.stemFlex.ok && Math.abs(R.secStem.phi - 0.8233) < 0.0002 && Math.abs(R.secStem.dc - 1.0399) < 0.0005', 'φ 0.823, flexure 1.040'], ['!R.checks.stemShear.ok && R.shStem.name === "Strength I" && Math.abs(R.Vu_stem / R.phiVc_stem - 1.0691) < 0.0005', 'shear 1.069, Strength I'],
    ['/= 0\\.823/.test(T.stem.replace(/\\s+/g, " ")) || /0\\.823/.test(T.stem)', 'φ worked on the Stem tab'], ['/Design shear at the base \\(Strength I\\)/.test(P) && /the state with the largest Vu\\/φVc, each with its own φ/.test(P)', 'Report'], ['/Also failing \\(check summary\\): [^<]*Stem moment along the height/.test(buildScorecard(R)) && !/Wall section works/.test(buildScorecard(R)) && !/Also failing[^<]*Stem (flexure|shear)/.test(buildScorecard(R))', 'scorecard lists the failing check without a bar, and no check that has one']]],
  ['RVWA MassDOT heel rule 37.21 (φ 1.0) against Strength I 36.97 (φ 0.90): Strength I governs, #5 @ 7 34.19 FAIL (was OK)', { design_basis: 'AASHTO', Hs: 14, ts_bot: 22, ts_top: 12, tf: 18, Lh: 6.25, Lt: 1.5, phi: 32, massdot_ftg: true, aashto_heq_mode: 'table', aashto_heq_dist: 0, ovr_bar_f1: 5, ovr_spc_f1: 7 }, [
    ['!R.heel_md_governs && R.phiF_heel === 0.9 && Math.abs(R.phiMn_heel / 12 - 34189.6) < 1 && Math.abs(R.As_heel_des - 0.576) < 0.0005 && !R.checks.heelFlex.ok', 'A_s,des 0.576, F1 #5 @ 7 FAIL']]],
  ['RVWA AASHTO Art. 5.10.6 on the main bars: S3 0.0733 → 0.22 ≥ 1.30(120)(21)/(2(141)(60)) = 0.1936, F2 0.0733 → 0.1886 ≥ 0.1684', { design_basis: 'AASHTO', Hs: 10, ts_bot: 24, ts_top: 18, Lt: 1.5, tf: 18, Lh: 6 }, [
    ['Math.abs(R.As_ts_S3 - 1.30 * 120 * 21 / (2 * 141 * 60)) < 1e-9 && R.sel_stemT.As_prov >= R.As_ts_S3 && R.sel_toe.As_prov >= R.As_ts_F && R.checks.tsMain.ok', 'S3, F2 selected for it'], ['R.tsMain.rows.map(x => x.k + x.smax).join() === "S112,S312,F118,F218"', 'spacing 12 in over 18 in thick'],
    ['/Main bars as T&S steel of their face/i.test(T.stem) && /Main bars T&S/.test(T.overview)', 'Stem tab Step 6 and dashboard'], ['/S3 as the temperature and shrinkage steel of its face/.test(P)', 'Report']]],
  ['RVWA same wall, S3 #3 @ 18 entered by the user: Main Bars T&S FAIL 2.63', { design_basis: 'AASHTO', Hs: 10, ts_bot: 24, ts_top: 18, Lt: 1.5, tf: 18, Lh: 6, ovr_bar_s3: 3, ovr_spc_s3: 18 }, [['!R.checks.tsMain.ok && R.tsMain.gov.k === "S3" && Math.abs(R.tsMain.gov.dc - 2.6266) < 0.001', 'FAIL, S3 governs']]],
  ['RVWA AASHTO f_y 75: γ3 0.75, M_cr 27786 → 31104 = 0.75(1.6)(480)(648)/12', { design_basis: 'AASHTO', fy: 75000 }, [['Math.abs(R.aashtoR.serv.stem.minR.Mcr - 31104) < 0.5 && R.g3_mr === 0.75', 'M_cr 31104']]],
  ['RVWA ACI default (level backfill, tension-controlled): unchanged', {}, [['Math.abs(R.Mu_heel_net - 15533.31) < 0.01 && Math.abs(R.phiMn_stem - 333847.0588) < 0.001 && !R.checks.tsMain && R.Pv_heel === 0', 'heel 15533, φM_n 333847 lb-in, no new check'], ['!/Vertical thrust on the heel/.test(T.footing)', 'no thrust step']]],
  // RVWB (2026-12-23): collision spread at the section, arm of the column on the stem top, resultant off the base, railing force of Table A13.2-1
  ['RVWB 45° spread at mid-height: 80/(10 + 2(6)) = 3.636 k/ft, M_CT 20784 → 32121, M_u 23295 → 34632; base unchanged', { design_basis: 'AASHTO', Hs: 12, ts_bot: 18, ts_top: 12, aashto_ct_enable: true, aashto_ct_tl: 'tl5', aashto_ct_h: 80, aashto_ct_h_app: 34, aashto_ct_wh: 10, aashto_ct_ljoint: 41, aashto_ct_dist: 'spread' }, [['Math.abs(R.aashtoR.ct.CT_h - 80 / 34) < 1e-9 && Math.abs(R.aashtoR.ct.CT_mid - 80 / 22) < 1e-9 && Math.abs(R.Mu_stem_ee2 - 50705.96) < 0.01', 'CT 2.353 at the base, 3.636 at mid-height'], ['Math.abs(R.Mu_stemT_ct - 80000 / 22 * (6 + 34 / 12)) < 0.01 && Math.abs(R.Mu_stemT_lbft - 34632.21) < 0.01 && R.sel_stemT.bar.num === 5 && R.sel_stemT.spacing === 6', 'M_CT 32121, M_u 34632, S3 #4 @ 6 → #5 @ 6'], ['/2z/.test(T.stability) && /22\\.0 ?ft/.test(T.stem.replace(/\\s+/g, " ")) && /45° spread from Lt at the stem top/.test(P)', 'worked on the tabs and in the Report']]],
  ['RVWB same wall, S3 #4 @ 6 entered: the mid-height section fails, 1.390 (was 0.935, OK)', { design_basis: 'AASHTO', Hs: 12, ts_bot: 18, ts_top: 12, aashto_ct_enable: true, aashto_ct_tl: 'tl5', aashto_ct_h: 80, aashto_ct_h_app: 34, aashto_ct_wh: 10, aashto_ct_ljoint: 41, aashto_ct_dist: 'spread', ovr_bar_s3: 4, ovr_spc_s3: 6 }, [['!R.checks.stemMidFlex.ok && Math.abs(R.secStemT.dc - 1.3902) < 0.0001', 'FAIL, M_u/M_n 1.390']]],
  ['RVWB full section between joints: unchanged', { design_basis: 'AASHTO', Hs: 12, ts_bot: 18, ts_top: 12, aashto_ct_enable: true, aashto_ct_tl: 'tl5', aashto_ct_h: 80, aashto_ct_h_app: 34, aashto_ct_wh: 10, aashto_ct_ljoint: 41 }, [['Math.abs(R.Mu_stemT_ct - 80000 / 41 * (6 + 34 / 12)) < 0.01 && Math.abs(R.s13_dc - 0.9477) < 0.0001', 'M_CT 17236, 0.948 along the height']]],
  ['RVWB column on the stem top: arm 3 + 12/24 = 3.5 (was 4.0), e 0.919, q 2796 → 2974', { ts_bot: 24, ts_top: 12, col_DL: 10, col_Ldist: 1 }, [['R.x_col === 3.5 && Math.abs(R.e - 0.9192) < 0.0001 && Math.abs(R.q_max - 27145 / 13 * (1 + 6 * R.e / 13)) < 0.01 && Math.abs(R.q_max - 2973.96) < 0.01', 'x 3.5 ft, q_max 2974 psf'], ['/3\\.500/.test(T.stability)', 'arm worked on the Stability tab']]],
  ['RVWB column at the back of the stem top: arm 4.0 (was 5.0)', { ts_bot: 24, ts_top: 12, col_DL: 10, col_Ldist: 1, col_pos: 'back' }, [['R.x_col === 4', 'x 4.0 ft']]],
  ['RVWB ACI, no eccentricity limit, x̄ −0.060 ft: bearing FAIL (was 0.00 ksf, PASS)', { Lh: 2, Lt: 1, aci_ecc_limit: 'none' }, [['R.brg_off && !R.checks.bearing.ok && Math.abs(R.x_R - (16033.125 - 16402.5) / 6142.5) < 1e-9 && rwResultRows(R).find(x => x.label === "Bearing").dc === Infinity', 'FAIL, D/C ∞'], ['/RESULTANT OFF THE BASE/.test(T.stability) && /the resultant is off the base/.test(P)', 'Stability tab and Report']]],
  ['RVWB barrier TL-4: F_t 54 on 3.5 ft (was 28 on 5); L_c 7.23, R_w 77.2 OK', { design_basis: 'AASHTO', aashto_ct_enable: true, bar_enable: true, yl_enable: true }, [['(y => y.Ft === 54 && y.Lt_c === 3.5 && Math.abs(y.Lc - (1.75 + Math.sqrt(1.75 ** 2 + 8 * 3 * 18 / 16))) < 1e-9 && Math.abs(y.Rw - 77.1512) < 0.0001 && y.yl_ok)(R.aashtoR.ct.yl) && R.aashtoR.ct.Ft === 28', 'R_w 77.2 ≥ 54; the wall keeps 28 kip'], ['/Table A13\\.2-1/.test(T.stability) && /Table A13\\.2-1 for the test level/.test(P)', 'source stated']]],
  ['RVWB barrier TL-4, M_w 10, M_c 9: R_w 43.2 < 54 FAIL (was 49.4 ≥ 28 OK)', { design_basis: 'AASHTO', aashto_ct_enable: true, bar_enable: true, yl_enable: true, yl_Mw: 10, yl_Mc: 9 }, [['Math.abs(R.aashtoR.ct.yl.Rw - 43.2147) < 0.0001 && !R.checks.ctYield.ok', 'FAIL']]],
  ['RVWB manual test level: the entered force and length', { design_basis: 'AASHTO', aashto_ct_enable: true, aashto_ct_tl: 'manual', aashto_ct_h: 70, aashto_ct_wh: 6, bar_enable: true, yl_enable: true }, [['R.aashtoR.ct.yl.Ft === 70 && R.aashtoR.ct.yl.Lt_c === 6 && R.aashtoR.ct.yl.manual', '70 kip on 6 ft']]],
  // RVWC (2026-12-23): column load cases: wind (P_WL) and, in AASHTO mode, the permanent column load with the minimum factors
  ['RVWC ACI wind uplift: D + H + 0.6W FS sliding 0.6(6722.5)/3091.5 = 1.305 FAIL (was 2.70, OK), overturning 3.06', { Lh: 4, phi: 34, mu_method: 'custom', custom_mu: 0.6, col_DL: 4, col_WL: -12 }, [
    ['(c => Math.abs(c.V - (13922.5 - 7200)) < 0.01 && Math.abs(c.FSs - 1.3047) < 0.0001 && Math.abs(c.FSo - 42543.1 / 13911.7) < 0.0001)(R.colC.L[0]) && !R.checks.colSl.ok && R.checks.colOT.ok && R.checks.sliding.ok', 'colSl FAIL, the check without wind OK'],
    ['R.heel_col.key === "u12w" && Math.abs(R.Mu_heel_net - 12908.7842) < 0.01', 'heel: 1.2D + 1.0W + 1.6H governs, M_u 6826 → 12909'], ['/Column uplift/.test(R.warnings.join()) && Math.abs(R.colC.net + 8400) < 1e-6', 'net uplift −8.4 kip/ft warned'],
    ['/Column Load Cases/i.test(T.stability) && /1\\.0W and?|0\\.6W/.test(T.stability) && /U = 1\\.2D \\+ 1\\.0W \\+ 1\\.6H governs Case A/i.test(T.footing)', 'Stability and Footing tabs'], ['/Column load cases/.test(P) && /Sliding \\(wind\\)/.test(P) && (P.match(/no increase of qa for wind/g) || []).length === 1', 'Report, note printed once'],
    ['rwbpCombos(R).list.filter(c => /^col_/.test(c.key)).length === 3 && rwbpCombos(R).gov === "svc"', 'bearing diagrams']]],
  ['RVWC ACI wind down: 0.75L + 0.75S + 0.45W governs the bearing, 5.52 ksf', { col_DL: 10, col_WL: 15, col_LL: 5, col_SL: 3, q_sur: 100 }, [['(c => c.key === "w2" && Math.abs(c.V - 40132.5) < 1 && Math.abs(c.q / 1000 - 5.52) < 0.005)(R.colC.brg) && !R.checks.colSl && !R.checks.colOT && rwbpCombos(R).gov === "col_w2"', 'q_max 5.52; no FS case for a downward wind']]],
  ['RVWC ACI column without wind: no case, results unchanged', { col_DL: 10, col_LL: 5 }, [['R.colC === null && Math.abs(R.q_max - 3971.208) < 0.001 && Math.abs(R.Mu_toe_net - 21755.8102) < 0.001', 'q_max 3971']]],
  ['RVWC AASHTO Strength Ia with 0.90 P_DL: V 16076.3 + 9000 = 25076.3, e 1.903 (1.428 without it)', { design_basis: 'AASHTO', col_DL: 10, col_LL: 5 }, [
    ['(c => c.key === "s1ac" && Math.abs(c.V - 25076.3) < 0.1 && Math.abs(c.e - 1.9026) < 0.0001)(R.colC.ecc) && R.checks.colEcc.ok && Math.abs(R.aashtoR.e_A - 1.4281) < 0.0001', 'eccentricity 1.903 ft'], ['!R.checks.colSl && /sliding stays without the column dead load/.test(T.stability)', 'sliding as before, stated']]],
  ['RVWC AASHTO wind uplift: Strength V minimum, sliding D/C 7636.3/(9676.3 tan 20°) = 2.17 (1.41 without wind)', { design_basis: 'AASHTO', col_DL: 4, col_LL: 2, col_WL: -10 }, [
    ['(c => c.key === "s5mn" && Math.abs(c.V - 9676.3) < 0.1 && Math.abs(c.dcS - 7636.3 / (9676.3 * Math.tan(20 * Math.PI / 180))) < 0.001)(R.colC.sl) && !R.checks.colSl.ok', 'D/C 2.17'], ['R.heel_col.key === "s5mn" && Math.abs(R.Mu_heel_net - 28508.6219) < 0.01', 'heel M_u 27580 → 28509'],
    ['rw3Factors(R, "col_s5mn").col.v === R.colC.L.find(c => c.key === "s5mn").Vcol', '3D factored arrows'], ['/Strength V wind \\(minimum vertical\\)/.test(P)', 'Report']]],
  ['RVWC AASHTO extreme events with the column', { design_basis: 'AASHTO', col_DL: 10, col_LL: 5, kh: 0.15, aashto_ct_enable: true }, [['["ee2c_max", "ee2c_min", "ee1c_c1", "ee1c_c2"].every(k => R.colC.L.some(c => c.key === k) && R.eeFtg.cases.some(c => c.key === k))', 'in the stability and footing checks'],
    ['(c => Math.abs(c.V - (R.aashtoR.ct.ee2.V_ct_max + 10000 + 2500)) < 1e-6)(R.colC.L.find(c => c.key === "ee2c_max"))', 'EE II: + 1.0 D + 0.5 L']]],
  // RVWG (2026-12-23, display only): the charts end on the design values; the pressures (Analysis diagram, Overview, 3D) on the plane through the heel
  // end, H′ high; the 3D bars are the Drawings' bars. Stem, H_s 14, water at 6 ft, by hand (lb·ft/ft): soil 1.5[7200 + 7680 + 180.27(8)/2(8/3)] = 25204
  // + water 62.4(8³)/6 = 5325 + LS 1.75(107)(14²/2) = 18351: 48880 (the chart had 1.6 × the earth moment only, 29.3 k·ft/ft)
  ['RVWG AASHTO H_s 14, water at 6 ft: the stem chart ends on the design M_u 48.88 k·ft/ft, V_u and φM_n', { design_basis: 'AASHTO', wt_depth: 6, Hs: 14 }, [
    ['Math.abs(R.Mu_stem_strI - 48879.6) < 1 && (g => { const t = g["plt-stem-sm"].t, e = n => (y => y.x[y.x.length - 1])(t.find(x => x.name.startsWith(n))); return Math.abs(e("M<sub>u</sub>, Strength I") - 48.8796) < 1e-3 && Math.abs(e("V<sub>u</sub>, Strength I") - R.Vu_stem_max / 1000) < 1e-6 && Math.abs(e("φM<sub>n</sub>") - R.secStem.phi * R.secStem.Mn / 12000) < 1e-6; })(' + GR + '(plotStemSM))', 'M_u, V_u, φM_n at the base'],
    ['(g => { const l = g["plt-stem-sm"].l; return l.yaxis2.matches === "y" && JSON.stringify(l.yaxis.range) === "[14,0]"; })(' + GR + '(plotStemSM))', 'one depth scale for M and V'],
    ['(g => { const t = g["plt-stem-press"].t; return t.some(x => /surcharge/i.test(x.name)); })(' + GR + '(plotStemPressure))', 'live load surcharge in the pressure chart']]],
  ['RVWG AASHTO k_h 0.2 and collision: M_u of each limit state on the stem chart', { design_basis: 'AASHTO', kh: 0.2, aashto_ct_enable: true }, [
    ['(b => Math.abs(b.MS - R.Mu_stem_strI) < 0.5 && Math.abs(b.ME - R.Mu_stem_ee2) < 0.5 && Math.abs(b.MQ - R.Mu_stem_eq) < 0.5)(R.stemProf[R.stemProf.length - 1])', 'Strength I, Extreme Event II, Extreme Event I'],
    ['(g => ["Strength I", "Extreme Event II", "Extreme Event I"].every(n => g["plt-stem-sm"].t.some(x => x.name === "M<sub>u</sub>, " + n)))(' + GR + '(plotStemSM))', 'three curves']]],
  ['RVWG ACI, β 10°: H′ 15.00 ft, heel and toe charts end on the design M_u', { beta: 10 }, [
    ['Math.abs(R.Hp - (13.5 + (8 + 1.5 - R.t_g / 12) * Math.tan(Math.PI / 18))) < 1e-9 && rwPlaneView(R).H === R.Hp && Math.abs(rwPlaneView(R).p_ftg_base - R.Ka * 120 * R.Hp) < 1e-6 && rwHpView(R).H === R.H_ret', 'pressure at the base = K_a γ H′'],
    ['(s => s.includes("H′=" + R.Hp.toFixed(2)))(buildCrossSection(R))', 'H′ on the Analysis diagram'],
    ['(g => { const v = (id, i) => Math.abs(g[id].t[i].y[0]); return Math.abs(v("plt-heel-sm", 2) - Math.abs(R.Mu_heel_net) / 1000) < 0.01 && Math.abs(v("plt-toe-sm", 2) - R.Mu_toe_net / 1000) < 0.01; })(' + GR + '(r => { plotHeelSM(r); plotToeSM(r); }))', 'M at the faces']]],
  ['RVWG level backfill: the plane view is the retained height', {}, [['rwPlaneView(R).H === rwHpView(R).H && rwPlaneView(R).p_ftg_base === rwHpView(R).p_ftg_base', 'as before']]],
  ['RVWG ACI partial contact: the bearing chart is the triangle over 3(B/2 − e)', { Lt: 1, Lh: 5, Hs: 13, aci_ecc_limit: 'none' }, [
    ['R.e > R.B / 6 && (g => { const t = g["plt-bearing"].t[0], L = 3 * (R.B / 2 - R.e), a = t.x.map((x, i) => [x, t.y[i]]).filter(q => q[1] != null); return Math.abs(Math.max(...a.map(q => q[1])) - R.q_max) < 0.5 && a.filter(q => q[0] > L + 1e-6).every(q => Math.abs(q[1]) < 1e-9); })(' + GR + '(plotBearing))', 'q_max at the toe, zero beyond the contact length']]],
  ['RVWG piles: the bearing chart says it is not a check; sheet 3 has the pile rows and no soil limit', { design_basis: 'AASHTO', fnd_type: 'pile' }, [
    ['/not a check on piles/.test(' + GR + '(plotBearing)["plt-bearing"].l.title.text)', 'chart title'],
    ['(d => /LOADS AND PILE REACTIONS/.test(d) && /CARRIED BY THE PILES/.test(d) && !/B\\/4|B \\/ 4/.test(d))(rwdwBuild(R).D.toDXF({ ltscale: 1, insunits: 1 }))', 'sheet 3']]],
  ['RVWG 3D bars = the bar model of the Drawings (S1, S1D, S3, S4, S2, F1, F2, F3, K1)', { design_basis: 'AASHTO', use_shear_key: true }, [
    ['(G => { const b = rw3Bars(R, G, rwdwBars(R, G)), m = b.lines.concat(b.dots).map(x => x.m); return ["S1", "S1D", "S3", "S4", "S2", "F1", "F2", "F3"].every(k => m.includes(k)) && m.includes("K1") === !!(R.keyR && R.keyR.rf); })(rwdwGeo(R))', 'every bar mark'],
    ['(G => { const b = rw3Bars(R, G, rwdwBars(R, G)), q = b.lines.find(x => x.m === "S1").pts[0]; return Math.abs(G.xb(q[1]) - R.inp.cov_stem - R.sel_stem.bar.db / 2 - q[0]) < 1e-9; })(rwdwGeo(R))', 'S1 at its cover from the back face'],
    ['(G => { const b = rw3Bars(R, G, rwdwBars(R, G)); return b.lines.every(l => l.pts.every(([x, y]) => x > 0 && x < G.B && y > -G.dk && y < G.H)) && b.dots.every(d => d.at.every(([x, y]) => x > 0 && x < G.B && y > 0 && y < G.H)); })(rwdwGeo(R))', 'every bar inside the concrete']]],
  ['RVWG 3D: the column wind has its own arrow with the unfactored loads, none with the factored ones', { col_DL: 6, col_WL: -8 }, [
    ['(c => c.items.some(i => i.tag === "COLW"))(rw3Cases(R).find(c => c.key === "COL"))', 'arrow P_W']]],
  // RVKC (2026-12-23): with the key credited, the driving pressure goes down to the key bottom too. Default wall, H' 13.5 ft, key 12 in:
  // p_0 = (120)(13.5)/3 = 540 psf, p_1 = 580 psf, 560 lb/ft on 1 ft
  ['RVKC ACI key 12 in, passive on: FS 7160.5/3645 = 1.964 → 7160.5/(3645 + 560) = 1.703', { use_shear_key: true, incl_passive: true }, [
    ['Math.abs(R.keyD.F - 560) < 1e-6 && Math.abs(R.Fr - 7160.5) < 0.1 && Math.abs(R.FOS_SL - 7160.5 / 4205) < 1e-4 && Math.abs(R.Fh - 3645) < 1e-6', 'FS 1.703, F_h unchanged'], ['Math.abs(R.FOS_OT - (() => { const k = document.getElementById("use_shear_key"); k.checked = false; const o = calcAll(getInputs()).FOS_OT; k.checked = true; return o; })()) < 0.2', 'overturning without the key pressure'],
    ['/Driving force on the key depth/i.test(T.stability) && /Not counted elsewhere/.test(T.stability)', 'Stability tab: worked and noted'], ['/Driving force on the key depth/.test(P) && /Sliding with the shear key/.test(P)', 'Report']]],
  ['RVKC AASHTO key 12 in, passive on: D/C 8278.9/6413.8 = 1.291 → (8278.9 + 1.5(560) + 1.75(119.0))/6413.8 = 1.454', { design_basis: 'AASHTO', use_shear_key: true, incl_passive: true }, [
    ['Math.abs(R.aashtoR.H_drive_str - 8278.9) < 0.1 && Math.abs(R.aashtoR.H_key_str - 1048.3) < 0.1 && Math.abs(R.aashtoR.sliding_dcr - (8278.9 + 1048.3) / 6413.8) < 1e-4', 'D/C 1.454']]],
  ['RVKC ACI water at 6 ft: + 62.4(h_w + 0.5) on the key depth; no key or no passive: as before', { use_shear_key: true, incl_passive: true, wt_depth: 6, incl_hydro: true }, [
    ['Math.abs(R.keyD.W - 62.4 * (R.hw + 0.5)) < 1e-6 && Math.abs(R.keyD.E - (R.keyD.p0 + 67.6 / 6)) < 0.5 && Math.abs(R.FOS_SL - R.Fr / (R.Fh + R.keyD.E + R.keyD.W)) < 1e-9', 'soil, buoyant, and water'],
    ['(() => { const g = i => document.getElementById(i), on = i => { g(i).checked = false; const r = calcAll(getInputs()); g(i).checked = true; return r; }; return !on("use_shear_key").keyD && !on("incl_passive").keyD; })()', 'only with the key and the passive']]],
  // RVK0 (2026-12-23): at rest with a sloping backfill (EN 1997-1, 9.5.2(4)): horizontal part K_0(1 + sin β), thrust parallel to the slope
  ['RVK0 AASHTO at rest, φ 30°, β 27°: K 0.500 → 0.500(1.4540)/cos 27° = 0.7270/0.8910 = 0.8159 (K_a 0.5519)', { design_basis: 'AASHTO', beta: 27, aashto_ep_cond: 'atrest' }, [
    ['Math.abs(R.Ka * Math.cos(27 * Math.PI / 180) - 0.5 * (1 + Math.sin(27 * Math.PI / 180))) < 1e-12 && Math.abs(R.Ka - 0.8159) < 5e-5', 'K 0.8159, horizontal part 0.7270'], ['Math.abs(calcK0(30, 1, 30) - calcKa(30, 30)) < 1e-6 && calcK0(30, 1, 0) === calcK0(30) && Math.abs(calcK0(30, 4, 0) - 1) < 1e-12', 'equal to K_a at β = φ; level ground as before'],
    ['/increased for the backfill slope/i.test(T.stability) && /EN 1997-1, 9\\.5\\.2/.test(T.stability)', 'Stability tab'], ['/increased for the backfill slope/.test(P) && /EN 1997-1, 9\\.5\\.2/.test(P)', 'Report']]],
  // RVD4 (2026-12-23): U = 1.4D (ACI 318-19 Eq. 5.3.1a) with the earth pressure at 1.6 (§5.3.8(a)) as a third footing set
  ['RVD4 ACI column 60 kip dead on 4 ft: toe M_u 20237 → 22621 with U = 1.4D + 1.6H, D/C 0.778 → 0.869', { col_DL: 60, col_Ldist: 4 }, [
    ['Math.abs(R.u14.V - 1.4 * (16582.5 + 15000)) < 1e-6 && Math.abs(R.u14.xR - (1.4 * (123673.125 + 15000 * 3.5) - 26244) / 44215.5) < 1e-9 && Math.abs(R.u14.e - 1.26536) < 1e-5', 'ΣV_u 44215.5, e_u 1.2654'],
    ['Math.abs(R.u14.qt - 44215.5 / 12.5 * (1 + 6 * 1.2653594 / 12.5)) < 0.01 && Math.abs(R.wu_toe_down - 1.4 * 225) < 1e-9 && Math.abs(R.Mu_toe_net - ((R.u14.qf - 315) * 4.5 + (R.u14.qt - R.u14.qf) * 3)) < 1e-6 && Math.abs(R.Mu_toe_net - 22621.1) < 0.1 && Math.abs(R.secToe.dc - 0.8694) < 1e-4', 'toe M_u 22621, its own weight at 1.4'],
    ['rwbpCombos(R).list.some(c => c.key === "u14") && rw3Factors(R, "u14").f.DC === 1.4 && rw3Factors(R, "u14").f.EH === 1.6', 'bearing diagram and 3D'], ['/U = 1\\.4D \\+ 1\\.6H governs the toe/i.test(T.footing) && /It holds no surcharge weight on the heel/i.test(T.stability)', 'Footing and Stability tabs'], ['/U = 1\\.4D \\+ 1\\.6H governs the toe/.test(P)', 'Report']]],
  ['RVD4 ACI heel without relief: M_u 1.2D 63936 → 1.4D 74592; AASHTO has no such set', { heel_basis: 'norelief' }, [['Math.abs(R.Mu_heel_net - 74592) < 1e-6 && Math.abs(74592 / 63936 - 1.4 / 1.2) < 1e-9 && R.heel_nr_name === "U = 1.4D + 1.6H"', '1.4(120(12) + 225)(8²/2) = 74592'],
    ['(() => { const e = document.getElementById("design_basis"); e.value = "AASHTO"; const r = calcAll(getInputs()); e.value = "ACI"; return r.u14 === null; })()', 'AASHTO: none']]],
  // RVIR (2026-12-23): ACI mode takes k_h on the wall and the heel soil too (E = ΔP_E + P_IR). Default wall, k_h 0.1: ΣW = 2812.5 + 2250 + 11520 = 16582.5 lb/ft,
  // y = (2812.5(0.75) + 2250(7.1) + 11520(7.5))/16582.5 = 6.3009 ft; P_IR 1658.25 lb/ft, M_IR 10448.4 lb-ft/ft
  ['RVIR ACI k_h 0.10: FS_OT,E 6.086 → 114157.7/(18225 − … + 0.7(16048.2)) = 4.475, FS_SL,E 1.462 → 6035.5/(3645 + 0.7(691.3 + 1658.25)) = 1.141; q 1466 → 1803 psf', { kh: 0.1 }, [
    ['Math.abs(R.ir.W - 16582.5) < 1e-6 && Math.abs(R.ir.y - 104484.375 / 16582.5) < 1e-9 && Math.abs(R.ir.P - 1658.25) < 1e-6 && Math.abs(R.Mo_seis - (R.Pe_inc * 0.6 * 13.5 + 10448.4375)) < 1e-6', 'P_IR, y_IR, M_o,E'],
    ['Math.abs(R.FOS_SL_E - R.Fr / (3645 + 0.7 * (R.Pe_inc + 1658.25))) < 1e-9 && Math.abs(R.FOS_SL_E - 1.1410) < 0.0005 && Math.abs(R.FOS_OT_E - 4.4750) < 0.0005', 'sliding and overturning'],
    ['R.brgAlt.gov === "seismic" && Math.abs(R.e - 0.7489) < 0.0005 && Math.abs(R.q_max - 16582.5 / 12.5 * (1 + 6 * R.e / 12.5)) < 0.01 && Math.abs(R.q_max - 1803.5) < 0.1', 'bearing with 1.0E governs'],
    ['Math.abs(R.Vu_stem - 5379.2) < 0.1 && Math.abs(R.Mu_stemT_lbft - (2795.61 + 0.1 * 975 * 3)) < 0.1', 'stem base V_u and mid-height M_u'], ['Math.abs(R.Mu_heel_net - 26839.4) < 0.1 && Math.abs(R.Mu_toe_net - 8901.9) < 0.1', 'heel and toe'],
    ['/Inertia of the wall and of the soil over the heel/.test(T.stability) && /Inertia of that weight/.test(T.stem) && /Not included/.test(T.stability)', 'tabs: worked and noted'], ['/Inertia of the wall and of the soil over the heel/.test(P) && /Inertia of that weight/.test(P)', 'Report'],
    ['/all \\d+ passed/.test(document.getElementById("rwSelf").innerText)', 'self-consistency panel passes']]],
  ['RVIR ACI on piles, t_f 36, k_h 0.15: P_IR = 0.15(19395) = 2909 lb/ft in the pile loads', { fnd_type: 'pile', tf: 36, kh: 0.15 }, [
    ['Math.abs(R.ir.P - 2909.25) < 1e-6 && Math.abs(R.Mo_seis - R.Mo_dPE - 19720.125) < 1e-6 && Math.max(...R.pile.comb.map(c => c.H)) > 7', 'inertia, moment, row loads']]],
  ['RVIR AASHTO k_h 0.10: P_IR of Extreme Event I as before (γ_EQ, 0.5P_IR rule), worked by weights', { design_basis: 'AASHTO', kh: 0.1 }, [
    ['Math.abs(R.Mu_stem_eq - 14335) < 1', 'stem as before'], ['/common centroid/.test(T.stability) && /common centroid/.test(P)', 'centroid worked on the tab and in the Report']]],
  // RVPB (2026-12-23): on piles the bottom of the heel between the stem and a heel row; F2 full width. M(x) of the governing set scanned over the heel as an independent check.
  ['RVPB ACI on piles, t_f 36: 1.4D + 1.6H, w_u = 1.4(1890) = 2646 psf, q = 12739.2 lb/ft at 6.5 ft; L_b = 12739.2/2646 = 4.8145 ft; M = 12739.2(3.3145) − 2646(4.8145)²/2 = 11558 lb-ft/ft', { fnd_type: 'pile', tf: 36 }, [
    ['R.heelBot.set.wu === 1.4 * 1890 && Math.abs(R.heelBot.set.rows[0].q - 12739.184) < 0.01 && Math.abs(R.heelBot.L - 12739.184 / 2646) < 1e-4 && Math.abs(R.Mu_hb - 11557.67) < 0.05', 'section and moment'],
    ['(() => { let m = 0; for (let x = 0; x < 8; x += 0.01) m = Math.max(m, (x < 6.5 ? R.heelBot.set.rows[0].q * (6.5 - x) : 0) - 2646 * (8 - x) ** 2 / 2); return m <= R.Mu_hb + 1e-6 && m > R.Mu_hb - 1; })()', 'largest over a scan of the heel'],
    ['Math.abs(R.As_hb_req - 0.0789) < 0.0001 && Math.abs(R.As_hb_min - 0.7776) < 1e-9 && R.checks.heelBot.ok && Math.abs(R.hb_av - (R.heelBot.L * 12 - 3)) < 1e-9', 'steel and development'],
    ['(G => { const b = rw3Bars(R, G, rwdwBars(R, G)).lines.filter(x => x.m === "F2"); return b.length > 0 && Math.abs(Math.max(...b.flatMap(l => l.pts.map(q => q[0]))) - (G.B - R.inp.cov_ftg)) < 1e-6; })(rwdwGeo(R))', 'F2 drawn to the heel end'],
    ['/Heel on Piles/i.test(T.footing) && /one-way action/i.test(T.footing)', 'its card'], ['/Heel on piles: bottom bars F2/.test(P) && !/Toe — transverse bottom bars/.test(P)', 'Report']]],
  ['RVPB ACI on piles, column 60 kip on 4 ft: 29,905 lb-ft/ft at 1.515 ft; #4 at 12 in fails', { fnd_type: 'pile', tf: 36, col_DL: 60, col_Ldist: 4, ovr_bar_f2: 4, ovr_spc_f2: 12 }, [
    ['Math.abs(R.Mu_hb - 29904.7) < 0.1 && Math.abs(R.heelBot.x - 1.5146) < 0.0001 && !R.checks.heelBot.ok && R.secHb.phiG * R.secHb.Mn / 12 < R.Mu_hb', 'moment, F2 too small']]],
  ['RVPB AASHTO on piles, t_f 36: Strength I 8389 lb-ft/ft, Service I 7766 lb-ft/ft with crack control', { design_basis: 'AASHTO', fnd_type: 'pile', tf: 36 }, [
    ['Math.abs(R.Mu_hb - 8389.46) < 0.05 && Math.abs(R.aashtoR.serv.hb.at.M - 7765.52) < 0.05 && R.checks.crackHb.ok && R.checks.heelBot.ok', 'both limit states'],
    ['Math.abs(R.heelBot.Vp - R.heelBot.Vd) < 1e-3', 'zero shear at the section'], ['/Heel bottom crack control \\(footing on piles\\)/i.test(T.stability) && /Heel bottom crack control/.test(P)', 'tab and Report']]],
  ['RVPB AASHTO on piles, water 4 ft, slope 10°: the piles take the uplift; the wedge of soil in M_d,b', { design_basis: 'AASHTO', fnd_type: 'pile', tf: 36, wt_depth: 4, beta: 10 }, [
    ['/uplift taken by the piles/.test(R.heelBot.label) && Math.abs(R.Mu_hb - 1943.4) < 0.05', 'governing case'],
    ['(() => { const h = R.heelBot, s = h.set, dT = R.ts_bot_ft - R.ts_top_ft, n = 20000, dx = h.L / n; let M = 0; for (let i = 0; i < n; i++) { const u = (i + 0.5) * dx; M += (s.wu + h.gw * (dT + h.x + u)) * u * dx; } return Math.abs(M + s.Pv * h.L - h.Md) < 0.5; })()', 'load moment by numerical integration']]],
  ['RVPB spread footing: no heel-bottom check, F2 at the toe', {}, [['!R.heelBot && !R.checks.heelBot && !/Heel on Piles/i.test(T.footing) && !/Heel on piles: bottom/.test(P)', 'absent']]],
  // RVAX (2026-12-23): axial check of the stem under the column with the factors and the strength of the chosen code
  ['RVAX AASHTO D 60, L 40 kip on 4 ft: P_u 1.2D + 1.6L 34000 → 1.25D + 1.75L 36250; φP_n 381888 → 0.80(0.75)(0.85)(4000)(216) = 440640; 0.0890 → 0.0823', { design_basis: 'AASHTO', col_DL: 60, col_LL: 40, col_Ldist: 4 }, [
    ['Math.abs(R.Pu_stem_axial - 36250) < 1e-6 && Math.abs(R.ax_Pr - 440640) < 1e-6 && Math.abs(R.col_axial_ratio - 36250 / 440640) < 1e-12', 'P_u, φP_n, ratio'], ['/COLUMN \\/ BEAM LOAD COMBINATIONS/i.test(T.stability) && /Art\\. 5\\.6\\.4\\.4/.test(T.stability)', 'its card is on the AASHTO tab too'], ['/Art\\. 5\\.6\\.4\\.4/.test(P) && !/22\\.4/.test(P)', 'Report: no ACI strength'] ]],
  ['RVAX ACI D 60 kip on 4 ft: 1.4D = 21000 lb/ft governs (was 1.2D = 18000)', { col_DL: 60, col_Ldist: 4 }, [['Math.abs(R.Pu_stem_axial - 21000) < 1e-6 && Math.abs(R.col_axial_ratio - 21000 / 381888) < 1e-12 && R.Puf_max === 18000', 'P_u 21000; the 1.2D footing set keeps 18000']]],
];
await pool(AUD.filter(x => !process.env.RW_AUD || x[0].startsWith(process.env.RW_AUD)), async ([name, set, tests, opt]) => {
  let ls = null;
  if (opt && opt.strip) {   // an older save: the autosave of the default project without the given fields
    const o0 = await openPage(SRC.file); await o0.p.waitForTimeout(2500);
    ls = await o0.p.evaluate(ids => { const k = Object.keys(localStorage).find(x => /^retaincalcpro\.autosave/.test(x)); const a = JSON.parse(localStorage.getItem(k)); ids.forEach(i => delete a.fields[i]); return { [k]: JSON.stringify(a) }; }, opt.strip);
    await o0.b.close();
  }
  const { b, p, errs } = await openPage(SRC.file, ls ? { ls } : {}); await p.waitForTimeout(2500);
  const o = await p.evaluate(async ({ set, tests }) => {
    for (const [k, v] of Object.entries(set)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = !!v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }
    if (typeof syncConditionalUI === 'function') syncConditionalUI(); if (set.design_basis) onBasisChange(); onInputChange(); await new Promise(r => setTimeout(r, 600));
    const T = {}; for (const t of ['overview', 'stability', 'stem', 'footing', 'piles', 'rebar']) { document.querySelector(`.tab-btn[data-tab="${t}"]`).click(); await new Promise(r => setTimeout(r, 300)); T[t] = document.getElementById('tab-' + t).innerText; }   // RWPT: + piles
    document.querySelector('.tab-btn[data-tab="report"]').click(); await new Promise(r => setTimeout(r, 3000));
    const P = document.getElementById('tab-report').textContent, R = window._R;
    return tests.map(([x, l]) => { let v; try { v = !!(new Function('R', 'T', 'P', 'return (' + x + ');'))(R, T, P); } catch (e) { v = false; l += ' (' + e.message + ')'; } return [v, l]; });
  }, { set, tests });
  await b.close();
  console.log('audit: ' + name);
  for (const [v, l] of o) check(v, l);
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
});
// RW2L3 (2026-11-07): phone width (390 px) in pile mode — the pile tables scroll inside their card; the page does not scroll sideways
if (!process.env.RW_AUD || 'RW2L3'.startsWith(process.env.RW_AUD)) for (const set of [{ fnd_type: 'pile', tf: 36 }, { design_basis: 'AASHTO', fnd_type: 'pile', tf: 36, wt_depth: 6, kh: 0.2 }]) {
  const { b, p, errs } = await openPage(SRC.file, { vw: 390, vh: 844 }); await p.waitForTimeout(3000);
  const o = await p.evaluate(async (set) => {
    for (const [k, v] of Object.entries(set)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = !!v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }
    if (typeof syncConditionalUI === 'function') syncConditionalUI(); if (set.design_basis) onBasisChange(); onInputChange(); await new Promise(r => setTimeout(r, 600));
    const res = {}; for (const t of ['stability', 'footing', 'piles']) { /* RWPT: + piles */ document.querySelector(`.tab-btn[data-tab="${t}"]`).click(); await new Promise(r => setTimeout(r, 1200)); res[t] = document.documentElement.scrollWidth; }
    return res; }, set);
  await b.close();
  console.log('audit: RW2L3 phone 390 px, ' + JSON.stringify(set));
  check(o.stability <= 392 && o.footing <= 392 && o.piles <= 392, `no sideways page scroll (stability ${o.stability}, footing ${o.footing}, piles ${o.piles} px)`);
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
}
// RWPT (2026-11-07): the Piles output tab: shown for a pile-supported footing only (after Footing design), its cards, the check summary
// and "Worked in" links land on it, the Stability summary links to it, leaving pile mode while it is open opens Stability, the input-error
// banner, and the Report section "Piles (pile-supported footing)" with Pile Step 3
if (!process.env.RW_AUD || 'RWPT'.startsWith(process.env.RW_AUD)) for (const [name, set] of [['ACI piles + uplift', { fnd_type: 'pile', tf: 36, wt_depth: 2 }], ['AASHTO piles + k_h 0.2 + collision', { design_basis: 'AASHTO', fnd_type: 'pile', tf: 36, kh: 0.2, aashto_ct_enable: true }], ['spread footing', {}]]) {
  const { b, p, errs } = await openPage(SRC.file); await p.waitForTimeout(2500);
  const o = await p.evaluate(async set => {
    const W = ms => new Promise(r => setTimeout(r, ms));
    for (const [k, v] of Object.entries(set)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = !!v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }
    if (typeof syncConditionalUI === 'function') syncConditionalUI(); if (set.design_basis) onBasisChange(); onInputChange(); await W(600);
    const btn = document.querySelector('.tab-btn[data-tab="piles"]'), order = [...document.querySelectorAll('.tab-btn')].map(x => x.dataset.tab);
    const out = { shown: getComputedStyle(btn).display !== 'none', after: order.indexOf('piles') === order.indexOf('footing') + 1 };
    if (!out.shown) return out;
    const act = () => (document.querySelector('.tab-btn.active') || {}).dataset.tab, inView = t => { const c = [...document.querySelectorAll('#tab-piles .card')].find(e => e.querySelector('.card-title').textContent.startsWith(t)); if (!c) return false; const q = c.getBoundingClientRect(); return q.top < innerHeight && q.bottom > 0; };
    btn.click(); await W(900);
    const P = document.getElementById('tab-piles');
    out.titles = [...P.querySelectorAll('.card-title')].map(e => e.textContent);
    out.kx = P.querySelectorAll('.eq-math .katex-display').length; out.eq = P.querySelectorAll('.eq-math').length; out.kerr = P.querySelectorAll('.katex-error').length;
    // HOC (2026-11-10): the Send / Pull / Import buttons are in the Project tab's Hand-offs block; the Piles tab card links to it
    out.btns = !!P.querySelector('[data-go-ho]') && ['rwpxSendOpen()', 'rwpxPullOpen()'].every(f => document.querySelector(`#rwHo button[onclick="${f}"]`)) && !!document.querySelector('#rwHo input[type=file][onchange="rwpxImportFile(this)"]');
    out.ckRows = P.querySelectorAll('.card:nth-of-type(4) tbody tr').length;
    out.comb = P.querySelectorAll('table.rwpt-comb tbody tr').length === window._R.pile.comb.length && P.querySelectorAll('table.rwpt-comb tr.rwpt-gov').length >= 1;   // RWPT2
    out.fig = P.querySelectorAll('.rwpt-fig svg').length >= 2 && P.querySelectorAll('.rwpt-fig .sdx-view').length >= 2;
    out.subst = P.textContent.includes('\\sum \\frac{1}{s_i} = \\frac{1}{');
    document.querySelector('.tab-btn[data-tab="overview"]').click(); await W(300);
    const chip = document.querySelector('.rwdCh[data-chk="pileComp"]'); if (chip) chip.click(); await W(900);
    out.chip = act() === 'piles' && inView('Pile Step 2');
    document.querySelector('.tab-btn[data-tab="stability"]').click(); await W(400);
    const S = document.getElementById('tab-stability'); out.sum = /Pile-Supported Footing — Summary/i.test(S.innerText);
    const ln = S.querySelector('a.wkA[data-card="pileCk"]'); if (ln) ln.click(); await W(900);
    out.link = act() === 'piles' && inView('Pile Step 3');
    document.querySelector('.tab-btn[data-tab="report"]').click(); await W(3500);
    const R = document.getElementById('tab-report').textContent; out.rep = /D\/C lateral/.test(R) && /Pile layout plan, from above/.test(R) && /Piles \(pile-supported footing\)/.test(R) && /Pile Step 3 — Pile checks/.test(R) && /Piles tab · Pile Step 2/.test(R) && !/Stability tab · Pile Step/.test(R);
    document.querySelector('.tab-btn[data-tab="piles"]').click(); await W(300);
    const ft = document.getElementById('fnd_type'); ft.value = 'spread'; ft.dispatchEvent(new Event('change', { bubbles: true })); onInputChange(); await W(500);
    out.back = act() === 'stability' && getComputedStyle(btn).display === 'none';
    ft.value = 'pile'; ft.dispatchEvent(new Event('change', { bubbles: true })); const x2 = document.getElementById('pile_x2'); x2.value = 40; x2.dispatchEvent(new Event('change', { bubbles: true })); onInputChange(); await W(500);
    btn.click(); await W(300); out.banner = /Input error: no results/.test(document.getElementById('tab-piles').innerText);
    return out;
  }, set);
  await b.close();
  console.log('RWPT Piles tab: ' + name);
  if (!set.fnd_type) { check(!o.shown, 'tab hidden for a spread footing'); }
  else {
    check(o.shown && o.after, 'tab shown, after Footing design');
    const want = ['Pile Layout', 'Pile Step 1 — Pile Group', 'Pile Step 2 — Pile Reactions and Checks', 'Pile Step 3 — Pile Checks', 'Pile Designer Hand-off'];
    check(want.every(t => o.titles.some(x => x.startsWith(t))), 'cards: ' + o.titles.join(' | '));
    check(o.eq >= 5 && o.kx === o.eq && !o.kerr, `${o.kx} of ${o.eq} equations by KaTeX, ${o.kerr} errors`);
    check(o.btns, 'hand-off buttons (send, pull, import)');
    check(o.comb, 'RWPT2: combination table, one row per pile combination, governing rows highlighted');
    check(o.fig && o.subst, 'RWPT2: plan and section sketches (zoomable), N worked with the spacings substituted');
    check(o.chip, 'check summary chip "Pile Compression" opens the Piles tab at Pile Step 2');
    check(o.sum && o.link, 'Stability summary card; its link opens Pile Step 3');
    check(o.rep, 'Report: section "Piles (pile-supported footing)", Pile Step 3, links name the Piles tab');
    check(o.back, 'switching to a spread footing while the tab is open: Stability opens, the tab hides');
    check(o.banner, 'input error: banner on the Piles tab');
  }
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
}
console.log(failures ? `${failures} FAILED` : 'all ok');
process.exit(failures ? 1 : 0);
