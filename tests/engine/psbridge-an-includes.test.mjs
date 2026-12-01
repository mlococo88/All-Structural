// INCL (2026-12-01; engineer: "the analysis tab of the two bridge apps should clearly show what factors are being included in each table
// and graph"): the "Includes:" line of every table and graph of the PS Bridge Analysis tab (apps/ps-bridge/ui/analysis.js incl) and of the
// Report's Analysis section (report/fromtab.js reads the tab's cards; report/builders.js tabSec keeps a graphic's line with its figures).
// 1. Every card with a table, a key-value list or a graphic starts with its caption; its values are the engine's (data-ev paths): DF_M = R.dfm,
//    DF_V = R.dfv, interior / exterior = R.df.ext, the governing method (lever rule / rigid section / e × interior / equations), the skew
//    factor R.df.skM, η = R.own.eta, m = R.own.mLL (owner rules), w_PL = R.pl.w, IM 33 % on the truck and tandem.
// 2. Designs: the 19 designs of psbridge-tab-cases.mjs (simple, continuous, NEXT, box, RIDOT, MassDOT, CTDOT, entered DF, entered LL) and a
//    bridge with a sidewalk (the pedestrian load).
// 3. Report: in the Analysis section every table and key-value list has an "Includes:" note before it; references resolve; KaTeX; no NaN.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js'));
const APP = path.join(ROOT, 'apps/ps-bridge');
// the app's own scripts in index.html's order (not the 3D view, the GitHub sync, the project list UI or the PDF writer, which need a page)
const LIST = [...fs.readFileSync(path.join(APP, 'index.html'), 'utf8').matchAll(/^\s*'((?:engine|ui|report|\.\.\/\.\.\/shared)\/[^']+\.js)'/gm)].map(m => path.join(APP, m[1]))
  .filter(f => !/view3d|github-sync|projects-ui|report-pdf|ui\/lists\.js|ui\/plan\.js/.test(f));
const W = loadShared(...LIST);
const M = W.PSBModel, A = W.PSBUiAnalysis, fx = W.PSBOutKit.fx;
const katexOk = t => { try { katex.renderToString(t, { ...W.SharedSteps.katexOpt, throwOnError: true, strict: 'error' }); return true; } catch (e) { return false; } };
const sidewalk = () => { const P = M.newProject(); P.xs.dl.method = 'massdot'; P.xs.dl.swL = { w: 6, t: 9 }; P.xs.dl.ped = 75; return P; };
const CASES = Object.assign({ 'bridge with a 6 ft sidewalk (pedestrian load)': sidewalk() }, TAB_CASES(() => M.defaultProject()));
const evs = h => Object.fromEntries([...h.matchAll(/<span data-ev="([^"]+)" data-d="(\d+)"[^>]*>([^<]*)<\/span>/g)].map(m => [m[1], m[3]]));
const cards = html => [...html.matchAll(/<section class="sec[^"]*"[^>]*><div class="secHead">([\s\S]*?)<\/div><div class="secBody">([\s\S]*?)<\/div><\/section>/g)].map(m => ({ title: m[1], body: m[2] }));

let nPL = 0, nOwn = 0, nExt = 0;
for (const [name, P] of Object.entries(CASES)) {
  test(`${name}: every Analysis table and graph has its "Includes:" line, with the engine's values; the Report has them`, () => {
    const B = W.PSBReportData.compute(P, null); assert.equal(B.err, '', name);
    const R = B.R, inp = B.inp, ctx = { P: B.P, inp, R, W: B.W, ui: {} }, html = A.output(ctx);
    let n = 0;
    cards(html).forEach(c => { if (!/<table|class="kv"|id="gfx_an"/.test(c.body) || /^Worked steps/.test(c.title)) return; n++;
      assert.match(c.body, /^\s*<p class="note an-incl" data-incl="[a-z]+"><b>Includes:<\/b> /, `${name}: card "${c.title}" without its caption first`); });
    assert.ok(n >= 3, `${name}: captioned cards ${n}`);
    const caps = Object.fromEntries([...html.matchAll(/<p class="note an-incl" data-incl="([a-z]+)">([\s\S]*?)<\/p>/g)].map(m => [m[1], m[2]]));
    ['gfx', 'used', 'fe', 'sel'].forEach(k => assert.ok(caps[k], `${name}: caption ${k}`));
    if (R.cont) assert.ok(caps.cont, `${name}: continuity caption`);
    if (R.useExt) assert.ok(caps.imp, `${name}: imported demands caption`);
    Object.entries(caps).forEach(([k, t]) => assert.ok(!/NaN|undefined|\[object/.test(t), `${name} ${k}`));
    assert.ok(A.incl(ctx, 'elev').includes('Includes:'), 'the elevation caption (its figure, screen only)');
    const fe = caps.fe, v = evs(fe), ld = inp.loads;
    if (!R.useExt && (ld.llAuto || R.fe)) { assert.equal(v.dfm, fx(R.dfm, 4), `${name}: DF_M`); assert.equal(v.dfv, fx(R.dfv, 4), `${name}: DF_V`); }
    assert.equal(v['own.eta'] || '1.0000', fx(R.own ? R.own.eta : 1, 4), `${name}: η`);
    const m = R.own ? R.own.mLL : 1; if (m !== 1) { nOwn++; assert.equal(v['own.mLL'], fx(m, 2)); assert.match(fe, / on LL\+IM/); }
    assert.match(fe, /M<sub>u<\/sub>, V<sub>u<\/sub> = Strength I, factored: η\(1\.25 DC \+ 1\.50 DW \+ 1\.75 m LL\+IM\)/);
    assert.match(fe, /unfactored, no η, no m/);
    if (!R.useExt && (ld.llAuto || R.fe)) {
      assert.match(fe, /IM 33 % on the truck and tandem only, not the lane/, name);
      const df = R.df, ext = !!df.ext; if (ext) nExt++;
      if (ld.dfAuto) { assert.ok(fe.includes(ext ? 'lanes per girder: exterior' : 'lanes per girder: interior'), `${name}: interior / exterior`);
        const eq = x => Math.abs(x - df.dfmRaw) < 1e-9, how = !ext ? 'interior equations' : eq(df.lever) ? 'lever rule with one lane, multiple presence m = 1.2' : eq(df.rigid) ? 'rigid cross-section' : 'e × the interior';
        assert.ok(fe.includes(how), `${name}: method ${how}`);
        if (Math.abs(df.skM - 1) > 1e-9) assert.ok(fe.includes(`skew reduction r<sub>M</sub> = ${fx(df.skM, 4)}`), `${name}: r_M`); }
      else assert.match(fe, /entered \(Loads tab; multiple presence as entered\)/);
      if (R.fe) assert.match(fe, /90 % of two trucks \+ lane/);
    }
    if (R.pl && R.pl.w > 0) { nPL++; assert.equal(v['pl.w'], fx(R.pl.w, 4), `${name}: w_PL`); assert.match(fe, /in M<sub>LL<\/sub>, V<sub>LL<\/sub> \(no DF, no IM\)/); }
    else assert.match(fe, /no pedestrian load|not added/);
    const Mo = W.PSBReportBuild.model(B), doc = W.SharedReport.build(Mo), T = W.SharedReport.text(doc);
    assert.deepEqual(JSON.parse(JSON.stringify(doc.unresolved)), [], 'unresolved'); assert.ok(!/NaN|undefined|\[object/.test(T));
    const an = Mo.sections.filter(s => s.id === 'an' || /^an-u\d+$/.test(s.id)); let nI = 0;   // a bridge report: one Analysis section per girder type (an-u<k>)
    assert.ok(an.length, `${name}: an Analysis section`);
    [].concat(...an.map(q => q.subs)).forEach(s => { const it = s.items, first = it.findIndex(i => i.type === 'table' || i.type === 'kv');
      it.filter(i => i.type === 'note' && /^Includes:/.test(i.text)).forEach(i => { nI++; (i.text.match(/\$[^$]+\$/g) || []).forEach(t => assert.ok(katexOk(t.slice(1, -1)), `KaTeX ${t}`)); });
      if (first >= 0) assert.ok(it.slice(0, first).some(i => i.type === 'note' && /^Includes:/.test(i.text)), `${name}: Report "${s.title}" without its caption`); });
    assert.ok(nI >= 3, `${name}: Report captions ${nI}`);
  });
}
test('the designs cover the pedestrian load, an owner m and an exterior line', () => {
  assert.ok(nPL >= 1, 'pedestrian load'); assert.ok(nOwn >= 1, 'owner m'); assert.ok(nExt >= 1, 'exterior');
  console.log(`       ${Object.keys(CASES).length} designs: ${nPL} with a pedestrian load, ${nOwn} with an owner m, ${nExt} exterior`);
});
