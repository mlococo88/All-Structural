#!/usr/bin/env node
// Base Plate & Anchor Designer: blank, zero and negative inputs (BPGI, 2026-12-22).
//   node tests/smoke/bpad-input-guard.mjs
// Typed with the keyboard into the field: a size that must be positive blocks, a zero cover or a value the field does not accept is a warning, an
// input the design does not use says nothing, signed inputs are accepted. Then: the field shows the value in use on leaving it, unfinished numbers are
// kept while typing, no drawing error for a negative grout thickness, and the load generator refuses S_DS ≤ 0 and Ω₀ < 1.
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'), { vw: 1400, vh: 1000 });
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar').children.length > 0); await p.waitForTimeout(800);
const set = f => p.evaluate(f => { S = mergeState({}); (0, eval)('(' + f + ')')(); S = mergeState(JSON.parse(JSON.stringify(S))); refreshAll(); }, f.toString());
// focus the field with this label, type, return the messages and the checks while the field still has the focus
const type = async (label, txt) => { const found = await p.evaluate(label => { const r = [...document.querySelectorAll('#inputPanel .fRow')].find(e => e.querySelector('label').textContent === label), pn = r && r.closest('.bpadInPane');
    if (!r) return false; if (pn) document.getElementById(pn.id.replace('bpadInPane_', 'bpadInTab_')).click(); const i = r.querySelector('input'); i.scrollIntoView(); i.focus(); i.select(); return true; }, label);
  if (!found) throw new Error('no field "' + label + '"'); await p.keyboard.press('Control+A'); if (txt === '') await p.keyboard.press('Delete'); else await p.keyboard.type(txt); await p.waitForTimeout(60);
  return p.evaluate(() => ({ v: document.activeElement.value, block: VALIDATION.blockers.map(e => e.msg).join(' | '), warn: VALIDATION.warns.join(' | '), panel: document.getElementById('inputPanel').textContent.includes('⛔') || !!document.querySelector('.valErr') })); };
const leave = () => p.evaluate(() => document.activeElement.blur()).then(() => p.waitForTimeout(60));
const shown = label => p.evaluate(label => [...document.querySelectorAll('#inputPanel .fRow')].find(e => e.querySelector('label').textContent === label).querySelector('input').value, label);

const big = 'S.anchor.hef=30;Object.assign(S.conc,{Bx:44,By:44,H:84});';
const flush = '()=>{}', grouted = "()=>{S.standoff.type='grout';S.grout.tg=2;}", open = "()=>{S.standoff.type='clamp';S.grout.present=false;S.standoff.z=2;}", fixedD = "()=>{S.forceModel.foundDepthMode='fixed';}";
const bars = `()=>{${big}Object.assign(S.tRebar,{present:true});}`, ped = `()=>{${big}Object.assign(S.ped,{present:true,nX:5,nY:5});}`, cage = "()=>{Object.assign(S.anchor,{hef:30});Object.assign(S.conc,{shape:'circle',D:48,Bx:48,By:48,H:120});S.conc.cage.present=true;}";
const CASES = [   // mode, field, typed, the block message or the warning it must give (null: none about this field)
  ['flush', flush, 'Grout thickness tg', { '-1.5': ['block', /grout thickness t_g = -1\.5 in/], '0': ['warn', /thickness of 0 or blank/], '': ['warn', /thickness of 0 or blank/], '0.5': null }],
  ['flush', flush, "Grout f'c", { '-5': ['block', /grout f'c = -5 ksi/], '0': ['block', /grout f'c = 0 ksi/], '': ['block', /grout f'c = 0 ksi/], '6': null }],
  ['grouted stand-off', grouted, 'Grout thickness t_g (= clear gap e_b)', { '-2': ['block', /grout thickness t_g = -2 in/], '0': ['block', /grout thickness t_g = 0 in/], '': ['block', /grout thickness t_g = 0 in/], '1.5': null }],
  ['open stand-off', open, 'Air gap e_b (concrete to plate underside)', { '-2': ['block', /air gap e_b = -2 in/], '0': ['warn', /air gap e_b is 0 or blank/], '': ['warn', /air gap e_b is 0 or blank/], '1.5': null }],
  ['fixed depth D', fixedD, 'Equiv. foundation depth D', { '-10': ['block', /foundation depth D/], '0': ['block', /foundation depth D/], '': ['block', /foundation depth D/], '8': null }],
  ['tension bars', bars, 'Bar spacing (c/c)', { '-6': ['block', /bar spacing = -6 in/], '0': ['block', /bar spacing = 0 in/], '': ['block', /bar spacing = 0 in/], '5': null }],
  ['tension bars', bars, 'Clear cover', { '-2': ['block', /clear cover = -2 in/], '0': ['warn', /clear cover is 0 or blank/], '3': null }],
  ['tension bars', bars, 'Top cover to bar end', { '-2': ['block', /top cover to bar end = -2 in/], '0': ['warn', /top cover to bar end is 0 or blank/], '': ['warn', /top cover to bar end is 0 or blank/], '3': null }],
  ['tension bars', bars, 'Quantity (pieces per tension row)', { '0': ['warn', /= 0 cannot be used: 1 is used/], '': ['warn', /is blank: 1 is used/], '3': null }],
  ['pedestal bars', ped, 'Clear cover to the ties', { '-2': ['warn', /Pedestal tie clear cover is 0/], '0': ['warn', /Pedestal tie clear cover is 0/], '2.5': null }],
  ['pedestal bars', ped, 'Vertical spacing of tie sets', { '0': ['warn', /= 0 cannot be used: 1 is used/], '': ['warn', /is blank: 1 is used/], '4': null }],
  ['pier cage', cage, 'Clear cover to ties / spiral', { '-3': ['block', /pier cage clear cover = -3 in/], '0': ['warn', /pier cage clear cover is 0/], '3': null }],
  ['flush', flush, 'Bolts along y', { '0': ['warn', /Bolts along y = 0 cannot be used: 1 is used/], '': ['warn', /Bolts along y is blank: 1 is used/], '-2': ['warn', /= -2 cannot be used/], '3': null }],
  ['flush', flush, 'Column eccentricity ex', { '-1.5': null, '0': null }], ['flush', flush, 'Plate offset on pedestal, x', { '-1.5': null }]];
const OURS = /grout thickness|grout f'c|Grout is turned on|air gap|foundation depth|bar spacing|cover|is blank|cannot be used/i;
for (const [nm, mode, label, t] of CASES) for (const [txt, want] of Object.entries(t)) { await set(mode); const r = await type(label, txt), all = r.block + ' | ' + r.warn;
  ok(want ? want[1].test(want[0] === 'block' ? r.block : r.warn) && (want[0] === 'block' || !r.block) : !OURS.test(all.replace(/head \+ cover/g, '')) , `${nm}, ${label} "${txt}": ${want ? want[0] : 'accepted'}` + (want ? '' : r.block ? ' ' + r.block.slice(0, 120) : '')); await leave(); }

// inputs the design does not use say nothing
const quiet = async (nm, f) => { await set(f); const m = await p.evaluate(() => VALIDATION.blockers.map(e => e.msg).concat(VALIDATION.warns).join(' | ')); ok(!OURS.test(m.replace(/head \+ cover/g, '')), `not used, no message: ${nm}` + (OURS.test(m) ? ' ' + m.slice(0, 200) : '')); };
await quiet('air gap 0 and -1 on a flush plate', '()=>{S.standoff.z=-1;}'); await quiet("grout f'c 0 with the grout off", '()=>{S.grout.present=false;S.grout.fc_grout=0;S.grout.tg=-1;}'); await quiet("grout f'c 0 under an open stand-off", "()=>{S.standoff.type='clamp';S.standoff.z=2;S.grout.fc_grout=0;S.grout.tg=0;}");
await quiet('fixed depth D 0 with D from h_ef', '()=>{S.forceModel.foundDepth=0;}'); await quiet('reinforcement inputs with the reinforcement off', '()=>{Object.assign(S.tRebar,{spacing:0,cover:-1,topCover:-1});Object.assign(S.ped,{cover:0,barTop:0});S.conc.cage.cover=-1;}');

// leaving the field shows the value in use; unfinished numbers are kept while typing
await set(flush); await type('Bolts along y', '0'); await leave(); ok(await shown('Bolts along y') === '1' && await p.evaluate(() => /Bolts along y = 0 cannot be used/.test(VALIDATION.warns.join())), 'Bolts along y "0": shows 1 on leaving, the warning stays');
let r = await type('Bolts along y', '2'); ok(!/Bolts along y/.test(r.warn), 'the warning goes when a usable value is typed'); await leave();
await type('Column eccentricity ex', ''); await leave(); ok(await shown('Column eccentricity ex') === '0' && await p.evaluate(() => !/is blank/.test(VALIDATION.warns.join())), 'a blank eccentricity shows 0 on leaving, no warning left');
r = await type('Plate thickness t', '1.'); ok(await p.evaluate(() => document.activeElement.tagName === 'INPUT' && S.plate.t === 1), 'typing "1." is not interrupted'); await p.keyboard.type('25'); await p.waitForTimeout(60); ok(await p.evaluate(() => S.plate.t === 1.25 && document.activeElement.value === '1.25'), '... and goes on to 1.25'); await leave();
await type('Bolts along x', '0'); await leave(); await set(flush); ok(await p.evaluate(() => !/Bolts along x/.test(VALIDATION.warns.join())), 'another project: no message carried over');
ok(errs.length === 0, 'no console errors (a negative grout thickness is not drawn)' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

// load generator
await p.evaluate(() => { S = mergeState({}); refreshAll(); S.serviceLoads.useSeismic = true; S.serviceLoads.useOmega = true; }); await p.evaluate(() => { const f = Object.keys(window).find(k => typeof window[k] === 'function' && /Service loads|ASCE 7/.test(String(window[k])) && /renderPreview/.test(String(window[k])) && !/^bpad/.test(k)); window[f](); });
const gen = (i, v) => p.evaluate(([i, v]) => { const n = [...document.querySelectorAll('.modalBox input[type=number]')], e = i < 0 ? n[n.length + i] : n[i]; e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); const x = document.querySelector('.modalBox .errBox'); return { err: x ? x.textContent : '', v: e.value, SL: JSON.parse(JSON.stringify(S.serviceLoads)) }; }, [i, v]);
r = await gen(-2, '0'); ok(/S_DS must be positive/.test(r.err), 'generator: S_DS 0 refused'); r = await gen(-2, ''); ok(r.v === '0' && r.SL.SDS === 0, 'generator: a cleared S_DS shows the value in use'); r = await gen(-2, '1'); ok(!r.err, 'generator: S_DS 1 accepted');
r = await gen(-1, '0.5'); ok(/Ω₀ must be at least 1/.test(r.err), 'generator: Ω₀ 0.5 refused'); r = await gen(-1, '2.5'); ok(!r.err, 'generator: Ω₀ 2.5 accepted'); r = await gen(0, ''); ok(r.SL.cases.D.P === 0 && +r.v === 0, 'generator: a cleared load is 0');
await p.evaluate(() => { document.querySelector('.modal').remove(); S = mergeState({}); refreshAll(); });
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0);
