#!/usr/bin/env node
// Gusset Plate Rating, Report tab "Save PDF" (GPPDF, 2026-12-08; shared/report-pdf.js as Steel and PS Bridge, PDFX). Display only.
// Headless Chromium from file://, the CDN libraries served from tests/libs (tests/lib.mjs), the default project:
//   1. the report built: "Save PDF" in the report bar after Print report (kept in this tool); jsPDF / svg2pdf / MathJax not loaded yet;
//   2. the click writes the PDF: download "<project>-report.pdf"; every equation set by MathJax;
//   3. the file read with pdf.js (Node): PageMode UseOutlines; the outline's top level = the report's § sections in order, every subsection
//      under its section; each bookmark's page holds its title;
//   4. no console errors.
//   node tests/smoke/gusset-report-pdf.mjs
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';

const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');

const { b, p, errs } = await openPage(path.join(REPO, 'Gusset Plate Rating.html'), { vw: 1400, vh: 900, timeout: 120000 });
try {
  await p.waitForTimeout(1200);
  await p.evaluate(() => setOTab("report2"));
  await p.waitForSelector('[data-rpdf="go"]', { timeout: 120000 });
  const s1 = await p.evaluate(() => { const pr = document.querySelector('[data-rpact="print"]'), go = document.querySelector('[data-rpdf="go"]');
    return { go: go.textContent, afterPrint: !pr || pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf),
      secs: [...document.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('.rp-doc h3.rp-h2').length }; });
  assert.equal(s1.go, 'Save PDF'); assert.ok(s1.afterPrint, 'after Print report'); assert.equal(s1.libs, false, 'no library before use');
  console.log(`ok   "Save PDF" in the report bar; ${s1.secs.length} sections, ${s1.subs} subsections`);
  const dlP = p.waitForEvent('download', { timeout: 900000 });
  await p.click('[data-rpdf="go"]');
  const dl = await Promise.race([dlP, p.waitForSelector('.rp-pdfx.err', { timeout: 900000 }).then(async () => { throw new Error(await p.textContent('.rp-pdfx')); })]);
  assert.ok(/-report\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  const bytes = fs.readFileSync(await dl.path());
  const r = await p.evaluate(() => JSON.parse(document.querySelector('.rp-pdfx').dataset.result || '{}'));
  /* known (2026-12-08), from shared/report-pdf.js, not changed here: the character ⇒ (\Rightarrow, the Whitmore buckling steps) is not in
     the embedded fonts, so the invisible search text writes it as "?" (the equation itself is drawn by MathJax). Noted in
     pending/Gusset Plate Rating.md. Any other warning, and any equation not set by MathJax, fails (GPPDF: the PDF model's control
     spaces and the page MathJax's font cache, see gprPdfModel). */
  const warns = await p.evaluate(() => [...document.querySelectorAll('.rp-pdfx li')].map(l => l.textContent));
  const other = warns.filter(w => !/^characters not in the embedded fonts \(written as \?\): [⇒ ]+$/.test(w));
  assert.deepEqual(other, [], 'only the known warnings');
  assert.equal(r.eqErrors, 0, 'every equation set by MathJax');
  console.log(`ok   known warnings only; ${warns.join(' | ').slice(0, 300)}`);
  console.log(`ok   PDF ${dl.suggestedFilename()}: ${r.pages} pages, ${r.equations} equations, ${(bytes.length / 1048576).toFixed(2)} MB`);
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
  // GPPDF: after "Save PDF" the page's MathJax writes glyphs as paths (fontCache "none"); the Checks tab still sets its equations
  await p.evaluate(() => setOTab('checks'));
  await p.waitForFunction(() => document.querySelectorAll('#tab-checks mjx-container svg').length > 0, null, { timeout: 120000 });
  const mj = await p.evaluate(() => ({ cache: MathJax.startup.output.options.fontCache, n: document.querySelectorAll('#tab-checks mjx-container svg').length, err: document.querySelectorAll('#tab-checks mjx-container [data-mjx-error]').length }));
  assert.equal(mj.cache, 'none'); assert.equal(mj.err, 0);
  console.log(`ok   Checks tab after Save PDF: ${mj.n} equations set by MathJax, none in error`);
  assert.deepEqual(errs, [], 'console errors');
  console.log('ok   no console errors\nall passed');
} finally { await b.close(); }
