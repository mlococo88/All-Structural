// SBLINE (2026-12-29, engineer: "the typical girder should really only be for the plate geometry, it doesnt mean all the loads are the same";
// fixlog/steel-bridge.md SBLINE): the Drawings sheets of a bridge with one girder type. The type sets the plates; the reactions, camber,
// moment diagrams, design summary and stud pitch are each girder line's own (SBDModel.atLine), as the Summary and Deflection tabs.
// Bridge: one 100 ft simple span, 7 girders at 8 ft, one type, a barrier and a 6 ft sidewalk on each side, RIDOT 60/40 dead load shares.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o));
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
function proj() { const P = J(M.defaultProject()); P.spans = { lengths: [100], continuity: 'simple' };
  P.girders = [{ ...P.girders[0], name: 'Typical', segments: [{ x0: 0, x1: 100, D: 48, tw: 0.625, topB: 18, topT: 1.25, botB: 20, botT: 1.75 }] }]; P.framing = { ...M.defaultFraming(), splices: [] };
  Object.assign(P.xs, { nb: 7, bays: [8, 8, 8, 8, 8, 8], skews: [0, 0], dlMethod: 'ridot' }); P.xs.sidewalks = { L: { w: 6, t: 8 }, R: { w: 6, t: 8 }, ped: 75 }; P.studs = { ...(P.studs || {}), zones: [] }; return P; }
let S = null; const get = () => { if (S) return S; const P = proj(), G0 = DW.model(P); assert.deepEqual(J(G0.errors), []); const RS = SH.results(P, G0);
  const by = RS.ln.map(r => r.fat.SR.zones.map(q => ({ x1: q.x1, x2: q.x2, nr: q.nr, p: q.p }))), G = DW.model(P, { studZonesBy: by }), B = SH.build(G, RS, { paper: 'D', date: '2026-12-29' }); return (S = { P, G, RS, by, B }); };
const texts = (B, id) => { const s = B.sheets.find(q => (q.ids || [q.id]).includes(id)); assert.ok(s, id); return B.D.E.slice(s.i0, s.iC).filter(e => e.s != null).map(e => String(e.s)); };

test('SBLINE: one girder type, each line its own loads: 60/40 dead load by hand, reactions w L / 2', () => {
  const { P, RS } = get(), L = 100; assert.equal(RS.ln.length, 7); assert.equal(RS.pgs.length, 1);
  const R = k => RS.ln.map(r => r.an.st[k].R[0]), dc2 = R('DC2');
  // Hand check (RIDOT BDM 3.3.1, 60/40): one side's barrier 0.400 kip/ft + sidewalk 6 ft x 8 in x 0.150 kcf = 0.600 kip/ft: w = 1.000 kip/ft.
  // Exterior: 0.60 x 1.000 x 100/2 = 30.00 kip; each of the 5 interior: 0.40 x 2 x 1.000 / 5 x 100/2 = 8.00 kip; sum 2(30) + 5(8) = 100 = 2 x 1.000 x 50
  const w = +P.xs.edges.L.bwt + 6 * 8 / 12 * 0.150; near(w, 1.0, 1e-9, 'w'); near(dc2[0], 0.6 * w * L / 2, 0.005, 'exterior'); near(dc2[2], 0.4 * 2 * w / 5 * L / 2, 0.005, 'interior');
  [0, 1, 2].forEach(i => near(dc2[i], dc2[6 - i], 0.02, 'symmetric'));
});
test('SBLINE: the results of a line are the analysis of the type on that line (atLine), the design line the type\'s own', () => {
  const { P, RS } = get(), dl = M.designLine(P, P.girders[0]); assert.equal(RS.ln[dl].an, RS.pg[0].an);
  const i = dl === 1 ? 2 : 1, A = W.SBDReportData.compute(M.atLine(P, 0, i), 0).an, r = RS.ln[i].an;
  assert.deepEqual(J(r.st.DC2.R), J(A.st.DC2.R)); assert.deepEqual(J(r.camber.total), J(A.camber.total)); assert.deepEqual(J(RS.ln[i].spl), J(RS.pg[0].spl));
});
test('SBLINE: sheets: reactions with the pedestrian load, a diagram sheet per group of like girders, the governing line, studs per line', () => {
  const { G, RS, by, B } = get(), rt = texts(B, 'reac'); assert.ok(rt.includes('PL'));
  RS.ln.forEach((r, i) => { const A = r.an, pl = A.pl && A.pl.R ? A.pl.R[0].max : 0, s = A.st.DC1.R[0] + A.st.DC2.R[0] + A.st.DW.R[0] + A.llR[0].max + pl;
    [A.st.DC2.R[0], pl, s].forEach(v => assert.ok(rt.includes(v.toFixed(2)), `G${i + 1}: ${v.toFixed(2)}`)); });
  const dg = B.sheets.filter(s => /^diag/.test(s.id)).map(s => s.title); assert.deepEqual(J(dg), ['ANALYSIS DIAGRAMS G1, G7 (EXTERIOR)', 'ANALYSIS DIAGRAMS G2, G6 (INTERIOR)', 'ANALYSIS DIAGRAMS G3-G5 (INTERIOR)']);
  assert.ok(texts(B, 'summ').includes('GOV. LINE'));
  // the ratio printed for flexure is the largest of the seven lines
  const fl = RS.ln.map(r => Math.max(...r.gov.filter(q => q.mod === 'Flexure' && isFinite(q.r)).map(q => q.r))); assert.ok(texts(B, 'summ').some(t => t === Math.max(...fl).toFixed(2)));
  // studs drawn and counted at each line's own pitch
  const want = by.reduce((a, z) => a + z.reduce((b, q) => b + Math.floor((q.x2 - q.x1) * 12 / q.p + 1) * q.nr, 0), 0), q = B.Q.rows.find(r => r[0] === 'SHEAR STUDS');
  assert.equal(+q[1].replace(/,/g, ''), want); G.girders.forEach((g, i) => assert.deepEqual(J(g.studs.map(s => s.p)), J(by[i].map(s => s.p))));
  // each line's pitch satisfies its own fatigue pitch check (AASHTO LRFD 10th Ed. Eq. 6.10.10.1.2-1)
  RS.ln.forEach((r, i) => r.gov.filter(q => q.mod === 'Fatigue & studs' && isFinite(q.r)).forEach(q => assert.ok(q.r <= 1 + 1e-9, `G${i + 1} ${q.grp}: ${q.r}`)));
  // zones entered in the project: every line those zones, one table without the GIRDERS column
  const P2 = proj(); P2.studs.zones = [{ name: 'A', x1: 0, x2: 100, nr: 3, p: 6 }]; const G2 = DW.model(P2, { studZonesBy: [null] }); assert.ok(G2.girders.every(g => g.studs.length === 1 && g.studs[0].p === 6));
});
