// SBOHR (engineer 2026-12-29: another DOT's limit, named; CLAUDE.md §4): OH6, the drop of the overhang edge as the exterior girder rotates during deck
// placement (engine/constructibility.js dropLoads, dropPanel, edgeDrop). Idaho Transportation Department Bridge Design Manual, December 2025, Arts. 6.10.3
// and 6.10.3.4 (not over 0.20 in) and the example of Appendix A6.1; and a bracket that bears on the web (AASHTO LRFD 10th Ed. C6.10.3.4.1): REVIEW.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), M = W.SBDModel, C = W.SBDConstr;
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);

test('OH6: the example of Idaho A6.1: its loads; its deflections and edge drops, cases 1 and 2', () => {
  // overhang 3.25 ft, bay 9.5 ft, 14 in flanges (1.16 ft), 100 psf deck, 3.0 ft between the flange centers: 90, 488 and 159 lb/ft on each flange
  const Q = C.dropLoads({ w: 0.1, wi: 0.1, OH: 3.25, S: 9.5, b: 1.16, d: 3 }); near(Q.qc, 0.090, 0.001, 'concrete'); near(Q.qs, 0.488, 0.0006, 'screed'); near(Q.ql, 0.159, 0.0005, 'live load');
  near(Q.To, 0.513, 0.002); near(Q.Ti, 0.242, 0.001); near(Q.Ts, 1.463, 0.001); near(Q.Tl, 0.160, 0.002); near(Q.Tw, 0.319, 0.001);
  // case 1: panels 20, 20 ft, the first checked; case 2: 20, 25, 25, 25 ft, the third. I: 229 / 314 in⁴ (1 / 1.375 in top), 314 / 372 in⁴ (1.375 / 1.625 in bottom)
  const c1 = q => C.dropPanel({ L: [20, 20], i: 0, top: [[0, 40, 229]], bot: [[0, 40, 314]], qc: 0.090, qs: q, ql: 0.159, d: 36 });
  const c2 = q => C.dropPanel({ L: [20, 25, 25, 25], i: 2, top: [[0, 45, 314], [45, 95, 229]], bot: [[0, 45, 372], [45, 95, 314]], qc: 0.090, qs: q, ql: 0.159, d: 36 });
  // with the 488 lb/ft of the manual's own table: 0.43 and 0.62 in, against 0.41 and 0.61 in published (within 5 %, on the safe side)
  const s = a => a[0] + a[1] + a[2], a = c1(0.488), b = c2(0.488); near(a.th * 39, 0.427, 0.003, 'case 1'); near(b.th * 39, 0.622, 0.003, 'case 2'); assert.ok(a.th * 39 >= 0.41 && a.th * 39 < 1.05 * 0.41 && b.th * 39 >= 0.61 && b.th * 39 < 1.05 * 0.61);
  // concrete and live load, each flange, as published (in): case 1 0.035, 0.061 / 0.025, 0.044; case 2 0.043, 0.100 / 0.031, 0.074
  [[a.t, [0.035, 0.061]], [a.b, [0.025, 0.044]]].forEach(([u, v]) => { near(u[0], v[0], 0.0015); near(u[2], v[1], 0.0015); }); [[b.t, [0.043, 0.100]], [b.b, [0.031, 0.074]]].forEach(([u, v]) => { near(u[0], v[0], 0.002); near(u[2], v[1], 0.005); });
  // the machine load: case 1's published 0.124 and 0.090 in are those of the 450 lb/ft written on its load sketch (the vertical load), not of 488
  const q = c1(0.450); near(q.t[1], 0.124, 0.001); near(q.b[1], 0.090, 0.001); near((s(q.t) + s(q.b)) / 36 * 39, 0.41, 0.005);
});

/* 60 ft simple span, 5 girders at 8 ft, overhang 3.25 ft, 8.5 in deck, PL 14 × 1 flanges, 21 × 1/2 web, braces at 20 ft */
function bridge(o) {
  const P = M.newProject(); o = o || {}; P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [0, 0]; P.deck.haunch = 2; P.framing.splices = [];
  P.girders.forEach(g => { g.segments = [{ x0: 0, x1: 60, D: 21, tw: 0.5, topB: o.bf || 14, topT: 1, botB: o.bf || 14, botT: 1 }]; }); if (o.oh) P.constr = { oh: { ...C.OH_DEF, ...o.oh } }; if (o.ohR) P.xs.ohR = o.ohR; return P;
}
const build = (P, j) => { const gi = P.girders.findIndex((g, i) => M.typeLines(P, i).includes(j || 0)), R = W.SBDConstrUI.build({ P: M.atLine(P, gi, j || 0), g: gi, src: 'project' }); assert.ok(!R.err, R.err); return R; };

test('OH6: hand check: the end panel of a 60 ft span', () => {
  const R = build(bridge()), D = R.oh.drop, r = D.gov; assert.equal(D.rows.length, 3); assert.deepEqual([r.x0, r.x1], [0, 20]);
  // T_o = 0.150(8.5/12)(3.25 − 0.5833)(1.9167) = 0.5431; T_i = 0.150(8.5/12)(8 − 1.1667)/2 (0.5833) = 0.2118 kip-ft/ft; d = 22 in = 1.8333 ft: q_c = 0.1807 kip/ft
  near(r.qc, 0.18071, 1e-5); near(r.qs, 0.45 * 3.25 / (22 / 12), 1e-9); near(r.ql, (0.030 * 3.25 ** 2 / 2 + 0.075 * 4.25) / (22 / 12), 1e-9); near(r.It, 14 ** 3 / 12, 1e-9);
  // two equal panels, the first loaded with w over all of it: at its middle δ = 5wL⁴/384EI − M_B L²/16EI, M_B = wL²/16 (moment distribution over the next, empty panel)
  const EI = 29000 * 14 ** 3 / 12, L = 240, u = w => (5 * (w / 12) * L ** 4 / 384 - (w / 12) * L ** 2 / 16 * L ** 2 / 16) / EI; const one = C.dropPanel({ L: [20, 20], i: 0, top: [[0, 40, 14 ** 3 / 12]], bot: [[0, 40, 14 ** 3 / 12]], qc: r.qc, qs: 0, ql: r.ql, d: 22 });
  near(one.t[0], u(r.qc), 1e-9, 'δ_c'); near(one.t[2], u(r.ql), 1e-9, 'δ_ℓ');
  // δ_t = δ_b = 0.3868 in; θ = 0.7736/22 = 0.03517; Δ = 0.03517(39) = 1.371 in against 0.20: 6.86 N.G.
  near(r.t.reduce((a, b) => a + b), 0.3868, 1e-4); near(r.th, 0.03517, 1e-5); near(r.drop, 1.3715, 1e-3); near(D.check.ratio, 6.857, 1e-3); assert.equal(D.check.ok, false);
  assert.equal(R.govAll.check.id, 'OH6'); near(R.spans[0].ohd.ratio, 6.857, 1e-3); near(D.rows[2].drop, r.drop, 1e-9, 'the last panel, poured the other way');
  const st = D.steps, ids = st.map(s => s.id); ['To', 'Ti', 'qc', 'qs', 'ql', 'dt', 'db', 'th', 'D', 'ok'].forEach(k => assert.ok(ids.includes('oh.drop.' + k), k)); near(st.find(s => s.id === 'oh.drop.D').value, r.drop, 1e-12);
  st.forEach(s => assert.match(s.ref, /Idaho DOT Bridge Design Manual \(12\/2025\)/)); assert.equal(W.SBDConstrUI.groups('x', st).length, 1, 'one topic');
});

test('OH6: 24 in flanges and the other exterior line with its own overhang; interior lines: none; OH1–OH5 unchanged', () => {
  near(build(bridge({ bf: 24 })).oh.drop.gov.drop / build(bridge()).oh.drop.gov.drop, (14 / 24) ** 3, 0.03);
  const P = bridge({ ohR: 2 }), a = build(P, 0).oh.drop, b = build(P, 4).oh.drop; assert.equal(a.OH, 3.25); assert.equal(b.OH, 2); assert.ok(b.gov.drop < 0.6 * a.gov.drop);
  assert.equal(build(P, 2).oh, null, 'an interior line');
  const R = build(P, 0), F = R.F, X = C.girder(F.locs, F.prj, { supports: F.supports, oh: { ...F.oh, drop: null } }); assert.deepEqual(X.oh.rows.map(r => r.checks.map(c => c.ratio)), R.oh.rows.map(r => r.checks.map(c => c.ratio))); assert.equal(X.spans[0].ohd, undefined);
});

test('OH6: the Report section and the notes; a bracket on the web: REVIEW and a note on the overhang sheet', () => {
  const P = bridge(), sec = Q => { const P1 = M.atLine(Q, 0, 0), B = W.SBDReportData.compute(P1, 0, { want: { cn: true, an: true, frm: true } }); return W.SBDReportBuild.model(B, {}).sections.find(s => s.id === 'cn'); };
  const s = sec(P), d = s.subs.find(q => /OH6/.test(q.title)); assert.match(d.items[0].text, /Idaho Transportation Department Bridge Design Manual, December 2025, Arts\. 6\.10\.3 and 6\.10\.3\.4/); assert.match(d.items[1].text, /Assumptions: unfactored loads.*braces do not move/);
  assert.ok(d.items.some(i => i.type === 'steps' && i.steps.some(q => q.id === 'oh.drop.ok'))); assert.match(JSON.stringify(s.subs[0]), /Edge drop OH6/);

  assert.match(C.dropNotes(P)[1], /Temporary ties and struts .* not credited/); assert.doesNotMatch(C.dropNotes(bridge({ oh: { tor: 'brace' } }))[1], /not credited/);
  const hb = v => C.webText(C.hbUse(P, P.girders[0], { hb: v })); assert.equal(hb(54), ''); assert.equal(hb(24), ''); assert.match(hb(18), /^REVIEW: with h_b = 18\.00 in the bracket's lower end bears on the web 6\.00 in above the bottom flange/);
  const sheet = Q => { const G = W.SBDDrawings.model(Q); return JSON.stringify(W.SBDSheets.build(G, W.SBDSheets.results(Q, G), { paper: 'D', date: '2026-12-29' })); }, Z = bridge({ oh: { hb: 18 } });
  assert.match(sheet(Z), /BEAR ON THE GIRDER WEB ABOVE THE BOTTOM FLANGE/); assert.doesNotMatch(sheet(P), /BEAR ON THE GIRDER WEB/); assert.ok(sec(Z).subs.find(q => /^Overhang brackets/.test(q.title)).items.some(i => i.warn && /^REVIEW: with/.test(i.text)));
});

test('the web note on the DECK OVERHANG sheet: beside the web, the sheet scale kept (built-in project, h_b = 54 in under 62.75 in), paper B', () => {
  for (const paper of ['B']) { const oh = hb => { const P = M.defaultProject(); P.constr = { ...(P.constr || {}), oh: { ...C.OH_DEF, ...((P.constr || {}).oh || {}), hb } }; const G = W.SBDDrawings.model(P), R = W.SBDSheets.build(G, W.SBDSheets.results(P, G), { paper, date: '2026-12-29' }), s = (R.sheets || R.D.sheets).find(q => q.id === 'oh'); return { k: s.k, t: JSON.stringify(R.D.E.slice(s.i0, s.i1)) }; };
    const a = oh(54), b = oh(62.75); assert.match(a.t, /THE BRACKETS AS DESIGNED/); assert.doesNotMatch(b.t, /THE BRACKETS AS DESIGNED/); assert.equal(a.k, b.k, `paper ${paper}: scale`); }
});
