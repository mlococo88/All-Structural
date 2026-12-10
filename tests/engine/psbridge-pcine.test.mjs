// apps/ps-bridge PCINE-SDB (2026-12-10, engineer's request): the PCI Northeast solid deck beams of the Northeast Deck Beam Guide Details,
// PCINER-25-DB 1st Ed., sheet DB 03 (issue date 12/15/2025), in the section library (engine/sections.js; the moved engine unchanged).
//   (1) the library = the sheet (transcribed here again, every column: W, D, A, I, y_b, y_t, S_t, S_b, weight): y_t = D − y_b; S_t = I / y_t
//       and S_b = I / y_b within 1.5 in³ of the printed (rounding); the weight A × 150 pcf within 0.5 plf except SDB48-21 (printed 1,051,
//       A × 150 = 1,017: flagged in the note); after the MassDOT sections, before Custom; their own picker group;
//   (2) the drawn outline: the W × D rectangle (shear keys and ¾ in chamfers not drawn): the sheet's A 1.4–2.9 % below it, I within 1.3 %;
//   (3) the engine: each computes with the sheet's A, I, y_b; live load distribution type (g) (solid slab, PS-36); self-weight = A w_c;
//       the worked Section properties steps = the engine; the check case SDB48-15 (listed in the PR);
//   (4) the notes stated in the tool (CLAUDE.md §6): the Section properties note (sheet, interior beam, not drawn, the ½ in grinding
//       allowance not deducted, the SDB48-21 weight), the Loads & LLDF note (the guide's 4.6.2.3 equivalent strip against type (f)/(g)),
//       the Girders & strands note, the Report assumptions; the strand grid (DB 08: 2½ in, every 2 in); Auto design does not search them;
//   (5) every existing section: the girder object and outline unchanged (the same as without the PCINE entries).
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBD = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr'].map(n => path.join(APP, `engine/${n}.js`));
const UI = ['outkit', 'vizkit', 'section', 'inputs', 'bridgedl', 'loads'].map(n => path.join(APP, `ui/${n}.js`));
const W = loadShared('steps.js', ...PBD, ...ENG, ...UI, path.join(APP, 'engine/autodesign.js'), 'report.js', ...['fromtab', 'data', 'builders'].map(n => path.join(APP, `report/${n}.js`)));
const G = vm.runInContext('GIRDERS', W), D0 = vm.runInContext('DEFAULTS', W), S = W.PSBSections, J = v => JSON.parse(JSON.stringify(v));
const pc = (a, b) => (a / b - 1) * 100;
const BEFORE = 'fca0f52362ff402fc98976877abcdc6b5b6f0ca8';   // origin/main when PCINE-SDB was made

/* sheet DB 03 as printed: [beam, W, D, A, I, y_b, y_t, S_t, S_b, weight plf] */
const DB03 = [
  ['SDB48-12', 47.50, 12, 562, 6823, 5.99, 6.01, 1135, 1139, 585], ['SDB48-15', 47.50, 15, 700, 13292, 7.49, 7.51, 1770, 1775, 729],
  ['SDB48-18', 47.50, 18, 839, 22912, 8.99, 9.01, 2544, 2548, 874], ['SDB48-21', 47.50, 21, 976, 36309, 10.49, 10.51, 3455, 3461, 1051],
  ['SDB44-12', 43.50, 12, 514, 6247, 5.99, 6.01, 1039, 1043, 535], ['SDB44-15', 43.50, 15, 640, 12167, 7.49, 7.51, 1620, 1624, 667],
  ['SDB44-18', 43.50, 18, 766, 20970, 8.99, 9.01, 2328, 2332, 798], ['SDB44-21', 43.50, 21, 892, 33222, 10.49, 10.51, 3161, 3167, 929],
  ['SDB40-12', 39.50, 12, 466, 5671, 5.99, 6.01, 944, 947, 485], ['SDB40-15', 39.50, 15, 580, 11042, 7.49, 7.51, 1470, 1474, 604],
  ['SDB40-18', 39.50, 18, 694, 19026, 8.99, 9.01, 2112, 2116, 723], ['SDB40-21', 39.50, 21, 808, 30135, 10.49, 10.51, 2867, 2873, 842],
  ['SDB36-12', 35.50, 12, 418, 5095, 5.99, 6.01, 848, 851, 435], ['SDB36-15', 35.50, 15, 520, 9917, 7.49, 7.51, 1321, 1324, 542],
  ['SDB36-18', 35.50, 18, 622, 17082, 8.99, 9.01, 1897, 1899, 648], ['SDB36-21', 35.50, 21, 724, 27048, 10.49, 10.51, 2574, 2578, 754]];
const NAMES = DB03.map(r => `PCINE ${r[0]}`);
const inpOf = name => Object.assign(J(D0), { girder: name, S: 4 });
const gOf = name => W.girderGross(inpOf(name));
function drawn(g) {
  const hp = W.halfPolygon(g), P = hp.concat(hp.slice().reverse().map(p => [-p[0], p[1]]));
  let A = 0, Sy = 0, Ix = 0;
  for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], c = x1 * y2 - x2 * y1; A += c / 2; Sy += (y1 + y2) * c / 6; Ix += (y1 * y1 + y1 * y2 + y2 * y2) * c / 12; }
  if (A < 0) { A = -A; Sy = -Sy; Ix = -Ix; }
  W.sectionVoids(g).forEach(v => { const a = v.type === 'rect' ? v.w * v.h : Math.PI * v.d * v.d / 4, i0 = v.type === 'rect' ? v.w * v.h ** 3 / 12 : Math.PI * v.d ** 4 / 64; A -= a; Sy -= a * v.y; Ix -= i0 + a * v.y * v.y; });
  const yb = Sy / A; return { A, I: Ix - A * yb * yb, yb };
}
/* a project on a PCINE beam: 5 adjacent beams at the beam width, one span L, straight strands on the DB 08 grid */
function projOf(n, L) {
  const e = S.MD[n] || G[n], P = W.PSBModel.newProject(); P.base.girder = n; P.base.harp.n = 0; P.base.ts = 0; P.types.forEach(T => { T.ovr = {}; });
  P.base.rows = [{ n: 10, y: 2.5, nd: 0, dbnd: 0 }]; P.xs.bays = Array(4).fill(e.w / 12); P.spans.lengths = [L || 35];
  return P;
}

test('PCINE-SDB (1): the library = sheet DB 03; the printed columns agree (SDB48-21 weight flagged); after MassDOT, before Custom; own group', () => {
  assert.deepEqual(J(S.ORDER_MD.filter(n => S.MD[n].src.owner === 'PCINE')), NAMES);
  DB03.forEach(([b, w, h, A, I, yb, yt, St, Sb, plf]) => {
    const n = `PCINE ${b}`, e = G[n], m = S.MD[n]; assert.ok(e && m, n);
    assert.deepEqual([e.h, e.w, e.A, e.I, e.yb, e.bw, e.deck, e.solid], [h, w, A, I, yb, w, true, true], n);
    assert.deepEqual([m.src.owner, m.src.fam, m.src.beam, m.src.doc, m.src.dwg, m.src.issued, m.src.plf], ['PCINE', 'solid', b, 'PCINER-25-DB', 'DB 03', '12/15/2025', plf], n);
    assert.ok(Math.abs(h - yb - yt) < 1e-9, `${n}: y_t`); assert.ok(Math.abs(I / yt - St) <= 1.5 && Math.abs(I / yb - Sb) <= 1.5, `${n}: S_t ${I / yt}, S_b ${I / yb}`);
    const wt = A / 144 * 150; if (b === 'SDB48-21') assert.ok(Math.abs(wt - plf) > 30, 'the SDB48-21 printed weight is not A × 150 pcf'); else assert.ok(Math.abs(wt - plf) <= 0.5, `${n}: weight ${wt}`);
    assert.equal(S.group(n), 'PCI Northeast — solid deck beams (PCINER-25-DB sheet DB 03)');
  });
  const keys = Object.keys(G), iC = keys.indexOf('Custom');
  assert.ok(NAMES.every(n => keys.indexOf(n) > keys.indexOf('MassDOT S48-21') && keys.indexOf(n) < iC), 'after the MassDOT deck beams, before Custom');
  assert.equal(keys[iC - 1], 'PCINE SDB36-21');
});

test('PCINE-SDB (2): drawn as the W × D rectangle; the sheet\'s A 1.4–2.9 % below it (keys, chamfers), I within 1.3 %, y_b within 0.2 %', () => {
  const rows = DB03.map(([b, w, h, A, I, yb]) => { const n = `PCINE ${b}`, g = gOf(n), d = drawn(g);
    assert.ok(Math.abs(d.A - w * h) < 1e-6 && Math.abs(d.I - w * h ** 3 / 12) < 1e-6 && Math.abs(d.yb - h / 2) < 1e-9, n + ': the rectangle');
    assert.equal(W.sectionVoids(g).length, 0, n + ': solid');
    return [n, pc(A, d.A), pc(I, d.I), pc(yb, d.yb)]; });
  rows.forEach(([n, dA, dI, dyb]) => assert.ok(dA < -1.3 && dA > -3 && Math.abs(dI) < 1.3 && Math.abs(dyb) < 0.2, `${n}: A ${dA.toFixed(2)} %, I ${dI.toFixed(2)} %, y_b ${dyb.toFixed(2)} %`));
  console.log('    sheet vs drawn rectangle (A, I, y_b %):\n' + rows.map(r => `      ${r[0].padEnd(18)} ${r.slice(1).map(v => (v >= 0 ? '+' : '') + v.toFixed(2)).join('  ')}`).join('\n'));
});

test('PCINE-SDB (3): every PCINE beam computes with the sheet\'s A, I, y_b; type (g) distribution (PS-36); self-weight A w_c; worked = engine; check case SDB48-15', () => {
  for (const n of NAMES) {
    const P = projOf(n), inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)), e = S.MD[n];
    assert.equal(R.error, null, n); assert.equal(R.g.std, n); assert.deepEqual([R.g.A, R.g.I, R.g.yb], [e.A, e.I, e.yb], n);
    assert.ok(R.df.fg && R.df.fg.type === 'g', n + ': type (g)');
    const Wk = W.PSBWorked.section(inp, R); Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), `${n} ${q.id}`));
    assert.deepEqual(J(W.PSBInputCheck.collect(P).errors.map(x => x.msg)), [], n + ': no input error');
  }
  // the check case (PR): SDB48-15, 5 beams at 47.5 in, L = 35 ft, t_s = 0
  const n = 'PCINE SDB48-15', P = projOf(n), inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)), g = R.g;
  assert.ok(Math.abs(g.yt - 7.51) < 1e-9); assert.ok(Math.abs(g.Sb - 13292 / 7.49) < 1e-6 && Math.abs(g.St - 13292 / 7.51) < 1e-6, 'S_b, S_t');
  // self-weight w_g = A / 144 × w_c,DL (Section properties step sec.g.wsw), the same w_c,DL as a MassDOT deck beam of the project
  const P2 = projOf('MassDOT S48-15'), R2 = W.PSBHoldDown.compute(J(W.PSBDesign.inputs(P2))), wcL = R2.g.wsw / (R2.g.A / 144);
  assert.ok(Math.abs(g.wsw - 700 / 144 * wcL) < 1e-12, `self-weight ${g.wsw} = A / 144 × ${wcL}`);
  console.log(`    check case ${n}: A 700 in², I 13,292 in⁴, y_b 7.49 in, y_t ${g.yt} in, S_b ${g.Sb.toFixed(1)} in³, S_t ${g.St.toFixed(1)} in³; w_c,DL ${wcL} kcf; w_g ${g.wsw.toFixed(4)} klf; DF_M ${R.df.dfm}, DF_V ${R.df.dfv} (type ${R.df.fg.type})`);
});

test('PCINE-SDB (4): the notes in the tool (sections, Loads & LLDF, Girders & strands, Report); the DB 08 strand grid; Auto design does not search them', () => {
  const n = 'PCINE SDB48-15', P = projOf(n), inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp));
  const note = S.mdNote(R.g);
  assert.ok(note.startsWith('PCINE SDB48-15: A, I and y<sub>b</sub> from PCI Northeast, Northeast Deck Beam Guide Details PCINER-25-DB, sheet DB 03 (issue date 12/15/2025), SDB48-15, interior beam'), note);
  assert.match(note, /47\.50 × 15 in rectangle: the shear keys and the ¾ in chamfers of sheet DB 01 not drawn/);
  assert.match(note, /½ in concrete grinding allowance[\s\S]*\(no ½ in deducted\)/); assert.ok(!/1,051/.test(note), 'no weight flag on SDB48-15');
  assert.match(S.pcineSec('PCINE SDB48-21'), /prints a weight of 1,051 plf for SDB48-21; A × 150 pcf = 1,017 plf/);
  const df = S.pcineDf(n); assert.match(df, /sheet DB 06/); assert.match(df, /Art\. 4\.6\.2\.3/); assert.match(df, /beam spacing \/ E/); assert.match(df, /X \/ E/); assert.match(df, /type \(f\) \/ \(g\) .* \(PS-36/);
  assert.equal(S.pcineNote('MassDOT S48-15'), ''); assert.equal(S.pcineDf('MassDOT S48-12'), ''); assert.match(S.pcineNote(n), /Auto design does not search the PCI Northeast sections\./);
  // the Section properties tab: the source line and the note
  const html = W.PSBUiSection.output({ P, inp, R, W: { section: W.PSBWorked.section(inp, R) }, ui: {} });
  assert.ok(html.includes('PCINE SDB48-15: A, I and y<sub>b</sub> from PCI Northeast'), 'Section properties note');
  // the Girders & strands tab's shape card and the Loads & LLDF card
  const lds = W.PSBUiLoads.output({ P, inp, R, W: { loads: W.PSBWorked.loads(inp, R) }, ui: {} });
  assert.ok(lds.includes('id="pcineDfNote"') && lds.includes('sheet DB 06'), 'Loads & LLDF note');
  const P2 = projOf('MassDOT S48-15'), i2 = W.PSBDesign.inputs(P2), R2 = W.PSBHoldDown.compute(J(i2)), lds2 = W.PSBUiLoads.output({ P: P2, inp: i2, R: R2, W: { loads: W.PSBWorked.loads(i2, R2) }, ui: {} });
  assert.ok(!lds2.includes('pcineDfNote'), 'no PCINE note on a MassDOT deck beam');
  // the Girders & strands tab's shape card (the note) and the Report's assumptions
  const gs = W.PSBInputsUI.cards('gird', P, R, id => id === 'shape');
  assert.ok(gs.includes('id="secPcineNote"') && gs.includes('Grinding allowance') && gs.includes('data-gotab="lds"'), 'Girders & strands note');
  assert.ok(!W.PSBInputsUI.cards('gird', P2, R2, id => id === 'shape').includes('secPcineNote'), 'not on a MassDOT deck beam');
  const B = W.PSBReportData.compute(P, null), asm = W.PSBReportBuild.model(B).sections.find(q => q.id === 'proj').subs.find(q => /Assumptions/.test(q.title)), at = JSON.stringify(asm);
  assert.ok(at.includes('PCINE SDB48-15: Grinding allowance') && at.includes('sheet DB 06') && at.includes('Auto design does not search the PCI Northeast sections'), 'Report assumptions');
  // the strand grid (DB 08): bottom row 2½ in, every 2 in; a section chosen from the group moves the rows (counts kept)
  assert.deepEqual(J(S.rowGrid(n)), { first: 2.5, step: 2, dwg: 'DB 08', owner: 'PCINE', extrap: false });
  const b = { girder: n, rows: [{ n: 10, y: 2, nd: 0 }, { n: 6, y: 5, nd: 2 }] }, t = S.applyRows(b);
  assert.deepEqual(b.rows.map(r => [r.n, r.y, r.nd]), [[10, 2.5, 0], [6, 4.5, 2]]); assert.match(t, /PCI Northeast strand grid of PCINE SDB48-15 .* PCINER-25-DB sheet DB 08/);
  assert.match(S.rowNote(n), /straight strands only \(no draped strands\), debonding allowed/);
  // Auto design (engine/autodesign.js sections): the PCI Northeast sections are not candidates, for MassDOT or any other owner
  for (const [cur, owner] of [['MassDOT S48-15', 'MassDOT'], ['MassDOT S48-15', 'AASHTO'], ['Deck slab 18×48 (solid)', 'AASHTO'], ['MassDOT S36-12', 'MassDOT']]) {
    const Q = projOf(cur); Q.base.owner = owner; Q.types = W.PSBBridge.newTypes(Q); W.PSBBridge.syncSpans(Q);
    const r = W.PSBAutoDesign.sections(Q, 1, { vars: { section: 'free' }, objective: 'weight' });
    assert.ok(r.list.length >= 1 && !r.list.some(q => /^PCINE /.test(q.name)), `${cur} / ${owner}: ${r.why}: ${r.list.map(q => q.name).join(', ')}`);
  }
});

test('PCINE-SDB (5): every other library section: the names in their order, the girder object, outline and voids as before (sections.js at BEFORE)', () => {
  // the library file before PCINE-SDB (origin/main when the PR was made), read from git; skipped where git history is not available
  let old = null; try { old = execFileSync('git', ['show', `${BEFORE}:apps/ps-bridge/engine/sections.js`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { old = null; }
  if (!old) { console.log(`    skipped: git history without ${BEFORE} (a shallow copy)`); return; }
  const tmp = path.join(os.tmpdir(), `psb-sections-${BEFORE.slice(0, 8)}.js`); fs.writeFileSync(tmp, old);
  const W0 = loadShared('steps.js', ...PBD, ...ENG.map(f => (/sections\.js$/.test(f) ? tmp : f)), ...UI), G0 = vm.runInContext('GIRDERS', W0);
  assert.deepEqual(Object.keys(G).filter(n => !/^PCINE /.test(n)), Object.keys(G0), 'the other names, in their order');
  Object.keys(G0).forEach(n => {
    const i = inpOf(n), a = W.girderGross(i), b = W0.girderGross(J(i));
    assert.deepEqual(J(a), J(b), n); assert.deepEqual(J(W.halfPolygon(a)), J(W0.halfPolygon(b)), n); assert.deepEqual(J(W.sectionVoids(a)), J(W0.sectionVoids(b)), n);
  });
  console.log(`    ${Object.keys(G0).length} sections the same as at ${BEFORE.slice(0, 8)}`);
});
