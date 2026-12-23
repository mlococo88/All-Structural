// DIM16 (2026-11-30, engineer): the Steel Bridge and PS Bridge drawings write feet-inch dimensions to the nearest 1/16 in
// (SharedDxf.fmtFtIn16), and a repeated dimension "n@d" whose n shown spaces do not add up to the total it stands for (1/16 in rounding)
// also shows that sum and a note with the total and the exact space (SharedDxf.runText; drawing({ close: true }) for chainH / chainV,
// engine/drawings.js chainFit for the steel typical section). Display only: no computed value changes. Checks:
// 1. fmtFtIn16: 1/16 rounding, carry to the next inch and foot (11 31/32" -> 1'-0", 1'-11 31/32" -> 2'-0"), negative, zero (and -0.01 -> 0");
//    fmtFtIn (1/8 in, the other tools) unchanged.
// 2. runText: the engineer's case, S = 46.000 / 10 = 4.600 ft = 55.2 in -> 55 3/16" (883.2/16 rounds to 883); 10 x 55.1875 = 551.875 in =
//    45'-11 7/8" != 46'-0" -> "10@4'-7 3/16" = 45'-11 7/8"" and "(W_cc 46'-0": SPACING EXACT 4.600 FT)"; an exact spacing (4@9'-6") has no note.
// 3. A drawing with close: chainH / chainV write the run and the note (0.7 h, the side away from the text); without close the chain is as before.
// 4. The steel typical section and framing plan, and the PS typical section and plan, of the engineer's case (11 girders, W_cc 46 ft,
//    overhangs 0.875 ft = 10 1/2", 47'-9" out to out) and of the built-in projects (no note: 4@9'-6", 4@9'-0").
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const X = loadShared('dxf.js').SharedDxf, J = o => JSON.parse(JSON.stringify(o));

test('DIM16: fmtFtIn16 to the nearest 1/16 in, carries, negative and zero; fmtFtIn unchanged', () => {
  const F = X.fmtFtIn16;
  assert.equal(F(55.2), `4'-7 3/16"`);   // 55.2 x 16 = 883.2 -> 883 / 16 = 55.1875 = 4 ft 7 3/16 in
  assert.equal(F(552), `46'-0"`); assert.equal(F(573), `47'-9"`); assert.equal(F(10.5), `10 1/2"`); assert.equal(F(148.5625), `12'-4 9/16"`);
  assert.equal(F(11.96875), `1'-0"`);    // 11 31/32: 191.5 -> 192 / 16 = 12 in -> 1'-0"
  assert.equal(F(11.97), `1'-0"`); assert.equal(F(11.95), `11 15/16"`);   // 191.2 -> 191
  assert.equal(F(23.97), `2'-0"`); assert.equal(F(35.99), `3'-0"`);   // the inches carry into the feet
  assert.equal(F(12 * 4 + 11.98), `5'-0"`);
  assert.equal(F(0.03), `0"`); assert.equal(F(0.04), `1/16"`); assert.equal(F(0), `0"`); assert.equal(F(-0.01), `0"`);
  assert.equal(F(-55.2), `-4'-7 3/16"`); assert.equal(F(-7.5), `-7 1/2"`); assert.equal(F(-11.97), `-1'-0"`);
  // fmtFtIn (1/8 in) as before: 55.2 x 8 = 441.6 -> 442 / 8 = 55.25 = 4'-7 1/4"
  assert.equal(X.fmtFtIn(55.2), `4'-7 1/4"`); assert.equal(X.fmtFtIn(148.5), `12'-4 1/2"`); assert.equal(X.fmtFtIn(11.99), `1'-0"`); assert.equal(X.fmtFtIn(-0.01), `-0"`);
});

test('FTIN0: feet with a fraction and no whole inch write the zero: 10\'-0 3/4"', () => {
  const F = X.fmtFtIn16, G = X.fmtFtIn;
  assert.equal(F(120.75), `10'-0 3/4"`); assert.equal(F(12.0625), `1'-0 1/16"`); assert.equal(F(-24.5), `-2'-0 1/2"`);
  assert.equal(G(120.75), `10'-0 3/4"`); assert.equal(G(12.125), `1'-0 1/8"`);
  assert.equal(F(0.75), `3/4"`); assert.equal(F(120), `10'-0"`); assert.equal(F(121), `10'-1"`); assert.equal(F(12.02), `1'-0"`);   // under 12 in, whole feet and whole inches as before
  assert.deepEqual(J(X.runText(2, 120.75, F)), { t: `2@10'-0 3/4"`, note: '' });
});

test('DIM16: runText: the shown spaces that do not add up give the sum and a note; exact ones do not', () => {
  assert.deepEqual(J(X.runText(10, 55.2, X.fmtFtIn16, { total: 552, name: 'W_cc' })), { t: `10@4'-7 3/16" = 45'-11 7/8"`, note: `(W_cc 46'-0": SPACING EXACT 4.600 FT)` });
  assert.deepEqual(J(X.runText(10, 55.2)), { t: `10@4'-7 3/16" = 45'-11 7/8"`, note: `(TOTAL 46'-0": SPACING EXACT 4.600 FT)` });   // defaults
  assert.deepEqual(J(X.runText(4, 114, X.fmtFtIn16, { total: 456 })), { t: `4@9'-6"`, note: '' });
  assert.deepEqual(J(X.runText(4, 108)), { t: `4@9'-0"`, note: '' });
  // 3 spaces of 10/3 in: 3.333 -> 3 5/16 (53.33 -> 53); 3 x 3 5/16 = 9 15/16" != 10" -> note with the exact space in inches
  assert.deepEqual(J(X.runText(3, 10 / 3, X.fmtFtIn16, { total: 10 })), { t: `3@3 5/16" = 9 15/16"`, note: `(TOTAL 10": SPACING EXACT 3.333 IN)` });
  // a rounding error too small to show: 2 x 55.1875 = 110.375 = 9'-2 3/8"; the total 110.4 also reads 9'-2 3/8" -> no note
  assert.deepEqual(J(X.runText(2, 55.2, X.fmtFtIn16, { total: 110.4 })), { t: `2@4'-7 3/16"`, note: '' });
});

test('DIM16: drawing({ close }) chainH / chainV write the sum and the note; without close as before', () => {
  const xs = [0, 10.5, ...Array.from({ length: 11 }, (_, i) => 10.5 + 55.2 * i).slice(1), 10.5 + 552 + 10.5];
  const D = X.drawing({ prefix: 'S-', fmt: X.fmtFtIn16, close: true }); D.h = 2; D.k = 20;
  D.chainH('S-DIMS', xs, -10, 0, { name: (a, b) => Math.abs(a - 10.5) < 1e-3 && Math.abs(b - 562.5) < 1e-3 ? 'W_cc' : '' });
  assert.deepEqual(J(D.E.filter(e => e.t === 'DIM').map(e => e.s)), [`10 1/2"`, `10@4'-7 3/16" = 45'-11 7/8"`, `10 1/2"`]);
  const nt = D.E.filter(e => e.t === 'TEXT'); assert.equal(nt.length, 1); assert.equal(nt[0].s, `(W_cc 46'-0": SPACING EXACT 4.600 FT)`);
  assert.equal(nt[0].hh, 1.4); assert.equal(nt[0].j, 1); assert.ok(Math.abs(nt[0].pts[0][0] - (10.5 + 562.5) / 2) < 1e-9 && Math.abs(nt[0].pts[0][1] - (-10 - 2.2)) < 1e-9, 'under the line, centred on the run');
  const V = X.drawing({ prefix: 'S-', fmt: X.fmtFtIn16, close: true }); V.h = 2; V.k = 20; V.chainV('S-DIMS', xs, 50, 0);
  const vt = V.E.filter(e => e.t === 'TEXT'); assert.equal(vt.length, 1); assert.equal(vt[0].rot, 90); assert.equal(vt[0].s, `(TOTAL 46'-0": SPACING EXACT 4.600 FT)`); assert.ok(vt[0].pts[0][0] > 50, 'right of the line');
  const O = X.drawing({ prefix: 'S-' }); O.chainH('S-DIMS', xs, -10, 0);   // the other tools: 1/8 in, no sum, no note
  assert.deepEqual(J(O.E.map(e => e.t === 'DIM' ? e.s : e.t)), [`10 1/2"`, `10@4'-7 1/4"`, `10 1/2"`]);
});

function sbProjects() {
  const W = load(), M = W.SBDModel, P0 = J(M.defaultProject()), P1 = J(P0);
  Object.assign(P1.xs, { nb: 11, bays: new Array(10).fill(4.6), ohL: 0.875, ohR: 0.875 });
  return { W, list: [['built-in', P0], ['engineer 11 girders', P1]] };
}
test('DIM16: Steel Bridge typical section and framing plan labels (built-in; the engineer\'s 11 girders on W_cc 46 ft)', () => {
  const { W, list } = sbProjects(), DW = W.SBDDrawings, SH = W.SBDSheets, got = {};
  for (const [name, P] of list) { const G = DW.model(P); assert.equal(G.errors.length, 0, name);
    const B = SH.build(G, null, { paper: 'D', only: ['sec', 'plan'], date: '2026-11-30' });
    B.sheets.forEach(s => { got[`${name}|${s.id}`] = J(B.D.E.slice(s.i0, s.i1).filter(e => /@|OUT-TO-OUT|SPACING EXACT|CL-CL EXT/.test(e.s || '') && e.l !== 'S-TABL').map(e => e.s)); }); }
  assert.deepEqual(got['built-in|sec'], [`4@9'-6"`, `44'-6" OUT-TO-OUT OF DECK`]);
  // SBDLBL (2026-12-03, engineer): the note names the run in plain words (was "W_cc", the app's input symbol)
  assert.deepEqual(got['engineer 11 girders|sec'], [`(CL-CL EXT. GIRDERS 46'-0": SPACING EXACT 4.600 FT)`, `10@4'-7 3/16" = 45'-11 7/8"`, `47'-9" OUT-TO-OUT OF DECK`]);
  assert.deepEqual(got['built-in|plan'].slice(0, 2), [`4@9'-6"`, `38'-0" CL-CL EXT. GIRDERS`]);
  assert.deepEqual(got['engineer 11 girders|plan'].slice(0, 3), [`10@4'-7 3/16" = 45'-11 7/8"`, `(TOTAL 46'-0": SPACING EXACT 4.600 FT)`, `46'-0" CL-CL EXT. GIRDERS`]);
  assert.ok(Object.values(got).flat().every(t => !/W_cc/.test(t)), 'no W_cc on the drawings');
  // the Summary tab's figure (ui/summary.js xsSvg draws DW.section on its own drawing) uses the same format
  const G = DW.model(list[1][1]), D = W.SharedDxf.drawing({ prefix: 'S-', fmt: W.SharedDxf.fmtFtIn16, close: true }); DW.section(G, D, { k: DW.scaleFor(573 * 1.3, 10) });
  assert.ok(D.E.some(e => e.s === `10@4'-7 3/16" = 45'-11 7/8"`));
});

test('DIM16: PS Bridge typical section and framing plan labels (new project; the engineer\'s 11 girders on 46 ft)', () => {
  const APP = path.join(ROOT, 'apps/ps-bridge');
  const PBD = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
  const W = loadShared('steps.js', 'dxf.js', ...PBD, ...['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'handoffs', 'rating-along'].map(n => path.join(APP, `engine/${n}.js`)),
    ...['vizkit', 'strands', 'view3d', 'xsfig', 'plan', 'dash', 'summary', 'sheets'].map(n => path.join(APP, `ui/${n}.js`)));
  W.PSBSections.install();
  const fill = P => { if (W.PSBBridge.fill) W.PSBBridge.fill(P); return P; }, got = {};
  const P1 = W.PSBModel.newProject(); P1.xs.nb = 11; P1.xs.bays = new Array(10).fill(4.6); P1.xs.ohL = 0.875; P1.xs.ohR = 0.875; P1.types = W.PSBBridge.newTypes(P1); W.PSBBridge.syncSpans(P1);
  for (const [name, P] of [['new', W.PSBModel.newProject()], ['engineer 11 girders', P1]]) {
    const B = W.PSBSheets.build(fill(J(P)), { paper: 'D', date: '2026-11-30' });
    B.sheets.filter(s => /^(sec|plan)$/.test(s.id)).forEach(s => { got[`${name}|${s.id}`] = J(B.D.E.slice(s.i0, s.i1).filter(e => (e.t === 'DIM' && e.l === 'S-DIMS' && !/^(SPAN|DE =)/.test(e.s)) || /SPACING EXACT/.test(e.s || '')).map(e => e.s)); }); }
  assert.deepEqual(got['new|sec'], [`3'-0"`, `4@9'-0"`, `3'-0"`, `DECK 42'-0"`]);
  assert.deepEqual(got['new|plan'], [`3'-0"`, `4@9'-0"`, `3'-0"`, `DECK 42'-0"`]);
  const eng = [`10 1/2"`, `10@4'-7 3/16" = 45'-11 7/8"`, `(W_cc 46'-0": SPACING EXACT 4.600 FT)`, `10 1/2"`, `DECK 47'-9"`];
  assert.deepEqual(got['engineer 11 girders|sec'], eng); assert.deepEqual(got['engineer 11 girders|plan'], eng);
});
