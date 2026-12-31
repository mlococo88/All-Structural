// "Find sizes that pass" of the Sheet Pile Wall and Soldier Pile Wall apps (shared/shoring-size.js): the sizes it offers, checked by a new run. ~30 s
//   [KIND=sheet|soldier] node tests/engine/run.mjs shoring-size      KIND: one app, so that the two can run side by side
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { W, D, J, V, of, make, KINDS as ALL } from './shoring-cases.mjs';

const KINDS = process.env.KIND ? [process.env.KIND] : ALL;
test('sizes that pass: the new project is run again and meets the checks it says it meets', () => {
  KINDS.forEach(k => Object.keys(V).forEach(v => { const P = make(k, v), b = JSON.stringify(P), z = W.SharedShoringSize.size(P), at = `${k} ${v}`; assert.equal(JSON.stringify(P), b, 'the project is not changed'); const Q = J(P), M = of(k); z.changes.forEach(c => { if (c.path !== 'sheet.name') M.set(Q, c.path, c.to); else Q.sheet = J(z.sheet); });
    const r = D.run(Q), f = r.checks.filter(c => c.st === 'fail').map(c => c.id).sort(); assert.deepEqual(f, z.left.filter(c => c.st === 'fail').map(c => c.id).sort(), at); }));
});
