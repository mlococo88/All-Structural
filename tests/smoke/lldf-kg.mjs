#!/usr/bin/env node
// LL & DL Distribution (lldf.html): LLKG (2026-12-01) the K_g basis. Headless Chromium, file://:
//   1. fresh page: calculated basis, AASHTO IV custom section, t_h 2 in: e_g = (54 − 24.73) + 2 + 8/2 = 35.27 in, n = 1.31, K_g 1,627,314 in⁴;
//   2. steel W36X150, 8.5 in deck, 9 ft spacing, L 100 ft, f′c 4 ksi: n 7.27, e_g 24.20 in, K_g 254,333 in⁴, interior g_M 0.6127; the worked
//      steps show the W shape, n and e_g; 3. a plate girder; 4. simplified (Table 4.6.2.2.1-3 (a)): g_M 0.6850; 5. save / restore keeps the basis;
//   6. a project saved before (no inputs.kg) opens in the entered basis with its own I, A, e_g, n (K_g 1,644,138); 7. the Report shows n; no errors.
//   node tests/smoke/lldf-kg.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1200);
  const g=()=>p.evaluate(()=>{const L=window.lldfLast; if(!L) return {err:true,note:$('kgNote').textContent}; const m=L.R.members; return {Kg:Math.round(L.R.Kg), eg:$('eg').value,n:$('n').value,A:$('A').value,I:$('I').value,d:$('depth').value, int:[m[1].gM.toFixed(4),m[1].gV.toFixed(4)], ext:[m[0].gM.toFixed(4),m[0].gV.toFixed(4)], mode:$('kgMode').value, note:$('kgNote').textContent.slice(0,200)};});
  { const r = await g(); check(r.mode === 'calc' && r.eg === '35.27' && r.n === '1.31' && r.Kg === 1627314, '1. fresh page ' + JSON.stringify(r).slice(0, 160)); }
  await p.evaluate(()=>{ state.spans=[100]; renderSpanRows(); state.spacings=[9,9,9,9]; renderSpacingTable(); $('ts').value=8.5; $('OL').value=3.5; $('OR').value=3.5; $('bridgeType').value='a'; $('bridgeType').dispatchEvent(new Event('change')); $('kgMat').value='steel'; $('kgMat').dispatchEvent(new Event('change')); $('kgW').value='W36X150'; $('fcDeck').value=4; $('th').value=2; run(); });
  { const r = await g(); check(r.n === '7.27' && r.eg === '24.2' && r.Kg === 254333 && r.int[0] === '0.6127' && r.A === '44.3', '2. steel W36X150 ' + JSON.stringify(r).slice(0, 160)); }
  const st=await p.evaluate(()=>[...document.querySelectorAll('#stepsBody .calcstep, .calcstep')].map(e=>e.textContent.slice(0,90)).filter(t=>/Modular|Eccentric|Rolled|stiffness/i.test(t)).slice(0,6));
  check(st.some(t => /Rolled W shape/.test(t)) && st.some(t => /Modular ratio/.test(t)) && st.some(t => /Eccentricity/.test(t)), '2. worked steps: W shape, n, e_g');
  await p.evaluate(()=>{ $('kgSteelSrc').value='plate'; $('kgSteelSrc').dispatchEvent(new Event('change')); });
  { const r = await g(); check(r.A === '70' && Math.abs(+r.I - 38092.9) < 0.2 && r.d === '56.5', '3. plate girder ' + JSON.stringify(r).slice(0, 120)); }
  await p.evaluate(()=>{ $('kgMode').value='simple'; $('kgMode').dispatchEvent(new Event('change')); });
  { const r = await g(); check(r.mode === 'simple' && r.int[0] === '0.6850', '4. simplified ' + r.int); }
  // save/restore round trip
  const snap=await p.evaluate(()=>JSON.stringify(serialize(false)));
  await p.evaluate(s=>{ applyState(JSON.parse(s)); },snap); { const r = await g(); check(r.mode === 'simple' && r.int[0] === '0.6850' && /"kg":\{"mode":"simple"/.test(snap), '5. save / restore'); }
  // old project (no kg)
  await p.evaluate(s=>{ const o=JSON.parse(s); delete o.inputs.kg; o.inputs.type='k'; o.inputs.I=260730; o.inputs.A=789; o.inputs.eg=35.5; o.inputs.n=1.31; o.inputs.depth=54; o.inputs.beamShape='aashto-i'; applyState(o); },snap);
  { const r = await g(); check(r.mode === 'entered' && r.eg === '35.5' && r.Kg === 1644138, '6. old project ' + JSON.stringify(r).slice(0, 120)); }
  // report renders
  await p.evaluate(()=>{ $('kgMode').value='calc'; $('kgMode').dispatchEvent(new Event('change')); const t=[...document.querySelectorAll('#lxOutTabs .lx-tab')].find(x=>x.dataset.k==='report'); t.click(); }); await p.waitForTimeout(1500);
  check(await p.evaluate(()=>/Modular ratio \(rounded/.test(document.getElementById('lldfRptView').textContent)), '7. Report shows n');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
