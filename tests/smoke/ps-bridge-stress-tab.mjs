#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), STAB + PHIW (2026-12-04, engineer: "an input tab for stresses, where do I define the corrosion
// condition" / "Yes build it, and add the phi_w check too"). Headless Chromium, file://, the CDN libraries from tests/libs. Made-up bridge: a
// thin-walled Custom box 48 × 48 in (webs 2 in, slabs 3 in, void 44 × 42 in), two 60 ft spans made continuous, G2 of span 1:
//   1. the input tab row: Stresses between Loads and Owner rules; its cards: Exposure and limit factors (corrosion, release factor), Service
//      stress analysis (release section, γ_LL Service III), Release tension steel, Stress limits in force (#stLimTbl: the engine's R.lim
//      values; Service I full = 0.60 (0.850)(8.5) = 4.335 ksi, φ_w set by the box walls, λ_w 21.00); the moved inputs are no longer on the
//      Loads, Owner rules and Girders & strands tabs (Owner rules: the note linking here);
//   2. corrosion Severe on the tab: saved as base.opt.corrosion = 'severe' (the same path), the Service III row = min(0.0948√8.5, 0.3);
//   3. the table's worked-step link: the Stresses output tab with step st.lim.srvC2 shown; the φ_w steps and the φ_w note there, no KaTeX error;
//   4. the Report has the φ_w note; the keys written are psb2.* only; 0 console errors. SHOT=<dir> saves ps-stress-tab.png.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), SHOT = process.env.SHOT;
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1100 });
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const itab = t => p.evaluate(t => document.querySelector(`#inTabs [data-itab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 200)); } };
const reload = async () => { await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400); };
const saved = () => p.evaluate(() => PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project);
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'STAB smoke (made-up bridge)';
    P.base.girder = 'Custom'; P.base.cust = { box: true, h: 48, w: 48, A: 456, I: 170712, yb: 24, bw: 4, wall: 3, voidW: 44, voidH: 42 };
    P.base.ts = 6; P.base.harp.n = 0; P.base.rows = [{ n: 10, y: 2, nd: 0, dbnd: 0 }];
    P.spans = { lengths: [60, 60], continuity: 'composite' }; P.xs.skews = [0, 0, 0]; Object.assign(P.base.cont, { on: true, restraint: false });
    P.types = PSBBridge.newTypes(P); PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 };
    localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await reload();
  // 1. the tab and its cards
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#inTabs [data-itab]')].map(e => e.dataset.itab));
  assert.deepEqual(tabs, ['proj', 'layout', 'xsec', 'gird', 'mat', 'dd', 'loads', 'stress', 'own', 'ad']);
  await itab('stress'); await until(() => p.evaluate(() => !!document.getElementById('stLimTbl')), 60000, 'the limits in force');
  const T = await p.evaluate(() => {
    const pane = id => document.querySelector(`#inPanes [data-pane="${id}"]`), has = (id, path) => !!pane(id).querySelector(`[data-path="${path}"]`);
    const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, R = PSBHoldDown.compute(PSBDesign.inputs(P));
    const rows = [...document.querySelectorAll('#stLimTbl tbody tr')].map(r => [...r.cells].map(c => c.textContent.replace(/\s+/g, ' ').trim()));
    const moved = ['base.opt.corrosion', 'base.opt.relCfac', 'base.opt.useTrans', 'base.opt.gLLs3', 'base.opt.relBondedReinf'];
    return { rows, lim: R.lim, phi: R.phiw.phi, here: moved.map(q => has('stress', q)), cards: [...pane('stress').querySelectorAll('section.sec')].map(s => s.id),
      away: ['loads', 'own', 'gird'].flatMap(t => moved.filter(q => has(t, q)).map(q => t + ':' + q)), ownNote: !!document.getElementById('ownStressNote'), note: (document.getElementById('stPhiwIn') || {}).textContent || '' };
  });
  assert.deepEqual(T.here, [true, true, true, true, true]); assert.deepEqual(T.away, []); assert.equal(T.ownNote, true);
  assert.deepEqual(T.cards, ['card-limits', 'card-stress', 'card-rel', 'card-stlim']);
  assert.equal(T.phi, 0.85); assert.equal(T.lim.srvC2.toFixed(3), '4.335');
  const full = T.rows.find(r => /\+ transient loads/.test(r[0])); assert.ok(full, T.rows.map(r => r[0]).join(' | '));
  assert.equal(full[2], '4.335'); assert.match(full[1], /φw = 0\.850/); assert.match(full[3], /λw = 21\.00/);
  assert.equal(T.rows.find(r => /^Compression at release/.test(r[0]))[2], T.lim.relC.toFixed(3));
  assert.ok(T.rows.some(r => /near an interior support/.test(r[0])), 'the interior-support rows');
  assert.match(T.note, /φ_w = 0\.850/);
  ok(`Stresses input tab between Loads and Owner rules: 4 cards, the 5 moved inputs here only (Owner rules: the link note); limits in force: ${T.rows.length} rows, Service I full 4.335 ksi (φ_w 0.850, λ_w 21.00)`);
  if (SHOT) { await p.locator('#card-stlim').scrollIntoViewIfNeeded(); await p.locator('#card-stlim').screenshot({ path: path.join(SHOT, 'ps-stress-tab.png') }); }
  // 2. corrosion Severe on the tab: the same saved path
  assert.equal((await saved()).base.opt.corrosion, 'normal');
  await p.evaluate(() => { const e = document.getElementById('i_base.opt.corrosion'); e.value = 'severe'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await until(async () => (await saved()).base.opt.corrosion === 'severe', 30000, 'severe saved');
  await until(() => p.evaluate(() => [...document.querySelectorAll('#stLimTbl tbody tr')].some(r => /severe/.test(r.cells[1].textContent))), 30000, 'the table redrawn');
  const s3 = await p.evaluate(() => [...document.querySelectorAll('#stLimTbl tbody tr')].find(r => /Service III \(bottom/.test(r.cells[0].textContent)).cells[2].textContent);
  assert.equal(s3, '-' + Math.min(0.0948 * Math.sqrt(8.5), 0.3).toFixed(3));
  ok(`corrosion Severe on the Stresses tab: saved as base.opt.corrosion = 'severe'; Service III limit ${s3} ksi = −min(0.0948√8.5, 0.3)`);
  // 3. the worked-step link
  await p.evaluate(() => [...document.querySelectorAll('#stLimTbl a.wk')].find(a => a.getAttribute('href') === '#st-st.lim.srvC2').click());
  await until(() => p.evaluate(() => document.querySelector('#tabBar [data-otab="str"]').getAttribute('aria-selected') === 'true' && !!document.getElementById('st-st.lim.srvC2')), 60000, 'the Stresses output tab');
  const O = await p.evaluate(() => ({ steps: ['st.lim.phiw', 'st.lim.lamw.web', 'st.lim.lamw.top', 'st.lim.lamw.bot'].map(id => !!document.getElementById('st-' + id)),
    note: (document.getElementById('stPhiwNote') || {}).textContent || '', katexErr: document.querySelectorAll('.katex-error').length }));
  assert.deepEqual(O.steps, [true, true, true, true]); assert.match(O.note, /0\.60\(0\.850\) f′c = 4\.335 ksi/); assert.equal(O.katexErr, 0);
  ok('the limit\'s § link: Stresses output tab, step st.lim.srvC2 shown; the φ_w and λ_w steps and the φ_w note there; no KaTeX error');
  // 4. the Report
  await otab('rpt'); await until(() => p.evaluate(() => /Hollow-section reduction factor φ_w/.test((document.querySelector('#rptHost') || {}).textContent || '')), 180000, 'the Report φ_w');
  ok('Report: the φ_w step');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), 'keys ' + keys.join(', '));
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  ok(`keys written: psb2.* only (${keys.length}); 0 console errors`);
  console.log(`ps-bridge-stress-tab: ${n} checks passed`);
} finally { await b.close(); }
