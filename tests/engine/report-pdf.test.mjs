// shared/report-pdf.js (window.SharedReportPdf, PDFX 2026-11-30, PROTOTYPE): the pure layout pieces, in Node (no DOM, no library).
// Display only: no computed value. A fixed-pitch measure (every character 0.5 × the font size wide) makes the widths exact by hand.
//   tokens: rich text split as shared/report.js does ([[key]], [[tab:name|text]], $tex$, plain text).
//   atomize / breakLines: words never broken at a line end unless wider than the line (then split at characters); glue dropped at the
//     line's end; a hard break ends a line; the line height is the tallest fragment (0.93 z + 0.27 z = 1.2 z for text).
//   colWidths: max content widths when they fit (stretched for a wide table); between min and max when only the min fit; scaled down
//     (scale < 1) when even the min do not.
//   paginate: keep-with-next, a section heading's minimum rest (2.35 in), a table row on a new page under its repeated header, top
//     margins dropped at a page's top, breakBefore, a block taller than a page reported.
//   utf16 / fileName: an outline title as UTF-16BE with its BOM; the PDF's file name without characters Windows refuses.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const W = loadShared('report-pdf.js').SharedReportPdf, LY = W.layout;
const J = o => JSON.parse(JSON.stringify(o));
const measure = r => [...String(r.t)].length * r.z * 0.5;
const T = (t, z = 10) => ({ t, f: 'serif', s: 'normal', z, dy: 0 });
const words = lines => lines.map(l => l.atoms.map(a => a.frags.map(f => f.t).join('')).join(' '));

test('report-pdf: tokens split rich text as shared/report.js', () => {
  assert.deepEqual(J(LY.tokens('see [[flex/a.b]] and $M_{u}$ on [[tab:loads|the Loads tab]].')), [
    { k: 'text', t: 'see ' }, { k: 'ref', key: 'flex/a.b' }, { k: 'text', t: ' and ' }, { k: 'tex', t: 'M_{u}' }, { k: 'text', t: ' on ' }, { k: 'tab', t: 'the Loads tab' }, { k: 'text', t: '.' }]);
  assert.deepEqual(J(LY.tokens('')), []);
});

test('report-pdf: words wrap at spaces; a word wider than the line is split; hard breaks', () => {
  // z 10: 5 pt per character; width 50 = 10 characters
  const at = LY.atomize([T('aaa bbb ccc dddd'), { br: true }, T('eeeeeeeeeeeeeeeeeeeeeeee')], measure);
  const L = LY.breakLines(at, 50, measure);
  assert.deepEqual(J(words(L)), ['aaa bbb', 'ccc dddd', 'eeeeeeeeee', 'eeeeeeeeee', 'eeee']);
  assert.equal(L[0].w, 35);   // "aaa bbb": 7 characters, no trailing glue
  assert.ok(Math.abs(L[0].h - 12) < 1e-9, 'line height 1.2 z');
  // a word of two runs (M + subscript u) stays one word
  const at2 = LY.atomize([T('x '), T('M'), { ...T('u', 7.2), dy: 2.2 }, T(' = 1')], measure);
  assert.deepEqual(J(at2.filter(a => !a.glue).map(a => a.frags.length)), [1, 2, 1, 1], 'x | Mu | = | 1: four words, "Mu" one word of two runs');
});

test('report-pdf: column widths', () => {
  let r = LY.colWidths([20, 30], [60, 80], 200, false); assert.deepEqual(J(r.w), [60, 80]); assert.equal(r.scale, 1);
  r = LY.colWidths([20, 30], [60, 80], 280, true); assert.deepEqual(J(r.w), [120, 160]);
  r = LY.colWidths([20, 30], [60, 130], 100, false);   // between: 50 + (140)·(50/140)
  assert.deepEqual(J(r.w).map(x => +x.toFixed(6)), [20 + 40 * 50 / 140, 30 + 100 * 50 / 140].map(x => +x.toFixed(6)));
  r = LY.colWidths([100, 100], [200, 200], 100, false); assert.deepEqual(J(r.w), [50, 50]); assert.equal(r.scale, 0.5);
});

test('report-pdf: pagination keeps headings with what follows, repeats table headers, never splits a block', () => {
  const H = 100;
  // a heading (keepNext) at y 80 with a 30-high step after it: both go to page 2
  let P = LY.paginate([{ h: 80 }, { h: 10, keepNext: true }, { h: 30 }], H);
  assert.deepEqual(J(P.at), [{ page: 0, y: 0, head: false }, { page: 1, y: 0, head: false }, { page: 1, y: 10, head: false }]);
  // minRest: a section heading with less than 40 left starts a page even though it and its next block fit
  P = LY.paginate([{ h: 70 }, { h: 5, keepNext: true, minRest: 40 }, { h: 5 }], H);
  assert.equal(P.at[1].page, 1);
  // a top margin is dropped at the page's top
  P = LY.paginate([{ h: 95 }, { h: 10, mt: 8 }], H);
  assert.deepEqual(J(P.at[1]), { page: 1, y: 0, head: false });
  // a table: header (keepNext) + rows of 30 under a 12-high header; the row that does not fit goes to the next page under the header
  const head = { h: 12, tableHead: true, keepNext: true }, row = { h: 30, row: { headH: 12 } };
  P = LY.paginate([{ h: 20 }, head, row, row, row], H);
  assert.deepEqual(J(P.at).map(a => [a.page, a.y, a.head]), [[0, 0, false], [0, 20, false], [0, 32, false], [0, 62, false], [1, 12, true]]);
  // breakBefore; a block taller than a page
  P = LY.paginate([{ h: 10 }, { h: 10, breakBefore: true }, { h: 150 }], H);
  assert.deepEqual(J(P.at).map(a => a.page), [0, 1, 2]); assert.deepEqual(J(P.over), [2]); assert.equal(P.pages, 3);
});

test('report-pdf: outline titles as UTF-16BE, file names', () => {
  assert.equal(LY.utf16('\u00a71 \u03c6'), '\u00fe\u00ff\u0000\u00a7\u00001\u0000 \u0003\u00c6');   // § 1 space φ
  assert.equal(LY.fileName('Bridge: "A/B" <1>'), 'Bridge- -A-B- -1');
  assert.equal(LY.fileName('  '), 'report');
  assert.deepEqual(J(W.VERSIONS), { jspdf: '2.5.1', svg2pdf: '2.2.3', mathjax: '3.2.2' });
  assert.ok(W.URLS.jspdf[0].startsWith('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/'), 'cdnjs first');
});

// RPFIX (2026-12-08): a TeX control space "\ " just before the operator a long equation is split at stayed as a lone "\" at the end of
// the piece (each piece was trimmed), and SharedSteps.toText / render threw on it, so no PDF was written. The piece now ends in "~".
test('report-pdf: splitTex keeps a control space before the split operator ("\\ " -> "~"), never a lone "\\"', () => {
  const ST = loadShared('steps.js').SharedSteps;
  const t = 'D\\sqrt{q_z} = 1.2\\sqrt{28.3} = 6.38\\ >\\ 2.5\\ \\text{psf} + 3\\ -\\ 4';
  const P = LY.splitTex(t);
  assert.deepEqual(J(P), ['D\\sqrt{q_z}', '= 1.2\\sqrt{28.3}', '= 6.38~', '>\\ 2.5\\ \\text{psf}', '+ 3~', '-\\ 4']);
  P.forEach(x => { assert.ok(!/(^|[^\\])(\\\\)*\\$/.test(x), 'no lone trailing \\: ' + x); assert.doesNotThrow(() => ST.toText(x), x); });
  assert.throws(() => ST.toText('6.38\\'), 'the old piece (a lone "\\") is what SharedSteps threw on');
  // unchanged: a TeX line break "\\" at a piece's end (an even number of backslashes) and the plain split
  assert.deepEqual(J(LY.splitTex('a \\\\ + b')), ['a \\\\', '+ b']);
  assert.deepEqual(J(LY.splitTex('M_u = 1.25(10) + 1.75(20) \\le \\phi M_n')), ['M_u', '= 1.25(10)', '+ 1.75(20)', '\\le \\phi M_n']);
});

// RPFIX (2026-12-08): \begin{cases} … \end{cases} / \begin{gathered} … \end{gathered} were cut at operators inside the environment,
// so MathJax could not set the pieces. An environment is now one unit (split only around it; a part that is all one environment is
// not split and is scaled down when too wide).
test('report-pdf: splitTex never splits inside \\begin{…} … \\end{…}', () => {
  const cases = 's = \\begin{cases} 2d_b + 1 & n \\le 4 \\\\ \\lfloor (n-2)/2 \\rfloor & n > 4 \\end{cases}';
  assert.deepEqual(J(LY.splitTex(cases)), ['s', '= \\begin{cases} 2d_b + 1 & n \\le 4 \\\\ \\lfloor (n-2)/2 \\rfloor & n > 4 \\end{cases}']);
  const g = '\\begin{gathered} t = \\sqrt{\\frac{2 M}{0.9 F_y}} = \\sqrt{\\frac{2(4.5)}{0.9(36)}} \\\\ = 0.527 + 0 \\end{gathered}';
  assert.deepEqual(J(LY.splitTex(g)), [g]);
  assert.deepEqual(J(LY.splitTex('a + \\begin{gathered} b = c \\end{gathered} - d')), ['a', '+ \\begin{gathered} b = c \\end{gathered}', '- d']);
});

// RPFIX (2026-12-08): characters the embedded fonts lack were written as "?". Each now has a stand-in the fonts have (read from the
// fonts' own cmap tables here), applied only where the font has no glyph.
test('report-pdf: FALLBACK covers the missing glyphs with characters the embedded fonts have', () => {
  const F = loadShared('report-pdf-fonts.js').SharedReportPdfFonts;
  const cmap = b => { const n = b.readUInt16BE(4); let off; for (let i = 0; i < n; i++) { const r = 12 + 16 * i; if (b.toString('latin1', r, r + 4) === 'cmap') off = b.readUInt32BE(r + 8); }
    const set = new Set(), nt = b.readUInt16BE(off + 2);
    for (let i = 0; i < nt; i++) { const so = off + b.readUInt32BE(off + 8 * i + 8); if (b.readUInt16BE(so) !== 4) continue;   // format 4 (BMP)
      const sc = b.readUInt16BE(so + 6) / 2, E = so + 14, S = E + 2 * sc + 2, D = S + 2 * sc, O = D + 2 * sc;
      for (let s = 0; s < sc; s++) { const end = b.readUInt16BE(E + 2 * s), st = b.readUInt16BE(S + 2 * s), dl = b.readInt16BE(D + 2 * s), ro = b.readUInt16BE(O + 2 * s);
        for (let c = st; c <= end && c !== 0xffff; c++) { let g = ro ? b.readUInt16BE(O + 2 * s + ro + 2 * (c - st)) : c + dl; if (ro && g) g += dl; if (g & 0xffff) set.add(c); } } }
    return set; };
  const faces = Object.entries(F.files).map(([k, v]) => [k, cmap(Buffer.from(v, 'base64'))]);
  const inAll = ch => ch.codePointAt(0) < 128 || faces.every(([, s]) => s.has(ch.codePointAt(0)));
  assert.ok(inAll('→') && inAll('φ') && inAll('◄') && !inAll('⇒'), 'cmap read');
  for (const ch of '⇒∥↗⚠ℹ⊕∮∝ᵀₕᵧᵤₗₜₘₙₚₛₖᵢⱼᵥᵣᵨ◀⊗★◆⊥▸ᴄʀᴛᶠ☐☑☒') assert.ok(LY.FALLBACK[ch] != null, 'a fallback for ' + ch);
  for (const [ch, to] of Object.entries(LY.FALLBACK)) {
    assert.ok(!inAll(ch), `${ch} is not in the fonts (a fallback is used only where the font has no glyph)`);
    for (const c of to) assert.ok(inAll(c), `${ch} -> ${to}: ${c} is in every embedded face`); }
  assert.ok(inAll('ₑ') && inAll('ₓ'), 'ₑ and ₓ are in the fonts (no fallback needed)');
  assert.equal(LY.FALLBACK['⇒'], '→'); assert.equal(LY.FALLBACK['∥'], '||'); assert.equal(LY.FALLBACK['ₙ'], 'n'); assert.equal(LY.FALLBACK['ᵧ'], 'y');   // YSUB: the tools' subscript y
});
