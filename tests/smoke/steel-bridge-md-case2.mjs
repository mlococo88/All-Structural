#!/usr/bin/env node
// Browser smoke test of MDSW2 (MassDOT 3.5.3.11 Case II, engineer's decision 2026-12-15): apps/steel-bridge/index.html, headless Chromium,
// the built-in project with owner MassDOT and a 12 in (not mountable) 6 ft sidewalk on the left, the exterior type on G1.
//   1. Flexure tab: the card "MassDOT 3.5.3.11 Case II (Strength II), sidewalk beams" with its governing ratio and worked steps (c2-fx.Mu,
//      1.35); clicking a row selects it;
//   2. Shear & stiffeners tab: the Case II shear card (GS11);
//   3. Report: the Flexure and Shear subsections; 0 KaTeX errors; 0 console errors.
//   node tests/smoke/steel-bridge-md-case2.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_DEFAULT, SBD_SUBALL } from './sbd-seed.mjs';

const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const P = JSON.parse(JSON.stringify(SBD_DEFAULT));
P.ownerRules = { ...(P.ownerRules || {}), owner: 'MassDOT' }; P.project.owner = 'MassDOT';
P.xs.sidewalks.L = { w: 6, t: 12, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75; P.girders[0].line = 0;
const tap = (p, sel) => p.$eval(sel, el => el.click());
const settle = (p, t = 240000) => p.waitForFunction(() => !document.querySelector('#out .alert.stale:not([hidden])') && !/Calculating/.test((document.querySelector('#out') || {}).textContent || ''), null, { timeout: t });

const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P, null, 2) } });
try {
  await p.waitForSelector('#tabBar [data-otab="flex"]');
  await tap(p, '#tabBar [data-otab="flex"]'); await p.waitForSelector('#out #fx_calc, #out #fx-c2', { timeout: 120000 });
  if (await p.$('#out .alert.stale:not([hidden]) #fx_calc')) await tap(p, '#fx_calc');
  await p.waitForSelector('#out #fx-c2', { timeout: 240000 });
  const t = await p.$eval('#out #fx-c2', e => e.textContent);
  assert.match(t, /MassDOT 3\.5\.3\.11 Case II \(Strength II\), sidewalk beams/); assert.match(t, /Governing: .* ratio \d\.\d{3}/);
  assert.ok(await p.$('#out #fx-c2 [id="st-c2-fx.Mu"]'), 'the Case II M_u step');
  assert.ok(!/NaN|undefined/.test(t), 'NaN / undefined in the Case II card');
  await p.$eval('#out .fx-c2list [data-fxc2="0"]', el => el.click()); await p.waitForSelector('#out .fx-c2list tr.sel[data-fxc2="0"]');
  await tap(p, '#tabBar [data-otab="shear"]'); await p.waitForSelector('#out #sh_calc, #out #sh-c2', { timeout: 120000 });
  if (await p.$('#out .alert.stale:not([hidden]) #sh_calc')) await tap(p, '#sh_calc');
  await p.waitForSelector('#out #sh-c2', { timeout: 240000 });
  assert.match(await p.$eval('#out #sh-c2', e => e.textContent), /Governing station: .*GS11 ratio \d\.\d{3}/);
  await tap(p, '#tabBar [data-otab="rpt"]'); await tap(p, '#rp_build'); await p.waitForSelector('.rp-doc .rp-h1', { timeout: 300000 });
  const rp = await p.evaluate(() => { const d = document.querySelector('.rp-doc'); return { t: d.textContent, k: d.querySelectorAll('.katex-error').length }; });
  assert.match(rp.t, /MassDOT 3\.5\.3\.11 Case II \(Strength II\), sidewalk beams: shear/); assert.match(rp.t, /Worked steps under Case II/); assert.equal(rp.k, 0);
  assert.deepEqual(errs, [], 'console errors');
  console.log('ok steel-bridge-md-case2');
} finally { await b.close(); }
