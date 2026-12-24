#!/usr/bin/env node
// LL & DL Distribution (lldf.html), PCIBX (2026-12-24): the PCI Northeast box deck beams (BDB, PCINER-25-DB sheet DB 04; type sdb) and spread
// box deck beams (SBDB, sheet DB 05; type bc) of shared/pcine-deckbeams.js. Headless Chromium, file://:
//   1. the beam list: 16 solid + 28 box beams for type sdb, 28 spread boxes for type bc; the rows hidden for the other types; picking a beam
//      sets the depth d and the drawn shape; a beam of the other type is not used and leaves the list;
//   2. 5 BDB48-30 at 5.25 ft, L 60 ft (the hand check of Prestressed Bridge Design, PCINE-BOX (3)): the DB 06 strip, g = 63 / 141.96 = 0.4438;
//      J 15.5 in, A_j 498.5625 in², interior +0.51934 klf, fascia half; self-weight for reference 832 / 144 × 0.150;
//   3. 5 SBDB48-30 at 7 ft, L 70 ft, t_s 0 (PCINE-BOX (4)): types (b)/(c), g_M 0.5267, g_V 0.6855; J 38 in, A_j 323 in², interior +0.33646 klf;
//      UHPC: 38 in is outside 7–12 in; t_s 8 in warns; d not the beam's depth warns;
//   4. Figure 1: the void and the joints; the 4D step, the Report; saved and restored; type bc with none picked: as before; no console errors.
//   node tests/smoke/lldf-pcibox.mjs [--file <file>] [--shots <dir>]
import { openPage, resolveFile } from '../lib.mjs';
const arg = k => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null), shots = arg('--shots');
const SRC = resolveFile(arg('--file') || 'lldf.html', 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-9) => Math.abs(a - b) <= t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1400, vh: 1000 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) {
    if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } if (k === 'spans') { state.spans = x; continue; }
    const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x;
    e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const get = () => p.evaluate(() => { const L = window.lldfLast, D = window.MD.distribute(readInputs(), L.R.geo), g = document.getElementById('fig-xsec'); return { m: L.R.members.map(m => ({ gM: m.gM, gV: m.gV, method: m.method })), w: L.R.warnings.map(x => x.msg),
    dc1: D.rows.map(r => r.dc1), selfWt: D.selfWt, pcj: D.pcj && { J: D.pcj.joints.map(j => j.J), A: D.pcj.joints.map(j => j.A), w: D.pcj.w }, d: document.getElementById('depth').value, shape: document.getElementById('beamShape').value,
    joints: g.querySelectorAll('.xs-joint').length, jh: [...g.querySelectorAll('.xs-joint')].map(e => +e.getAttribute('height')), bh: g.querySelector('.xs-beam').getBBox().height, beams: [...g.querySelectorAll('.xs-beam')].map(e => e.querySelectorAll('path').length), pick: document.getElementById('pcjBeam').value }; });
  const list = () => p.evaluate(() => ({ on: getComputedStyle(document.getElementById('pcjRow1')).display !== 'none', o: [...document.querySelectorAll('#pcjBeam optgroup')].filter(g => !g.hidden && !g.disabled).flatMap(g => [...g.children].map(o => o.value)) }));
  const step = () => p.evaluate(() => [...document.querySelectorAll('#dlSteps .calcstep')].filter(e => /PCI Northeast closure joints/.test(e.textContent)).map(e => e.textContent).join(' '));
  const report = async () => { await p.evaluate(() => document.querySelector('#lxOutTabs .lx-tab[data-k="report"]').click()); await p.waitForSelector('.rp-doc svg'); await p.waitForTimeout(1200); return p.evaluate(() => document.querySelector('.rp-doc').textContent); };
  const shot = async n => { if (shots) await (await p.$('#fig-xsec')).screenshot({ path: `${shots}/${n}.png` }); };
  const base = { owner: 'AASHTO', ts: 0, uwConc: 0.150, sipBf: 0, sipPsf: 0, th: 0, skew: 0, skewV: 0, pcjBeam: '', pcjKind: 'conv', pcjWc: '' };

  await set({ ...base, bridgeType: 'g' }); check(!(await list()).on, '1. type (g): the rows are hidden');
  await set({ bridgeType: 'sdb', spans: [60], spacings: Array(4).fill(5.25), OL: 3, OR: 3, depth: 21 }); let l = await list();
  check(l.on && l.o.length === 44 && l.o.includes('SDB48-15') && l.o.includes('BDB36-42') && !l.o.some(x => /^SBDB/.test(x)), `1. type sdb: ${l.o.length} beams, solid and box`);
  const s0 = await get(); check(s0.pcj === null && s0.joints === 0, '1. none picked: nothing added, no joints drawn');
  await set({ pcjBeam: 'BDB48-30' }); let r = await get();
  check(r.d === '30' && r.shape === 'box', `1. the pick sets d ${r.d} in and the shape ${r.shape}`);
  // W = 4 × 5.25 + 6 = 27 ft: E_2 = min(84 + 1.44 √(60 × 27) = 141.96, 12 W / N_L) in; g = 63 / 141.96 = 0.4438
  const E2 = 84 + 1.44 * Math.sqrt(60 * 27); check([1, 2, 3].every(i => near(r.m[i].gM, 63 / E2) && near(r.m[i].gV, 63 / E2) && r.m[i].method === 'PCI DB 06 strip'), `2. interior g ${r.m[2].gM.toFixed(4)} (0.4438) by the DB 06 strip`);
  check(r.m.every((m, i) => near(m.gM, s0.m[i].gM)), '2. the same factors as before the pick');
  // J = 63 − 47.5 = 15.5 in; A_j = 15.5 (30) + 2 (0.75)(30 − 7.625) = 498.5625 in²; 498.5625 / 144 × 0.150 = 0.51934 klf
  check(r.pcj.J.every(J => near(J, 15.5)) && r.pcj.A.every(A => near(A, 498.5625)), `2. J ${r.pcj.J[0]} in, A_j ${r.pcj.A[0]} in²`);
  check(near(r.dc1[2] - s0.dc1[2], 498.5625 / 144 * 0.150) && near(r.dc1[0] - s0.dc1[0], 498.5625 / 288 * 0.150), `2. DC1 interior +${(r.dc1[2] - s0.dc1[2]).toFixed(5)}, fascia +${(r.dc1[0] - s0.dc1[0]).toFixed(5)} klf`);
  check(near(r.selfWt, 832 / 144 * 0.150), `2. self-weight for reference ${r.selfWt.toFixed(4)} klf (A 832 in²)`);
  check(r.joints === 4 && r.beams.every(n => n === 2), `4. Figure 1: ${r.joints} joints, each box with its void`); await shot('bdb');
  check(r.w.some(m => /BDB48-30/.test(m) && /added to DC1/.test(m)) && !r.w.some(m => /closure joint B/.test(m)), '2. the dead-load note; no joint-width warning at 15.5 in');
  check(/PCI sheet DB 04/.test(await step()), '4. the 4D step cites sheet DB 04');
  await set({ spacings: [6, 5.25, 5.25, 5.25] }); r = await get(); check(r.w.some(m => /closure joint B1–B2: 24\.50 in wide/.test(m) && /13\.50–18\.00 in/.test(m)), '2. a 24.5 in joint warns');

  await set({ bridgeType: 'bc' }); l = await list(); r = await get();
  check(l.on && l.o.length === 28 && l.o.every(x => /^SBDB/.test(x)) && r.pick === '' && r.pcj === null, `1. type (b/c): ${l.o.length} spread boxes; the BDB picked before is not used`);
  await set({ spans: [70], spacings: Array(4).fill(7), OL: 3, OR: 3, depth: 30 }); const b0 = await get(); check(b0.pcj === null && b0.joints === 0 && !b0.w.some(m => /PCI Northeast/.test(m)), '4. type (b/c), none picked: nothing added, no note');
  await set({ depth: 42, pcjBeam: 'SBDB48-30' }); r = await get();
  const L = 70, sd = 7 * 30, m1 = (7 / 3) ** 0.35 * (sd / (12 * L * L)) ** 0.25, m2 = (7 / 6.3) ** 0.6 * (sd / (12 * L * L)) ** 0.125, v1 = (7 / 10) ** 0.6 * (30 / (12 * L)) ** 0.1, v2 = (7 / 7.4) ** 0.8 * (30 / (12 * L)) ** 0.1;
  check(r.d === '30' && near(r.m[2].gM, Math.max(m1, m2)) && near(r.m[2].gV, Math.max(v1, v2)) && near(r.m[2].gM, 0.5267, 1e-4) && near(r.m[2].gV, 0.6855, 1e-4), `3. d ${r.d} in; interior g_M ${r.m[2].gM.toFixed(4)} (0.5267), g_V ${r.m[2].gV.toFixed(4)} (0.6855)`);
  // J = 84 − (47.5 − 1.5) = 38 in; A_j = 8.5 (38) = 323 in²; 323 / 144 × 0.150 = 0.33646 klf
  check(r.pcj.J.every(J => near(J, 38)) && r.pcj.A.every(A => near(A, 323)) && near(r.dc1[2] - b0.dc1[2], 323 / 144 * 0.150) && near(r.dc1[4] - b0.dc1[4], 323 / 288 * 0.150), `3. J 38 in, A_j 323 in², interior +${(r.dc1[2] - b0.dc1[2]).toFixed(5)} klf`);
  check(near(r.selfWt, 854 / 144 * 0.150) && r.w.some(m => /8½ in top flange and the closure concrete between them are the deck/.test(m)) && !r.w.some(m => /closure joint B|Slab thickness t_s/.test(m)), '3. the spread box note; no warning at 38 in and t_s 0');
  check(r.joints === 4 && r.beams.every(n => n === 2) && r.jh.every(h => near(h / r.bh, 8.5 / 30, 0.01)), '4. Figure 1: the joints 8½ in deep, the voids'); await shot('sbdb');
  const st = await step(); check(/8\.5/.test(st) && /DB 05/.test(st) && /13\.50 in or more/.test(st), '4. the 4D step');
  const rt = await report(); check(/PCI Northeast closure joints \(DC1\)/.test(rt) && /SBDB48-30: b 47\.5 in, h 30 in/.test(rt) && /PCINER-25-DB, 1st Ed\./.test(rt) && /J = 12 S − \(b − 1\.5 in\) wide and 8½ in deep/.test(rt) && /SBDB48-30, A = 854 in²/.test(rt) && !/undefined|NaN/.test(rt), '4. the Report: inputs, the joint topic, the notes, the reference');
  await set({ pcjKind: 'uhpc' }); r = await get(); check(r.w.some(m => /closure joint B2–B3: 38\.00 in wide/.test(m) && /7\.00–12\.00 in/.test(m)), '3. UHPC: 38 in is outside 7–12 in');
  await set({ pcjKind: 'conv', ts: 8 }); r = await get(); check(r.w.some(m => /Slab thickness t_s = 8 in/.test(m) && /own 8½ in top flange/.test(m)), '3. t_s 8 in warns: the flange is the deck');
  await set({ ts: 0, depth: 33 }); r = await get(); check(r.w.some(m => /Beam depth d = 33\.00 in is not the 30\.00 in/.test(m)), '3. d 33 in warns');
  const sv = await p.evaluate(() => { const o = JSON.parse(JSON.stringify(serialize())), e = document.getElementById('pcjBeam'); e.value = ''; applyState(o); const back = e.value; delete o.inputs.appurt.pcjBeam; applyState(o); return { back, d: document.getElementById('depth').value, none: e.value }; });
  check(sv.back === 'SBDB48-30' && sv.d === '33' && sv.none === '', `4. saved and restored (${sv.back}, the d entered kept); a project without the key: none`);
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
