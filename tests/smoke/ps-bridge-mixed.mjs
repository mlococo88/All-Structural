#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), PSMIX (2026-12-03, engineer: "When i try to change the size of one of my girders (exterior type)
// it changes all the girders to that size" / "I could have 3ft wide deck beams mixed with 4ft wide deck beams"). Headless Chromium, file://.
//   1. A five-beam SIII-36 deck-beam bridge: "Entered values for: Exterior S1" on the Girders & strands tab, Girder section SIII-48: the
//      Exterior type has SIII-48 (types[].ovr.girder), the Interior type and the base keep SIII-36; no input error, the mixed-section
//      warning (4.6.2.2.1) on the input check;
//   2. the output tabs: Exterior on G1 shows the 48 in beam, Interior on G3 the 36 in beam (the shown cell's inputs); the typical section
//      draws 48, 36, 36, 36, 48 in beams;
//   3. 0 console errors; psb2.* keys only.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000 });
const S36 = 'AASHTO SIII-36 (18in)', S48 = 'AASHTO SIII-48 (18in)';
try {
  await p.waitForSelector('#inTabs [data-itab]');
  await p.evaluate(([a]) => { localStorage.clear(); const P = PSBModel.newProject(); P.spans.lengths = [40]; P.xs.skews = [0, 0]; P.base.girder = a; P.base.rows = [{ n: 12, y: 2, dbnd: 0, nd: 0 }]; P.base.harp = Object.assign({}, P.base.harp, { n: 0 });
    P.xs.nb = 5; P.xs.bays = [3.5, 3, 3, 3.5]; P.xs.ohL = 2; P.xs.ohR = 2; P.types = PSBBridge.newTypes(P); localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, [S36]);
  await p.reload(); await p.waitForSelector('#inTabs [data-itab]');
  await p.click('#inTabs [data-itab="gird"]'); await p.waitForTimeout(300); await p.click('[data-gsub="sec"]'); await p.waitForTimeout(300);
  const ext = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('psb2.project.current')); return P.types.find(t => /Exterior/.test(t.label)).id; });
  await p.selectOption('#tyScope_gird', ext); await p.waitForTimeout(300);
  await p.selectOption('[data-path="base.girder"]', S48); await p.waitForTimeout(800);
  const P = await p.evaluate(() => JSON.parse(localStorage.getItem('psb2.project.current')));
  const tE = P.types.find(t => /Exterior/.test(t.label)), tI = P.types.find(t => /Interior/.test(t.label));
  assert.equal(tE.ovr.girder, S48); assert.ok(!('girder' in tI.ovr), JSON.stringify(tI.ovr)); assert.equal(P.base.girder, S36);
  const v = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('psb2.project.current')); return { e: PSBModel.validate(P).errors.length + PSBBridge.checks(P).errors.length, w: PSBBridge.checks(P).warnings.map(x => x.msg) }; });
  assert.equal(v.e, 0); assert.ok(!v.w.some(m => /different girder sections/.test(m)), 'adjacent deck beams: no 4.6.2.2.1 warning');
  ok('Exterior S1 set to SIII-48: its own section; the Interior type and the base keep SIII-36; no error, no warning (adjacent deck beams)');
  const xs = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('psb2.project.current')); const m = PSBXsFig.model(P, 1);
    return m.girders.map(q => Math.round(Math.max(...q.poly.map(z => z[0])) - Math.min(...q.poly.map(z => z[0])))); });
  assert.deepEqual(xs, [48, 36, 36, 36, 48]);
  const cells = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('psb2.project.current')); return PSBBridge.cells(P).map(c => [c.g, PSBDesign.cellInputs(P, c.k, c.g).girder]).sort((a, b) => a[0] - b[0]); });
  assert.deepEqual(cells.map(c => c[1]), [S48, S36, S36, S36, S48]);
  ok('the typical section draws 48, 36, 36, 36, 48 in beams; each line\'s inputs its own section');
  await p.click('[data-gsub="types"]'); await p.waitForTimeout(300); const txt = await p.evaluate(() => document.body.innerText);
  assert.ok(/a span may mix sections/.test(txt), 'the Girder types card note'); assert.ok(!/different girder sections/.test(txt), 'no warning on the page');
  ok('the Girder types card states each type\'s own section (4.6.2.2.1 note)');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), keys.join());
  assert.deepEqual(errs, []); ok('psb2.* keys only; 0 console errors');
} finally { await b.close(); }
console.log(`ps-bridge-mixed: ${n} checks ok (${errs.length} console errors)`);
