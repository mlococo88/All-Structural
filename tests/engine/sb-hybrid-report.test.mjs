// Steel Bridge Report: Hybrid girder section (HYB, 2026-12-08, engineer's request; report and display only, no existing result changed).
// The section (key hyb, after Section properties) is written only for a project with a hybrid section: a plate segment whose web F_y differs
// from a flange's (report/builders.js hybOf). It quotes the section cards' R_h steps (engine/sections.js hybrid, the same step objects), lists
// every step of the flexure, constructibility, splice and rating work whose expression has R_h, and adds one NEW requirement check,
// AASHTO LRFD 10th Ed. Art. 6.10.1.3 (engine/sections.js webMin: F_yw ≥ max(0.70F_yf,max, 36 ksi); pass / fail, no ratio). HYB-1 (engineer
// decision 2026-12-08): that requirement now enters the verdict (Executive summary, Summary of governing ratios, Summary tab), linked to its
// step in this section; the web F_y used is capped at 1.20 F_yf,min (worked here as hyb/fyw.Fywu; tests/engine/sb-hyb-cap.test.mjs).
//   CHECK CASE (the built-in bridge, top flange 50W, bottom flange HPS70W, web 50W): segment 1 (16 × 3/4 top, 60 × 9/16 web, 16 × 1 1/8
//   bottom), positive flexure, short-term composite: D_n = 53.975 in (bottom), β = 2(53.975)(0.5625)/18.00 = 3.3734, the bottom flange
//   yields first: f_n = 70 ksi, ρ = 50/70 = 0.71429, R_h = (12 + 3.3734(3(0.71429) − 0.71429³))/(12 + 2(3.3734)) = 17.9993/18.7469 = 0.96013
//   (tests/engine/sb-rhyb.test.mjs: 0.96013 at 55 ft). Art. 6.10.1.3: 50 ≥ max(0.70(70), 36) = 49 ksi: OK. Flanges HPS70W, web 36: 36 < 49: NG.
//   The default project (one grade, 50W): no section, the section list and the report as before.
// Made-up bridges only (the app's built-in example).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/rolled.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js', 'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
W.SBDReportData.install();
const M = W.SBDModel, RB = W.SBDReportBuild, SEC = W.SBDSections, J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const prj = (top, bot, web, owner) => { const P = J(M.defaultProject()); if (top) P.materials.steel = { top, bot, web }; if (owner) P.ownerRules = owner === 'RIDOT' ? { owner, eta: { D: 'no', R: 'no', I: 'no', eD: 1, eR: 1, eI: 1 } } : { owner, eta: {} }; return P; };
const memo = new Map(), get = (k, f) => (memo.has(k) ? memo.get(k) : (memo.set(k, f()), memo.get(k)));
const build = (P, o) => { const B = W.SBDReportData.compute(P, 0), Md = RB.model(B, { detail: 'gov', ...(o || {}) }), doc = W.SharedReport.build(Md); return { B, Md, doc, txt: W.SharedReport.text(doc) }; };
const hy = () => get('hy', () => build(prj('50W', 'HPS70W', '50W')));
const sec = Md => Md.sections.find(s => s.id === 'hyb');
const subOf = (Md, id) => sec(Md).subs.find(q => q.id === id);
const tblOf = (Md, id, n) => subOf(Md, id).items.filter(i => i && i.type === 'table')[n || 0];
const cellT = c => (c && typeof c === 'object' ? c.t : c);
const figN = s => JSON.stringify(s).replace(/Figure \d+\.\d+: /g, 'Figure #: ').replace(/"no":"\d+\.\d+"/g, '"no":"#"');   // the figure numbers follow the section number

test('HYB: hybOf, the section list (after Section properties only for a hybrid project) and the section\'s place', () => {
  const P0 = prj(), P1 = prj('50W', 'HPS70W', '50W');
  assert.equal(RB.hybOf(P0).on, false); assert.equal(RB.sectionsOf(P0), RB.SECTIONS, 'homogeneous: the list as before (the same array)');
  assert.equal(RB.hybOf(prj('50W', '50', 'HPS50W')).on, false, 'grades of one F_y (50 ksi) are not hybrid');
  for (const g of [['50W', 'HPS70W', '50W'], ['HPS70W', 'HPS70W', '50W'], ['50W', '50W', 'HPS70W'], ['HPS70W', 'HPS70W', '36']]) assert.equal(RB.hybOf(prj(...g)).on, true, g.join('/'));
  const ids = RB.sectionsOf(P1).map(s => s[0]); assert.equal(ids.length, RB.SECTIONS.length + 1); assert.equal(ids[ids.indexOf('sec') + 1], 'hyb');
  assert.equal(RB.SECTIONS.length, 20, 'SECTIONS itself unchanged');   // 20: + the design-basis appendix (DBAS, 2026-12-09)
  const { Md, doc } = hy(); assert.deepEqual(J(doc.unresolved), []);
  const s = Md.sections.map(q => q.id); assert.equal(s[s.indexOf('sec') + 1], 'hyb');
  assert.deepEqual(J(sec(Md).subs.map(q => q.id)), ['w', 'lim', 'rh', 'use', 'own', 'sum']);
});

test('HYB: grades table, the Art. 6.10.1.3 requirement (new check) and the F_yw note', () => {
  const { Md, B } = hy(), T = tblOf(Md, 'w'), rows = T.rows.map(r => r.cells.map(cellT));
  assert.equal(rows.length, B.P.girders.reduce((a, g) => a + g.segments.length, 0));
  rows.forEach(r => { assert.equal(r[4], '50W (50 ksi)'); assert.equal(r[5], 'HPS70W (70 ksi)'); assert.equal(r[6], '50W (50 ksi)'); assert.equal(r[7], 'Yes'); });
  const st = subOf(Md, 'lim').items.find(i => i && i.type === 'steps').steps; assert.equal(st.length, 1);
  assert.equal(st[0].id, 'hyb.Fyw'); assert.equal(st[0].value, 'OK'); assert.equal(st[0].ok, true); assert.match(st[0].ref, /Art\. 6\.10\.1\.3$/);
  const w = SEC.webMin({ Fyt: 50, Fyb: 70, Fyw: 50 }); assert.equal(w.need, 49); assert.equal(w.ok, true);
  const n = SEC.webMin({ Fyt: 70, Fyb: 70, Fyw: 36 }); assert.equal(n.need, 49); assert.equal(n.ok, false); assert.equal(n.steps[0].value, 'NG');
  assert.equal(SEC.webMin({ Fyt: 50, Fyb: 50, Fyw: 36 }).need, 36, '0.70(50) = 35 < 36: 36 governs');
  // HYB-1 (2026-12-08): the note on the web F_y used (min(F_yw,spec, 1.20F_yf,min); 50W web, flanges 50W / HPS70W: 50 ksi, not limited) and the verdict
  assert.ok(subOf(Md, 'lim').items.some(i => i && i.type === 'note' && /min\(\$F_\{yw,spec\}\$, 1\.20\$F_\{yf,min\}\$\) = 50\.00 ksi \(the web is not stronger than a flange: not limited\)/.test(i.text)));
  assert.ok(subOf(Md, 'lim').items.some(i => i && i.type === 'note' && /It enters the verdict/.test(i.text)));
  assert.ok(!subOf(Md, 'lim').items.some(i => i && i.type === 'note' && /WARNING: web yield strength limited/.test(i.text)), 'no cap warning: the web is not the stronger');
});

test('HYB: R_h quoted from the section cards (the same step objects and values) and the summary table, hand check', () => {
  const { Md, B } = hy(), rh = subOf(Md, 'rh').items.filter(i => i && i.type === 'steps');
  // every card's R_h steps quoted: each composite (cn / cr) case and one steel case per segment
  const want = []; const seen = new Set();
  B.sec.cards.forEach(q => [[q.region === 'pos' ? 'cn' : 'cr'], ['s']].forEach(([tag]) => { const k = `${q.i}.${tag}`; if (seen.has(k)) return; seen.add(k); want.push({ q, tag }); }));
  assert.equal(rh.length, want.length);
  want.forEach(({ q, tag }, i) => { const L = q.c.steps.filter(t => t.id.startsWith(`rh.${tag}.`)); assert.equal(rh[i].scope, `hyb@${q.i}.${tag}`); assert.equal(rh[i].steps.length, L.length);
    rh[i].steps.forEach((t, j) => assert.equal(t, L[j], 'the card\'s own step object'));
    const v = L.find(t => t.id === `rh.${tag}.Rh`).value; assert.equal(v, tag === 's' ? q.c.RhSteel : q.c.Rh, 'the card\'s R_h'); });
  // hand check, segment 1 positive flexure
  const c0 = B.sec.cards[0].c, g = id => c0.steps.find(t => t.id === 'rh.cn.' + id).value;
  near(g('Dn'), 53.975, 1e-3, 'D_n'); near(g('beta'), 3.3734, 1e-4, 'beta'); assert.equal(g('fn'), 70); near(g('rho'), 50 / 70, 1e-12, 'rho'); near(g('Rh'), 0.96013, 1e-5, 'R_h');
  // summary: one row per case, the R_h cell = the card value (3 decimals) and linked to its quoted step; the flexure locations without a card
  const S = tblOf(Md, 'sum'), first = S.rows[0].cells;
  assert.equal(cellT(first[6]), '0.960'); assert.equal(first[6].key, 'hyb@0.cn/rh.cn.Rh'); assert.equal(cellT(first[2]), '53.975'); assert.equal(cellT(first[3]), '70.00');
  want.forEach(({ q, tag }, i) => assert.equal(cellT(S.rows[i].cells[6]), W.SharedUnits.fmt(tag === 's' ? q.c.RhSteel : q.c.Rh, 3)));
  const extra = S.rows.slice(want.length); assert.ok(extra.length >= 1, 'a negative-flexure location in a segment without a negative card');
  extra.forEach(r => { const k = r.cells[6].key, [sc] = k.split('/'), F = B.flex.rows[+sc.split('@')[1]]; assert.match(k, /^flex@\d+\/rh\.c[nr]\.Rh$/); assert.equal(cellT(r.cells[6]), W.SharedUnits.fmt(F.Rh, 3)); });
});

test('HYB: where R_h enters (every module step with R_h, linked) and where it does not', () => {
  const { Md, doc } = hy(), U = tblOf(Md, 'use', 0), rows = U.rows.map(r => r.map(cellT));
  const need = ['Flexure: Service II permanent deformations, top flange', 'Flexure: Continuous span limit', 'Flexure: Flange local buckling resistance', 'Flexure: Lateral-torsional buckling resistance',
    'Flexure: Nominal web bend-buckling resistance', 'Constructibility: GS15, bottom flange (tension) yielding'];
  need.forEach(n => assert.ok(rows.some(r => r[0] === n), n));
  assert.ok(rows.some(r => /^Constructibility: GS14/.test(r[0])));
  rows.forEach(r => { assert.match(r[1], /R_\{h\}/); assert.match(r[3], /\[\[(flex|cn|spl|rt)@/); });
  const not = tblOf(Md, 'use', 2).rows.map(r => r.map(cellT)); assert.deepEqual(J(not.map(r => r[0].replace(/ \(.*$/, ''))), ['Shear', 'Web bend-buckling, the other limit', 'Plastic moment', 'Load rating, Service II, composite', 'Fatigue, shear connectors, welds, stiffeners, cross-frames']);
  assert.match(not[0][2], /\[\[sh\./); assert.match(not[2][2], /\[\[sec@\d+\.(pos|neg)\/pl\.(pos|neg)\.Mp\]\]/); assert.match(not[3][2], /\[\[rt@\d+\/rt\.Rh\]\]/);
  assert.deepEqual(J(doc.unresolved), []);
});

test('HYB: owner rules (CTDOT hybrid warning, RIDOT HPS warning) and the failing 6.10.1.3 requirement, now in the verdict (HYB-1)', () => {
  const C = build(prj('HPS70W', 'HPS70W', '36', 'CTDOT')), own = subOf(C.Md, 'own').items;
  assert.ok(own.some(i => i.warn && /^WARNING .*CTDOT BRSDM V2 6\.10\.1\.3: Hybrid I-girders should be avoided/.test(i.text)));
  assert.equal(subOf(C.Md, 'lim').items.find(i => i && i.type === 'steps').steps[0].value, 'NG');
  assert.ok(subOf(C.Md, 'lim').items.some(i => i && i.warn && /below the Art\. 6\.10\.1\.3 minimum of 49\.00 ksi/.test(i.text) && /This fails the verdict/.test(i.text)));
  assert.ok(!C.Md.gov.some(q => /6\.10\.1\.3|Hybrid/.test(`${q.grp} ${q.check}`)), 'not a governing ratio row (no ratio)');
  // HYB-1 (engineer decision 2026-12-08): the N.G. is a FAIL row of the Executive summary and of the Summary of governing ratios, linked to its step
  const exT = C.Md.sections.find(s => s.id === 'exec').subs[0].items.find(i => i && i.type === 'table'), exR = exT.rows.find(r => /Art\. 6\.10\.1\.3/.test(r.cells[0]));
  assert.ok(exR, 'Executive summary row'); assert.equal(exR.cells[5], 'FAIL'); assert.equal(exR.cells[4].t, 'N.G.'); assert.equal(exR.cells[4].key, 'hyb/hyb.Fyw'); assert.equal(exR.cls, 'gov');
  const smT = C.Md.sections.find(s => s.id === 'sum').subs[0].items.find(i => i && i.type === 'table'), smR = smT.rows.find(r => r.cells[0] === 'Hybrid girder');
  assert.ok(smR, 'Summary of governing ratios row'); assert.equal(smR.cells[4], 'NG'); assert.equal(smR.cells[3].t, 'N.G.');
  assert.deepEqual(J(C.doc.unresolved), []);
  const R = build(prj('50W', '50W', 'HPS70W', 'RIDOT')); assert.ok(subOf(R.Md, 'own').items.some(i => i.warn && /RIDOT BDM 6\.2\.1: High performance steel .*HPS70W \(web\)/.test(i.text)));
  // HYB-1: HPS70W web with 50W flanges: the cap applies (F_yw used 60 ksi), a WARNING and the worked step hyb/fyw.Fywu
  assert.ok(subOf(R.Md, 'lim').items.some(i => i && !i.warn && i.type === 'note' && /This project: web 70 ksi, top flange 50 ksi, bottom flange 50 ksi/.test(i.text) && /= 60\.00 ksi \(limited\)/.test(i.text)));
  assert.ok(subOf(R.Md, 'lim').items.some(i => i && i.warn && /WARNING: web yield strength limited/.test(i.text) && /\[\[hyb\/fyw\.Fywu\]\]/.test(i.text)));
  const st = subOf(R.Md, 'lim').items.find(i => i && i.type === 'steps').steps; assert.deepEqual(J(st.map(s => s.id)), ['hyb.Fyw', 'fyw.Fywu']); assert.equal(st[1].value, 60);
  assert.ok(subOf(hy().Md, 'own').items.some(i => !i.warn && /No owner rule on hybrid girders/.test(i.text)));
});

test('HYB: every other section unchanged (the section left out), the Summary\'s cells model, the default project', () => {
  const { B } = hy(), Md = RB.model(B, { detail: 'gov' }), off = RB.model(B, { detail: 'gov', include: { hyb: false } });   // fresh models (SharedReport.build marks the items of the one it builds)
  assert.ok(!off.sections.some(s => s.id === 'hyb'), 'left out when unticked');
  // HYB-1: with the section left out, the Art. 6.10.1.3 rows of the Executive summary and the Summary keep their value without a link
  const noLk = s => s.replace(/"key":"hyb\/hyb\.Fyw"/g, '"key":null');
  // DBAS (2026-12-09): the design-basis appendix lists the sections included, so it differs by the Hybrid girder's entry: compared without it
  const noA = L => L.filter(s => s.id !== 'dbas');
  assert.equal(noLk(figN(noA(Md.sections.filter(s => s.id !== 'hyb')))), figN(noA(off.sections)), 'every other section the same (figure numbers aside)');
  assert.equal(JSON.stringify(Md.gov), JSON.stringify(off.gov));
  assert.ok(!RB.model(B, { detail: 'gov', cells: true }).sections.some(s => s.id === 'hyb'), 'not in the Summary\'s cells model');
  const D = build(prj()); assert.ok(!sec(D.Md)); assert.deepEqual(J(D.Md.sections.map(s => s.id)), J(RB.SECTIONS.map(s => s[0])));
});
