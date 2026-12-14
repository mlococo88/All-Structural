// Steel Bridge app (TS8W, 2026-12-14; engineer: "Its not clear why the stiffener fail ... please review"; display only): the owner minimum
// thickness of TS8 is worked (engine/stiffeners.js transverseSteps, steps ownT / ownB): t_p against t_min + t_sac, t_sac the uncoated
// weathering steel sacrificial thickness (RIDOT BDM 6.2.1 / 6.4.2: in addition to the minimum thicknesses); the check items link to them.
// The check's results are unchanged (same demand, capacity, pass / fail).
import assert from 'node:assert/strict';
import path from 'node:path';
import { test, loadShared, ROOT } from './harness.mjs';

const A = f => path.join(ROOT, 'apps/steel-bridge/engine', f);
const W = loadShared('units.js', 'steps.js', 'report.js', A('owners.js'), A('shear.js'), A('stiffeners.js')), ST = W.SBDStiffeners;
const J = x => JSON.parse(JSON.stringify(x));
const P = () => { const p = JSON.parse(JSON.stringify(ST.TS_DEFAULT)); p.types.A.tp = 0.5; p.types.B.tp = 0.5; p.types.B.bt = 7; return p; };
const run = ws => { const R = ST.transverse(P(), { owner: 'RIDOT', ws, ext: true }), c = ST.transverseChecks(R).find(q => q.id === 'TS8');
  const st = {}; R.rows.forEach(r => ST.transverseSteps(R, r).forEach(s => { st[s.id] = s; })); return { c, st }; };

test('TS8W: RIDOT, uncoated weathering steel: connection plate 7 x 1/2 in, t_p = 0.5000 < 0.5000 + 0.0625 = 0.5625 (fail, worked); stiffener 1/2 in = 7/16 + 1/16 (pass)', () => {
  const { c, st } = run(0.0625), it = c.items.filter(i => /thickness/.test(i.loc));
  assert.deepEqual(J(it.map(i => [i.st, i.demand, i.capacity, i.step])), [['pass', 0.5, 0.5, 'ts0.ownT'], ['fail', 0.5625, 0.5, 'ts1.ownT']]);
  const s = st['ts1.ownT']; assert.equal(s.ok, false); assert.equal(s.sub, '0.5000 \\lt 0.5000 + 0.0625 = 0.5625'); assert.equal(s.sym, 't_{p} \\ge t_{min} + t_{sac}');
  assert.match(s.note, /t_sac = 1\/16 in: uncoated weathering steel is on/); assert.match(s.note, /at least 1\/2 \+ 1\/16 = 9\/16 in/); assert.match(s.note, /Not met: a plate at least 9\/16 in thick/);
  assert.match(s.ref, /RIDOT/); assert.equal(st['ts0.ownT'].sub, '0.5000 \\ge 0.4375 + 0.0625 = 0.5000');
  assert.equal(st['ts1.ownB'].sub, '7.00 \\ge 5.00'); assert.equal(c.items.find(i => /width/.test(i.loc)).step, 'ts1.ownB');
});

test('TS8W: without uncoated weathering steel: t_p ≥ t_min only, 0.5000 ≥ 0.5000 (pass), no sacrificial term', () => {
  const { c, st } = run(0), it = c.items.filter(i => /thickness/.test(i.loc));
  assert.deepEqual(J(it.map(i => [i.st, i.demand, i.capacity])), [['pass', 0.4375, 0.5], ['pass', 0.5, 0.5]]);
  assert.equal(st['ts1.ownT'].sub, '0.5000 \\ge 0.5000'); assert.doesNotMatch(st['ts1.ownT'].note, /t_sac/);
});
