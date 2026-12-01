// apps/ps-bridge RSP (2026-12-01, engineer: "an input error on every shape for rows closer than the AASHTO minimum strand spacing"):
//   engine/inputcheck.js spacingOf: AASHTO LRFD 10th Ed. Art. 5.9.4.1, Table 5.9.4.1-1 (2.00 in for 0.6 / 0.7 in strand, 1.75 in for 0.5 in),
//   at the girder end, at the drawn positions (PSBStrandGfx.xy): strands of two different straight rows, and straight strands against the
//   draped strands about y_end. Checked: (1) rows at one height and 1 in apart are errors on every shape (with which rows and why); 2 in
//   apart is not; (2) 0.5 in strand: 1.75 in passes, 1.5 in does not; (3) draped strands at the end too close to a row; (4) the default
//   design and a valid design: no error and the result unchanged (the check only reads inputs).
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const J = v => JSON.parse(JSON.stringify(v));
const project = (girder, rows, harp, size) => { const P = W.PSBModel.newProject(); P.base.girder = girder; P.base.rows = rows.map(r => ({ nd: 0, dbnd: 0, ...r }));
  P.base.harp = { n: 0, yEnd: 8, yMid: 4, frac: 0.4, ...(harp || {}) }; if (size) P.base.str = Object.assign({}, P.base.str, { size }); P.base.ts = 6; P.xs.bays = [8, 8, 8, 8]; P.spans.lengths = [60]; return P; };
const sp = P => J(W.PSBInputCheck.collect(P).errors).filter(e => /Table 5\.9\.4\.1-1/.test(e.msg));

test('RSP (1): rows at one height or 1 in apart are input errors on every shape; 2 in apart is not', () => {
  assert.deepEqual(J(W.PSBInputCheck.MIN_SP), { '0.5 in': 1.75, '0.6 in': 2, '0.7 in': 2 });
  for (const g of ['PCI BT-72', 'AASHTO Type IV', 'Deck slab 18×48 (solid)', 'AASHTO BIII-36 (39in)', 'NEXT 36F']) {
    const same = sp(project(g, [{ n: 6, y: 2.5 }, { n: 6, y: 2.5 }]));
    assert.equal(same.length, 1, g); assert.equal(same[0].path, 'base.rows.1.y');
    assert.match(same[0].msg, /^Straight strand rows, rows 1 and 2 \(y = 2.5 and 2.5 in\): strands 0.00 in apart centre to centre .*less than 2.00 in; at the girder ends strands are to be at least 2.00 in apart centre to centre for 0.6 in strand \(AASHTO LRFD 10th Ed\. Art\. 5\.9\.4\.1, Table 5\.9\.4\.1-1\)\.$/, g);
    const one = sp(project(g, [{ n: 6, y: 2.5 }, { n: 6, y: 3.5 }]));
    assert.equal(one.length, 1, g); assert.match(one[0].msg, /strands 1.00 in apart/);
    // an odd row above an even one on the 2 in grid: offsets of 1 in: √(1² + 1²) = 1.41 in < 2.00
    // (NEXT: 5 = 3 + 2 a stem, the left stem's 3 under the 6-row's 3: 1.00 in)
    assert.match(sp(project(g, [{ n: 6, y: 2.5 }, { n: 5, y: 3.5 }]))[0].msg, /^NEXT/.test(g) ? /strands 1.00 in apart/ : /strands 1.41 in apart/, g);
    assert.deepEqual(sp(project(g, [{ n: 6, y: 2.5 }, { n: 6, y: 4.5 }])), [], g + ': 2 in apart');
  }
});

test('RSP (2): 0.5 in strand: 1.75 in passes, 1.5 in does not', () => {
  assert.deepEqual(sp(project('PCI BT-72', [{ n: 6, y: 2 }, { n: 6, y: 3.75 }], null, '0.5 in')), []);
  const e = sp(project('PCI BT-72', [{ n: 6, y: 2 }, { n: 6, y: 3.5 }], null, '0.5 in'));
  assert.equal(e.length, 1); assert.match(e[0].msg, /strands 1.50 in apart centre to centre .*less than 1.75 in; .*1.75 in apart centre to centre for 0.5 in strand/);
});

test('RSP (3): draped strands at the girder end too close to a straight row: an error on y_end', () => {
  // BT-72, 8 draped about y_end = 10 in: rows of two 2 in apart at 7, 9, 11, 13 in; a straight row at 6 in: 1 in from the lowest
  const e = sp(project('PCI BT-72', [{ n: 10, y: 2 }, { n: 10, y: 6 }], { n: 8, yEnd: 10, yMid: 6 }));
  assert.equal(e.length, 1); assert.equal(e[0].path, 'base.harp.yEnd');
  assert.match(e[0].msg, /^Draped strands at the girder end \(y_end = 10 in\) and straight strand row 2 \(y = 6 in\): strands 1.00 in apart/);
  assert.deepEqual(sp(project('PCI BT-72', [{ n: 10, y: 2 }, { n: 10, y: 4 }], { n: 8, yEnd: 60, yMid: 6 })), [], 'draped high at the end');
});

test('RSP (4): the default design: no spacing error; a valid design computes as before', () => {
  const P = W.PSBModel.defaultProject(); assert.deepEqual(sp(P), []);
  const inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)); assert.ok(!R.error);
});
