// SBHB (engineer 2026-12-29: "Yes, limit the bracket height and add the note"; CLAUDE.md §4): the overhang bracket's vertical projection h_b used by
// OH1–OH5 is not more than the depth from the deck soffit to the bottom of the web (engine/constructibility.js hbUse; AASHTO LRFD 10th Ed.
// C6.10.3.4.1: where practical the brackets are carried to the intersection of the bottom flange and the web). Made-up bridge, hand check below.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/gfxa.js')), M = W.SBDModel, C = W.SBDConstr;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
W.SBDReportData.install();
/* 60 ft simple span, 5 girders at 8 ft, haunch 2 in, PL 1 × 14 flanges, web 21 × 1/2; the bracket inputs are the defaults (a 36, h_b 54 in) */
function bridge(D, hb) {
  const P = M.newProject(); P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [0, 0]; P.deck.haunch = 2; P.framing.splices = [];
  P.girders.forEach(g => { g.segments = [{ x0: 0, x1: 60, D, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: 1 }]; }); if (hb) P.constr = { oh: { ...C.OH_DEF, hb } };
  const gi = P.girders.findIndex(g => g.lines.includes(0)); return { P: M.atLine(P, gi, 0), gi };
}
const run = o => { const R = W.SBDConstrUI.build({ P: o.P, g: o.gi, src: 'project' }); assert.ok(!R.err, R.err); return R; };

test('SBHB: hand check: 54 in entered on a girder 24 in from the soffit to the bottom of the web: 24 in used', () => {
  const o = bridge(21), q = C.hbUse(o.P, o.P.girders[o.gi], (o.P.constr || {}).oh); assert.deepEqual([q.on, q.hb, q.ent, q.lim], [true, 24, 54, 24]);   // 2 + 1 + 21 = 24 in
  const R = run(o), O = R.oh, r = O.rows.find(z => z.Mu > 0 && z.Lb > 0);
  // w_u = 1.25(0.150 × 9/12 × 30/12 = 0.28125) + 1.5(0.010 × 2.5 + 0.085 + 0.025 + 0.125 + 0.020 × 2.5 = 0.310) = 0.8166 kip/ft
  near(O.wu, 0.81656, 1e-4, 'w_u');
  // F_ℓ = 0.81656 × 36/24 = 1.2248 kip/ft (before: × 36/54 = 0.5444); P_ℓ = 1.5(3)(36/24) = 6.75 kip (before 3.00)
  near(O.Fl, 1.22484, 1e-4, 'F_l'); near(O.Pl, 6.75, 1e-9, 'P_l');
  // M_ℓ = F_ℓ L_b²/12 + P_ℓ L_b/8 (C6.10.3.4.1-1, -2); L_b = 15 ft: 22.97 + 12.66 = 35.62 kip-ft = 427.5 kip-in (before 190.0); S = 1(14²)/6 = 32.667 in³: 13.09 ksi (before 5.82)
  const Ml = Lb => (1.22484 * Lb ** 2 / 12 + 6.75 * Lb / 8) * 12; near(Ml(15), 427.5, 0.1); near(r.Ml, Ml(r.Lb), 0.05, 'M_l'); near(r.c.fl1, r.Ml / (14 * 14 / 6), 1e-6, 'f_l1');
  // x = 30 ft, L_b = 20 ft: M_ℓ = (1.22484(400)/12 + 6.75(20)/8)(12) = 692.4 kip-in (before 307.7); /32.667 = 21.20 ksi, × AF 1.2762 = 27.05 ksi (before 12.02);
  // OH1 (Eq. 6.10.3.2.1-1): f_bu 24.09 + 27.05 = 51.14 > 50 ksi: 1.0228 N.G. (before 36.11 / 50 = 0.7223)
  const m = O.rows.find(z => Math.abs(z.x - 30) < 1e-6), ck = m.checks.find(c => c.id === 'OH1'); near(m.Lb, 20, 1e-9, 'L_b'); near(m.Ml, 692.44, 0.02, 'M_l'); near(m.c.fl, 27.051, 0.002, 'f_l'); near(ck.ratio, 1.0228, 1e-4, 'OH1');
  const st = r.steps, s = st.find(z => z.id === 'oh.hb'); assert.equal(s.value, 24); assert.match(s.sub, /54\.00.*2\.00 \+ 1\.00 \+ 21\.00/); assert.match(st.find(z => z.id === 'oh.Fl').sub, /\\frac\{36\.00\}\{24\.00\}/);
  // the same bridge with 24 in entered: the same results, no step and no "limited" note
  const p = bridge(21, 24), T = run(p).oh; assert.equal(T.p.hbQ.on, false); T.rows.forEach((z, i) => near(z.gov.ratio, O.rows[i].gov.ratio, 1e-12)); assert.equal(T.rows[0].steps.find(z => z.id === 'oh.hb'), undefined);
});

test('SBHB: a deep girder keeps the entered height (no result changes); the smallest depth along the girder; the saved input is not changed', () => {
  const d = run(bridge(54)).oh; assert.deepEqual([d.p.hb, d.p.hbQ.on, d.p.hbQ.lim], [54, false, 57]); near(d.Fl, 0.81656 * 36 / 54, 1e-4); near(d.Pl, 3, 1e-9);
  const P = { deck: { haunch: 2 } }, seg = (D, topT) => ({ D, topT }); near(C.hbUse(P, { segments: [seg(30, 1), seg(30, 0.75), seg(36, 1)] }, { hb: 54 }).hb, 32.75, 1e-9);
  assert.equal(C.hbUse(P, { segments: [] }, { hb: 54 }).hb, 54); assert.equal(C.hbUse(P, { segments: [seg(30, 1)] }, { hb: 20 }).hb, 20);
  const o = bridge(21, 54), was = JSON.stringify(o.P.constr); run(o); assert.equal(JSON.stringify(o.P.constr), was);
});

test('SBHB: the note, the Report, the sketch and the overhang sheet show the height used', () => {
  const o = bridge(21), q = C.hbUse(o.P, o.P.girders[o.gi], {}), t = C.hbText(q); assert.match(t, /24\.00 in is used, not the 54\.00 in entered/); assert.match(t, /C6\.10\.3\.4\.1/); assert.match(t, /2\.25 times/);   // 54/24
  assert.match(C.hbText(C.hbUse(o.P, o.P.girders[o.gi], { hb: 20 })), /20\.00 in as entered/);
  const B = W.SBDReportData.compute(o.P, o.gi, { want: { cn: true, an: true } }), sub = W.SBDReportBuild.model(B, {}).sections.find(s => s.id === 'cn').subs.find(s => /^Overhang brackets/.test(s.title));
  assert.equal(sub.items[0].type, 'note'); assert.match(sub.items[0].text, /24\.00 in is used, not the 54\.00 in entered/); assert.ok(sub.items.some(i => i.type === 'steps' && i.steps.some(s => s.id === 'oh.hb')));
  // the bracket DXF and the Deck overhang sheet: the height used, dimensioned from the deck soffit; a deep girder has no note
  assert.match(W.SBDGfxA.ohGraphic(o.P, o.gi, run(o)).D.toDXF({ ltscale: 1 }), /h_b = 24\.0 IN/);
  const sheets = P => { const G = W.SBDDrawings.model(P); return JSON.stringify(W.SBDSheets.build(G, W.SBDSheets.results(P, G), { paper: 'D', date: '2026-12-29' })); };
  const a = sheets(o.P); assert.match(a, /hb LIMITED TO/); assert.ok(!/UPDATE hb AND RECHECK/.test(a)); assert.ok(!/hb LIMITED TO/.test(sheets(bridge(54).P)));
});
