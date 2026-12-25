// LP14: the soil torsion check in the page: input panel, check summary, Shaft tab, Summary, report; monopost sign, two-post sign, LRFDLTS mode.
//   node tests/smoke/lightpole-soiltorsion.mjs [--shots <dir>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const si = process.argv.indexOf('--shots'), shots = si > 0 ? process.argv[si + 1] : null;
const o = await openPage(path.join(REPO, 'Light Pole and Sign Post.html'), { vw: 1500, vh: 1100 }), p = o.p; let bad = 0;
const check = (ok, m, x) => { console.log((ok ? '  ok   ' : '  FAIL ') + m + (ok || !x ? '' : ': ' + x)); if (!ok) bad++; };
await p.waitForFunction(() => typeof window.applyState === 'function' && window.THREE && window.katex, null, { timeout: 20000 });
const run = (i, top) => p.evaluate(({ i, top }) => {
  const s = JSON.parse(JSON.stringify(DEFAULT_STATE)); s.cablesEnabled = false; Object.assign(s.inputs, i); Object.assign(s, top); applyState(s); switchTab('report');
  const g = id => { const e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ') : ''; }, st = LPP_SUMCTX && LPP_SUMCTX.stacks[0].found, it = (lppDashItems() || []).filter(x => /[Ss]oil torsion/.test(x.name));
  return { sT: st && st.sT, d: st && st.d, asd: LPP_LAST && Math.max(0, ...(LPP_LAST.allCombos || []).filter(r => r.fam === 'ASD').map(r => r.Tmax || (r.postGovN && r.postGovN[0].Tmax) || 0)), it, help: g('torHelp'), st: g('torSt'), shaft: g('bearingExample') + g('bearingExample_sp1'), sum: g('page-summary'), rep: g('page-report'), err: g('lppInErr'),
    open: document.getElementById('torPanel').open, shown: document.getElementById('torPanel').offsetParent !== null || getComputedStyle(document.getElementById('torPanel')).display !== 'none', kerr: document.querySelectorAll('.katex-error').length, old: /(not computed|NOT CHECKED|resistance is not checked)/.test(document.getElementById('page-report').textContent + g('page-summary') + g('sgTorsionNote')) };
}, { i, top });
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), arm = { fixtures: [{ hf: 25, th: 90, a: 6, epa: 2, cf: 1, aIce: 2, tIce: 0.5, W: 55, armD: 2.375 }] };
let r = await run({ H: '25', b: '2' }, arm);
check(r.sT && near(r.sT.T, r.asd) && near(r.sT.Ta, Math.PI * 2 * Math.max(0, r.d - 2) * (2000 / 6)), 'pole with one arm: T = the largest ASD torsion, T_a = πb(d − b)(q_a/6)(b/2)', JSON.stringify(r.sT));
check(r.it.length === 1 && r.it[0].st === (r.sT.ok ? 'pass' : 'fail') && near(r.it[0].dc, r.sT.ratio), 'check summary: one item with its D/C, no "not computed"', JSON.stringify(r.it));
check(/T = [\d,]+ lb·ft/.test(r.help) && /D\/C/.test(r.st) && !r.open && r.shown, 'input panel folded, its heading gives the D/C: ' + r.st);
check(/Soil torsion resistance/.test(r.shaft) && /1810\.3\.3\.1\.4/.test(r.shaft) && /geotechnical investigation/.test(r.shaft), 'worked in the Shaft tab');
check(/Soil torsion resistance/.test(r.rep) && /Soil torsion resistance/.test(r.sum) && !r.old && !r.kerr, 'in the Summary and the report; no text says it is not checked', 'old text ' + r.old + ', KaTeX errors ' + r.kerr);
const T0 = r.sT.T; r = await run({ H: '25', b: '2', torFs: '200', torZ: '1' }, arm); check(near(r.sT.T, T0) && near(r.sT.Ta, 2 * Math.PI * (r.d - 1) * 200) && /as entered/.test(r.help), 'entered f_s and top soil are used');
r = await run({ H: '25', b: '2', soilClass: 'custom' }, arm); check(/Custom soil: the 1\/6 rule/.test(r.help), 'custom soil: asks for the f_s of the geotechnical report');
r = await run({ H: '25', b: '2', torZ: '20' }, arm); check(!r.sT.ok && r.it[0].st === 'fail' && /needs a depth of 20\.\d\d ft/.test(r.help) && !r.kerr, 'NG: the depth the torsion needs is given');
r = await run({ H: '25', b: '2', torZ: '-1' }, arm); check(r.open && /top soil not counted must be 0 or more/.test(r.err), 'an input error opens the panel');
await p.evaluate(() => { document.getElementById('torPanel').open = false; });
r = await run({}, { fixtures: [] }); check(!r.sT && !r.it.length && /No torsion on the shaft/.test(r.st), 'no torsion: no check');
r = await run({ b: '2' }, { appMode: 'sign' }); check(r.sT && r.sT.T > 0 && near(r.sT.T, r.asd) && r.it.length === 1 && /Soil torsion resistance/.test(r.shaft) && /Soil torsion resistance/.test(r.rep) && !r.old && !r.kerr, 'monopost sign', JSON.stringify([r.sT, r.asd, r.it.length, r.old, r.kerr]));
if (shots) { await p.evaluate(() => { switchTab('shaft'); lppShSet('shaft', 'bearing', true); [...document.querySelectorAll('.lppInTab')].find(b => /Shaft/.test(b.textContent)).click(); document.getElementById('torPanel').open = true; }); await p.waitForTimeout(500);
  await (await p.$('#torPanel')).screenshot({ path: `${shots}/tor-in.png` }); await p.screenshot({ path: `${shots}/tor-page.png` }); }
r = await run({ b: '2' }, { appMode: 'sign', signPosts: 2 }); check(!r.sT && !r.it.length && /two posts/.test(r.st), 'two-post sign: no torsion');
r = await run({ bromsSoil: 'cohesive', bromsC: '1.5' }, { codeMode: 'lts', ...arm }); check(!r.shown && r.it.length === 1 && r.it[0].st === 'warn', 'LRFDLTS mode: panel hidden, still REVIEW (Art. 13.6 gives no method)', JSON.stringify(r.it));
check(!o.errs.length, 'no console or page errors' + (o.errs.length ? ': ' + o.errs.join(' | ') : ''));
await o.b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
