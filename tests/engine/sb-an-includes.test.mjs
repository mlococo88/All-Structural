// INCL (2026-12-01; engineer: "the analysis tab of the two bridge apps should clearly show what factors are being included in each table
// and graph"): the "Includes:" line of every table and graph of the Steel Bridge Analysis tab and of the Report's Analysis section
// (apps/steel-bridge/ui/analysis.js inclCtx / incl / inclHtml / inclRep; ui/factored.js; report/builders.js an(); display only).
// 1. Every item has a caption, and its values are the engine's: g_M, g_V, g_fat (by span, pier g_M) = R.df of this girder; IM = the
//    analysis settings; η, m = the owner load rules (SBDOwners.loadFactors); the factored diagrams' γ = the check modules' factors (F.*.G);
//    the pedestrian load w_PL = R.pl.w; interior / exterior = the girder's cross-section line; the method = the loads module's.
// 2. Projects: the built-in one, at 28° skew, RIDOT (m 1.20, η_I), MassDOT with an exterior line and a sidewalk (pedestrian load, rigid
//    section), entered factors (override): each caption states what applies and nothing that does not.
// 3. Report: in the Analysis section every figure and table has an "Includes:" note before it; its § references resolve; its $…$ parse
//    in KaTeX; no NaN / undefined; nothing but the "Includes:" notes mentions "Includes:".
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';

const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js'));
const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'ui/factored.js', 'ui/analysis.js', 'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js'].map(E));
const W = loadShared(...FILES);
W.SBDReportData.install();
const AU = W.SBDAnalysisUI, f4 = v => W.SharedUnits.fmt(v, 4), f3 = v => W.SharedUnits.fmt(v, 3), f2 = v => W.SharedUnits.fmt(v, 2);
const katexOk = t => { try { katex.renderToString(t, { ...W.SharedSteps.katexOpt, throwOnError: true, strict: 'error' }); return true; } catch (e) { return false; } };

const PROJ = {
  builtin: () => W.SBDModel.defaultProject(),
  skew28: () => { const P = W.SBDModel.defaultProject(); P.xs.skews = P.xs.skews.map(() => 28); return P; },
  ridot: () => { const P = W.SBDModel.defaultProject(); P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT', eta: { I: 'yes' } }; return P; },
  sidewalkExt: () => { const P = W.SBDModel.defaultProject(); P.ownerRules = { ...(P.ownerRules || {}), owner: 'MassDOT', eta: {} }; P.xs.sidewalks.L = { w: 6, t: 12, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75; P.girders[0].line = 0; return P; },
  ridotCases: () => { const P = W.SBDModel.defaultProject(); P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT', eta: { I: 'yes' } }; P.xs.sidewalks.L = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75; P.girders[0].line = 0; return P; },   // RIDOT BDM 3.4.1.1.1 two live-load cases (#1730), when the engine has them
  entered: () => { const P = W.SBDModel.defaultProject(); const g = P.girders[0]; g.dfOverride = true; g.dfManual = { gM: 0.75, gV: 0.85, fatM: 0.45, fatV: 0.55, gDef: 0.5 }; return P; } };
const KEYS = ['used.loads', 'used.df', 'ap', 'gfx', 'M', 'V', 'R', 'st.M', 'st.V', 'fac.strI', 'fac.sv', 'fac.V', 'fac.fatM', 'fac.fatV', 'fac.cn', 'fac.R'];
const CASES = new Map();
function run(name) {
  if (CASES.has(name)) return CASES.get(name);
  const P = PROJ[name](), R = W.SBDAnalysis.analyzeGirder(P, 0);
  assert.ok(!(R.errors && R.errors.length), JSON.stringify(R.errors));
  const mod = W.SBDAnalysis.moduleOf(P, 0), Q = AU.inclCtx(P, 0, R, mod), F = W.SBDFactoredUI.compute(P, 0, R);
  const o = { P, R, mod, Q, F, cap: {} };
  KEYS.forEach(k => { const parts = AU.incl(k, Q, F); o.cap[k] = { parts, html: AU.inclHtml(parts, k), rep: AU.inclRep(parts, null) }; });
  CASES.set(name, o); return o;
}
const has = (s, t, what) => assert.ok(s.includes(t), `${what}: "${t}" not in: ${s}`);
const hasNot = (s, t, what) => assert.ok(!s.includes(t), `${what}: "${t}" should not be in: ${s}`);

for (const name of Object.keys(PROJ)) {
  test(`${name}: every Analysis table and graph has an "Includes:" line, with the engine's values`, () => {
    const { P, R, Q, F, cap } = run(name), DF = R.df, S = R.settings, lf = W.SBDOwners.loadFactors(P.ownerRules.owner, P.ownerRules.eta, P.xs.nb);
    KEYS.forEach(k => { assert.ok(cap[k].parts.length, `${name} ${k}: a caption`); assert.ok(cap[k].html.startsWith(`<p class="note an-incl" data-incl="${k}"><b>Includes:</b> `), k);
      assert.ok(!/NaN|undefined|\[object/.test(cap[k].html + cap[k].rep), `${name} ${k}: NaN / undefined`); assert.match(cap[k].rep, /^Includes: /); });
    const gs = k => { const v = DF.spans.map(s => s[k]); return v.every(x => Math.abs(x - v[0]) < 5e-5) ? f4(v[0]) : v.map(f4).join(' / '); };
    for (const [k, items] of [['gM', ['M', 'st.M', 'fac.strI', 'fac.sv']], ['gV', ['V', 'R', 'st.V', 'fac.V']], ['fatM', ['fac.fatM']], ['fatV', ['fac.fatV']]])
      items.forEach(it => has(cap[it].html, gs(k), `${name} ${it} ${k}`));
    if (DF.piers.length) has(cap.M.html, `${f4(DF.piers[0].gM)} in the pier regions`, `${name} pier g_M`);
    if (!R.cases) new Set(R.ll.gM.map(f4)).forEach(v => has(cap['st.M'].html, v, `${name} g_M column value`));   // every g_M the station table's column takes is stated
    if (R.cases && R.cases.c) { const C = R.cases; ['M', 'V', 'R', 'st.M', 'fac.strI'].forEach(k => has(cap[k].html, `RIDOT two live-load cases (BDM 3.4.1.1.1)`, `${name} ${k}`));
      has(cap.M.html, `at ${C.n2.Mpos} of ${C.N} stations for M+`, name); has(cap.M.html, `case 2, span 1: g<sub>M</sub> = ${f4(C.dfs[1].spans[0].gM)}`, name); has(cap.M.html, 'href="#st-an.case.g"', name); }
    const ext = R.line === 0 || R.line === P.xs.nb - 1;
    ['M', 'V', 'R', 'used.df'].forEach(k => has(cap[k].html, `(line G${R.line + 1}, ${ext ? 'exterior' : 'interior'})`, `${name} ${k} line`));
    has(cap.M.html, 'multiple presence in g', name); has(cap['fac.fatM'].html, 'multiple presence 1.20 removed', name); has(cap['used.df'].html, 'g deflection all lanes', name);
    ['M', 'V', 'R', 'st.M', 'fac.strI'].forEach(k => has(cap[k].html, `IM ${S.im} % on the truck and tandem only, not the lane`, `${name} ${k} IM`));
    has(cap['fac.fatM'].html, `IM ${S.imf} % on the fatigue truck`, name);
    ['M', 'V', 'R', 'st.M', 'st.V', 'gfx'].forEach(k => has(cap[k].html, lf.m !== 1 ? 'unfactored (no γ, no η, no m)' : 'unfactored (no γ, no η)', `${name} ${k}`));
    const G = F.M.G, V = F.V.G, C = F.C.G;
    has(cap['fac.strI'].html, `γ<sub>p,DC</sub> ${f3(G.dc)} / ${f3(G.dcMin)}, γ<sub>p,DW</sub> ${f3(G.dw)} / ${f3(G.dwMin)}`, name); has(cap['fac.strI'].html, `γ<sub>LL</sub> ${f3(G.ll)} = 1.75ηm`, name);
    has(cap['fac.strI'].html, `η = ${f3(lf.eta)} on the maximum factors, ${f3(lf.etaN)} on the minimum`, name); has(cap['fac.strI'].html, `m = ${f2(lf.m)}`, name);
    has(cap['fac.sv'].html, `+ ${f3(G.sll)} (1.30m) LL+IM`, name); has(cap['fac.V'].html, `γ<sub>DC</sub> ${f3(V.dc)}, γ<sub>DW</sub> ${f3(V.dw)}, γ<sub>LL</sub> ${f3(V.ll)}`, name);
    has(cap['fac.fatM'].html, `γ ${f2(F.M.gfat)} ×`, name); has(cap['fac.cn'].html, `γ<sub>DC</sub> ${f3(C.cdc)}, γ<sub>CL</sub> ${f3(C.ccl)}`, name);
    assert.ok(Math.abs(G.ll - 1.75 * lf.eta * lf.m) < 1e-12 && Math.abs(G.sll - 1.3 * lf.m) < 1e-12, `${name}: γ_LL = 1.75 η m, Service II 1.30 m`);
    if (lf.m !== 1) { has(cap.M.html, `owner m = ${f2(lf.m)}`, name); has(cap.M.html, 'not included', name); } else hasNot(cap.M.html, 'owner m', name);
    if (R.pl) { has(cap.M.html, `w<sub>PL</sub> = ${f4(R.pl.w)} klf NOT included`, name); has(cap['fac.strI'].html, `w<sub>PL</sub> = ${f4(R.pl.w)} klf added`, name); has(cap['fac.fatM'].html, 'no pedestrian load', name); }
    else ['M', 'fac.strI'].forEach(k => has(cap[k].html, 'no pedestrian load on this girder', `${name} ${k}`));
    const r0 = Q.regs && Q.regs.find(r => r.id === 's0'), m0 = r0 && r0.members[R.line];
    if (Q.fromMod) { has(cap.M.html, `lanes per girder, ${m0.method}`, name); has(cap.M.html, `step df.s0.G${R.line + 1}.gM`, name);
      if (r0.sk.active && r0.sk.scfM < 1) has(cap.M.html, `skew reduction r<sub>M</sub> = ${f4(r0.sk.scfM)}`, name); else hasNot(cap.M.html, 'skew reduction', name);
      if (r0.sk.active && m0.rVg > 1) has(cap.V.html, `skew correction r<sub>V</sub> = ${f4(m0.rVg)}`, name); }
    else { has(cap.M.html, 'Loads input tab', name); hasNot(cap.M.html, 'df.s0.', name); }
    has(cap.M.html, 'HL-93 per lane: truck (rear axles 14–30 ft) or tandem, + lane 0.64 klf', name);
    if (R.cont) has(cap.M.html, '90 % of two trucks + lane in the pier regions', name);
    has(cap['fac.fatM'].html, 'one truck, rear axles 30 ft, no lane', name);
    console.log(`       ${name}: ${KEYS.length} captions; g_M ${gs('gM')}, IM ${S.im} %, η ${f3(lf.eta)}, m ${f2(lf.m)}${R.pl ? `, w_PL ${f4(R.pl.w)}` : ''}`);
  });
}

test('the tab HTML: each chart carries its caption under its title; links go to the Loads & LLDF tab, the settings and the steps', () => {
  const { Q, F } = run('ridot'), R = Q.R;
  const h = AU.chart(R.x, [{ name: 'DC1', y: R.st.DC1.M }], { title: 'Moments', unit: 'kip-ft', sup: R.sup, incl: AU.inclHtml(AU.incl('M', Q), 'M') });
  assert.match(h, /<figcaption[^>]*>Moments<\/figcaption><p class="note an-incl" data-incl="M">/);
  assert.match(h, /<a href="#" data-gotab="loads" title="Loads &amp; LLDF tab, girder G2, step df\.s0\.G2\.gM">Loads &amp; LLDF<\/a>/);
  assert.match(h, /data-goto="loads" data-sbset="anl"/); assert.match(h, /data-sbset="own"/);
  ['strI', 'fatI', 'cn'].forEach(v => { const c = W.SBDFactoredUI.card(F, { view: v, chart: AU.chart, incl: k => AU.inclHtml(AU.incl(k, Q, F), k) });
    const nFig = (c.match(/<figure/g) || []).length, nCap = (c.match(/<figure[^>]*><figcaption[^>]*>[^<]*<\/figcaption><p class="note an-incl"/g) || []).length;
    assert.ok(nFig >= 2 && nCap === nFig, `${v}: ${nCap} of ${nFig} charts captioned`);
    if (v === 'strI') assert.match(c, /<p class="note an-incl" data-incl="fac\.R">.*?<\/p><div class="tscroll"><table/); });
});

for (const name of Object.keys(PROJ)) {
  test(`${name}: Report, Analysis section: every figure and table has an "Includes:" note before it; references resolve; KaTeX`, () => {
    const B = W.SBDReportData.compute(PROJ[name](), 0, { src: 'analysis' }), M = W.SBDReportBuild.model(B, {}), doc = W.SharedReport.build(M), T = W.SharedReport.text(doc);
    assert.deepEqual(JSON.parse(JSON.stringify(doc.unresolved)), [], 'unresolved'); assert.deepEqual(JSON.parse(JSON.stringify(doc.dup)), [], 'duplicate anchors');
    assert.ok(!/NaN|undefined|\[object/.test(T));
    const an = M.sections.find(s => s.id === 'an'); let n = 0;
    an.subs.forEach(s => s.items.forEach((it, i) => {
      if (it.type === 'note' && /^Includes:/.test(it.text)) { n++; (it.text.match(/\$[^$]+\$/g) || []).forEach(t => assert.ok(katexOk(t.slice(1, -1)), `KaTeX: ${t}`)); }
      if (it.type !== 'figure' && it.type !== 'table') return;
      assert.ok(s.items.slice(0, i).some(q => q.type === 'note' && /^Includes:/.test(q.text)), `${s.title}: ${it.type} ${it.caption || ''} without an "Includes:" note before it`); }));
    assert.ok(n >= 12, `captions in the Analysis section: ${n}`);
    const noIncl = JSON.stringify(M.sections.map(s => ({ ...s, subs: s.subs.map(q => ({ ...q, items: q.items.filter(i => !(i.type === 'note' && /^Includes:/.test(i.text))) })) })));
    assert.ok(!/Includes:/.test(noIncl), 'only the caption notes mention "Includes:"');
    console.log(`       ${name}: ${n} "Includes:" notes in the Analysis section`);
  });
}
