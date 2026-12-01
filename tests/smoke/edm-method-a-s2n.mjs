#!/usr/bin/env node
// EDM-S2N (2026-12-01): Elastomeric Bearing Design Module (elastomeric_design_module.html), Method A applicability [AASHTO LRFD 10th Ed.
// Art. 14.7.6.1 / C14.7.6.1]. Engineer: "Don't make it a hard limit". Headless Chromium, file://. Made-up pads only.
//   1. Circular, D = 13 in, h_ri = 0.375 in, 4 interior layers, covers 0.25 in: n = 4 + ½ + ½ = 5, S = 8.667, S²/n = 15.02 < 22: PASS,
//      D/C 0.683; below the commentary 16: no advisory warning (before this change: n = 4, 18.78 / 16 = 1.17 FAIL).
//   2. Rectangular 14 x 22 in, h_ri = 0.375 in, 5 interior layers, covers 0.25 in: n = 6, S = 11.407, S²/n = 21.69 < 22: PASS, D/C 0.986;
//      ≥ the commentary 20 (n ≥ 3): advisory warning, ratio 1.084; the dashboard has no FAIL from it (before: n = 5, 26.03 / 20 = 1.30 FAIL).
//   3. Covers 0.15 in < h_ri/2: n stays 4 (circular case 1 geometry): S²/n = 18.78 < 22 PASS, advisory ≥ 16 (ratio 1.174).
//   Each: the worked block on Design Checks (c vs h_ri/2, n, S²/n vs 22, the commentary line), the Report steps, 0 KaTeX errors, 0 console errors.
//   node tests/smoke/edm-method-a-s2n.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now(); let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const { b, p, errs } = await openPage(path.join(REPO, 'elastomeric_design_module.html'));
try {
  await p.waitForFunction(() => typeof S === 'object' && LAST && window.katex);
  const run = g => p.evaluate(async g => {
    S = defaultState(); S.padType = g.pt; S.method = 'A'; Object.assign(S.geom, g.geom); S.ui.tab = 'tab-des'; EDR.on = false; recalc();
    await new Promise(r => setTimeout(r, 300)); const pane = document.getElementById('tab-des'); renderMathIn(pane); renderInlineMath(pane);
    const blk = document.querySelector('#tab-des [data-chk="appA"]'), lines = [...document.querySelectorAll('#tab-des .checkline[data-chk="appA"]')].map(e => e.innerText);
    const box = blk ? blk.closest('.eqbox') || blk.parentElement : null;
    const a = LAST.appA, d = LAST.dash.find(x => x.id === 'appA');
    const r = { a: JSON.parse(JSON.stringify(a)), d, nFail: LAST.nFail, gov: Math.max(...LAST.dash.map(x => x.dc || 0)), warn: LAST.warn.map(w => w.msg).filter(m => /C14\.7\.6\.1 commentary/.test(m)),
      lines, tex: [...document.querySelectorAll('#tab-des .ktx')].map(k => k.dataset.tex).filter(t => /n_\{int\}|h_\{ri\}\}\{2\}|S_i|C14\.7\.6\.1|cover/.test(t)), ke: document.querySelectorAll('#tab-des .katex-error').length,
      note: document.getElementById('tab-des').innerText };
    const mj = JSON.stringify(edrModel()); r.steps = ['S', 'S2', 'nint', 'half', 'ct', 'cb', 'n', 's2n', 'dc', 'advSel'].filter(id => mj.includes('"id":"appA.' + id + '"')); EDR.on = true; renderAll(); await new Promise(r => setTimeout(r, 400));
    const rt = document.getElementById('tab-rpt').innerText;
    r.rpt = { n: /n for S_i²\/n \(this check only/.test(mj), lim: /Method A applicability: S_i²\/n < 22 \(Art\. 14\.7\.6\.1\)/.test(mj), adv: /Commentary ratio, advisory only/.test(mj), sec: /Method A applicability/.test(rt), ke: document.querySelectorAll('#tab-rpt .katex-error').length, err: /Report error/.test(rt) };
    EDR.on = false; renderAll(); return r;
  }, g);
  // 1. circular, covers qualify, no advisory
  let r = await run({ pt: 'circRein', geom: { D: 13, hri: 0.375, nLayer: 4, cover: 0.25 } });
  assert.equal(r.a.nInt, 4); assert.equal(r.a.nA, 5); assert.equal(r.a.lim, 22); assert.equal(r.a.adv, 16);
  near(r.a.S2n, (13 / 1.5) ** 2 / 5, 1e-9, 'S²/n'); near(r.a.S2n, 15.02, 0.005, 'S²/n 15.02'); near(r.d.dc, 0.683, 0.0005, 'D/C');
  assert.equal(r.d.pass, true); assert.equal(r.a.advOn, false); assert.deepEqual(r.warn, []);
  assert.match(r.d.name, /S²\/n < 22 \[14\.7\.6\.1\]/);
  assert.ok(r.lines.some(t => /PASS/.test(t) && /S²\/n < 22/.test(t) && /0\.68/.test(t)), 'PASS line ' + r.lines);
  assert.ok(r.lines.some(t => /INFO/.test(t) && /commentary value 16/.test(t) && /no advisory/.test(t)), 'INFO commentary line ' + r.lines);
  assert.ok(r.tex.some(t => /n_\{int\}/.test(t) && /= 5\.0/.test(t)) && r.tex.some(t => /0\.250/.test(t) && /\\ge/.test(t) && /0\.188/.test(t)), 'worked n and cover ' + r.tex.join(' | '));
  { const T = r.tex.join(' | ');   // EDM-S2N §6: every step present and substituted
    for (const re of [/S_i = \\dfrac\{D\}\{4\\,h_\{ri\}\} = \\dfrac\{13\.00\}\{4\(0\.375\)\} = 8\.667/, /S_i\^2 = 8\.667\^2 = 75\.11/, /n_\{int\} = 4/, /top cover: \} c = 0\.250 .*= 0\.188.*qualifies/, /bottom cover: \} c = 0\.250/,
      /= 4 \+ 0\.5 \+ 0\.5 = 5\.0/, /\\dfrac\{75\.11\}\{5\.0\} = 15\.02 \\; < \\; 22/, /\\dfrac\{15\.02\}\{22\} = 0\.683 \\Rightarrow \\text\{PASS\}/, /circular\} \\Rightarrow 16/, /advisory only: .*\\dfrac\{15\.02\}\{16\} = 0\.939/]) assert.match(T, re); }
  assert.deepEqual(r.steps, ['S', 'S2', 'nint', 'half', 'ct', 'cb', 'n', 's2n', 'dc', 'advSel'], 'Report steps');
  assert.match(r.note, /this is the pass\/fail check/); assert.match(r.note, /Commentary \(advisory\)/);
  assert.equal(r.ke, 0); assert.ok(r.rpt.n && r.rpt.lim && r.rpt.adv && r.rpt.sec && !r.rpt.err && r.rpt.ke === 0, 'report ' + JSON.stringify(r.rpt));
  ok(`circular D 13: n 4 + ½ + ½ = 5, S²/n ${r.a.S2n.toFixed(2)} < 22 PASS (D/C ${r.d.dc.toFixed(3)}), below 16: no advisory; worked block and Report`);
  // 2. rectangular, advisory shown, not a FAIL
  r = await run({ pt: 'rectRein', geom: { L: 14, W: 22, hri: 0.375, nLayer: 5, cover: 0.25 } });
  assert.equal(r.a.nA, 6); assert.equal(r.a.adv, 20); near(r.a.S2n, (308 / 27) ** 2 / 6, 1e-9, 'S²/n'); near(r.a.S2n, 21.69, 0.005, 'S²/n 21.69');
  assert.equal(r.d.pass, true); near(r.d.dc, 0.986, 0.0005, 'D/C'); assert.equal(r.a.advOn, true); near(r.a.advR, 1.084, 0.0005, 'advisory ratio');
  assert.match(r.tex.join(' | '), /\\dfrac\{22\.00\}\{14\.00\} = 1\.571 \\; > \\; 1\.1 \\Rightarrow \\text\{rectangular, \} n = 6\.0 \\ge 3\\text\{: \} 20/);
  assert.match(r.tex.join(' | '), /S_i = \\dfrac\{L\\,W\}\{2\\,h_\{ri\}\(L\+W\)\} = \\dfrac\{\(14\.00\)\(22\.00\)\}\{2\(0\.375\)\(14\.00\+22\.00\)\} = 11\.407/);
  assert.equal(r.warn.length, 1); assert.match(r.warn[0], /Advisory, C14\.7\.6\.1 commentary guidance \(not a pass\/fail check\)/); assert.match(r.warn[0], /ratio 1\.08/);
  assert.ok(r.lines.some(t => /ADVISORY/.test(t) && /ratio 1\.08/.test(t)), 'ADVISORY line ' + r.lines);
  assert.ok(Math.abs(r.gov - r.a.advR) > 1e-9, 'the advisory ratio is not the governing D/C');
  assert.equal(r.ke, 0); assert.ok(r.rpt.adv && !r.rpt.err && r.rpt.ke === 0);
  ok(`rectangular 14 x 22: n 5 + 1 = 6, S²/n ${r.a.S2n.toFixed(2)} < 22 PASS (D/C ${r.d.dc.toFixed(3)}); advisory ≥ 20, ratio ${r.a.advR.toFixed(3)}, warning only (nFail ${r.nFail})`);
  // 3. thin covers: no increase of n
  r = await run({ pt: 'circRein', geom: { D: 13, hri: 0.375, nLayer: 4, cover: 0.15 } });
  assert.equal(r.a.nA, 4); assert.equal(r.a.cq, false); near(r.a.S2n, 18.78, 0.005, 'S²/n'); assert.equal(r.d.pass, true); assert.equal(r.a.advOn, true); near(r.a.advR, 1.174, 0.0005, 'ratio');
  assert.ok(r.tex.some(t => /0\.150/.test(t) && /does not qualify/.test(t)), 'cover < h_ri/2 worked'); assert.ok(r.tex.some(t => /= 4 \+ 0 = 4\.0/.test(t)), 'n = 4 + 0');
  ok(`covers 0.15 in < h_ri/2: n = 4, S²/n ${r.a.S2n.toFixed(2)} < 22 PASS, advisory ≥ 16 (ratio ${r.a.advR.toFixed(3)})`);
  assert.deepEqual(errs, [], 'console errors');
  console.log(`edm-method-a-s2n: ${n} checks OK (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
