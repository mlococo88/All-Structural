#!/usr/bin/env node
// Retaining Wall Designer: prefabricated modular block wall (PMBW, 2026-12-31). Headless Chromium, file://, pinned libraries.
//  1. a stack of solid blocks without setback, friction or a pad gives the results of the mass-concrete gravity wall of the same outline;
//  2. every tab and the Report in both code modes: no NaN / undefined, no KaTeX error, every worked step gives its value with units;
//  3. drawings and DXF, Analysis diagram, 3D view, save and reopen, error banner, the inputs of the other wall types hidden.
// The hand checks and the published examples are in tests/engine/retwall-block.test.mjs.
//   node tests/smoke/retaining-wall-block.mjs [--shots <dir>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
import { checkStep } from '../step-check.mjs';

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let bad = 0; const check = (ok, m) => { console.log((ok ? '  ok   ' : '  FAIL ') + m); if (!ok) bad++; };
const { b, p, errs } = await openPage(path.join(REPO, 'Retaining Wall Designer.html'), { vw: 1600, vh: 1100, dsf: shots ? 2 : 1 });
await p.waitForTimeout(1500);
await p.evaluate(() => { window.gset = o => { for (const [k, v] of Object.entries(o)) { const e = document.getElementById(k); if (!e) throw new Error('no input ' + k); if (e.type === 'checkbox') e.checked = v; else e.value = v; } syncConditionalUI(); }; window.F0 = snapshotFields(); });

console.log('against the mass-concrete gravity wall');
// 5 courses of 72 in x 18 in x 48 in solid blocks (150 pcf: 6 x 1.5 x 4 x 150 = 5400 lb), no setback, no friction, no pad, no surcharge on top: a 6 ft x 7.5 ft rectangle on the soil
const same = { grav_H: 7.5, grav_bt: 6, grav_xf: 0, grav_xb: 0, grav_tf: 0, grav_Lt: 0, grav_Lh: 0, grav_Df: 1, grav_ep: 'coulomb', grav_delta: 0, pmb_w1: 72, pmb_W1: 5400, pmb_s1: 0, pmb_dm: 'zero', pmb_tp: 0, pmb_pj: 0, pmb_Df: 1, pmb_top: false };
for (const [nm, o] of [['ACI', {}], ['ACI, water, surcharge, slope, passive', { wt_depth: 4, q_sur: 100, beta: 8, incl_passive: true }], ['ACI, seismic', { kh: 0.1 }], ['AASHTO', { design_basis: 'AASHTO' }], ['AASHTO, water, seismic', { design_basis: 'AASHTO', wt_depth: 4, kh: 0.1, incl_passive: true, aashto_gamma_eq: 0.5 }]]) {
  const d = await p.evaluate(o => { const get = () => { const r = window._R; if (r.fatal) return { fatal: JSON.stringify(r.errors) }; const F = v => (isFinite(v) ? v : 'infinite'), S = r.st, L = r.lr; return S && !r.isAASHTO ? { V: S.svc.V, H: S.svc.H, OT: S.FOT, SL: S.FSL, q: S.q.max, ...(S.E ? { OTE: S.FOTE, SLE: S.FSLE, qE: S.qE.max } : {}) } : { H: L.mn.H, R: L.Rs, e: L.e, q: F(L.qx.q), qi: F(L.qi.q), ...(L.ee1 ? { s0: L.ee1.cs[0].dS, s1: L.ee1.cs[1].dS, e1: L.ee1.cs[1].e, b0: F(L.ee1.cs[0].dB), b1: F(L.ee1.cs[1].dB) } : {}) }; };
    restoreFields(window.F0); gset({ ...o, wall_type: 'gravity' }); const a = get(); gset({ wall_type: 'block' }); return [a, get()]; }, { ...same, ...o });
  const off = Object.keys(d[0]).filter(k => d[0][k] !== d[1][k] && !(Math.abs(d[0][k] - d[1][k]) <= 1e-9 * Math.max(1, Math.abs(d[0][k]))));
  check(!d[0].fatal && !d[1].fatal && !off.length, `${nm}: ${Object.keys(d[0]).length} results equal` + (off.length || d[0].fatal ? ' — ' + JSON.stringify(d) : ''));
}

console.log('the page');
const TABS = ['overview', 'stability', 'stem', 'diagram', 'threed', 'drawings', 'report'];
const two = { pmb_ng: 2, pmb_n1: 3, pmb_w1: 60, pmb_W1: 2400, pmb_V1: 10, pmb_xc1: 28, pmb_xi1: 33, pmb_n2: 3, pmb_w2: 28, pmb_W2: 1350, pmb_V2: 4, pmb_s1: 1.625, pmb_s2: 1.625, phi: 34, pmb_lam: 40 };
const all = { ...two, wt_depth: 5, q_sur: 100, kh: 0.1, beta: 5, incl_passive: true, col_DL: 1, aashto_gamma_eq: 0.5 }, dec = { ...two, gamma_s: 122.5, phi: 32.5, gamma_c: 147.5, q_sur: 252.5, beta: 7.5, wt_depth: 5.5, kh: 0.075, qa: 3250.5, pmb_W1: 2412.5, pmb_V1: 10.35, pmb_gi: 107.5, pmb_phii: 35.5, pmb_au: 125.5, pmb_lam: 36.25, pmb_vmax: 4200.5, pmb_tp: 7.5, pmb_pj: 4.5 };
const pages = [['ACI default', {}], ['AASHTO default', { design_basis: 'AASHTO' }], ['ACI two block types', two], ['ACI everything', { ...all, pmb_pad: 'conc' }], ['AASHTO everything', { ...all, design_basis: 'AASHTO' }],
  ['ACI, inputs with decimals', dec], ['AASHTO, inputs with decimals', { ...dec, design_basis: 'AASHTO' }],
  ['four block types, existing wall', { ...two, pmb_ng: 4, pmb_n3: 2, pmb_w3: 24, pmb_W3: 1100, pmb_n4: 1, pmb_w4: 24, pmb_h4: 9, pmb_W4: 500, grav_use: 'existing' }],
  ['one course, no pad', { pmb_n1: 1, pmb_tp: 0, pmb_pj: 0, pmb_Df: 0.5 }], ['manual friction, top surcharge off', { pmb_dm: 'manual', pmb_delta: 20, pmb_top: false, q_sur: 150 }],
  ['tall weak wall', { pmb_n1: 14, pmb_w1: 24, pmb_W1: 1700, design_basis: 'AASHTO', kh: 0.2 }], ['water over the joints, triangular uplift', { wt_depth: 1, uplift_mode: 'triangular', kh: 0.1 }]];
for (const [nm, o] of pages) {
  const n = await p.evaluate(o => { restoreFields(window.F0); gset({ wall_type: 'block', ...o }); const c = Object.values(window._R.checks); return [window._R.fatal, c.length, c.filter(x => !x.ok).length]; }, o), out = [];
  for (const t of TABS) { await p.click(`.tab-btn[data-tab="${t}"]`); await p.waitForTimeout(120);
    const q = await p.evaluate(t => { const e = document.getElementById('tab-' + t), x = e.innerText; return { len: x.length, nan: (x.match(/.{0,40}(NaN|undefined|\[object|∞).{0,20}/s) || [''])[0], kx: [...e.querySelectorAll('.katex-error,.rp-bad')].map(q => (q.title || '') + q.textContent).join(' ; '), raw: t === 'threed' ? '' : (x.match(/.{0,20}(x_\{|λ_u|P_A|φ_τ).{0,20}/) || [''])[0], other: (x.match(/cantilever retaining|mass[- ]concrete|unreinforced/i) || [''])[0] }; }, t);
    if (q.len < 60 || q.nan || q.kx || q.raw || q.other) out.push(t + ' ' + JSON.stringify(q));
    if (shots) await p.screenshot({ path: path.join(shots, `${nm.replace(/\W+/g, '-')}-${t}.png`) }); }
  const st = await p.evaluate(() => RWRP.doc.model.sections.flatMap(s => s.subs.flatMap(q => q.items.filter(i => i.type === 'steps').flatMap(i => i.steps.map(t => ({ at: q.title, id: t.id, sub: t.sub, value: t.value, unit: t.unit, d: t.d }))))));
  const wr = st.map(x => [x, checkStep(x)]).filter(x => x[1]), wd = st.filter(x => x.sub).length;
  check(wd >= 25 && !wr.length, `${nm}: ${wd} substituted lines of the Report give their values, with units` + (wr.length ? ' — ' + wr.slice(0, 4).map(([x, m]) => x.at + ' [' + x.id + '] ' + m).join(' | ') : ''));
  const dr = await p.evaluate(() => { const B = rwdwBuild(window._R, { fill: 'color' }), v = SharedDxf.validate(B.D.toDXF({ ltscale: 1, insunits: 1 })); return [B.S.length, v.ok, v.ok ? '' : JSON.stringify(v).slice(0, 200)]; });
  check(!n[0] && !out.length && dr[0] === 3 && dr[1], `${nm}: ${n[1]} checks (${n[2]} fail), every tab, the Report and the ${dr[0]} sheets clean` + (out.length ? ' — ' + out.join(' | ') : '') + (dr[1] ? '' : ' — DXF ' + dr[2]));
}
const g3 = await p.evaluate(async two => { restoreFields(window.F0); gset({ wall_type: 'block', ...two }); const go = t => document.querySelector(`.tab-btn[data-tab="${t}"]`).click(), w = ms => new Promise(q => setTimeout(q, ms)), o = {};
  go('drawings'); await w(200); const D = document.getElementById('tab-drawings'); o.rebar = /RW-REBAR|bar list|dowel/i.test(D.innerText); go('threed'); await w(600); o.meshes = 0; _3d.scene.traverse(m => { if (m.isMesh) o.meshes++; }); o.leg = document.getElementById('tab-threed').innerText.includes('6 courses');
  o.fig = ['overview', 'stability'].every(t => document.querySelector('#tab-' + t + ' svg')); o.links = [...document.querySelectorAll('#tab-overview a')].filter(a => /Stability|Block joints/.test(a.textContent)).length; o.n = Object.keys(window._R.checks).length; return o; }, two);
check(!g3.rebar && g3.meshes > 15 && g3.leg && g3.fig && g3.links >= g3.n, '3D view, figures and the links to where each check is worked: ' + JSON.stringify(g3));

console.log('inputs, saving, errors');
const vis = await p.evaluate(() => { const v = s => [...document.querySelectorAll(s)].filter(e => getComputedStyle(e).display !== 'none').map(e => e.dataset.tab || e.dataset.target || e.id), F = (w, o) => { restoreFields(window.F0); gset({ wall_type: w, ...o }); return { tabs: v('.tab-btn').join(), secs: v('.sec-hd').join() }; };
  const B = F('block', { pmb_ng: 2 }), sh = id => getComputedStyle(document.getElementById(id)).display !== 'none', grp = [2, 3, 4].map(k => sh('grp_pmb_t' + k)), H = document.getElementById('hint_pmb_H').textContent; return { B, grp, H, G: F('gravity', {}), C: F('cantilever', {}) }; });
check(vis.B.tabs === 'overview,stability,stem,diagram,threed,drawings,report,manual' && /sec-blk,sec-blki,sec-blkj,sec-blkp/.test(vis.B.secs) && !/sec-grav|sec-geom|sec-ct|sec-barrier|sec-steel/.test(vis.B.secs), 'tabs and input cards of the block wall: ' + JSON.stringify(vis.B));
check(!/sec-blk/.test(vis.G.secs + vis.C.secs) && /sec-grav/.test(vis.G.secs) && /footing/.test(vis.G.tabs) && /sec-geom/.test(vis.C.secs) && vis.grp.join() === 'true,false,false' && /10\.50 ft from the leveling pad, 7 courses/.test(vis.H), 'its inputs are not shown for the other walls; the height hint: ' + vis.H);
const er = await p.evaluate(() => { const o = {}; restoreFields(window.F0); gset({ wall_type: 'block' }); for (const [k, v] of [['pmb_w1', ''], ['pmb_W1', 0], ['pmb_n1', 2.5], ['pmb_s1', 45], ['pmb_share', 120], ['pmb_lam', 95], ['col_WL', 2]]) { const e = document.getElementById(k), v0 = e.value; gset({ [k]: v }); o[k] = window._R.fatal && e.dataset.rwie === 'e' && ['overview', 'stability', 'stem'].every(t => document.querySelector('#tab-' + t + ' .rwie-box')); gset({ [k]: v0 }); } o.after = !window._R.fatal; return o; });
check(Object.values(er).every(Boolean), 'inputs that cannot be used: field marked, banner on every tab: ' + JSON.stringify(er));
const sv = await p.evaluate(() => { restoreFields(window.F0); gset({ wall_type: 'block' }); const k0 = Object.keys(snapshotFields()).filter(k => /^pmb_/.test(k)); gset({ pmb_n1: 6, pmb_au: 300, pmb_top: false }); const s = snapshotFields(); restoreFields(window.F0); const back = ['wall_type', 'pmb_n1', 'pmb_au'].map(i => document.getElementById(i).value).join(), c = JSON.stringify([window._R.FOS_OT, window._R.FOS_SL]);
  restoreFields(JSON.parse(JSON.stringify(s))); const re = [window._R.H, window._R.g.blk.au, document.getElementById('pmb_top').checked]; restoreFields(window.F0); return { k0, s: Object.keys(s).filter(k => /^pmb_|^wall_type/.test(k)), back, re, c: c === JSON.stringify([window._R.FOS_OT, window._R.FOS_SL]), f0: Object.keys(window.F0).some(k => /^pmb_/.test(k)) }; });
check(!sv.k0.length && !sv.f0 && sv.s.sort().join() === 'pmb_au,pmb_n1,pmb_top,wall_type' && sv.back === 'cantilever,5,0' && sv.re.join() === '9,300,false' && sv.c, 'saved only when changed; a saved block wall reopens; an older project opens as it was: ' + JSON.stringify(sv));
const wn = await p.evaluate(() => { restoreFields(window.F0); gset({ wall_type: 'block' }); const t = () => document.getElementById('tab-overview').innerText, a = /placeholders/.test(t()); gset({ pmb_au: 400, pmb_lam: 35 }); return [a, /placeholders/.test(t())]; });
check(wn[0] && !wn[1], 'the interface shear placeholders are called out until they are replaced');
await p.evaluate(() => { restoreFields(window.F0); gset({ wall_type: 'block', pmb_n1: 6 }); }); await p.waitForTimeout(1500);   // autosave, then a results window
const w = await p.context().newPage(); await w.goto(p.url().split(/[?#]/)[0] + '?popout=stem'); await w.waitForTimeout(2500);
const po = await w.evaluate(() => ({ b: !!window._R.blk, H: window._R.H, t: /All joints/i.test(document.getElementById('tab-stem').innerText) })); await w.close();
check(po.b && po.H === 9 && po.t, 'reopened from the autosave in a results window: ' + JSON.stringify(po));
check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
await b.close(); console.log(bad ? `${bad} failure(s)` : 'all ok'); process.exit(bad ? 1 : 0);
