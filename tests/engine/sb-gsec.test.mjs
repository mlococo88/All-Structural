// GSEC (2026-12-01, engineer request): the "GIRDER SECTION AND LOADS" sheet of the Steel Bridge drawing set (engine/sheets.js gsecData,
// gsecView, gsecBlocks): the girder of each girder type at its positive (span) and negative (pier) sections with the slab, haunch, b_eff,
// the longitudinal deck bars (#1799: A_r = A_b b_eff / s) and the transverse bars they sit on, and the tables of DC1, DC2, DW, PL, UT, the
// live load and the LLDFs. Display only: every value on the sheet must be the value the app works and shows (CLAUDE.md §6).
// 1. gsecData against the engines called as the tabs call them: the Section properties tab (index.html calc(): SBDSections.card with that
//    deck, materials and n, b_eff on the design line), the Loads & LLDF tab (ui/loads.js SBDUiLoads.calc on the design line's view).
// 2. The sheet's texts carry those values as the tabs format them; the drawn bars are the entered bars (count, diameter, depth).
// 3. With results: the LL+IM table equals the Analysis tab's steps an.M.LL.s<k>, an.M.LL.p<k>, an.R.LL.<k>.
// 4. No text over another text on the drawing; DXF valid; paper B: every sheet fits.
// Hand check (built-in project, top bars #6 at 7 1/2 in on line G2, b_eff 114 in): A_r = 0.44 x 114 / 7.5 = 6.688 in^2; centroid 2.5 (cover)
// + 0.628 (#5 transverse, d_b = sqrt(4 x 0.31 / pi)) + 0.748 / 2 (#6, sqrt(4 x 0.44 / pi)) = 3.502 in below the top of the slab; bars drawn
// floor(114 / 7.5) = 15.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';
import { textOverlaps, describe } from './overlap.mjs';

const W = loadShared(...FILES, 'deck.js', E('engine/deck.js'));
const M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, SEC = W.SBDSections, OWN = W.SBDOwners, U = W.SharedUnits, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
const f = (x, d) => U.fmt(x, d);

function p11() { const P = J(M.defaultProject()); Object.assign(P.xs, { nb: 11, bays: new Array(10).fill(4), ohL: 4.125, ohR: 4.125, skews: P.xs.skews.map(() => 30) });
  P.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 5.5 }; P.xs.sidewalks.ped = 75; return P; }
function cases() {
  const P0 = J(M.defaultProject());
  const P1 = J(M.newProject());   // two girder types (exterior and interior)
  const P2 = J(M.defaultProject()); P2.ownerRules = { owner: 'RIDOT', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P2.deckDesign = { ...P2.deckDesign, on: true, barTop: 0.31, sTop: 6, barBot: 0.31, sBot: 6, coverT: 2.5, coverB: 1 };
  const P3 = J(M.defaultProject()); P3.spans = { lengths: [120], continuity: 'simple' }; P3.girders[0].segments = [{ x0: 0, x1: 120, D: 54, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }]; P3.xs.skews = [20, 20];
  const P4 = J(M.defaultProject()); P4.deck.longBars = false; delete P4.deckDesign;   // a project saved before #1799: legacy areas
  return [['built-in', P0], ['new project (two types)', P1], ['RIDOT, deck design on', P2], ['simple span', P3], ['legacy deck rebar', P4], ['11 girders, sidewalk', p11()]];
}
// the tabs' own calls (index.html calc and ui/loads.js calc) for type pg on its design line
function tabs(P, pg) {
  const g0 = P.girders[pg], dl = M.designLine(P, g0), PV = M.atLine(P, pg, dl), g = PV.girders[pg], bj = W.SBDAnalysis.lineOf(PV, g), beff = M.beffOf(PV, g, bj);
  const lf = OWN.loadFactors(P.ownerRules.owner, P.ownerRules.eta, P.xs.nb), m = P.materials, G = M.GRADES, d = P.deck;
  const nr = SEC.modularRatio(m.concrete.fc, m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc, m.concrete.K1, m.concrete.nRule);
  const deck = { composite: d.composite, ts: d.ts, haunch: OWN.haunchInProps(d.haunch, lf), beff, rebar: M.deckRebar(P) };
  const mat = { Fyt: G[m.steel.top].Fy, Fyb: G[m.steel.bot].Fy, Fyw: G[m.steel.web].Fy, Fyr: m.rebar.Fyr, fc: m.concrete.fc };
  const card = (plates, region) => SEC.card(plates, deck, mat, nr.n, { region, rebarInPositive: d.rebarInPositiveMp });
  return { bj, beff, nr, card, L: W.SBDUiLoads.calc(PV, pg) };
}
const texts = (B, s) => B.D.E.slice(s.i0, s.iC).flatMap(e => e.t === 'TEXT' || e.t === 'DIM' ? [e.s] : []);

test('GSEC: the girder section sheet quotes the Section properties and Loads & LLDF tabs (every value), and draws the entered bars', () => {
  assert.deepEqual(J(SH.BARN), J(W.SBDDeck.BARS), 'bar table = engine/deck.js BARS');
  let nV = 0, nS = 0; const hand = {};
  for (const [name, P] of cases()) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, name + ': ' + G.errors.join(' '));
    const pgs = [...new Set(G.girders.map(g => g.pg))], B = SH.build(G, null, { paper: 'D', date: '2026-12-01' });
    for (const pg of pgs) {
      const V = SH.gsecData(P, pg, null), T = tabs(P, pg), w = `${name} type ${pg}`;
      assert.equal(V.j, T.bj, w + ': line'); close(V.beff, T.beff, 0, w + ': b_eff'); close(V.nr.n, T.nr.n, 0, w + ': n');
      assert.ok(!T.L.errors || !T.L.errors.length, w + ': loads'); assert.ok(V.L, w + ': loads in the sheet');
      // sections: one per distinct plate set; each card = the tab's card for those plates and region
      assert.ok(V.secs.length >= 1 && V.secs[0].kind === 'pos', w + ': a positive section first');
      if (P.spans.continuity === 'continuous') assert.ok(V.secs.some(q => q.kind === 'neg'), w + ': the pier section (plates differ)');
      for (const q of V.secs) { const c = T.card(q.p, q.kind);
        ['s', 'c3', 'cn', 'cr'].forEach(k => { if (!c[k]) { assert.ok(!q.c[k] || !c.comp, w); return; } ['A', 'yb', 'I', 'St', 'Sb'].forEach(p => close(q.c[k][p], c[k][p], 0, `${w} ${q.kind} ${k}.${p}`)); });
        ['Mp', 'yp', 'Dcp', 'Rh'].forEach(p => close(q.c[p], c[p], 0, `${w} ${q.kind} ${p}`)); nV++; }
      // loads and factors = the Loads & LLDF tab's
      const D = V.L.dead, D0 = T.L.dead; ['deck', 'haunch', 'sip', 'dc1', 'dc2', 'dw', 'pl'].forEach(k => V.lines.forEach(j => close(D[k][j], D0[k][j], 0, `${w} ${k} G${j + 1}`)));
      V.L.regions.forEach((rg, r) => V.lines.forEach(j => ['gM', 'gV', 'fatM', 'fatV', 'rV'].forEach(k => close(rg.members[j][k], T.L.regions[r].members[j][k], 0, `${w} ${rg.label} G${j + 1} ${k}`))));
      close(V.L.steelW.avg, T.L.steel.avg, 0, w + ': steel');
      // the sheet's texts: the values as the tabs format them
      const s = B.sheets.find(q => q.id === `gsec${pg}`); assert.ok(s && !s.over, w + ': sheet fits'); nS++;
      const tx = texts(B, s), has = (t, what) => assert.ok(tx.includes(X.str(t)), `${w}: "${t}" (${what}) not on the sheet`), part = (t, what) => assert.ok(tx.some(q => q.includes(X.str(t))), `${w}: "${t}" (${what}) not on the sheet`);
      V.lines.forEach(j => { ['deck', 'haunch', 'sip', 'dc1', 'dc2', 'dw'].forEach(k => has(f(D0[k][j], 4), `${k} G${j + 1}`)); if (D0.pl.some(v => v)) has(f(D0.pl[j], 4), 'PL'); });
      T.L.regions.forEach(rg => V.lines.forEach(j => { const m = rg.members[j]; has(f(m.gM, 4), `${rg.label} g_M`); has(f(m.fatM, 4), `${rg.label} g_fat,M`); has(f(rg.sk.scfM, 4), `${rg.label} r_M`);
        if (rg.kind === 'span') { has(f(m.gV, 4), `${rg.label} g_V`); has(f(m.rV, 4), `${rg.label} r_V`); } }));
      part(`N_L = ${T.L.regions[0].geo.NL}`, 'lanes'); part(`IM = ${W.SBDAnalysis.settings(P).im}%`, 'IM'); part(f(T.L.steel.avg, 4), 'steel');
      for (const q of V.secs) { const c = T.card(q.p, q.kind); ['s', 'c3', 'cn', 'cr'].forEach(k => { if (c[k]) { has(f(c[k].A, 2), `${k} A`); has(f(c[k].yb, 3), `${k} y`); has(U.fmtInt(c[k].I), `${k} I`); } });
        has(`${f(c.Mp, 1)} KIP-FT`, 'M_p'); has(`${f(c.yp, 3)} IN`, 'y_p'); part(`TOP FL. ${X.frac(q.p.topB, 16)}" x ${X.frac(q.p.topT, 16)}"`, 'top flange'); part(`WEB ${X.frac(q.p.D, 16)}" x ${X.frac(q.p.tw, 16)}"`, 'web'); }
      part(`b_eff = ${f(T.beff, 2)}"`, 'b_eff');
      // the bars: as entered (SBDModel.rebarAt on this b_eff), drawn at their size and spacing
      const rb = M.rebarAt(P, T.beff), E = B.D.E.slice(s.i0, s.iC), circ = E.filter(e => e.t === 'CIRCLE' && e.l === 'S-REBR');
      let nb = 0; ['top', 'bot'].forEach(k => { const r = rb[k]; if (r.src !== 'bars') { if (r.src === 'legacy') part(`A_r = ${f(r.A, 3)} IN2 AS SAVED (LEGACY)`, 'legacy area'); return; }
        const n = Math.floor(T.beff / r.s + 1e-9), cs = circ.filter(e => Math.abs(e.r - r.dbL / 2) < 1e-9); nb += n * V.secs.length;
        assert.ok(cs.length >= n * V.secs.length, `${w} ${k}: ${cs.length} bars of d_b ${r.dbL}`);
        part(`= ${f(r.Ab, 3)}(${f(T.beff, 2)}) / ${f(r.s, 2)} = ${f(r.A, 3)} IN2`, `${k} A_r`); part(`CENTROID ${f(r.c, 3)}"`, `${k} centroid`);
        if (name === 'built-in' && k === 'top') Object.assign(hand, { A: r.A, c: r.c, n }); });
      assert.equal(circ.length, nb, w + ': bar count');
      // no text over a text (drawing and tables, title block left out)
      const ov = textOverlaps({ E }, X); assert.deepEqual(ov.map(describe), [], w + ': text overlaps');
    }
    assert.ok(X.validate(B.D.toDXF({ ltscale: 1 })).ok, name + ': DXF');
    const BB = SH.build(G, null, { paper: 'B', date: '2026-12-01' }); BB.sheets.filter(q => /^gsec/.test(q.id)).forEach(q => assert.ok(!q.over, `${name} B ${q.id} fits`));
    assert.ok(!BB.sheets[0].over, name + ': B cover fits');
  }
  close(hand.A, 0.44 * 114 / 7.5, 1e-12, 'hand A_r'); close(hand.c, 2.5 + Math.sqrt(4 * 0.31 / Math.PI) + Math.sqrt(4 * 0.44 / Math.PI) / 2, 1e-12, 'hand centroid'); assert.equal(hand.n, 15);
  assert.equal(f(hand.A, 3), '6.688'); assert.equal(f(hand.c, 3), '3.502');
  console.log(`       ${cases().length} projects, ${nS} girder section sheets, ${nV} sections: every value = the tabs'; bars as entered; no text overlap; hand check A_r = ${f(hand.A, 3)} in², centroid ${f(hand.c, 3)} in, ${hand.n} bars`);
});

test('GSEC: with results, the LL+IM table equals the Analysis tab (an.M.LL.s<k>, an.M.LL.p<k>, an.R.LL.<k>)', () => {
  const P = J(M.defaultProject()), G = DW.model(P), RS = SH.results(P, G), B = SH.build(G, RS, { paper: 'D', date: '2026-12-01', only: ['gsec0'] }), s = B.sheets[0], tx = texts(B, s);
  const A = W.SBDAnalysis.analyzeGirder(M.atLine(P, 0, M.designLine(P, P.girders[0])), 0), st = id => A.steps.find(q => q.id === id).value;
  const want = [[`an.M.LL.s1`, 1, 'KIP-FT'], ['an.M.LL.s2', 1, 'KIP-FT'], ['an.M.LL.s3', 1, 'KIP-FT'], ['an.M.LL.p1', 1, 'KIP-FT'], ['an.M.LL.p2', 1, 'KIP-FT'], ['an.R.LL.0', 2, 'KIP'], ['an.R.LL.1', 2, 'KIP'], ['an.R.LL.2', 2, 'KIP'], ['an.R.LL.3', 2, 'KIP']];
  want.forEach(([id, d, u]) => assert.ok(tx.includes(`${f(st(id), d)} ${u}`), `${id} ${f(st(id), d)} ${u}`));
  assert.ok(!s.over); console.log(`       built-in: ${want.length} LL+IM values = the Analysis tab's (span 1 +M ${f(st('an.M.LL.s1'), 1)} kip-ft, pier 1 ${f(st('an.M.LL.p1'), 1)} kip-ft)`);
});

// GSALL (2026-12-08, engineer: "draw every distinct plate set along the girder"): one section per distinct plate set over all of the type's
// plate segments (not only those at the LLDF sections), in the order of its first station, each with every station range where it occurs
// and the regions it serves; properties: negative for a set in a pier zone (support ± 0.2 of each adjacent span, the LLDF pier region) and at
// no span's LLDF section; positive for a set at a span section (the piers whose zone it enters noted); positive flexure ("other") for a set
// at no span section and in no pier zone. Hand check (built-in spans 110 / 140 / 110 ft): pier 1 zone 110 - 0.2(110) = 88 ft to
// 110 + 0.2(140) = 138 ft; pier 2 zone 250 - 28 = 222 ft to 250 + 22 = 272 ft; span sections at 55, 180, 305 ft.
const pl = (x0, x1, o) => ({ x0, x1, D: 60, tw: 0.5625, topB: 16, topT: 0.75, botB: 16, botT: 1.125, ...o });
const st = x => (x === 0 ? `0'-0"` : X.fmtFtIn16(x * 12));   // the stations here are whole feet: 0'-0", 88'-0"
const PIER = { topB: 18, topT: 1.5, botB: 18, botT: 2 }, MID = { topB: 18, topT: 1, botB: 18, botT: 1.5 }, END = { botT: 0.875 };
test('GSALL: every distinct plate set along the girder is drawn once, with its station ranges, regions and the right properties', () => {
  const tr = J(M.defaultProject());   // a thinner bottom flange at both ends, intermediate plates either side of each pier plate
  tr.girders[0].segments = [pl(0, 20, END), pl(20, 88), pl(88, 100, MID), pl(100, 120, PIER), pl(120, 128, MID), pl(128, 232), pl(232, 244, MID), pl(244, 260, PIER), pl(260, 272, MID), pl(272, 340), pl(340, 360, END)];
  const un = J(M.defaultProject()); un.girders[0].segments = [pl(0, 360)];   // one plate set: the pier sections have the span's plates
  const sp = J(M.defaultProject()); sp.spans = { lengths: [120], continuity: 'simple' }; sp.girders[0].segments = [pl(0, 30, END), pl(30, 90), pl(90, 120, END)]; sp.xs.skews = [0, 0];
  const want = {
    built: [{ kind: 'pos', other: false, ranges: [[0, 88], [128, 232], [272, 360]], spans: ['Span 1', 'Span 2', 'Span 3'], piers: ['Pier 1', 'Pier 2'], negAt: [] },
      { kind: 'neg', other: false, ranges: [[88, 128], [232, 272]], spans: [], piers: ['Pier 1', 'Pier 2'], negAt: [] }],
    trans: [{ kind: 'pos', other: true, ranges: [[0, 20], [340, 360]], spans: [], piers: [], negAt: [] },
      { kind: 'pos', other: false, ranges: [[20, 88], [128, 232], [272, 340]], spans: ['Span 1', 'Span 2', 'Span 3'], piers: ['Pier 1', 'Pier 2'], negAt: [] },
      { kind: 'neg', other: false, ranges: [[88, 100], [120, 128], [232, 244], [260, 272]], spans: [], piers: ['Pier 1', 'Pier 2'], negAt: [] },
      { kind: 'neg', other: false, ranges: [[100, 120], [244, 260]], spans: [], piers: ['Pier 1', 'Pier 2'], negAt: [] }],
    uniform: [{ kind: 'pos', other: false, ranges: [[0, 360]], spans: ['Span 1', 'Span 2', 'Span 3'], piers: ['Pier 1', 'Pier 2'], negAt: ['Pier 1', 'Pier 2'] }],
    simple: [{ kind: 'pos', other: true, ranges: [[0, 30], [90, 120]], spans: [], piers: [], negAt: [] }, { kind: 'pos', other: false, ranges: [[30, 90]], spans: ['Span 1'], piers: [], negAt: [] }] };
  let nS = 0;
  for (const [name, P] of [['built', J(M.defaultProject())], ['trans', tr], ['uniform', un], ['simple', sp]]) {
    const V = SH.gsecData(P, 0, null), T = tabs(P, 0), segs = V.g.segments, w = name;
    assert.deepEqual(J(V.secs.map(q => ({ kind: q.kind, other: q.other, ranges: q.ranges, spans: q.spans, piers: q.piers, negAt: q.negAt }))), want[name], w + ': sections');
    // every segment in exactly one section, with that section's plates; the sets distinct; in order of first station
    const all = V.secs.flatMap(q => q.segs).sort((a, b) => a - b); assert.deepEqual(J(all), segs.map((_, i) => i), w + ': every segment once');
    V.secs.forEach(q => q.segs.forEach(i => ['D', 'tw', 'topB', 'topT', 'botB', 'botT'].forEach(k => assert.equal(segs[i][k], q.p[k], `${w} seg ${i + 1} ${k}`))));
    assert.equal(new Set(V.secs.map(q => q.key)).size, V.secs.length, w + ': distinct');
    V.secs.slice(1).forEach((q, i) => assert.ok(q.first > V.secs[i].first, w + ': order'));
    V.secs.forEach(q => assert.deepEqual(J(q.regs), J(q.kind === 'pos' ? q.spans : q.piers), w + ': regs'));
    // the properties: the Section properties tab's card for those plates and that region
    for (const q of V.secs) { const c = T.card(q.p, q.kind); assert.equal(q.c.region, q.kind, w); ['Mp', 'yp', 'Dcp', 'Rh'].forEach(p => close(q.c[p], c[p], 0, `${w} ${q.kind} ${p}`));
      ['s', 'c3', 'cn', 'cr'].forEach(k => { if (c[k]) ['A', 'yb', 'I'].forEach(p => close(q.c[k][p], c[k][p], 0, `${w} ${k}.${p}`)); }); }
    // the sheets: each section drawn once (its title), its ranges and regions on it; paper D and B fit, no text over a text
    const G = DW.model(P); assert.equal(G.errors.length, 0, w + ': ' + G.errors.join(' '));
    for (const paper of ['D', 'B']) {
      const B = SH.build(G, null, { paper, date: '2026-12-08' }), ss = B.sheets.filter(s => /^gsec0/.test(s.id)), tx = ss.flatMap(s => texts(B, s)), txt = tx.join(' ');
      ss.forEach(s => { assert.ok(!s.over, `${w} ${paper} ${s.id} fits`); const ov = textOverlaps({ E: B.D.E.slice(s.i0, s.iC) }, X); assert.deepEqual(ov.map(describe), [], `${w} ${paper} ${s.id}: text overlaps`); });
      const isHead = t => /^(POSITIVE MOMENT SECTION|NEGATIVE MOMENT \(PIER\) SECTION|GIRDER SECTION \(PROPERTIES FOR POSITIVE FLEXURE\)),/.test(t);
      assert.deepEqual(tx.filter(isHead).map(t => t.split(',')[0]), V.secs.map(q => q.other ? 'GIRDER SECTION (PROPERTIES FOR POSITIVE FLEXURE)' : q.kind === 'pos' ? 'POSITIVE MOMENT SECTION' : 'NEGATIVE MOMENT (PIER) SECTION'), `${w} ${paper}: one title per section, in order`);
      V.secs.forEach(q => { assert.ok(txt.includes(`STATIONS FROM CL BRG. ABUT. 1: ${q.ranges.map(([a, b]) => `${st(a)} TO ${st(b)}`).join(', ')}`), `${w} ${paper}: ranges ${JSON.stringify(q.ranges)}`);
        if (q.other) assert.ok(txt.includes('AT NO SPAN LLDF SECTION AND IN NO PIER ZONE: THE PROPERTIES ARE FOR POSITIVE FLEXURE'), w + ': other note');
        else if (q.kind === 'neg') assert.ok(txt.includes(`${q.piers.join(', ').toUpperCase()} (NEGATIVE MOMENT`), w + ': piers');
        else { assert.ok(txt.includes(`${q.spans.join(', ').toUpperCase()} (POSITIVE MOMENT)`), w + ': spans'); if (q.piers.length) assert.ok(txt.includes(`ALSO IN THE ${q.piers.join(', ').toUpperCase()} ZONE`), w + ': piers noted'); } });
      assert.ok(txt.includes('SECTIONS: ONE PER DISTINCT PLATE SET ALONG THE GIRDER'), w + ': the note');
      if (paper === 'B') ss.forEach(s => assert.ok(texts(B, s).filter(isHead).length <= 1, `${w} B ${s.id}: one section a sheet`));
      nS += ss.length;
    }
  }
  console.log(`       4 projects: every distinct plate set drawn once with its station ranges and regions (transitions: 4 sections, end segments positive flexure, intermediate pier plates negative); ${nS} sheets fit D and B, no text overlap`);
});
