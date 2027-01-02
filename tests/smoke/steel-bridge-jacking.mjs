// Steel Bridge Design (apps/steel-bridge), SBJACK (engineer 2026-12-29: both jacking methods for bearing replacement). Made-up bridge: a 60 ft simple span of
// five girders at 8 ft, 36 in web, end diaphragms MC18x42.7, owner RIDOT.
//   1. Stiffeners input tab, card "Jacking for bearing replacement": default under the girder (an owner that requires it); its fields; the values are saved
//      under P.jacking, a blank removes them;
//   2. Shear & stiffeners tab, Jacking: a row per bearing, the notes with the assumptions, the worked steps, each § link of the checks shows its step;
//   3. the end diaphragm method: crossframes.dia.end 'yes', the Diaphragms tab's CFE takes R_j, links between the tabs;
//   4. method None: the owner's requirement stays stated;
//   5. Auto design input tab (SBADJK, engineer 2027-01-02): the jacking stiffener is not sized, said only with the jack under the girder; its link opens the
//      Stiffeners input tab. 0 console errors.
//   node tests/smoke/steel-bridge-jacking.mjs [--shots <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL, SBD_DEFAULT } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const P = JSON.parse(JSON.stringify(SBD_DEFAULT)); P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.nb = 5; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [0, 0]; P.framing = { ...(P.framing || {}), splices: [] };
P.girders = [{ ...P.girders[0], label: 'Typical', line: 0, lines: [0, 1, 2, 3, 4], segments: [{ x0: 0, x1: 60, D: 36, tw: 0.5, topB: 16, topT: 1, botB: 16, botT: 1 }] }];
P.crossframes = { ...(P.crossframes || {}), dia: { ...((P.crossframes || {}).dia || {}), on: 'yes', shape: 'MC18x42.7', nb: 4, pitch: 3, ecc: 3.5 } }; P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT' };
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1500, vh: 1300,
  ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P), 'sbd2.ui': JSON.stringify({ itab: 'stf', otab: 'shear', g: 0 }) } });
const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current')));
const shot = async (sel, n) => { if (SHOTS) { await p.$eval(sel, e => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, n) }); } };
const fresh = () => p.waitForFunction(() => { const s = document.querySelector('#out .alert.stale'), m = document.getElementById('autoMsg'); return (!s || s.hidden) && !(m && m.textContent.trim()); }, null, { timeout: 60000 });
const tab = async t => { if (await p.$eval(`#tabBar [data-otab="${t}"]`, e => e.getAttribute('aria-selected') !== 'true')) await p.click(`#tabBar [data-otab="${t}"]`); };
const text = sel => p.textContent(sel), wait = (re, sel) => p.waitForFunction(([r, s]) => new RegExp(r).test((document.querySelector(s) || {}).textContent || ''), [re.source, sel || '#out'], { timeout: 60000 });
const put = async (f, v) => { await p.fill(`#jk_${f}`, v); await p.press(`#jk_${f}`, 'Tab'); };
const steps = async ids => { for (const id of ids) assert.ok(await p.evaluate(i => !!document.getElementById('st-' + i), id), id); };
try {
  await p.waitForSelector('#sh-jack table tbody tr', { timeout: 60000 }); { const c = await p.$('#toast button'); if (c && await c.isVisible()) await c.click(); }
  // 1. the default and the fields
  assert.equal(await p.$eval('#jk_m', e => e.value), ''); assert.match(await text('#jk_m'), /Default \(jack under the girder\)/); assert.equal((await saved()).jacking, undefined);
  assert.ok((await p.$$eval('#out .subTabs button', x => x.map(q => q.textContent))).includes('Jacking'), 'the Jacking sub-tab (without a jacking card: none, steel-bridge-subtabs.mjs)');
  let t = await text('#sh-jack'); assert.match(t, /RIDOT BDM 3\.2\.3\.1/); assert.match(t, /increased by 10%/); assert.match(t, /flexure is not rechecked/); assert.equal((await p.$$('#sh-jack table tbody tr')).length, 2); await shot('#sh-jack', 'girder.png');
  const Rj = () => p.$eval('#sh-jack table tbody tr td:nth-child(4)', e => parseFloat(e.textContent.replace(/,/g, ''))), R0 = await Rj(); assert.ok(R0 > 200 && R0 < 300, String(R0));
  await put('x', '24'); await wait(/24\.00 in in front/, '#sh-jack'); await fresh(); const R1 = await Rj(); assert.ok(Math.abs(R1 / R0 - 58.5 / 58) < 1e-3, `${R0} → ${R1}`); assert.deepEqual((await saved()).jacking, { x: 24 });
  await put('hc', '5'); await wait(/JK10 [^;]*\(fail\)/, '#sh-jack'); await put('hc', '7'); await wait(/JK10 [^;]*\(pass\)/, '#sh-jack'); await put('Rj', '50'); await wait(/Review: the jacking load entered is less than the computed load/, '#sh-jack');
  await put('Rj', ''); await put('hc', ''); await put('x', ''); await p.waitForFunction(() => !('jacking' in JSON.parse(localStorage.getItem('sbd2.project.current')))); await fresh();
  // 2. the worked steps and their links
  await p.click('#sh-jack table tbody tr'); await p.waitForFunction(() => !!document.getElementById('st-jk0.Rc')); await steps(['jk0.f', 'jk0.k', 'jk0.RD', 'jk0.RL', 'jk0.Rc', 'jk0.Rsb.ok', 'jk0.Pr.ok', 'jk0.weld.ok', 'jk0.V', 'jk0.hc']);
  t = await p.$eval('#st-jk0\\.RL', e => e.textContent); assert.match(t, /RIDOT BDM 3\.2\.3\.1/); await shot('#st-jk0\\.f', 'steps.png');
  // 3. under the end diaphragm
  await p.selectOption('#jk_m', 'dia'); await wait(/check CFE/, '#sh-jack'); { const s = await saved(); assert.equal(s.jacking.m, 'dia'); assert.equal(s.crossframes.dia.end, 'yes'); }
  await fresh(); await p.click('#sh-jack a[data-gotab="cf"]'); await wait(/Jacking load R\s?j: [\d.]+ kip, G\d/); t = await text('#out'); for (const r of [/Jacking: flexure/, /Jacking: shear/, /local yielding of the diaphragm web/, /crippling of the diaphragm web/, /welds of the connection plate/]) assert.match(t, r);
  await steps(['cf.jk.q', 'cf.jk.RD', 'cf.jk.RL', 'cf.jk.Rc', 'cf.cfe.ck.jM', 'cf.cfe.ck.jV', 'cf.cfe.ck.jY', 'cf.cfe.ck.jC', 'cf.cfe.ck.jW']);
  { const a = await p.$('#out a[href="#st-cf.cfe.ck.jV"]'); assert.ok(a, '§ link'); await a.click(); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => { const r = document.getElementById('st-cf.cfe.ck.jV').getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }), 'the link shows its step'); }
  if (SHOTS) await shot('#out a[href="#st-cf.cfe.ck.jV"]', 'dia.png');
  await put('dia\\.Rj', '10'); await wait(/entered, against the computed load23\d\.\d+10\.00[\d.]+Warning/); assert.equal((await saved()).crossframes.dia.Rj, 10); await put('dia\\.Rj', '');
  // 4. none: the owner's requirement stays stated
  await p.selectOption('#jk_m', 'none'); await tab('shear'); await wait(/required on the plans\. None are chosen here/, '#sh-jack'); await fresh(); assert.equal((await saved()).crossframes.dia.end, 'no');
  await p.selectOption('#jk_m', ''); await p.waitForFunction(() => !('jacking' in JSON.parse(localStorage.getItem('sbd2.project.current'))));
  // 5. Auto design: not sized, and the note's link
  const itab = t => p.click(`#inTabs [data-itab="${t}"]`); await fresh(); await itab('ad'); await p.waitForSelector('#ad-jack'); t = await text('#ad-jack'); assert.match(t, /^Not sized: the jacking stiffeners/); assert.match(t, /a warning of the candidate, not a failure/); assert.match(t, /JK9\) is still part of the design/); await shot('#ad-jack', 'auto.png');
  await p.click('#ad-jack a[data-goto]'); await p.waitForSelector('#jk_m'); assert.equal(await p.$eval('#inTabs [data-itab="stf"]', e => e.getAttribute('aria-selected')), 'true'); await p.selectOption('#jk_m', 'none'); await fresh(); await itab('ad'); await p.waitForSelector('#ad-xcap'); assert.equal(await p.$('#ad-jack'), null);
  assert.deepEqual(errs, []); console.log('steel-bridge-jacking: OK');
} finally { await b.close(); }
