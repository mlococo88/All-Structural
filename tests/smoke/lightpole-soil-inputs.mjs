#!/usr/bin/env node
// Light Pole and Sign Post, LP10 (2026-12-25): Shaft & soil inputs. "Isolated 2×" = Yes: the S₁ used is worked under the S₁ input and equals the one of the
// embedment (also with groundwater and Custom S₁); the Broms panel folds in the IBC mode (folding changes no result), opens on an error in one of its inputs,
// and stays open in the LRFDLTS mode. LP11: the minimum steel as a flexural member: the helper, the check, the worked step and the report, both code modes.
//   node tests/smoke/lightpole-soil-inputs.mjs [--shots <dir>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const args = process.argv.slice(2), shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
let fails = 0; const check = (ok, m) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) fails++; };
const o = await openPage(path.join(REPO, 'Light Pole and Sign Post.html'), { vw: 1500, vh: 1000 }), p = o.p;
try {
  await p.waitForFunction(() => typeof window.applyState === 'function' && window.THREE && window.katex, null, { timeout: 20000 });
  await p.evaluate(() => { [...document.querySelectorAll('.lppInTab')].find(b => /soil/i.test(b.textContent)).click(); });
  const st = () => p.evaluate(() => { const v = id => { const e = document.getElementById(id); return e.offsetParent ? e.innerText.trim() : ''; }, L = LPP_LAST && LPP_SUMCTX;
    return { s1: v('s1Eff'), cust: v('isoCustom'), br: v('bromsSt'), open: document.getElementById('bromsPanel').open, seen: document.getElementById('bromsSoil').checkVisibility(), d: L ? L.stacks[0].found.d : null,
      S1c: lppLastInp ? lppLastInp.S1 * isoFac * lppGwS1(lppLastInp) : null }; });
  const last = t => +t.split('=').pop().replace(/[^0-9.]/g, '');
  let r = await st(); const d1 = r.d; check(r.s1 === '', 'Isolated 2× = No: nothing under S₁');
  check(!r.open && !r.seen && r.br === 'Not evaluated', `IBC mode: the Broms panel starts folded and its heading names the soil model`);
  await p.click('#segIso button[data-v="2"]'); r = await st(); check(/150 × 2 = 300 psf\/ft/.test(r.s1) && r.S1c === 300 && r.d < d1, `Yes: "${r.s1}" (d ${d1.toFixed(2)} → ${r.d.toFixed(2)} ft)`);
  check(/½ in of movement at the ground surface/.test(await p.innerText('.row:has(#segIso)')) && r.cust === '', 'the ½ in condition is under the toggle');
  const dIso = r.d;
  await p.check('#gwOn'); r = await st(); check(/150 × 2 × 0\.5 \(groundwater\) = 150 psf\/ft/.test(r.s1) && last(r.s1) === r.S1c, `with groundwater: "${r.s1}"`); await p.uncheck('#gwOn');
  await p.selectOption('#soilClass', 'custom'); await p.fill('#S1', '162.5'); r = await st(); check(last(r.s1) === 325 && r.S1c === 325 && /geotechnical report allows/.test(r.cust), `Custom: "${r.s1}", with the caution on doubling a report value`);
  await p.fill('#S1', ''); r = await st(); check(r.s1 === '', 'blank S₁: no value shown'); await p.selectOption('#soilClass', 'sand');
  await p.click('#bromsPanel > summary'); r = await st(); check(r.open && r.seen, 'a click opens the Broms panel');
  await p.selectOption('#bromsSoil', 'cohesionless'); await p.fill('#bromsPhi', '33'); await p.fill('#bromsGam', '0.13'); await p.fill('#bromsPhiR', '0.5');
  if (shots) await (await p.$('.card:has(#segIso)')).screenshot({ path: `${shots}/soil-open.png` });
  await p.click('#bromsPanel > summary'); r = await st(); check(!r.open && r.br === 'Cohesionless (sand/gravel)' && Math.abs(r.d - dIso) < 1e-9 && await p.inputValue('#bromsPhi') === '33', 'folded again: values kept, embedment unchanged');
  check(await p.evaluate(() => captureState().inputs.bromsPhi === '33' && !('bromsOpen' in captureState())), 'the saved data keeps the inputs and gains no key');
  if (shots) await (await p.$('.card:has(#segIso)')).screenshot({ path: `${shots}/soil-folded.png` });
  await p.evaluate(() => { const s = captureState(); s.gwOn = true; s.inputs.bromsGamSat = '0.1'; applyState(s); }); r = await st(); check(r.open && r.seen, 'an error in a folded Broms input opens the panel');
  await p.evaluate(() => { const s = captureState(); s.gwOn = false; s.inputs.bromsGamSat = ''; applyState(s); }); await p.click('#bromsPanel > summary');
  await p.evaluate(() => document.querySelector('#codeSeg button[data-v="lts"]').click()); r = await st(); check(r.open && r.seen && r.s1 === '', 'LRFDLTS mode: open, no IBC S₁ line');
  await p.click('#bromsPanel > summary'); r = await st(); check(r.open, 'LRFDLTS mode: a click does not fold the required inputs');
  if (shots) await (await p.$('#bromsPanel')).screenshot({ path: `${shots}/soil-lts.png` });
  await p.evaluate(() => document.querySelector('#codeSeg button[data-v="ibc"]').click()); r = await st(); check(!r.open && r.s1 !== '', 'back in the IBC mode: folded, S₁ line back');
  // LP11 (2026-12-25): "Flexural member" as the basis of the minimum steel
  const flex = (inputs, top) => p.evaluate(async ([i, t]) => {
    const s = JSON.parse(JSON.stringify(DEFAULT_STATE)); Object.assign(s.inputs, { b: '2', rebarMode: 'manual', manBarSize: '#4', manBarN: '7', manTieBar: '#3', manTieS: '8', minSteel: 'flex' }, i); Object.assign(s, t); applyState(s);
    const h = document.getElementById('minSteelHelp'), out = { help: h.style.display === 'none' ? '' : h.innerText, saved: captureState().inputs.minSteel };
    const row = (lppDashItems() || []).find(x => /Longitudinal steel, min/.test(x.name)); out.st = row && row.st;
    switchTab('shaft'); await new Promise(r => setTimeout(r, 300)); const sh = document.getElementById('page-shaft'); out.shaft = sh.textContent; out.kerr = sh.querySelectorAll('.katex-error').length;
    switchTab('report'); await new Promise(r => setTimeout(r, 900)); const rp = document.getElementById('page-report'); out.rep = rp.textContent; out.kerr += rp.querySelectorAll('.katex-error').length;
    out.bad = /undefined|NaN/.test(h.innerText) || /flexural member[^]{0,900}(undefined|NaN)/i.test(sh.textContent); return out; }, [inputs || {}, top || {}]);
  let f = await flex({ minSteel: 'half' }); check(f.help === '' && f.st === 'fail', 'flexural-member help hidden on the 0.5 % basis; (7) #4 in a 24 in shaft fails there');
  f = await flex(); check(/^Qualifies as a flexural member/.test(f.help) && /< 0\.10 f′\s*c\s*A\s*g\s* = 181\.0 kip/.test(f.help) && /§9\.6\.1\.3/.test(f.help) && f.st === 'pass' && f.saved === 'flex', 'flexural member: qualifies, 0.10f′cA_g = 181 kip, the check passes');
  console.log(f.help.replace(/^/gm, '       | ')); check(/0\.31 %, enough up to SDC C, not for SDC D to F/.test(f.help), 'the seismic minimum of IBC §1810.3.9.4 is shown');
  check(/It qualifies/.test(f.shaft) && /It qualifies/.test(f.rep) && /flexural member \(§9\.6\.1\.3\)/.test(f.rep) && !f.kerr && !f.bad, `worked in the Shaft tab and in the report (${f.kerr} KaTeX errors)`);
  f = await flex({ shaftProj: '2' }); check(/Review the part above grade/.test(f.help) && /p = 2\.00 ft ≤ 3b = 6\.00 ft/.test(f.help) && /§13\.4\.4\.2/.test(f.shaft) && /§13\.4\.4\.2/.test(f.rep) && f.st === 'pass' && !f.kerr && !f.bad, 'shaft projecting 2 ft: qualifies, the part above grade is marked for review');
  if (shots) await (await p.$('#rebarPanel')).screenshot({ path: `${shots}/flex-in.png` });
  await p.evaluate(() => switchTab('summary')); await p.click('#minSteelHelp a.wkA'); await p.waitForTimeout(500); check(await p.evaluate(() => document.getElementById('page-shaft').offsetParent !== null && document.getElementById('rebarExample').checkVisibility()), 'the link opens the worked reinforcement');
  f = await flex({}, { codeMode: 'lts', cablesEnabled: false }); check(f.help === '', 'LRFDLTS mode, no soil model: no results, no help');
  f = await flex({ bromsSoil: 'cohesive', bromsC: '1.0' }, { codeMode: 'lts', cablesEnabled: false }); check(/^(Qualifies|Does not)/.test(f.help) && !/IBC/.test(f.help) && /It qualifies/.test(f.shaft) && !f.kerr && !f.bad, 'LRFDLTS mode: the same help without the IBC line');
  f = await flex({ rebarMode: 'auto' }, { appMode: 'sign', signPosts: 2 }); check(/^Qualifies/.test(f.help) && f.st !== undefined && !f.kerr && !f.bad, 'two-post sign, design mode');
  check(o.errs.length === 0, 'no console or page errors' + (o.errs.length ? ': ' + o.errs.slice(0, 3).join(' | ') : ''));
} finally { await o.b.close(); }
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
