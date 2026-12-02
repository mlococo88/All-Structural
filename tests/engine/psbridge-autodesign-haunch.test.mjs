// apps/ps-bridge 2026-12-01 (PSAD-L, the engineer's "Do all your recommendations" of 2026-12-01: camber and haunch limits as constraints):
// engine/autodesign.js hMin / hMax, haunchOf, haunchChecks; the page's haunch result R.hp (engine/haunch.js) with the camber tolerance
// base.opt.camTol (HCT).
//   1. blank: no haunch check added (the run as before);
//   2. the least and most haunch by hand from R.hp and the tolerance: least min(t_h at midspan, t_h − ΔC), most max(t_h + Δ_deck, t_h + ΔC);
//   3. a most-haunch limit below the first candidate's: every candidate within it (or none, with the haunch check named).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'haunch', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, B = W.PSBBridge, AD = W.PSBAutoDesign;
const load = P => M.importJSON(M.exportJSON(P)).project;
const fewer = o => Object.assign(o, { fracs: [0.40, 0.45] });
const ctx0 = o => ({ cache: new Map(), fit: new Map(), rows: new Map(), runs: 0, first: {}, stopped: false, o });

test('Auto design PSAD-L: blank = no haunch check', () => {
  const P = load(M.newProject()), o = AD.settings(P); assert.ok(Number.isNaN(o.hMin) && Number.isNaN(o.hMax));
  const r = AD.evalCand(P, 0, B.effBase(P, 0), ctx0(o), true); assert.ok(r.lines.every(l => !l.R.checks.some(c => /^Haunch, /.test(c.n))));
});

test('Auto design PSAD-L: the least and most haunch with the camber tolerance, by hand', () => {
  const P = load(M.newProject()); P.base.opt.camTol = 20; P.autodesign = { hMin: 0.5, hMax: 6 }; const o = AD.settings(P);
  const r = AD.evalCand(P, 0, B.effBase(P, 0), ctx0(o), true), R = r.lines[0].R, hp = R.hp; assert.ok(hp && hp.tol, 'R.hp with the tolerance');
  const dC = 0.20 * Math.abs(hp.tol.C), lo = Math.min(hp.min, hp.th - dC), hi = Math.max(hp.max, hp.th + dC);
  assert.ok(Math.abs(hp.tol.dC - dC) < 1e-12); const q = AD.haunchOf(R); assert.ok(Math.abs(q.lo - lo) < 1e-12 && Math.abs(q.hi - hi) < 1e-12);
  const cL = R.checks.find(c => c.n === AD.H_LO), cH = R.checks.find(c => c.n === AD.H_HI);
  assert.ok(Math.abs(cL.r - 0.5 / lo) < 1e-12 && Math.abs(cH.r - hi / 6) < 1e-12);
  console.log(`       (new project, interior G${r.lines[0].g}, camber tolerance 20 %: t_h ${hp.th} in, Δ_deck ${hp.d.toFixed(3)} in, C ${hp.tol.C.toFixed(3)} in, ΔC = 0.20 × ${Math.abs(hp.tol.C).toFixed(3)} = ${dC.toFixed(3)} in; least min(${hp.min.toFixed(3)}, ${hp.th} − ${dC.toFixed(3)}) = ${lo.toFixed(3)} in, most max(${hp.max.toFixed(3)}, ${hp.th} + ${dC.toFixed(3)}) = ${hi.toFixed(3)} in; ratios ${cL.r.toFixed(3)}, ${cH.r.toFixed(3)})`);
});

test('Auto design PSAD-L: a most-haunch limit below the first candidate: the candidates within it', () => {
  const P = load(M.newProject()); P.base.opt.camTol = 20; P.autodesign = { vars: { section: 'lock', conc: 'lock' } };
  const R0 = AD.runSync(P, fewer(AD.settings(P))), c0 = R0.spans[0].cands[0]; assert.ok(c0);
  const hi0 = Math.max(...c0.types.flatMap(q => q.res.best.ev.lines.map(l => AD.haunchOf(l.R).hi)));
  P.autodesign.hMax = Math.round((hi0 - 0.05) * 100) / 100; const R = AD.runSync(P, fewer(AD.settings(P))), sp = R.spans[0];
  sp.cands.forEach(c => c.types.forEach(q => q.res.best.ev.lines.forEach(l => assert.ok(AD.haunchOf(l.R).hi <= P.autodesign.hMax + 1e-4, 'within the limit'))));
  if (!sp.cands.length) assert.ok(sp.sections.some(e => e.types.some(q => /^Haunch, most/.test(AD.reason(q.res).n || ''))), 'the haunch check named');
  console.log(`       (new project, section and f′c locked, tolerance 20 %: the first candidate's most haunch ${hi0.toFixed(3)} in; limit ${P.autodesign.hMax} in → ${sp.cands.length ? sp.cands.map(c => c.types.map(q => `${q.res.best.N} strands (${q.res.best.nh} draped)`).join(' / ')).join('; ') : 'none: ' + AD.reason(sp.sections[0].types[0].res).n})`);
});
