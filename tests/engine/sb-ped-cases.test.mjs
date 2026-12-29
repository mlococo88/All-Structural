// SBPL (2026-12-29, engineer: "I want additional output to verify the two live load cases ... There is no way for me to see the effects of the pedestrian
// loading on the moment, its just buit right in"; then "Yes, build the comparison card and the pedestrian columns"). Display only: ui/analysis.js plOf, caseCmp,
// caseSteps, caseWords; engine/analysis.js steps an.V.PL.*, an.PL.ck.* (worked steps); the Report's Analysis section. Made-up bridges.
//   1. hand check: the pedestrian moment w x (L - x)/2 and the Strength I totals of both cases of an interior girder (56 ft, RIDOT);
//   2. on four bridges (RIDOT, MassDOT, a railing on the sidewalk, 3 spans), every girder line tried: the row's governing case is the analysis' own, its LL+IM and PL are R.ll and
//      R.pl there, and its total is the demand the Flexure, Shear & stiffeners and Factored diagrams (reactions) modules use;
//   3. the checks by statics agree (simple and continuous), and with a direct integration of nothing but w, x and L on the simple span;
//   4. the Report: the side-by-side tables, the PL columns, every "see §" resolved; without a pedestrian load none of it.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { FILES } from './gfx-fixture.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...FILES, ...['ui/constructibility.js', 'ui/sub.js', 'ui/analysis.js', 'ui/factored.js'].map(E));
W.SBDReportData.install();
const M = W.SBDModel, U = W.SBDAnalysisUI, AN = W.SBDAnalysis, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
const own = (P, o) => { P.ownerRules = { owner: o, eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P.project.owner = o; return P; };
const walks = (P, w, fence) => { const s = () => ({ w, t: 8, fence: fence ? 0.05 : null, fenceX: fence || null }); P.xs.sidewalks = { L: s(), R: s(), ped: 75 }; return P; };
function simple(o, line, fence) {   // the bridge of sb-ridot-curb: 56 ft span, 10 girders at 35/9 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft sidewalks
  const P = M.newProject(); P.spans = { lengths: [56], continuity: 'simple' }; Object.assign(P.xs, { nb: 10, bays: Array(9).fill(35 / 9), ohL: 2.5, ohR: 2.5, skews: [0, 0], dlMethod: o === 'RIDOT' ? 'ridot' : 'aashto' });
  const segs = [{ x0: 0, x1: 56, D: 24, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }]; P.girders = [{ id: 'G1', label: 'Typical', position: 'interior', beff: 46.5, segments: segs, line, lines: Array.from({ length: 10 }, (_, i) => i) }];
  P.stiffeners.layout = { web: 'unstiffened', mode: 'uniform', doRatio: 1, bays: [], frames: { Lb: 14 } }; P.framing.splices = []; P.framing.spacing = 14; return own(walks(P, 6.5, fence), o);
}
const spans3 = (o, line) => { const P = walks(M.defaultProject(), 6); P.girders[0].line = line; return own(P, o); };
const G = P => W.SBDFlexure.factorsOwner(W.SBDOwners.loadFactors(P.ownerRules.owner, P.ownerRules.eta, P.xs.nb));
const an = P => { const R = AN.analyzeGirder(P, 0); assert.deepEqual([...R.errors], []); return R; };

test('SBPL: hand check, interior girder G2, 56 ft span: M_PL = w x (L - x)/2 and both Strength I totals', () => {
  const P = simple('RIDOT', 1), R = an(P), T = U.caseCmp(R, G(P)), r = T.rows.find(q => q.key === 'M.s1'), [c1, c2] = r.c, i = R.x.findIndex(v => Math.abs(v - r.x) < 1e-9), w = R.cases.PL[1];
  near(T.G.ll, 1.75 * 1.2, 1e-12, 'γ_LL m, RIDOT m 1.2, η 1.0'); near(T.gPL, 1.75, 1e-12, 'on the pedestrian load: no m');
  assert.equal(c1.PL, 0); near(c2.PL, w * r.x * (56 - r.x) / 2, 1e-6, 'M_PL'); near(c2.LL, R.cases.dfs[1].spans[0].gM * R.ll.perLane.Mmax[i], 1e-9, 'g_2 M_HL93');
  const D = 1.25 * (R.st.DC1.M[i] + R.st.DC2.M[i]) + 1.5 * R.st.DW.M[i]; near(r.fD, D, 1e-9, 'dead'); near(c1.u, D + 2.1 * c1.LL, 1e-6, 'case 1'); near(c2.u, D + 2.1 * c2.LL + 1.75 * c2.PL, 1e-6, 'case 2');
  assert.equal(r.pick, 2); assert.ok(c2.u > c1.u);
  console.log(`       x = ${r.x.toFixed(2)} ft: w_PL ${w.toFixed(4)} klf, M_PL = ${w.toFixed(4)}(${r.x.toFixed(2)})(${(56 - r.x).toFixed(2)})/2 = ${c2.PL.toFixed(1)}; LL+IM ${c1.LL.toFixed(1)} / ${c2.LL.toFixed(1)}; dead 1.25(${(R.st.DC1.M[i] + R.st.DC2.M[i]).toFixed(1)}) + 1.5(${R.st.DW.M[i].toFixed(1)}) = ${D.toFixed(1)}; M_u ${c1.u.toFixed(1)} / ${c2.u.toFixed(1)} kip-ft`);
});

const SET = { RIDOT: l => simple('RIDOT', l), MassDOT: l => simple('MassDOT', l), 'RIDOT, railing on the sidewalk': l => simple('RIDOT', l, 5), 'RIDOT, 3 spans': l => spans3('RIDOT', l), 'MassDOT, 3 spans': l => spans3('MassDOT', l) };
test('SBPL: the governing row of every effect is the analysis\' case, values and the modules\' own demand; every total worked', () => {
  let n = 0, k2 = 0; for (const [name, mk] of Object.entries(SET)) for (const line of /3 spans/.test(name) ? [0, 1] : [0, 1, 2]) { const P = mk(line), R = an(P), C = R.cases, T = U.caseCmp(R, G(P)), t0 = `${name} G${line + 1}`; assert.ok(T, t0);
    const ns = R.spans.length, nM = ns + (R.cont ? ns - 1 : 0); assert.equal(T.rows.length, nM + 2 * ns + ns + 1, t0);
    const F = W.SBDFactoredUI.compute(P, 0, R), big = Math.max(...F.M.max.filter(isFinite)), tM = Math.max(...T.rows.filter(r => r.k === 'M' && r.sg > 0).map(r => r.c[r.pick - 1].u)); near(tM, big, 0.06, t0 + ': the largest M_u of the Flexure tab is in the table'); const at = (L, x) => L.filter(q => Math.abs(q.x - x) < 0.0101);
    T.rows.forEach(r => { const t = `${t0} ${r.key}`, g = r.c[r.pick - 1], o = r.c[2 - r.pick], e = Math.max(0.02, 2e-3 * Math.abs(g.u)); n++; if (r.pick === 2) k2++;
      assert.ok(r.sg * (g.f - o.f) >= -1e-9, t + ': the larger factored live load'); assert.equal(r.c[0].PL, 0, t + ': case 1, no pedestrian load'); near(g.f, g.fL + g.fP, 1e-9, t); near(g.u, r.fD + g.f, 1e-6, t + ': dead + live');
      const i = R.x.findIndex(v => Math.abs(v - r.x) < 1e-9), pl = R.pl;
      if (r.k === 'M') { const q = r.sg > 0 ? 'Mpos' : 'Mneg'; assert.equal(r.pick, C.pick[q][i]); near(g.LL, R.ll[q][i], 1e-9, t); near(g.PL, pl ? pl[q][i] : 0, 1e-9, t);
        const v = at(F.M.rows, r.x).map(z => (z.pos === (r.sg > 0) ? z.Mu : z.Mrev)).filter(z => z != null && isFinite(z)); assert.ok(v.length, t); assert.ok(v.some(z => Math.abs(z - g.u) <= e), `${t}: Flexure M_u ${v} vs ${g.u}`); }
      if (r.k === 'V') { const q = r.key.slice(-1) === 'R' ? 'VRpos' : 'VLneg'; assert.equal(r.pick, C.pick[q][i]); near(g.LL, R.ll[q][i], 1e-9, t); near(g.PL, pl ? pl[q][i] : 0, 1e-9, t);
        const v = at(F.V.rows, r.x).map(z => z.Vu); assert.ok(v.length, t); assert.ok(v.some(z => Math.abs(z - Math.abs(g.u)) <= e), `${t}: Shear V_u ${v} vs ${g.u}`); }
      if (r.k === 'R') { const k = +r.key.slice(2); assert.equal(r.pick, C.pick.R[k]); near(g.LL, R.llR[k].max, 1e-9, t); near(g.PL, pl ? pl.R[k].max : 0, 1e-9, t); near(F.Rx[k].max, g.u, 1e-6, t + ': factored reaction'); } });
    const Z = U.caseSteps(T), ids = Z.flatMap(z => z.steps.map(s => s.id)); assert.equal(new Set(ids).size, ids.length); Z.forEach(z => { const v = id => z.steps.find(s => s.id === `an.cmp.${z.row.key}.${id}`).value; z.row.c.forEach((c, i) => { near(v(`c${i + 1}.LL`), c.LL, 1e-9, 'LL'); near(v(`c${i + 1}.f`), c.f, 1e-9, 'f'); near(v(`c${i + 1}.u`), c.u, 1e-9, 'u'); }); near(v('c2.PL'), z.row.c[1].PL, 1e-9, 'PL'); near(v('dead'), z.row.fD, 1e-9, 'dead'); });
    assert.ok(!ids.some(id => R.steps.some(s => s.id === id)), 'ids apart from the analysis steps'); }
  assert.ok(k2 > 0 && k2 < n, 'both cases govern somewhere'); console.log(`       ${n} effects, case 2 governs ${k2}`);
});

test('SBPL: the pedestrian envelopes checked by statics, with and without the two cases', () => {
  const ped = P => { P.xs.sidewalks.L.t = P.xs.sidewalks.R.t = 12; return P; };   // 12 in curb: not mountable, one live-load case with the pedestrian load
  let n = 0; for (const [name, P] of [['RIDOT', simple('RIDOT', 1)], ['3 spans, two cases', spans3('RIDOT', 0)], ['3 spans, one case', ped(spans3('RIDOT', 0))]]) { const R = an(P); assert.equal(!!R.cases, !/one/.test(name), name); assert.ok(R.pl && R.pl.w > 0, name);
    const S = R.steps.filter(s => /^an\.PL\.ck\./.test(s.id)); assert.equal(S.length, R.spans.length + 1, name); S.forEach(s => { assert.equal(s.ok, true, `${name}: ${s.id} ${s.note}`); n++; }); near(S[S.length - 1].value, R.pl.w * R.Lt, 1e-9, name);
    const V = R.steps.filter(s => /^an\.V\.PL\./.test(s.id)), N = R.x.length - 1; near(V[0].value, R.pl.VRpos[0], 1e-9, name); near(V[V.length - 1].value, R.pl.VLneg[N], 1e-9, name); assert.equal(new Set(R.steps.map(s => s.id)).size, R.steps.length, name + ': step ids once');
    const L = U.plOf(R); assert.equal(L.length, 2); assert.ok(L[0].M === R.pl.Mpos && L[1].M === R.pl.Mneg); near(L[1].V[N], R.pl.VLneg[N], 0, name); if (!R.cases) assert.equal(U.caseCmp(R, G(P)), null); }
  assert.equal(n, 2 + 4 + 4);
});

test('SBPL: the Report: the cases side by side, the PL columns, links resolved; nothing of it without a pedestrian load', () => {
  // unresolved: the links to the Analysis section's steps
  const tx = (P, detail) => { const B = W.SBDReportData.compute(P, 0, { src: 'analysis' }), D = W.SharedReport.build(W.SBDReportBuild.model(B, { detail })); const bad = [...D.unresolved].filter(q => /^an\./.test(q.key)); assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 3))); return W.SharedReport.text(D); };
  for (const [P, d] of [[simple('RIDOT', 1), 'all'], [spans3('MassDOT', 0), 'gov']]) { const t = tx(P, d); assert.match(t, /Two live-load cases side by side \(Strength I\)/); assert.match(t, /governs/); assert.match(t, /PL max/); assert.match(t, /Check by statics: pedestrian moment/); assert.ok(!/NaN|undefined/.test(t)); }
  const Pn = simple('AASHTO', 1); Pn.xs.sidewalks.ped = 0; const t = tx(Pn, 'all'); assert.ok(!/side by side|PL max|M_\{PL\}\^/.test(t));
});
