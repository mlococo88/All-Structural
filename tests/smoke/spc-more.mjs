#!/usr/bin/env node
// Section Property Calculator (2026-12-29): the plastic moment card (SPMP), n and 3n (SPN3), the AASHTO weld basis (SPAW), the AISC tabulated values of a single
// shape (SPTAB) and the results table for Excel (SPXL), typed and clicked in the page; saved and reopened; in the Report.  node tests/smoke/spc-more.mjs [--shots <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { openPage, resolveFile } from '../lib.mjs';

const i0 = process.argv.indexOf('--shots'), SH = i0 > 0 ? process.argv[i0 + 1] : null; if (SH) fs.mkdirSync(SH, { recursive: true });
let fails = 0; const chk = (ok, m) => { if (!ok) fails++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); };
const { b, p, errs, dialogs } = await openPage(resolveFile('Section Property Calculator.html').file, { vw: 1500, vh: 1000 }); await p.waitForTimeout(2500);
const tab = async t => { await p.evaluate(t => { M.ui.outTab = t; buildTabBar(); renderTab(); }, t); await p.waitForTimeout(200); }, card = id => p.locator(`#outputPanel [data-secid="${id}"]`), text = async id => (await card(id).innerText()).replace(/\s+/g, ' ');
// W21X62 with a slab 84 x 7, n = 1/8
await p.evaluate(() => { const W = SPC.shapeRec('W', 'W21X62'); M.settings.fea = false; M.parts = [M.parts[0], { id: 's1', lbl: 'Slab', type: 'plate', p: { b: 84, t: 7 }, x: 0, y: W.d / 2 + 3.5, rot: 0, mir: false, n: 0.125, hole: false, useTab: false }]; fullRebuild(); });
await tab('plas'); chk(/Enter F ?y/.test(await text('plMp')), 'M_p: asks for F_y first');
const fy = card('plMp').locator('.fRow input').first(); await fy.fill('50'); await fy.press('Tab'); await p.waitForTimeout(350); chk(/enter F ?y or f′ ?c of Slab/.test(await text('plMp')), 'then for the slab (n ≠ 1)');
await card('plMp').locator('select').nth(1).selectOption('c'); await p.waitForTimeout(400); let t = await text('plMp'); chk(/1,196\.9/.test(t) && /593\.28/.test(t), 'f′c = 4 ksi by default: M_p = 1,196.9 kip-ft, slab in tension 593.28'); if (SH) await card('plMp').screenshot({ path: path.join(SH, 'mp.png') });
const fc = card('plMp').locator('.mpT input').nth(1); await fc.fill('5'); await fc.press('Tab'); await p.waitForTimeout(350); const m5 = await p.evaluate(() => [SPC.plasticMoment(R, 50, 'x', 1).Mp, M.parts[1].fc]); const As = await p.evaluate(() => R.parts[0].P.A); chk(m5[1] === 5 && Math.abs(m5[0] - 50 * As * (10.5 + 7 - 50 * As / (0.85 * 5 * 84) / 2)) < 1e-6, `f′c = 5: ${(m5[0] / 12).toFixed(1)} kip-ft = the hand value`);
// n and 3n
await tab('props'); t = await text('pN3'); chk(/Steel only Long-term, 3n Short-term, n/.test(t) && /1,310\.8 3,447\.4 4,450\.4/.test(t), 'n and 3n: I_x 1,310.8 / 3,447.4 / 4,450.4'); if (SH) await card('pN3').screenshot({ path: path.join(SH, 'n3n.png') });
// weld basis
await p.evaluate(() => { const k = SPC.pairKey(M.parts[0].id, 's1'); setSF('Vy', 60); setConn(k, 'type', 'weld'); SFSEL = k; fullRebuild(); }); await tab('q'); const bs = p.locator('#outputPanel [data-secid="sfIn"] select'); const unit = async () => { const x = await p.evaluate(() => connCheck(SFSEL, 1).unit); return x.toFixed(2); };
chk(await unit() === '22.27', 'AISC LRFD: 22.27 ksi'); await bs.selectOption('AASHTO'); await p.waitForTimeout(400); chk(['23.75', '23.76'].includes(await unit()) && /6\.13\.3\.2\.4-1/.test(await p.locator('#outputPanel').innerText()), 'AASHTO LRFD: 23.755 ksi, Eq. 6.13.3.2.4-1 cited');
// saved and reopened
const back = await p.evaluate(() => { const m = migrate(JSON.parse(JSON.stringify(persistModel(Object.assign({}, M, { ltk: 2.5 }))))); return [m.mp.Fy, m.parts[1].fc, m.sf.basis, m.ltk, 'mp' in migrate({ _schema: SCHEMA, version: 1, parts: [] })]; }); chk(back.join() === '50,5,AASHTO,2.5,false', 'saved and reopened: F_y, f′c, the basis, the multiplier (' + back.join() + ')');
// results for Excel
await tab('sec'); await p.evaluate(() => { window.__clip = null; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: x => { window.__clip = x; return Promise.resolve(); } } }); }); await p.locator('#outputPanel button', { hasText: 'Copy table for Excel' }).click(); await p.waitForTimeout(200);
const c = (await p.evaluate(() => window.__clip) || '').split('\r\n').map(r => r.split('\t')); chk(c.length > 20 && c.every(r => r.length === 3) && c[0].join() === 'Property,Value,Unit' && c.slice(1).every(r => r[1] !== '' && isFinite(+r[1])) && c.some(r => /^Mpx, top/.test(r[0])), `copied: ${c.length - 1} rows of property, value, unit; every value a number`);
const ix = c.find(r => r[0] === 'Ix'); chk(Math.abs(+ix[1] - 4450.3608) < 1e-3 && ix[2] === 'in⁴', 'I_x with 8 figures: ' + ix.join(' '));
const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#outputPanel button', { hasText: 'Save CSV' }).click()]); const csv = fs.readFileSync(await dl.path(), 'utf8'); chk(/_properties\.csv$/.test(dl.suggestedFilename()) && csv.charCodeAt(0) === 0xFEFF && csv.includes('"Mpx, top in compression",') && csv.split('\r\n').length === c.length + 2, 'CSV: ' + dl.suggestedFilename());
await p.evaluate(() => { M.settings.units = 'mm'; fullRebuild(); }); const mm = await p.evaluate(() => xlRows().find(r => r[0] === 'Ix')); chk(mm[2] === 'mm⁴' && Math.abs(+mm[1] / 416231.4256 - 4450.3608) < 1e-2, 'in mm: ' + mm.join(' ')); await p.evaluate(() => { M.settings.units = 'in'; fullRebuild(); });
// Report
await tab('rpt'); await p.waitForTimeout(2500); t = await p.evaluate(() => document.getElementById('outputPanel').textContent); chk(/Plastic moment/.test(t) && /Composite section at n and 3n/.test(t) && !/undefined|NaN/.test(t), 'Report: M_p and the n / 3n table');
// a single shape set to the AISC table
for (const fea of [false, true]) { await p.evaluate(f => { M.settings.fea = f; M.parts = [Object.assign({}, M.parts[0], { useTab: true, p: { fam: 'W', name: 'W14X90' } })]; fullRebuild(); }, fea); await tab('sec'); t = (await p.locator('#outputPanel').innerText()).replace(/\s+/g, ' '); chk(/J \(AISC tabulated\) 4\.06/.test(t) && /16,000/.test(t) && /Z ?x 157/.test(t) && /I ?x 983\.04 999/.test(t), `W14X90 tabulated${fea ? ', finite elements on' : ''}: Z_x 157, J 4.06, C_w 16,000; the comparison lists I_x 999`);
  await tab('tors'); t = await p.locator('#outputPanel').innerText(); chk(/Used: the AISC tabulated values J = 4\.06/.test(t.replace(/\s+/g, ' ')), '  the Torsion tab says so'); await tab('plas'); chk(/Used: the AISC tabulated values/.test(await p.locator('#outputPanel').innerText()), '  the Plastic tab too'); }
await tab('rpt'); await p.waitForTimeout(2000); t = await p.evaluate(() => document.getElementById('outputPanel').textContent); chk(/torsion constant \(AISC tabulated\)/.test(t) && /AISC tabulated, used/.test(t) && !/undefined|NaN/.test(t), 'Report: tabulated values named');
chk(!errs.length && !dialogs.length, 'no console errors ' + errs.join(' | ') + dialogs.join(' | ')); await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
