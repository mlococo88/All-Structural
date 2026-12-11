#!/usr/bin/env node
// Browser smoke test of the "Includes:" lines of the Analysis tab (INCL, 2026-12-01; engineer: "the analysis tab ... should clearly show
// what factors are being included in each table and graph"; display only): apps/steel-bridge/index.html, headless Chromium, two projects:
// the built-in one, and the built-in one with RIDOT (η_I yes), the exterior line G1, a 6 ft × 8 in sidewalk on the left (75 psf) and 30°
// skews (owner m and η, the pedestrian load, the skew factors, an exterior factor).
//   1. Analysis tab at 1400 px: every table (.tbl) and every chart (figure) of the tab has an "Includes:" line (.an-incl) under its title, the
//      graphic (#gfx_an) one above it; the values in the lines are the engine's (SBDAnalysis.analyzeGirder run in the page): g_M of every span,
//      IM, the owner's m, w_PL; the station table's shear view and the factored views each have theirs; a "Loads & LLDF" link opens that tab;
//   2. Report: the Analysis lines are in it, no "§?" reference, 0 KaTeX errors;
//   3. 390 px: no page-level horizontal scroll with the lines.
//   0 console errors.   node tests/smoke/steel-bridge-an-includes.mjs [--shots <dir>]   (--shots: an-includes-*.png at device scale 2)
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_DEFAULT } from './sbd-seed.mjs';

const av = process.argv.slice(2), shots = av.includes('--shots') ? av[av.indexOf('--shots') + 1] : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const FILE = path.join(REPO, 'apps/steel-bridge/index.html'), t0 = Date.now();
const ridot = () => { const P = JSON.parse(JSON.stringify(SBD_DEFAULT)); P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT', eta: { I: 'yes' } };
  P.xs.sidewalks.L = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75; P.xs.skews = P.xs.skews.map(() => 30); P.girders[0].line = 0; return P; };
const PROJ = { builtin: JSON.parse(JSON.stringify(SBD_DEFAULT)), ridot: ridot() };
// tap(p, sel): a click dispatched in the page (as the other steel smokes do), so that a toast (#toast) over the tab bar cannot take it
const tap = (p, sel) => p.$eval(sel, el => el.click());
const settle = (p, t = 240000) => p.waitForFunction(() => !document.querySelector('#out .alert.stale:not([hidden])') && !/Calculating/.test((document.querySelector('#out') || {}).textContent || ''), null, { timeout: t });
async function openAn(p) {
  await p.waitForSelector('#tabBar [data-otab="an"]');
  await tap(p, '#tabBar [data-otab="an"]'); await p.evaluate(() => window.SBDSubTabs.pick('All'));   // every table and figure of the tab (SUBT)
  await p.waitForFunction(() => document.querySelector('#anCalc') || document.querySelector('#an-diag'), null, { timeout: 120000 });
  if (await p.$('#out .alert.stale:not([hidden]) #anCalc')) await tap(p, '#anCalc');
  await settle(p);
  await p.waitForSelector('#an-fac svg', { timeout: 240000 });
}
/* every table and figure of the Analysis tab and whether it has its line: in the figure under its title; before the table in its card */
const audit = () => {
  const out = document.querySelector('#out'), miss = [], n = { tbl: 0, fig: 0 };
  out.querySelectorAll('table.tbl').forEach(t => { n.tbl++; const sec = t.closest('section.sec'), cap = [...sec.querySelectorAll('.an-incl')].filter(c => c.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (!cap.length) miss.push('table in ' + sec.querySelector('.secHead').textContent.slice(0, 60)); });
  out.querySelectorAll('figure').forEach(fg => { n.fig++; if (!fg.querySelector(':scope > figcaption + .an-incl')) miss.push('figure ' + (fg.querySelector('figcaption') || {}).textContent); });
  const g = out.querySelector('#gfx_an'), gp = g && g.previousElementSibling;
  if (g && !(gp && gp.classList.contains('an-incl'))) miss.push('the analysis graphic');
  return { miss, n, keys: [...out.querySelectorAll('.an-incl')].map(c => c.dataset.incl), text: [...out.querySelectorAll('.an-incl')].map(c => c.textContent).join('\n') };
};

for (const [name, P] of Object.entries(PROJ)) {
  const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, dsf: shots ? 2 : 0, ls: { 'sbd2.project.current': JSON.stringify(P, null, 2) } });
  try {
    await openAn(p);
    const r = await p.evaluate(audit);
    assert.deepEqual(r.miss, [], `${name}: tables / figures without an "Includes:" line`);
    assert.ok(r.n.tbl >= 4 && r.n.fig >= 5, `${name}: ${JSON.stringify(r.n)}`);
    ['used.loads', 'used.df', 'ap', 'gfx', 'M', 'V', 'R', 'st.M', 'fac.strI', 'fac.sv', 'fac.V', 'fac.R'].forEach(k => assert.ok(r.keys.includes(k), `${name}: line ${k}`));
    const e = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('sbd2.project.current')), R = window.SBDAnalysis.analyzeGirder(P, 0), U = window.SharedUnits, own = P.ownerRules || {};
      const lf = window.SBDOwners.loadFactors(own.owner, own.eta, P.xs.nb), v = R.df.spans.map(s => s.gM), same = v.every(x => Math.abs(x - v[0]) < 5e-5);
      return { gM: same ? U.fmt(v[0], 4) : v.map(x => U.fmt(x, 4)).join(' / '), im: R.settings.im, m: U.fmt(lf.m, 2), mOn: lf.m !== 1, pl: R.pl ? U.fmt(R.pl.w, 4) : null }; });
    const M = await p.$eval('#out .an-incl[data-incl="M"]', c => c.textContent);
    assert.ok(M.includes(`gM = ${e.gM}`), `${name}: g_M ${e.gM} in: ${M}`); assert.ok(M.includes(`IM ${e.im} % on the truck and tandem only`), `${name}: IM`);
    if (e.mOn) assert.ok(M.includes(`owner m = ${e.m}`) && /not included/.test(M), `${name}: owner m`);
    if (e.pl) assert.ok(M.includes(`wPL = ${e.pl} klf NOT included`), `${name}: pedestrian load`);
    console.log(`  ${name}: ${r.n.tbl} tables, ${r.n.fig} charts, each with its line; g_M ${e.gM}, IM ${e.im} %${e.mOn ? `, m ${e.m}` : ''}${e.pl ? `, w_PL ${e.pl}` : ''}`);
    if (shots) { const shot = async (sel, f) => { await (await p.$(sel)).screenshot({ path: path.join(shots, f) }); };
      await shot('#an-diag', `an-includes-${name}-diagrams.png`); await shot('#an-used', `an-includes-${name}-used.png`); await shot('#an-fac', `an-includes-${name}-factored.png`); }
    await p.selectOption('#an_view', 'V'); await p.waitForSelector('#out .an-incl[data-incl="st.V"]');
    for (const v of ['fatI', 'cn']) { await p.selectOption('#an_fac', v); await p.waitForFunction(v => document.querySelector('#an_fac').value === v, v);
      const q = await p.evaluate(audit); assert.deepEqual(q.miss, [], `${name} ${v}`); assert.ok(q.keys.includes(v === 'fatI' ? 'fac.fatM' : 'fac.cn'), `${name} ${v}`); assert.ok(!/NaN|undefined/.test(q.text)); }
    await p.selectOption('#an_fac', 'strI');
    await tap(p, '#out .an-incl[data-incl="M"] a[data-gotab="loads"]'); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => document.querySelector('#tabBar [aria-selected="true"]').dataset.otab), 'loads');
    await tap(p, '#tabBar [data-otab="rpt"]'); await tap(p, '#rp_build'); await p.waitForSelector('.rp-doc .rp-h1', { timeout: 300000 });
    const rp = await p.evaluate(() => { const doc = document.querySelector('.rp-doc'), t = doc.textContent;
      return { n: (t.match(/Includes: per girder/g) || []).length, kErr: doc.querySelectorAll('.katex-error').length, bad: /§\?/.test(t) }; });
    assert.ok(rp.n >= 11, `${name}: Report "Includes:" lines ${rp.n}`); assert.equal(rp.kErr, 0); assert.ok(!rp.bad, 'unresolved § reference');
    assert.deepEqual(errs, [], `${name}: console errors`);
  } finally { await b.close(); }
}
{ const { b, p, errs } = await openPage(FILE, { vw: 390, vh: 844, ls: { 'sbd2.project.current': JSON.stringify(PROJ.ridot, null, 2) } });
  try { await openAn(p);
    const m = await p.evaluate(() => { const se = document.scrollingElement; window.scrollTo(400, 0); return { sw: se.scrollWidth, cw: se.clientWidth, x: window.scrollX, n: document.querySelectorAll('#out .an-incl').length }; });
    assert.ok(m.sw <= m.cw && m.x === 0, `page scrolls sideways at 390 px: ${JSON.stringify(m)}`); assert.ok(m.n >= 10);
    assert.deepEqual(errs, [], 'console errors (390 px)');
  } finally { await b.close(); } }
console.log(`steel-bridge-an-includes: OK (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
