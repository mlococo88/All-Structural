// DXUN (2026-12-05): shared/dxf.js toSVG / sheetSVG (the Drawings tab previews and the printed sheets of every tool that loads the
// file) show the real characters of a text that SharedDxf.str wrote as a DXF \U+XXXX escape (Δ, ≤, φ, ℓ: e.g. Steel Bridge CF3
// "ℓ/r ≤ 140"), not the escape. Display only. The DXF keeps the escape (byte-identical: CAD decodes it).
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const X = loadShared('dxf.js').SharedDxf;

test('DXUN: SVG preview and sheet text decode \\U+XXXX; the DXF keeps the escape', () => {
  const D = X.drawing();
  D.layer('T', 7);
  D.text('T', 0, 0, 1, 'CF3 ℓ/r ≤ 140, Δ = 0.5 in, φ = 0.9, 15° ±1 a&b');
  D.text('T', 0, 5, 1, 'PLAIN ASCII \\ backslash');
  D.line('T', 0, 0, 30, 10);
  const svg = X.toSVG(D);
  assert.ok(svg.includes('>CF3 ℓ/r ≤ 140, Δ = 0.5 in, φ = 0.9, 15° ±1 a&amp;b<'), svg);
  assert.ok(!/\\U\+/.test(svg), 'no \\U+ escape in the SVG');
  assert.ok(svg.includes('>PLAIN ASCII \\ backslash<'));
  const sheet = X.sheetSVG(D, { i0: 0, i1: D.E.length, ox: 0, W: 40, H: 20, title: 'S' });
  assert.ok(sheet.includes('ℓ/r ≤ 140') && !/\\U\+/.test(sheet));
  const dxf = D.toDXF();
  assert.ok(dxf.includes('CF3 \\U+2113/r \\U+2264 140, \\U+0394 = 0.5 in, \\U+03C6 = 0.9, 15%%d %%p1 a&b'), 'DXF text keeps the escapes');
  // a character outside the BMP: str writes its two UTF-16 halves; the preview joins them back
  const E = X.drawing(); E.layer('T', 7); E.text('T', 0, 0, 1, 'A 𝛿 B');
  assert.ok(E.toDXF().includes('A \\U+D835\\U+DEFF B'));
  assert.ok(X.toSVG(E).includes('>A 𝛿 B<'));
});
