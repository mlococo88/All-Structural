// SFIL (2026-12-02, engineer request, approved from mockups): section fills of the Steel Bridge drawings, the project setting drawings.fill
// ('off' | 'color' | 'hatch' | 'both'; absent: 'color'). engine/drawings.js fills (attach / scope / poly), engine/sheets.js (the sheets in a
// fill scope), shared/dxf.js background entities (opt-in o.bg). Display only. Checks:
//  1. each mode builds its fill entities on the right layers, typical section and girder section sheet: color: SOLIDs on S-DECK-FILL,
//     S-DECK-BARR-FILL, S-GRDR-FILL at 50 % (preview colours #8f9aa5, #b9935a, #2f6db3), no hatch; hatch: dots (CIRCLE) and open triangles
//     (closed 3-vertex POLYLINE) on S-DECK-HATCH and S-DECK-BARR-HATCH, steel solid #222 on S-GRDR-HATCH, no -FILL layer; both: the colour
//     at 30 % under the stipple, steel blue at 85 %; the layers' ACI colours (8, 43, 152; 7; 250);
//  2. 'off' is byte-identical to the drawings before the setting: every sheet of the dxf-sheets sets (5 projects, paper D and B) hashed as
//     tests/baselines/dxf-sheets-off.json (= tests/baselines/dxf-sheets.json before SFIL, origin/ccr-1f996397-a4f582); and in every mode
//     every non-fill entity is that of 'off', in order; SBMD (2026-12-05): the 10 girder section sheet entries (gsec*, D and B)
//     re-recorded by a one-off script with this test's hash: their entities diffed against origin/main first, only the dead-load
//     table's method label and distribution column ("MASSDOT 3.5.3 (BY BEAM CLASS)") and that column's width changed (fixlog SBMD);
//     GSALL (2026-12-08): the gsec* entries re-recorded with RECORD_DXF_OFF='gsec*' (every distinct plate set drawn; fixlog GSALL);
//  3. the fills are behind: every fill / hatch entity comes before (in the DXF and the entity list) each outline it lies in, and the
//     preview draws them first (the SVG has every fill before its first line);
//  4. the haunch: a concrete fill from each top flange's top to the deck's bottom, the width of the flange (typical section, girder section);
//  5. a hidden outline is not filled (the integral wearing surface of the girder section sheet); the rebar (S-REBR) is not filled;
//  6. every fill / hatch entity lies inside its outline; a concave polygon is triangulated into triangles of the polygon's area;
//  7. the setting: absent or invalid -> 'color' (an invalid value is a validation warning, never an error); the shear connector
//     and deck overhang details are filled too;
//  8. shared/dxf.js stays opt-in: an entity drawn without o.bg carries no new key, and a drawing without bg entities previews as before
//     (no fill group before the first line other than the tools' own solids).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ROOT } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { projectFromPayload, readPayload } from './an-fixture.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, FL = DW.fills, J = o => JSON.parse(JSON.stringify(o));
// the projects of tests/engine/dxf-sheets.test.mjs (a copy: importing that file would register its tests here)
function p11() {   // 11 girders at 4 ft, 4'-1 1/2" overhangs (48'-3" deck), a 6 ft left sidewalk with a fence 5'-6" from the deck edge, 30° skew
  const P = J(M.defaultProject()); Object.assign(P.xs, { nb: 11, bays: new Array(10).fill(4), ohL: 4.125, ohR: 4.125, skews: P.xs.skews.map(() => 30) });
  P.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 5.5 }; return P;
}
function projects() {
  const P0 = J(M.defaultProject()), P1 = J(P0); P1.framing = { ...M.defaultFraming(), splices: [82] };
  const out = [['built-in', P0], ['built-in splice', P1], ['11 girders', p11()]];
  [['gd_builtin28_AASHTO_G1.json', { nb: 5, bays: [9.5, 9.5, 9.5, 9.5], skews: [28, 28, 28, 28], spl: [82, 145, 215, 278] }], ['gd_xsA_AASHTO_G5.json', { nb: 3, bays: [11, 11], skews: [10, 30, 40, 25], spl: [100, 260] }]].forEach(([f, o]) => {
    const pl = readPayload(f), P = projectFromPayload(pl); P.xs = M.defaultXs(P); Object.assign(P.xs, { nb: o.nb, bays: o.bays, skews: o.skews });
    P.framing = { ...M.defaultFraming(), splices: o.spl }; P.stiffeners = M.defaultStiffeners(); P.crossframes = M.defaultCrossframes(); P.ownerRules = P.ownerRules || { owner: 'AASHTO', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } };
    out.push([f, P]); });
  return out;
}
const sha = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 24);
function sheetDxf(D, s) { const D2 = X.drawing({ prefix: 'S-' }); D2.E = D.E.slice(s.i0, s.i1); D2.L = D.L; D2.lt = D.lt; D2.ds = D.ds; return D2.toDXF({ ltscale: 1 }); }
const P0 = J(M.defaultProject());
const build = (fill, P, o) => SH.build(DW.model(P || P0), null, Object.assign({ paper: 'D', date: '2026-12-02', fill, combine: false }, o || {}));   // CAD-3: one drawing a sheet, as the baselines
const sheetE = (B, id) => { const s = B.sheets.find(q => q.id === id); assert.ok(s, 'sheet ' + id); return { s, E: B.D.E.slice(s.i0, s.i1) }; };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const cen = e => { const q = e.pts; return [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length]; };
const area = P => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const outlines = (D, E) => E.map((e, i) => ({ e, i })).filter(({ e }) => e.t === 'PL' && e.closed && !e.bg && FL.kindOf(D, e.l) && (!e.lt || e.lt === 'CONTINUOUS'));
const layersOf = E => [...new Set(E.filter(e => e.bg).map(e => `${e.l} ${e.t}`))].sort();

test('SFIL 1: each mode builds its fill entities on the right layers (typical section, girder section sheet)', () => {
  const want = {
    color: ['S-DECK-BARR-FILL SOLID', 'S-DECK-FILL SOLID', 'S-GRDR-FILL SOLID'],
    hatch: ['S-DECK-BARR-HATCH CIRCLE', 'S-DECK-BARR-HATCH PL', 'S-DECK-HATCH CIRCLE', 'S-DECK-HATCH PL', 'S-GRDR-HATCH SOLID'],
    both: ['S-DECK-BARR-FILL SOLID', 'S-DECK-BARR-HATCH CIRCLE', 'S-DECK-BARR-HATCH PL', 'S-DECK-FILL SOLID', 'S-DECK-HATCH CIRCLE', 'S-DECK-HATCH PL', 'S-GRDR-FILL SOLID'] };
  const col = { 'S-DECK-FILL': ['#8f9aa5', 8], 'S-DECK-BARR-FILL': ['#b9935a', 43], 'S-GRDR-FILL': ['#2f6db3', 152], 'S-GRDR-HATCH': ['#222', 250], 'S-DECK-HATCH': [null, 7], 'S-DECK-BARR-HATCH': [null, 7] };
  const op = { color: { conc: 0.5, steel: 0.5 }, hatch: { steel: 1 }, both: { conc: 0.3, steel: 0.85 } };
  for (const mode of ['color', 'hatch', 'both']) {
    const B = build(mode), sec = sheetE(B, 'sec').E, gs = sheetE(B, 'gsec0').E;
    assert.deepEqual(layersOf(sec), want[mode], `${mode}: typical section`);
    assert.deepEqual(layersOf(gs), want[mode].filter(l => !/BARR/.test(l)), `${mode}: girder section (no barriers)`);
    [...sec, ...gs].filter(e => e.bg).forEach(e => { const L = col[e.l]; assert.ok(L, e.l); assert.equal(B.D.L[e.l].color, L[1], e.l + ' ACI');
      if (e.t === 'SOLID') { assert.equal(e.sc, L[0], e.l + ' preview colour'); assert.equal(e.fo, /GRDR/.test(e.l) ? op[mode].steel : op[mode].conc, `${mode} ${e.l} opacity`); }
      if (e.t === 'PL') { assert.equal(e.pts.length, 3); assert.ok(e.closed); }
      if (e.t === 'CIRCLE') assert.ok(e.r > 0 && e.r < 0.01 * B.sheets.find(q => q.id === 'sec').k); });
    // the DXF is valid and has the layers
    const v = X.validate(B.D.toDXF({ ltscale: 1 })); assert.ok(v.ok, v.errors.join('; ')); want[mode].forEach(l => assert.ok(v.layers.includes(l.split(' ')[0]), l));
    // the preview: opacity of the mode, the colour, fills first
    const svg = X.sheetSVG(B.D, B.sheets.find(q => q.id === 'sec'));
    if (mode !== 'hatch') assert.ok(svg.includes(`fill="#8f9aa5" fill-opacity="${op[mode].conc}"`), mode + ': deck fill in the preview');
    const fi = svg.search(/<polygon points="[^"]*" fill="#(8f9aa5|222|2f6db3)"/), li = svg.indexOf('<line'); assert.ok(fi > 0 && fi < li, mode + ': the fills drawn before the first line');
  }
});

test('SFIL 2: off is byte-identical to the drawings before the setting (every sheet of the dxf-sheets sets); every mode only adds fill entities', () => {
  const want = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/baselines/dxf-sheets-off.json'), 'utf8')), got = {};
  const isNew = id => /^gsec/.test(id);
  for (const [name, P] of projects()) for (const paper of ['D', 'B']) {
    const G = DW.model(P), B = SH.build(G, null, { paper, date: '2026-11-10', fill: 'off', combine: false }), old = B.sheets.filter(s => !isNew(s.id)).map(s => s.id);
    const B0 = SH.build(G, null, { paper, date: '2026-11-10', only: old, fill: 'off', combine: false });
    B0.sheets.forEach(s => { got[`${name}|${paper}|${s.id}`] = sha(sheetDxf(B0.D, s)); got[`${name}|${paper}|${s.id}|k`] = String(s.k); });
    B.sheets.filter(s => isNew(s.id)).forEach(s => { got[`${name}|${paper}|${s.id}`] = sha(sheetDxf(B.D, s)); got[`${name}|${paper}|${s.id}|k`] = String(s.k); });
    assert.ok(!B.D.E.some(e => e.bg) && !Object.keys(B.D.L).some(l => /-(FILL|HATCH)$/.test(l)), `${name} ${paper}: off has no fill`);
    if (paper === 'D') for (const mode of ['color', 'hatch', 'both']) { const Bm = SH.build(G, null, { paper, date: '2026-11-10', fill: mode, combine: false });
      assert.deepEqual(Bm.sheets.map(s => [s.id, s.k, s.ox]), B.sheets.map(s => [s.id, s.k, s.ox]), `${name} ${mode}: sheets, scales, offsets`);
      Bm.sheets.forEach((s, i) => { const E = Bm.D.E.slice(s.i0, s.i1).filter(e => !e.bg), E0 = B.D.E.slice(B.sheets[i].i0, B.sheets[i].i1);
        assert.equal(JSON.stringify(E), JSON.stringify(E0), `${name} ${mode} ${s.id}: the entities other than the fills`);
        assert.ok(Bm.D.E.slice(s.i0, s.i1).filter(e => e.bg).every(e => /-(FILL|HATCH)$/.test(e.l)), `${name} ${mode} ${s.id}: fill layers`); });
      assert.deepEqual(Object.keys(Bm.D.L).filter(l => !(l in B.D.L)).filter(l => !/-(FILL|HATCH)$/.test(l)), [], `${name} ${mode}: only fill layers added`); }
  }
  // RECORD_DXF_OFF=1 (SBTB2, 2026-12-04): re-record the paper-B entries only; every paper-D entry must still match (a paper-B drawing change
  // such as SBELB #1845 / SBTB #1848 moves them; off stays byte-identical to the coloured drawings without fills, which the modes check above)
  // RECORD_DXF_OFF=<ids> (GSALL, 2026-12-08; as dxf-sheets RECORD_DXF=<ids>, "gsec*": every id starting with gsec): re-record those sheets
  // only (D and B; entries of those ids no longer built are dropped); every other entry must still match
  if (process.env.RECORD_DXF_OFF && process.env.RECORD_DXF_OFF !== '1') { const ids = process.env.RECORD_DXF_OFF.split(','), sel = k => { const id = k.split('|')[2]; return ids.some(i => (i.endsWith('*') ? id.startsWith(i.slice(0, -1)) : id === i)); };
    const dO = Object.keys(want).filter(k => !sel(k) && want[k] !== got[k]); assert.deepEqual(dO, [], 'other sheets changed: not re-recorded');
    const out = Object.fromEntries(Object.entries(want).filter(([k]) => !sel(k) || k in got)); Object.keys(got).filter(sel).forEach(k => { out[k] = got[k]; });
    fs.writeFileSync(path.join(ROOT, 'tests/baselines/dxf-sheets-off.json'), '{' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '}\n'); return; }
  if (process.env.RECORD_DXF_OFF) { const dD = Object.keys(want).filter(k => k.split('|')[1] === 'D' && want[k] !== got[k]); assert.deepEqual(dD, [], 'paper D changed: not re-recorded');
    const keep = Object.fromEntries(Object.entries(want).filter(([k]) => k.split('|')[1] === 'D')), out = { ...keep };
    Object.keys(got).filter(k => k.split('|')[1] === 'B').forEach(k => { out[k] = got[k]; });
    fs.writeFileSync(path.join(ROOT, 'tests/baselines/dxf-sheets-off.json'), '{' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '}\n'); return; }
  const diff = Object.keys(want).filter(k => want[k] !== got[k]); assert.deepEqual(diff, [], 'off: DXF changed');
  assert.equal(Object.keys(got).length, Object.keys(want).length, 'the same sheets');
});

test('SFIL 3, 4, 5, 6: fills behind and inside their outlines; the haunch; no fill on a hidden outline or the rebar; triangulation', () => {
  for (const mode of ['color', 'hatch', 'both']) {
    const B = build(mode), D = B.D;
    for (const id of ['sec', 'gsec0', 'oh', 'cf']) {
      const { E } = sheetE(B, id), O = outlines(D, E), bg = E.map((e, i) => ({ e, i })).filter(q => q.e.bg);
      assert.ok(bg.length, `${mode} ${id}: fills`);
      bg.forEach(({ e, i }) => { const c = cen(e), o = O.find(q => inPoly(c[0], c[1], q.e.pts));
        if (o) assert.ok(i < o.i, `${mode} ${id}: a fill after the outline it lies in`);
        // inside: an outline of its kind, or a haunch / overhang deck (a DECK fill without a closed outline)
        else assert.ok(/^S-DECK-(FILL|HATCH)$/.test(e.l), `${mode} ${id}: ${e.l} fill outside every outline`);
        if (e.t === 'PL' || e.t === 'SOLID') { const host = O.find(q => inPoly(c[0], c[1], q.e.pts)); if (host) e.pts.forEach(p => assert.ok(inPoly(p[0] + (c[0] - p[0]) * 1e-6, p[1] + (c[1] - p[1]) * 1e-6, host.e.pts), `${mode} ${id}: ${e.l} corner outside its outline`)); } });
      // no fill in a hidden outline, none on the rebar layer
      E.filter(e => e.t === 'PL' && e.closed && e.lt && e.lt !== 'CONTINUOUS').forEach(h => { const ys = h.pts.map(p => p[1]), xs = h.pts.map(p => p[0]), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
        assert.ok(!bg.some(({ e }) => { const c = cen(e); return c[0] > x0 && c[0] < x1 && c[1] > y0 + 1e-6 && c[1] < y1 - 1e-6; }), `${mode} ${id}: a fill in a hidden outline`); });
      assert.ok(!bg.some(({ e }) => /REBR/.test(e.l)), 'no rebar fill');
    }
    // the hidden outline is there to be left out (the girder section sheet: total deck 8 1/2 in, structural 8 in)
    assert.ok(sheetE(B, 'gsec0').E.some(e => e.t === 'PL' && e.closed && /HIDDEN/.test(e.lt || '') && e.l === 'S-DECK'), 'the integral wearing surface outline (hidden)');
  }
  // the haunch (color: one SOLID per polygon): typical section, one per girder from its top flange's top to the deck's bottom, flange wide
  const B = build('color'), G = DW.model(P0), hh = G.deck.haunch, { E } = sheetE(B, 'sec');
  assert.ok(hh > 0);
  const deckF = E.filter(e => e.l === 'S-DECK-FILL' && e.pp), hs = deckF.filter(e => { const ys = e.pp.map(p => p[1]); return Math.abs(Math.max(...ys) - Math.min(...ys) - hh) < 1e-6; });
  assert.equal(hs.length, G.nb, 'a haunch fill per girder'); const s0 = G.girders[0].segs[0];
  hs.forEach(e => { const xs = e.pp.map(p => p[0]); assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - s0.topB) < 1e-6, 'haunch as wide as the top flange'); });
  const gH = sheetE(B, 'gsec0').E.filter(e => e.l === 'S-DECK-FILL' && e.pp && Math.abs(Math.max(...e.pp.map(p => p[1])) - Math.min(...e.pp.map(p => p[1])) - hh) < 1e-6);
  assert.ok(gH.length >= 1, 'girder section: the haunch');
  // a concave outline (a barrier-like notch): ear-clipped triangles of the polygon's area, each counterclockwise; a rectangle: one 4-corner SOLID
  const Pc = FL.cleanPoly([[0, 0], [10, 0], [10, 2], [6, 2], [4, 8], [4, 12], [0, 12], [0, 12]]), T = FL.triangulate(Pc);
  assert.ok(T.every(t => t.length === 3)); assert.ok(Math.abs(T.reduce((a, t) => a + area(t), 0) - area(Pc)) < 1e-9, 'triangles cover the polygon');
  assert.equal(FL.triangulate(FL.cleanPoly([[0, 0], [4, 0], [4, 1], [0, 1]])).length, 1);
  const Pn = FL.cleanPoly([[0, 0], [4, 0], [4, 4], [3, 4], [2, 1], [1, 4], [0, 4]]); assert.ok(Math.abs(FL.triangulate(Pn).reduce((a, t) => a + area(t), 0) - area(Pn)) < 1e-9, 'a notch');
  // a real barrier from its geometry (barOutline): filled, its triangles cover its outline
  const bar = E.filter(e => e.l === 'S-DECK-BARR-FILL'), bo = E.filter(e => e.l === 'S-DECK-BARR' && e.t === 'PL' && e.closed);
  assert.equal(bar.filter(e => e.pp).length, bo.length, 'every barrier filled'); assert.ok(Math.abs(bar.reduce((a, e) => a + area(e.pts), 0) - bo.reduce((a, e) => a + area(e.pts), 0)) < 1e-6, 'barrier area');
});

test('SFIL 7: the setting (absent, invalid: Color; a warning only); the shear connector and overhang details', () => {
  assert.equal(FL.modeOf(P0), 'color'); assert.equal(P0.drawings, undefined, 'a new project has no field'); assert.equal(M.exportJSON(P0).includes('"drawings"'), false);
  ['off', 'color', 'hatch', 'both'].forEach(m => assert.equal(FL.modeOf({ drawings: { fill: m } }), m));
  const Q = J(P0); Q.drawings = { fill: 'stripes' }; assert.equal(FL.modeOf(Q), 'color'); const v = M.validate(Q);
  assert.ok(v.warnings.some(w => w.path === 'drawings.fill') && !v.errors.some(e => /^drawings/.test(e.path)), 'invalid: a warning, not an error');
  const Qh = J(P0); Qh.drawings = { fill: 'hatch' }; const r = M.importJSON(M.exportJSON(Qh)); assert.ok(r.ok); assert.equal(r.project.drawings.fill, 'hatch', 'round trip');
  assert.equal(SH.build(DW.model(Qh), null, { paper: 'D', date: '2026-12-02' }).D.E.some(e => e.l === 'S-DECK-HATCH'), true, 'the project setting is used');
  // stud zones entered: the shear connector detail (girder plates, deck and haunch); the overhang (an open deck outline, its haunch)
  const Ps = J(P0); Ps.studs = { ...(Ps.studs || M.defaultStuds()), zones: [{ x1: 0, x2: 50, nr: 3, p: 12 }] };
  const B = build('color', Ps), sc = sheetE(B, 'sc').E, oh = sheetE(B, 'oh').E;
  assert.ok(sc.some(e => e.l === 'S-GRDR-FILL') && sc.filter(e => e.l === 'S-DECK-FILL' && e.pp).length === 2, 'sc: steel, deck and haunch');
  assert.ok(oh.some(e => e.l === 'S-GRDR-FILL') && oh.filter(e => e.l === 'S-DECK-FILL' && e.pp).length === 2, 'oh: steel, deck and haunch');
  assert.ok(!sheetE(B, 'plan').E.some(e => e.bg) && !sheetE(B, 'elev').E.some(e => e.bg), 'plan and elevation: no fills');
});

test('SFIL 8: shared/dxf.js background entities are opt-in', () => {
  const D = X.drawing({ prefix: 'S-' }), l = D.layer('A', 7);
  D.line(l, 0, 0, 1, 1); D.pline(l, [[0, 0], [1, 0], [1, 1]], true); D.circle(l, 0, 0, 1); D.solid(l, [[0, 0], [1, 0], [1, 1]]); D.solid(l, [[0, 0], [1, 0], [0, 1]], { opaque: true });
  D.E.forEach(e => ['bg', 'fo', 'sc', 'pp', 'np'].forEach(k => assert.ok(!(k in e), `${e.t}: no ${k}`)));
  const s0 = X.toSVG(D), D2 = X.drawing({ prefix: 'S-' }), l2 = D2.layer('A', 7);
  D2.solid(l2, [[0, 0], [1, 0], [1, 1]], { bg: true, opacity: 0.5, color: '#123456', poly: [[0, 0], [1, 0], [1, 1]] }); D2.solid(l2, [[0, 0], [1, 1], [0, 1]], { bg: true, noPreview: true });
  D2.line(l2, 0, 0, 1, 1); D2.pline(l2, [[0, 0], [1, 0], [1, 1]], true); D2.circle(l2, 0, 0, 1); D2.solid(l2, [[0, 0], [1, 0], [1, 1]]); D2.solid(l2, [[0, 0], [1, 0], [0, 1]], { opaque: true });
  const s2 = X.toSVG(D2); assert.equal((s2.match(/#123456/g) || []).length, 1, 'one preview polygon for the two parts'); assert.ok(s2.indexOf('#123456') < s2.indexOf('<line'));
  assert.equal(s2.replace(/<polygon points="[^"]*" fill="#123456" fill-opacity="0.5" stroke="none"\/>/, ''), s0, 'the other entities preview as before');
  D2.move(0, 5, 0); assert.equal(JSON.stringify(D2.E[0].pp[0]), '[5,0]', 'the preview polygon moves with its SOLID');
  const t = D2.toDXF(); assert.ok(X.validate(t).ok); assert.equal(X.parse(t).entities.filter(e => e.type === 'SOLID').length, 4, 'both parts are SOLIDs in the DXF');
});
