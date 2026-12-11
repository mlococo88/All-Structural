#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), LLSH-BC (2026-12-11) in the page: a spread box beam (MassDOT B36-33 spread) as cross-section type
// (b) / (c) from shared/lldf.js (engine/lldf-shared.js). Headless Chromium, file://, the CDN libraries from tests/libs. Made-up bridge: a new
// project, girder MassDOT B36-33 spread, 5 girders at 9 ft, overhangs 3 ft, span 90 ft, skew 35°.
//   1. interior G3: DF_M, DF_V = SharedLLDF.computeBridge type 'bc'; the Loads & LLDF tab shows the type (b) / (c) card (#bcNote) and the
//      steps ld.bc.type, ld.m2 (the spread box equation), ld.skM (1.05 − 0.25 tanθ); the Report has them;
//   2. exterior G1: e_M, e_V of type (b) / (c) (steps ld.bc.eM, ld.bc.eV); no rigid-section step;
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
const setBridge = g => p.evaluate(g => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'LLSH-BC smoke (made-up bridge)'; P.base.girder = 'MassDOT B36-33 spread';
  P.xs.nb = 5; P.xs.bays = [9, 9, 9, 9]; P.xs.ohL = P.xs.ohR = 3; P.xs.skews = [35, 35]; P.spans.lengths = [90]; P.base.rows = [{ n: 12, y: 2.5, dbnd: 0, nd: 0 }, { n: 12, y: 4.5, dbnd: 0, nd: 0 }]; P.base.harp = Object.assign({}, P.base.harp, { n: 0 }); P.design = { g, s: 1 };
  localStorage.setItem('psb2.project.current', PSBModel.exportJSON(PSBModel.importJSON(PSBModel.exportJSON(P)).project)); }, g);
const calc = () => p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, i = PSBDesign.inputs(P), R = PSBHoldDown.compute(JSON.parse(JSON.stringify(i)));
  const de1 = PSBDesign.deOf(P, 1), den = PSBDesign.deOf(P, P.xs.nb);
  const q = { type: 'bc', L: +i.L, spans: [+i.L], ts: +i.ts, depth: R.g.h, skew: 35, skewV: null, OL: +P.xs.ohL, OR: +P.xs.ohR, rL: +P.xs.ohL - de1, rR: +P.xs.ohR - den, Nb: P.xs.nb,
    spacings: P.xs.bays.slice(), I: 0, A: 0, eg: 0, n: 1, boxB: 0, boxI: 0, boxJ: 0, truckGaps: [] };
  const m = SharedLLDF.computeBridge(q).members[P.design.g - 1];
  return { bc: !!R.df.bc, dfm: R.dfm, dfv: R.dfv, gM: m.gM, gV: m.gV }; });
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await setBridge(3); await reload();
  const r1 = await calc(); assert.ok(r1.bc, 'df.bc'); near(r1.dfm, r1.gM, 1e-12, 'DF_M = shared'); near(r1.dfv, r1.gV, 1e-12, 'DF_V = shared');
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('st-ld.bc.type') && !!document.getElementById('bcNote')), 60000, 'the type (b) / (c) steps');
  const t1 = await p.evaluate(() => ({ note: document.getElementById('bcNote').textContent, skM: document.getElementById('st-ld.skM').textContent }));
  assert.match(t1.note, /type \(b\) \/ \(c\)/); assert.match(t1.note, /shared\/lldf\.js/); assert.match(t1.skM, /1\.05/);
  ok(`interior G3, skew 35°: DF_M ${r1.dfm.toFixed(4)} / DF_V ${r1.dfv.toFixed(4)} = shared/lldf.js type (b) / (c); card and steps on the Loads & LLDF tab`);
  await otab('rpt'); await until(() => p.evaluate(() => /type \(b\) \/ \(c\)/.test((document.getElementById('rptHost') || document.body).textContent)), 90000, 'the Report');
  ok('the Report shows the type (b) / (c) steps');
  await setBridge(1); await reload();
  const r2 = await calc(); near(r2.dfm, r2.gM, 1e-12, 'ext DF_M'); near(r2.dfv, r2.gV, 1e-12, 'ext DF_V');
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('st-ld.bc.eM')), 60000, 'the exterior steps');
  assert.equal(await p.evaluate(() => !!document.getElementById('st-ld.rigid')), false, 'no rigid-section step');
  ok(`exterior G1: DF_M ${r2.dfm.toFixed(4)} / DF_V ${r2.dfv.toFixed(4)} = shared; e_M / e_V of type (b) / (c); no rigid section`);
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), 'keys ' + keys.join(', '));
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  ok(`keys written: psb2.* only (${keys.length}); 0 console errors`);
  console.log(`ps-bridge-llshbc: ${n} checks passed`);
} finally { await b.close(); }
