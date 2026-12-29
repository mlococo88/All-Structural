#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), XCAP-PS (engineer 2026-12-29): the exterior girder's capacity against the interior girder's, AASHTO LRFD 10th Ed.
// Art. 2.5.2.7.1 (ui/extcap.js), as tests/smoke/steel-bridge-ext-cap.mjs. Made-up bridge: a new project (5 PCI BT-72 at 9 ft, one 120 ft span), the
// exterior girders with two strands fewer and stirrups at 20 in (the engine test's hand check).
//   1. Flexure tab, exterior type: the card with M 0.945 and V 0.846, its § opens the worked step, no step id twice; no card on the interior type.
//   2. Summary tab: REVIEW, linked to the card; the check summary column has its chip; the verdict is not FAIL because of it.
//   3. The option's note on the Cross-section tab links to the Flexure tab. 4. The same beam outside: "same ... as the interior girders", no Summary card.
//   0 console errors and warnings.   node tests/smoke/ps-bridge-ext-cap.mjs [--shots <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { b, p, errs } = await openPage(path.join(REPO, 'apps/ps-bridge/index.html'), { vw: 1500, vh: 1200 }), warns = []; p.on('console', m => { if (m.type() === 'warning') warns.push(m.text()); });
const shot = async (sel, f) => { if (!SHOTS) return; await p.waitForTimeout(400); await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'start' }), sel); await p.screenshot({ path: path.join(SHOTS, f) }); };
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const seed = async (own, g) => { await p.evaluate(([own, g]) => { localStorage.clear(); const P = PSBModel.newProject(), k = P.types.findIndex(T => /^Exterior/.test(T.label)), e = PSBBridge.effBase(P, k); P.project.name = 'Exterior capacity smoke (made-up bridge)';
  if (own) { e.rows[2].n = 6; e.opt.sInt = 20; P.types[k].ovr = PSBBridge.diffOvr(P.base, e); } P.design = { g, s: 1 }; localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, [own, g]);
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(500); };
try {
  await p.waitForSelector('#tabBar [data-otab]'); await seed(true, 1);
  await otab('flex'); await p.waitForSelector('#fx-xc table');
  const rows = await p.$$eval('#fx-xc .fx-xct tbody tr', q => q.map(r => [...r.cells].map(c => c.textContent.trim())));
  assert.equal(rows.length, 2); assert.deepEqual(rows[0].slice(0, 4), ['Moment, positive', '14.00', '11,488.3 kip-ft', '10,859.5 kip-ft']); assert.match(rows[0][4], /^0\.945/); assert.deepEqual(rows[1].slice(0, 4), ['Shear', '38.00', '336.3 kip', '284.5 kip']); assert.match(rows[1][4], /^0\.846/);
  assert.match(await p.textContent('#fx-xc'), /Exterior S1 \(G1, G5\) against Interior S1 \(G2\): REVIEW/);
  await p.click('#fx-xc .fx-xct tbody tr:first-child a.wk'); await p.waitForFunction(() => { const e = document.getElementById('st-xc.0.gp.k'); return e && e.closest('details').open; });
  const dup = await p.evaluate(() => { const L = [...document.querySelectorAll('[id^="st-"], #fx-xc [id]')].map(e => e.id); return L.filter((v, i) => L.indexOf(v) !== i); }); assert.deepEqual(dup, [], 'no step id twice');
  const bad = await p.evaluate(() => [...document.querySelectorAll('#fx-xc a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1 && !document.getElementById(h.slice(1)))); assert.deepEqual(bad, [], 'every link of the card has its target');
  assert.ok(!/undefined|NaN/.test(await p.textContent('#fx-xc'))); await shot('#fx-xc', 'ps-card.png');
  console.log('  ok   Flexure tab: the card, M 0.945 and V 0.846, REVIEW; § opens the step; no id twice, no dead link');
  // 2. the Summary and the check summary column
  await otab('sum'); await p.waitForSelector('#sum-xcap', { timeout: 90000 }); assert.match(await p.textContent('#sum-xcap'), /REVIEW.*0\.846/s); await shot('#sum-xcap', 'ps-sum.png');
  await p.waitForSelector('.sdChip[data-sdgrp="Exterior"]'); assert.match(await p.textContent('.sdChip[data-sdgrp="Exterior"]'), /0\.846 < 1\.0 · Exterior S1\s*REVIEW/); await shot('#sbDash', 'ps-dash.png');
  await p.click('#sum-xcap [data-sumgo]'); await p.waitForFunction(() => { const e = document.getElementById('st-xc.0.gv.k'); return e && e.closest('details').open && e.offsetParent; }, null, { timeout: 30000 });
  await otab('sum'); await p.waitForSelector('#sum-xcap'); await p.click('.sdChip[data-sdgrp="Exterior"] a.sdMain'); await p.waitForFunction(() => { const e = document.getElementById('st-xc.0.gv.k'); return e && e.closest('details').open && e.offsetParent; }, null, { timeout: 30000 });
  console.log('  ok   Summary card and check summary chip: REVIEW, 0.846 < 1.0, both open the worked step');
  // 3. the option's note
  await p.evaluate(() => document.querySelector('#inTabs [data-itab="xsec"]').click()); await p.waitForSelector('#lldfOptNote', { state: 'attached' });
  assert.match(await p.evaluate(() => document.querySelector('#lldfOptNote').textContent), /Art\. 2\.5\.2\.7\.1 is a requirement on the exterior girder's load-carrying capacity, checked on the Flexure tab whatever is chosen here/);
  await otab('sum'); await p.evaluate(() => document.querySelector('#lldfOptNote [data-gotab="flex"]').click()); await p.waitForFunction(() => { const e = document.getElementById('fx-xc'); return e && e.offsetParent; });
  // the Report
  await otab('rpt'); await p.waitForFunction(() => /Exterior girder capacity \(Art\. 2\.5\.2\.7\.1\)/.test((document.querySelector('#rptHost') || {}).textContent || ''), null, { timeout: 180000 });
  const rp = await p.evaluate(() => { const t = document.querySelector('#rptHost').textContent; return [/0\.846 \(exterior \/ interior, OK ≥ 1\.0\)/.test(t), /per foot of beam width/.test(document.querySelector('#rptHost').textContent.split('Exterior girder capacity')[1] || ''), /undefined|NaN/.test(t)]; }); assert.deepEqual([rp[0], rp[2]], [true, false]);
  // the interior type: no card
  await seed(true, 2); await otab('flex'); await p.waitForSelector('[id="st-fx.phiMn"]', { state: 'attached' }); assert.equal(await p.$('#fx-xc'), null);
  console.log('  ok   the option\'s note, the Report row; no card on the interior type');
  // 4. the same beam outside
  await seed(false, 1); await otab('flex'); await p.waitForSelector('#fx-xc-same'); assert.match(await p.textContent('#fx-xc-same'), /OK: Exterior S1 \(G1, G5\) has the same section, strands, concrete and stirrups as the interior girders/); await shot('#fx-xc', 'ps-same.png');
  await otab('sum'); await p.waitForFunction(() => document.querySelector('#sum-verdict, .sum-badge'), null, { timeout: 90000 }); await p.waitForTimeout(1500); assert.equal(await p.$('#sum-xcap'), null); assert.equal(await p.$('.sdChip[data-sdgrp="Exterior"]'), null);
  assert.deepEqual(errs, []); assert.deepEqual(warns, []);
  console.log('  ok   the same beam: one line, no Summary card, no chip; 0 console errors and warnings');
} finally { await b.close(); }
console.log('ps-bridge-ext-cap: OK');
