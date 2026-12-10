// MDSTY (2026-12-10, engineer: drawings to the MassDOT drafting style): shared/dxf.js toSVG / sheetSVG opt.pen (opt-in) draws lines and
// text in black, each line as wide as its layer's pen (paper in) times the plot scale, and a whole-word CL as the centerline symbol;
// drawing({ font }) names the DXF text style's font file. Without them every output is unchanged (byte-identical SVG and DXF).
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const X = loadShared('dxf.js').SharedDxf;
const build = o => { const D = X.drawing(o); const g = D.layer('GRDR', 5), d = D.layer('DIMS', 7), c = D.layer('CNTR', 8);
  D.k = 48; D.h = 0.1 * 48; D.line(g, 0, 0, 600, 0); D.line(c, 0, 50, 600, 50, D.ltype('CENTER')); D.text(d, 0, 100, D.h, 'CL BRG. ABUT. 1, CLR. 2", BCL');
  D.dimH(d, 0, 600, -60, 0); return D; };

test('MDSTY: pen widths by colour and by layer, black, the centerline symbol; off by default', () => {
  const D = build(), plain = X.toSVG(D), pen = X.toSVG(D, { pen: { k: 48 } });
  assert.ok(/stroke="#1f4fc4"/.test(plain) && !/℄/.test(plain), 'without pen: layer colours, CL as typed');
  assert.ok(!/stroke="#(?!000)[0-9a-f]{3,6}"/i.test(pen), 'with pen: every stroke black');
  const w = c => [...pen.matchAll(/<line [^>]*stroke-width="([\d.]+)"/g)].map(m => +m[1]);
  // girder (colour 5): 0.0197 in x 48 = 0.9456; centerline (colour 8): 0.0051 x 48 = 0.2448; dimension (colour 7): 0.0071 x 48 = 0.3408
  [0.9456, 0.2448, 0.3408].forEach(v => assert.ok(w().some(x => Math.abs(x - v) < 1e-4), `width ${v} in ${w().join(',')}`));
  assert.ok(pen.includes('>℄ BRG. ABUT. 1, CLR. 2&quot;, BCL<'), 'whole-word CL only');
  const lw = X.toSVG(D, { pen: { k: 48, lw: l => l === 'GRDR' ? 0.03 : null } });
  assert.ok(/stroke-width="1.44"/.test(lw), 'a layer override (0.03 x 48 = 1.44)');
  const sh = X.sheetSVG(D, { i0: 0, i1: D.E.length, ox: 0, W: 34 * 48, H: 22 * 48 }, { pen: { k: 48 } });
  assert.ok(sh.includes('℄ BRG.') && /stroke-width="0.9456"/.test(sh), 'sheetSVG passes the pen');
});

test('MDSTY: section fills and hatching keep their colours under the pen (engineer 2026-12-10); arrowheads black', () => {
  const D = build({ dimArrows: true }), f = D.layer('GRDR-FILL', 4), h = D.layer('GRDR-HATCH', 1);
  D.solid(f, [[0, 0], [10, 0], [10, 10]], { bg: true, opacity: 0.5 }); D.solid(f, [[20, 0], [30, 0], [30, 10]]); D.line(h, 0, 0, 10, 10, undefined, { bg: true });
  D.pline(h, [[0, 0], [5, 5], [9, 0]], false, undefined, { bg: true });
  const pen = X.toSVG(D, { pen: { k: 48 } });
  assert.equal((pen.match(/fill="#08808a"/g) || []).length, 2, 'both cyan fills (bg and translucent SOLID) keep colour 4');
  assert.ok(/<polyline [^>]*stroke="#d22"/.test(pen), 'the red hatch keeps colour 1');
  assert.ok(/<polygon [^>]*fill="#000" stroke="none"\/>/.test(pen), 'dimension arrowheads black');
});

test('MDSTY: DXF text style font: default txt (unchanged), drawing({ font: "romans" }) romans', () => {
  const a = build().toDXF(), b = build({ font: 'romans' }).toDXF();
  assert.ok(/\r\n  3\r\ntxt\r\n/.test(a) && !/romans/.test(a), 'default txt');
  assert.ok(/\r\n  3\r\nromans\r\n/.test(b), 'romans');
  assert.equal(a.replace(/\r\n  3\r\ntxt\r\n/, ''), b.replace(/\r\n  3\r\nromans\r\n/, ''), 'nothing else changes');
  assert.ok(X.validate(b).ok);
});
