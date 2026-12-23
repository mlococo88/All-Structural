#!/usr/bin/env node
// Retaining Wall Designer, cantilever wall: the calculation report (RWRU, 2026-12-23), over 24 walls (both codes, spread footing and piles, water, slope, seismic, collision, column, key,
// resultant off the base). Headless Chromium, file://, pinned libraries.
//  1. every worked step computes, with its units, to the value shown (tests/step-check.mjs);
//  2. every symbol of an equation is worked in a step or listed under Symbols (RWR_SYM);
//  3. no NaN, undefined or ∞ and no KaTeX error in the tabs, the check summary and the Report; a resultant off the base is said in words.
//  4. the tabs (RVTS, 2026-12-23): the value beside a symbol under WHERE is the value that stands in the substituted line, every symbol there has a meaning,
//     no name with a raw underscore, and every "a ≤ b" in a table cell of the tabs and the Report is true; on piles no soil bearing check fails;
//  5. the project reopens from the autosave without a page error: the first calculation runs before the Report's script has loaded.
//   node tests/smoke/retaining-wall-report-steps.mjs [names, e.g. c1,d3]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
import { checkStep } from '../step-check.mjs';

const A = { design_basis: 'AASHTO' }, all = {
 c1: {}, c2: { ...A, beta: 10, kh: 0.1, q_sur: 100 },
 c3: { Hs: 16, wt_depth: 6, incl_hydro: true, incl_passive: true, kh: 0.15, col_DL: 20, col_LL: 10, col_Ldist: 1, q_sur: 250, beta: 10, use_shear_key: true },
 c4: { ...A, aashto_ecc_limit: 'rock', wt_depth: 6, incl_hydro: true, aashto_eta: 1.05, use_shear_key: true, incl_passive: true },
 c5: { ...A, aashto_ct_enable: true, bar_enable: true, yl_enable: true, h_proj: 2, aashto_ct_dist: 'spread', massdot_ftg: true, heel_basis: 'envelope' },
 c6: { fnd_type: 'pile', tf: 36, wt_depth: 6, col_DL: 20, col_WL: -10, col_Ldist: 5 }, c7: { ...A, fnd_type: 'pile', tf: 36, wt_depth: 6, kh: 0.1 },
 c8: { col_DL: 20, col_LL: 5, col_WL: -15, col_Ldist: 2, h_proj: 3, wt_mode: 'depth', wt_depth: 2, uplift_mode: 'triangular', toe_hook: true },
 c9: { ...A, col_DL: 20, col_LL: 10, col_SL: 5, col_WL: -15, col_Ldist: 2, aashto_ep_cond: 'atrest', kh: 0.1, bar_enable: true, aashto_ish_enable: true, aashto_shear_method: 'general', toe_hook: true },
 d1: { ...A, aashto_ep_method: 'rankine', beta: 15, wt_depth: 5, incl_hydro: true, aashto_base_fric: 'manual', aashto_delta_b: 22, aashto_qn_mode: 'manual', aashto_qR: 6000, aashto_heq_dist: 0.5, aashto_serv_ko: true, kh: 0.2, kv: 0.1 },
 d2: { mu_method: 'twothirds', heel_basis: 'norelief', aci_ecc_limit: 'b6', Hs: 20, Lt: 4, Lh: 6, ts_bot: 24, tf: 24, bar_enable: true, aci_ftg_nolams: true, kh: 0.2, kv: 0.1 },
 d3: { ...A, Hs: 22, Lt: 3, Lh: 7, ts_bot: 26, tf: 30, aashto_ct_enable: true, bar_enable: true, aashto_ct_dist: 'section', aashto_ct_tl: 'tl5', wt_depth: 8, incl_hydro: true, uplift_mode: 'triangular', col_DL: 10, col_Ldist: 4 },
 d4: { Lt: 1, Lh: 4, q_sur: 300 }, d5: { ...A, Lt: 1, Lh: 4, q_sur: 300 }, d6: { ...A, fnd_type: 'pile', tf: 36, pile_nrows: 3, col_DL: 20, col_WL: -10, col_Ldist: 5, aashto_ct_enable: true, bar_enable: true, use_shear_key: true, incl_passive: true },
 d7: { use_shear_key: true, dk: 30, incl_passive: true, Df_add: 2, kh: 0.1, beta: 20, ovr_bar_s1: 9, ovr_spc_s1: 4 },
 e1: { ...A, massdot_ftg: true, heel_basis: 'norelief', beta: 5, q_sur: 250, aashto_ll_surcharge: false, aashto_ish_enable: true, aashto_batter: 5, kh: 0.15, use_shear_key: true, incl_passive: true },
 e2: { ...A, aashto_ecc_limit: 'rock', aashto_ct_enable: true, bar_enable: true, aashto_ct_tl: 'tl4', kh: 0.2, col_DL: 15, col_LL: 8, col_Ldist: 5, aashto_traffic_dir: 'perpendicular' },
 e3: { ...A, Hs: 24, Lt: 5, Lh: 11, ts_bot: 30, ts_top: 12, tf: 36, beta: 20, aashto_ep_cond: 'atrest', yl_enable: true, yl_loc: 'end', aashto_ct_enable: true, bar_enable: true, wt_depth: 10, incl_hydro: true },
 e4: { Hs: 6, Lt: 1, Lh: 2.5, ts_bot: 10, ts_top: 8, tf: 12, q_sur: 100 }, e5: { ...A, Hs: 6, Lt: 1, Lh: 2.5, ts_bot: 10, ts_top: 8, tf: 12, aashto_shear_method: 'simplified' },
 k1: { ...A, use_shear_key: true, incl_passive: true, aashto_ct_enable: true, bar_enable: true, kh: 0.1, q_sur: 100, wt_depth: 7, incl_hydro: true, col_DL: 10, col_WL: -8, col_Ldist: 4, aashto_eta: 1.05 }, k2: { use_shear_key: true, incl_passive: true, kh: 0.1, col_DL: 10, col_WL: -8, col_Ldist: 4 },
 e6: { fnd_type: 'pile', tf: 36, pile_nrows: 3, kh: 0.15, use_shear_key: true, incl_passive: true, q_sur: 250, beta: 10, bar_enable: true },
 // RVTS: inputs with decimals: a printed line that rounds them does not give its value
 f1: { gamma_s: 122.5, phi: 32.5, gamma_c: 147.5, q_sur: 252.5, beta: 7.5, Hs: 13.25, tf: 19.5, ts_bot: 17.5, ts_top: 11.5, Lt: 2.75, Lh: 7.25, kh: 0.075, wt_depth: 6.25, incl_hydro: true, use_shear_key: true, dk: 13.5, key_bk: 11.5, incl_passive: true, col_DL: 12.5, col_LL: 7.5, col_Ldist: 4.5, Df_add: 1.5 },
 f2: { ...A, gamma_s: 122.5, phi: 32.5, gamma_c: 147.5, q_sur: 52.5, beta: 7.5, Hs: 13.25, tf: 19.5, ts_bot: 17.5, ts_top: 11.5, Lt: 2.75, Lh: 7.25, kh: 0.075, wt_depth: 6.25, incl_hydro: true, use_shear_key: true, dk: 13.5, key_bk: 11.5, incl_passive: true, col_DL: 12.5, col_LL: 7.5, col_Ldist: 4.5, Df_add: 1.5, bar_enable: true, aashto_ct_enable: true, h_proj: 1.25 },
 f3: { fnd_type: 'pile', tf: 37.5, gamma_s: 122.5, phi: 32.5, gamma_c: 147.5, q_sur: 252.5, beta: 7.5, Hs: 13.25, ts_bot: 17.5, ts_top: 11.5, Lt: 2.75, Lh: 7.25, kh: 0.075 } };
const pick = (process.argv[2] && !process.argv[2].startsWith('-') ? process.argv[2].split(',') : Object.keys(all)), OFF = ['d3', 'd5'];   // OFF: the factored resultant is off the base
let bad = 0; const check = (ok, m) => { console.log((ok ? '  ok   ' : '  FAIL ') + m); if (!ok) bad++; };
const { b, p, errs } = await openPage(path.join(REPO, 'Retaining Wall Designer.html'), { vw: 1500, vh: 900 }); await p.waitForTimeout(800);
for (const nm of pick) {
  const q = await p.evaluate(async o => { window.F0 = window.F0 || snapshotFields(); restoreFields(window.F0); for (const [k, v] of Object.entries(o)) { const e = document.getElementById(k); if (!e) throw new Error('no input ' + k); if (e.type === 'checkbox') e.checked = v; else e.value = v; } onInputChange(); syncConditionalUI();
    const w = ms => new Promise(r => setTimeout(r, ms)), dirty = [], RE = /.{0,40}(NaN|undefined|\[object|∞).{0,20}/s, off = [];
    const raw = [], rel = [], num = s => parseFloat(s.replace(/,/g, '').replace('−', '-'));
    const scan = (e, t) => { const T = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n; while ((n = T.nextNode())) { const m = /[A-Za-zα-ωΑ-Ω]′?_\{?[A-Za-z0-9]+/.exec(n.nodeValue); if (m && !n.parentElement.closest('.katex,.eq-tex,script,style,svg,textarea')) raw.push(t + ': ' + n.nodeValue.trim().slice(Math.max(0, m.index - 15), m.index + 25)); }
      e.querySelectorAll('td').forEach(c => { if (c.querySelector('.katex')) return; for (const m of c.textContent.matchAll(/([−-]?\d[\d.,]*)\s*(?:in²\/ft|kip-ft\/ft|kip\/ft|ksf|psf|ft|in|kip)?\s*(≤|≥|<|>)\s*([−-]?\d[\d.,]*)/g)) { const a = num(m[1]), b = num(m[3]); if (!(/[≤<]/.test(m[2]) ? a <= b : a >= b)) rel.push(t + ': ' + m[0]); } }); };
    for (const t of ['overview', 'stability', 'stem', 'footing', 'piles', 'rebar', 'report']) { document.querySelector(`.tab-btn[data-tab="${t}"]`).click(); await w(t === 'report' ? 900 : 60); if (t !== 'report') { rwSubDom(document.getElementById('tab-' + t)); }; const e = document.getElementById('tab-' + t); scan(e, t); const m = RE.exec(e.innerText), k = e.querySelector('.katex-error,.rp-bad'); if (m) dirty.push(t + ': ' + m[0]); if (k) dirty.push(t + ': ' + (k.title || k.textContent).slice(0, 80)); if (t === 'stability' || t === 'report') off.push(/unstable/.test(e.innerText)); }
    const d = document.getElementById('rwDash').innerText, m = RE.exec(d); if (m) dirty.push('summary: ' + m[0]); off.push(/unstable|off the base/.test(d));
    /* WHERE under the equations: each value against the one that stands in the line at the place of the symbol */
    const wh = []; let nw = 0; const SS = rwStepSet(_R), hd = document.createElement('div');
    for (const sc of Object.keys(SS.by)) SS.by[sc].steps.forEach((s, i, L) => { const pos = rwPosVals(s); hd.innerHTML = rwWhereRows(_R, SS, sc, i, L, new Set());
      hd.querySelectorAll('tr').forEach(r => { const y = r.children[0].innerHTML, k = Object.keys(pos).find(q => rwTexLite(q) === y), v = r.children[2].textContent, m = /^([−-]?[\d.]+)(.*)$/.exec(v.replace(/,/g, '')); nw++;
        if (k && !(m && rwInSub(pos[k].t.replace('−', '') + (pos[k].u ? '\\text{' + pos[k].u + '}' : ''), num(m[1]), m[2]))) wh.push(sc + '/' + s.id + ' ' + r.children[0].textContent + ' ' + v + ' for ' + pos[k].t); }); });
    const soil = _R.pileFtg ? Object.entries(_R.checks).filter(([k, c]) => /^(ot|sliding|ecc|bearing|eeSl|eeEcc|eeBrg)/.test(k) && !c.ok).map(([k]) => k) : [];
    if (!RWRP.doc) return { fatal: document.getElementById('tab-report').innerText.slice(0, 200) }; const M = RWRP.doc.model.sections, S = rwrSymbols(M);
    return { raw: [...new Set(raw)], rel: [...new Set(rel)], wh, nw, nomean: RW_NOMEAN.slice(), soil, dirty, off, miss: S.missing, n: S.rows.length, st: M.flatMap(s => s.subs.flatMap(u => u.items.filter(i => i.steps).flatMap(i => i.steps.map(t => ({ at: u.title, id: t.id, sub: t.sub, value: t.value, unit: t.unit, d: t.d }))))) }; }, all[nm]);
  if (q.fatal) { check(false, `${nm}: no report — ${q.fatal}`); continue; }
  const wr = q.st.map(x => [x, checkStep(x)]).filter(x => x[1]), wd = q.st.filter(x => x.sub).length;
  check(wd >= 120 && !wr.length, `${nm}: ${wd} substituted lines give their values, with units` + (wr.length ? ' — ' + wr.slice(0, 4).map(([x, m]) => x.at + ' [' + x.id + '] ' + m).join(' | ') : ''));
  check(q.n > 40 && !q.miss.length, `${nm}: ${q.n} symbols listed` + (q.miss.length ? '; without a meaning: ' + q.miss.join('  ') : ''));
  check(!q.dirty.length, `${nm}: tabs, summary and Report clean` + (q.dirty.length ? ' — ' + q.dirty.join(' | ') : ''));
  check(q.nw > 60 && !q.wh.length && !q.nomean.length, `${nm}: ${q.nw} symbols explained under the equations, each value as in the line` + (q.wh.length ? ' — ' + q.wh.slice(0, 4).join(' | ') : '') + (q.nomean.length ? '; without a meaning: ' + q.nomean.join('  ') : ''));
  check(!q.raw.length && !q.rel.length && !q.soil.length, `${nm}: subscripts set, relation signs true` + (q.raw.length ? ' — raw: ' + q.raw.slice(0, 4).join(' | ') : '') + (q.rel.length ? ' — false: ' + q.rel.slice(0, 4).join(' | ') : '') + (q.soil.length ? ' — soil checks on piles: ' + q.soil : ''));
  if (OFF.includes(nm)) check(q.off.every(Boolean), `${nm}: the resultant off the base is said in words on the tab, in the Report and in the summary ${JSON.stringify(q.off)}`);
}
const F0 = await p.evaluate(() => window.F0), re = [], n0 = errs.length;
for (const nm of pick) {
  const n1 = errs.length;
  await p.evaluate(([F0, o]) => { restoreFields(F0); for (const [k, v] of Object.entries(o)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = v; else e.value = v; } localStorage.setItem(AUTO_KEY, JSON.stringify({ fields: snapshotFields(), ts: Date.now(), name: '' })); }, [F0, all[nm]]);
  await p.reload(); await p.waitForTimeout(250);
  const ok = await p.evaluate(o => !!window._R && !window._R.fatal && Object.entries(o).every(([k, v]) => { const e = document.getElementById(k); return e.type === 'checkbox' ? e.checked === v : String(e.value) === String(v); }), all[nm]);
  if (!ok || errs.length > n1) re.push(nm + ': ' + (errs.slice(n1)[0] || 'not restored'));
}
check(!re.length, `${pick.length} walls reopen from the autosave with their results and without a page error` + (re.length ? ' — ' + re.join(' | ') : ''));
check(!n0, 'no page errors' + (n0 ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); console.log(bad ? `FAILED ${bad}` : 'all ok'); process.exit(bad ? 1 : 0);
