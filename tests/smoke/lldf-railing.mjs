#!/usr/bin/env node
// LL & DL Distribution (lldf.html), RLFNC (2026-12-24, engineer: the railing "drawn like a real railing" (S3-MTL4), and "a snow fence or an
// electrification barrier on top of the railing or concrete barrier"). Headless Chromium, file://. Hand checks (MassDOT Bridge Manual Part II,
// April 2024, Dwg. 12.1.1 Note 10): S3-MTL4 85 lb/ft on a curb, 90 on a sidewalk; snow fence 11, electrification barrier 47 lb/ft;
// CP-MTL3 at a safety curb, 3 in HMA: 457 in² / 144 × 0.150 = 0.4760 klf (> 0.459); CF-MTL5 widened for a fence 698.78 in² -> 0.7279 klf (> 0.706).
//   1. a project without the new fields opens as before: S3-MTL4 (drawing), no fence, the same loads; ticking a railing changes no number;
//   2. picking a type, or "Use these", fills the load point, weight and face; a concrete barrier unticks its side's curb; other: nothing filled;
//   3. a fence is one more DC2 load at its place: Σ of the 60 / 40 shares = its weight; d_e, the lanes and the factors do not change;
//   4. the drawing: tubes 5 in at the sheet's heights, the fence's base on the top of what it overlaps, on the deck when moved clear of it;
//   5. a drag moves the fence; save and restore keep the new fields, and opening a project without them clears them;
//   6. Figure 1c and the Report: figure, worked weights, no NaN, no console errors.
//   node tests/smoke/lldf-railing.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); }, near = (a, b, t = 6e-4) => Math.abs(a - b) < t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(900);
  const set = o => p.evaluate(o => { for (const [k, v] of Object.entries(o)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } run(); }, o);
  const get = () => p.evaluate(() => { const v = k => $(k).value, L = window.lldfLast, D = MD.distribute(L.p, L.R.geo), A = MD.readAppurt();
    return { rail: ['railOffL', 'railPlfL', 'faceL'].map(v), curb: $('curbL').checked, note: $('railStdL').textContent, fnote: $('fenceStdL').textContent, de: L.R.geo.deL, NL: L.R.geo.NL, g: L.R.members.map(m => [m.gM, m.gV]), tot: D.rows.map(r => r.total),
      dc2: D.rows.map(r => r.dc2), loads: D.perLoad.map(q => [q.L.id, q.P, q.x, q.r]), E: MD.edgeParts(A, 'L'), fx: MD.fenceAt(A, 'L') }; });
  // 1.
  await set({ owner: 'RIDOT', mdMethod: 'ridot', pedPsf: 0 }); const g0 = await get();
  const old = await p.evaluate(() => { const o = JSON.parse(JSON.stringify(serialize(false))), a = o.inputs.appurt; ['L', 'R'].forEach(s => ['railType', 'fence', 'fenceX', 'fencePlf', 'fenceType'].forEach(k => delete a[k + s])); return JSON.stringify(o); });
  await p.evaluate(s => { applyState(JSON.parse(s)); }, old); let g = await get();
  check(JSON.stringify(g.loads) === JSON.stringify(g0.loads) && JSON.stringify(g.g) === JSON.stringify(g0.g), '1. a project without the new fields: the same loads and factors');
  await set({ railL: true }); g = await get(); check(g.rail.map(Number).join() === '1.5,0.05,0' && /0\.085 klf at 0\.83 ft, face 1\.50 ft\. Use these/.test(g.note), '1. ticking a railing changes no number; the MassDOT values are offered: ' + g.note);
  // 2.
  await p.evaluate(() => document.querySelector('button[data-rl="L"]').click()); g = await get(); check(near(+g.rail[0], 10 / 12) && near(+g.rail[1], 0.085) && near(+g.rail[2], 1.5) && g.curb, '2. S3-MTL4 on the 18 in curb: ' + g.rail);
  await set({ curbL: false, swIncL: true, swL: 6, swThkL: 8, railTypeL: 'S3-MTL4' }); g = await get(); check(near(+g.rail[1], 0.09) && near(+g.rail[2], 1.375), '2. on a sidewalk: 0.090 klf, face 16.5 in');
  await set({ swIncL: false, curbL: true, railTypeL: 'CP-MTL3' }); g = await get(); check(near(+g.rail[1], 0.476) && near(+g.rail[2], 17 / 12) && !g.curb, '2. CP-MTL3: 0.4760 klf, its curb unticked');
  await set({ railTypeL: 'CF-MTL5' }); let f0 = await get(); check(near(+f0.rail[1], 636.75 / 144 * 0.15), '2. CF-MTL5: 0.6633 klf');
  await set({ railTypeL: 'other' }); g = await get(); check(g.rail.join() === f0.rail.join() && g.note === '', '2. other: nothing filled');
  // 3.
  await set({ railTypeL: 'CP-MTL3' }); f0 = await get(); await set({ fenceL: true, fenceTypeL: 'MD-ELEC2' }); g = await get(); const q = g.loads.find(l => l[0] === 'fenceL');
  check(q && near(q[1], 0.047, 1e-9) && near(q[3].reduce((a, v) => a + v, 0), 0.047, 1e-9) && near(q[3][0], 0.6 * 0.047, 1e-9), `3. electrification barrier: DC2 0.047 klf, 60 % on B1 (${q && q[3][0].toFixed(4)})`);
  check(near(g.dc2.reduce((a, v) => a + v, 0) - f0.dc2.reduce((a, v) => a + v, 0), 0.047, 1e-9) && g.de === f0.de && g.NL === f0.NL && JSON.stringify(g.g) === JSON.stringify(f0.g), '3. Σ DC2 + 0.047; d_e, N_L and every factor unchanged');
  // 4.
  check(g.E.fence.on === 'rail' && g.E.fence.y0 === 35 && near(g.fx, 7.25 / 12), '4. it stands on the barrier top (35 in), 7.25 in from the edge');
  await set({ railTypeL: 'CF-MTL5' }); g = await get(); check(near(+g.rail[1], 0.7279), '4. CF-MTL5 under a fence, widened: ' + g.rail[1]);
  await set({ fenceXL: 4 }); g = await get(); check(g.E.fence.on === 'deck' && g.E.fence.y0 === 0, '4. moved 4 ft in: on the deck'); await set({ fenceXL: '' });
  await set({ curbL: true, railTypeL: 'S3-MTL4', fenceTypeL: 'MD-SNOW' }); g = await get(); const t = g.E.rail.parts.filter(z => z.t === 'tube').map(z => [z.p[0][1], z.p[2][1], z.p[1][0] - z.p[0][0]]);
  check(t.length === 3 && t.every(z => near(z[1] - z[0], 5)) && near(t[0][1], 34.125) && t[0][2] - 4 < 1e-9 && near(t[1][2], 5) && g.E.fence.y0 === 34.125 && /Type I screen/.test(g.fnote), '4. S3-MTL4: HSS5x4 and two HSS5x5, 34 1/8 in; the snow fence on it');
  await set({ fenceTypeL: 'MD-SCR1' }); g = await get(); check(g.E.fence.y0 === 0 && near(g.fx, 1.37 / 12) && !/Table/.test(g.fnote), '4. Type I screen behind the posts, from the curb');
  // 5.
  const before = g.fx; await p.evaluate(() => window.LXL && LXL.reveal(document.getElementById('fig-xsec'), true)); await p.waitForTimeout(200);
  await p.evaluate(() => { const mv = xsMove({ kind: 'fence', side: 'L' }, 2); xsCommit({ kind: 'fence', side: 'L' }, mv); run(); }); g = await get(); check(g.fx >= before + 1.5 && near((g.fx - before) * 4, Math.round((g.fx - before) * 4), 5e-3), `5. dragged: ${before.toFixed(2)} -> ${g.fx} ft`);
  check(await p.evaluate(() => !!document.querySelector('#fig-xsec [data-xs="fence"]')), '5. the fence has a drag handle');
  const snap = await p.evaluate(() => JSON.stringify(serialize(false))); await p.evaluate(s => applyState(JSON.parse(s)), old); let z = await get();
  check(!z.loads.some(l => l[0] === 'fenceL') && await p.evaluate(() => $('fenceXL').value === '' && $('faceL').value === ''), '5. a project without the fields: no fence left over');
  await p.evaluate(s => applyState(JSON.parse(s)), snap); z = await get(); check(JSON.stringify(z.loads) === JSON.stringify(g.loads) && await p.evaluate(() => $('fenceTypeL').value === 'MD-SCR1'), '5. save and restore keep them');
  // 6.
  await set({ railR: true, railTypeR: 'CF-MTL5', fenceR: true, fenceTypeR: 'MD-SNOW', fenceXL: '' }); await p.evaluate(() => document.querySelector('button[data-rl="R"]').click());
  for (const W of [640, 878]) { const bad = await p.evaluate(W => { const L = window.lldfLast, g = MD.edgeSVG(L.p, L.R.geo, W), d = document.createElement('div'); d.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${g.H}px`; d.innerHTML = g.svg; document.body.appendChild(d); const o = /NaN|undefined/.test(g.svg) ? ['NaN'] : [];
      const R0 = d.getBoundingClientRect(), T = [...d.querySelectorAll('text')].map(t => [t.textContent, t.getBoundingClientRect()]); T.forEach(([t, r], i) => { if (r.left < R0.left || r.right > R0.right || r.top < R0.top || r.bottom > R0.bottom) o.push('out: ' + t);
        T.slice(i + 1).forEach(([u, c]) => { if (Math.min(r.right, c.right) - Math.max(r.left, c.left) > 1 && Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) > 3.5) o.push(t + ' over ' + u); }); }); d.remove(); return o; }, W); check(!bad.length, `6. Figure 1c at ${W} px clean ${bad.join('; ')}`); }
  await p.evaluate(() => document.querySelector('#lxOutTabs .lx-tab[data-k="report"]').click()); await p.waitForSelector('.rp-doc svg'); await p.waitForTimeout(1200);
  const rp = await p.evaluate(() => { const t = document.querySelector('.rp-doc').textContent; return { fig: /Deck edges, enlarged/.test(t), w: /Railing and fence weights/.test(t), v: /0\.7279/.test(t), s: /Type I screen, 34 lb\/ft/.test(t), n: /Fences:/.test(t), bad: /NaN|undefined/.test(t) }; });
  check(rp.fig && rp.w && rp.v && rp.s && rp.n && !rp.bad, '6. Report: Figure 1c, worked weights, the notes ' + JSON.stringify(rp));
  check(await p.evaluate(() => /Railing and fence weights/.test(document.getElementById('dlSteps').textContent)), '6. the 4D step');
  check(!errs.length, 'no console errors ' + errs.join(' | ').slice(0, 200));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
