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
