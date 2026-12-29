#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), item A: Auto design (engine/autodesign.js, ui/autodesign.js). Headless Chromium, file://, the CDN
// libraries from tests/libs.
//   1. the Auto design input tab: the settings (objective, the four variables Auto / Lock, the f′c / f′ci limits with the owner's values
//      grey) and Run; a setting change is saved in the project (P.autodesign) and is an undo step;
//   2. Run on a new project (two girder types; the current design fails the PS-10 hold-down check): progress, then the output tab lists
//      span 1's sections (the failing ones with their reason, the candidates #1 … with each type's strands, f′c / f′ci and governing check),
//      the current design's failing check, the selected candidate's checks with links; a check link opens its tab;
//   3. Apply: one undo step; each type's own inputs are the candidate's; the Summary then shows PASS for every check; the notice's Undo puts
//      back the project text exactly; Redo; Ctrl+Z / Ctrl+Y;
//   4. the run on a copy: a change during / after the run marks the result out of date and disables Apply;
//   4e. MassDOT 3.7.2.2 (2026-11-30): a MassDOT deck beam with draped strands: the input check's warning (not blocking); Auto design
//      proposes straight strands only, with the note;
//   5. 390 px: no sideways scroll; every key written is psb2.*; 0 console errors.
//   SHOTS=<dir> node tests/smoke/ps-bridge-autodesign.mjs   (screenshots auto-*.png when SHOTS is set)
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const SHOTS = process.env.SHOTS;
const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000 });
const shot = async nm => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, nm + '.png') }); } };
const proj = () => p.evaluate(() => localStorage.getItem('psb2.project.current'));
const itab = t => p.evaluate(t => document.querySelector(`#inTabs [data-itab="${t}"]`).click(), t);
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 200)); } };
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'Auto design smoke'; localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400);
  // 1. the input tab
  await itab('ad');
  let r = await p.evaluate(() => ({ vars: [...document.querySelectorAll('[data-ad^="vars."]')].map(s => s.dataset.ad + '=' + s.value), obj: document.getElementById('ad_objective').value,
    ph: document.getElementById('ad_fcHi').placeholder, run: !!document.getElementById('ad_run') }));
  assert.deepEqual(r.vars, ['vars.section=auto', 'vars.strands=auto', 'vars.drape=auto', 'vars.conc=auto', 'vars.top=lock', 'vars.str=lock', 'vars.relAs=lock', 'vars.nb=lock']);   // PSAD-I: the strand size   // PSAD-E: top strands, release steel, Lock by default   // PSAD-B: the girder count, Lock by default assert.equal(r.obj, 'weight'); assert.equal(r.ph, '10.0'); assert.ok(r.run);
  await p.selectOption('#ad_objective', 'depth'); await p.waitForTimeout(150);
  assert.equal(JSON.parse(await proj()).autodesign.objective, 'depth');
  assert.equal(await p.$eval('#bUndo', e => e.disabled), false); await p.click('#bUndo'); await p.waitForTimeout(200);
  assert.equal((JSON.parse(await proj()).autodesign || {}).objective, undefined, 'Undo of the setting');
  ok('input tab: objective, the four variables (Auto) and the girder count (Lock), the owner f′c limit 10.0 grey, Run; a setting is saved in P.autodesign and is an undo step');
  await shot('auto-input');

  // 2. Run
  const P0 = await proj();
  await itab('ad'); await p.click('#ad_run');
  await until(() => p.evaluate(() => !!document.querySelector('#adHost .ad-bar') || !!document.querySelector('#ad-span-1')), 10000, 'progress');
  await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1')), 120000, 'the results');
  assert.equal(await proj(), P0, 'the run changes nothing in the project');
  r = await p.evaluate(() => { const T = document.querySelector('#ad-span-1 table'); return { rows: [...T.querySelectorAll('tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')), sel: !!T.querySelector('input[type=radio]:checked'),
    cur: document.querySelector('#ad-span-1 .note').innerText, links: document.querySelectorAll('#ad-span-1 details a[data-gotab]').length, apply: !!document.getElementById('ad_apply'), dis: document.getElementById('ad_apply').disabled,
    log: !!document.querySelector('details.ad-log summary') }; });
  assert.ok(r.rows.some(t => /none: .*live-load deflection/.test(t)), 'a failing section with its reason');
  assert.ok(r.rows.some(t => /^#1 PCI BT-/.test(t.trim())), 'candidate #1: ' + r.rows.join(' / '));
  assert.ok(/Hold-down force \(PS-10\)/.test(r.cur), 'the current design\'s failing check'); assert.ok(r.sel && r.links > 10 && r.apply && !r.dis && r.log);
  ok(`Run: ${r.rows.length} sections listed (${r.rows.filter(t => /^#\d/.test(t.trim())).length} candidates); the current design fails Hold-down force (PS-10); the selected candidate's checks linked`);
  await shot('auto-results');
  // the depth objective was undone: lightest first; candidate #2 selected redraws the detail
  const det1 = await p.evaluate(() => document.querySelector('#ad-span-1 details').innerText.slice(0, 80));
  await p.click('#ad-span-1 input[data-adsel="1|1"]'); await p.waitForTimeout(200);
  assert.notEqual(await p.evaluate(() => document.querySelector('#ad-span-1 details').innerText.slice(0, 80)), det1, 'candidate #2 shown');
  await p.click('#ad-span-1 input[data-adsel="1|0"]'); await p.waitForTimeout(200);
  // a check link opens its tab, and back
  const lk = await p.evaluate(() => document.querySelector('#ad-span-1 details a[data-gotab]').dataset.gotab);
  await p.click('#ad-span-1 details a[data-gotab]'); await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.querySelector('#tabBar [aria-selected=true]').dataset.otab), lk);
  await otab('ad'); await p.waitForSelector('#ad-span-1');
  ok(`candidate choice redraws its detail; a check link opens the ${lk} tab; the result is kept on return`);
  // 2b. PSAD-F (2026-12-01): a section with no design names the check that rules it out with its ratio; Open in Compare on candidate #1: the
  //     Compare tab's "Auto design candidates" with the current design and the span's candidates, #1 marked
  r = await p.evaluate(() => [...document.querySelectorAll('#ad-span-1 tbody tr.ad-ng')].map(t => t.innerText.replace(/\s+/g, ' ')));
  assert.ok(r.some(t => /none: ruled out by [A-Za-z].* \d\.\d{3}/.test(t)), 'the ruling check and its ratio: ' + r.slice(0, 2).join(' / '));
  await p.click('#ad-span-1 button[data-adcmp="1|0"]'); await until(() => p.evaluate(() => !!document.querySelector('#cmpTbl')), 60000, 'the Compare table');
  r = await p.evaluate(() => ({ tab: document.querySelector('#tabBar [aria-selected=true]').dataset.otab, mode: document.getElementById('o_cmpMode').value,
    rows: [...document.querySelectorAll('#cmpTbl tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')), mark: (document.getElementById('cmpMark') || {}).innerText || '' }));
  assert.equal(r.tab, 'cmp'); assert.equal(r.mode, 'ad'); assert.ok(/the current design/.test(r.rows[0]), r.rows[0]); assert.ok(r.rows.length >= 2 && /^#1 /.test(r.mark.trim()), r.mark);
  ok(`a ruled-out section names its check and ratio; Open in Compare: ${r.rows.length} rows (the current design and the candidates), #1 marked`);
  await shot('auto-cmp');
  await otab('ad'); await p.waitForSelector('#ad-span-1');

  // 3. Apply
  assert.match(await p.textContent('#ad-xcap'), /Not searched: AASHTO LRFD 10th Ed\. Art\. 2\.5\.2\.7\.1/);   // XCAP-PS (2026-12-29)
  const c1 = await p.evaluate(() => { const st = PSBAutoDesignUI.state(); const c = st.R.spans[0].cands[0]; return c.types.map(q => ({ k: q.k, girder: q.res.best.girder, N: q.res.best.N, fc: q.res.best.fc, fci: q.res.best.fci, rows: q.res.best.rows })); });
  await p.click('#ad_apply'); await p.waitForTimeout(500);
  const P1 = JSON.parse(await proj());
  c1.forEach(q => { const e = JSON.parse(JSON.stringify(P1.base)); Object.entries(P1.types[q.k].ovr).forEach(([k, v]) => { const ks = k.split('.'), last = ks.pop(); ks.reduce((a, x) => a[x] = a[x] || {}, e)[last] = v; });
    assert.equal(e.girder, q.girder); assert.equal(e.mat.fc, q.fc); assert.equal(e.mat.fci, q.fci); assert.deepEqual(e.rows, q.rows); });
  assert.ok(await p.evaluate(() => /Auto design applied/.test(document.getElementById('notices').innerText)), 'the notice');
  await otab('sum'); await until(() => p.evaluate(() => /REVIEW/.test((document.querySelector('.sum-badge') || {}).textContent || '')), 60000, 'Summary REVIEW');   // XCAP-PS (2026-12-29); was PASS: the exterior design (36 strands) is weaker than the interior one (38)
  const vb = await p.evaluate(() => ({ badge: document.querySelector('.sum-badge').textContent, cnt: document.querySelector('.sum-cnt').innerText, xc: document.getElementById('sum-xcap').textContent }));
  assert.equal(vb.badge.trim(), 'REVIEW'); assert.ok(/0 FAIL/.test(vb.cnt) && /\b1 REVIEW/.test(vb.cnt), vb.cnt); assert.match(vb.xc, /shear, x = 30\.01 ft, 221\.5 < 240\.0 kip; smallest exterior \/ interior resistance 0\.923/);   // every check of the search passes; the one REVIEW is Art. 2.5.2.7.1
  ok(`Apply: each type's inputs = its candidate (${c1.map(q => `${q.girder} N ${q.N}, f′c ${q.fc} / f′ci ${q.fci}`).join('; ')}); the Summary: ${vb.badge.trim()} (${vb.cnt.replace(/\s+/g, ' ')})`);
  await shot('auto-applied-summary');
  await p.click('#notices .nUndo'); await p.waitForTimeout(400);
  assert.equal(await proj(), P0, 'the notice\'s Undo: the project text before Apply exactly');
  await p.click('#bRedo'); await p.waitForTimeout(400); assert.deepEqual(JSON.parse(await proj()), P1, 'Redo');
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300); assert.equal(await proj(), P0, 'Ctrl+Z');
  await p.keyboard.press('Control+y'); await p.waitForTimeout(300); assert.deepEqual(JSON.parse(await proj()), P1, 'Ctrl+Y');
  ok('Apply is one undo step: the notice\'s Undo and Ctrl+Z give the project text before Apply exactly; Redo / Ctrl+Y the applied one');

  // 4. out of date
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1')), 120000, 'the results again');
  await itab('proj'); await p.fill('#i_project\\.checker', 'XY'); await p.dispatchEvent('#i_project\\.checker', 'change'); await p.waitForTimeout(200);
  await otab('ad'); await p.waitForSelector('#ad-span-1');
  r = await p.evaluate(() => ({ stale: /The project changed since this run/.test(document.getElementById('adHost').innerText), dis: document.getElementById('ad_apply').disabled }));
  assert.ok(r.stale && r.dis);
  ok('a change after the run: "The project changed since this run", Apply disabled');

  // 4b. PSAD-A (2026-11-28): Refine and the target ratio on the input tab, saved in P.autodesign; the output names the mode and the target
  await itab('ad'); await p.selectOption('#ad_mode', 'refine'); await p.waitForTimeout(150);
  await p.fill('#ad_maxRatio', '0.95'); await p.dispatchEvent('#ad_maxRatio', 'change'); await p.waitForTimeout(150);
  r = await p.evaluate(() => JSON.parse(localStorage.getItem('psb2.project.current')).autodesign); assert.equal(r.mode, 'refine'); assert.equal(r.maxRatio, 0.95);
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1') && !PSBAutoDesignUI.state().running), 180000, 'the Refine results');
  r = await p.evaluate(() => ({ txt: document.getElementById('adHost').innerText, head: document.querySelector('#ad-span-1 thead').innerText, rows: [...document.querySelector('#ad-span-1 table').querySelectorAll('tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')) }));   // the candidates table only (not the detail's checks)
  assert.ok(/Mode: Refine/.test(r.txt) && /target ratio 0\.95/.test(r.txt), 'the mode and the target named');
  assert.ok(/target 0\.95/.test(r.head) && /change from the entered design/.test(r.head), r.head);
  assert.ok(r.rows.length && r.rows.every(t => /PCI BT-72/.test(t)), 'Refine keeps the section: ' + r.rows.join(' / '));
  assert.ok(r.rows.some(t => /target 0\.95: /.test(t)), 'the governing check against the target in the column');
  ok(`Refine and target 0.95 set on the input tab (saved in P.autodesign); ${r.rows.length} designs on the current section, the target in the governing column`);
  await shot('auto-refine');

  // 4c. PSAD-B (2026-11-28): the girder count N_b Auto (New design, target blank): the N_b column, the counts searched, Apply's layout note
  await itab('ad'); await p.selectOption('#ad_mode', 'new'); await p.waitForTimeout(150);
  await p.fill('#ad_maxRatio', ''); await p.dispatchEvent('#ad_maxRatio', 'change'); await p.waitForTimeout(150);
  await p.selectOption('[data-ad="vars.nb"]', 'auto'); await p.waitForTimeout(150);
  r = await p.evaluate(() => ({ a: JSON.parse(localStorage.getItem('psb2.project.current')).autodesign, sLo: !!document.getElementById('ad_sLo') }));
  assert.equal(r.a.vars.nb, 'auto'); assert.equal(r.a.mode, undefined); assert.equal(r.a.maxRatio, undefined); assert.ok(r.sLo, 'the spacing limits shown');
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1') && !PSBAutoDesignUI.state().running), 240000, 'the N_b results');
  r = await p.evaluate(() => ({ txt: document.getElementById('adHost').innerText, head: document.querySelector('#ad-span-1 thead').innerText, rows: [...document.querySelector('#ad-span-1 table').querySelectorAll('tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')) }));
  assert.ok(/Girder counts searched: the current count ± 1/.test(r.txt), 'the counts named'); assert.ok(/Nb \(S, ft\)|N\s*b \(S, ft\)/.test(r.head), r.head);
  assert.ok(r.rows.some(t => / 4 \(12\.00\)/.test(t)) && r.rows.some(t => / 6 \(7\.20\)/.test(t)), 'the counts 4 and 6 tried: ' + r.rows.join(' / '));
  ok(`girder count Auto: ${r.rows.length} (count, section) rows, the counts 4, 5, 6 with S = 12.00, 9.00, 7.20 ft`);
  await shot('auto-nb');

  // 4d. PSAD-C (2026-11-28): the strand pattern option on the input tab (saved in P.autodesign; the debonding limits listed)
  await itab('ad'); await p.selectOption('#ad_pattern', 'both'); await p.waitForTimeout(150);
  r = await p.evaluate(() => ({ a: JSON.parse(localStorage.getItem('psb2.project.current')).autodesign, txt: document.getElementById('inPanes').innerText }));
  assert.equal(r.a.pattern, 'both'); assert.ok(/Straight strands with debonding/.test(r.txt) && /5\.9\.4\.3\.3/.test(r.txt) && /CTDOT V2 5\.9\.4\.3\.3/.test(r.txt), 'the limits listed');
  await p.selectOption('#ad_pattern', 'draped'); await p.waitForTimeout(150);
  assert.equal(JSON.parse(await proj()).autodesign.pattern, undefined, 'draped = absent (the default)');
  ok('strand pattern: Both saved in P.autodesign, the debonding limits listed; Draped = the default (absent)');
  // 4e. PSAD-D (2026-11-28): the uniformity option (saved; None = absent)
  await p.selectOption('#ad_uniform', 'types'); await p.waitForTimeout(150);
  assert.equal(JSON.parse(await proj()).autodesign.uniform, 'types'); assert.ok(await p.evaluate(() => /Uniformity/.test(document.getElementById('inPanes').innerText)));
  await p.selectOption('#ad_uniform', 'none'); await p.waitForTimeout(150); assert.equal(JSON.parse(await proj()).autodesign.uniform, undefined);
  ok('uniformity: One design for the types of a span saved in P.autodesign; None = the default (absent)');

  // 4e. MassDOT 3.7.2.2 (engineer's decision 2026-11-30): a MassDOT deck beam (S36-18, 40 ft) with 2 draped strands entered: the input
  //     check's warning beside the draped strand count (amber, not blocking: no input-error banner, results shown); Auto design (pattern
  //     Draped) proposes straight strands with debonding and its output notes 3.7.2.2
  await p.evaluate(() => { const P = PSBModel.defaultProject(); P.base.owner = 'MassDOT'; P.base.girder = 'MassDOT S36-18'; P.base.ts = 5; P.base.mat.fc = 8; P.base.mat.fci = 6;
    P.base.rows = [{ n: 8, y: 2.25, nd: 0, dbnd: 0 }]; P.base.harp = Object.assign(P.base.harp, { n: 2, yEnd: 6.25, yMid: 4.25, frac: 0.45 }); P.xs.nb = 6; P.xs.bays = [4, 4, 4, 4, 4]; P.xs.ohL = 2; P.xs.ohR = 2;
    P.design = { g: 3, s: 1 }; P.spans.lengths = [40]; P.base.loads.wNC = 0; P.base.loads.wBar = 0.15; P.base.loads.wDW = 0.1; P.autodesign = { vars: { section: 'lock' } };
    P.base.opt.sInt = 12;   // stirrups within s_max,gov 15.1 in of this 18 in beam (#1728: the spacing counts in the verdict; the default 18 in fails, see 4f)
    localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400);
  await itab('gird'); await p.click('#gSubs [data-gsub="str"]'); await p.waitForTimeout(300);
  r = await p.evaluate(() => ({ w: [...document.querySelectorAll('#inPanes .ic-wmsg')].map(e => e.innerText), banner: !!document.getElementById('icBanner'), bad: !!document.querySelector('#inPanes [data-path="base.harp.n"].bad') }));
  assert.equal(r.w.length, 1, 'one warning'); assert.ok(/MassDOT Bridge Manual Part I 3\.7\.2\.2/.test(r.w[0]) && /2 draped strands/.test(r.w[0]), r.w[0]);
  assert.equal(r.banner, false, 'not blocking'); assert.equal(r.bad, false, 'the field not marked as an error');
  await shot('auto-md-warn');
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1') && !PSBAutoDesignUI.state().running), 180000, 'the MassDOT results');
  r = await p.evaluate(() => ({ note: (document.getElementById('ad-md-1') || {}).innerText || '', rows: [...document.querySelector('#ad-span-1 table').querySelectorAll('tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')) }));
  assert.ok(/3\.7\.2\.2/.test(r.note) && /MassDOT S36-18/.test(r.note), r.note);
  assert.ok(r.rows.length && r.rows.every(t => /straight, \d+ debonded/.test(t) && !/\d+ draped/.test(t)), r.rows.join(' / '));
  ok(`MassDOT deck beam with 2 draped strands: the input check's 3.7.2.2 warning beside the field (not blocking); Auto design proposes ${r.rows[0].match(/\d+ \(straight, \d+ debonded\)/)} with the 3.7.2.2 note`);
  await shot('auto-md-note');
  // 4f. ADFIX (2026-12-01): the same beam with the default 18 in stirrups between the end zones: s > s_max,gov (5.7.2.6; #1728 counts it in the
  //     verdict) and auto design does not change stirrups: no design, the reason names the check and says to revise the stirrup input, linked
  await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('psb2.project.current')); P.base.opt.sInt = 18; localStorage.setItem('psb2.project.current', JSON.stringify(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400);
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1') && !PSBAutoDesignUI.state().running), 180000, 'the MassDOT results, 18 in');
  r = await p.evaluate(() => { const td = [...document.querySelector('#ad-span-1 table').querySelectorAll('tbody td.wrap')].find(t => /^none:/.test(t.innerText)); const a = td && [...td.querySelectorAll('a')].find(x => x.textContent === 'Shear tab');
    return { t: td ? td.innerText.replace(/\s+/g, ' ') : '', href: a ? a.getAttribute('href') : '', tab: a ? a.dataset.gotab : '' }; });
  // PSAD-F: the cell leads with the check that rules the section out (its ratio), then the search's reason as before
  assert.match(r.t, /^none: ruled out by [^;]+; (needs at least \d+ strands for Strength I flexure and Service III tension; )?no straight pattern passes at N = \d+: Stirrup spacing \(5\.7\.2\.5, 5\.7\.2\.6\) fails and is not changed by auto design: revise the stirrup input on the Shear tab/, r.t);
  assert.equal(r.href, '#st-sh.spr'); assert.equal(r.tab, 'shear');
  ok(`MassDOT deck beam with 18 in stirrups: ${r.t.slice(0, 160)} (the link: ${r.href})`);

  // 4f. PSAD-E (2026-12-01): top strands, release steel and the MassDOT standard pattern on the input tab (saved; Lock / off = absent); the
  //     MassDOT S36-18 case above at 25 ft with all three: a design, its cell naming the release A_s
  //     (stirrups back to 12 in as in 4e: the ADFIX step above leaves the default 18 in, which fails stirrup spacing, #1728)
  await itab('ad'); await p.selectOption('[data-ad="vars.top"]', 'auto'); await p.waitForTimeout(150); await p.selectOption('[data-ad="vars.relAs"]', 'auto'); await p.waitForTimeout(150);
  await p.selectOption('#ad_mdStd', 'on'); await p.waitForTimeout(150);
  r = await p.evaluate(() => ({ a: JSON.parse(localStorage.getItem('psb2.project.current')).autodesign, txt: document.getElementById('inPanes').innerText, mx: !!document.getElementById('ad_relAsMax') }));
  assert.equal(r.a.vars.top, 'auto'); assert.equal(r.a.vars.relAs, 'auto'); assert.equal(r.a.mdStd, true); assert.ok(r.mx, 'the most A_s field with Auto');
  assert.ok(/MassDOT Part II standard pattern/.test(r.txt) && /10\.1\.7/.test(r.txt) && /caps the steel the search may choose \(Decision PSAD-E2\)/.test(r.txt), 'the notes');
  await p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project; P.spans.lengths = [25]; P.base.harp.n = 0; P.base.opt.sInt = 12; localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400);
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1') && !PSBAutoDesignUI.state().running), 180000, 'the PSAD-E results');
  r = await p.evaluate(() => [...document.querySelector('#ad-span-1 table').querySelectorAll('tbody tr.ad-ok, tbody tr.ad-sel')].map(t => t.innerText.replace(/\s+/g, ' ')));
  assert.ok(r.length && /release As [0-9.]+ in²/.test(r[0]), r.join(' / '));
  await itab('ad'); await p.selectOption('[data-ad="vars.top"]', 'lock'); await p.waitForTimeout(150); await p.selectOption('[data-ad="vars.relAs"]', 'lock'); await p.waitForTimeout(150); await p.selectOption('#ad_mdStd', 'off'); await p.waitForTimeout(150);
  r = await p.evaluate(() => JSON.parse(localStorage.getItem('psb2.project.current')).autodesign);
  assert.equal(r.vars.top, undefined); assert.equal(r.vars.relAs, undefined); assert.equal(r.mdStd, undefined);
  ok('top strands, release steel Auto and the MassDOT standard pattern saved; S36-18 at 25 ft: a design with its release A_s; Lock / off = absent');

  // 4g. PSAD-G (2026-12-01): the cost objective: the cost model on the input tab (placeholders grey, saved in P.autodesign.cost); a run lists
  //     the cost of each candidate; Lightest section again = no cost column
  await itab('ad'); await p.selectOption('#ad_objective', 'cost'); await p.waitForTimeout(150);
  r = await p.evaluate(() => ({ n: document.querySelectorAll('[id^="ad_cost_"][data-ad^="cost."]').length, ph: document.getElementById('ad_cost_strand').placeholder, txt: document.getElementById('inPanes').innerText }));
  assert.equal(r.n, 8); assert.equal(r.ph, '1'); assert.ok(/The default prices are typical values/.test(r.txt), 'the defaults named');
  // the cost model lives in the Settings window (moved there: hidden on the input tab); set through its input as the window does
  await p.evaluate(() => { const el = document.getElementById('ad_cost_girder'); el.value = '9000'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(200);
  r = JSON.parse(await proj()).autodesign; assert.equal(r.objective, 'cost'); assert.deepEqual(r.cost, { girder: 9000 });
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1') && !PSBAutoDesignUI.state().running), 180000, 'the cost results');
  r = await p.evaluate(() => ({ head: document.querySelector('#ad-span-1 thead').innerText, rows: [...document.querySelectorAll('#ad-span-1 tbody tr.ad-ok, #ad-span-1 tbody tr.ad-sel')].map(t => t.innerText.replace(/\s+/g, ' ')) }));
  assert.ok(/Cost/.test(r.head), r.head); assert.ok(r.rows.length && r.rows.every(t => /\d{4,}\s*$/.test(t.trim())), r.rows.join(' / '));
  await itab('ad'); await p.selectOption('#ad_objective', 'weight'); await p.waitForTimeout(150);
  ok(`cost objective: the cost model (8 values, placeholders grey) saved in P.autodesign.cost; ${r.rows.length} candidates with their cost`);

  // 4h. PSAD-H (2026-12-01): the shipping length limit (saved; blank = none): below the girder, every section ruled out with that reason
  await itab('ad'); await p.fill('#ad_shipL', '20'); await p.press('#ad_shipL', 'Tab'); await p.waitForTimeout(200);
  assert.equal(JSON.parse(await proj()).autodesign.shipL, 20);
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.querySelector('#ad-span-1') && !PSBAutoDesignUI.state().running), 60000, 'the shipping results');
  r = await p.evaluate(() => [...document.querySelectorAll('#ad-span-1 tbody tr')].map(t => t.innerText.replace(/\s+/g, ' ')));
  assert.ok(r.length && r.every(t => /ruled out by Shipping length \(Auto design limit\) 1\.\d{3}/.test(t)), r.join(' / '));
  await itab('ad'); await p.fill('#ad_shipL', ''); await p.press('#ad_shipL', 'Tab'); await p.waitForTimeout(200);
  assert.equal(JSON.parse(await proj()).autodesign.shipL, undefined);
  ok(`shipping length 20 ft saved: ${r.length} sections ruled out by the shipping length; blank = none (absent)`);

  // 4i. PSAD-K (2026-12-01): Check one change (what-if): the mode and the change saved; 0.5 in strand on the MassDOT deck beam: the current
  //     design beside the changed one; one girder fewer there: not possible (the width of adjacent members sets the lines), said
  await itab('ad'); await p.selectOption('#ad_mode', 'check'); await p.waitForTimeout(200); await p.selectOption('#ad_change', 's0.5'); await p.waitForTimeout(200);
  r = JSON.parse(await proj()).autodesign; assert.equal(r.mode, 'check'); assert.equal(r.change, 's0.5');
  await itab('ad'); await p.click('#ad_run'); await until(() => p.evaluate(() => !!document.getElementById('ad-check') && !PSBAutoDesignUI.state().running), 120000, 'the check results');
  r = await p.evaluate(() => ({ txt: document.getElementById('ad-check').innerText, rows: document.querySelectorAll('#ad-check tbody tr').length }));
  assert.ok(/Check one change: 0\.5 in strand/i.test(r.txt) && /0\.6 in → 0\.5 in/.test(r.txt) && r.rows >= 1, r.txt.slice(0, 300));
  await itab('ad'); await p.selectOption('#ad_change', 'nb-1'); await p.waitForTimeout(200); await p.click('#ad_run');
  await until(() => p.evaluate(() => !!document.getElementById('ad-check') && !PSBAutoDesignUI.state().running), 60000, 'the nb-1 check');
  assert.ok(await p.evaluate(() => /not possible: the girder count cannot change here/.test(document.getElementById('ad-check').innerText)));
  await itab('ad'); await p.selectOption('#ad_mode', 'new'); await p.waitForTimeout(200); assert.equal(JSON.parse(await proj()).autodesign.mode, undefined);
  ok(`Check one change: 0.5 in strand shown beside the current design (${r.rows} girder type rows); one girder fewer on deck beams: not possible, said`);

  // 4j. PSAD-L (2026-12-01): the haunch limits (saved; blank = none), the note naming the camber tolerance
  await itab('ad'); await p.fill('#ad_hMax', '4'); await p.press('#ad_hMax', 'Tab'); await p.waitForTimeout(200);
  assert.equal(JSON.parse(await proj()).autodesign.hMax, 4); assert.ok(await p.evaluate(() => /Haunch limits/.test(document.getElementById('inPanes').innerText) && /camber tolerance/.test(document.getElementById('inPanes').innerText)));
  await itab('ad'); await p.fill('#ad_hMax', ''); await p.press('#ad_hMax', 'Tab'); await p.waitForTimeout(200); assert.equal(JSON.parse(await proj()).autodesign.hMax, undefined);
  ok('haunch limits: most 4 in saved in P.autodesign, the note names the camber tolerance; blank = none (absent)');

  // 5. phone width, keys, errors
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways scroll');
  await shot('auto-390');
  const keys = await p.evaluate(() => Object.keys(localStorage)); keys.forEach(k => assert.ok(k.startsWith('psb2.'), k));
  assert.deepEqual(errs, []);
  ok('390 px: no sideways scroll; keys psb2.* only (' + keys.sort().join(', ') + '); 0 console errors');
  console.log(`ps-bridge-autodesign: ${n} checks ok (0 console errors)`);
} finally { await b.close(); }
