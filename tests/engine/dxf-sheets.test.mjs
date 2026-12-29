// SBXS (2026-11-10, engineer: "the cross section graphic dimension lines are overlapping a lot"): the typical cross-section drawing
// (engine/drawings.js section + appDraw, the sheet "TYPICAL SECTION AND NOTES" of engine/sheets.js, also the Summary tab's figure) was
// laid out again. The engineer asked for this drawing to be fixed, so its DXF changes (an engineer-requested exception to "do not change
// the DXF"); every other sheet of the drawing set must stay byte-identical.
// 1. Every sheet of the set (paper D and B; built-in project, built-in with a field splice, an 11-girder bridge with a sidewalk and fence
//    on a 30° skew, two hand-off payloads), each written as its own DXF (its entities, the set's layer, linetype and dimension style
//    tables), against tests/baselines/dxf-sheets.json (SHA-256, recorded on origin/main before the change: RECORD_DXF=1 node
//    tests/engine/run.mjs dxf-sheets). Only the "sec" entries were re-recorded after the change; each sheet's plot scale is in the key
//    list too (the section sheet kept its scale, so the sheets after it did not move). SBTXT (2026-11-11) re-recorded every sheet (RECORD_DXF=1):
//    the paper-D framing plans (labels moved) and on paper B the split plan and section sheets, the cover (sheet index) and the sheet numbers
//    of every later sheet; every other D sheet identical (fixlog/steel-bridge.md SBTXT lists them).
//    LDRA (2026-12-02) re-recorded every sheet (RECORD_DXF=1): filled arrowheads on the leaders and dimensions; the entity lists
//    were diffed first: only arrowhead SOLIDs added, the weld symbols' two-line arrowheads removed, the dimensions flagged (fixlog LDRA).
//    SFIL (2026-12-02) re-recorded every sheet (RECORD_DXF=1): the section fills, default Color. Diffed first: with fill 'off' every sheet
//    hashed as the baseline before (196 of 196); in each mode (color, hatch, both) every sheet's entities other than the fill / hatch (bg)
//    entities are those of 'off', in order, and the bg entities and the only new layers are *-FILL / *-HATCH (every sheet's hash changes
//    because the set's layer table gains those layers; fills on the sec, gsec, oh and cf sheets of these sets).
//    SBELB (2026-12-04) re-recorded every sheet (RECORD_DXF=1): paper B only (drawings split over "(1 OF n)" sheets, the title block cells,
//    the cover's index in columns; 161 B entries changed, 60 new); no paper-D entry changed (fixlog SBELB).
//    SBTB (2026-12-04) re-recorded every sheet (RECORD_DXF=1): paper B only, the title block 1.3 in tall (was 2.6 in) and the drawing
//    area 7.75 in tall (was 6.45 in): every B entry changed (167), 30 B sheets fewer (fewer table pages), some B scales larger; no paper-D
//    entry changed (168 of 168 identical; fixlog SBTB).
//    SBMD (2026-12-05) re-recorded the girder section sheets only (RECORD_DXF='gsec*'; 10 entries, every project, D and B): the dead-load
//    table's title (the MassDOT method's label) and its distribution column ("MASSDOT 3.5.3 (BY BEAM CLASS)", was "MASSDOT PILE-CAP"), the
//    column wider for it; the entities were diffed against origin/main first: no other text or number changed (fixlog SBMD).
//    GSALL (2026-12-08) re-recorded the girder section sheets only (RECORD_DXF='gsec*'; also dxf-sheets-off.json, RECORD_DXF_OFF='gsec*'):
//    every distinct plate set drawn, each with its station ranges and regions, two notes added; the two payload projects gain a section
//    (their intermediate plates near the piers), their paper-D sheet split in two at 1:16 (was one at 1:32) and one more B sheet. Diffed
//    against origin/main first (texts of every gsec sheet): only the section titles' region and station lines, the notes and, on the payloads,
//    the new section and the sheet numbering changed; no other entry changed (fixlog GSALL).
//    MDSTY phase 3 (2026-12-10) re-recorded RECORD_DXF='erect,cf,elev,gelev*,sec,oh,bs,ts,std,gsec*' (also dxf-sheets-off.json, the same
//    RECORD_DXF_OFF): paper D, the erection sheet's work point table in columns beside the other tables (5 erection sheets, one at 1:240,
//    was 1:1200) and the diaphragm / cross-frame notes wrapped (1 sheet). Diffed against origin/main first (every entity of every sheet,
//    relative to its drawing's corner): only those 6 sheets changed; the other re-recorded entries are the 11-girder project's sheets after
//    its erection sheet, moved along x with it (the erection sheet narrower), their entities unchanged. Paper B unchanged.
//    MDSTY phase 4 (2026-12-10) re-recorded RECORD_DXF=plan (also dxf-sheets-off.json, RECORD_DXF_OFF=plan): paper D, the framing plan's
//    tables beside the plan where they fit (the built-in and built-in splice plans, same scale 1:240). Diffed against the phase-3 state
//    first (every entity of every sheet, relative to its drawing's corner): only those 2 sheets changed. Paper B unchanged.
//    CAD-4 (2026-12-13) re-recorded every sheet (RECORD_DXF=1; also dxf-sheets-off.json, RECORD_DXF_OFF='*'): paper D only, every text at
//    least 0.125 in plotted and the sheets relaid out to fit (104 paper-D entries changed); every paper-B entry hashed as before (0 of 288).
//    CAD-5 (2026-12-13) re-recorded every sheet (RECORD_DXF=1; also dxf-sheets-off.json, RECORD_DXF_OFF='*'): paper B only, every text at
//    least 0.125 in plotted and the B sheets relaid out to fit (207 paper-B entries changed, 32 added: the new sheets); every paper-D entry
//    hashed as before (0 changed).
//    FTIN0 (2026-12-23) re-recorded RECORD_DXF='plan,plan2,plan3,plan4,erect,erectp2,elev,elevp2,gelev1,gelev1p2,gelev3,gelev3p2' (also
//    dxf-sheets-off.json, the same RECORD_DXF_OFF): feet with a fraction and no whole inch write the zero, 104'-0 1/8" (was 104'-1/8";
//    shared/dxf.js). Diffed against origin/main first (every line of every sheet's DXF): 21 of the 248 sheets changed, no scale and no
//    number; the longer texts wrap or sit a little differently, and one B framing plan now has room for a top flange label (fixlog shared-dxf).
//    SBOHR (2026-12-29) re-recorded RECORD_DXF='oh' (also dxf-sheets-off.json, the same RECORD_DXF_OFF): the DECK OVERHANG sheet of these sets
//    (h_b = 54 in, short of the bottom flange) gains the note on brackets that bear on the web. Diffed against origin/main first: only the note's
//    lines added, no entity removed or moved, no scale changed (fixlog SBOHR).
//    SBOHB (2026-12-29) re-recorded RECORD_DXF='oh' and RECORD_DXF_OFF='oh' again: the sheet gains the note on the contractor's temporary ties and
//    struts for the brackets' torsion (the default); no scale changed (fixlog SBOHB).
// 2. No text of the cross-section drawing overlaps another text, and no line (extension line, dimension line, leader, outline) crosses a
//    text, other than the lines of the text's own dimension: the sheet and the Summary figure, built-in and 11-girder projects (text boxes
//    as tests/engine/overlap.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ROOT } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { projectFromPayload, readPayload } from './an-fixture.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o));
const BASE = path.join(ROOT, 'tests/baselines/dxf-sheets.json');
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
const sha = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 24);

export function p11() {   // 11 girders at 4 ft, 4'-1 1/2" overhangs (48'-3" deck), a 6 ft left sidewalk with a fence 5'-6" from the deck edge, 30° skew
  const P = J(M.defaultProject()); Object.assign(P.xs, { nb: 11, bays: new Array(10).fill(4), ohL: 4.125, ohR: 4.125, skews: P.xs.skews.map(() => 30) });
  P.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 5.5 }; return P;
}
export function projects() {
  const P0 = J(M.defaultProject()), P1 = J(P0); P1.framing = { ...M.defaultFraming(), splices: [82] };
  const out = [['built-in', P0], ['built-in splice', P1], ['11 girders', p11()]];
  [['gd_builtin28_AASHTO_G1.json', { nb: 5, bays: [9.5, 9.5, 9.5, 9.5], skews: [28, 28, 28, 28], spl: [82, 145, 215, 278] }], ['gd_xsA_AASHTO_G5.json', { nb: 3, bays: [11, 11], skews: [10, 30, 40, 25], spl: [100, 260] }]].forEach(([f, o]) => {
    const pl = readPayload(f), P = projectFromPayload(pl); P.xs = M.defaultXs(P); Object.assign(P.xs, { nb: o.nb, bays: o.bays, skews: o.skews });
    P.framing = { ...M.defaultFraming(), splices: o.spl }; P.stiffeners = M.defaultStiffeners(); P.crossframes = M.defaultCrossframes(); P.ownerRules = P.ownerRules || { owner: 'AASHTO', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } };
    out.push([f, P]); });
  return out;
}
// one sheet as its own DXF: its entities with the set's tables
function sheetDxf(D, s) { const D2 = X.drawing({ prefix: 'S-' }); D2.E = D.E.slice(s.i0, s.i1); D2.L = D.L; D2.lt = D.lt; D2.ds = D.ds; return D2.toDXF({ ltscale: 1 }); }

// GSEC (2026-12-01): the girder section sheets (ids gsec<pg>, gsec<pg><n>) are new: recorded with RECORD_DXF='gsec*'. Every other sheet is
// compared as before, built with the new sheets left out (opt.only: every other id), so its numbering, the cover's index and its offset
// are those of the set before; and in the whole set (with the new sheets) every other sheet is shown to differ from that only by its
// "n OF N" text, its x offset (whole sheets moved right) and, on the cover, the index rows of the new sheets.
const isNew = id => /^gsec/.test(id);
// CAD-3 (2026-12-12): paper D combines sheets (typical girder elevations, small sheets of one kind); the baselines are of the sheets one
// per sheet (combine: false, every sheet as before, byte for byte); the plans and design sheets, SBSET, are checked in sb-sets.test.mjs.
// CAD-3 also re-recorded RECORD_DXF=1 (and dxf-sheets-off.json, RECORD_DXF_OFF='*'): paper D, the typical section sheet (the notes and
// tables under the cross-section, 1:24, was 1:32 on every set); diffed against origin/main first (every entity of every sheet): no other
// sheet changed but for the sheets after it moved along x (the section sheet narrower in model units at 1:24).
test('SBXS: every sheet other than the typical section is byte-identical to origin/main (SHA-256 of each sheet as its own DXF)', () => {
  const got = {}; let nCmp = 0;
  for (const [name, P] of projects()) for (const paper of ['D', 'B']) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, name + ': ' + G.errors.join(' '));
    const B = SH.build(G, null, { paper, date: '2026-11-10', combine: false }), old = B.sheets.filter(s => !isNew(s.id)).map(s => s.id);
    const B0 = SH.build(G, null, { paper, date: '2026-11-10', only: old, combine: false });
    assert.deepEqual(B0.sheets.map(s => s.id), old, `${name} ${paper}: the set without the new sheets`);
    assert.ok(B.sheets.some(s => isNew(s.id)), `${name} ${paper}: a girder section sheet`);
    B0.sheets.forEach(s => { got[`${name}|${paper}|${s.id}`] = sha(sheetDxf(B0.D, s)); got[`${name}|${paper}|${s.id}|k`] = String(s.k); });
    B.sheets.filter(s => isNew(s.id)).forEach(s => { got[`${name}|${paper}|${s.id}`] = sha(sheetDxf(B.D, s)); got[`${name}|${paper}|${s.id}|k`] = String(s.k); });
    // the whole set: each other sheet = the same sheet of B0, moved by the offset, apart from "n OF N" (and the cover's index)
    B0.sheets.forEach(s0 => { const s = B.sheets.find(q => q.id === s0.id), E0 = B0.D.E.slice(s0.i0, s0.i1), E = B.D.E.slice(s.i0, s.i1), dx = s.ox - s0.ox, w = `${name} ${paper} ${s.id}`;
      // the cover may change scale: with the new sheets a too-long index moves the "not in this set" list (paper B, 11 girders: from 1:1200, not fitting, to full size)
      if (s.id === 'cover') { assert.ok(!s.over, w + ': fits'); const T = E.filter(e => e.t === 'TEXT').map(e => e.s); B.sheets.filter(q => isNew(q.id)).forEach(q => assert.ok(T.includes(X.str(q.title)), `${w}: index lists ${q.title}`)); return; }
      assert.equal(s.k, s0.k, w + ': scale'); assert.equal(E.length, E0.length, w + ': entity count');
      E.forEach((e, i) => { const f = E0[i]; assert.equal(e.t, f.t, w); assert.equal(e.l, f.l, w);
        if (e.t === 'TEXT' && /^SHEET \d+ OF \d+ SHEETS$/.test(e.s)) { assert.equal(e.s, `SHEET ${s.n} OF ${B.sheets.length} SHEETS`, w); assert.equal(f.s, `SHEET ${s0.n} OF ${B0.sheets.length} SHEETS`, w); }   // MDSTY: one text in the title block's bottom band
        else if (e.t === 'TEXT' || e.t === 'DIM') assert.equal(e.s, f.s, w);
        e.pts.forEach((p, k) => { close(p[0] - dx, f.pts[k][0], 1e-6, w + ' x'); close(p[1], f.pts[k][1], 1e-6, w + ' y'); }); });
      nCmp++; });
  }
  const n = Object.keys(got).length; assert.ok(n > 100, 'cases ' + n);
  // RECORD_DXF=1 records every sheet; RECORD_DXF=<ids> (comma-separated sheet ids, e.g. "sec" for SBXS, "plan,erect" for SBFLIP; "gsec*": every
  // id starting with gsec) only those sheets (added when new)
  const sel = (ids, k) => { const id = k.split('|')[2]; return ids.some(i => (i.endsWith('*') ? id.startsWith(i.slice(0, -1)) : id === i)); };
  if (process.env.RECORD_DXF) { const ids = process.env.RECORD_DXF === '1' ? null : process.env.RECORD_DXF.split(','), keep = ids ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : null;
    const out = keep ? { ...keep } : got; if (keep) Object.keys(got).forEach(k => { if (sel(ids, k)) out[k] = got[k]; });
    fs.writeFileSync(BASE, JSON.stringify(out, null, 0).replace(/,"/g, ',\n"') + '\n'); console.log(`       recorded ${n} sheet hashes${keep ? ` (the "${ids.join('", "')}" sheets only)` : ''} in ${path.relative(ROOT, BASE)}`); return; }
  const want = JSON.parse(fs.readFileSync(BASE, 'utf8')), diff = Object.keys(want).filter(k => want[k] !== got[k]), miss = Object.keys(want).filter(k => !(k in got)), extra = Object.keys(got).filter(k => !(k in want));
  assert.deepEqual(miss, [], 'sheets not built'); assert.deepEqual(diff, [], 'DXF changed'); assert.deepEqual(extra, [], 'sheets not in the baseline');
  console.log(`       ${n / 2} sheets identical to the baseline (${Object.keys(want).filter(k => /\|gsec\d*$/.test(k)).length} girder section sheets recorded for GSEC; ${nCmp} other sheets in the whole set equal to the set without them but for "n OF N" and the offset); SBXS, SBFLIP, SBTXT re-recordings as before`);
});

import { textOverlaps, textLineHits, describe, describeHit } from './overlap.mjs';
// the 11-girder bridge on shallow girders (the engineer's drawing: girder 1'-4", haunch 2", bottom flange 16 x 1 1/2)
function p11s() { const P = p11(); P.girders.forEach(g => g.segments.forEach(s => Object.assign(s, { D: 13, tw: 0.5, topB: 12, topT: 1.5, botB: 16, botT: 1.5 }))); return P; }
test('SBXS: the typical cross-section has no text over another text and no line through a text (sheet and Summary figure)', () => {
  let n = 0; const bad = [];
  for (const [name, P] of [...projects(), ['11 girders, shallow', p11s()]]) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, name);
    const B = SH.build(G, null, { paper: 'D', only: ['sec'], date: '2026-11-10' }), s = B.sheets[0], Ds = { ...B.D, E: B.D.E.slice(s.i0, s.iC) };   // the drawing, notes and tables (not the title block)
    const wIn = (G.ys[G.nb - 1] + G.deck.ohL + G.deck.ohR) * 12, Dm = X.drawing({ prefix: 'S-' }); DW.section(G, Dm, { k: DW.scaleFor(wIn * 1.3, 10) });   // as ui/summary.js xsSvg
    for (const [w, D] of [[`sheet 1:${s.k}`, Ds], [`Summary 1:${Dm.k}`, Dm]]) {
      const t = textOverlaps(D, X), l = textLineHits(D, X); n++;
      t.forEach(o => bad.push(`${name}, ${w}: text over text ${describe(o)}`)); l.forEach(o => bad.push(`${name}, ${w}: ${describeHit(o)}`));
    }
  }
  assert.deepEqual(bad, [], bad.slice(0, 20).join('\n'));
  console.log(`       ${n} drawings (6 projects, sheet and Summary scale): no text overlaps, no line through a text`);
});

// SBFLIP (2026-11-10, engineer): the framing plan (DW.plan, the "FRAMING PLAN" sheet) and the erection diagram ("ERECTION DIAGRAM AND
// GIRDER LAYOUT") are drawn with G1 at the top and G_nb at the bottom, stations to the right, as the screen plan, 3D view and section.
// Checks, on the sheets as built (any offset): G1's centerline above G_nb's, every girder below the one before it, the girder tags in the
// same order; each support line's angle from the normal to the girders = the entered skew, + with the G_nb (lower) end ahead-station; the
// support labels above G1, the skew labels below G_nb; text not mirrored (rotation 0, positive height). Hand check (built-in, 30°): G1
// to G5 = 4 × 9.5 = 38 ft = 456 in apart; each support line Δx = 456 tan 30° = 263.27 in ahead at G5, angle atan(263.27 / 456) = 30.00°.
test('SBFLIP: plan and erection sheets have G1 at the top; support lines at the entered skew with the G_nb end ahead for + skew', () => {
  const cases = [...projects()];
  for (const sk of [0, 30, -30, 45]) { const P = J(M.defaultProject()); P.xs.skews = P.xs.skews.map(() => sk); P.framing = { ...M.defaultFraming(), splices: [82, 278] }; cases.push([`built-in ${sk}°`, P]); }
  { const P = J(M.defaultProject()); P.xs.skews = [10, -20, 30, 0]; cases.push(['built-in 10/-20/30/0°', P]); }
  let nL = 0; const hand = [];
  for (const [name, P] of cases) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, name + ': ' + G.errors.join(' '));
    const B = SH.build(G, null, { paper: 'D', only: ['plan', 'erect'], date: '2026-11-10' }), nb = G.nb, wIn = (G.ys[nb - 1] - G.ys[0]) * 12;
    for (const s of B.sheets) {
      const E = B.D.E.slice(s.i0, s.iC), L = E.filter(e => e.t === 'LINE'), T = E.filter(e => e.t === 'TEXT');
      T.forEach(e => assert.ok(!e.rot && e.hh > 0, `${name} ${s.id}: text "${e.s}" mirrored or rotated`));
      const gl = L.filter(e => e.l === 'S-GRDR-CNTR'); assert.equal(gl.length, nb, `${name} ${s.id}: girder lines`);
      const gy = gl.map(e => e.pts[0][1]);   // drawn in girder order G1..G_nb
      gy.slice(1).forEach((y, i) => close(gy[i] - y, (G.ys[i + 1] - G.ys[i]) * 12, 1e-6, `${name} ${s.id}: G${i + 1} above G${i + 2}`));
      assert.ok(gy[0] > gy[nb - 1] || nb === 1, `${name} ${s.id}: G1 y ${gy[0]} above G${nb} y ${gy[nb - 1]}`);
      const yT = gy[0], yB = gy[nb - 1];
      if (s.id === 'plan') { const tg = G.girders.map(g => T.find(e => e.s === g.label).pts[0][1]); tg.slice(1).forEach((y, i) => assert.ok(y < tg[i], `${name}: tag G${i + 2} below G${i + 1}`));
        T.filter(e => /^CL (BRG\.|PIER)/.test(e.s)).forEach(e => assert.ok(e.pts[0][1] > yT, `${name}: "${e.s}" above G1`));
        T.filter(e => /^SKEW /.test(e.s)).forEach(e => assert.ok(e.pts[0][1] < yB, `${name}: "${e.s}" below G${nb}`)); }
      // support lines: the bearing-layer lines that run past both G1 and G_nb
      const sl = L.filter(e => e.l === 'S-BRNG-CNTR' && Math.max(e.pts[0][1], e.pts[1][1]) > yT && Math.min(e.pts[0][1], e.pts[1][1]) < yB);
      assert.equal(sl.length, G.sup.length, `${name} ${s.id}: support lines`);
      sl.sort((a, b) => (a.pts[0][0] + a.pts[1][0]) - (b.pts[0][0] + b.pts[1][0])).forEach((e, k) => {
        const [p, q] = e.pts[0][1] > e.pts[1][1] ? e.pts : [e.pts[1], e.pts[0]];   // p the upper (G1) end, q the lower (G_nb) end
        const ang = Math.atan2(q[0] - p[0], p[1] - q[1]) * 180 / Math.PI; close(ang, G.skews[k], 1e-6, `${name} ${s.id}: support ${k + 1} angle`); nL++;
        if (name === 'built-in 30°' && s.id === 'plan' && k === 0) hand.push(wIn, wIn * Math.tan(Math.PI / 6), ang); });
    }
  }
  close(hand[0], 456, 1e-9, 'G1-G5'); close(hand[1], 263.2717, 1e-4, 'Δx'); close(hand[2], 30, 1e-9, 'angle');
  console.log(`       ${cases.length} projects, plan and erection sheets: G1 on top, ${nL} support lines at their skew (G_nb end ahead for +)`);
});

// SBTXT (2026-11-11, engineer): the framing plan sheet had about 18 places where a line ran through a text (after SBFLIP: 18 on the
// built-in project, 19 on it with a 30° skew and two splices, 74 on the 11-girder bridge), and on paper B the typical section (and the
// plan) did not fit at any scale (1" = 100'-0", the last of the list). Checks, on papers D and B, for the dxf-sheets projects, the 11
// girders on shallow girders and the built-in at 0° and 30° with two splices: every framing-plan and typical-section sheet (the
// drawing, notes and tables; not the title block) has no line through a text and no text over a text (tests/engine/overlap.mjs) and
// fits its drawing area (s.over false); on B the plan and the section are numbered sheets "(1 OF n)" … with the drawing alone on the
// first at a standard scale of the list, the continuation sheets at the same scale. Hand check: built-in project on B: the section
// fits at 1/4" = 1'-0" (1:48: the drawing about 12.3 x 4.6 in in the 14.75 x 6.45 in area) and the plan at 1" = 40'-0" (1:480; 1:360 before CAD-5, 0.125 in text).
test('SBTXT: framing plan and typical section, papers D and B: no line through a text, no text over a text, every sheet fits', () => {
  const cases = [...projects(), ['11 girders, shallow', p11s()]];
  for (const sk of [0, 30]) { const P = J(M.defaultProject()); P.xs.skews = P.xs.skews.map(() => sk); P.framing = { ...M.defaultFraming(), splices: [82, 278] }; cases.push([`built-in ${sk}° 2 splices`, P]); }
  const bad = [], ks = {}; let n = 0;
  for (const [name, P] of cases) for (const paper of ['D', 'B']) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, name);
    const B = SH.build(G, null, { paper, only: ['plan', 'sec'], date: '2026-11-11' });
    for (const grp of ['plan', 'sec']) {
      const ss = B.sheets.filter(s => s.id === grp || s.id.startsWith(grp) && /^\d+$/.test(s.id.slice(grp.length)));
      if (paper === 'D') assert.equal(ss.length, 1, `${name} D ${grp}: one sheet`);
      else { assert.ok(ss.length >= 2, `${name} B ${grp}: split`); ss.forEach((s, i) => { assert.match(s.title, new RegExp(`\\(${i + 1} OF ${ss.length}\\)$`), `${name} B ${grp}: title ${s.title}`); assert.equal(s.k, ss[0].k, `${name} B ${s.id}: the scale of sheet 1`); }); }
      for (const s of ss) { n++; ks[`${name}|${paper}|${s.id}`] = s.k;
        assert.ok(!s.over, `${name} ${paper} ${s.id}: does not fit (1:${s.k})`); assert.ok(DW.SCALE_NAME[s.k], `${name} ${paper} ${s.id}: scale 1:${s.k} of the list`);
        const Ds = { ...B.D, E: B.D.E.slice(s.i0, s.iC) };
        textOverlaps(Ds, X).forEach(o => bad.push(`${name}, ${paper} ${s.id}: text over text ${describe(o)}`)); textLineHits(Ds, X).forEach(o => bad.push(`${name}, ${paper} ${s.id}: ${describeHit(o)}`)); }
    }
  }
  assert.deepEqual(bad, [], bad.slice(0, 20).join('\n'));
  assert.equal(ks['built-in|B|sec'], 48, 'built-in B section 1/4" = 1\'-0"'); assert.equal(ks['built-in|B|plan'], 480, 'built-in B plan 1" = 40\'-0" (CAD-5: 0.125 in text; was 1" = 30\'-0")');
  assert.equal(ks['built-in|D|sec'], 24, 'built-in D section at 1/2" = 1\'-0" (CAD-3: the notes and tables under it; was 3/8" = 1\'-0")'); assert.equal(ks['built-in|D|plan'], 240, 'built-in D plan unchanged (1" = 20\'-0")');
  console.log(`       ${n} plan and section sheets (${cases.length} projects, papers D and B): no line through a text, no text over a text, all fit (B section 1:${ks['built-in|B|sec']}, plan 1:${ks['built-in|B|plan']})`);
});
