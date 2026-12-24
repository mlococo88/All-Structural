#!/usr/bin/env node
// LL & DL Distribution (lldf.html), LLFIG (2026-12-24): the figures. Headless Chromium, file://:
//   1. the beam outlines: the area of each AASHTO I / BT outline = the A of the section library (within 0.2 %), so the drawing is the section;
//   2. every type and some crowded layouts: Figures 1, 1b, 2 and the dead-load chart without NaN, text outside the frame or overlapping text,
//      and no text under 8 px except factor values of very narrow beams; the box is as tall as its drawing;
//   3. to scale: a spread box is drawn at the width b entered, the NEXT stems at the stem spacing entered, no slab where t_s = 0 without a deck;
//   4. Figure 2: ½ Σ of the printed influence ordinates = the R of the lever rule, for every girder and truck count (leverContribution);
//   5. Figure 1b: a support line per support, N_b girder lines, the region shaded on a continuous bridge;
//   6. the Report has the four figures, no handles; the tab's own Figure 2 and truck choice are left as they were; no console errors.
//   node tests/smoke/lldf-figures.mjs [--file <file>] [--shots <dir>]
import path from 'node:path'; import fs from 'node:fs';
import { openPage, resolveFile } from '../lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const SRC = resolveFile(arg('--file') || 'lldf.html', 'lldf.html'), shots = arg('--shots'); if (shots) fs.mkdirSync(shots, { recursive: true });
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1440, vh: 1100 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(900);
  const set = async o => { await p.evaluate(o => { for (const [k, v] of Object.entries(o)) { if (k === 'spacings' || k === 'spans') { state[k] = v; continue; }
    const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } if (o.spacings) renderSpacingTable(); run(); }, o); await p.waitForTimeout(80); };
  // 1.
  const ar = await p.evaluate(() => Object.entries(SECTIONS).filter(([, s]) => I_OUT[s.shape]).map(([k, s]) => { const P = iProfile(s.shape, s.d); let A = 0; for (let i = 1; i < P.length; i++) A += (P[i][0] - P[i - 1][0]) * (P[i][1] + P[i - 1][1]) / 2; return [k, A, s.A, P[P.length - 1][0], s.d]; }));
  check(ar.length === 9 && ar.every(a => Math.abs(a[1] / a[2] - 1) < 0.002 && a[3] === a[4]), '1. outline areas: ' + ar.map(a => `${a[0]} ${a[1].toFixed(1)}/${a[2]}`).join(', '));
  // 2.
  const look = () => p.evaluate(() => { const out = [], L = window.lldfLast, md = L.R.members[selectedMember], geo = L.R.geo, la = leverView(L.p, geo, md), D = MD.distribute(L.p, geo);
    const S = []; for (const W of [878, 660]) S.push(['Figure 1', xsecSVG(L.p, geo, md, W, W > 700).svg], ['Figure 1b', planSVG(L.p, geo, md, W).svg], ['chart', MD.barsSVG(D.rows, W).svg], ...(la ? [['Figure 2', leverSVG(L.p, geo, md, la, la.gov, W).svg]] : []));
    for (const [n, h] of S) { if (/NaN|undefined|Infinity/.test(h)) out.push(n + ' NaN'); const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:0;top:0'; d.innerHTML = h; document.body.appendChild(d); const v = d.firstChild, [, , W, H] = v.getAttribute('viewBox').split(' ').map(Number); v.style.width = W + 'px'; v.style.height = H + 'px';
      const R0 = v.getBoundingClientRect(), T = [...v.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t: t.textContent, r: t.getBoundingClientRect(), f: +t.getAttribute('font-size'), b: !!t.closest('.xs-bars') }));
      T.forEach((a, i) => { if (a.r.left < R0.left - 1 || a.r.right > R0.right + 1 || a.r.top < R0.top - 1 || a.r.bottom > R0.bottom + 1) out.push(`${n}: "${a.t}" out of the frame`); if (a.f < (a.b ? 6.5 : 8.5)) out.push(`${n}: "${a.t}" ${a.f} px`);
        T.slice(i + 1).forEach(c => { if (Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left) > 1 && Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top) > 3.5) out.push(`${n}: "${a.t}" over "${c.t}"`); }); }); d.remove(); }
    for (const id of ['fig-xsec', 'fig-plan']) { const h = document.getElementById(id), v = h.querySelector('svg').viewBox.baseVal; if (h.clientWidth && Math.abs(h.clientHeight - v.height * h.clientWidth / v.width) > 2) out.push(`${id} box ${h.clientHeight} px, drawing ${v.height}`); }
    return out.slice(0, 5); });
  const eq = (n, s) => Array(n).fill(s), base = { owner: 'MassDOT', skew: 0, spans: [100], ts: 8, th: 0, OL: 3, OR: 3, spacings: eq(4, 8), depth: 54, memberSelect: '1' };
  const cases = { 'k': {}, 'k all edge items, 3 spans, skew 30': { skew: 30, spans: [100, 130, 100], spacings: eq(4, 9.75), OL: 4, OR: 4, swL: 6, swIncL: true, pedPsf: 75, railL: true, railR: true, wsThk: 2.5, medW: 4, memberSelect: '0' },
    'a uneven bays': { bridgeType: 'a', swIncL: false, pedPsf: 0, wsThk: 0, medW: 0, depth: 42, th: 2, spacings: [7, 8, 9, 7], OL: 1.5 }, 'k 14 girders, 4 spans, skew 10': { bridgeType: 'k', depth: 72, skew: 10, spans: [200, 250, 200, 200], spacings: eq(13, 7), memberSelect: '6' },
    'bc': { bridgeType: 'bc', depth: 39, boxB: 48 }, 'g 15 boxes, skew 45': { bridgeType: 'g', depth: 33, ts: 0, skew: 45, spans: [60, 60], spacings: eq(14, 4), OL: 2, OR: 2 }, 'f': { bridgeType: 'f', depth: 33, spacings: eq(9, 4), OL: 2, OR: 2 },
    'sdb': { bridgeType: 'sdb', depth: 15, ts: 5, spacings: eq(6, 4), OL: 2, OR: 2 }, 'd': { bridgeType: 'd', depth: 72, spacings: eq(3, 9) }, 'next': { bridgeType: 'next', depth: 36, spacings: eq(4, 9), OL: 4.5, OR: 4.5, memberSelect: '0' }, 'slab, skew 70': { bridgeType: 'slab', ts: 18, skew: 70, spans: [30] } };
  for (const [n, o] of Object.entries(cases)) { await set({ ...base, ...o }); const bad = await look(); check(!bad.length, `2. ${n}: figures clean ${bad.join('; ')}`);
    if (shots) for (const i of ['fig-xsec', 'fig-plan']) await p.locator('#' + i).screenshot({ path: path.join(shots, n.replace(/\W+/g, '-') + '-' + i + '.png') }); }
  // 3.
  const wd = () => p.evaluate(() => { const c = XS.ctx, g = [...document.querySelectorAll('#fig-xsec .xs-beam')].map(e => { const r = e.getBBox(); return r.width / c.sc * 12; }), q = [...document.querySelectorAll('#fig-xsec .xs-beam')][1]; return { g, st: [...q.querySelectorAll('path')].map(e => { const r = e.getBBox(); return r.x + r.width / 2; }).reduce((a, x) => x - a, 0) / c.sc * 12, deck: c.deckH }; });
  await set({ ...base, bridgeType: 'bc', depth: 39, boxB: 48 }); let w = await wd(); check(w.g.every(v => Math.abs(v - 48) < 0.5), `3. spread box b = 48 in drawn ${w.g[1].toFixed(1)} in wide (spacing 96 in)`);
  await set({ boxB: 36 }); w = await wd(); check(w.g.every(v => Math.abs(v - 36) < 0.5), `3. b = 36 in drawn ${w.g[1].toFixed(1)} in`);
  await set({ ...base, bridgeType: 'next', depth: 36, nextCC: 66 }); w = await wd(); check(Math.abs(Math.abs(w.st) - 66) < 0.6, `3. NEXT stems ${Math.abs(w.st).toFixed(1)} in apart (66 entered)`); await set({ nextCC: 60, boxB: 48 });
  await set({ ...base, bridgeType: 'g', depth: 33, ts: 0 }); w = await wd(); check(w.deck === 0, '3. type g, t_s 0: no slab drawn');
  // 4.
  for (const t of ['k', 'bc', 'd', 'next']) { await set({ ...base, bridgeType: t, spacings: [8, 9, 7, 8], OL: 4, OR: 3 });
    const r = await p.evaluate(() => { const L = window.lldfLast, bad = []; let n = 0; L.R.members.forEach(m => { const la = leverView(L.p, L.R.geo, m); ((la && la.cfgs) || []).forEach(c => { n++; const d = document.createElement('div'); d.innerHTML = leverSVG(L.p, L.R.geo, m, la, c, 878).svg;
      const E = [...d.querySelectorAll('.lv-eta')].map(e => +e.textContent), s = d.querySelector('.lv-sum'); if (!s || E.length !== c.wheels.length || Math.abs(E.reduce((a, x) => a + x, 0) / 2 - c.R) > 0.0017) bad.push(m.label + ' ' + c.N); }); }); return { n, bad }; });
    check(r.n > 0 && !r.bad.length, `4. type ${t}: ½ Σ ordinates = R in ${r.n} configurations ${r.bad.join(', ')}`); }
  // 5.
  await set({ ...base, bridgeType: 'k', spans: [100, 130, 100], skew: 20 });
  const pl = await p.evaluate(() => ['.pl-sup', '.pl-beam', '.pl-reg', '.pl-lane'].map(c => document.querySelectorAll('#fig-plan ' + c).length));
  check(pl.join() === '4,5,1,2', `5. plan: ${pl[0]} supports, ${pl[1]} girders, ${pl[2]} region, ${pl[3]} lane lines (N_L = 2)`);
  // 6.
  await p.evaluate(() => { const s = document.getElementById('truckSel'); s.value = '1'; s.dispatchEvent(new Event('change', { bubbles: true })); }); const cap = await p.textContent('#cap-lever');
  await p.evaluate(() => document.querySelector('#lxOutTabs .lx-tab[data-k="report"]').click()); await p.waitForSelector('.rp-doc svg'); await p.waitForTimeout(1200);
  const rp = await p.evaluate(() => { const c = [...document.querySelectorAll('.rp-doc figure')].map(f => f.textContent), h = document.querySelector('.rp-doc').innerHTML; return { a: c.some(t => /Typical cross-section/.test(t)), b: c.some(t => /Framing plan/.test(t)), l: c.filter(t => /Lever rule, girder/.test(t)).length, d: c.some(t => /Per-beam superimposed/.test(t)), ui: /data-xs=|xs-ui/.test(h) }; });
  check(rp.a && rp.b && rp.l === 5 && rp.d && !rp.ui, '6. Report: cross-section, plan, 5 lever figures, chart; no handles ' + JSON.stringify(rp));
  check(await p.textContent('#cap-lever') === cap && /1-truck/.test(cap), '6. the Lever rule tab keeps its own figure and truck choice');
  if (shots) for (const [i, f] of (await p.$$('.rp-doc figure')).slice(0, 3).entries()) await f.screenshot({ path: path.join(shots, `report-${i}.png`) });
  check(!errs.length, 'no console errors ' + errs.join(' | ').slice(0, 200));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
