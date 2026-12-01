#!/usr/bin/env node
// LL & DL Distribution (lldf.html): LLOW (2026-12-01) the bridge owner (DOT) rules. Headless Chromium, file://:
//   1. the fresh page opens as MassDOT (its dead-load method as before); a project saved before (no inputs.owner) opens as AASHTO with its own
//      dead-load method kept (no default applied on opening);
//   2. RIDOT: the 60 / 40 method and FWS 35 psf are set; DW = 35 psf × roadway / N_b per beam; save / restore keeps the owner;
//   3. RIDOT 4.4.1 warnings: skew 45° (recommended), 65° (required);
//   4. RIDOT 3.4.1.1.1 with a mountable 8 in sidewalk: case 1 (faces at the curbs, the sidewalk ignored) is worked and each design factor is the
//      larger of the two cases, equal to SharedLLDF.computeBridge with case 1's faces; the cases table is shown; a 10 in sidewalk: one case;
//   5. stay-in-place forms 15 psf, b_f 16 in: DC1 of B2 grows by 15/1000 × (9.75 − 1.333) = 0.12625 klf; 6. CTDOT: unit weights 0.155; no errors.
//   node tests/smoke/lldf-owner.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const ev = (id, v) => p.evaluate(([id, v]) => { const e = $(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); run(); }, [id, v]);
  check(await p.evaluate(() => $('owner').value === 'MassDOT' && $('mdMethod').value === 'massdot'), '1. fresh page: MassDOT, pile-cap');
  const snap = await p.evaluate(() => { const o = serialize(false); delete o.inputs.owner; o.inputs.appurt.method = 'massdot'; return JSON.stringify(o); });
  await p.evaluate(s => applyState(JSON.parse(s)), snap);
  check(await p.evaluate(() => $('owner').value === 'AASHTO' && $('mdMethod').value === 'massdot'), '1. old project: AASHTO, its own method kept');
  await ev('owner', 'RIDOT');
  const r = await p.evaluate(() => { const D = window.MD.distribute(readInputs(), window.lldfLast.R.geo), g = window.lldfLast.R.geo; return { m: $('mdMethod').value, f: $('fwsPsf').value, dw: D.rows.map(x => x.dw), w: g.roadway, N: g.pos.length }; });
  check(r.m === 'ridot' && r.f === '35' && r.dw.every(v => Math.abs(v - 0.035 * r.w / r.N) < 1e-9), `2. RIDOT: 60 / 40, FWS 35 psf, DW ${r.dw[0].toFixed(4)} = 0.035 × ${r.w} / ${r.N}`);
  const s2 = await p.evaluate(() => JSON.stringify(serialize(false))); await p.evaluate(() => { $('owner').value = 'AASHTO'; }); await p.evaluate(s => applyState(JSON.parse(s)), s2);
  check(await p.evaluate(() => $('owner').value === 'RIDOT'), '2. save / restore keeps the owner');
  await ev('skew', 45); check(await p.evaluate(() => window.lldfLast.R.warnings.some(w => /RIDOT BDM 4\.4\.1: skew θ = 45° > 40°/.test(w.msg) && w.level === 'info')), '3. skew 45°: refined analysis recommended');
  await ev('skew', 65); check(await p.evaluate(() => window.lldfLast.R.warnings.some(w => /RIDOT BDM 4\.4\.1: skew θ = 65° ≥ 60°/.test(w.msg) && w.level === 'warn')), '3. skew 65°: refined analysis required');
  await ev('skew', 0);
  await ev('swIncL', true); await ev('swL', 6); await ev('swThkL', 8);
  const c = await p.evaluate(() => { const L = window.lldfLast, q = readInputs(), A = SharedLLDF.computeBridge(q), B = SharedLLDF.computeBridge(Object.assign({}, q, { rL: q.ridotCase.rL, rR: q.ridotCase.rR }));
    return { ok: L.R.members.every((m, j) => Math.abs(m.gM - Math.max(A.members[j].gM, B.members[j].gM)) < 1e-12 && Math.abs(m.gV - Math.max(A.members[j].gV, B.members[j].gV)) < 1e-12),
      g: L.R.members.map(m => m.gM.toFixed(4)).join(' '), c1: B.members[0].gM.toFixed(4), c2: A.members[0].gM.toFixed(4), rL: q.ridotCase.rL, tbl: !!document.querySelector('#ridotCases table') }; });
  check(c.ok && c.tbl && c.rL === 1.5, `4. RIDOT 3.4.1.1.1: max of case 1 (B1 ${c.c1}) and case 2 (B1 ${c.c2}); g_M ${c.g}`);
  // RIDOT 3.4.1.1.2 / #1730 Q3: case 2, the pedestrian load as one more loaded lane for m on B1 (it takes the PL): rigid 2 lanes 1.00 → 0.85:
  // 0.85 × 0.6667 = 0.5667 (was 0.6667); case 1 (0.8923) still governs B1
  await ev('pedPsf', 75);
  const q3 = await p.evaluate(() => { const r = window.lldfLast.R.ridot; return { pedJ: r.pedJ, c2: r.rows[0].c2.gM, g: window.lldfLast.R.members[0].gM }; });
  check(q3.pedJ && q3.pedJ[0] && Math.abs(q3.c2 - 0.85 * (2 / 5 + 19.5 * ((19.5 - 2) - 5 + (19.5 - 2) - 17) / 950.625)) < 1e-9 && Math.abs(q3.g - 0.8923) < 5e-5, `4. pedestrian lane for m: B1 case 2 g_M ${q3.c2.toFixed(4)}, design ${q3.g.toFixed(4)}`);
  await ev('swThkL', 10); check(await p.evaluate(() => !readInputs().ridotCase && !window.lldfLast.R.ridot), '4. a 10 in sidewalk (not mountable): one case');
  const d0 = await p.evaluate(() => window.MD.distribute(readInputs(), window.lldfLast.R.geo).rows[1].dc1);
  await ev('sipPsf', 15); await ev('sipBf', 16);
  const d1 = await p.evaluate(() => window.MD.distribute(readInputs(), window.lldfLast.R.geo).rows[1].dc1);
  // LLMD (2026-12-01): b_f also weighs the haunch into DC1 (MassDOT 3.5.3.3): + t_h/12 × b_f/12 × γ_c (fresh page t_h 2 in: +0.03333 klf)
  const th = await p.evaluate(() => +$('th').value || 0);
  check(Math.abs(d1 - d0 - 0.015 * (9.75 - 16 / 12) - th / 12 * 16 / 12 * 0.15) < 1e-9, `5. SIP (+ the haunch, LLMD): B2 DC1 ${d0.toFixed(4)} → ${d1.toFixed(4)}`);
  // item 21: the pedestrian load on the walkable width (6 ft sidewalk, 18 in curb at the edge, 75 psf): 0.075 × 4.5 = 0.3375 klf at 3.75 ft
  await ev('swThkL', 8); await ev('pedPsf', 75);
  const pl = await p.evaluate(() => window.MD.allLoads(readInputs(), window.lldfLast.R.geo).find(L => L.id === 'pedL'));
  check(pl && Math.abs(pl.plf - 0.3375) < 1e-9 && Math.abs(pl.x - 3.75) < 1e-9, `item 21: pedestrian ${pl && pl.plf} klf at ${pl && pl.x} ft`);
  // item 20: a W pick in the entered basis takes n = 29,000 / E_c(4 ksi) = 7.27
  await ev('kgMode', 'entered'); await ev('fcDeck', 4); await ev('stdSection', 'w36x150');
  check(await p.evaluate(() => $('n').value === '7.27'), 'item 20: W pick n = 7.27');
  await ev('owner', 'CTDOT'); check(await p.evaluate(() => $('uwConc').value === '0.155' && $('uwWS').value === '0.155' && $('mdMethod').value === 'aashto'), '6. CTDOT defaults');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
