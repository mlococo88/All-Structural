// apps/ps-bridge Report, the girder-line note of each worked section (GN, 2026-11-28, the engineer's request; display only):
// report/builders.js gnNote / gnNotes. Each result section (the twelve tabs, per worked girder) opens with "Girder checked: G<n> (type …,
// span …)", why that line is worked (this type's governing line, its ratio = the line's governing check in §1's lines table; or its only
// line), and for each check group of the section the type's worst line for that group, read here from the engine's per-check worst lines
// (engine/bridge.js types[].gov), not from the Summary model; a different line links to §1's lines table. Rating: the lowest RF.
//   1. 'gov' (each type on its governing line): every result section has the note, no other section has one; the line, type, span and
//      ratio are the worked unit's; each group's worst line = the engine's; at least one group's worst line is another line (the case
//      tested), with a link to §1's lines table that resolves; a tie names both lines;
//   2. 'all' (every line in full): the note names the line worked only;
//   3. §1 left out: no link into it, the text says so;
//   4. one girder (the tab cases): every result section has the note; the Executive summary, Summary, Project, Basis, BOM, Sign-off none;
//   5. the note changes nothing else: the report text without the note lines is the same with the notes removed from the model.
// Made-up bridges only.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', 'report.js', ...PBDF,
  ...['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'legacy', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr', 'rating-along'].map(n => path.join(APP, `engine/${n}.js`)),
  ...['inputs', 'vizkit', 'vizalong', 'outkit', 'section', 'loads', 'analysis', 'strands', 'losses', 'stresses', 'flexure', 'shear', 'endzone', 'camber', 'handling', 'deck', 'rating', 'dash', 'summary', 'bridgedl'].map(n => path.join(APP, `ui/${n}.js`)),
  ...['fromtab', 'data', 'builders'].map(n => path.join(APP, `report/${n}.js`)));
const M = W.PSBModel, RB = W.PSBReportBuild, SR = W.SharedReport, DU = W.PSBDashUI, fx = W.PSBOutKit.fx;
const J = v => JSON.parse(JSON.stringify(v));
const TABS = Object.keys(RB.TABS);
/* the made-up bridge: NEXT 24F, 50 ft simple span, four lines at unequal spacing, Interior S1 on G2–G3, Exterior S1 (f′c 9 ksi) on G1, G4 */
function next4(bays) {
  const P = M.newProject(); P.project.name = 'NEXT 24F four-line girder note test (made up)';
  P.xs.nb = 4; P.xs.bays = bays || [7.5, 8, 9]; P.xs.ohL = 1; P.xs.ohR = 2; P.spans.lengths = [50];
  Object.assign(P.base, { girder: 'NEXT 24F', L: 50, S: 8, ts: 6, harp: { n: 0, yEnd: 16, yMid: 8, frac: 0.4 }, nGirders: 4,
    rows: [{ n: 10, y: 2, dbnd: 0, nd: 0 }, { n: 10, y: 4, dbnd: 10, nd: 4 }, { n: 4, y: 6, dbnd: 0, nd: 0 }, { n: 4, y: 20, dbnd: 0, nd: 0 }] });
  P.base.opt.relAs = 2.5;
  P.types = [{ id: 'T1', label: 'Interior S1', span: 1, lines: [2, 3], ovr: {} }, { id: 'T2', label: 'Exterior S1', span: 1, lines: [1, 4], ovr: { 'mat.fc': 9 } }]; P.design = { g: 2, s: 1 };
  return M.importJSON(M.exportJSON(P)).project;
}
const build = (P, mode, opt) => { const B = W.PSBReportData.compute(P, null, mode); assert.equal(B.err, ''); const Mo = RB.model(B, opt || {}), doc = SR.build(Mo); return { B, Mo, doc, T: SR.text(doc) }; };
const clean = (r, tag) => { assert.deepEqual(J(r.doc.unresolved), [], tag + ': references'); assert.deepEqual(J(r.doc.dup), [], tag + ': anchors'); assert.ok(!/NaN|undefined|\[object|§\?/.test(r.T), tag + ': text'); };
const tabOf = s => { const m = /^([a-z]+)(?:-u(\d+))?$/.exec(s.id || ''); return m && TABS.includes(m[1]) ? { tab: m[1], u: m[2] == null ? null : +m[2] } : null; };
/* the engine's worst line of a check group for a girder type: over the type's per-check worst lines (engine/bridge.js t.gov, SB-5), the
   largest ratio, the first check in the engine's order on a tie (the Summary tab's rule) */
function engWorst(B, k, gp) {
  const t = B.all.types.find(q => q.k === k); let b = null;
  Object.values(t.gov).forEach(v => { if (!gp.checks.some(([n]) => n === v.c.n)) return; if (!b || v.c.r > b.c.r) b = v; });
  return b;
}
const lineR = (B, k, g, gp) => B.all.cells.find(c => c.k === k && c.g === g).R.checks.filter(q => gp.checks.some(([n]) => n === q.n)).reduce((a, q) => Math.max(a, q.r), -Infinity);

test('GN 1: each worked section names the line it checks; each group\'s worst line is the engine\'s, linked to §1\'s lines table', () => {
  const P = next4(), r = build(P, 'gov'); clean(r, 'gov');
  const ln = r.doc.index.get('rs.lines'); assert.ok(ln && ln.sub, '§1 lines table has its anchor');
  const SM = W.PSBSummaryUI.model(P, r.B.all); let nOther = 0, nSame = 0, nTie = 0, nSec = 0;
  r.Mo.sections.forEach(s => {
    const w = tabOf(s); if (!w) { assert.ok(!s.note || !/^Girder checked/.test(s.note), s.id + ': no note'); return; }
    nSec++; const u = r.B.units[w.u], T = SM.types.find(t => t.k === u.k), z = T.lines.find(q => q.c.g === u.g);
    assert.ok(s.note.startsWith(`Girder checked: G${u.g} (type ${u.label}, span ${u.s}), this type's governing line (ratio ${fx(z.gov.q.r, 3)}).`), s.id + ': ' + s.note);
    assert.equal(z.gov.q.r, Math.max(...u.R.checks.map(q => q.r).filter(Number.isFinite)), 'the ratio is the line\'s largest check ratio');
    DU.GROUPS.filter(gp => gp.tab === w.tab && !gp.input).forEach(gp => {
      const e = engWorst(r.B, u.k, gp); if (!e) { assert.ok(!s.note.includes(gp.name + ':'), s.id + ' ' + gp.name); return; }
      const my = lineR(r.B, u.k, u.g, gp);
      if (e.g === u.g) { nSame++; assert.ok(s.note.includes(`${gp.name}: G${u.g} is also the worst line for this check (ratio ${fx(e.c.r, 3)}).`), s.id + ' ' + gp.name); }
      else if (my === e.c.r) { nTie++; assert.ok(s.note.includes(`${gp.name}: G${u.g} is also the worst line for this check (ratio ${fx(e.c.r, 3)}; the same ratio on G${e.g}, the line the engine names).`), s.id + ' ' + gp.name); }
      else { nOther++; assert.ok(my < e.c.r);
        assert.ok(s.note.includes(`${gp.name}: worst line for this check: G${e.g}, ratio ${fx(e.c.r, 3)} (${e.c.n}); see [[rs.lines]] lines table.`), s.id + ' ' + gp.name + ': ' + s.note); }
    });
    if (w.tab === 'rt' && T.rf) assert.match(s.note, new RegExp(`Rating: (G${u.g} also has|this type's lowest inventory rating factor is on G${T.rf.g})`));
  });
  assert.equal(nSec, TABS.length * r.B.units.length, 'every result section of every worked girder');
  assert.ok(nOther > 0 && nSame > 0 && nTie > 0, `the cases tested: other ${nOther}, same ${nSame}, tie ${nTie}`);
  assert.ok(r.T.includes(`see §${ln.n} lines table`), 'the printed reference names §1\'s subsection');
  // the html: the note under the section heading, the link to the lines table
  const H = SR.html(r.doc, { lazy: false }); assert.ok(H.includes(`see <a href="#${ln.anchor}" class="rp-see rp-seen" data-rpjump="rs.lines">§${ln.n}</a> lines table`), 'the link in the app');
});

test('GN 2: "every girder line in full": the note names the line worked only', () => {
  const r = build(next4(), 'all'); clean(r, 'all');
  r.Mo.sections.forEach(s => { const w = tabOf(s); if (!w) return; const u = r.B.units[w.u]; assert.equal(s.note, `Girder checked: G${u.g} (type ${u.label}, span ${u.s}).`, s.id); });
});

test('GN 3: §1 left out: no link into it, the text says so', () => {
  const r = build(next4(), 'gov', { include: { sum: false } }); clean(r, 'no sum');
  const ns = r.Mo.sections.filter(s => tabOf(s) && /worst line for this check: G/.test(s.note)); assert.ok(ns.length);
  ns.forEach(s => { assert.ok(!s.note.includes('[[rs.lines]]')); assert.match(s.note, /see the lines table of the Summary of checks \(section not included\)/); });
});

test('GN 4: one girder (the tab cases): every result section has the note, the other sections none', () => {
  const CS = TAB_CASES(() => M.defaultProject());
  Object.entries(CS).forEach(([n, P]) => { const r = build(P, 'gov'); clean(r, n);
    let k = 0; r.Mo.sections.forEach(s => { if (tabOf(s)) { k++; assert.match(s.note, /^Girder checked: (G\d+ \(type .+, span \d+\)|the design girder .*, span \d+)[,.]/, n + ' ' + s.id); } else assert.ok(!s.note, n + ' ' + s.id); });
    assert.equal(k, TABS.length * (r.B.multi ? r.B.units.length : 1), n); });
});

test('GN 5: the note changes nothing else in the report', () => {
  [[next4(), 'gov', {}], [next4(), 'all', {}], [next4([8, 8, 8]), 'gov', { rtApp: true }]].forEach(([P, mode, o]) => {
    const r = build(P, mode, o), strip = t => t.split('\n').filter(l => !/^Girder checked: /.test(l)).join('\n');
    const Mo2 = { ...r.Mo, sections: r.Mo.sections.map(s => (tabOf(s) ? { ...s, note: undefined } : s)) };
    assert.equal(strip(r.T), SR.text(SR.build(Mo2)), mode);
  });
});
