// ABSEAT (2026-12-23): minimum beam seat width. L of the support length N [AASHTO LRFD 10th Ed. 4.7.4.4] = the deck length to the next expansion
// joint when entered (panel I-1), else the span length as before; the bearing pad must fit in front of the backwall (input error, also with e = 0);
// Tab 3 section 3.5 works the minimum seat width.
// usage: node tests/smoke/abutment-seat-width.mjs [abutment_calculator.html]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv[2] || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, t = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= t;
const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const run = js => o.p.evaluate(js => {
  S = defaultState(); seedExampleReactions(); migrate(); eval(js); S.ui.tab = 'tab-stab'; buildInputs(); recalcAll(); activateTab('tab-stab');
  const R = window.LAST_R, s = R.checks.seat, el = document.querySelector('#tab-stab .panel[data-cid="o-seat"]');
  return { s, brg: R.checks.bearingSeat && R.checks.bearingSeat.dc, json: JSON.stringify(R).length, err: WARNINGS.filter(w => /bearing pad runs|next expansion joint/.test(w.msg)).map(w => w.level + ': ' + w.msg),
    tex: el ? [...el.querySelectorAll('[data-tex]')].map(e => e.getAttribute('data-tex')).join(' | ') : '', ke: el ? el.querySelectorAll('.katex-error').length : -1, inp: !!document.querySelector('[data-path="geom.Ljt"]') };
}, js);

// default project: L 80 ft, H 19 ft, S 0, Zone 1, A_s 0.15 -> N = 8 + 1.6 + 1.52 = 11.12 in (100 %); provided 36 - 4 = 32 in
let r = await run('');
check(near(r.s.NreqP, 11.12) && near(r.s.dc, 11.12 / 32) && !('Lsup' in r.s) && !r.err.length, `default: N ${r.s.NreqP.toFixed(2)} in from the span length, D/C ${r.s.dc.toFixed(4)}, no message`);
check(/b_\{min\}.*= 30\.00/.test(r.tex) && /b_\{seat\}.*36\.00.*\\ge b_\{min\}/.test(r.tex) && r.ke === 0, 'default: Tab 3 3.5 works b_min = max(11.12 + 4, 21 + 18/2) = 30.00 in <= 36.00 in');
// three continuous 80 ft spans, joints at the abutments: L = 240 -> N = 8 + 4.8 + 1.52 = 14.32 in, D/C 14.32/32 = 0.4475
r = await run('S.geom.Ljt = 240;');
check(near(r.s.NreqP, 14.32) && near(r.s.dc, 0.4475) && r.s.Lsup === 240 && !r.err.length && /0\.02\(240/.test(r.tex), `L_jt 240 ft: N = 14.32 in, D/C ${r.s.dc.toFixed(4)}`);
r = await run('S.geom.Ljt = 240; S.geom.skew = 30; S.seismic.zone = 2;');
check(near(r.s.NreqP, 14.32 * 1.1125 * 1.5), `with skew 30 deg and Zone 2: 14.32 x 1.1125 x 1.5 = ${r.s.NreqP.toFixed(3)} in`);
r = await run('S.geom.HsupMode = "single"; S.geom.Ljt = 240;');
check(near(r.s.NreqP, 9.6) && !('Lsup' in r.s) && !r.inp, `single span: L = the span length, N = 8 + 1.6 = ${r.s.NreqP.toFixed(2)} in; the input is not shown`);
r = await run('S.geom.Ljt = 60;');
check(r.err.length === 1 && /^warn: Check input/.test(r.err[0]), 'L_jt below the span length: check-input message');
r = await run('S.geom.Ljt = -5;');
check(near(r.s.NreqP, 11.12) && r.err.length === 1 && /^err: Input error/.test(r.err[0]), 'negative length: input error, the span length used');
r = await run('S.geom.Ljt = null; migrate();');
check(near(r.s.NreqP, 11.12) && r.inp, 'emptied input (null): N as before');
// pad: a_f 21 in, seat 36 in, so 15 in from the bearing line to the backwall: L_pad 30 fits exactly, 34 runs 2 in into the backwall
r = await run('S.bearing.padL = 30;');
check(!r.err.length && /c_\{back\}.*0\.00/.test(r.tex), 'pad 30 in: touches the backwall, no error');
r = await run('S.bearing.padL = 34;');
check(r.err.length === 1 && /^err: Input error/.test(r.err[0]) && /= -2\.0 in < 0/.test(r.err[0]) && /seat too narrow/.test(r.tex), 'pad 34 in: input error, -2.0 in, and "seat too narrow" in 3.5');
r = await run('S.bearing.padL = 34; S.geom.bwOff = 2; S.geom.shD = 12;');
check(r.err.length === 1 && /inset backwall/.test(r.err[0]), 'inset backwall: one message only (ABBF)');
r = await run('S.iab.type = "semi"; S.bearing.padL = 34;');
check(!r.err.length, 'semi-integral: no backwall behind the bearings, no message');
check(!o.errs.length, `console errors: ${o.errs.length}`);
await o.b.close();
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
