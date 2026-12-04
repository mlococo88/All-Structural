#!/usr/bin/env node
// LL & DL Distribution (lldf.html), LLXI 2026-12-03 (engineer's request): the interactive cross-section (Figure 1). Display and input
// only: every number comes from the inputs, which a drag rewrites. Headless Chromium, file://:
//   1. factor bars (M, V, deflection) under every girder, the values of the summary table; off with the checkbox;
//   2. one truck on the deck: placed at the selected beam's governing lever-rule position, its g = 1.2 R equals the lever rule's
//      (SharedLLDF.leverConfig); two trucks: worst position again equals the two-lane lever rule; the reactions table shows;
//   3. a click on beam B3 selects it and opens its details window (factors, S, tributary width and loads, the trucks); Escape closes it;
//   4. dragging B3 by +0.6 ft moves it 0.50 ft (0.25-ft steps): bays 8 / 8 / 8 / 8 -> 8 / 8.5 / 7.5 / 8; dragging B1 by -0.3 ft moves it
//      0.25 ft: left overhang 3 -> 2.75, bay 1 8 -> 8.25; the factors recalculate from the new inputs;
//   5. the left railing's load point by +0.6 ft: railOffL + 0.5; the left curb's face by +0.3 ft: curbWL + 3 in; an added line load by
//      +1.1 ft: x + 1.0; with "Drag to edit" off, a drag changes nothing;
//   6. the Report's copy of the figure has no handles or trucks (.xs-ui); no console errors.
//   node tests/smoke/lldf-xsec.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-6) => Math.abs(a - b) < t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) { if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  // a pointer drag of dFt feet on a handle: down on the handle, move and up on the figure (the page's own pointer handlers)
  const drag = (sel, dFt) => p.evaluate(([sel, dFt]) => { const el = document.querySelector('#fig-xsec ' + sel), host = document.getElementById('fig-xsec'); if (!el) return false;
    const svg = host.querySelector('svg'), c = XS.ctx, m = svg.getScreenCTM && svg.getScreenCTM(), r = svg.getBoundingClientRect();
    const k = m ? m.a : (r.width ? r.width / c.W : 1), x0 = (r.left || 0) + 40, x1 = x0 + dFt * c.sc * k, PE = window.PointerEvent || MouseEvent;
    el.dispatchEvent(new PE('pointerdown', { bubbles: true, button: 0, clientX: x0, clientY: 20, pointerId: 1 }));
    host.dispatchEvent(new PE('pointermove', { bubbles: true, clientX: x1, clientY: 20, pointerId: 1 }));
    host.dispatchEvent(new PE('pointerup', { bubbles: true, button: 0, clientX: x1, clientY: 20, pointerId: 1 })); return true; }, [sel, dFt]);
  const inp = () => p.evaluate(() => ({ sp: state.spacings.slice(), OL: +$('OL').value, OR: +$('OR').value, rL: +$('railOffL').value, cW: +$('curbWL').value,
    gM: window.lldfLast.R.members.map(m => m.gM), sel: selectedMember }));
  await set({ owner: 'AASHTO', bridgeType: 'k', spacings: [8, 8, 8, 8], OL: 3, OR: 3, railL: true, curbL: true, xsBars: true, xsDrag: true });
  await p.evaluate(() => window.LXL && LXL.reveal(document.getElementById('fig-xsec'), true)); await p.waitForTimeout(300);   // the figure's tab, in view
  // 1.
  const bars = await p.evaluate(() => { const g = document.querySelector('#fig-xsec .xs-bars'); const R = window.lldfLast.R;
    const t = g ? [...g.querySelectorAll('rect title')].map(e => e.textContent) : []; return { n: t.length, t, gM: R.members.map(m => m.gM.toFixed(3)), Nb: R.members.length }; });
  check(bars.n === 3 * bars.Nb && bars.t.some(x => x === `B2 g_M = ${bars.gM[1]}`), `1. ${bars.n} factor bars (M, V, deflection for ${bars.Nb} girders), B2 g_M = ${bars.gM[1]}`);
  await set({ xsBars: false }); check(await p.evaluate(() => !document.querySelector('#fig-xsec .xs-bars')), '1. bars off'); await set({ xsBars: true });
  // 2.
  await p.evaluate(() => { selectedMember = 1; run(); const s = $('xsTrucks'); s.value = '1'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  let tr = await p.evaluate(() => { const L = window.lldfLast, rr = xsReactions(L.p, L.R.geo), c = leverConfig(L.p, L.R.geo, 1, 1);
    return { n: XS.trucks.length, g: rr && rr.gLev[1], lev: c && c.df, svg: document.querySelectorAll('#xsTruckG [data-xs="truck"]').length, out: $('xsTruckOut').style.display !== 'none' && $('xsTruckOut').textContent.length > 20 }; });
  check(tr.n === 1 && tr.svg === 1 && near(tr.g, tr.lev), `2. one truck at B2's lever-rule position: g = ${tr.g && tr.g.toFixed(4)}, lever rule ${tr.lev && tr.lev.toFixed(4)}`);
  check(tr.out, '2. truck reactions table shown');
  await p.evaluate(() => { const s = $('xsTrucks'); s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  tr = await p.evaluate(() => { const L = window.lldfLast, rr = xsReactions(L.p, L.R.geo), c = leverConfig(L.p, L.R.geo, 1, 2); return { n: XS.trucks.length, g: rr && rr.gLev[1], lev: c && c.df, gap: XS.trucks[1] - XS.trucks[0] }; });
  check(tr.n === 2 && near(tr.g, tr.lev) && tr.gap >= 10 - 1e-9, `2. two trucks: g = ${tr.g && tr.g.toFixed(4)} (lever rule ${tr.lev && tr.lev.toFixed(4)}), centres ${tr.gap} ft apart`);
  const tdrag = await p.evaluate(() => XS.trucks.slice()); await drag('[data-xs="truck"][data-i="0"]', -1.1);
  const t2 = await p.evaluate(() => XS.trucks.slice());
  check(near(t2[0], tdrag[0] - 1) || t2[0] < tdrag[0], `2. dragging truck 1 moves it (${tdrag[0]} -> ${t2[0]} ft) without touching the inputs`);
  // 3.
  await p.evaluate(() => window.LXL && LXL.reveal(document.getElementById('fig-xsec'), true)); await p.waitForTimeout(300);
  await p.click('#fig-xsec rect[data-xs="beam"][data-i="2"]'); await p.waitForTimeout(300);
  const pop = await p.evaluate(() => { const e = $('xsPop'); return { open: !e.hidden, t: e.textContent, sel: selectedMember }; });
  check(pop.open && pop.sel === 2 && /B3/.test(pop.t), '3. click on B3: selected, details window open');
  check(/Moment g\s*M/.test(pop.t) && /Spacing in the equations S/.test(pop.t) && /Tributary width/.test(pop.t) && /Lever rule R \/ g/.test(pop.t), '3. window: factors, S, tributary width and loads, trucks');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  check(await p.evaluate(() => $('xsPop').hidden), '3. Escape closes it');
  await p.evaluate(() => { const s = $('xsTrucks'); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  // 4.
  let a = await inp(); await drag('rect[data-xs="beam"][data-i="2"]', 0.6); let z = await inp();
  check(z.sp.join() === '8,8.5,7.5,8' && z.OL === 3, `4. B3 +0.6 ft -> +0.50: bays ${z.sp.join(' / ')}`);
  check(await p.evaluate(() => window.lldfLast.p.spacings.join() === '8,8.5,7.5,8'), '4. recalculated from the new spacing inputs');
  await set({ spacings: [8, 8, 8, 8], OL: 3 }); await drag('rect[data-xs="beam"][data-i="0"]', -0.3); z = await inp();
  check(z.OL === 2.75 && z.sp.join() === '8.25,8,8,8', `4. B1 -0.3 ft -> -0.25: overhang ${z.OL}, bays ${z.sp.join(' / ')}`);
  // 5.
  await set({ spacings: [8, 8, 8, 8], OL: 3 }); a = await inp();
  check(await drag('rect[data-xs="rail"][data-side="L"]', 0.6), '5. left railing handle drawn'); z = await inp();
  check(near(z.rL, a.rL + 0.5), `5. left railing load point ${a.rL} -> ${z.rL} ft`);
  a = z; check(await drag('rect[data-xs="curb"][data-side="L"]', 0.3), '5. left curb handle drawn'); z = await inp();
  check(near(z.cW, a.cW + 3), `5. left curb width ${a.cW} -> ${z.cW} in`);
  await p.evaluate(() => { state.userLoads.push({ id: 'smk1', desc: 'Smoke load', cat: 'DC2', x: 10, plf: 0.1, dist: 'pilecap' }); run(); });
  check(await drag('[data-xs="load"][data-id="smk1"]', 1.1), '5. added line load drawn');
  check(await p.evaluate(() => state.userLoads.find(u => u.id === 'smk1').x === 11), '5. added line load x 10 -> 11 ft');
  await set({ xsDrag: false }); a = await inp(); await drag('rect[data-xs="beam"][data-i="2"]', 2); z = await inp();
  check(z.sp.join() === a.sp.join() && z.sel === 2, '5. drag off: a beam drag changes nothing');
  await set({ xsDrag: true });
  // 6.
  await p.evaluate(() => [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(x => x.dataset.k === 'report').click()); await p.waitForTimeout(1500);
  const rep = await p.evaluate(() => { const s = window.LLRP && LLRP.doc ? JSON.stringify(LLRP.doc) : ''; const i = s.indexOf('Typical cross-section'); return { has: i >= 0, ui: /data-xs=|xsTruckG|xs-ui/.test(s), bars: /xs-bars/.test(s) }; });
  check(rep.has && !rep.ui, '6. Report figure without handles or trucks' + (rep.has ? '' : ' (figure not found)'));
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
