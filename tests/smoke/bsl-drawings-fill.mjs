#!/usr/bin/env node
// Bridge Substructure Loading: section fills on the Drawings tab (SLFIL, 2026-12-13; pending item from the steel-bridge chat's drawing
// upgrades (4), Steel Bridge SFIL / Bridge Geometry BGFL). Display and export only.
//   1. Off: the sheets of the default project and the abutment / earth project are those of --ref (default origin/main) with the fills Off
//      (a REF before SLFIL has none), entity for entity,
//      on paper D and B.
//   2. Color / Hatch / Color + hatch: every entity that is not a fill is as in Off (no label moved); the fills are background entities on
//      S-DECK-FILL (SOLID) and S-DECK-HATCH (CIRCLE dots, closed POLYLINE triangles) only, only on the unit elevation, load diagram and
//      lane arrangement sheets (none on the index, plan, elevation along CL bridge or the tables), each fill inside the deck / barrier
//      outlines of its sheet; Color has no stipple, Hatch no colour; the DXF passes SharedDxf.validate in every mode.
//   3. The tab (1440 and 390 px): the "Section fills" select (default Color), a change redraws the sheets and writes subloads_dwgFill_v1
//      (removed again for Color), the project unchanged, no sideways scroll, 0 console errors.
//   node tests/smoke/bsl-drawings-fill.mjs [--ref <git ref> | --no-ref]
import assert from 'assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'Bridge Substructure Loading.html');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REF = process.argv.includes('--no-ref') ? null : (arg('--ref') || 'origin/main');
let fails = 0;
const ok = async (m, f) => { try { await f(); console.log('  ok   ' + m); } catch (e) { fails++; console.log('  FAIL ' + m + ': ' + String(e && e.message).slice(0, 600)); } };
const ready = p => p.waitForFunction(() => typeof MODEL !== 'undefined' && MODEL && MODEL.G && typeof sldwBuild === 'function');

/* two projects: the default, and a single span with Coulomb backfill (the earth load diagram); built on the page */
const PROJ = async () => {
  const out = [], sleep = ms => new Promise(r => setTimeout(r, ms)), snap = async name => { recompute(); await sleep(30); out.push({ name, j: JSON.parse(JSON.stringify(P)) }); };
  P = defP(); syncSupports(); await snap('default');
  P = defP(); P.br.spans = [120]; syncSupports(); recompute();
  { const u = P.units[0]; fillEarth(u); Object.assign(u.earth, { method: 'coulomb', delta: 20, phi: 34, beta: 5, gamma: 0.125, hw: 3, asOn: 'yes', asW: '', asL: 25, asT: 15, asPct: 50, asLL: 'yes', esQ: 0.1 }); fillEarth(P.units[1]); }
  await snap('abut-earth');
  return out;
};
/* the sheets of project j on paper, in fill mode m (null: the key absent) */
const SHEETS = async ([j, paper, m]) => {
  try { if (m) localStorage.setItem('subloads_dwgFill_v1', m); else localStorage.removeItem('subloads_dwgFill_v1'); } catch (e) { }
  openProject(JSON.parse(JSON.stringify(j)), 'probe'); await new Promise(z => setTimeout(z, 200));
  const B = sldwBuild(paper), t = B.D.toDXF({ ltscale: 1 }), v = SharedDxf.validate(t);
  try { localStorage.removeItem('subloads_dwgFill_v1'); } catch (e) { }
  return { valid: v.ok, errors: v.errors.slice(0, 3), sheets: B.S.map(s => ({ id: s.id, kind: s.kind, N: s.N, E: B.D.E.slice(s.i0, s.i1) })) };
};
const strip = E => JSON.stringify(E.filter(e => !e.bg).map(e => { const o = Object.assign({}, e); delete o.bg; return o; }));
const inBox = (p, b) => p[0] >= b[0] - 1e-6 && p[0] <= b[2] + 1e-6 && p[1] >= b[1] - 1e-6 && p[1] <= b[3] + 1e-6;

const o = await openPage(FILE), p = o.p; await ready(p);
const projs = await p.evaluate(PROJ);
const cur = {};
for (const q of projs) for (const paper of ['D', 'B']) for (const m of ['off', null, 'hatch', 'both']) cur[`${q.name}|${paper}|${m}`] = await p.evaluate(SHEETS, [q.j, paper, m]);
await o.b.close();

console.log('1. Off: the sheets as before, entity for entity');
if (REF) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bsl-fill-ref-'));
  execSync(`git -C "${REPO}" archive ${REF} "Bridge Substructure Loading.html" shared | tar -x -C "${dir}"`);
  const r = await openPage(path.join(dir, 'Bridge Substructure Loading.html')), rp = r.p; await ready(rp);
  for (const q of projs) for (const paper of ['D', 'B']) {
    const a = await rp.evaluate(SHEETS, [q.j, paper, 'off']), b = cur[`${q.name}|${paper}|off`];   // like for like: REF with the fills Off too (a REF before SLFIL ignores the key)
    await ok(`${q.name}, paper ${paper}: Off gives the ${a.sheets.length} sheets of ${REF}, entity for entity`, () => {
      assert.deepEqual(b.sheets.map(s => s.id), a.sheets.map(s => s.id));
      a.sheets.forEach((s, i) => { assert.equal(b.sheets[i].N, s.N, s.id + ' scale'); assert.equal(JSON.stringify(b.sheets[i].E), JSON.stringify(s.E), s.id); }); });
  }
  await r.b.close(); fs.rmSync(dir, { recursive: true, force: true });
} else console.log('  (skipped: --no-ref)');

console.log('2. Color, Hatch, Color + hatch');
for (const q of projs) for (const paper of ['D', 'B']) {
  const off = cur[`${q.name}|${paper}|off`];
  for (const m of [null, 'hatch', 'both']) {
    const r = cur[`${q.name}|${paper}|${m}`], name = m || 'color (default)', bad = [];
    let nF = 0, nH = 0;
    r.sheets.forEach((s, i) => {
      const s0 = off.sheets[i]; if (!s0 || s0.id !== s.id) { bad.push(`sheet ${i} ${s.id} vs ${s0 && s0.id}`); return; }
      if (s.N !== s0.N) bad.push(`${s.id}: scale ${s.N} vs ${s0.N}`);
      if (strip(s.E) !== strip(s0.E)) bad.push(`${s.id}: a non-fill entity differs from Off`);
      const bg = s.E.filter(e => e.bg), cut = ['unit', 'loads', 'll'].includes(s.kind);
      if (!cut && bg.length) bad.push(`${s.id} (${s.kind}): ${bg.length} fill entities on a sheet that is not cut`);
      if (cut && !bg.length) bad.push(`${s.id}: no fill`);
      const boxes = s.E.filter(e => !e.bg && e.t === 'PL' && e.closed && e.l === 'S-DECK').map(e => { const xs = e.pts.map(p => p[0]), ys = e.pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
      bg.forEach(e => {
        if (e.l === 'S-DECK-FILL') { nF++; if (e.t !== 'SOLID') bad.push(`${s.id}: ${e.t} on S-DECK-FILL`); }
        else if (e.l === 'S-DECK-HATCH') { nH++; if (!(e.t === 'CIRCLE' || (e.t === 'PL' && e.closed && e.pts.length === 3))) bad.push(`${s.id}: ${e.t} on S-DECK-HATCH`); }
        else bad.push(`${s.id}: a fill on ${e.l}`);
        if (!e.pts.every(pt => boxes.some(b => inBox(pt, b)))) bad.push(`${s.id}: a fill outside the deck and barrier outlines`); });
    });
    await ok(`${q.name}, paper ${paper}, ${name}: ${nF} colour SOLIDs, ${nH} stipple entities, only on the cut sheets, inside the deck and barriers; everything else as Off; DXF valid`, () => {
      assert.ok(r.valid, r.errors.join('; ')); assert.deepEqual(bad.slice(0, 8), []);
      if (m === 'hatch') assert.ok(nF === 0 && nH > 0); else if (m === 'both') assert.ok(nF > 0 && nH > 0); else assert.ok(nF > 0 && nH === 0); });
  }
}

console.log('3. The tab');
for (const vw of [1440, 390]) {
  const o2 = await openPage(FILE, { vw, vh: 900 }), q = o2.p; await ready(q); await q.waitForTimeout(300);
  const P0 = await q.evaluate(() => JSON.stringify(Object.assign({}, P, { ui: undefined })));
  await q.click('#tab-bar .tab-btn[data-tab="drawings"]'); await q.waitForSelector('#tab-drawings .sldw-box svg', { timeout: 30000 });
  const a = await q.evaluate(() => ({ sel: document.getElementById('sldwFill').value, opts: [...document.querySelectorAll('#sldwFill option')].map(x => x.value), k: localStorage.getItem('subloads_dwgFill_v1'),
    n: SLDW.B.D.E.filter(e => e.bg).length, note: document.querySelector('#tab-drawings .slNL').textContent }));
  await ok(`${vw} px: "Section fills" Color by default (${a.n} fill entities), the key not written, the note`, () => {
    assert.equal(a.sel, 'color'); assert.deepEqual(a.opts, ['off', 'color', 'hatch', 'both']); assert.equal(a.k, null); assert.ok(a.n > 0); assert.match(a.note, /Section fills:/); });
  await q.selectOption('#sldwFill', 'hatch'); await q.waitForSelector('#tab-drawings .sldw-box svg');
  const b = await q.evaluate(() => ({ sel: document.getElementById('sldwFill').value, k: localStorage.getItem('subloads_dwgFill_v1'), h: SLDW.B.D.E.filter(e => e.l === 'S-DECK-HATCH').length, c: SLDW.B.D.E.filter(e => e.l === 'S-DECK-FILL').length }));
  await ok(`${vw} px: Hatch redraws the sheets stippled (${b.h} entities, no colour) and writes subloads_dwgFill_v1 = hatch`, () => assert.ok(b.sel === 'hatch' && b.k === 'hatch' && b.h > 0 && b.c === 0, JSON.stringify(b)));
  await q.selectOption('#sldwFill', 'off'); await q.waitForSelector('#tab-drawings .sldw-box svg');
  const c = await q.evaluate(() => ({ k: localStorage.getItem('subloads_dwgFill_v1'), n: SLDW.B.D.E.filter(e => e.bg).length }));
  await ok(`${vw} px: Off: no fill entity, key = off`, () => assert.ok(c.k === 'off' && c.n === 0, JSON.stringify(c)));
  await q.selectOption('#sldwFill', 'color'); await q.waitForSelector('#tab-drawings .sldw-box svg');
  const d = await q.evaluate(() => ({ k: localStorage.getItem('subloads_dwgFill_v1'), P1: JSON.stringify(Object.assign({}, P, { ui: undefined })), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  await ok(`${vw} px: Color removes the key; the project unchanged; no sideways scroll (${d.sw} <= ${d.cw})`, () => { assert.equal(d.k, null); assert.equal(d.P1, P0); assert.ok(d.sw <= d.cw); });
  await ok(`${vw} px: console errors: 0`, () => assert.deepEqual(o2.errs, []));
  await o2.b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
