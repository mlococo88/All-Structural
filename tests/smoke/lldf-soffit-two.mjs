#!/usr/bin/env node
// LL & DL Distribution (lldf.html), 2026-12-03 (engineer's decisions). Headless Chromium, file://:
//   1. LLTW, "two adjacent beams", a load outside the exterior beam: 5 beams at 8 ft, overhangs 3 ft, an added DC2 line load
//      0.50 klf at 1.0 ft from the left deck edge: a = 2.0 ft, S = 8 ft: B1 0.50(1 + 2/8) = 0.625 klf; B2 −0.125 → 0 (relief ignored);
//      the mirror load at 1.0 ft from the right edge: B5 0.625, B4 0; a load between B1 and B2 (x = 7 ft): 0.25 / 0.25 (unchanged);
//      the 4D step and the Report steps are shown;
//   2. LLSOF, overhang soffit concrete (MassDOT 3.5.3.3): overhangs 3.5 ft, t_s 8 in, b_f 0, t_fascia 8 in, t_flange 12 in, 0.150 kcf:
//      w = 0.150 × 3.5 × 2/12 = 0.0875 klf on B1 only; with b_f 16 in: L = 3.5 − 16/24 = 2.8333 ft, w = 0.0708 klf; one depth 0 = none;
//      the inputs save and restore (serialize / applyState); a project without them restores 0;
//   3. LLC2, MassDOT Case II in the Report (Summary section) with the sidewalk; no console errors.
//   node tests/smoke/lldf-soffit-two.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-9) => Math.abs(a - b) < t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) { if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } if (k === 'userLoads') { state.userLoads = x; continue; } const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const dist = () => p.evaluate(() => { const D = window.MD.distribute(readInputs(), window.lldfLast.R.geo); return { dc1: D.rows.map(r => r.dc1), dc2: D.rows.map(r => r.dc2), per: D.perLoad.filter(q => !q.L.auto).map(q => Array.from(q.r)), sof: D.sof }; });
  const bare = { curbL: false, curbR: false, railL: false, railR: false, swIncL: false, swIncR: false, medW: 0, wsThk: 0, pedPsf: 0, fwsPsf: 0, sipPsf: 0, sipBf: 0, th: 0 };
  // 1. two adjacent beams
  await set({ ...bare, spacings: [8, 8, 8, 8], OL: 3, OR: 3, userLoads: [
    { id: 'u1', desc: 'Outside left', cat: 'DC2', x: 1.0, plf: 0.5, dist: 'two' },
    { id: 'u2', desc: 'Outside right', cat: 'DC2', x: 37.0, plf: 0.5, dist: 'two' },
    { id: 'u3', desc: 'Between B1 B2', cat: 'DC2', x: 7.0, plf: 0.5, dist: 'two' }] });
  let d = await dist();
  check(near(d.per[0][0], 0.625) && d.per[0][1] === 0, `1. left: B1 ${d.per[0][0].toFixed(4)} = 0.50(1 + 2/8), B2 ${d.per[0][1]} (was −0.125)`);
  check(near(d.per[1][4], 0.625) && d.per[1][3] === 0, `1. right: B5 ${d.per[1][4].toFixed(4)}, B4 ${d.per[1][3]}`);
  check(near(d.per[2][0], 0.25) && near(d.per[2][1], 0.25), '1. load between B1 and B2: 0.25 / 0.25 (unchanged)');
  check(d.dc2.every(v => v >= 0) && near(d.dc2[1], 0.25), `1. B2 DC2 ${d.dc2[1].toFixed(4)} (before 0.25 − 0.125 = 0.125)`);
  const steps = await p.evaluate(() => Array.from(document.querySelectorAll('#dlSteps .calcstep .cs-title')).map(e => e.textContent).filter(t => /Two adjacent beams, a load outside/.test(t)).length);
  check(steps === 2, `1. 4D steps for both outside loads (${steps})`);
  // 2. soffit concrete
  await set({ ...bare, spacings: [9, 9, 9, 9], OL: 3.5, OR: 3.5, ts: 8, uwConc: 0.150, userLoads: [] });
  const d0 = await dist();
  await set({ sofFL: 8, sofBL: 12 }); d = await dist();
  check(near(d.dc1[0] - d0.dc1[0], 0.150 * 3.5 * 2 / 12) && d.dc1.slice(1).every((v, i) => near(v, d0.dc1[i + 1])), `2. b_f 0: B1 DC1 +${(d.dc1[0] - d0.dc1[0]).toFixed(5)} klf (0.0875), other beams unchanged`);
  await set({ sipBf: 16 }); const d1 = await dist(); await set({ sofFL: 0 }); const d2 = await dist(); await set({ sofFL: 8 });
  check(near(d1.dc1[0] - d2.dc1[0], 0.150 * (3.5 - 16 / 24) * 2 / 12), `2. b_f 16 in: L = 2.8333 ft, w = ${(d1.dc1[0] - d2.dc1[0]).toFixed(5)} (0.0708)`);
  check(d2.sof.every(v => v === 0), '2. one depth 0: no soffit concrete');
  const rt = await p.evaluate(() => { const o = serialize(); const a = o.inputs.appurt; const saved = [a.sofFL, a.sofBL, a.sofFR, a.sofBR];
    $('sofFL').value = 0; $('sofBL').value = 0; applyState(JSON.parse(JSON.stringify(o))); const back = [+$('sofFL').value, +$('sofBL').value];
    const o2 = JSON.parse(JSON.stringify(o)); ['sofFL', 'sofBL', 'sofFR', 'sofBR'].forEach(k => delete o2.inputs.appurt[k]); applyState(o2);
    return { saved, back, old: [+$('sofFL').value, +$('sofBL').value] }; });
  check(rt.saved[0] === 8 && rt.saved[1] === 12 && rt.back[0] === 8 && rt.back[1] === 12 && rt.old[0] === 0 && rt.old[1] === 0, `2. saved ${rt.saved}, restored ${rt.back}; an older project restores ${rt.old}`);
  await set({ sofFL: 8, sofBL: 12 });
  // 3. Case II in the Report model
  await set({ ...bare, owner: 'MassDOT', spacings: [9.75, 9.75, 9.75, 9.75], OL: 4, OR: 4, curbL: true, curbWL: 18, swIncL: true, swL: 6, swThkL: 8, pedPsf: 75, sofFL: 0, sofBL: 0 });
  const r3 = await p.evaluate(() => { const L = window.lldfLast; const ii = L.R.mdsw && L.R.mdsw.caseII[0];
    const html = typeof window.lldfReportModel === 'function' ? JSON.stringify(window.lldfReportModel()) : null; return { gII: ii && ii.g, html }; });
  check(r3.gII > 0, `3. Case II g_II ${r3.gII && r3.gII.toFixed(4)}`);
  if (r3.html != null) check(/Case II, sidewalk beams \(Strength II\)/.test(r3.html) && /g_\{II\}/.test(r3.html), '3. Report: Case II section with its steps');
  else { const txt = await p.evaluate(async () => { const t = Array.from(document.querySelectorAll('#lxOutTabs .lx-tab')).find(e => /Report/i.test(e.textContent)); if (t) t.click(); await new Promise(r => setTimeout(r, 1500)); return document.body.innerText; });
    check(/MassDOT 3\.5\.3\.11 Case II, sidewalk beams \(Strength II\)/.test(txt), '3. Report tab: Case II section shown'); }
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
