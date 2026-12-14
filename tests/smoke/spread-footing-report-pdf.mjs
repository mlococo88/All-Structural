#!/usr/bin/env node
// Spread Footing, Report tab "Save PDF" (SF-1, 2026-12-13; shared/report-pdf.js as the other tools). Display only.
// Headless Chromium from file://, the CDN libraries served from tests/libs (tests/lib.mjs), the default project:
//   1. the report built: "Save PDF" in the report bar after Print report (kept in this tool); jsPDF / svg2pdf / MathJax not loaded yet;
//   2. the click writes the PDF: download "spread-footing-report.pdf" (no project name); every equation set by MathJax; no warnings;
//   3. the file read with pdf.js (Node): PageMode UseOutlines; the outline's top level = the report's § sections in order, every subsection
//      under its section; each bookmark's page holds its title;
//   4. no console errors; no localStorage key written by the PDF.
//   node tests/smoke/spread-footing-report-pdf.mjs [--keep <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KEEP = arg('--keep'); if (KEEP) fs.mkdirSync(KEEP, { recursive: true });
const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
const lsKeys = p => p.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); return o.sort(); });

const { b, p, errs } = await openPage(path.join(REPO, 'Spread Footing.html'), { vw: 1400, vh: 900, timeout: 120000 });
try {
  await p.waitForSelector('#tabbar button[data-tab="tab-report"]', { state: 'attached' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('#tabbar button[data-tab="tab-report"]').click());
  await p.waitForSelector('#tab-report [data-rpdf="go"]', { timeout: 120000 });
  const s1 = await p.evaluate(() => { const T = document.getElementById('tab-report'), pr = T.querySelector('[data-rpact="print"]'), go = T.querySelector('[data-rpdf="go"]');
    return { go: go.textContent, afterPrint: !pr || pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf),
      secs: [...T.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: T.querySelectorAll('.rp-doc h3.rp-h2').length }; });
  assert.equal(s1.go, 'Save PDF'); assert.ok(s1.afterPrint, 'after Print report'); assert.equal(s1.libs, false, 'no library before use');
  console.log(`ok   "Save PDF" in the report bar; ${s1.secs.length} sections, ${s1.subs} subsections`);
  // the start chooser's autosave stamp (shared/projects-ui.js: every 3 s, key bridgeSuite.v1.projectsUI.spread-footing.start) is written
  // after load, not by Save PDF: wait for it so the key set taken just before the click is the page's own
  await p.waitForFunction(() => localStorage.getItem('bridgeSuite.v1.projectsUI.spread-footing.start') !== null, null, { timeout: 15000 }).catch(() => {});
  const ls0 = await lsKeys(p);
  const dlP = p.waitForEvent('download', { timeout: 900000 });
  await p.click('#tab-report [data-rpdf="go"]');
  const dl = await Promise.race([dlP, p.waitForSelector('#tab-report .rp-pdfx.err', { timeout: 900000 }).then(async () => { throw new Error(await p.textContent('#tab-report .rp-pdfx')); })]);
  assert.equal(dl.suggestedFilename(), 'spread-footing-report.pdf');
  const bytes = fs.readFileSync(await dl.path()); if (KEEP) fs.writeFileSync(path.join(KEEP, 'spread-footing-report.pdf'), bytes);
  const r = await p.evaluate(() => JSON.parse(document.querySelector('#tab-report .rp-pdfx').dataset.result || '{}'));
  const warns = await p.evaluate(() => [...document.querySelectorAll('#tab-report .rp-pdfx li')].map(l => l.textContent));
  assert.deepEqual(warns, [], 'no warnings');
  assert.equal(r.eqErrors, 0, 'every equation set by MathJax');
  console.log(`ok   PDF ${dl.suggestedFilename()}: ${r.pages} pages, ${r.equations} equations (all set), ${(bytes.length / 1048576).toFixed(2)} MB, no warnings`);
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
  assert.deepEqual(await lsKeys(p), ls0, 'no localStorage key written by the PDF (keys just before vs just after Save PDF)');
  assert.deepEqual(errs, [], 'console errors');
  console.log('ok   no localStorage key written; no console errors\nall passed');
} finally { await b.close(); }
