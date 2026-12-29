// SBGXS (2026-12-29, engineer request): the "Plates and dimensions" sub-tab of the Section properties tab (apps/steel-bridge/ui/gfxdet.js
// girderSection): the girder cross-section of the selected plate segment to scale with every size, and tables of the plates, the depths, the
// deck bars and every plate segment. Display only: every value must be the project's, or the one the tab works (index.html calc()).
// 1. The model and the tables against the project and SBDSections.card (A, d) and its bar steps (A_rt, A_rb), called as index.html calc().
// 2. The figure at the desktop and the phone width: no NaN, fits its width, every size written, callouts clear of each other and leaders not crossed;
//    the drawn plates are to scale (one scale for every plate, both directions).
// 3. Rolled shape, noncomposite, no haunch, no wearing surface, bars saved as areas, uncoated weathering steel (RIDOT): what each shows.
// 4. Download DXF: the girder section of the Drawings tab with this segment's plates.
// Hand check (built-in project, segment 1: 16 x 3/4, 60 x 9/16, 16 x 1 1/8; haunch 2, deck 8 1/2 total): A = 12.00 + 33.75 + 18.00 = 63.75 in^2;
// d = 1.125 + 60 + 0.75 = 61.875 in; overall 61.875 + 2 + 8.5 = 72.375 in; top bars #6 at 7 1/2 on b_eff 114: 0.44 x 114 / 7.5 = 6.688 in^2.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared('aisc-w.js', ...FILES, E('engine/rolled.js'), E('ui/vizkit.js'), E('ui/gfxdet.js'));
const M = W.SBDModel, SEC = W.SBDSections, OWN = W.SBDOwners, SH = W.SBDSheets, X = W.SharedDxf, U = W.SharedUnits, GD = W.SBDGfxDet, VK = W.SBDVizKit, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
let card = null; VK.detCard = (slot, o) => { card = o; return { el: {} }; };
// index.html calc() for type gi, segment seg
function tabR(P, gi, seg) {
  const g0 = P.girders[gi], PV = M.atLine(P, gi, M.designLine(P, g0)), g = PV.girders[gi], s = g0.segments[seg], G = M.GRADES, m = P.materials, d = P.deck;
  const lf = OWN.loadFactors(P.ownerRules.owner, P.ownerRules.eta, P.xs.nb), nr = SEC.modularRatio(m.concrete.fc, m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc, m.concrete.K1, m.concrete.nRule);
  const Ws = M.wsOf(P), plates = M.netPlates({ D: s.D, tw: s.tw, topB: s.topB, topT: s.topT, botB: s.botB, botT: s.botT }, Ws), bj = W.SBDAnalysis.lineOf(PV, g), beff = M.beffOf(PV, g, bj);
  const deck = { composite: d.composite, ts: d.ts, haunch: OWN.haunchInProps(d.haunch, lf), beff, rebar: M.deckRebar(P) }, mat = M.fywMat(P, { Fyt: G[m.steel.top].Fy, Fyb: G[m.steel.bot].Fy, Fyw: G[m.steel.web].Fy, Fyr: m.rebar.Fyr, fc: m.concrete.fc });
  return { P: PV, R: { g: g0, s, nr, lf, beff, bj, W: Ws, c: SEC.card(plates, deck, mat, nr.n, { region: 'pos', rebarInPositive: d.rebarInPositiveMp }), warnings: [] } };
}
const show = (P, gi, seg) => { const q = tabR(P, gi, seg); card = null; GD.girderSection({ innerHTML: '' }, { P: q.P, R: q.R, gi, seg, onSeg() {}, dxf: () => SH.gsecGraphic(q.P, gi, seg) }); assert.ok(card, 'card'); return { ...q, card, m: GD.gxsModel(q.P, q.R, gi, seg) }; };
const plain = h => String(h).replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
const D0 = () => J(M.defaultProject());

test('SBGXS: the tables: plate sizes, areas and depth = the Section properties values; bars = their worked steps; every plate segment (hand check)', () => {
  let n = 0;
  for (const P of [D0(), J(M.newProject())]) P.girders.forEach((g, gi) => g.segments.forEach((s, i) => { const { R, m, card: c } = show(P, gi, i), t = plain(c.tbl), st = id => R.c.steps.find(q => q.id === id).value;
    close(m.d, R.c.s.d, 1e-9, 'd'); close(s.topB * s.topT + s.D * s.tw + s.botB * s.botT, R.c.s.A, 1e-9, 'A'); assert.ok(t.includes(`Total steel ${U.fmt(R.c.s.A, 2)}`), 'total area'); assert.ok(t.includes(`= ${U.fmt(R.c.s.d, 3)} in`), 'd shown');
    [['Top flange', s.topB, s.topT], ['Web', s.D, s.tw], ['Bottom flange', s.botB, s.botT]].forEach(([nm, b, k]) => assert.ok(t.includes(`${nm} ${X.frac(b)} × ${X.frac(k)} ${U.fmt(b, 2)}(${U.fmt(k, 4)}) = ${U.fmt(b * k, 2)}`), `${nm} row: ${t.slice(0, 260)}`));
    ['Art', 'Arb'].forEach(k => assert.ok(t.includes(`= ${U.fmt(st('sec.cr.' + k), 3)}`), k)); ['sec.s.A', 'sec.s.d', 'sec.cr.Art', 'sec.cr.Arb'].forEach(id => assert.ok(c.tbl.includes(`href="#st-${id}"`) && R.c.steps.some(q => q.id === id), `link ${id}`));
    assert.equal((c.tbl.match(/ to \d/g) || []).length, g.segments.length, 'every segment'); assert.equal((c.tbl.match(/class="gov"/g) || []).length, 1); assert.equal(c.seg ? c.seg.items.length : 1, g.segments.length); n++; }));
  const { m, card: c } = show(D0(), 0, 0), t = plain(c.tbl); close(m.H, 72.375, 1e-9, 'overall'); ['Total steel 63.75', '= 61.875 in', '= 72.375 in', '0.44(114.00) / 7 1/2 = 6.688'].forEach(q => assert.ok(t.includes(q), q)); console.log(`       ${n} plate segments`);
});

// the figure's plates (px): the dt-st polygons in drawing order bottom flange, web, top flange
function figure(html) {
  const pol = [...html.matchAll(/<polygon points="([^"]+)" class="dt-st"/g)].map(q => { const p = q[1].split(' ').map(t => t.split(',').map(Number)), x = p.map(t => t[0]), y = p.map(t => t[1]); return { w: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) }; });
  const led = [...html.matchAll(/<polyline points="([^"]+)" class="dt-dim" fill="none"/g)].map(q => q[1].split(' ').map(t => t.split(',').map(Number)));
  const txt = [...html.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*style="font-size:([\d.]+)px"[^>]*>(.*?)<\/text>/g)].map(q => ({ x: +q[1], y: +q[2], sz: +q[3], s: plain(q[4]).trim() }));
  return { pol, led, txt, vb: /viewBox="([^"]+)"/.exec(html)[1].split(' ').map(Number) };
}
function checkFig(name, q) {
  const p = q.m.p; [1000, 700, 380].forEach(wd => { const h = q.card.draw(wd).html, F = figure(h), nm = `${name} at ${wd}`; assert.ok(/^<svg /.test(h) && !/NaN|undefined|Infinity/.test(h), nm); assert.ok(F.vb[2] <= wd * 1.02, `${nm}: width ${F.vb[2]}`);
    const ks = [[p.botB, p.botT], [p.tw, p.D], [p.topB, p.topT]].flatMap(([b, t], i) => [F.pol[i].w / b, F.pol[i].h / t]), k = F.pol[1].h / p.D; ks.forEach(v => close(v, k, k * 0.05 + 0.02, `${nm}: to scale`));
    const col = Math.max(...F.led.map(l => l[3][0])), L = F.txt.filter(t => Math.abs(t.x - col - 4) < 0.1).sort((a, b) => a.y - b.y); assert.ok(L.length >= F.led.length, `${nm}: callouts`);
    for (let i = 1; i < L.length; i++) assert.ok(L[i].y - L[i - 1].y >= L[i].sz * 1.15, `${nm}: "${L[i - 1].s}" / "${L[i].s}"`);
    const A = [...F.led].sort((a, b) => a[0][1] - b[0][1]); for (let i = 1; i < A.length; i++) assert.ok(A[i][3][1] >= A[i - 1][3][1] - 0.01, `${nm}: leaders in order`);
    F.txt.forEach(t => assert.ok(t.y > F.vb[1] && t.y < F.vb[1] + F.vb[3], `${nm}: text inside`)); }); }
const words = q => plain(q.card.draw(1000).html);

test('SBGXS: the figure is to scale, fits, names every size with no callout over another; rolled, noncomposite, no haunch, areas as saved, weathering steel', () => {
  const P0 = D0(); P0.girders[0].segments.forEach((s, i) => { const q = show(P0, 0, i), t = words(q); checkFig(`segment ${i + 1}`, q);
    [`Top flange ${X.frac(s.topB)} × ${X.frac(s.topT)} in`, `Web ${X.frac(s.D)} × ${X.frac(s.tw)} in`, `Bottom flange ${X.frac(s.botB)} × ${X.frac(s.botT)} in`, `D = ${X.frac(s.D)} in`, `d = ${X.frac(s.botT + s.D + s.topT)} in`, 'Haunch 2 in', 'Deck 8 1/2 in total', '= 114.00 in', 'Top longitudinal bars #6 @ 7 1/2 in', 'Bottom longitudinal bars #5 @ 8 in', 'Grade 50W'].forEach(w => assert.ok(t.includes(w), `segment ${i + 1}: "${w}" in ${t}`)); });
  const mk = f => { const P = D0(); f(P); const q = show(P, 0, 0); checkFig(f.toString().slice(0, 60), q); return { q, t: words(q), n: plain((q.card.notes || []).join(' ')), T: plain(q.card.tbl) }; };
  let r = mk(P => { P.deck.composite = false; }); assert.ok(!r.t.includes('114.00') && /Noncomposite girder: the deck and its bars are drawn but are not in any section property/.test(r.n));
  r = mk(P => { P.deck.haunch = 0; }); assert.ok(!r.t.includes('Haunch'));
  r = mk(P => { P.deck.tdeck = P.deck.ts; }); assert.ok(r.t.includes('structural') === false && /Deck t s = 8 in/.test(r.t), r.t);
  r = mk(P => { P.deck.longBars = false; delete P.deckDesign; }); assert.ok(/area as saved/.test(r.T) || /@/.test(r.T));
  r = mk(P => { Object.assign(P.girders[0].segments[0], { D: 20, topB: 8, botB: 8 }); });   // a shallow girder
  r = mk(P => { Object.assign(P.girders[0].segments[0], { D: 120, topB: 24, botB: 30, botT: 3 }); });   // a deep one
  r = mk(P => { P.ownerRules.owner = 'RIDOT'; P.materials.wsUncoated = 'yes'; }); if (r.q.R.W) { assert.ok(/Design thickness/.test(r.T) && /plates as ordered/.test(r.n)); assert.ok(r.q.card.tbl.includes('#st-ws.tw') && !r.q.card.tbl.includes('#st-sec.s.A')); assert.ok(r.T.includes(U.fmt(r.q.R.s.tw - r.q.R.W.w, 4)), 'design web'); } else assert.fail('RIDOT uncoated weathering steel: no design plates');
  // a rolled shape (engine/rolled.js): named, its equivalent plates with decimals where not in sixteenths
  const P = D0(), s = P.girders[0].segments[0]; W.SBDRolled.apply(s, 'W36X150'); const q = show(P, 0, 0), t = words(q), T = plain(q.card.tbl); checkFig('rolled', q); const nm = W.SBDRolled.label(s); assert.ok(nm && t.includes(`Rolled shape ${nm}`) && t.includes('equivalent plate') && T.includes(`${nm} as three plates`), t);
  assert.ok(t.includes(U.fmt(s.D, 3)) || t.includes(X.frac(s.D)), 'web depth'); [s.topT, s.tw].forEach(v => assert.ok(Math.abs(v * 16 - Math.round(v * 16)) < 1e-6 || t.includes(U.fmt(v, 3)), `size ${v} not rounded to a sixteenth`));
});

test('SBGXS: Download DXF: the girder section of the Drawings tab for the segment shown, valid, with its plates and properties', () => {
  const P = D0(); P.girders[0].segments.forEach((s, i) => { const q = show(P, 0, i), g = q.card.dxf(), tx = g.D.E.filter(e => e.t === 'TEXT' || e.t === 'DIM').map(e => e.s), has = t => assert.ok(tx.some(v => v.includes(X.str(t))), `segment ${i + 1}: ${t}`);
    has(`TOP FL. ${X.frac(s.topB)}" x ${X.frac(s.topT)}"`); has(`WEB ${X.frac(s.D)}" x ${X.frac(s.tw)}"`); has(`BOT. FL. ${X.frac(s.botB)}" x ${X.frac(s.botT)}"`); has(U.fmt(q.R.c.s.A, 2)); has(U.fmtInt(q.R.c.s.I)); assert.match(g.file, new RegExp(`segment-${i + 1}$`)); assert.ok(tx.some(v => /SCALE: .*= 1'-0"/.test(v)), 'a named scale: ' + tx.filter(v => /SCALE/.test(v)));
    const v = X.validate ? X.validate(g.D.toDXF({ ltscale: 1 })) : null; if (v) assert.ok(v.ok !== false && !(v.errors && v.errors.length), JSON.stringify(v).slice(0, 300)); });
});
