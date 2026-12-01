#!/usr/bin/env node
// LL & DL Distribution (lldf.html): LLMD (2026-12-01) MassDOT Bridge Manual Part I (Hundredth Ed.) rules. Headless Chromium, file://:
//   1. I4, 3.5.3.4 / 3.5.3.5 by beam class: 7 girders at 9 ft, overhangs 3.5 ft, 0.5 klf railings 0.75 ft from each edge (no curbs): B3 (an
//      interior beam beyond the 1st interior) DC2 = 2 × 0.5/7 = 0.1429 klf (before, the pile-cap for every beam: 0.2019); B2 (1st interior)
//      keeps the pile-cap share; the exterior beams too; the AASHTO and RIDOT methods are unchanged;
//   2. I5, 3.5.3.3: haunch 2 in × top width 16 in × 0.150 kcf = 0.03333 klf added to every beam's DC1;
//   3. I6, 3.5.3.11 Case I with a 6 ft × 8 in left sidewalk and 75 psf: B1 (Exterior Sidewalk Beam) g = the largest lever / pile-cap trial with
//      m of N + 1 (3.5.3.7), equal to an independent computation with SharedLLDF; Case II g_II = 1.2(1/N_b + x_1 e / Σx²); the card shows both;
//   4. other owners: no Case I / II; no console errors.
//   node tests/smoke/lldf-massdot.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) { if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; } const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const dist = () => p.evaluate(() => { const D = window.MD.distribute(readInputs(), window.lldfLast.R.geo); return { dc2: D.rows.map(r => r.dc2), dc1: D.rows.map(r => r.dc1), cls: D.cls }; });
  check(await p.evaluate(() => $('owner').value === 'MassDOT'), 'fresh page: MassDOT');
  await set({ spacings: [9, 9, 9, 9, 9, 9], OL: 3.5, OR: 3.5, curbL: false, curbR: false, railL: true, railR: true, railOffL: 0.75, railOffR: 0.75, railPlfL: 0.5, railPlfR: 0.5, swIncL: false, swIncR: false, medW: 0, wsThk: 0, pedPsf: 0 });
  const d = await dist();
  check(Math.abs(d.dc2[2] - 1 / 7) < 1e-9 && d.cls[2] === 'interior', `1. B3 (interior) DC2 ${d.dc2[2].toFixed(4)} = 2 × 0.5/7`);
  const pile = await p.evaluate(() => { const g = window.lldfLast.R.geo, ub = g.pos.map(x => +$('OL').value + x), N = ub.length, xb = ub.reduce((a, x) => a + x, 0) / N, c = ub.map(x => x - xb), S = c.reduce((a, x) => a + x * x, 0);
    const P = (Pp, xL) => ub.map((x, i) => Pp / N + Math.max(0, Pp * (xL - xb) * c[i] / S)); const L = P(0.5, 0.75), R = P(0.5, g.Wdeck - 0.75); return ub.map((x, i) => L[i] + R[i]); });
  check(Math.abs(d.dc2[1] - pile[1]) < 1e-9 && Math.abs(d.dc2[0] - pile[0]) < 1e-9 && Math.abs(pile[2] - 0.2019) < 1e-4, `1. B2 (1st interior) and B1 keep the pile cap (${d.dc2[1].toFixed(4)}, ${d.dc2[0].toFixed(4)}); before B3 ${pile[2].toFixed(4)}`);
  await set({ mdMethod: 'aashto' }); check((await dist()).dc2.every(v => Math.abs(v - 1 / 7) < 1e-9), '1. AASHTO method unchanged (equal)'); await set({ mdMethod: 'massdot' });
  const h0 = (await dist()).dc1; await set({ th: 2, sipBf: 16 }); const h1 = (await dist()).dc1;
  check(h1.every((v, i) => Math.abs(v - h0[i] - 2 / 12 * 16 / 12 * 0.15) < 1e-9), `2. haunch DC1 +${(h1[0] - h0[0]).toFixed(5)} klf`);
  await set({ spacings: [9.75, 9.75, 9.75, 9.75], OL: 4, OR: 4, curbL: true, curbWL: 18, railL: false, swIncL: true, swL: 6, swThkL: 8, pedPsf: 75 });
  const c = await p.evaluate(() => { const L = window.lldfLast, q = readInputs(), m = L.R.members[0], g = L.R.geo, mp = SharedLLDF.multiplePresence;
    const tr = SharedLLDF.leverAll(q, g, 0).cfgs.map(x => mp(x.N + 1) * x.R).concat(SharedLLDF.rigidMethod(q, g, 'L').trials.map(t => mp(t.n + 1) * t.R));
    const best = Math.max(...tr), ii = L.R.mdsw && L.R.mdsw.caseII.find(r => r.j === 0), e = (1.5 + 5) - q.OL - g.xc;
    return { ok: Math.abs(m.gM - best * L.R.skew.scfM) < 1e-12, gM: m.gM, best, cls: window.MD.classify(q, g).cls[0], m: m.method, gII: ii && ii.g, gIIx: 1.2 * (1 / q.Nb + g.xrel[0] * e / g.sumX2), card: /Case II/.test(($('mdSwCases') || {}).textContent || '') }; });
  check(c.cls === 'ext-sw' && c.ok && /Case I/.test(c.m), `3. Case I: B1 g_M ${c.gM.toFixed(4)} = max lever / pile cap with m(N+1) ${c.best.toFixed(4)} (${c.m})`);
  check(c.gII != null && Math.abs(c.gII - c.gIIx) < 1e-12 && c.card, `3. Case II g_II ${c.gII && c.gII.toFixed(4)}; card shown`);
  await set({ owner: 'AASHTO' }); check(await p.evaluate(() => !window.lldfLast.R.mdsw && !document.getElementById('mdSwCases').textContent), '4. AASHTO: no Case I / II');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
