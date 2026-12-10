// MDSTY phase 3 (2026-12-10, engineer: the drawings to look professional, MassDOT drafting style), paper D only, display only (no computed
// value changes):
// 1. the girder elevations at 1/2" = 1'-0" or the next smaller scale of the list that fits (before: 1/4" = 1'-0" at the largest).
//    Hand check: a 60 ft simple span, 5 girders: 60 ft x 12 = 720 in / 24 = 30 in of girder on paper; the drawing area is 31.75 in wide
//    above the title block (34 - 2.25), so 1/2" = 1'-0" (1:24) fits (before 1:48, the girder 15 in long). Paper B unchanged (1:48 at the largest).
// 2. the erection sheet's work point table in columns beside the shipping pieces and steel-by-girder tables, as many rows a column as the
//    shipping pieces table (at least 12), where the three fit the width (else under them as before). The 11-girder bridge (3 spans, 4
//    splices): 55 pieces, 88 work points, so 2 columns; the sheet at 1:240 (before 1:1200, the 88-row table under the others).
// 3. the diaphragm and cross-frame details' notes wrapped to the width of their detail (before: one line each, the first detail's running
//    into the second detail).
// Every sheet checked: inside its drawing area (s.over false); its tables' texts and notes: no text over them, no line through them
// (tests/engine/overlap.mjs).
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { textOverlaps, textLineHits, describe, describeHit } from './overlap.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o));
const short = () => { const P = J(M.defaultProject()); P.spans = { lengths: [60], continuity: 'simple' };
  P.girders.forEach(g => { g.segments = [{ ...g.segments[0], x0: 0, x1: 60 }]; }); P.xs.skews = P.xs.skews.slice(0, 2); return P; };
const p11 = () => { const P = J(M.defaultProject()); Object.assign(P.xs, { nb: 11, bays: new Array(10).fill(4), ohL: 4.125, ohR: 4.125, skews: P.xs.skews.map(() => 30) }); return P; };
// the overlap checks on the texts this change places (sel: the tables' texts, the notes): those sheets had other overlaps before it (a
// support line through a piece mark on a skewed erection diagram, a web label under a stiffener, cross-frame member labels; pending log)
const clean = (B, s, w, sel) => { const Ds = { ...B.D, E: B.D.E.slice(s.i0, s.iC) }, bad = [], key = (t, x, y) => `${t}|${x}|${y}`;
  const mine = new Set(Ds.E.map((e, i) => sel(e) ? i : -1).filter(i => i >= 0)), mineK = new Set([...mine].map(i => key(Ds.E[i].s, Ds.E[i].pts[0][0], Ds.E[i].pts[0][1])));
  assert.ok(!s.over, `${w} ${s.id}: inside the drawing area (1:${s.k})`);
  textOverlaps(Ds, X).filter(o => mine.has(o.a.src) || mine.has(o.b.src)).forEach(o => bad.push(`${w} ${s.id}: text over text ${describe(o)}`));
  textLineHits(Ds, X).filter(o => mineK.has(key(o.s, o.x, o.y))).forEach(o => bad.push(`${w} ${s.id}: ${describeHit(o)}`)); return bad; };
const isTab = e => e.t === 'TEXT' && /TABL$/.test(e.l), isNote = k => e => e.t === 'TEXT' && /ANNO-TEXT$/.test(e.l) && Math.abs(e.hh - 0.08 * k) < 1e-6 && e.s.length > 40;

test('MDSTY 3: paper D, a 60 ft span: the girder elevations at 1/2" = 1\'-0"; paper B at 1:48 or smaller', () => {
  const G = DW.model(short()); assert.equal(G.errors.length, 0, G.errors.join(' '));
  const D = SH.build(G, null, { paper: 'D', date: '2026-12-10' }), el = D.sheets.filter(s => /^g?elev\d*$/.test(s.id)), bad = [];
  assert.equal(el.length, 1 + G.nb);
  el.forEach(s => { assert.equal(s.k, 24, `${s.id} 1:24`); bad.push(...clean(D, s, 'D', e => isTab(e) || isNote(s.k)(e))); });
  assert.deepEqual(bad, [], bad.slice(0, 10).join('\n'));
  const B = SH.build(G, null, { paper: 'B', date: '2026-12-10' });
  B.sheets.filter(s => /^g?elev/.test(s.id)).forEach(s => assert.ok(s.k >= 48, `B ${s.id} 1:${s.k}`));
  console.log(`       ${el.length} elevation sheets at 1:24 (1/2" = 1'-0"), paper B 1:${B.sheets.find(s => s.id === 'elev').k}`);
});

test('MDSTY 3: paper D, the erection sheet: the work point table in columns beside the other tables', () => {
  const P = p11(); P.spans = J(M.defaultProject().spans); P.framing = { ...M.defaultFraming(), splices: [82, 145, 215, 278] };
  const G = DW.model(P); assert.equal(G.errors.length, 0, G.errors.join(' '));
  const B = SH.build(G, null, { paper: 'D', only: ['erect'], date: '2026-12-10' }), s = B.sheets[0], E = B.D.E.slice(s.i0, s.iC);
  const ty = t => (E.find(e => e.t === 'TEXT' && e.s.startsWith(t)) || {}).pts[0][1];
  const yS = ty('SHIPPING PIECES'), yW = ty('GIRDER LAYOUT: WORK POINTS');
  assert.ok(Math.abs(yS - yW) < 1e-6, 'the work point table title on the line of the shipping pieces title');
  const heads = E.filter(e => e.t === 'TEXT' && e.s === 'POINT'); assert.ok(heads.length >= 2, `${heads.length} work point columns`);
  assert.ok(s.k <= 240, `1:${s.k}`);
  const bad = clean(B, s, 'D', isTab); assert.deepEqual(bad, [], bad.slice(0, 10).join('\n'));
  console.log(`       11 girders, 4 splices: ${heads.length} work point columns, the sheet at 1:${s.k}`);
});

test('MDSTY 3: paper D, the cross-frame and diaphragm details: each note within its detail, no note line wider than the space to the next detail', () => {
  const CF = W.SBDCrossframes, dia = P => { P.crossframes = { ...J(M.defaultCrossframes()), dia: { ...J(CF.DEF.dia), on: 'yes', shape: 'C12x20.7' } }; return P; };
  for (const [name, P] of [['60 ft span', short()], ['built-in', J(M.defaultProject())], ['60 ft span, diaphragms', dia(short())], ['built-in, diaphragms', dia(J(M.defaultProject()))]]) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, G.errors.join(' '));
    const B = SH.build(G, null, { paper: 'D', only: ['cf'], date: '2026-12-10' }), s = B.sheets[0];
    const E = B.D.E.slice(s.i0, s.iC), h = 0.1 * s.k, notes = E.filter(e => e.t === 'TEXT' && /ANNO-TEXT$/.test(e.l) && Math.abs(e.hh - 0.8 * h) < 1e-6 && e.s.length > 40);
    assert.ok(notes.length, 'notes');
    // the second detail's x: the rightmost view title (1.3 h); a note left of it ends at least 2.9 h short of it
    const xR = Math.max(...E.filter(e => e.t === 'TEXT' && Math.abs(e.hh - 1.3 * h) < 1e-6).map(e => e.pts[0][0]));
    notes.forEach(e => { const end = e.pts[0][0] + DW.fit.txW(e.s, e.hh);
      if (e.pts[0][0] < xR - 1e-6) assert.ok(end <= xR - 2.9 * h, `${name}: "${e.s.slice(0, 30)}…" ends ${((xR - end) / s.k).toFixed(2)} in before the next detail`); });
    const bad = clean(B, s, name, isNote(s.k)); assert.deepEqual(bad, [], bad.slice(0, 10).join('\n'));
    console.log(`       ${name}, ${s.title}: ${notes.length} note lines within their details (1:${s.k})`);
  }
});
