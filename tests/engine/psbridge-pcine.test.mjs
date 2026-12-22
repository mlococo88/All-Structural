// apps/ps-bridge PCINE-SDB (2026-12-10, engineer's request): the PCI Northeast solid deck beams of the Northeast Deck Beam Guide Details,
// PCINER-25-DB 1st Ed., sheet DB 03 (issue date 12/15/2025), in the section library (engine/sections.js; the moved engine unchanged).
//   (1) the library = the sheet (transcribed here again, every column: W, D, A, I, y_b, y_t, S_t, S_b, weight): y_t = D − y_b; S_t = I / y_t
//       and S_b = I / y_b within 1.5 in³ of the printed (rounding); the weight A × 150 pcf within 0.5 plf except SDB48-21 (printed 1,051,
//       A × 150 = 1,017: flagged in the note); after the MassDOT sections, before Custom; their own picker group;
//   (2) the drawn outline: the W × D rectangle (shear keys and ¾ in chamfers not drawn): the sheet's A 1.4–2.9 % below it, I within 1.3 %;
//   (3) the engine: each computes with the sheet's A, I, y_b; live load distribution PCI sheet DB 06 (PCINE-SDB-2; type (g) before); self-weight = A w_c;
//       the worked Section properties steps = the engine; the check case SDB48-15 (listed in the PR);
//   (4) the notes stated in the tool (CLAUDE.md §6): the Section properties note (sheet, interior beam, not drawn, the ½ in grinding
//       allowance not deducted, the SDB48-21 weight), the Loads & LLDF note (the guide's 4.6.2.3 equivalent strip against type (f)/(g)),
//       the Girders & strands note, the Report assumptions; the strand grid (DB 08: 2½ in, every 2 in); Auto design (PCINE-BOX: searches the same kind and width);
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
const ENG = ['sections', 'model', 'rigid', 'lldf-fg', 'pcine', 'lldf-shared', 'lldf-lever', 'lldf-opt', 'ridotsw', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr', 'applicability'].map(n => path.join(APP, `engine/${n}.js`));
const UI = ['outkit', 'vizkit', 'section', 'inputs', 'bridgedl', 'loads'].map(n => path.join(APP, `ui/${n}.js`));
const W = loadShared('steps.js', 'lldf.js', 'aashto-hook.js', ...PBD, ...ENG, ...UI, path.join(APP, 'engine/autodesign.js'), 'report.js', ...['fromtab', 'data', 'builders'].map(n => path.join(APP, `report/${n}.js`)));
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
  assert.deepEqual(J(S.ORDER_MD.filter(n => S.MD[n].src.owner === 'PCINE' && S.MD[n].src.fam === 'solid')), NAMES);   // PCINE-BOX: the box and spread box beams after them (psbridge-pcine-box.test.mjs)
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
  assert.equal(keys.indexOf('PCINE BDB48-24') - keys.indexOf('PCINE SDB36-21'), 1); assert.equal(keys[iC - 1], 'PCINE SBDB36-42');
});

test('PCINE-SDB (2): drawn as the W × D rectangle; the sheet\'s A 1.4–2.9 % below it (keys, chamfers), I within 1.3 %, y_b within 0.2 %', () => {
  const rows = DB03.map(([b, w, h, A, I, yb]) => { const n = `PCINE ${b}`, g = gOf(n), d = drawn(g);
    assert.ok(Math.abs(d.A - w * h) < 1e-6 && Math.abs(d.I - w * h ** 3 / 12) < 1e-6 && Math.abs(d.yb - h / 2) < 1e-9, n + ': the rectangle');
    assert.equal(W.sectionVoids(g).length, 0, n + ': solid');
    return [n, pc(A, d.A), pc(I, d.I), pc(yb, d.yb)]; });
  rows.forEach(([n, dA, dI, dyb]) => assert.ok(dA < -1.3 && dA > -3 && Math.abs(dI) < 1.3 && Math.abs(dyb) < 0.2, `${n}: A ${dA.toFixed(2)} %, I ${dI.toFixed(2)} %, y_b ${dyb.toFixed(2)} %`));
  console.log('    sheet vs drawn rectangle (A, I, y_b %):\n' + rows.map(r => `      ${r[0].padEnd(18)} ${r.slice(1).map(v => (v >= 0 ? '+' : '') + v.toFixed(2)).join('  ')}`).join('\n'));
});

test('PCINE-SDB (3): every PCINE beam computes with the sheet\'s A, I, y_b; DB 06 distribution (PCINE-SDB-2); self-weight A w_c; worked = engine; check case SDB48-15', () => {
  for (const n of NAMES) {
    const P = projOf(n), inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)), e = S.MD[n];
    assert.equal(R.error, null, n); assert.equal(R.g.std, n); assert.deepEqual([R.g.A, R.g.I, R.g.yb], [e.A, e.I, e.yb], n);
    assert.ok(R.df.pci && !R.df.fg, n + ': PCI DB 06 (PCINE-SDB-2; type (g) before)'); assert.ok(R.df.pci.engine && R.df.pci.engine.dfm > 0, n + ': type (g) kept for comparison');
    const Wk = W.PSBWorked.section(inp, R); Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), `${n} ${q.id}`));
    assert.deepEqual(J(W.PSBInputCheck.collect(P).errors.map(x => x.msg)), [], n + ': no input error');
  }
  // the check case (PR): SDB48-15, 5 beams at 47.5 in, L = 35 ft, t_s = 0
  const n = 'PCINE SDB48-15', P = projOf(n), inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)), g = R.g;
  assert.ok(Math.abs(g.yt - 7.51) < 1e-9); assert.ok(Math.abs(g.Sb - 13292 / 7.49) < 1e-6 && Math.abs(g.St - 13292 / 7.51) < 1e-6, 'S_b, S_t');
  // self-weight w_g = A / 144 × w_c,DL (Section properties step sec.g.wsw), the same w_c,DL as a MassDOT deck beam of the project
  const P2 = projOf('MassDOT S48-15'), R2 = W.PSBHoldDown.compute(J(W.PSBDesign.inputs(P2))), wcL = R2.g.wsw / (R2.g.A / 144);
  assert.ok(Math.abs(g.wsw - 700 / 144 * wcL) < 1e-12, `self-weight ${g.wsw} = A / 144 × ${wcL}`);
  console.log(`    check case ${n}: A 700 in², I 13,292 in⁴, y_b 7.49 in, y_t ${g.yt} in, S_b ${g.Sb.toFixed(1)} in³, S_t ${g.St.toFixed(1)} in³; w_c,DL ${wcL} kcf; w_g ${g.wsw.toFixed(4)} klf; DF_M ${R.df.dfm}, DF_V ${R.df.dfv} (PCI DB 06; type (g) ${R.df.pci.engine.dfm})`);
});

test('PCINE-SDB (4): the notes in the tool (sections, Loads & LLDF, Girders & strands, Report); the DB 08 strand grid; Auto design searches the beams of the same kind and width (PCINE-BOX)', () => {
  const n = 'PCINE SDB48-15', P = projOf(n), inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp));
  const note = S.mdNote(R.g);
  assert.ok(note.startsWith('PCINE SDB48-15: A, I and y<sub>b</sub> from PCI Northeast, Northeast Deck Beam Guide Details PCINER-25-DB, sheet DB 03 (issue date 12/15/2025), SDB48-15, interior beam'), note);
  assert.match(note, /47\.50 × 15 in rectangle: the shear keys and the ¾ in chamfers of sheet DB 01 not drawn/);
  assert.match(note, /½ in concrete grinding allowance[\s\S]*"Deck grinding allowance": off \(default\)/); assert.ok(!/1,051/.test(note), 'no weight flag on SDB48-15');
  assert.match(S.pcineSec('PCINE SDB48-21'), /prints a weight of 1,051 plf for SDB48-21; A × 150 pcf = 1,017 plf/);
  const df = S.pcineDf(n); assert.match(df, /sheet DB 06/); assert.match(df, /Art\. 4\.6\.2\.3/); assert.match(df, /interior g = 12 S \/ E/); assert.match(df, /12 X \/ E/); assert.match(df, /type \(f\) \/ \(g\) equations are not used/); assert.match(df, /Art\. 5\.12\.2\.1/);   // PCINE-SDB-2: DB 06 used (before: the guide's method against type (f) / (g), PS-36)
  assert.equal(S.pcineNote('MassDOT S48-15'), ''); assert.equal(S.pcineDf('MassDOT S48-12'), ''); assert.match(S.pcineNote(n), /Auto design searches the PCI Northeast beams of the same kind only \(and of the same width\), with straight strands only/);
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
  assert.ok(at.includes('PCINE SDB48-15: Grinding allowance') && at.includes('sheet DB 06') && at.includes('Auto design searches the PCI Northeast beams of the same kind only (and of the same width)'), 'Report assumptions');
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
  const W0 = loadShared('steps.js', 'lldf.js', 'aashto-hook.js', ...PBD, ...ENG.map(f => (/sections\.js$/.test(f) ? tmp : f)), ...UI), G0 = vm.runInContext('GIRDERS', W0);
  assert.deepEqual(Object.keys(G).filter(n => !/^PCINE /.test(n)), Object.keys(G0), 'the other names, in their order');
  Object.keys(G0).forEach(n => {
    const i = inpOf(n), a = W.girderGross(i), b = W0.girderGross(J(i));
    assert.deepEqual(J(a), J(b), n); assert.deepEqual(J(W.halfPolygon(a)), J(W0.halfPolygon(b)), n); assert.deepEqual(J(W.sectionVoids(a)), J(W0.sectionVoids(b)), n);
  });
  console.log(`    ${Object.keys(G0).length} sections the same as at ${BEFORE.slice(0, 8)}`);
});

/* PCINE-SDB-2 (2026-12-10, engineer's request): engine/pcine.js. The check case (PR, fixlog): 7 PCINE SDB48-15 beams at 5'-1" (47.5 in
   beams + 13.5 in conventional joints, sheet DB 02), overhangs to the beam edges (o = 47.5 / 24 ft), one span L = 37.5 ft, 16 straight
   strands at 2.5 in, t_s = 0. */
function bridgeOf(g, mod) {
  const P = W.PSBModel.newProject(); P.base.girder = 'PCINE SDB48-15'; P.base.harp.n = 0; P.base.ts = 0; P.types.forEach(T => { T.ovr = {}; });
  P.base.rows = [{ n: 16, y: 2.5, nd: 0, dbnd: 0 }]; P.xs.nb = 7; P.xs.bays = Array(6).fill(61 / 12); P.xs.ohL = P.xs.ohR = 47.5 / 24; P.spans.lengths = [37.5];
  if (mod) mod(P);
  P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); P.design = Object.assign({}, P.design, { g, s: 1 });
  const inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)); return { P, inp, R };
}
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);

test('PCINE-SDB-2 (6): closure joints as DC1 (DB 09): J = 12 S − b, A_j = J h + 2 t_k (h − a_t − a_b − t_k), half of each joint per beam, in w_NC', () => {
  const PC = W.PSBPcine, j = PC.joint(61 / 12, 47.5, 15);
  near(j.J, 13.5, 1e-9, 'J'); near(j.A, 13.5 * 15 + 2 * 0.75 * (15 - 3.125 - 3.75 - 0.75), 1e-9, 'A_j'); near(j.A, 213.5625, 1e-9, 'A_j hand');
  const i4 = bridgeOf(4), i1 = bridgeOf(1), wc = i4.inp.pcine.wc;
  assert.equal(i4.inp.pcine.wcSrc, 'deck'); assert.equal(i4.inp.pcine.kind, 'conv');
  near(i4.inp.pcine.w, 213.5625 / 144 * wc, 1e-12, 'interior: one joint'); near(i1.inp.pcine.w, 213.5625 / 2 / 144 * wc, 1e-12, 'fascia: half a joint');
  // w_NC = the entered DC1 + w_cj (engine/design.js one()); the same project on a MassDOT deck beam: no joint load
  const base = +bridgeOf(4, P => { P.base.girder = 'MassDOT S48-15'; }).inp.loads.wNC;
  near(+i4.inp.loads.wNC, base + i4.inp.pcine.w, 1e-12, 'w_NC interior'); near(+i1.inp.loads.wNC, base + i1.inp.pcine.w, 1e-12, 'w_NC fascia');
  assert.ok(!bridgeOf(4, P => { P.base.girder = 'MassDOT S48-15'; }).inp.pcine, 'not a PCINE beam: no pcine');
  // UHPC (0.155 kcf, the joint 7 in) and an entered unit weight
  const u = bridgeOf(4, P => { P.base.loads.pcjUhpc = true; P.xs.bays = Array(6).fill(54.5 / 12); });
  near(u.inp.pcine.w, (7 * 15 + 2 * 0.75 * 7.375) / 144 * 0.155, 1e-12, 'UHPC'); assert.equal(u.inp.pcine.wcSrc, 'uhpc');
  near(bridgeOf(4, P => { P.base.loads.pcjWc = 0.145; }).inp.pcine.w, 213.5625 / 144 * 0.145, 1e-12, 'entered w_c');
  // the worked steps = the engine
  const Wk = W.PSBWorked.loads(i4.inp, i4.R), ids = Wk.steps.map(s => s.id);
  ['ld.pc.JL', 'ld.pc.JR', 'ld.pc.AL', 'ld.pc.AR', 'ld.pc.wc', 'ld.pc.w'].forEach(id => assert.ok(ids.includes(id), id));
  Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  // a joint outside DB 09 (13.5 in to 18 in conventional) is flagged; 0 in (the beams abutting) too
  assert.ok(bridgeOf(4, P => { P.xs.bays = Array(6).fill(70 / 12); }).R.warns.some(t => /22\.50 in wide .* outside the 13\.5–18\.0 in/.test(t)), 'wide joint flagged');
  assert.ok(!i4.R.warns.some(t => /outside the 13\.5/.test(t)), 'the 13.5 in joint is not flagged');
  console.log(`    check case: J 13.5 in, A_j 213.5625 in², w_c ${wc} kcf: w_cj interior ${i4.inp.pcine.w.toFixed(5)} klf, fascia ${i1.inp.pcine.w.toFixed(5)} klf; w_NC ${base} → ${(+i4.inp.loads.wNC).toFixed(5)} / ${(+i1.inp.loads.wNC).toFixed(5)} klf`);
});

test('PCINE-SDB-2 (7): live-load distribution of PCI sheet DB 06 (equivalent strip), the same as the LL & DL Distribution app\'s type sdb', () => {
  const i4 = bridgeOf(4), i1 = bridgeOf(1), L = 37.5, Wd = 6 * 61 / 12 + 47.5 / 12, NL = +i4.inp.loads.NL;
  near(i4.R.df.pci.W, Wd, 1e-12, 'W'); assert.equal(NL, 2);
  const Es = 10 + 5 * Math.sqrt(37.5 * 30), Em = Math.min(84 + 1.44 * Math.sqrt(37.5 * Wd), 12 * Wd / NL);
  near(i4.R.df.pci.E.Es, Es, 1e-9, 'E1'); near(i4.R.df.pci.E.Em, Em, 1e-9, 'E2'); near(Es, 177.7051, 1e-4, 'E1 hand'); near(Em, 135.7637, 1e-4, 'E2 hand');
  const gi = Math.max(12 * 61 / 12 / Es, 12 * 61 / 12 / Em);
  near(i4.R.df.dfm, gi, 1e-12, 'interior DF_M'); near(i4.R.df.dfv, gi, 1e-12, 'interior DF_V = DF_M'); near(gi, 0.449310, 1e-6, 'interior hand');
  const p1 = i1.R.df.pci, X = +i1.inp.loads.de + 61 / 24;
  near(p1.X, X, 1e-12, 'X'); near(i1.R.df.dfm, Math.max(12 * X / Es, 12 * X / Em), 1e-12, 'fascia DF');
  // the LL & DL Distribution app (shared/lldf.js sdbDF) on the same deck: d_e = o − r (r = the barrier width there)
  const SL = W.SharedLLDF, r = 47.5 / 24 - +i1.inp.loads.de, q = { type: 'sdb', L, Nb: 7, spacings: Array(6).fill(61 / 12), OL: 47.5 / 24, OR: 47.5 / 24, rL: r, rR: r }, geo = { Wdeck: Wd, NL };
  const m4 = SL.sdbDF(q, geo, 3), m1 = SL.sdbDF(q, geo, 0);
  near(m4.gM, i4.R.df.dfm, 1e-12, 'LLDF app interior'); near(m1.gM, i1.R.df.dfm, 1e-12, 'LLDF app fascia');
  // fatigue: the one-lane factor / 1.2 (the engine)
  near(i4.R.df.pci.g1, 12 * 61 / 12 / Es, 1e-12, 'g1');
  // worked = engine; the steps present
  [[i4, 'ld.pc.df.S'], [i1, 'ld.pc.df.X']].forEach(([c, id]) => { const Wk = W.PSBWorked.loads(c.inp, c.R), ids = Wk.steps.map(s => s.id);
    ['ld.pc.df.W', 'ld.pc.df.E1', 'ld.pc.df.E2', id, 'ld.pc.df.g1', 'ld.pc.df.g2', 'ld.pc.df.g', 'ld.dfm', 'ld.dfv'].forEach(s => assert.ok(ids.includes(s), s));
    Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), q.id)); });
  // the fascia note (engineer, 2026-12-10: "build it per the guidance available and just flag it for review and approval"; then "keep it as built ... add a note to the output indicating the concern and leave it to the engineer to dispute or overwrite"): DB 06 below type (g)
  const rv = t => /^PCI Northeast fascia beam: the PCI sheet DB 06 factor/.test(t) && /the engineer of record may enter other factors/.test(t);
  assert.ok(i1.R.warns.some(t => rv(t) && /DF_M 0\.3491 \/ DF_V 0\.5992 \(24 % \/ 55 % lower\)/.test(t)), 'fascia flagged: ' + i1.R.warns.filter(rv));
  assert.ok(!i4.R.warns.some(rv), 'interior not flagged');
  const h1 = W.PSBUiLoads.output({ P: i1.P, inp: i1.inp, R: i1.R, W: { loads: W.PSBWorked.loads(i1.inp, i1.R) }, ui: {} });
  assert.ok(h1.includes('id="pciFascia"') && h1.includes('Note: fascia factor below AASHTO type (g)'), 'the alert on the card');
  const en = bridgeOf(1, P => { P.base.loads.dfAuto = false; P.base.loads.dfm = 0.6; P.base.loads.dfv = 0.7; });
  assert.ok(!en.R.warns.some(rv) && Math.abs(en.R.dfm - 0.6) < 1e-12 && Math.abs(en.R.dfv - 0.7) < 1e-12, 'entered DFs replace DB 06; no flag');
  // before (PCINE-SDB, #1986): type (g), kept in df.pci.engine
  console.log(`    check case: E1 ${Es.toFixed(4)} in, E2 ${Em.toFixed(4)} in; interior g ${gi.toFixed(6)} (type (g) before: M ${i4.R.df.pci.engine.dfm.toFixed(4)}, V ${i4.R.df.pci.engine.dfv.toFixed(4)}); fascia d_e ${i1.inp.loads.de}, X ${p1.X.toFixed(4)} ft, g ${i1.R.df.dfm.toFixed(6)} (type (g) before: M ${i1.R.df.pci.engine.dfm.toFixed(4)}, V ${i1.R.df.pci.engine.dfv.toFixed(4)})`);
  // a skew over 45° is flagged
});

test('PCINE-SDB-2 (8): distribution reinforcement across the joints (AASHTO 5.12.2.1; DB 08, DB 09): 100 (f_pe / 60) / √L ≤ 50 % of A_ps / (b / 12)', () => {
  const { inp, R } = bridgeOf(4), q = R.pcine.bars, L = 37.5;
  const fpe = +R.fpe, Aps = +R.ss.at(L / 2).Aps, pct = Math.min(100 * (fpe / 60) / Math.sqrt(L), 50), Am = Aps / (47.5 / 12), Areq = pct / 100 * Am, Ap = 0.31 * 12 / 6;
  near(q.pct, pct, 1e-12, 'pct'); near(q.Am, Am, 1e-12, 'A_main'); near(q.Areq, Areq, 1e-12, 'A_req'); near(q.Aprov, 0.62, 1e-12, 'A_prov #5 @ 6'); assert.equal(q.ok, Areq <= Ap);
  assert.ok([0.153, 0.217].some(a => Math.abs(Aps - 16 * a) < 1e-9), `A_ps = 16 strands: ${Aps}`);
  const Wk = W.PSBWorked.loads(inp, R), ids = Wk.steps.map(s => s.id);
  ['ld.pc.pct', 'ld.pc.Am', 'ld.pc.Areq', 'ld.pc.Aprov', 'ld.pc.ratio'].forEach(id => assert.ok(ids.includes(id), id));
  Wk.pairs.forEach(q2 => assert.ok(Math.abs(q2.shown - q2.engine) <= 1e-9 * Math.max(1, Math.abs(q2.engine)), q2.id));
  // #4 at 12 in: NOT OK, flagged; s ≠ 6 flagged; #6 flagged
  const b = bridgeOf(4, P => { P.base.loads.pcjBar = 4; P.base.loads.pcjS = 12; }).R;
  assert.ok(!b.pcine.bars.ok && b.warns.some(t => /distribution reinforcement #4 at 12\.0 in/.test(t)) && b.warns.some(t => /DB 09 note 1/.test(t)), 'NOT OK flagged');
  assert.ok(bridgeOf(4, P => { P.base.loads.pcjBar = 6; }).R.warns.some(t => /#6 bars; the DB 09 joint widths are for #5/.test(t)));
  console.log(`    check case: f_pe ${fpe.toFixed(3)} ksi, pct ${pct.toFixed(3)} %, A_ps ${Aps.toFixed(3)} in², A_main ${Am.toFixed(4)} in²/ft, A_req ${Areq.toFixed(4)} in²/ft, #5 @ 6 in 0.620 in²/ft: ratio ${q.ratio.toFixed(3)}`);
});

test('PCINE-SDB-2 (9): the Loads tab inputs, the Loads & LLDF cards, the Report notes; a project without the new inputs reads them as defaults', () => {
  const { P, inp, R } = bridgeOf(4);
  assert.deepEqual(J(W.PSBInputCheck.collect(P).errors.map(x => x.msg)), [], 'no input error with the new keys absent');
  ['pcjUhpc', 'pcjWc', 'pcjBar', 'pcjS', 'pcjCov'].forEach(k => assert.ok(!(k in P.base.loads) || P.base.loads[k] === undefined || P.base.loads[k] === '' || P.base.loads[k] === false, k + ' not in a new project'));
  const ld = W.PSBInputsUI.cards('loads', P, R, id => id === 'pcj' || id === 'fglldf');
  assert.ok(ld.includes('base.loads.pcjUhpc') && ld.includes('base.loads.pcjBar'), 'the PCI card'); assert.ok(!ld.includes('base.loads.Jfg'), 'no J override for PCINE');
  const html = W.PSBUiLoads.output({ P, inp, R, W: { loads: W.PSBWorked.loads(inp, R) }, ui: {} });
  assert.ok(html.includes('id="pciDfCard"') && html.includes('id="pcjCard"') && html.includes('id="pciDfNote"') && html.includes('id="pcjNote"') && html.includes('id="pcineDfNote"'), 'cards and notes');
  assert.ok(html.includes('includes the PCI Northeast closure joints'), 'the DC1 row');
  const B = W.PSBReportData.compute(P, null), at = JSON.stringify(W.PSBReportBuild.model(B).sections.find(q => q.id === 'proj').subs.find(q => /Assumptions/.test(q.title)));
  assert.ok(at.includes('PCI Northeast deck beams, Closure joints (DC1):') && at.includes('Distribution reinforcement (AASHTO 5.12.2.1') && at.includes('PCI sheet DB 06'), 'Report assumptions');
});

/* PCINE-FD (engineer 2026-12-10): (a) varying beam widths: each joint from the two beams' own widths, J = 12 S − b/2 − b_n/2, the joint as
   deep as the shallower beam, the fascia X to the first joint's real centerline; (b) the optional slab-bridge skew reduction of the moment,
   Eq. 4.6.2.3-3; (c) MassDOT deck beams stay on type (f) / (g), noted. Check case (a): G1 = PCINE SDB36-15 (35.5 in), G2–G7 SDB48-15
   (47.5 in), every joint 13.5 in: bay 1 = (35.5/2 + 47.5/2 + 13.5)/12 = 55/12 ft, the others 61/12 ft. */
function mixedOf(g, mod) {
  const P = W.PSBModel.newProject(); P.base.girder = 'PCINE SDB48-15'; P.base.harp.n = 0; P.base.ts = 0; P.types.forEach(T => { T.ovr = {}; });
  P.base.rows = [{ n: 16, y: 2.5, nd: 0, dbnd: 0 }]; P.xs.nb = 7; P.xs.bays = [55 / 12].concat(Array(5).fill(61 / 12)); P.xs.ohL = 35.5 / 24; P.xs.ohR = 47.5 / 24; P.spans.lengths = [37.5];
  if (mod) mod(P);
  P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P);
  const k = W.PSBBridge.addType(P, 0, { label: 'Fascia 36', lines: [1] }); P.types[k].ovr = Object.assign({}, P.types[k].ovr, { girder: 'PCINE SDB36-15' });
  P.design = Object.assign({}, P.design, { g, s: 1 });
  const inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)); return { P, inp, R };
}

test('PCINE-FD (a): varying beam widths: J = 12 S − b/2 − b_n/2 from each line\'s own beam; the fascia X to the joint\'s centerline', () => {
  const g1 = mixedOf(1), g2 = mixedOf(2), wc = g2.inp.pcine.wc;
  assert.equal(g1.inp.girder, 'PCINE SDB36-15'); assert.equal(g2.inp.girder, 'PCINE SDB48-15');
  near(g1.inp.pcine.jr.J, 13.5, 1e-9, 'G1 joint'); near(g2.inp.pcine.jl.J, 13.5, 1e-9, 'G2 left joint (12(55/12) − 47.5/2 − 35.5/2; was 55 − 47.5 = 7.5)'); near(g2.inp.pcine.jr.J, 13.5, 1e-9, 'G2 right joint');
  assert.equal(g2.inp.pcine.jl.nb, 'PCINE SDB36-15');
  near(g2.inp.pcine.w, 2 * 213.5625 / 2 / 144 * wc, 1e-12, 'G2 DC1: two 13.5 in joints'); near(g1.inp.pcine.w, 213.5625 / 2 / 144 * wc, 1e-12, 'G1 DC1');
  near(g1.inp.pcine.c1, (35.5 / 2 + 13.5 / 2) / 12, 1e-12, 'c_1 = 24.5/12 ft (S_1/2 = 27.5/12)');
  near(g1.R.df.pci.X, +g1.inp.loads.de + 24.5 / 12, 1e-12, 'X');
  assert.ok(!g1.R.warns.some(t => /outside the 13\.5/.test(t)) && !g2.R.warns.some(t => /outside the 13\.5/.test(t)), 'no joint-width warning');
  // a shallower neighbour: the joint as deep as the shallower beam
  const j = W.PSBPcine.joint(61 / 12, 47.5, 18, 47.5, 15); near(j.h, 15, 0, 'h_j'); near(j.A, 13.5 * 15 + 1.5 * 7.375, 1e-9, 'A_j');
  // equal widths: as before (PCINE-SDB-2 check case)
  near(bridgeOf(4).inp.pcine.jl.J, 13.5, 1e-9, 'equal widths'); near(bridgeOf(1).R.df.pci.X, +bridgeOf(1).inp.loads.de + 61 / 24, 1e-12, 'equal widths: X = d_e + S_1/2');
  [g1, g2].forEach(c => { const Wk = W.PSBWorked.loads(c.inp, c.R); Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), q.id)); });
  console.log(`    check case: G2 J_L ${g2.inp.pcine.jl.J} in (before 7.50 in), w_cj ${g2.inp.pcine.w.toFixed(5)} klf; G1 c_1 ${g1.inp.pcine.c1.toFixed(4)} ft (S_1/2 ${(55 / 24).toFixed(4)}), X ${g1.R.df.pci.X.toFixed(4)} ft, g ${g1.R.df.dfm.toFixed(4)}`);
});

test('PCINE-FD (b): the optional slab-bridge skew reduction (Eq. 4.6.2.3-3) on the moment only; off by default', () => {
  const on = bridgeOf(4, P => { P.base.loads.pcjSkew = true; P.xs.skews = [30, 30]; }), off = bridgeOf(4, P => { P.xs.skews = [30, 30]; });
  const r = Math.min(1, 1.05 - 0.25 * Math.tan(30 * Math.PI / 180));
  near(r, 0.905662, 1e-6, 'r hand'); near(on.R.df.pci.r, r, 1e-12, 'r');
  near(on.R.dfm, off.R.dfm * r, 1e-12, 'DF_M = r g'); near(on.R.dfv, off.R.dfv, 1e-12, 'DF_V not reduced'); near(off.R.df.pci.r, 1, 0, 'off: r = 1');
  near(on.R.dfm, 0.449310 * r, 1e-6, 'DF_M hand');
  const Wk = W.PSBWorked.loads(on.inp, on.R); assert.ok(Wk.steps.some(s => s.id === 'ld.pc.df.rM')); Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  assert.ok(!W.PSBWorked.loads(off.inp, off.R).steps.some(s => s.id === 'ld.pc.df.rM'), 'no step when off');
  // a small skew: r capped at 1.0
  near(bridgeOf(4, P => { P.base.loads.pcjSkew = true; P.xs.skews = [5, 5]; }).R.df.pci.r, 1, 0, 'θ = 5°: r = 1');
  assert.deepEqual(J(W.PSBInputCheck.collect(bridgeOf(4, P => { P.base.loads.pcjSkew = true; }).P).errors.map(x => x.msg)), [], 'no input error');
  console.log(`    check case: θ 30°, r = 1.05 − 0.25 tan 30° = ${r.toFixed(6)}: DF_M ${off.R.dfm.toFixed(4)} → ${on.R.dfm.toFixed(4)}, DF_V ${on.R.dfv.toFixed(4)} unchanged`);
});

test('PCINE-FD (c): a MassDOT deck beam stays on type (f) / (g), with the note on the Loads & LLDF card and in the Report', () => {
  const c = bridgeOf(4, P => { P.base.girder = 'MassDOT S48-15'; });
  assert.ok(c.R.df.fg && !c.R.df.pci, 'type (f) / (g)');
  const html = W.PSBUiLoads.output({ P: c.P, inp: c.inp, R: c.R, W: { loads: W.PSBWorked.loads(c.inp, c.R) }, ui: {} });
  assert.ok(html.includes('id="mdDeckDfNote"') && html.includes('used for the PCI Northeast deck beams only'), 'the card note');
  const B = W.PSBReportData.compute(c.P, null), at = JSON.stringify(W.PSBReportBuild.model(B).sections.find(q => q.id === 'proj').subs.find(q => /Assumptions/.test(q.title)));
  assert.ok(at.includes('MassDOT deck beam: the AASHTO type (f) / (g) equations'), 'the Report');
  assert.equal(W.PSBPcine.mdDeckNote('PCINE SDB48-15'), ''); assert.equal(W.PSBPcine.mdDeckNote('NEBT 1000'), '');
});

test('PCINE-FD (d): the joint width for the bar lap (DB 09): W_min = L + 0.5 + 1.5; #5 samples L1 11.5 / L2 5; entered L; other bars: l_dh computed (X-5), UHPC flagged', () => {
  const c = bridgeOf(4), sp = c.R.pcine.spl;
  near(sp.L, 11.5, 0, 'L1 #5'); near(sp.Wmin, 13.5, 1e-12, 'W1 = 13.5'); assert.ok(sp.ok); near(sp.ratio, 1, 1e-12, '13.5 / 13.5');
  const u = bridgeOf(4, P => { P.base.loads.pcjUhpc = true; P.xs.bays = Array(6).fill(54.5 / 12); }).R.pcine.spl; near(u.L, 5, 0, 'L2'); near(u.Wmin, 7, 1e-12, 'W2 = 7'); assert.ok(u.ok);
  const nar = bridgeOf(4, P => { P.base.loads.pcjL = 13; }); assert.ok(!nar.R.pcine.spl.ok && nar.R.warns.some(t => /narrower than DB 09 needs for the bar lap, W_min = L \+ T \+ 1\.5 = 13\.00 \+ 0\.5 \+ 1\.5 = 15\.00 in/.test(t)), 'entered L, NOT OK');
  // X-5 (2026-12-13): a bar other than #5 in a conventional joint, lap blank: L1 = l_dh by AASHTO 5.10.8.2.4a (shared/aashto-hook.js), deck f'c, f_y 60
  const b6 = bridgeOf(4, P => { P.base.loads.pcjBar = 6; }), s6 = b6.R.pcine.spl, fcd = +b6.P.base.mat.fcd, h6 = b6.inp.pcine.hk;
  assert.equal(s6.src, 'aashto'); assert.ok(!b6.R.warns.some(t => /bar lap is not checked/.test(t)));
  const R6 = 3.5 * 0.75, v6 = Math.max(0.45, Math.min(0.65, 0.85 - fcd / 20)), Fh6 = 0.75 * R6 * v6 * fcd, ldb6 = 0.17 * 0.75 * Math.pow((60 - Fh6 / 0.44) / (1.97 * Math.pow(fcd, 0.25)), 2);
  // engineer's hook rule (2026-12-08, as the Retaining Wall): lambda_rc = d_b/c_b (Eq. 5.10.8.2.1c-2, k_tr = 0), c_b = min(2 + 0.375, (6/2)/2) = 1.5 in -> 0.5
  near(h6.cb, 1.5, 1e-12, 'c_b'); near(h6.lam_rc_h, 0.5, 1e-12, 'lambda_rc'); assert.equal(h6.covSrc, 'default'); assert.equal(h6.ties, false);
  near(s6.L, Math.max(ldb6 * 0.5 + R6 + 0.375, 6, 6), 1e-9, 'l_dh #6 by hand'); near(s6.L, 22.2135, 5e-4, 'l_dh #6 = 22.21 in (41.43 with lambda_rc = 1.0)'); near(h6.Fh, Fh6, 1e-12, 'F_h'); near(s6.Wmin, s6.L + 2, 1e-12, 'W_min = L + 0.5 + 1.5');
  const Wk6 = W.PSBWorked.loads(b6.inp, b6.R); ['ld.pc.hR', 'ld.pc.hFh', 'ld.pc.hldb', 'ld.pc.hcb', 'ld.pc.hrc', 'ld.pc.hldh', 'ld.pc.Ls'].forEach(id => assert.ok(Wk6.steps.some(s => s.id === id), id));
  const c6 = bridgeOf(4, P => { P.base.loads.pcjBar = 6; P.base.loads.pcjS = 12; P.base.loads.pcjCov = 3; }).inp.pcine.hk;   // c_b = min(3.375, 3) = 3 -> lambda_rc 0.3 (min)
  near(c6.cb, 3, 1e-12, 'c_b entered cover'); near(c6.lam_rc_h, 0.3, 1e-12, 'lambda_rc floor 0.3'); assert.equal(c6.covSrc, 'entered');
  const u6 = bridgeOf(4, P => { P.base.loads.pcjBar = 6; P.base.loads.pcjUhpc = true; P.xs.bays = Array(6).fill(54.5 / 12); }); assert.equal(u6.R.pcine.spl.L, null); assert.ok(u6.R.warns.some(t => /bar lap is not checked: #6 bars/.test(t)), 'UHPC #6: still not checked');
  const e6 = bridgeOf(4, P => { P.base.loads.pcjBar = 6; P.base.loads.pcjL = 20; }).R.pcine.spl; assert.equal(e6.src, 'entered'); near(e6.L, 20, 0, 'entered L wins');
  const Wk = W.PSBWorked.loads(c.inp, c.R); ['ld.pc.Ls', 'ld.pc.Wmin', 'ld.pc.spl'].forEach(id => assert.ok(Wk.steps.some(s => s.id === id), id));
  Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  const html = W.PSBUiLoads.output({ P: nar.P, inp: nar.inp, R: nar.R, W: { loads: W.PSBWorked.loads(nar.inp, nar.R) }, ui: {} }); assert.ok(html.includes('id="pcjLap"'));
});

test('PCINE-FD (e): the deck grinding allowance option (sheet DB 01): ½ in off the top for the section properties, the self-weight on the full beam', () => {
  const off = bridgeOf(4), on = bridgeOf(4, P => { P.base.pcjGrind = true; });
  const A0 = 700, I0 = 13292, yb0 = 7.49, h0 = 15, w = 47.5, t = 0.5, A = A0 - t * w, yc = h0 - t / 2, yb = (A0 * yb0 - t * w * yc) / A, I = I0 + A0 * (yb0 - yb) ** 2 - (w * t ** 3 / 12 + t * w * (yc - yb) ** 2);
  const G = on.R.g; near(G.h, 14.5, 0, 'h'); near(G.A, 676.25, 1e-9, 'A'); near(G.yb, yb, 1e-9, 'y_b'); near(G.I, I, 1e-6, 'I'); near(G.Sb, I / yb, 1e-6, 'S_b'); near(G.St, I / (14.5 - yb), 1e-6, 'S_t');
  near(yb, 7.23503, 1e-5, 'y_b hand'); near(I, 11995.74, 0.05, 'I hand');
  near(G.wsw, off.R.g.wsw, 1e-12, 'self-weight: the full beam');
  assert.equal(off.R.g.grind, undefined); near(off.R.g.A, 700, 0, 'off: the sheet');
  const Wk = W.PSBWorked.section(on.inp, on.R); ['sec.g.gh', 'sec.g.gA', 'sec.g.gyb', 'sec.g.gI', 'sec.g.wsw'].forEach(id => assert.ok(Wk.steps.some(s => s.id === id), id));
  Wk.pairs.forEach(q => assert.ok(Math.abs(q.shown - q.engine) <= 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  assert.deepEqual(J(W.PSBInputCheck.collect(bridgeOf(4, P => { P.base.pcjGrind = true; }).P).errors.map(x => x.msg)), [], 'no input error');
  assert.match(W.PSBSections.pcineSec('PCINE SDB48-15'), /"Deck grinding allowance": off \(default\)/);
  const gs = W.PSBInputsUI.cards('gird', on.P, on.R, id => id === 'shape'); assert.ok(gs.includes('base.pcjGrind'), 'the option on the Girders & strands tab');
  assert.ok(!W.PSBInputsUI.cards('gird', bridgeOf(4, P => { P.base.girder = 'MassDOT S48-15'; }).P, off.R, id => id === 'shape').includes('base.pcjGrind'), 'not for other beams');
  console.log(`    check case SDB48-15: h 15 → 14.5 in, A 700 → ${A} in², y_b 7.49 → ${yb.toFixed(4)} in, I 13,292 → ${I.toFixed(1)} in⁴, S_b ${(I0 / yb0).toFixed(1)} → ${(I / yb).toFixed(1)}, S_t ${(I0 / 7.51).toFixed(1)} → ${(I / (14.5 - yb)).toFixed(1)} in³; w_g ${G.wsw.toFixed(4)} klf unchanged`);
});
