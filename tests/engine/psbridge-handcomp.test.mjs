// apps/ps-bridge HCMP (2026-12-05, engineer: "Check both"; blank f′c at shipping = the design f′c; fixlog/ps-bridge.md HCMP; CLAUDE.md §4):
// the handling compression checks (engine/handcomp.js): the largest compression of the four fibres at the lifting and hauling supports
// against min(c f′ci (Table 5.9.2.3.1a-1), 0.60 φ_w f′c,ship (Table 5.9.2.3.2a-1)). Hand checks:
//   1. the default project with Handling on: limit = min(0.65 f′ci, 0.60 f′c) by hand, v = the largest of the engine's four fibres, r = v / lim;
//      the checks after "Hauling FS (crack, screening)"; the worked steps = the values.
//   2. f′c at shipping entered low (4.0 ksi): 0.60 × 4.0 = 2.40 ksi governs; r by hand.
//   3. a thin-walled box (φ_w = 0.85): 0.60 (0.85) f′c,ship.
//   4. Handling off: no checks, R as before; every tab design: the other checks unchanged.
//   5. HTEN (2026-12-05, "Same as lifting"): the hauling tension: −min of the four hauling fibres / 0.24√f′ci; worked hn.haul.r.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel, HC = W.PSBHandComp;
const W0 = loadShared(...files.filter(f => !/handcomp/.test(f)).map(f => path.join(APP, f)));
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
const run = (P, w = W) => { const c = w.PSBBridge.cells(P)[0]; const i = w.PSBDesign.cellInputs(P, c.k, c.g); return { i, R: w.PSBHoldDown.compute(J(i)) }; };
const proj = f => { const P = M.newProject(); P.base.handling.on = true; if (f) f(P); return norm(P); };
const maxC = S => Math.max(0, S.fSupTop, S.fSupBot, S.fMidTop, S.fMidBot);

test('HCMP 1: default project, Handling on: min(0.65 f′ci, 0.60 f′c), v = the largest fibre compression, r = v / lim; after the hauling FS; worked', () => {
  const { i, R } = run(proj()), H = R.handling, fci = +i.mat.fci, fc = +i.mat.fc;
  const limRel = 0.65 * fci, limShip = 0.60 * fc, lim = Math.min(limRel, limShip);
  near(H.limC, limRel, 1e-12, 'c f′ci'); near(H.comp.limShip, limShip, 1e-12); near(H.comp.lim, lim, 1e-12);
  console.log(`  HCMP 1: f′ci ${fci}, f′c ${fc}: 0.65 f′ci = ${limRel.toFixed(3)}, 0.60 f′c = ${limShip.toFixed(3)} → ${lim.toFixed(3)} ksi; lifting max ${maxC(H.lift).toFixed(3)} (r ${(maxC(H.lift) / lim).toFixed(3)}), hauling max ${maxC(H.haul).toFixed(3)} (r ${(maxC(H.haul) / lim).toFixed(3)})`);
  const k = R.checks.findIndex(c => c.n === 'Hauling FS (crack, screening)');
  assert.equal(R.checks[k + 1].n, HC.NAMES.lift); assert.equal(R.checks[k + 2].n, HC.NAMES.haul);
  for (const [key, c] of [['lift', R.checks[k + 1]], ['haul', R.checks[k + 2]]]) { near(c.v, maxC(H[key]), 1e-12, key); near(c.r, maxC(H[key]) / lim, 1e-12, key); assert.equal(c.pass, c.r <= 1.0001); assert.equal(c.lim, lim); }
  const Wk = W.PSBWorkedHDR.handling(i, R); { const s = id => Wk.steps.find(q => q.id === id); assert.ok(s('hn.cmp.limS'), Wk.steps.map(q => q.id).join()); near(s('hn.cmp.limS').value, limShip, 1e-12); near(s('hn.cmp.lim').value, lim, 1e-12); near(s('hn.cmp.lift').value, R.checks[k + 1].r, 1e-12); }
});

test('HCMP 2: f′c at shipping 4.0 ksi entered: 0.60 × 4.0 = 2.40 ksi governs (the release limit 0.65 f′ci is larger)', () => {
  const { i, R } = run(proj(P => { P.base.handling.fcShip = 4.0; })), C = R.handling.comp;
  assert.ok(0.65 * i.mat.fci > 2.4); near(C.lim, 2.4, 1e-12); assert.equal(C.gov, 'ship'); assert.equal(C.entered, true);
  const c = R.checks.find(q => q.n === HC.NAMES.lift); near(c.r, maxC(R.handling.lift) / 2.4, 1e-12);
  // blank / '' = the design f′c
  const { R: R2 } = run(proj(P => { P.base.handling.fcShip = ''; })); assert.equal(R2.handling.comp.entered, false); near(R2.handling.comp.fcShip, +i.mat.fc, 1e-12);
});

test('HCMP 3: φ_w < 1 (R.phiw.phi = 0.85, as a thin-walled box): 0.60 (0.85) f′c,ship', () => {
  const { i, R } = run(proj(P => { P.base.handling.fcShip = 6.0; }));
  const R2 = J(R); delete R2.handling.comp; R2.checks = R2.checks.filter(c => !/(compression|tension) \(handling\)/.test(c.n)); R2.phiw = { phi: 0.85 };
  HC.apply(i, R2); near(R2.handling.comp.limShip, 0.60 * 0.85 * 6.0, 1e-12); near(R2.handling.comp.lim, Math.min(R.handling.limC, 3.06), 1e-12);
});

test('HCMP 4: Handling off: no checks, no R.handling.comp; every tab design: the other checks as without the module', () => {
  const { R } = run(norm(M.newProject())); assert.equal(R.handling, null); assert.ok(!R.checks.some(c => /(compression|tension) \(handling\)/.test(c.n)));
  let n = 0;
  for (const [name, P0] of Object.entries(TAB_CASES(() => M.defaultProject()))) {
    for (const on of [false, true]) {
      const P = norm(P0); W.PSBBridge.fill(P); P.base.handling.on = on || !!P.base.handling.on; const P2 = J(P);
      const a = run(P).R, b = run(P2, W0).R;
      assert.deepEqual(J(a.checks.filter(c => !/(compression|tension) \(handling\)/.test(c.n))), J(b.checks), name); n++;
      assert.equal(a.checks.length - b.checks.length, a.handling ? 3 : 0, name);
    }
  }
  assert.ok(n >= 19, String(n));
});

test('HTEN 5: the hauling tension: −min(f) / 0.24√f′ci, after the compression checks; worked; no tension: 0', () => {
  const { i, R } = run(proj()), H = R.handling, S = H.haul, mn = Math.min(S.fSupTop, S.fSupBot, S.fMidTop, S.fMidBot), limT = 0.24 * Math.sqrt(+i.mat.fci);
  near(H.limT, limT, 1e-12);
  const k = R.checks.findIndex(c => c.n === HC.NAMES.haul), c = R.checks[k + 1];
  assert.equal(c.n, HC.NAMES.haulT); near(c.v, -mn, 1e-12); near(c.r, mn < 0 ? -mn / limT : 0, 1e-12); assert.equal(c.lim, limT); assert.equal(c.pass, c.r <= 1.0001);
  console.log(`  HTEN 5: f′ci ${i.mat.fci}: 0.24√f′ci = ${limT.toFixed(4)} ksi; hauling min ${mn.toFixed(4)} ksi → r ${c.r.toFixed(4)}`);
  const st = W.PSBWorkedHDR.handling(i, R).steps.find(q => q.id === 'hn.haul.r'); assert.ok(st); near(st.value, c.r, 1e-12);
  const R2 = J(R); delete R2.handling.comp; delete R2.handling.haulT; R2.checks = R2.checks.filter(q => !/(compression|tension) \(handling\)/.test(q.n));
  Object.assign(R2.handling.haul, { fSupTop: 0.1, fSupBot: 0.2, fMidTop: 0.3, fMidBot: 0.4 }); HC.apply(i, R2); assert.equal(R2.checks.find(q => q.n === HC.NAMES.haulT).r, 0);
});
