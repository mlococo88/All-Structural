#!/usr/bin/env node
// LL & DL Distribution (lldf.html), PCINE-SH (2026-12-10, engineer: the LL & DL app to mimic Prestressed Bridge Design): type sdb with a
// PCI Northeast beam picked adds the closure-joint concrete to DC1 (shared/pcine-deckbeams.js, PCINER-25-DB sheets DB 03 / DB 09). Headless
// Chromium, file://:
//   1. the rows show for type sdb only; the beam list has the 16 DB 03 beams (the box deck beams: lldf-pcibox.mjs); none picked (every saved project): DC1 unchanged;
//   2. 7 SDB48-15 at 61/12 ft, conventional joints, γ_c 0.150 kcf: J = 13.50 in, A_j = 213.5625 in², interior +0.22246 klf, fascia
//      +0.11123 klf (the hand check of Prestressed Bridge Design PCINE-SDB-2); UHPC with the default 0.155 kcf; an entered 0.145 kcf;
//   3. a joint outside the DB 09 width (spacing 5.5 ft: J = 18.5 in > 18) warns; the 4D step and the Report topic are shown;
//   4. saved and restored; a project without the keys restores none; another type: nothing added; no console errors.
//   node tests/smoke/lldf-pcj.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-9) => Math.abs(a - b) <= t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) {
    if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } if (k === 'spans') { state.spans = x; continue; }
    const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x;
    e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const dc1 = () => p.evaluate(() => { const D = window.MD.distribute(readInputs(), window.lldfLast.R.geo); return { dc1: D.rows.map(r => r.dc1), pcj: D.pcj && { w: D.pcj.w, J: D.pcj.joints.map(j => j.J), A: D.pcj.joints.map(j => j.A), wc: D.pcj.wc }, self: D.selfWt }; });
  const vis = () => p.evaluate(() => ['pcjRow1', 'pcjRow2'].map(id => getComputedStyle(document.getElementById(id)).display !== 'none'));
  const S = 61 / 12, o = 47.5 / 24, I = 213.5625 / 144;
  await set({ owner: 'AASHTO', bridgeType: 'a', ts: 0 });
  check((await vis()).every(v => !v), '1. type (a): the closure-joint rows are hidden');
  await set({ bridgeType: 'sdb', spans: [37.5], spacings: Array(6).fill(S), OL: o, OR: o, uwConc: 0.150, ts: 0, sipBf: 0, th: 0, pcjBeam: '', pcjWc: '' });
  const opts = await p.evaluate(() => [...document.getElementById('pcjBeam').options].map(o => o.value).filter(v => /^SDB/.test(v)));
  check((await vis()).every(Boolean) && opts.length === 16 && opts.includes('SDB48-15') && opts.includes('SDB36-21'), `1. type sdb: rows shown, ${opts.length} DB 03 beams`);
  const d0 = await dc1(); check(d0.pcj === null, '1. no beam picked: nothing added');
  await set({ pcjBeam: 'SDB48-15', pcjKind: 'conv' }); let d = await dc1();
  check(d.pcj && d.pcj.J.every(J => near(J, 13.5)) && d.pcj.A.every(A => near(A, 213.5625)), '2. J 13.50 in, A_j 213.5625 in² (DB 09)');
  check(near(d.self, 700 / 144 * 0.150), `2. self-weight for reference ${d.self.toFixed(4)} klf (A 700 in², sheet DB 03; not in DC1)`);
  const inc = d.dc1.map((v, i) => v - d0.dc1[i]);
  check(near(inc[3], I * 0.150, 1e-12) && near(inc[0], I / 2 * 0.150, 1e-12) && near(inc[6], I / 2 * 0.150, 1e-12), `2. interior +${inc[3].toFixed(5)} (0.22246), fascia +${inc[0].toFixed(5)} (0.11123) klf`);
  await set({ pcjKind: 'uhpc' }); d = await dc1(); check(near(d.pcj.wc, 0.155) && near(d.dc1[3] - d0.dc1[3], I * 0.155, 1e-12), '2. UHPC: 0.155 kcf by default');
  await set({ pcjWc: 0.145 }); d = await dc1(); check(near(d.pcj.wc, 0.145) && near(d.dc1[3] - d0.dc1[3], I * 0.145, 1e-12), '2. entered 0.145 kcf');
  await set({ pcjKind: 'conv', pcjWc: '', spacings: [5.5, S, S, S, S, S] });
  const w = await p.evaluate(() => window.lldfLast.R.warnings.map(x => x.msg));
  check(w.some(m => /closure joint B1–B2: 18\.50 in wide/.test(m)) && w.some(m => /closure-joint concrete is added to DC1 \(SDB48-15/.test(m)), '3. the 18.5 in joint warns (DB 09: 13.5–18 in); the dead-load note says it is added');
  const st = await p.evaluate(() => [...document.querySelectorAll('#dlSteps .calcstep .cs-title')].some(e => /PCI Northeast closure joints \(SDB48-15/.test(e.textContent)));
  check(st, '3. the 4D step');
  const rt = await p.evaluate(async () => { const t = [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(e => /Report/i.test(e.textContent)); t.click(); await new Promise(r => setTimeout(r, 2000)); return document.body.innerText; });
  check(/PCI Northeast closure joints \(DC1\)/.test(rt), '3. the Report topic');
  const sv = await p.evaluate(() => { const o = serialize(), a = o.inputs.appurt, saved = [a.pcjBeam, a.pcjKind, a.pcjWc];
    document.getElementById('pcjBeam').value = ''; applyState(JSON.parse(JSON.stringify(o))); const back = document.getElementById('pcjBeam').value;
    const o2 = JSON.parse(JSON.stringify(o)); ['pcjBeam', 'pcjKind', 'pcjWc'].forEach(k => delete o2.inputs.appurt[k]); applyState(o2);
    return { saved, back, old: document.getElementById('pcjBeam').value, kind: document.getElementById('pcjKind').value }; });
  check(sv.saved[0] === 'SDB48-15' && sv.back === 'SDB48-15' && sv.old === '' && sv.kind === 'conv', `4. saved ${sv.saved.join(' / ')}, restored ${sv.back}; an older project restores none`);
  await set({ pcjBeam: 'SDB48-15', bridgeType: 'g' }); d = await dc1(); check(d.pcj === null, '4. type (g): nothing added');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
