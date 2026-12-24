#!/usr/bin/env node
// Light Pole and Sign Post, GWT (2026-12-22): the water table input in the page. LRFDLTS sand: note, worked steps, report; clay: not used;
// IBC: S₁ × 0.5 with its basis and implications in the note, the Summary, the check panel, the Shaft tab and the Report; input errors; saves without the input
// open blank; the 3D water plane. No console or KaTeX errors.   node tests/smoke/lightpole-watertable.mjs [--shots <dir>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const args = process.argv.slice(2), shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
let fails = 0; const check = (ok, m) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) fails++; };
const o = await openPage(path.join(REPO, 'Light Pole and Sign Post.html'), { vw: 1280, vh: 900 });
try {
  await o.p.waitForFunction(() => typeof window.applyState === 'function' && window.THREE && window.katex, null, { timeout: 20000 });
  const run = (inputs, top) => o.p.evaluate(async ([i, t]) => {
    const st = JSON.parse(JSON.stringify(DEFAULT_STATE)); Object.assign(st.inputs, i); Object.assign(st, t); st.gwOn = 'gwDepth' in i; applyState(st);
    const vis = e => e && e.style.display !== 'none' ? e.innerText : ''; const out = { note: vis(document.getElementById('gwNote')), err: document.getElementById('lppInErr').innerText };
    switchTab('shaft'); await new Promise(r => setTimeout(r, 250)); const sh = document.getElementById('page-shaft'); out.shaft = sh.textContent; out.kerr = sh.querySelectorAll('.katex-error').length;
    out.sum = document.getElementById('page-summary').textContent; out.dash = (lppDashItems() || []).map(x => x.name + '|' + x.st + '|' + ((x.where || {}).id || ''));
    switchTab('report'); await new Promise(r => setTimeout(r, 900)); const rp = document.getElementById('page-report'); out.rep = rp.textContent; out.kerr += rp.querySelectorAll('.katex-error').length;
    switchTab('geometry'); await new Promise(r => setTimeout(r, 100)); out.ground = LPSV.grp ? LPSV.grp.ground.children.length : null; out.info = (document.getElementById('lp3dInfo') || {}).innerText || '';
    out.L = lppLtsLast && lppLtsLast.fd && lppLtsLast.fd.gov ? lppLtsLast.fd.gov.br.L : null; out.d = LPP_SUMCTX.stacks[0].found.d; return out;
  }, [inputs || {}, top || {}]);
  const lts = { codeMode: 'lts' }, sand = { bromsSoil: 'cohesionless' };
  const s0 = await run(sand, lts), s2 = await run({ ...sand, gwDepth: '2', bromsGamSat: '0.125' }, lts), s05 = await run({ ...sand, gwDepth: '0.5' }, lts), s9 = await run({ ...sand, gwDepth: '9' }, lts), sT = await run({ ...sand, gwDepth: '0' }, lts);
  check(s0.note === '' && s9.L === s0.L && /does not change L/.test(s9.note), `LRFDLTS sand: blank or 9 ft deep, L = ${s0.L.toFixed(3)} ft unchanged`);
  check(s0.L < s2.L && s2.L < s05.L && s05.L < sT.L, `LRFDLTS sand: L ${s0.L.toFixed(2)} → ${s2.L.toFixed(2)} (2 ft) → ${s05.L.toFixed(2)} (0.5 ft) → ${sT.L.toFixed(2)} (at grade)`);
  check(/Without water L/.test(s2.note) && /Buoyant unit weight/.test(s2.shaft) && /water table at z_?w/.test(s2.shaft), 'LRFDLTS sand: note and worked steps');
  check(/Depth of zero shear/.test(s05.shaft), 'LRFDLTS sand: the peak moment below the water is worked');
  check(/Buoyant unit weight/.test(s2.rep) && /derivation, not printed/.test(s2.rep), 'LRFDLTS sand: worked in the Report with its basis');
  check(s2.ground === s0.ground + 1 && /water table 2.00 ft/.test(s2.info), '3D: the water plane and the soil line');
  const c0 = await run({ bromsSoil: 'cohesive' }, lts), c2 = await run({ bromsSoil: 'cohesive', gwDepth: '2' }, lts);
  check(c0.L === c2.L && /not used for cohesive/.test(c2.note) && /not used for cohesive/.test(c2.shaft) && /not used for cohesive/.test(c2.rep), `LRFDLTS clay: L = ${c2.L.toFixed(3)} ft unchanged, stated`);
  const i0 = await run(), i2 = await run({ gwDepth: '' }), ir = await run({ ...sand, gwDepth: '0.5' });
  check(Math.abs(i0.d - 6.464) < 0.005 && !/[Gg]roundwater/.test(i0.sum + i0.shaft + i0.rep), `IBC, box off: d = ${i0.d.toFixed(3)} ft; nothing stated`);
  check(Math.abs(i2.d - 8.292) < 0.005, `IBC, box on: S₁ × 0.5, d = ${i2.d.toFixed(3)} ft`);
  check([i2.note, i2.shaft, i2.rep].every(x => /not an IBC value/.test(x) && /Implications/.test(x)) && /not an IBC value/.test(i2.sum) && /× 0.5 \(groundwater\)/.test(i2.sum) && i2.dash.some(x => /^Groundwater.*\|warn\|embedExample/.test(x)), 'IBC: basis and implications in the note, Shaft tab and Report; Summary and check panel');
  const qs = await o.p.evaluate(() => { const st = JSON.parse(JSON.stringify(DEFAULT_STATE)); st.gwOn = true; applyState(st); return [document.getElementById('oBearing').innerText, document.getElementById('bearingExample').textContent, +document.getElementById('qAllow').value]; });
  check(/vs 1\.00 ksf/.test(qs[0]) && /0.50/.test(qs[1]) && /not an IBC value/.test(qs[1]) && qs[2] === 2 && /q_allow = 2.00 × 0.5 = 1.00 ksf/.test(i2.rep), 'IBC, box on: q_a × 0.5 = 1.00 ksf in the bearing check, worked on screen and in the Report; the input stays 2.0');
  for (const signPosts of [1, 2]) { const g0 = await run({}, { appMode: 'sign', signPosts }), g1 = await run({ gwDepth: '' }, { appMode: 'sign', signPosts });
    check(g1.d > g0.d && [g1.shaft, g1.rep].every(x => /not an IBC value/.test(x) && /Implications/.test(x)) && g1.dash.filter(x => /^Groundwater/.test(x)).length === signPosts, `IBC sign, ${signPosts} post(s): d ${g0.d.toFixed(2)} → ${g1.d.toFixed(2)} ft, stated in the Shaft tab, Report and check panel`); }
  check(/effective stress/.test(ir.shaft), 'IBC: the Broms reference check works the water table');
  const e1 = await run({ gwDepth: '-1' }), e2 = await run({ ...sand, bromsGam: '0.06', gwDepth: '1' }, lts), e3 = await run({ ...sand, gwDepth: '1', bromsGamSat: '0.1' }, lts);
  check(/0 or more \(blank/.test(e1.err) && /must be greater than 0: with the Groundwater/.test(e2.err) && /must not be less than the moist/.test(e3.err), 'input errors: negative depth, buoyant γ entered twice, γ_sat < γ');
  const old = await o.p.evaluate(() => { document.getElementById('gwDepth').value = '2'; document.getElementById('gwOn').checked = true; document.getElementById('bromsGamSat').value = '0.13'; const st = JSON.parse(JSON.stringify(DEFAULT_STATE)); delete st.inputs.gwDepth; delete st.inputs.bromsGamSat; delete st.gwOn; applyState(st);
    const a = [document.getElementById('gwDepth').value, document.getElementById('bromsGamSat').value, document.getElementById('gwOn').checked]; st.inputs.gwDepth = '3.5'; st.gwOn = true; applyState(st); return [...a, captureState().inputs.gwDepth, captureState().gwOn]; });
  check(old.join('|') === '||false|3.5|true', 'an older save opens with no water table; the input is saved');
  check([s0, s2, s05, s9, sT, c2, i2, ir].every(x => x.kerr === 0), 'no KaTeX errors'); check(!o.errs.length, `no console errors ${o.errs.slice(0, 2)}`);
  if (shots) {
    await run({ ...sand, gwDepth: '0.5', bromsGamSat: '0.125' }, lts); await (await o.p.$('#lp3dCard')).screenshot({ path: `${shots}/gw3d.png` });
    await o.p.evaluate(() => { switchTab('shaft'); const b = [...document.querySelectorAll('#page-shaft button, .shBar button')].find(x => /Embedment/.test(x.textContent)); if (b) b.click(); }); await o.p.waitForTimeout(300); await (await o.p.$('#ltsFndCard')).screenshot({ path: `${shots}/gwsteps.png` }); }
} finally { await o.b.close(); }
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
