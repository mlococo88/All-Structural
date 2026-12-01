#!/usr/bin/env node
// LL & DL Distribution (lldf.html): LLNM (2026-12-01, engineer: "completely disconnect it from the other MCT app (remove the lock input
// feature)"). Headless Chromium, file://:
//   1. migration: a calculation autosaved while this browser had the psSection, geometry, lldf and dlLoads locks on (bridgeSuite.v1.locks)
//      and a psSection payload with other values opens with its OWN saved I / A / e_g / n (before: the lock overwrote them from psSection),
//      the fields are editable (no read-only "driven" field), the one-time note names the locks, OK hides it for good (lldf_lockRetiredNote_v1),
//      and bridgeSuite.v1.locks is left byte for byte as it was;
//   2. no lock UI: no "↩ MCT" button, no padlock beside Send DFs / Send DL, no "Hand-off locks" drawer, no Lock on the prefill banner;
//      a recalculation does not publish (no auto-send);
//   3. the section-properties pull from the old PS-Beam app is gone: no strip on the section rows, a psSection payload is never applied,
//      no "PS ↗" link and no text naming PS-Beam or ST-Girder on the page;
//   4. lldfGeom from the MCT Generator is refused (not offered, Pull explains, the Hand-offs card says why) and the stored key is unchanged;
//      a Bridge Geometry payload is still offered by the banner and applied on a click;
//   5. Send DFs / Send DL still publish bridgeSuite.v1.lldf / .dlLoads on a click; no console errors.
//   node tests/smoke/lldf-nomct.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) { if (!av[i].startsWith('--')) continue; const k = av[i].slice(2); args[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true; }
const TOOL = 'lldf.html';
const SRC = resolveFile(args.file || TOOL, TOOL);
let failures = 0, checks = 0;
const check = (ok, msg) => { checks++; if (!ok) { failures++; console.log('  FAIL ' + msg); } else console.log('  ok   ' + msg); };
const t0 = Date.now();

const LOCKS = JSON.stringify({ schemaVersion: 1, updatedAt: '2026-11-30T10:00:00.000Z', channels: {
  psSection: { locked: true, by: 'lldf', at: '2026-11-30T10:00:00.000Z' }, geometry: { locked: true, by: 'lldf', at: '2026-11-30T10:00:00.000Z' },
  lldf: { locked: true, by: 'lldf', at: '2026-11-30T10:00:00.000Z' }, dlLoads: { locked: true, by: 'lldf', at: '2026-11-30T10:00:00.000Z' } } });
const PSSEC = JSON.stringify({ _schema: 'bridge-ps-section', schemaVersion: 1, producer: 'PS-Beam', producedAt: '2026-11-30T09:00:00.000Z',
  Ic: 1234567, Ag: 767, eg: 41.4, n: 1.31, boxB: 48, J: 300000 });
const MCTGEO = JSON.stringify({ _schema: 'bridge-lldf-geometry', schemaVersion: 1, producer: 'MCT Generator', producedAt: '2026-11-30T11:00:00.000Z',
  project: 'MCT job', units: { spans: 'ft', spacings: 'ft', skew: 'deg' }, Nb: 4, de: null, inputs: { spans: [77], spacings: [8, 8, 8], skew: 12 } });
const BGGEO = JSON.stringify({ _schema: 'bridge-lldf-geometry', schemaVersion: 1, producer: 'Bridge Geometry', producerFile: 'Bridge Geometry.html', producedAt: '2026-11-30T12:00:00.000Z',
  project: { name: 'BG job', bridgeId: '' }, units: { spans: 'ft', spacings: 'ft', skew: 'deg', OL: 'ft', OR: 'ft' }, Nb: 4, de: null,
  inputs: { spans: [88], spacings: [9, 9, 9], skew: 0, OL: 3, OR: 3 }, notes: ['test'] });

// a saved calculation: the page's own serialize() format with I / A / e_g / n of its own
async function savedState() {
  const { b, p } = await openPage(SRC.file, { vw: 1280, vh: 900 });
  try {
    await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(800);
    return await p.evaluate(() => { const o = serialize(false); delete o.inputs.kg; Object.assign(o.inputs, { I: 222222, A: 700, eg: 33.3, n: 1.25 }); return JSON.stringify(o);   // a project saved before 2026-12-01 (no K_g basis: entered) });
  } finally { await b.close(); }
}

const snap = await savedState();
{
  const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900, ls: { lldf_autosave_v1: snap, 'bridgeSuite.v1.locks': LOCKS, 'bridgeSuite.v1.psSection': PSSEC, 'bridgeSuite.v1.lldfGeom': MCTGEO } });
  try {
    await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1500);
    const s = await p.evaluate(() => ({ I: $('I').value, A: $('A').value, eg: $('eg').value, n: $('n').value,
      ro: ['I', 'A', 'eg', 'n', 'ts', 'depth', 'skew', 'skewV'].filter(id => $(id).readOnly || $(id).classList.contains('bl-driven')),
      note: (document.getElementById('lldfLockNote') || {}).textContent || '', locks: localStorage.getItem('bridgeSuite.v1.locks'),
      mct: !!document.getElementById('mctBackBtn'), drawer: !!document.querySelector('.bl-drawer, .bl-fab, [class*="bl-drw"]'),
      pad: document.querySelectorAll('#lxProjXfer .xlink, #lxProjXfer [class*="bl-lock"], #lxProjXfer .xlk').length,
      banner: [...document.querySelectorAll('button')].some(x => /Prefill from MCT/.test(x.textContent)),
      pull: $('bxGeomPull').textContent, ho: $('lxHoGeom').textContent, geo: localStorage.getItem('bridgeSuite.v1.lldfGeom'),
      strip: (document.getElementById('sectRow_geomstrip') || {}).textContent || '' }));
    check(s.I === '222222' && s.A === '700' && s.eg === '33.3' && s.n === '1.25', `1. saved I / A / e_g / n kept as entered with the psSection lock on before (${s.I} / ${s.A} / ${s.eg} / ${s.n})`);
    check(!s.ro.length, `1. no read-only lock-driven field (${s.ro.join(', ') || 'none'})`);
    check(/locks are retired/.test(s.note) && /section properties/.test(s.note) && /girder layout/.test(s.note), '1. one-time note names the locks');
    check(s.locks === LOCKS, '1. bridgeSuite.v1.locks left unchanged');
    check(!s.mct && !s.drawer && s.pad === 0, `2. no ↩ MCT button (${s.mct}), no drawer (${s.drawer}), no padlocks (${s.pad})`);
    check(!s.banner && !/MCT/.test(s.pull) && /MCT Generator/.test(s.ho) && /no longer connected/.test(s.ho), `4. MCT geometry not offered; Hand-offs card says why ("${s.ho.slice(0, 120)}")`);
    check(s.geo === MCTGEO, '4. the stored lldfGeom key is unchanged');
    check(!s.strip, '3. no section strip');
    const txt = await p.evaluate(() => ({ t: document.body.innerText, ps: !!document.getElementById('openPSBtn') }));
    check(!/PS-Beam|ST-Girder|PS ↗/.test(txt.t) && !txt.ps, '3. no PS ↗ link and no PS-Beam / ST-Girder text on the page');
    // 2. no auto-send on recalculation
    await p.evaluate(() => { localStorage.removeItem('bridgeSuite.v1.lldf'); localStorage.removeItem('bridgeSuite.v1.dlLoads'); $('ts').value = '8.5'; $('ts').dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(1200);
    check(await p.evaluate(() => localStorage.getItem('bridgeSuite.v1.lldf') == null && localStorage.getItem('bridgeSuite.v1.dlLoads') == null), '2. a recalculation publishes nothing');
    // 1. OK hides the note for good
    await p.evaluate(() => [...document.querySelectorAll('#lldfLockNote button')][0].click());
    check(await p.evaluate(() => !document.getElementById('lldfLockNote') && !!localStorage.getItem('lldf_lockRetiredNote_v1')), '1. OK hides the note and records it');
    // 3. a new psSection payload is not applied
    await p.evaluate(sec => { localStorage.setItem('bridgeSuite.v1.psSection', sec.replace('1234567', '7654321')); window.dispatchEvent(new StorageEvent('storage', { key: 'bridgeSuite.v1.psSection' })); run(); }, PSSEC);
    await p.waitForTimeout(500);
    check(await p.evaluate(() => $('I').value === '222222' && !document.getElementById('sectRow_geomstrip')), '3. a psSection payload is not applied and no strip appears');
    // 4. Pull explains the refusal
    const nd = (await p.evaluate(() => { const d = []; const o = window.alert; window.alert = m => d.push(m); $('bxGeomPull').click(); window.alert = o; return d; }));
    check(nd.length === 1 && /MCT Generator is no longer connected/.test(nd[0]), `4. Pull refuses the MCT payload (${(nd[0] || '').slice(0, 100)})`);
    // 5. click sends
    await p.evaluate(() => { $('sendDFBtn').click(); $('sendDLBtn').click(); }); await p.waitForTimeout(400);
    check(await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('bridgeSuite.v1.lldf') || 'null'), d = JSON.parse(localStorage.getItem('bridgeSuite.v1.dlLoads') || 'null');
      return !!(a && a._schema === 'bridge-lldf-factors' && d && d._schema === 'bridge-dl-loads'); }), '5. Send DFs / Send DL publish on a click');
    // 4. Bridge Geometry still offered and applied on a click
    await p.evaluate(g => { localStorage.setItem('bridgeSuite.v1.lldfGeom', g); $('bxGeomPull').click(); }, BGGEO); await p.waitForTimeout(400);
    const bg = await p.evaluate(() => { const y = [...document.querySelectorAll('button')].find(x => /Prefill from Bridge Geometry/.test(x.textContent));
      const lock = [...document.querySelectorAll('button')].some(x => /Lock$/.test(x.textContent.trim())); if (y) y.click(); return { y: !!y, lock }; });
    await p.waitForTimeout(600);
    const sp = await p.evaluate(() => state.spans.join('/') + ' ' + state.spacings.join('/'));
    check(bg.y && !bg.lock && sp === '88 9/9/9', `4. Bridge Geometry banner (no Lock button) applies on a click (${sp})`);
    check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } finally { await b.close(); }
}
// 1. the note shows once only
{
  const { b, p } = await openPage(SRC.file, { vw: 1280, vh: 900, ls: { 'bridgeSuite.v1.locks': LOCKS, lldf_lockRetiredNote_v1: '2026-12-01T00:00:00.000Z' } });
  try { await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(800);
    check(await p.evaluate(() => !document.getElementById('lldfLockNote')), '1. the note is not shown again once acknowledged');
  } finally { await b.close(); }
}
console.log(failures ? `FAIL: ${failures} of ${checks} check(s) failed` : `PASS (${checks} checks)`, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(failures ? 1 : 0);
