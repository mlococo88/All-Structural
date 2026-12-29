// Steel Bridge Design (apps/steel-bridge), SBOHB (engineer 2026-12-29): the overhang brackets' torsion on the exterior girder. Made-up bridge: the
// built-in example's plates with a 21 in web, MC12x31 diaphragms with one line of 3 bolts.
//   1. Constructibility tab, bracket card: who resists the torsion (default: temporary ties and struts), its value and a link to the Cross-frames tab; CFD
//      lists it as not checked;
//   2. cross-frames or diaphragms chosen: saved as constr.oh.tor = 'brace' (nothing else changes); Cross-frames tab: CFD takes M_br and M_oh; the note with its assumptions; the worked steps, each § link of the new items on the page;
//   3. back to the default: the field is removed. 0 console errors.
//   node tests/smoke/steel-bridge-bracket-torsion.mjs [--shots <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL, SBD_DEFAULT } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const P = JSON.parse(JSON.stringify(SBD_DEFAULT)); P.girders = [P.girders[0]]; Object.assign(P.girders[0], { label: 'Typical', line: 0, lines: [0, 1, 2, 3, 4] });
P.girders[0].segments.forEach(s => { s.D = 21; }); P.crossframes = { ...(P.crossframes || {}), dia: { ...((P.crossframes || {}).dia || {}), on: 'yes', shape: 'MC12x31', nb: 3, pitch: 3, ecc: 3.5 } };
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1500, vh: 1300,
  ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P), 'sbd2.ui': JSON.stringify({ itab: 'gird', otab: 'cn', g: 0 }) } });
const saved = () => p.evaluate(() => (JSON.parse(localStorage.getItem('sbd2.project.current')).constr || {}).oh || {});
const shot = async (sel, n) => { if (SHOTS) { await p.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, n) }); } };
const cf = async () => { if (await p.$eval('#tabBar [data-otab="cf"]', e => e.getAttribute('aria-selected') !== 'true')) await p.click('#tabBar [data-otab="cf"]'); await p.waitForFunction(() => { const s = document.querySelector('#out .alert.stale'); return /CFD/.test(document.getElementById('out').textContent) && (!s || s.hidden); }, null, { timeout: 60000 }); };
try {
  await p.waitForSelector('#cn_oh_tor', { timeout: 15000 }); { const c = await p.$('#toast button'); if (c && await c.isVisible()) await c.click(); }   // the b_eff message, over the tab bar
  assert.equal(await p.$eval('#cn_oh_tor', e => e.value), 'temp'); assert.ok(!('tor' in await saved()));
  let t = await p.textContent('#cn-tor'); assert.match(t, /kip-in \([\d.]+ kip-ft\) at each brace, resisted by temporary ties and struts of the contractor's design\. It is not checked in this app/); const M = t.match(/= ([\d,]+) kip-in/)[1]; await shot('#cn_oh_tor', 'card.png');
  await p.click('#cn-tor a[data-gotab="cf"]'); await cf();
  t = await p.textContent('#out'); assert.match(t, /Overhang bracket torsion M\s?oh: resisted by temporary ties and struts/); assert.match(t, /Note: not checked/); assert.match(t, /is NOT applied to the diaphragms/); assert.doesNotMatch(t, /Brace moment M\s?br and overhang/); await shot('#out a[href="#st-cf.oh.M"]', 'temp.png');
  await p.click('#tabBar [data-otab="cn"]'); await p.waitForSelector('#cn_oh_tor'); const was = await saved(); await p.selectOption('#cn_oh_tor', 'brace');
  await p.waitForFunction(() => /resisted by the cross-frames or diaphragms/.test((document.getElementById('cn-tor') || {}).textContent || '')); await p.waitForFunction(() => ((JSON.parse(localStorage.getItem('sbd2.project.current')).constr || {}).oh || {}).tor === 'brace');
  { const n = await saved(); for (const k of Object.keys(was)) assert.deepEqual(n[k], was[k], k); }
  await cf(); t = await p.textContent('#out'); assert.match(t, /Brace moment M\s?br and overhang bracket torsion M\s?oh/); assert.ok(t.includes(`${M} kip-in at each brace of the exterior girder, from the bracket loads`), 'the assumption note'); assert.match(t, /neglected \(conservative\)/);
  for (const id of ['cf.oh.wu', 'cf.oh.M', 'cf.oh.Mc', 'cf.oh.V', 'cf.cfd.ck.Mbr', 'cf.cfd.bolt']) assert.ok(await p.evaluate(i => !!document.getElementById('st-' + i), id), id);
  const a = await p.$('#out a[href="#st-cf.cfd.ck.Mbr"]'); assert.ok(a, '§ link'); await a.click(); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => { const r = document.getElementById('st-cf.cfd.ck.Mbr').getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }), 'the link shows its step');
  if (SHOTS) { await p.screenshot({ path: path.join(SHOTS, 'step.png') }); await shot('#out a[href="#st-cf.cfd.ck.Mbr"]', 'checks.png'); }
  await p.click('#tabBar [data-otab="cn"]'); await p.waitForSelector('#cn_oh_tor'); await p.selectOption('#cn_oh_tor', 'temp'); await p.waitForFunction(() => !('tor' in ((JSON.parse(localStorage.getItem('sbd2.project.current')).constr || {}).oh || {})));
  assert.deepEqual(errs, []); console.log('steel-bridge-bracket-torsion: OK');
} finally { await b.close(); }
