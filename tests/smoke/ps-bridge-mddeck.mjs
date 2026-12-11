#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), MDTAB (2026-12-10; engine/mddeck.js): the MassDOT Part II deck table (Dwg 7.2.2) as the owner's
// minimum. Headless Chromium, file://. Made-up bridge: owner MassDOT, MassDOT NEBT 1600, two 100 ft spans made continuous, deck design on:
//   1. Deck tab: the card #card-dkmd (the 9'-0" row, the three checks PASS), its worked steps dk.md.*, no KaTeX error;
//   2. Flexure tab: the card #card-fxmd (the longitudinal bars over the pier), the steps fx.md.*; every engine value on both cards = compute;
//   3. 0 console errors, psb2.* keys only. SHOT=<dir> saves ps-mddeck.png.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), SHOT = process.env.SHOT;
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1100 });
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 200)); } };
const vals = id => p.evaluate(id => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, R = PSBHoldDown.compute(PSBDesign.inputs(P));
  const at = q => q.split('.').reduce((o, k) => (o == null ? o : o[k]), R), bad = [], card = document.getElementById(id);
  [...card.querySelectorAll('[data-ev]')].forEach(s => { const v = at(s.dataset.ev), d = +s.dataset.d, div = +s.dataset.div || 0; const want = typeof v === 'number' ? PSBOutKit.fx(div ? v / div : v, d) : null;
    if (want == null || !s.textContent.includes(want)) bad.push(s.dataset.ev); });
  return { bad, text: card.textContent.replace(/\s+/g, ' '), katexErr: document.querySelectorAll('.katex-error').length }; }, id);
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'MDTAB smoke (made-up bridge)'; P.base.owner = 'MassDOT'; P.base.girder = 'MassDOT NEBT 1600';
    P.base.deck.on = true; P.base.harp.yEnd = 50; P.spans = { lengths: [100, 100], continuity: 'composite' }; P.xs.skews = [0, 0, 0]; Object.assign(P.base.cont, { on: true, restraint: false });
    P.types = PSBBridge.newTypes(P); PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 }; localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400);
  await otab('deck'); await until(() => p.evaluate(() => !!document.getElementById('card-dkmd') && !!document.getElementById('st-dk.md.b')), 60000, 'the deck table card');
  const D = await vals('card-dkmd'); assert.deepEqual(D.bad, []); assert.equal(D.katexErr, 0);
  assert.match(D.text, /maximum beam spacing 9\.0 ft/); assert.equal((D.text.match(/PASS/g) || []).length, 3, D.text);
  ok('Deck tab: the MassDOT Part II card, the 9.0 ft row, three checks PASS, the dk.md.* steps, no KaTeX error');
  if (SHOT) { await p.locator('#card-dkmd').scrollIntoViewIfNeeded(); await p.locator('#card-dkmd').screenshot({ path: path.join(SHOT, 'ps-mddeck.png') }); }
  await otab('flex'); await until(() => p.evaluate(() => !!document.getElementById('card-fxmd') && !!document.getElementById('st-fx.md.lg')), 60000, 'the pier card');
  const F = await vals('card-fxmd'); assert.deepEqual(F.bad, []); assert.equal(F.katexErr, 0); assert.match(F.text, /PASS/);
  ok('Flexure tab: the longitudinal deck bars over the pier against the table, PASS, the fx.md.* steps');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), 'keys ' + keys.join(', '));
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  ok(`keys written: psb2.* only (${keys.length}); 0 console errors`);
  console.log(`ps-bridge-mddeck: ${n} checks passed`);
} finally { await b.close(); }
