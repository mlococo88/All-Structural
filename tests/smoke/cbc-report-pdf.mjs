#!/usr/bin/env node
// Concrete Beam Capacity suite, the Report tab of each tab (Beam Capacity, ASD Beam Calcs, Development & Splice): "Save PDF" (CBPDF,
// 2026-12-08; shared/report-pdf.js as Steel and PS Bridge, PDFX). Display only. Headless Chromium from file://, the CDN libraries served
// from tests/libs (tests/lib.mjs), the default project of each tab:
//   1. the report built: "Save PDF" in the report bar after Print report; jsPDF / svg2pdf / MathJax not loaded yet;
//   2. the click writes the PDF: download "<project>-report.pdf"; no warning other than the known one (⇒ not in the embedded fonts);
//   3. the file read with pdf.js (Node): PageMode UseOutlines; the outline's top level = the report's § sections in order, every
//      subsection under its section; each bookmark's page holds its title;
//   4. no console errors.
//   node tests/smoke/cbc-report-pdf.mjs [--only capacity|asd|dev]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';

const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
const oi = process.argv.indexOf('--only'), ONLY = oi > 0 ? process.argv[oi + 1] : null;

const TABS = [
  ['capacity', () => { document.getElementById('cbmrTab').click(); }],
  ['asd', () => { document.getElementById('cbmrTab').click(); }],
  ['dev', () => { switchTab('report'); }]
];
for (const [id, show] of TABS) {
  if (ONLY && ONLY !== id) continue;
  console.log('--- ' + id);
  const { b, p, errs } = await openPage(path.join(REPO, 'Concrete Beam Capacity.html'), { hash: '#' + id, vw: 1400, vh: 900, timeout: 120000 });
  try {
    const f = await (await p.$('#suite-frame-' + id)).contentFrame();
    await f.waitForFunction(() => document.readyState === 'complete' && window.SharedReport, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await f.evaluate(show);
    await f.waitForSelector('[data-rpdf="go"]', { timeout: 120000 });
    const s1 = await f.evaluate(() => { const pr = document.querySelector('[data-rpact="print"]'), go = document.querySelector('[data-rpdf="go"]');
      return { go: go.textContent, afterPrint: !pr || pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf),
        secs: [...document.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('.rp-doc h3.rp-h2').length }; });
    assert.equal(s1.go, 'Save PDF'); assert.ok(s1.afterPrint, 'after Print report'); assert.equal(s1.libs, false, 'no library before use');
    console.log(`ok   "Save PDF" in the report bar; ${s1.secs.length} sections, ${s1.subs} subsections`);
    const dlP = p.waitForEvent('download', { timeout: 900000 });
    await f.click('[data-rpdf="go"]');
    const dl = await Promise.race([dlP, f.waitForSelector('.rp-pdfx.err', { timeout: 900000 }).then(async () => { throw new Error(await f.textContent('.rp-pdfx')); })]);
    assert.ok(/-report\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    const bytes = fs.readFileSync(await dl.path());
    const r = await f.evaluate(() => JSON.parse(document.querySelector('.rp-pdfx').dataset.result || '{}'));
    const warns = await f.evaluate(() => [...document.querySelectorAll('.rp-pdfx li')].map(l => l.textContent));
    console.log(`ok   PDF ${dl.suggestedFilename()}: ${r.pages} pages, ${r.equations} equations, ${(bytes.length / 1048576).toFixed(2)} MB; warnings: ${warns.length ? warns.join(' | ').slice(0, 400) : 'none'}`);
    /* known (2026-12-08), from shared/report-pdf-fonts.js, not changed here: the character ⇒ (ASD Beam Calcs report text) is not in the
       embedded fonts and is written as ? (as BasePlateAnchorDesigner, bpad-report-pdf.mjs). Any other warning fails. */
    assert.deepEqual(warns.filter(w => !/^characters not in the embedded fonts \(written as \?\): [⇒ ]+$/.test(w)), [], 'only the known warnings');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
    assert.equal(await doc.getPageMode(), 'UseOutlines');
    const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, page: await doc.getPageIndex(o.dest[0]), items: await walk(o.items) })));
    const tree = await walk(await doc.getOutline());
    assert.deepEqual(tree.map(t => norm(t.title)), s1.secs.map(norm), 'top level = the § sections');
    assert.equal(tree.reduce((s, t) => s + t.items.length, 0), s1.subs, 'every subsection under its section');
    const wrong = [];
    for (const t of tree.flatMap(t => [t, ...t.items])) { const tc = await (await doc.getPage(t.page + 1)).getTextContent(); if (!norm(tc.items.map(i => i.str).join(' ')).includes(norm(t.title).slice(0, 24))) wrong.push(t.title); }
    assert.deepEqual(wrong, [], 'each bookmark page holds its title');
    console.log(`ok   outline: ${tree.length} sections, ${s1.subs} subsections, each on its page; PageMode UseOutlines`);
    await doc.destroy();
    assert.deepEqual(errs, [], 'console errors');
    console.log('ok   no console errors');
  } finally { await b.close(); }
}
console.log('all passed');
