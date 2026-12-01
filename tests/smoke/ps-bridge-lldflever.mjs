#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), LV-3 (2026-12-01) in the page: the lever rule for N_b = 3 and S > 16 ft (engine/lldf-lever.js over
// shared/lldf.js). Headless Chromium, file://, the CDN libraries from tests/libs. Made-up bridges: a new project (PCI BT-72) with 3 girders
// at 9 ft (span 90 ft) and with 5 girders at 17 ft (span 130 ft, overhangs 4 ft).
//   1. N_b = 3, interior G2 shown: DF_V = 0.8889 (the lever rule, Table 4.6.2.2.3a-1; 0.8839 by the equation before), the page's factors =
//      SharedLLDF.computeBridge of the same bridge; the Loads & LLDF tab shows the steps ld.lv.* naming the rule, and the Report has them;
//   2. S = 17 ft, interior G2: DF_M = DF_V = 1.4118 (Art. 4.6.2.2.1) = shared/lldf.js; the step ld.lv.S on the tab;
//   3. the keys written are psb2.* only; 0 console errors.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000 });
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 200)); } };
const reload = async () => { await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400); };
const near = (a, b2, t, m) => assert.ok(Math.abs(a - b2) <= t, `${m}: ${a} vs ${b2}`);
const setBridge = (nb, S, oh, L, g) => p.evaluate(([nb, S, oh, L, g]) => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'LV-3 smoke (made-up bridge)';
  P.xs.nb = nb; P.xs.bays = Array(nb - 1).fill(S); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = [L]; P.design = { g, s: 1 };
  localStorage.setItem('psb2.project.current', PSBModel.exportJSON(PSBModel.importJSON(PSBModel.exportJSON(P)).project)); }, [nb, S, oh, L, g]);
const calc = () => p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, i = PSBDesign.inputs(P), R = PSBHoldDown.compute(JSON.parse(JSON.stringify(i)));
  const G = R.g, cp = R.cp, de1 = PSBDesign.deOf(P, 1), den = PSBDesign.deOf(P, P.xs.nb);
  const q = { type: 'k', L: +i.L, spans: [+i.L], ts: +i.ts, depth: G.h, skew: 0, skewV: null, OL: +P.xs.ohL, OR: +P.xs.ohR, rL: +P.xs.ohL - de1, rR: +P.xs.ohR - den, Nb: P.xs.nb, spacings: P.xs.bays.slice(),
    I: G.I, A: G.A, eg: (G.h + (+i.th) + (+i.ts) / 2) - G.yb, n: cp.Ecg / cp.Ecd, boxB: 0, boxI: 0, boxJ: 0, truckGaps: [] };
  const m = SharedLLDF.computeBridge(q).members[P.design.g - 1];
  return { pos: i.loads.pos, lever: !!i.lever, dfm: R.dfm, dfv: R.dfv, gM: m.gM, gV: m.gV, rule: R.df.lv ? R.df.lv.rule : null }; });
try {
  await p.waitForSelector('#tabBar [data-otab]');
  // 1. N_b = 3
  await setBridge(3, 9, 3, 90, 2); await reload();
  const r1 = await calc(); assert.equal(r1.pos, 'interior'); assert.ok(r1.lever); assert.equal(r1.rule, 'N_b = 3');
  near(r1.dfv, 8 / 9, 1e-12, 'DF_V lever'); near(r1.dfv, r1.gV, 1e-12, 'DF_V = shared'); near(r1.dfm, r1.gM, 1e-12, 'DF_M = shared');
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('st-ld.lv.v2')), 60000, 'the lever rule steps');
  const l1 = await p.evaluate(() => ({ nb: document.getElementById('st-ld.lv.Nb').textContent, v2: document.getElementById('st-ld.lv.v2').textContent, l2: document.getElementById('st-ld.lv.l2.g').textContent, dfv: document.getElementById('st-ld.dfv').textContent }));
  assert.match(l1.nb, /lever rule \(Tables 4\.6\.2\.2\.2b-1 and 4\.6\.2\.2\.3a-1, N_b = 3\)/); assert.match(l1.v2, /lever rule \(Table 4\.6\.2\.2\.3a-1, N_b = 3\)/); assert.match(l1.l2, /0\.8889/); assert.match(l1.dfv, /0\.8889/);
  ok(`N_b = 3, interior G2: DF_M ${r1.dfm.toFixed(4)} / DF_V ${r1.dfv.toFixed(4)} = lldf.html's engine (shared/lldf.js); steps ld.lv.* on the Loads & LLDF tab`);
  await otab('rpt'); await until(() => p.evaluate(() => !!document.querySelector('#rptHost [id="st-ld.lv.v2"], #rptHost [data-step="ld.lv.v2"]') || /Interior shear DF used, two or more lanes: lever rule/.test((document.querySelector('#rptHost') || {}).textContent || '')), 180000, 'the Report steps');
  ok('the Report shows the lever rule steps');
  // 2. S = 17 ft
  await setBridge(5, 17, 4, 130, 2); await reload();
  const r2 = await calc(); assert.equal(r2.rule, 'S > 16 ft'); near(r2.dfm, 24 / 17, 1e-12, 'DF_M'); near(r2.dfv, 24 / 17, 1e-12, 'DF_V'); near(r2.dfm, r2.gM, 1e-12, 'shared M'); near(r2.dfv, r2.gV, 1e-12, 'shared V');
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('st-ld.lv.S')), 60000, 'the S > 16 step');
  const l2 = await p.evaluate(() => document.getElementById('st-ld.lv.S').textContent); assert.match(l2, /Art\. 4\.6\.2\.2\.1, S > 16\.0 ft/);
  ok(`S = 17 ft, interior G2: DF_M = DF_V = ${r2.dfm.toFixed(4)} (lever rule, Art. 4.6.2.2.1) = shared/lldf.js; step ld.lv.S on the tab`);
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), 'keys ' + keys.join(', '));
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  ok(`keys written: psb2.* only (${keys.length}); 0 console errors`);
  console.log(`ps-bridge-lldflever: ${n} checks passed`);
} finally { await b.close(); }
