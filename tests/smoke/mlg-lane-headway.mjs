#!/usr/bin/env node
// Moving Load Generator.html, MLHX (2026-12-22): headway of the two lane-type legal trucks (Legal-Lane preset; AASHTO MBE 4th Ed. Fig. D6A-5).
//   1. new project: the HL-93 preset keeps "minimum headway and more"; picking Legal-Lane sets "exactly the minimum headway" (30 ft), no note;
//   2. a project saved before the choice existed (its fields without mHx / mHxLane) opens with "and more", the note shown, the results of before,
//      also in the multi-vehicle report's Legal-Lane; choosing "exactly" there changes the result and hides the note; the choice is saved;
//   3. the results are those of tests/engine/mlg-lane-headway.test.mjs (two 150 ft spans, IM 33 %, per lane).
//   node tests/smoke/mlg-lane-headway.mjs [--file "Moving Load Generator.html"]
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
const i = process.argv.indexOf('--file'), FILE = path.resolve(i > 0 ? process.argv[i + 1] : path.join(REPO, 'Moving Load Generator.html'));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const state = p => p.evaluate(() => { run(); const R = RES, i = R.effs.findIndex(e => e.t === 'M' && Math.abs(e.x - R.m.spans[0]) < 1e-6), r = R.res[i];
  return { hx: $('mHx').value, lane: $('mHxLane').value, note: !$('mHxNote').classList.contains('hidden'), M: r.min, lab: r.minG.lab, info: $('vehInfo').textContent, rep: modelFor('Legal-Lane').mHmax, hl: modelFor('HL93-Truck').mHmax, mh: R.m.mHmax }; });
const pick = async (p, id, v) => { await p.evaluate(([id, v]) => { const e = $(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await p.waitForTimeout(700); };
const F = await openPage(FILE, { vw: 1440, vh: 1000 }); let snap;
try {
  const p = F.p; await p.waitForFunction(() => typeof RES !== 'undefined' && RES, null, { timeout: 60000 });
  let s = await state(p); assert.equal(s.hx, 'range'); assert.equal(s.mh, undefined); assert.equal(s.note, false); assert.equal(s.hl, 0); assert.match(s.info, /headway ≥ 50'/); ok('new project, HL-93: 50 ft and more, as before');
  await pick(p, 'L0', '150'); await pick(p, 'L1', '150'); await pick(p, 'preset', 'Legal-Lane'); s = await state(p);
  assert.deepEqual([s.hx, s.lane, s.note, s.mh, s.rep], ['fix', 'fix', false, 30, 30]); near(s.M, -2430.22, 1.5, 'exactly 30 ft'); assert.match(s.lab, /H=30$/); assert.match(s.info, /headway = 30'/);
  ok(`Legal-Lane picked: exactly 30 ft, pier moment ${s.M.toFixed(1)} kip-ft`);
  await pick(p, 'mHx', 'range'); s = await state(p); assert.deepEqual([s.lane, s.note, s.rep], ['range', true, 0]); near(s.M, -2701.7, 1.5, '30 ft and more'); assert.match(s.info, /headway ≥ 30'/);
  ok(`30 ft and more: ${s.M.toFixed(1)} kip-ft (${s.lab}), the note shown`);
  snap = await p.evaluate(() => mlgSnapshot()); assert.deepEqual(F.errs, []);
} finally { await F.b.close(); }
assert.equal(snap.fields.mHx, 'range'); delete snap.fields.mHx; delete snap.fields.mHxLane;   // as saved before 2026-12-22
const G = await openPage(FILE, { vw: 1440, vh: 1000, ls: { 'movingLoadGen.autosave.v1': JSON.stringify(snap) } });
try {
  const p = G.p; await p.waitForFunction(() => typeof RES !== 'undefined' && RES, null, { timeout: 60000 });
  let s = await state(p); assert.deepEqual([s.hx, s.lane, s.note, s.mh, s.rep], ['range', 'range', true, undefined, 0]); near(s.M, -2701.7, 1.5, 'old project'); ok('project saved without the choice: 30 ft and more, same result, note shown; the report list too');
  await p.evaluate(() => { const b = [...document.querySelectorAll('#mlgOutTabs button')].find(x => x.dataset.ot === 'rpt'); b.click(); }); await p.waitForTimeout(1200);
  const doc = () => p.evaluate(() => JSON.stringify(window.__mlrForTest().doc)); assert.match(await doc(), /every headway of 30 ft and more, where MBE 4th Ed\. Fig\. D6A-5 draws exactly 30 ft/);
  await pick(p, 'mHx', 'fix'); s = await state(p); assert.deepEqual([s.lane, s.note], ['fix', false]); near(s.M, -2430.22, 1.5, 'changed to exactly');
  await p.waitForTimeout(1500); assert.match(await doc(), /the trucks exactly 30 ft apart \(MBE 4th Ed\. Fig\. D6A-5\)/); assert.match(await doc(), /one headway, 30 ft/);
  const f = await p.evaluate(() => JSON.parse(localStorage.getItem('movingLoadGen.autosave.v1')).fields); assert.deepEqual([f.mHx, f.mHxLane], ['fix', 'fix']); ok('"exactly" chosen on it: 30 ft, note gone, saved; the Report tab states the rule');
  assert.deepEqual(G.errs, []); console.log(`${n} checks passed`);
} finally { await G.b.close(); }
