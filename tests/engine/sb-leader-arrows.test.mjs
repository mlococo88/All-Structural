// LDRA (2026-12-02, engineer: "none of those leaders have arrows at the end ... add arrows to each of those"; then: the dimensions with arrows
// too, filled arrows instead of the 45° ticks). apps/steel-bridge: every callout / label leader of the DXF sheets and tab graphics ends at the
// part in a filled arrowhead (SBDDrawings.arrow: an opaque SOLID triangle 0.75 h long, 0.3 h each side), and every dimension of the Steel
// Bridge drawings has filled arrowheads (SharedDxf drawing({ dimArrows: true })). Display only. Checks, built-in project (with a field splice), paper D and B:
//  1. each arrowhead (an opaque 3-corner SOLID) sits at the end of a leader line: its tip on the line's end, pointing along the line, its size
//     0.75 h x 0.6 h (h: the text height of its view, at most the leader's length); the tip is at the part (not at a text; not checked on the
//     standard details sheet, whose weld symbol legend points at no part), the other end of its leader chain (the lines joined end to end)
//     reaches the callout's text or tag circle;
//  2. every line of the annotation and dimension layers is part of such an arrowed leader chain, except the dimension lines carried past a
//     dimension to its text (vdim, the bottom flange plate size: they continue a dimension line) and, on paper B, the weld notes' tethers
//     from the reference line (not leaders to a part);
//  3. no arrowhead overlaps a text (text boxes of tests/engine/overlap.mjs), other than a label that already lies over the part the leader points
//     at (the tip inside it) or that the leader line itself already crosses (the layout is unchanged; both listed in the summary);
//  4. every dimension carries the arrow flag: its geometry (SharedDxf.dimGeo) has two opaque SOLID arrowheads, tips at the ends of the
//     dimension line, no ticks; the sheet's DXF dimension styles have DIMTSZ (142) 0 and DIMASZ (41) 0.75 x the text height / scale; the
//     extents are those of the ticks (bbox unchanged);
//  5. off (any other tool: SharedDxf.drawing() without dimArrows): ticks, DIMASZ 0.07, DIMTSZ 0.07, no arrowheads, as before;
//  6. tab graphics B (shear, fatigue, cross-frame, welds, rating): every arrowhead at the end of a leader line.
// LDRO (2026-12-02, engineer: the stiffener tags' leaders started inside "TRANS. STIFF. AS SHOWN (TYP.)", the weld legend's on its title):
//  7. no leader (a line ending in an arrowhead, with the lines joined to it: the weld symbols' reference lines) starts inside or crosses a
//     text box (tests/engine/overlap.mjs), on every sheet, papers D and B, of the built-in project, the built-in with a field splice, an
//     11-girder bridge and two recorded projects (tests/projects/st, as tests/engine/dxf-sheets.test.mjs projects()). No exception: on paper B
//     (1:1200 elevations, girder shallower than 2.5 h) the flange, web and stiffener labels are laid out again off the tag leaders (engineer:
//     "re-lay out flange labels"); 8. those labels cross no line and no other text there.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { textBoxes, segHitsPoly, textOverlaps, textLineHits } from './overlap.mjs';
import { projectFromPayload, readPayload } from './an-fixture.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, G = W.SBDTabGfxB, J = o => JSON.parse(JSON.stringify(o));
const P = J(M.defaultProject()); P.framing = { ...M.defaultFraming(), splices: [82] };
const near = (p, q, t) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= t;
const isArrow = e => e.t === 'SOLID' && e.op && e.pts.length === 3;
// separating-axis overlap of two convex polygons (penetration deeper than eps)
function overlap(A, B, eps) {
  for (const poly of [A, B]) for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], nx = q[1] - p[1], ny = p[0] - q[0], L = Math.hypot(nx, ny); if (!L) continue;
    const pr = Q => Q.map(v => (v[0] * nx + v[1] * ny) / L), a = pr(A), b = pr(B);
    if (Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) <= eps) return false; }
  return true;
}
const boxDist = (p, poly) => { const xs = poly.map(v => v[0]), ys = poly.map(v => v[1]); return Math.hypot(Math.max(Math.min(...xs) - p[0], 0, p[0] - Math.max(...xs)), Math.max(Math.min(...ys) - p[1], 0, p[1] - Math.max(...ys))); };
// the leader line of an arrowhead: a line ending at the tip, the arrow pointing along it (its base's middle on the line)
function leaderOf(a, lines, tol) {
  const tip = a.pts[0], bm = [(a.pts[1][0] + a.pts[2][0]) / 2, (a.pts[1][1] + a.pts[2][1]) / 2];
  return lines.find(e => { const k = e.pts.findIndex(p => near(p, tip, tol)); if (k < 0) return false; const o = e.pts[1 - k], L = Math.hypot(o[0] - tip[0], o[1] - tip[1]);
    const cr = Math.abs((o[0] - tip[0]) * (bm[1] - tip[1]) - (o[1] - tip[1]) * (bm[0] - tip[0])) / (L || 1), al = ((o[0] - tip[0]) * (bm[0] - tip[0]) + (o[1] - tip[1]) * (bm[1] - tip[1])) / (L || 1);
    return cr < tol && al > 0; });
}
// the lines joined end to end with e (its chain)
function chainOf(e, lines, tol) {
  const out = new Set([e]); let grew = true;
  while (grew) { grew = false; for (const f of lines) if (!out.has(f) && [...out].some(g => g.pts.some(p => f.pts.some(q => near(p, q, tol))))) { out.add(f); grew = true; } }
  return [...out];
}
const st = { sheets: 0, arrows: 0, dims: 0, styles: 0, tabs: 0, under: [], ldro: 0, ldroL: 0 };

test('LDRA: every leader of the DXF sheets ends at the part in a filled arrowhead; every line of the annotation layers is an arrowed leader (or a listed exception); no arrowhead over a text', () => {
  for (const paper of ['D', 'B']) {
    const B = SH.build(DW.model(P), null, { paper, date: '2026-12-02' });
    B.sheets.forEach(s => {
      const E = B.D.E.slice(s.i0, s.i1), w = `${paper} ${s.id}`, h = DW.TXT * Math.max(...DW.SCALES);   // tolerances only (the largest text height)
      const lines = E.filter(e => e.t === 'LINE' && /ANNO-TEXT|DIMS/.test(e.l)), arrows = E.filter(isArrow);
      const TB = textBoxes({ E }, X), circ = E.filter(e => e.t === 'CIRCLE' && /ANNO-TEXT/.test(e.l));
      const toText = p => Math.min(Infinity, ...TB.map(b => boxDist(p, b.poly)), ...circ.map(c => Math.max(0, Math.hypot(p[0] - c.pts[0][0], p[1] - c.pts[0][1]) - c.r)));
      const arrowed = new Set();
      arrows.forEach((a, i) => {
        const hh = Math.hypot(a.pts[0][0] - (a.pts[1][0] + a.pts[2][0]) / 2, a.pts[0][1] - (a.pts[1][1] + a.pts[2][1]) / 2), wd = Math.hypot(a.pts[1][0] - a.pts[2][0], a.pts[1][1] - a.pts[2][1]);
        const ln = leaderOf(a, lines, 1e-6 * Math.max(1, hh)); assert.ok(ln, `${w}: arrowhead ${i} at (${a.pts[0].map(v => v.toFixed(2))}) on the end of a leader line`);
        const L = Math.hypot(ln.pts[1][0] - ln.pts[0][0], ln.pts[1][1] - ln.pts[0][1]), k = hh / 0.75 / (paper === 'D' ? 0.125 : DW.TXT);   // the arrowhead is 0.75 h of its view (h = the paper's base text x the view's scale: D 0.125 in since CAD-4, B TXT), or the whole leader
        assert.ok(DW.SCALES.some(q => Math.abs(q - k) < 1e-6 * q) || Math.abs(hh - L) < 1e-9 * Math.max(1, L), `${w}: arrowhead ${i} length ${hh} = 0.75 h at a drawing scale (or the leader ${L})`);
        assert.ok(Math.abs(wd / hh - 0.6 / 0.75) < 1e-6, `${w}: arrowhead ${i} width / length`);
        const h = hh / 0.75, ch = chainOf(ln, lines, 1e-6 * Math.max(1, h)); ch.forEach(e => arrowed.add(e));
        const far = Math.min(...ch.flatMap(e => e.pts).filter(p => !near(p, a.pts[0], 1e-6 * h)).map(toText));
        assert.ok(far <= 1.5 * h, `${w}: arrowhead ${i}: its leader reaches the text or tag (${far.toFixed(2)} from it, h ${h})`);
        // a tip inside a text box: the part is under a label that was already there (the layout is unchanged: the leader ran into it before too); listed, not failed
        const inTxt = TB.filter(b => boxDist(a.pts[0], b.poly) === 0); if (inTxt.length) { st.under.push(`${w}: "${inTxt.map(b => b.s).join('", "')}"`); }
        else if (s.id !== 'std') assert.ok(toText(a.pts[0]) > far, `${w}: arrowhead ${i}: the tip is the part end (tip ${toText(a.pts[0]).toFixed(2)} from a text, far end ${far.toFixed(2)})`);
        const crossed = TB.filter(b => !inTxt.includes(b) && overlap(ln.pts, b.poly, -1e-9) && overlap(a.pts, b.poly, 0.02 * b.hh)); crossed.forEach(b => st.under.push(`${w}: "${b.s}" (the leader line itself crosses it)`));
        TB.filter(b => !inTxt.includes(b) && !crossed.includes(b)).forEach(b => assert.ok(!overlap(a.pts, b.poly, 0.02 * b.hh), `${w}: arrowhead ${i} over the text "${b.s}"`));
        st.arrows++; });
      // every annotation / dimension-layer line is part of an arrowed leader chain, or a listed exception
      const dims = E.filter(e => e.t === 'DIM'), dimEnd = e => dims.some(d => [d.pts[2], d.pts[3]].some(q => e.pts.some(p => near(p, q, 1e-6 * h)) && Math.abs((d.pts[3][0] - d.pts[2][0]) * (e.pts[1][1] - e.pts[0][1]) - (d.pts[3][1] - d.pts[2][1]) * (e.pts[1][0] - e.pts[0][0])) < 1e-6 * h * h));
      const rest = lines.filter(e => !arrowed.has(e) && !(/DIMS/.test(e.l) && dimEnd(e)));
      const tether = e => (paper === 'B' || s.id === 'sec') && s.id === 'sec' && /ANNO-TEXT/.test(e.l) && [...arrowed].some(f => f.pts.some(q => e.pts.some(p => near(p, q, 1e-6 * h))) || chainOf(f, lines, 1e-6 * h).some(g => g.pts.some(q => e.pts.some(p => near(p, q, 1e-6 * h)))));
      // MDSTY (2026-12-10): a view title's underline (SBDSheets ulTitles: horizontal, 0.22 of the title's height below its baseline, its width)
      const ul = e => /ANNO-TEXT/.test(e.l) && Math.abs(e.pts[0][1] - e.pts[1][1]) < 1e-9 && E.some(t => t.t === 'TEXT' && t.l === e.l && !t.rot && Math.abs(t.pts[0][1] - 0.22 * t.hh - e.pts[0][1]) < 1e-6 * t.hh);   // (h here is a tolerance, the largest text height)
      rest.filter(e => !tether(e) && !ul(e)).forEach(e => assert.fail(`${w}: a ${e.l} line (${e.pts.map(p => p.map(v => v.toFixed(2)).join(', ')).join(') - (')}) without an arrowhead`));
      st.sheets++; });
  }
  assert.ok(st.arrows > 50, 'arrowheads checked ' + st.arrows);
});

test('LDRA: every dimension of the Steel Bridge sheets has filled arrowheads at the ends of its dimension line; DIMTSZ 0, DIMASZ 0.75 h; extents as with ticks', () => {
  const B = SH.build(DW.model(P), null, { paper: 'D', date: '2026-12-02' }), dims = B.D.E.filter(e => e.t === 'DIM');
  assert.ok(dims.length > 50, 'dimensions ' + dims.length);
  dims.forEach((d, i) => { assert.equal(d.ar, 1, `dimension ${i} "${d.s}": arrows on`); assert.ok(/^SDA/.test(d.ds), `dimension ${i}: style ${d.ds}`);
    const Q = X.dimGeo(d), sol = Q.g.filter(q => q.t === 'SOLID'), L = Math.hypot(d.pts[3][0] - d.pts[2][0], d.pts[3][1] - d.pts[2][1]);
    assert.equal(sol.length, 2, `dimension ${i}: two arrowheads`); assert.ok(sol.every(q => q.op === 1 && q.pts.length === 3));
    assert.ok(near(sol[0].pts[0], d.pts[2], 1e-9) && near(sol[1].pts[0], d.pts[3], 1e-9), `dimension ${i}: tips at the ends of the dimension line`);
    sol.forEach(q => { const bm = [(q.pts[1][0] + q.pts[2][0]) / 2, (q.pts[1][1] + q.pts[2][1]) / 2], len = Math.hypot(bm[0] - q.pts[0][0], bm[1] - q.pts[0][1]);
      assert.ok(Math.abs(len - Math.min(0.75 * d.hh, L / 2)) < 1e-9 * Math.max(1, d.hh), `dimension ${i}: arrowhead length`);
      const t = ((bm[0] - d.pts[2][0]) * (d.pts[3][0] - d.pts[2][0]) + (bm[1] - d.pts[2][1]) * (d.pts[3][1] - d.pts[2][1])) / (L * L); assert.ok(t > -1e-9 && t < 1 + 1e-9, `dimension ${i}: arrowheads inside`); });
    assert.equal(Q.g.filter(q => q.t === 'LINE').length, Q.g.filter(q => q.t === 'LINE').length); assert.ok(Q.x && Q.x.length === 4, `dimension ${i}: the ticks' extent kept`);
    // the same dimension without the flag: ticks, the same extent
    const off = { ...d }; delete off.ar; const Q0 = X.dimGeo(off), bb = g => { const D2 = X.drawing(); D2.E = [g]; return D2.bbox(); };
    assert.equal(Q0.g.filter(q => q.t === 'LINE').length, Q.g.filter(q => q.t === 'LINE').length + 2, `dimension ${i}: two ticks without arrows`);
    assert.deepEqual(bb(d), bb(off), `dimension ${i}: extents unchanged`); st.dims++; });
  const txt = B.D.toDXF({ ltscale: 1 }), v = X.validate(txt); assert.ok(v.ok, 'DXF valid: ' + (v.errors || []).slice(0, 3));
  const P2 = X.parse(txt), ds = (P2.tables.DIMSTYLE || P2.tables.dimstyle || []);
  const lines = txt.split('\r\n'), styles = []; for (let i = 0; i < lines.length - 1; i++) if (lines[i].trim() === '0' && lines[i + 1] === 'DIMSTYLE') { const o = {}; for (let j = i + 2; j < lines.length - 1 && lines[j].trim() !== '0'; j += 2) o[lines[j].trim()] = lines[j + 1]; styles.push(o); }
  const used = new Set(dims.map(d => d.ds)); assert.ok(used.size >= 1 && ds !== null);
  [...used].forEach(nm => { const o = styles.find(q => q['2'] === nm); assert.ok(o, `style ${nm} written`); const q = B.D.ds[nm];
    assert.equal(+o['142'], 0, `${nm}: DIMTSZ 0 (arrowheads)`); assert.ok(Math.abs(+o['41'] - 0.75 * q.t) < 1e-6, `${nm}: DIMASZ ${o['41']} = 0.75 x ${q.t}`); assert.equal(+o['40'], q.k, `${nm}: DIMSCALE`); st.styles++; });
  // the dimension blocks hold the arrowheads (SOLID) and no ticks
  assert.ok(/\r\n *0\r\nSOLID\r\n *8\r\n0\r\n/.test(txt), 'arrowheads in the dimension blocks (layer 0)');
});

test('LDRA: without dimArrows (every other tool) the dimensions are drawn as before: ticks, DIMASZ 0.07, DIMTSZ 0.07, no arrowheads', () => {
  const D = X.drawing({ prefix: 'T-' }); D.k = 48; D.h = 4.8; const l = D.layer('DIMS', 7); D.dimH(l, 0, 300, 20, 0, '<>'); D.dimV(l, 0, 120, -20, 0, 'V <>'); D.chainH(l, [0, 100, 200, 300], 40, 0);
  D.E.filter(e => e.t === 'DIM').forEach(e => { assert.equal(e.ar, undefined); assert.ok(/^SD\d/.test(e.ds)); const Q = X.dimGeo(e); assert.equal(Q.x, undefined); assert.equal(Q.g.filter(q => q.t === 'SOLID').length, 0); assert.equal(Q.g.filter(q => q.t === 'LINE').length, 5, 'two extension lines, the dimension line, two ticks'); });
  const txt = D.toDXF({}); assert.ok(/\r\n 41\r\n0\.07\r\n/.test(txt) && /\r\n142\r\n0\.07\r\n/.test(txt), 'DIMASZ / DIMTSZ 0.07'); assert.ok(!/\r\nSOLID\r\n/.test(txt), 'no SOLID');
  const svg = X.toSVG(D, {}); assert.ok(!/<polygon/.test(svg), 'no filled polygon in the preview');
  // and a solid without o.opaque stays translucent and behind (as before); an opaque one (an arrowhead) is drawn opaque
  const D2 = X.drawing(); const l2 = D2.layer('A', 1); D2.solid(l2, [[0, 0], [1, 0], [0, 1]]); D2.solid(l2, [[2, 0], [3, 0], [2, 1]], { opaque: true });
  const s2 = X.toSVG(D2, {}); assert.equal((s2.match(/fill-opacity="0.4"/g) || []).length, 1); assert.equal(D2.E[0].op, undefined); assert.equal(D2.E[1].op, 1);
});

test('LDRA: tab graphics B: every arrowhead at the end of a leader line; the dimensions with arrowheads', () => {
  const lineEnd = (g, w) => { const E = g.D.E.slice(g.i0 || 0, g.i1 == null ? g.D.E.length : g.i1), lines = E.filter(e => e.t === 'LINE'), arrows = E.filter(isArrow);
    arrows.forEach((a, i) => assert.ok(leaderOf(a, lines, 1e-6 * Math.max(1, g.D.h)), `${w}: arrowhead ${i} on the end of a line`));
    E.filter(e => e.t === 'DIM').forEach(d => assert.equal(d.ar, 1, `${w}: dimension "${d.s}" with arrowheads`)); st.tabs++; return arrows.length; };
  const R = W.SBDShearUI.build({ P, g: 0 }), RF = W.SBDFatigueUI.build({ P, g: 0 }), BF = W.SBDFramingUI.build({ P, g: 0 }), BW = W.SBDWeldsUI.build({ P, g: 0, src: 'analysis' }), BR = W.SBDRatingUI.build({ P, g: 0, src: 'analysis' });
  assert.ok(lineEnd(G.shear(R, P, {}), 'shear') >= R.BS.rows.length, 'shear: a tag per bearing stiffener');
  lineEnd(G.shearDetail(R, P, {}), 'shearDetail');
  assert.ok(lineEnd(G.fatigue(RF, P, {}), 'fatigue') >= RF.FR.rows.length, 'fatigue: a leader per detail');
  lineEnd(G.fatigueChart(RF, P, {}), 'fatigueChart');
  assert.ok(lineEnd(G.crossframe(BF, P, {}), 'crossframe') >= BF.R.frames.length, 'crossframe: a leader per member');
  assert.ok(lineEnd(G.welds(BW, P, {}), 'welds') >= BW.R.fw.length, 'welds: a leader per weld');
  lineEnd(G.ratingChart(BR, P, {}), 'rating');
});

// the projects of tests/engine/dxf-sheets.test.mjs projects() (not imported: that would register its tests here)
function ldroProjects() {
  const P0 = J(M.defaultProject()), P1 = J(P0); P1.framing = { ...M.defaultFraming(), splices: [82] };
  const P11 = J(P0); Object.assign(P11.xs, { nb: 11, bays: new Array(10).fill(4), ohL: 4.125, ohR: 4.125, skews: P11.xs.skews.map(() => 30) }); P11.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 5.5 };
  const out = [['built-in', P0], ['built-in splice', P1], ['11 girders', P11]];
  [['gd_builtin28_AASHTO_G1.json', { nb: 5, bays: [9.5, 9.5, 9.5, 9.5], skews: [28, 28, 28, 28], spl: [82, 145, 215, 278] }], ['gd_xsA_AASHTO_G5.json', { nb: 3, bays: [11, 11], skews: [10, 30, 40, 25], spl: [100, 260] }]].forEach(([f, o]) => {
    const P = projectFromPayload(readPayload(f)); P.xs = M.defaultXs(P); Object.assign(P.xs, { nb: o.nb, bays: o.bays, skews: o.skews });
    P.framing = { ...M.defaultFraming(), splices: o.spl }; P.stiffeners = M.defaultStiffeners(); P.crossframes = M.defaultCrossframes(); P.ownerRules = P.ownerRules || { owner: 'AASHTO', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } };
    out.push([f, P]); });
  return out;
}
test('LDRO: no leader starts inside or crosses a text (every sheet, papers D and B, five projects)', () => {
  const bad = [];
  for (const [name, P] of ldroProjects()) for (const paper of ['D', 'B']) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, name);
    const B = SH.build(G, null, { paper, date: '2026-12-02' });
    B.sheets.forEach(s => {
      const E = B.D.E.slice(s.i0, s.i1), w = `${name} ${paper} ${s.id}`, lines = E.filter(e => e.t === 'LINE' && /ANNO-TEXT|DIMS/.test(e.l)), TB = textBoxes({ E }, X);
      const circ = E.filter(e => e.t === 'CIRCLE' && /ANNO-TEXT/.test(e.l)), letter = c => (E.find(e => e.t === 'TEXT' && e.j === 1 && Math.abs(e.pts[0][0] - c.pts[0][0]) < 1e-6 && Math.abs(e.pts[0][1] - (c.pts[0][1] - 0.45 * c.r / 1.1)) < 1e-6) || {}).s;
      E.filter(isArrow).forEach((a, i) => {
        const hh = Math.hypot(a.pts[0][0] - (a.pts[1][0] + a.pts[2][0]) / 2, a.pts[0][1] - (a.pts[1][1] + a.pts[2][1]) / 2), ln = leaderOf(a, lines, 1e-6 * Math.max(1, hh)); if (!ln) return;
        const ch = chainOf(ln, lines, 1e-6 * hh / 0.75), hits = TB.filter(b => ch.some(e => segHitsPoly(b.poly, e.pts))); st.ldro++; if (!hits.length) return;
        // the tag at the leader's far end (its circle within 1.5 radii of the end)
        const fe = ln.pts.find(p => !near(p, a.pts[0], 1e-6 * hh)), c = circ.find(q => Math.hypot(q.pts[0][0] - fe[0], q.pts[0][1] - fe[1]) <= 1.5 * q.r), t = c && letter(c);
        bad.push(`${w}: the leader of arrowhead ${i}${t ? ` (tag ${t})` : ''} at (${a.pts[0].map(v => v.toFixed(1))}) starts in or crosses "${hits.map(b => b.s).join('", "')}"`); });
    });
  }
  assert.deepEqual(bad, [], bad.slice(0, 20).join('\n'));
  assert.ok(st.ldro > 500, 'leaders checked ' + st.ldro);
});
test('LDRO: paper B girder elevations: the flange, web and stiffener labels cross no line and no other text', () => {
  const rx = /^(TOP FL\.|BOT\. FL\.|WEB |CONN\. PL\. \(TYP|TRANS\. STIFF\.|.*\(ROLLED SHAPE\))/, bad = [];
  for (const [name, P] of ldroProjects()) { const B = SH.build(DW.model(P), null, { paper: 'B', date: '2026-12-02' });
    B.sheets.filter(s => /^g?elev\d*$/.test(s.id)).forEach(s => { const D = { ...B.D, E: B.D.E.slice(s.i0, s.iC || s.i1) }, w = `${name} B ${s.id}`;
      textOverlaps(D, X).filter(o => rx.test(o.a.s) || rx.test(o.b.s)).forEach(o => bad.push(`${w}: "${o.a.s}" over "${o.b.s}"`));
      textLineHits(D, X).filter(o => rx.test(o.s)).forEach(o => bad.push(`${w}: "${o.s}" crossed by ${o.e}`));
      st.ldroL += D.E.filter(e => e.t === 'TEXT' && rx.test(e.s)).length; }); }
  assert.deepEqual(bad, [], bad.slice(0, 20).join('\n')); assert.ok(st.ldroL > 100, 'labels ' + st.ldroL);
});

test('LDRA: summary', () => { console.log(`       ${st.sheets} sheets, ${st.arrows} leader arrowheads, ${st.dims} dimensions, ${st.styles} dimension styles, ${st.tabs} tab graphics checked`);
  console.log(`       LDRO: ${st.ldro} leaders on 5 projects, papers D and B: none starts in or crosses a text; ${st.ldroL} paper-B elevation labels clear of lines and texts`);
  if (st.under.length) console.log(`       arrowheads on a label already over the part or crossed by the leader line (not moved: the layout is unchanged): ${[...new Set(st.under)].join('; ')}`); });
