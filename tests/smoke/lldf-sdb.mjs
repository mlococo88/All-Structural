#!/usr/bin/env node
// LL & DL Distribution (lldf.html), PCINE-SDB (2026-12-10): cross-section type "PCI Northeast solid / box deck beams" (sdb), live-load
// distribution per PCI Northeast PCINER-25-DB (issued 12/15/2025) sheet DB 06 (shared/lldf.js sdbDF). Headless Chromium, file://:
//   1. the type is offered; picking it draws solid deck beams; 7 beams at 61 in (47.5 in beams, 13.5 in joints), L = 37.5 ft, o = 47.5/24 ft:
//      every beam's method "PCI DB 06 strip"; interior g = 12 S / E2 by hand from the page's own geometry (W, N_L, E2 by Eqs. 4.6.2.3-1/-2),
//      fascia g = 12 X / E (X = o - r + S/2); g_V = g_M; fatigue = 12 S / E1 / 1.2;
//   2. the notes: the DB 06 info note, the dead-load note, the basis items on the LL worked steps tab (no skew factor); no 25 % spacing flag;
//   3. LL worked steps tab: the X step for the fascia beam, the spacing step for an interior beam; Report §4 has the X topic;
//   4. saved and restored as type sdb; skew 50° warns against PCI's 45°; no console errors.
//   node tests/smoke/lldf-sdb.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-9) => Math.abs(a - b) <= t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) {
    if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; }
    if (k === 'spans') { state.spans = x; continue; }
    const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x;
    e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const get = () => p.evaluate(() => { const L = window.lldfLast; return { p: L.p, geo: L.R.geo, m: L.R.members.map(m => ({ method: m.method, gM: m.gM, gV: m.gV, fatM: m.fatM, S: m.S, X: m.r && m.r.X })),
    w: L.R.warnings.map(w => w.msg), shape: document.getElementById('beamShape').value }; });
  const opt = await p.evaluate(() => [...document.getElementById('bridgeType').options].some(o => o.value === 'sdb' && /PCI Northeast/.test(o.text)));
  check(opt, '1. the type "PCI Northeast solid / box deck beams" is offered');
  const S = 61 / 12, o = 47.5 / 24;
  await set({ owner: 'AASHTO', bridgeType: 'sdb', spans: [37.5], spacings: Array(6).fill(S), OL: o, OR: o, skew: 0 });
  let r = await get();
  check(r.shape === 'deck-solid', `1. drawn as solid deck beams (beam shape ${r.shape})`);
  check(r.m.every(m => m.method === 'PCI DB 06 strip'), '1. every beam: PCI DB 06 strip');
  const W = r.geo.Wdeck, NL = r.geo.NL, L1 = Math.min(37.5, 60), E1 = 10 + 5 * Math.sqrt(L1 * Math.min(W, 30)), E2 = Math.min(84 + 1.44 * Math.sqrt(L1 * Math.min(W, 60)), 12 * W / NL);
  check(near(W, 2 * o + 6 * S, 1e-9), `1. W = ${W.toFixed(4)} ft (2o + 6S)`);
  const gi = Math.max(12 * S / E1, 12 * S / E2);
  check(r.m.slice(1, 6).every(m => near(m.gM, gi, 1e-12) && near(m.gV, m.gM, 0) && near(m.fatM, 12 * S / E1 / 1.2, 1e-12)), `1. interior g = 12 S / E = ${gi.toFixed(4)} (E1 ${E1.toFixed(1)}, E2 ${E2.toFixed(1)} in), g_V = g_M, fatigue 12 S / E1 / 1.2`);
  const X = o - r.p.rL + S / 2, ge = Math.max(12 * X / E1, 12 * X / E2);
  check(near(r.m[0].X, X, 1e-12) && near(r.m[0].gM, ge, 1e-12) && near(r.m[0].gV, ge, 0), `1. fascia X = o - r + S/2 = ${X.toFixed(3)} ft (r = ${r.p.rL.toFixed(3)}), g = 12 X / E = ${ge.toFixed(4)}`);
  // 2.
  check(r.w.some(m => /PCINER-25-DB sheet DB 06/.test(m)) && r.w.some(m => /closure-joint concrete/.test(m)), '2. DB 06 note and the dead-load note');
  check(!r.w.some(m => /^Beam spacing varies/.test(m)), '2. no 25 % spacing flag');
  const basis = await p.evaluate(() => document.getElementById('llBasis').textContent);
  check(/DB 06/.test(basis) && /no reduction/.test(basis) && /moment factor/.test(basis), '2. the basis notes (DB 06, no skew reduction, shear = moment)');
  // 3.
  const stepsOf = async j => { await p.evaluate(j => { const s = document.getElementById('memberSelect'); s.value = String(j); s.dispatchEvent(new Event('change', { bubbles: true })); }, j);
    return p.evaluate(() => [...document.querySelectorAll('.calcstep')].map(e => e.textContent)); };
  let t = await stepsOf(0);
  check(t.some(x => /width of the strip it carries, X/.test(x)) && t.some(x => /Equivalent strip width — 2\+ lanes/.test(x)), '3. fascia beam: the X step and the strip widths');
  t = await stepsOf(3);
  check(t.some(x => /Beam spacing used, S/.test(x)) && !t.some(x => /width of the strip it carries, X/.test(x)), '3. interior beam: the spacing step, no X');
  const rep = await p.evaluate(() => { try { return JSON.stringify(window.LLRP && window.LLRP.api ? window.LLRP.api.doc || '' : ''); } catch (e) { return ''; } });
  const repText = await p.evaluate(() => { const t = [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(e => /Report/.test(e.textContent)); if (t) t.click(); return new Promise(res => setTimeout(() => res(document.body.textContent), 1500)); });
  check(/Fascia beam: strip width carried, X/.test(repText) && /PCINER-25-DB/.test(repText), '3. Report: the X topic and the PCI citation' + (rep ? '' : ''));
  // 4.
  const snap = await p.evaluate(() => JSON.stringify(serialize(false)));
  check(JSON.parse(snap).inputs.type === 'sdb', '4. saved as inputs.type = sdb');
  await set({ bridgeType: 'k' });
  await p.evaluate(s => { applyState(JSON.parse(s)); run(); }, snap); r = await get();
  check(r.p.type === 'sdb' && near(r.m[1].gM, gi, 1e-12), '4. restored: type sdb, same factors');
  await set({ skew: 50 }); r = await get();
  check(r.w.some(m => /45° PCI Northeast recommends/.test(m)) && near(r.m[1].gM, gi, 1e-12), '4. skew 50°: the PCI 45° warning; the factors unchanged (no skew factor)');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
