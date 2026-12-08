#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), NL1-FG (2026-12-03) in the page: a roadway of one design lane (N_L = 1) gives box beams / deck slabs
// (types f / g) and NEXT F the one-lane distribution factors only. Headless Chromium, file://, the CDN libraries from tests/libs. The made-up
// bridges of tests/engine/psbridge-nl1fg.test.mjs:
//   1. type (g): 5 AASHTO BIII-36 (39in) at 3 ft, no topping, 60 ft (w = 16 ft), G2: the Loads & LLDF tab shows the row "One design lane
//      (N_L = 1)" in the (f)/(g) card, DF_M 0.2244 (g_M1), the fgNote sentence, the worked steps ld.nl1.gM / ld.nl1.gV, every engine value
//      (data-ev) = the page's computeAll;
//   2. NEXT 24F: 3 beams at 8 ft, 45 ft, 8 in deck (w = 19 ft), G1: the per-stem card's two rows (two or more lanes, not used; one design
//      lane) and DF_M 0.7312 (max(g_lever, R_1) + g_M1,st), the steps ld.nl1.*; every engine value = computeAll;
//   3. the keys written are psb2.* only; 0 console errors; no KaTeX errors. SHOT=<dir> saves ps-nl1fg-box.png and ps-nl1fg-next.png.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), SHOT = process.env.SHOT;
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1100 });
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 200)); } };
const reload = async () => { await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400); };
const load = async (kind) => {
  await p.evaluate(kind => { localStorage.clear(); let P;
    if (kind === 'box') { P = PSBModel.defaultProject(); P.project.name = 'NL1-FG box smoke (made-up bridge)'; P.base.girder = 'AASHTO BIII-36 (39in)'; P.base.ts = 0; P.base.harp.n = 0;
      P.base.rows = [{ n: 12, y: 2, nd: 4, dbnd: 10 }]; P.xs.bays = [3, 3, 3, 3]; P.base.owner = 'AASHTO'; P.base.opt.etaI = false; P.base.loads.diaph = []; P.spans.lengths = [60];
      P.types = PSBBridge.newTypes(P); PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 }; }
    else { P = PSBModel.newProject(); P.project.name = 'NL1-FG NEXT smoke (made-up bridge)'; P.spans.lengths = [45]; P.xs.nb = 3; P.xs.bays = [8, 8]; P.xs.ohL = 4; P.xs.ohR = 4; P.xs.skews = [0, 0];
      P.base.girder = 'NEXT 24F'; P.base.ts = 8; P.base.harp.n = 0; P.base.loads.NL = 1;
      P.base.rows = [{ n: 10, y: 2.875, nd: 2, dbnd: 5 }, { n: 10, y: 4.875, nd: 2, dbnd: 5 }, { n: 4, y: 6.875, nd: 0, dbnd: 0 }];
      P.xs.dl.barL.bw = 2.5; P.xs.dl.barR.bw = 2.5; P.design = { g: 1, s: 1 }; }
    localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, kind);
  await reload(); await otab('lds');
};
const scan = () => p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, R = PSBHoldDown.compute(PSBDesign.inputs(P));
  const at = q => q.split('.').reduce((o, k) => (o == null ? o : o[k]), R), bad = [], pane = document.querySelector('#out') || document.body;
  [...pane.querySelectorAll('[data-ev]')].forEach(s => { const v = at(s.dataset.ev), d = +s.dataset.d, div = +s.dataset.div || 0; const want = typeof v === 'number' ? PSBOutKit.fx(div ? v / div : v, d) : null; if (want !== s.textContent) bad.push(`${s.dataset.ev}: ${s.textContent} vs ${want}`); });
  return { g: PSBDesign.sel(P).g, nl1: !!R.df.nl1, dfm: R.dfm, dfv: R.dfv, bad, n: pane.querySelectorAll('[data-ev]').length, text: pane.textContent.replace(/\s+/g, ' '),
    steps: ['ld.nl1.gM', 'ld.nl1.gV'].filter(id => document.getElementById('st-' + id)).length, katexErr: document.querySelectorAll('.katex-error').length }; });
try {
  await p.waitForSelector('#tabBar [data-otab]');
  // 1. type (g) box
  await load('box'); await until(() => p.evaluate(() => !!document.getElementById('fgNote')), 60000, 'the (f)/(g) card');
  await until(() => p.evaluate(() => !!document.getElementById('st-ld.nl1.gM')), 60000, 'the one-lane steps');
  let T = await scan();
  assert.equal(T.g, 2); assert.ok(T.nl1, 'df.nl1'); assert.ok(Math.abs(T.dfm - 0.22437) < 5e-5, 'DF_M ' + T.dfm); assert.deepEqual(T.bad, []); assert.ok(T.n > 20, 'values ' + T.n);
  assert.match(T.text, /One design lane \(NL = 1\) ?roadway 16\.00 ft: the one-lane column only/); assert.equal(T.steps, 2); assert.equal(T.katexErr, 0);
  ok(`type (g) box, G2: DF_M ${T.dfm.toFixed(4)} = g_M1, the row "One design lane (N_L = 1)", steps ld.nl1.gM / gV, ${T.n} engine values = the page's computeAll`);
  if (SHOT) { await p.locator('section.sec:has(#fgNote)').scrollIntoViewIfNeeded(); await p.locator('section.sec:has(#fgNote)').screenshot({ path: path.join(SHOT, 'ps-nl1fg-box.png') }); }
  // 2. NEXT 24F
  await load('next'); await until(() => p.evaluate(() => !!document.querySelector('#nxStems')), 60000, 'the per-stem card');
  await until(() => p.evaluate(() => !!document.getElementById('st-ld.nl1.gM')), 60000, 'the one-lane steps');
  T = await scan();
  assert.equal(T.g, 1); assert.ok(T.nl1, 'df.nl1'); assert.ok(Math.abs(T.dfm - 0.73124) < 5e-5, 'DF_M ' + T.dfm); assert.deepEqual(T.bad, []); assert.ok(T.n > 30, 'values ' + T.n);
  assert.match(T.text, /two or more lanes \(not used: NL = 1\)/); assert.match(T.text, /one design lane \(NL = 1\)/); assert.match(T.text, /each stem's one-lane factors only/);
  assert.equal(T.steps, 2); assert.equal(T.katexErr, 0);
  ok(`NEXT 24F, G1: DF_M ${T.dfm.toFixed(4)} = max(g_lever, R_1) + g_M1,st, the two rows of the per-stem card, steps ld.nl1.gM / gV, ${T.n} engine values = the page's computeAll`);
  if (SHOT) { await p.locator('section.sec:has(#nxStems)').scrollIntoViewIfNeeded(); await p.locator('section.sec:has(#nxStems)').screenshot({ path: path.join(SHOT, 'ps-nl1fg-next.png') }); }
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), 'keys ' + keys.join(', '));
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  ok(`keys written: psb2.* only (${keys.length}); 0 console errors`);
  console.log(`ps-bridge-nl1fg: ${n} checks passed`);
} finally { await b.close(); }
