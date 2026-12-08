// apps/ps-bridge 2026-12-01 (PSAD-G, the engineer's "Do all your recommendations" of 2026-12-01: a cost objective): engine/autodesign.js
// COST, costModel, costOf, rankCost; settings.objective 'cost'; P.autodesign.cost.
//   1. the cost model: the defaults (placeholders), an entered value used, a blank or negative one the default;
//   2. costOf of a candidate = the hand sum per girder (concrete CY × price at its f′c, strand N L_g, draped strands, hold-down points,
//      debond sheathing, per girder);
//   3. objective 'cost': every section of the family searched; the candidates sorted by cost; a high strand price moves the choice to
//      the section with fewer strands; the weight objective is unchanged (absent = weight).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, AD = W.PSBAutoDesign, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const fewer = o => Object.assign(o, { fracs: [0.40, 0.45] });

test('Auto design PSAD-G: the cost model: placeholders by default; entered values used; blank or negative = the default', () => {
  assert.deepEqual(J(AD.settings({}).cost), J(AD.COST)); assert.equal(AD.settings({}).objective, 'weight');
  const o = AD.settings({ autodesign: { objective: 'cost', cost: { strand: 2.5, conc: '', girder: -5, hd: 'x' } } });
  assert.equal(o.objective, 'cost'); assert.equal(o.cost.strand, 2.5); assert.equal(o.cost.conc, AD.COST.conc); assert.equal(o.cost.girder, AD.COST.girder); assert.equal(o.cost.hd, AD.COST.hd);
});

test('Auto design PSAD-G: costOf = the hand sum per girder', () => {
  const P = load(M.newProject()); P.autodesign = { objective: 'cost', vars: { section: 'lock', conc: 'lock' } }; const o = fewer(AD.settings(P)), R = AD.runSync(P, o);
  const c = R.spans[0].cands[0]; assert.ok(c && c.cost); const q = c.types[0], b = q.res.best, cm = o.cost, oh = +b.eff.opt.endOh || 0;
  let t = 0; b.ev.lines.forEach(l => { const Lg = l.R.L + 2 * oh / 12, cy = l.R.g.A / 144 * Lg / 27;
    t += cy * (cm.conc + cm.concKsi * Math.max(0, b.fc - cm.concRef)) + b.N * Lg * cm.strand + b.nh * cm.drape + (b.nh > 0 ? 2 * cm.hd : 0)
      + b.rows.reduce((a, r) => a + (r.dbnd > 0 ? r.nd * r.dbnd * 2 : 0), 0) * cm.deb + cm.girder; });
  assert.ok(Math.abs(q.res.cost.total - t) < 1e-6, `${q.res.cost.total} = ${t}`);
  assert.ok(Math.abs(c.cost.total - c.types.reduce((a, z) => a + z.res.cost.total, 0)) < 1e-6, 'the candidate = Σ of its girder types');
  const l = b.ev.lines[0], Lg = l.R.L + 2 * oh / 12;
  console.log(`       (new project, ${b.girder}, ${b.N} strands (${b.nh} draped), f′c ${b.fc}: per girder A ${l.R.g.A} in², L_g ${Lg.toFixed(2)} ft → ${(l.R.g.A / 144 * Lg / 27).toFixed(2)} CY × ${cm.conc + cm.concKsi * Math.max(0, b.fc - cm.concRef)} = ${(l.R.g.A / 144 * Lg / 27 * (cm.conc + cm.concKsi * Math.max(0, b.fc - cm.concRef))).toFixed(0)}; strand ${b.N} × ${Lg.toFixed(2)} × ${cm.strand} = ${(b.N * Lg * cm.strand).toFixed(0)}; draped ${b.nh} × ${cm.drape}; hold-downs 2 × ${cm.hd}; girder ${cm.girder}; type total ${q.res.cost.total.toFixed(0)} over ${b.ev.lines.length} girders)`);
});

test('Auto design PSAD-G: objective cost: every section searched, the candidates by cost; a high strand price prefers fewer strands', () => {
  const P = load(M.newProject()); P.autodesign = { objective: 'cost', vars: { conc: 'lock' } }; const o = fewer(AD.settings(P)), R = AD.runSync(P, o), sp = R.spans[0];
  const all = AD.sections(P, 1, o).list.length; assert.equal(sp.sections.length, all, 'every section of the family tried');
  assert.ok(sp.cands.length >= 1 && sp.cands.length <= o.topN);
  for (let i = 1; i < sp.cands.length; i++) assert.ok(sp.cands[i - 1].cost.total <= sp.cands[i].cost.total + 1e-9, 'sorted by cost');
  const passing = sp.sections.filter(e => e.pass);
  P.autodesign.cost = { strand: 1000 }; const R2 = AD.runSync(P, fewer(AD.settings(P))), c2 = R2.spans[0].cands[0];
  const nOf = e => e.types.reduce((a, q) => a + q.res.best.N * q.res.best.ev.lines.length, 0), nMin = Math.min(...passing.map(nOf));
  assert.equal(nOf(c2), nMin, 'with strand at 1000 dollars per ft the first candidate has the fewest strands in all');
  P.autodesign = { vars: { conc: 'lock' } }; const Rw = AD.runSync(P, fewer(AD.settings(P)));
  assert.ok(Rw.spans[0].sections.length <= all && Rw.spans[0].cands.every(e => e.cost === undefined), 'weight: as before (no cost)');
  console.log(`       (new project, f′c locked: ${all} sections tried; by cost ${sp.cands.map(e => `${e.name} ${e.cost.total.toFixed(0)}`).join(', ')}; by weight ${Rw.spans[0].cands.map(e => e.name).join(', ')})`);
});
