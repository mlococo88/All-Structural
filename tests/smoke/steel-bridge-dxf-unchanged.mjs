#!/usr/bin/env node
// Browser check that the Download DXF of the tab graphics moved to the data-viz style (SBVZB, 2026-11-10, family (b): the graphics along the girder)
// exports the SAME file as a reference version of the app: the engineer's rule "do not change any DXF output". Built-in project with one field
// splice (as steel-bridge-tabgraphics-b), headless Chromium (tests/lib.mjs openPage), the working tree against REF (default origin/main; the app and
// shared/ of REF are extracted with git archive under the OS temp folder, allstruct-tests/<sha>-tree). For each graphic: open its tab, let it run, select
// the same table row on both sides where the tab has one, click its Download DXF button (SharedDxf.download captured) and compare the text byte for byte.
//   node tests/smoke/steel-bridge-dxf-unchanged.mjs [REF]
import path from 'path';
import fs from 'fs';
import os from 'os';
import assert from 'assert/strict';
import { execFileSync } from 'child_process';
import { openPage, REPO, hash } from '../lib.mjs';
import { loadShared } from '../engine/harness.mjs';
import { SBD_SUBALL } from './sbd-seed.mjs';   // SUBT: every output tab on All

const REF = process.argv[2] || 'origin/main';
const sha = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', REF], { encoding: 'utf8' }).trim();
const tree = path.join(os.tmpdir(), 'allstruct-tests', `${sha}-tree`);
if (!fs.existsSync(path.join(tree, 'apps/steel-bridge/index.html'))) {
  fs.mkdirSync(tree, { recursive: true });
  const tar = execFileSync('git', ['-C', REPO, 'archive', sha, 'apps/steel-bridge', 'shared'], { maxBuffer: 1 << 28 });
  execFileSync('tar', ['-x', '-C', tree], { input: tar });
}
/* SBLTB (engineer decision 2026-12-08, fixlog/steel-bridge.md): the LTB F_yr of AASHTO LRFD 10th Ed. (6.10.8.2.3a 0.5F_yc; A6.3.3.1; A6 k_c of rolled
   shapes) changes computed ratios, so the flexure / constructibility / rating graphics (bar heights, labels) change by intent. While REF predates SBLTB,
   REF is compared with ITS app but this tree's three SBLTB engine files (engine/flexure.js, constructibility.js, crossframes.js): every graphic must then
   be byte-identical, i.e. nothing but the engine's results changed the DXF. Once REF contains SBLTB (FyrL in its engine/flexure.js) this is unused. */
const SBLTB_FILES = ['engine/flexure.js', 'engine/constructibility.js', 'engine/crossframes.js'];
const refHasSbltb = fs.readFileSync(path.join(tree, 'apps/steel-bridge/engine/flexure.js'), 'utf8').includes('FyrL');
let treeRef = tree;
if (!refHasSbltb) {
  treeRef = path.join(os.tmpdir(), 'allstruct-tests', `${sha}-tree-sbltb`);
  fs.rmSync(treeRef, { recursive: true, force: true }); fs.cpSync(tree, treeRef, { recursive: true });
  for (const f of SBLTB_FILES) fs.copyFileSync(path.join(REPO, 'apps/steel-bridge', f), path.join(treeRef, 'apps/steel-bridge', f));
}
/* SHLL-E, LLTW (engineer 2026-12-17, 2026-12-22, fixlog/steel-bridge.md): the pier region of M_LL+IM- ends at the contraflexure points of a uniform load, so
   the analysis graphic's envelope changes by intent at the region ends. While REF predates them, REF takes this tree's calculation files (engine/analysis.js,
   engine/lldf.js, shared/lldf.js), as for SBLTB: every graphic must then be byte-identical. Once REF contains SHLL-E (cflex in its analysis.js) unused. */
if (!fs.readFileSync(path.join(treeRef, 'apps/steel-bridge/engine/analysis.js'), 'utf8').includes('cflex')) {
  const t = path.join(os.tmpdir(), 'allstruct-tests', `${sha}-tree-shlle`); fs.rmSync(t, { recursive: true, force: true }); fs.cpSync(treeRef, t, { recursive: true });
  for (const f of ['apps/steel-bridge/engine/analysis.js', 'apps/steel-bridge/engine/lldf.js', 'shared/lldf.js']) fs.copyFileSync(path.join(REPO, f), path.join(t, f));
  treeRef = t;
}
const W = loadShared(path.join(REPO, 'apps/steel-bridge/engine/model.js'));
const P0 = W.SBDModel.defaultProject(); P0.framing = { ...W.SBDModel.defaultFraming(), splices: [82] };
// SBLB (#1799, 2026-12-01): the project as saved before (no deckDesign bars, no deck.longBars: its deck reinforcement the saved 6.60 / 3.20 in^2), which REF
// and the working tree must read alike (§5); a new project's longitudinal bars (#1799's §4 change) are checked in tests/engine/sb-longbar.test.mjs
delete P0.deckDesign; delete P0.deck.longBars;
// [name, output tab, the graphic's card, a table row to select first (null: the default selection)]
const LIST = [['analysis', 'an', '#gfx_an', null], ['flexure-elevation', 'flex', '#gfx_fx .gfx-a', null], ['flexure-checks', 'flex', '#gfx_fx .gfx-b', null],
  ['flexure-elevation (row 5)', 'flex', '#gfx_fx .gfx-a', '[data-fxsel]'], ['flexure-checks (row 5)', 'flex', '#gfx_fx .gfx-b', '[data-fxsel]'],
  ['constructibility', 'cn', '#gfx_cn .gfx-a', null], ['constructibility (row 40)', 'cn', '#gfx_cn .gfx-a', 'tr[data-cnsel="40"]'],
  ['shear', 'shear', '[data-gfxb="shear"]', null], ['shear (panel 30)', 'shear', '[data-gfxb="shear"]', 'tr[data-sh="pan:30"]'], ['shear (station 20)', 'shear', '[data-gfxb="shear"]', 'tr[data-sh="loc:20"]'],
  ['fatigue', 'fat', '[data-gfxb="fatigue"]', null], ['fatigue-chart', 'fat', '[data-gfxb="fatigue-chart"]', null], ['fatigue (detail 3)', 'fat', '[data-gfxb="fatigue"]', 'tr[data-fa="fa:3"]'], ['fatigue-chart (detail 3)', 'fat', '[data-gfxb="fatigue-chart"]', 'tr[data-fa="fa:3"]'],
  ['welds', 'wt', '[data-gfxb="welds"]', null], ['welds (fw 3)', 'wt', '[data-gfxb="welds"]', 'tr[data-wt="fw:3"]'], ['rating', 'rt', '[data-gfxb="rating"]', null], ['rating (row 40)', 'rt', '[data-gfxb="rating"]', 'tr[data-rt="40"]']];
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);

async function grab(file, opt) {   // opt.noArrows (LDRA, 2026-12-02): this tree with the arrowheads switched off in the page
  const { b, p, errs } = await openPage(file, { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P0) } });
  const settle = (t = 240000) => p.waitForFunction(() => !document.querySelector('#out .alert.stale:not([hidden])') && !/Calculating|updating/.test((document.querySelector('#autoMsg') || {}).textContent || '') && !/Calculating/.test(((document.querySelector('#out') || {}).innerText || '').slice(0, 400)), null, { timeout: t });
  const out = {};
  try {
    await p.waitForSelector('#tabBar [data-otab="an"]');
    if (opt && opt.noArrows) await p.evaluate(() => { const X = window.SharedDxf, d0 = X.drawing; X.drawing = o => d0({ ...(o || {}), dimArrows: false }); if (window.SBDDrawings) window.SBDDrawings.arrow = () => {}; });   // LDRA: dimension ticks and no leader arrows, as REF
    await p.evaluate(() => { window.__dxf = []; window.SharedDxf.download = (txt, name) => { window.__dxf.push(txt); }; });
    for (const [name, tab, sel, pre] of LIST) {
      if (ONLY.length && !ONLY.some(q => name.startsWith(q))) continue;
      await p.click(`#tabBar [data-otab="${tab}"]`); await settle();
      if (pre) { const el = await p.$(`#out ${pre}`); assert.ok(el, `${name}: ${pre}`); await el.evaluate(e => e.click()); await p.waitForTimeout(500); await settle(); }
      const btn = `#out ${sel} [data-sbg="dxf"], #out ${sel} [data-vadxf]`; await p.waitForSelector(btn, { timeout: 240000 });
      await p.evaluate(() => { window.__dxf = []; }); await p.$eval(btn, e => e.click()); await p.waitForTimeout(100);
      const t = await p.evaluate(() => window.__dxf.slice()); assert.equal(t.length, 1, `${name}: one DXF`); out[name] = t[0];
    }
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); }
  return out;
}

/* Intended changes against a REF that predates them, each an exact [line number (1-based), REF line, new line] of one graphic's DXF text; a graphic
   passes when every line that differs is listed (and nothing else differs). Once REF contains the change the texts are equal and the list is unused.
   DUCT-Q2 (#1814, engineer 2026-12-01): GS5 ductility takes D_t = d + t_s (haunch neglected, C6.10.7.3): the DUCT bar of the checks chart at row 5
   (x = 72.00 ft) is taller, ratio 0.3331 -> 0.3426 (label 0.33 -> 0.34; bar top and label y). */
const INTENDED = { 'flexure-checks (row 5)': [[2794, '-111.347101', '-110.870453'], [2804, '-111.347101', '-110.870453'], [2818, '-108.947101', '-108.470453'], [2824, '0.33', '0.34'], [2830, '-108.947101', '-108.470453']] };
const sameOrIntended = (n, x, y) => { if (x === y) return true; const A = x.split('\n'), B = (y || '').split('\n'), L = INTENDED[n] || []; if (A.length !== B.length || !L.length) return false;
  for (let i = 0; i < A.length; i++) if (A[i] !== B[i] && !L.some(([ln, f, t]) => ln === i + 1 && A[i].trim() === f && B[i].trim() === t)) return false; return true; };
const t0 = Date.now();
try {
  /* LDRA (#1821, engineer request 2026-12-02): every leader and dimension of the Steel Bridge DXF output ends in a filled arrowhead (an intended
     change of every graphic with a dimension or a leader). So this tree is captured twice: with the arrowheads switched off in the page (c: must
     equal REF byte for byte, as before: nothing else changed) and as it is (w: the same graphics, each that has a DIMENSION now with the arrow
     dimension style SDA… and filled SOLID arrowheads). Once REF contains LDRA, c is no longer equal (REF has the arrows); then drop noArrows. */
  const hasArrows = String(execFileSync('git', ['-C', REPO, 'show', `${REF}:shared/dxf.js`], { encoding: 'utf8' })).includes('dimArrows');
  const [a, c, w] = [await grab(path.join(treeRef, 'apps/steel-bridge/index.html')), await grab(path.join(REPO, 'apps/steel-bridge/index.html'), { noArrows: !hasArrows }), await grab(path.join(REPO, 'apps/steel-bridge/index.html'))];
  Object.keys(w).forEach(n => { if (/\nDIMENSION\r?\n/.test(w[n])) { assert.match(w[n], /\nSDA[0-9P]+\r?\n/, `${n}: the arrow dimension style (LDRA)`); assert.match(w[n], /\nSOLID\r?\n/, `${n}: filled arrowheads (LDRA)`); } });
  const names = Object.keys(a); assert.ok(names.length > 0, 'graphics');
  names.forEach(n => { assert.ok(/SECTION/.test(a[n]) && /EOF/.test(a[n]), `${n}: a DXF from ${REF}`); assert.ok(sameOrIntended(n, a[n], c[n]), `${n}: the DXF differs from ${REF} (${a[n].length} vs ${(c[n] || '').length} chars)`); });
  console.log(`ok  Download DXF unchanged from ${REF} (${sha}${refHasSbltb ? '' : ', with this tree\'s SBLTB engine files'}): ${names.length} graphics byte-identical or with only the listed intended changes (${names.map(n => `${n} ${hash(a[n])}`).join(', ')}); ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
