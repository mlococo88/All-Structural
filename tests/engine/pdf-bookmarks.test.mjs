// shared/pdf-bookmarks.js (window.SharedPdfBookmarks, PDFBM 2026-11-28): the heading matcher and the outline writer, on a small PDF made
// here with pdf-lib (tests/libs/pdf-lib@1.17.1) and read back with pdf.js (tests/libs/pdfjs-dist@3.11.174), both in Node. Display only:
// no computed value. The PDF (Letter, Helvetica; a running header and footer on every page, as the printed reports):
//   p1  Contents: "1. Loads", "1.1 Dead load", "1.2 Live load on a very long" / "title that wraps", "2. Flexure", "2.1 Positive flexure",
//       "2.2 Missing heading", "3. Sign-off"
//   p2  "1. Loads" (y 700), "see §2.1 Positive flexure" (a reference in the text: must not match), "1.1 Dead load" (y 600),
//       step heading "Worked at x = 10.00 ft" (y 500)
//   p3  "1.2 Live load on a very long" (y 700) wrapped to "title that wraps" (y 686), step heading "Worked at x = 10.00 ft" again (y 400)
//   p4  "2. Flexure" (y 300)       p5  "2.1 Positive flexure" (y 750)       p6  "3. Sign-off" (y 700)
//   "2.2 Missing heading" is in the contents only: it is unplaced and bookmarked at 2.1's place (page 5), and reported.
// Expected pages (1-based): 1. → 2, 1.1 → 2, its step → 2, 1.2 → 3, its step → 3 (not page 2's same title), 2. → 4, 2.1 → 5, 2.2 → 5
// (unplaced), 3. → 6; the Contents page is skipped (search starts at page 2).
// Outline (sections open, deeper entries closed): root Count = 3 sections + their 4 subsections shown = 7; "1. Loads" Count 2;
// "1.1 Dead load" Count −1 (its step, closed); destination top = item top (baseline + font size 14) + 6 = 700 + 14 + 6 = 720 for "1. Loads".
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test, loadShared, ROOT } from './harness.mjs';

const req = createRequire(import.meta.url);
const LIBS = path.join(ROOT, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const PDFLib = req(path.join(LIBS, 'pdf-lib@1.17.1/dist/pdf-lib.min.js'));
const B = loadShared('pdf-bookmarks.js').SharedPdfBookmarks;
const J = o => JSON.parse(JSON.stringify(o));   // objects made in the vm context: compare as plain JSON
const Q = { verbosity: 0 };   // pdf.js: no font-data warnings for the standard fonts of the generated PDF

const PAGES = [
  [['CONTENTS', 720], ['1. Loads', 700], ['1.1 Dead load', 686], ['1.2 Live load on a very long', 672], ['title that wraps', 658], ['2. Flexure', 644], ['2.1 Positive flexure', 630], ['2.2 Missing heading', 616], ['3. Sign-off', 602]],
  [['1. Loads', 700], ['see §2.1 Positive flexure', 650], ['1.1 Dead load', 600], ['Worked at x = 10.00 ft', 500]],
  [['1.2 Live load on a very long', 700], ['title that wraps', 686], ['Worked at x = 10.00 ft', 400]],
  [['Some text', 600], ['2. Flexure', 300]],
  [['2.1 Positive flexure', 750]],
  [['3. Sign-off', 700]]
];
const H = [
  { level: 1, num: '1', title: 'Loads' }, { level: 2, num: '1.1', title: 'Dead load' }, { level: 3, num: '', title: 'Worked at x = 10.00 ft' },
  { level: 2, num: '1.2', title: 'Live load on a very long title that wraps' }, { level: 3, num: '', title: 'Worked at x = 10.00 ft' },
  { level: 1, num: '2', title: 'Flexure' }, { level: 2, num: '2.1', title: 'Positive flexure' }, { level: 2, num: '2.2', title: 'Missing heading' },
  { level: 1, num: '3', title: 'Sign-off' }
].map(h => { const text = h.num ? `${h.num}${h.level === 1 ? '.' : ''} ${h.title}` : h.title; return { ...h, text, lead: text }; });
const EXPECT = [2, 2, 2, 3, 3, 4, 5, 5, 6];

async function makePdf() {
  const doc = await PDFLib.PDFDocument.create(), font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  doc.setTitle('Bookmark test report'); doc.setProducer('test-producer');
  PAGES.forEach((lines, i) => {
    const pg = doc.addPage([612, 792]);
    pg.drawText('Test report  Computed by: X', { x: 43, y: 760, size: 9, font });   // running header first, as Chromium writes it
    lines.forEach(([t, y]) => pg.drawText(t, { x: 43, y, size: 14, font }));
    pg.drawText(`Page ${i + 1} of ${PAGES.length}`, { x: 520, y: 35, size: 9, font });
  });
  return doc.save();
}
async function outline(bytes) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
  const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, count: o.count, page: (await doc.getPageIndex(o.dest[0])) + 1, top: o.dest[3], items: await walk(o.items) })));
  const r = { pages: doc.numPages, mode: await doc.getPageMode(), tree: await walk(await doc.getOutline()), text: [] };
  for (let n = 1; n <= doc.numPages; n++) r.text.push((await (await doc.getPage(n)).getTextContent()).items.map(i => i.str).join('|'));
  const meta = await doc.getMetadata(); r.info = { Title: meta.info.Title, Producer: meta.info.Producer };
  await doc.destroy(); return r;
}

test('norm: case, spaces, line breaks and hyphens dropped; "§" and "." kept', () => {
  assert.equal(B.norm('3.2  Flexural\nResist-ance'), '3.2flexuralresistance');
  assert.equal(B.norm('see §3.2'), 'see§3.2');
  assert.equal(B.norm('Φ f′c'), 'φfc');
});

test('locate (no library): Contents skipped, a "see §" reference not matched, wraps matched, steps under their subsection, unplaced reported', () => {
  const pages = PAGES.map(lines => ({ height: 792, items: [{ str: 'Test report  Computed by: X', top: 769 }, ...lines.map(([t, y]) => ({ str: t, top: y + 14 }))] }));
  const L = B.locate(pages, H);
  assert.equal(L.start, 1, 'search starts after the Contents page');
  assert.deepEqual(J(L.at.map(a => a.page + 1)), EXPECT);
  assert.deepEqual(J(L.unplaced), [7], '2.2 unplaced');
  assert.equal(L.at[7].top, L.at[6].top, 'unplaced: the place of the previous heading');
  assert.equal(L.at[0].top, 714, '1. Loads: item top 700 + 14');
  // without the Contents page the search starts at page 1 and finds the same places (shifted)
  const L2 = B.locate(pages.slice(1), H); assert.equal(L2.start, 0); assert.deepEqual(J(L2.at.map(a => a.page + 2)), EXPECT);
});

test('addBookmarks on a generated PDF: outline tree, pages, Count, PageMode UseOutlines, unplaced list; page text and info unchanged', async () => {
  const src = await makePdf(), before = await outline(src);
  assert.equal(before.tree.length, 0, 'no outline before');
  const r = await B.addBookmarks(src, H, { pdfjs, PDFLib, steps: true, getDocument: Q });
  assert.equal(r.pages, 6); assert.equal(r.entries.length, 9);
  assert.deepEqual(J(r.unplaced), [{ level: 2, num: '2.2', title: '2.2 Missing heading', page: 5 }]);
  const o = await outline(r.bytes);
  assert.equal(o.mode, 'UseOutlines', 'bookmarks pane open');
  assert.deepEqual(o.tree.map(t => t.title), ['1. Loads', '2. Flexure', '3. Sign-off'], 'top level = the sections');
  assert.deepEqual(o.tree.map(t => t.items.map(s => s.title)), [['1.1 Dead load', '1.2 Live load on a very long title that wraps'], ['2.1 Positive flexure', '2.2 Missing heading'], []]);
  const flat = []; (function f(L) { L.forEach(t => { flat.push(t); f(t.items); }); })(o.tree);
  assert.deepEqual(flat.map(t => t.page), EXPECT);
  assert.deepEqual(flat.map(t => t.title)[2], 'Worked at x = 10.00 ft');
  assert.equal(o.tree[0].count, 2, 'section open: its 2 subsections shown');
  assert.equal(o.tree[0].items[0].count, -1, 'subsection closed: its 1 step');
  assert.equal(o.tree[0].top, 720, 'destination top: item top + 6');
  // every placed bookmark's page holds its heading's text
  flat.forEach((t, i) => { if (i !== 7) assert.ok(B.norm(o.text[t.page - 1]).includes(B.norm(H[i].text).slice(0, 12)), `${t.title} on page ${t.page}`); });
  assert.deepEqual(o.text, before.text, 'page text unchanged');
  assert.deepEqual(o.info, { Title: 'Bookmark test report', Producer: 'test-producer' }, 'document information kept');
  // steps off: two levels only
  const r2 = await B.addBookmarks(src, H, { pdfjs, PDFLib, steps: false, getDocument: Q }), o2 = await outline(r2.bytes);
  assert.equal(r2.entries.length, 7); assert.equal(o2.tree[0].items[0].items.length, 0); assert.equal(o2.tree[0].items[0].count, undefined, 'no children: no Count');
  // run again on the bookmarked file: the outline is replaced, not doubled
  const o3 = await outline((await B.addBookmarks(r.bytes, H, { pdfjs, PDFLib, steps: true, getDocument: Q })).bytes);
  assert.deepEqual(o3.tree.map(t => t.title), ['1. Loads', '2. Flexure', '3. Sign-off']);
});

test('writeOutline: titles as UTF-16 text (§, Greek, prime); deep levels under the nearest lower level; root Count', async () => {
  const doc = await PDFLib.PDFDocument.create(); doc.addPage([612, 792]); doc.addPage([612, 792]);
  const n = B.writeOutline(PDFLib, doc, [{ level: 2, title: '0.1 Before any section', page: 0, top: 700 }, { level: 1, title: '1. φ′ and § signs', page: 0, top: 700 },
    { level: 3, title: 'step under a section', page: 1, top: 500 }, { level: 2, title: '1.1 Sub', page: 1, top: 400 }]);
  assert.equal(n, 4);
  const o = await outline(await doc.save());
  assert.deepEqual(o.tree.map(t => t.title), ['0.1 Before any section', '1. φ′ and § signs']);
  assert.deepEqual(o.tree[1].items.map(t => t.title), ['step under a section', '1.1 Sub']);
  assert.equal(o.tree[1].count, 2);
  assert.deepEqual(o.tree[1].items.map(t => t.page), [2, 2]);
});
