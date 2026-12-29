// SBTYP (2026-12-29, engineer: "The typical section is most important to me, on the smaller 11x17, that should be fill page with the callous fully
// expanded no (#). On the full size sheet it should be larger also the girder typical section showing the plate sizes, rebar, etc has been
// removed."): the plan set's typical section sheet, SBDSheets.build(G, RS, { set: 'P' }). Drawings only.
//   1. the typical section at the largest scale of the list at which its deck fits the sheet's width (and the callouts its height), every callout
//      written out as on the raw drawing, none numbered, no keyed notes; on paper D the girder sections under it;
//   2. the typical girder sections: one per girder type in use and distinct plate set, with the project's plates, grades, haunch, deck, bars,
//      studs and flange-to-web weld; none of the design values; the same section stays on the design set with them;
//   3. thickened overhangs, a noncomposite deck: stated on the plan set (rolled shapes: smoke steel-bridge-rolled).
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { textOverlaps, describe } from './overlap.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o)), date = '2026-12-29';
const mk = f => { const P = J(M.defaultProject()); f(P); return P; };
const wide = P => { P.xs.nb = 18; P.xs.bays = Array(17).fill(4.5); P.xs.ohL = P.xs.ohR = 1.75; P.xs.sidewalks = { L: { w: 6, t: 8 }, R: { w: 6, t: 8 }, ped: 75 }; };   // an 80 ft deck
const build = (P, paper, set) => { const G = DW.model(P); assert.deepEqual(J(G.errors), []); return { G, B: SH.build(G, null, { paper, set, date }) }; };
const ents = (B, s) => B.D.E.slice(s.i0, s.iC), T = E => E.filter(e => (e.t === 'TEXT' || e.t === 'DIM') && e.s != null).map(e => X.str(String(e.s))), sec = B => B.sheets.find(s => s.ids.includes('sec'));
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);

test('SBTYP: the typical section fills the sheet: 80 ft deck, 34 x 22 at 3/8 in, 11 x 17 at 3/16 in; callouts in words', () => {
  const P = mk(wide); for (const [paper, k] of [['D', 32], ['B', 64]]) { const { G, B } = build(P, paper, 'P'), s = sec(B), E = ents(B, s), t = T(E).join(' ').replace(/\s+/g, ' ');
    assert.ok(!s.over); assert.equal(s.k, k, `paper ${paper}: 1:${s.k}`);
    const w = (G.ys[G.nb - 1] + G.deck.ohL + G.deck.ohR) * 12 / k, page = paper === 'D' ? 34 : 17; near(w, paper === 'D' ? 30 : 15, 1e-9, 'the deck on paper, in'); assert.ok(w / page > 0.88, `${w} in of ${page}`);
    assert.ok(!/\(\d\)/.test(t), 'no numbered callouts'); assert.ok(!B.sheets.some(q => T(ents(B, q)).some(x => /KEYED NOTES/.test(x))), 'no keyed notes');
    // every appurtenance callout of the raw 34 x 22 drawing, word for word (its lines may break elsewhere)
    const raw = build(P, 'D').B, C = T(ents(raw, sec(raw))).filter(x => /KLF (DC|DW)/.test(x)); assert.ok(C.length >= 5, `${C.length} callouts`);
    const word = x => x.split(/\s+/).sort().join(' '), have = T(E); C.forEach(c => { const ls = []; let i = have.findIndex(x => c.startsWith(x) && x.length > 4); assert.ok(i >= 0 || have.some(x => c.includes(x) && x.length > 12), `"${c}"`); ls.push(i); });
    const all = new Map(); have.flatMap(x => x.split(/\s+/)).forEach(x => all.set(x, (all.get(x) || 0) + 1)); const need = new Map(); C.flatMap(x => word(x).split(' ')).forEach(x => need.set(x, (need.get(x) || 0) + 1)); need.forEach((n, x) => assert.ok((all.get(x) || 0) >= n, `"${x}" ${all.get(x) || 0} of ${n}`));
    assert.deepEqual(textOverlaps({ ...B.D, E }, X).map(describe), []); }
});

test('SBTYP: no larger scale of the list would fit; the girder sections under the typical section on 34 x 22, on the next sheet on 11 x 17', () => {
  for (const [name, f] of [['3 spans', () => {}], ['18 girders', wide], ['4 girders', P => Object.assign(P.xs, { nb: 4, bays: [8, 8, 8], ohL: 3, ohR: 3 })]]) for (const paper of ['D', 'B']) {
    const { G, B } = build(mk(f), paper, 'P'), s = sec(B), up = DW.SCALES.filter(k => k < s.k && k >= 12).pop(), wIn = (G.ys[G.nb - 1] + G.deck.ohL + G.deck.ohR) * 12;
    if (up) assert.ok(wIn / up > (paper === 'D' ? 32.5 : 15.5), `${name} ${paper}: 1:${up} would fit (${(wIn / up).toFixed(1)} in)`);   // the width inside the border (34 - 0.75 - 0.5, 17 - 0.75 - 0.5 in) less 0.125 in each side
    const g = B.sheets.filter(q => q.ids.some(i => /^tgir/.test(i))); assert.ok(g.length >= 1); if (paper === 'D') assert.ok(g.includes(s), `${name}: on the section's sheet`); else { assert.equal(g[0].n, s.n + 1); assert.ok(T(ents(B, s)).join(' ').includes(`TYPICAL GIRDER SECTION, SHEET ${g[0].n}`)); }
    B.sheets.filter(q => q === s || g.includes(q)).forEach(q => { assert.ok(!q.over); assert.deepEqual(textOverlaps({ ...B.D, E: ents(B, q) }, X).map(describe), [], `${name} ${paper} ${q.id}`); });
    console.log(`       ${name}, paper ${paper}: ${s.title} at 1:${s.k}, deck ${(wIn / s.k).toFixed(1)} in wide`); }
});

test('SBTYP: the typical girder sections: each plate set of each type once, the project\'s sizes, bars, studs and weld; no design values', () => {
  const P = mk(P => { P.girders = [P.girders[0], { ...J(P.girders[0]), name: 'Interior', segments: J(P.girders[0].segments).map(s => ({ ...s, topB: s.topB + 1 })) }]; P.studs = { ...(P.studs || {}), d: 0.875, h: 6, zones: [{ x1: 0, x2: 360, nr: 4, p: 9 }] }; });
  for (const paper of ['D', 'B']) for (const Q of [mk(() => {}), P]) { const { G, B } = build(Q, paper, 'P'), D = build(Q, paper, 'D').B, S = B.sheets.filter(q => q.ids.some(i => /^tgir/.test(i))), t = S.flatMap(q => T(ents(B, q))), fr = v => `${X.frac(v, 16)}"`;
    const types = [...new Set(G.girders.map(g => g.pg))], sets = types.flatMap(pg => { const m = new Map(); G.girders.find(g => g.pg === pg).segs.forEach(s => m.set([s.D, s.tw, s.topB, s.topT, s.botB, s.botT].join(), s)); return [...m.values()]; });
    assert.equal(t.filter(x => /^TYPICAL GIRDER SECTION/.test(x)).length, sets.length, `paper ${paper}: ${sets.length} plate sets`);
    const mt = Q.materials.steel, n = re => t.filter(x => re === x || (re.test && re.test(x))).length;
    sets.forEach(s => { [`TOP FL. ${fr(s.topB)} x ${fr(s.topT)} (GR. ${mt.top.toUpperCase()})`, `WEB ${fr(s.D)} x ${fr(s.tw)} (GR. ${mt.web.toUpperCase()})`, `BOT. FL. ${fr(s.botB)} x ${fr(s.botT)} (GR. ${mt.bot.toUpperCase()})`].forEach(x => assert.ok(n(x) >= 1, x)); });
    const r = M.rebarAt(Q, 100), bar = A => SH.BARN.find(q => Math.abs(q[1] - A) < 1e-9)[0], d = Q.deck, tot = Math.max(d.ts, +d.tdeck || d.ts);
    ['top', 'bot'].forEach(k => assert.equal(n(`${k === 'top' ? 'TOP' : 'BOT.'} LONGIT. ${bar(r[k].Ab)} @ ${fr(r[k].s)}`), sets.length, `${k} bars`));
    assert.equal(n(new RegExp(`^BOT\\. TRANSV\\. #\\d+( @ .*)?, CLR\\. ${X.frac(r.bot.cov, 16)}"$`)), sets.length); assert.equal(n(new RegExp(`^TOP TRANSV\\. #\\d+( @ .*)?, CLR\\. ${X.frac(r.top.cov, 16)}"${tot > d.ts ? ' BELOW THE WEARING SURFACE' : ''}$`)), sets.length);
    assert.equal(n(new RegExp(`^DECK ${X.frac(tot, 16)}"`)), sets.length); assert.equal(n(`HAUNCH ${fr(d.haunch)}`), sets.length); assert.equal(n(Q.studs && (Q.studs.zones || []).length ? `7/8" DIA. x 6" HEADED STUDS, 4 PER ROW` : /HEADED STUDS$/), sets.length, 'studs'); assert.equal(n('TYP. TOP AND BOT.'), sets.length);
    sets.forEach(s => [`WEB ${X.fmtFtIn16(s.D)}`, `GIRDER ${X.fmtFtIn16(s.topT + s.D + s.botT)}`].forEach(x => assert.ok(n(x) >= 1, x)));
    // the stations of a type's sections cover its girders' length once: the ranges, each type's in order, join end to end from 0 to the length
    const ft = x => { const m = /^(\d+)'-(\d+)(?: (\d+)\/(\d+))?"$/.exec(x); assert.ok(m, x); return +m[1] + (+m[2] + (m[3] ? m[3] / m[4] : 0)) / 12; }, L = Q.spans.lengths.reduce((a, b) => a + b, 0), rg = [...t.join(' ').matchAll(/(\d+'-[\d \/]+") TO (\d+'-[\d \/]+")/g)].map(m => [ft(m[1]), ft(m[2])]);
    const nt = types.length, len = rg.reduce((a, [x, y]) => a + y - x, 0); near(len, nt * L, 0.02, 'length of the ranges'); const ev = new Map(); rg.forEach(([x, y]) => { ev.set(x, (ev.get(x) || 0) + 1); ev.set(y, (ev.get(y) || 0) - 1); }); ev.forEach((v, x) => assert.equal(v, x === 0 ? nt : Math.abs(x - L) < 0.01 ? -nt : 0, `station ${x}`));
    assert.ok(!t.some(x => /b_eff|A_r|N\.A\.|M_p|SECTION PROPERTIES|KIP/.test(x)), 'no design values on the plans');
    const dt = D.sheets.filter(q => q.ids.some(i => /^gsec/.test(i))).flatMap(q => T(ents(D, q))); assert.ok(dt.some(x => /b_eff = /.test(x)) && dt.some(x => /SECTION PROPERTIES/.test(x)), 'the design set keeps them'); }
});

test('SBTYP: thickened overhangs and a noncomposite deck on the plan set', () => {
  const oh = mk(P => { P.deck.tOH = (+P.deck.tdeck || P.deck.ts) + 3; }), a = build(oh, 'D', 'P'); if (a.G.deck.tX > 0) assert.ok(T(ents(a.B, sec(a.B))).join(' ').includes(`DECK OVERHANGS ${X.frac(a.G.deck.tOH)} IN. TOTAL`), 'overhang');
  else assert.fail('the case has no thickened overhang');
  const nc = build(mk(P => { P.deck.composite = false; }), 'D', 'P').B, t = nc.sheets.filter(q => q.ids.some(i => /^tgir/.test(i))).flatMap(q => T(ents(nc, q))); assert.ok(!t.some(x => /HEADED STUDS/.test(x)), 'noncomposite: no studs'); assert.ok(t.some(x => /^WEB /.test(x)));
});
