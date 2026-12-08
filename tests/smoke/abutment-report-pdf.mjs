#!/usr/bin/env node
// Abutment calculator (abutment_calculator.html): "Save PDF" on the Report tab (ABPDF, 2026-12-08; shared/report-pdf.js as Steel / PS Bridge,
// PDFX). Headless Chromium from file://, the CDN libraries served from tests/libs (tests/lib.mjs), the built-in project.
//   1. the report built: "Save PDF" in the bar after Print report (kept in this tool); jsPDF / svg2pdf / MathJax not loaded before use;
//   2. the click writes "<project>-report.pdf": every equation set by MathJax;
//   3. the file read with pdf.js: PageMode UseOutlines, the outline's top level = the report's § sections (in order), every subsection
//      under its section, each bookmark's page holds its title; no console errors; no new localStorage key.
//   node tests/smoke/abutment-report-pdf.mjs [--keep <dir>]
import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KEEP = arg('--keep'); if (KEEP) fs.mkdirSync(KEEP, { recursive: true });
const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
let fails = 0; const check = (ok, m) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) fails++; };

const { b, p, errs } = await openPage(path.join(REPO, 'abutment_calculator.html'), { vw: 1400, vh: 900, timeout: 180000 });
try {
  await p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
  const ls0 = await p.evaluate(() => Object.keys(localStorage).sort().join(','));
  await p.click('#tabbar .tab[data-tab="tab-rpt"]');
  await p.waitForSelector('.rp-doc .rp-step', { timeout: 300000 }); await p.waitForSelector('[data-rpdf="go"]', { timeout: 60000 }); await p.waitForTimeout(500);
  const s1 = await p.evaluate(() => { const pr = document.querySelector('[data-rpact="print"]'), go = document.querySelector('[data-rpdf="go"]');
    return { go: go && go.textContent, afterPrint: !!pr && pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf), tags: [...document.scripts].filter(s => /jspdf|svg2pdf|mathjax|report-pdf-fonts/.test(s.src)).length,
      secs: [...document.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('.rp-doc h3.rp-h2').length, name: S.proj && S.proj.name }; });
  check(s1.go === 'Save PDF' && s1.afterPrint && !s1.libs && s1.tags === 0 && s1.secs.length > 5, `"Save PDF" after Print report; ${s1.secs.length} sections, ${s1.subs} subsections; no PDF library loaded before use`);
  const dlP = p.waitForEvent('download', { timeout: 1800000 });
  await p.click('[data-rpdf="go"]');
  const dl = await Promise.race([dlP, p.waitForSelector('.rp-pdfx.err', { timeout: 1800000 }).then(async () => { throw new Error(await p.textContent('.rp-pdfx')); })]);
  const res = await p.evaluate(() => JSON.parse(document.querySelector('.rp-pdfx').dataset.result || '{}'));
  const bytes = fs.readFileSync(await dl.path()); if (KEEP) fs.writeFileSync(path.join(KEEP, dl.suggestedFilename()), bytes);
  check(dl.suggestedFilename() === res.name && /-report\.pdf$/.test(res.name) && res.eqErrors === 0, `PDF written: ${dl.suggestedFilename()} (project "${s1.name}"), ${res.pages} pages, ${res.equations} equations, ${res.eqErrors} not set`);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
  const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, page: await doc.getPageIndex(o.dest[0]), items: await walk(o.items) })));
  const tree = await walk(await doc.getOutline());
  check(await doc.getPageMode() === 'UseOutlines' && JSON.stringify(tree.map(t => norm(t.title))) === JSON.stringify(s1.secs.map(norm)), `outline top level = the § sections (${tree.length}: ${tree.slice(0, 3).map(t => t.title).join(' | ')} …)`);
  check(tree.reduce((s, t) => s + t.items.length, 0) === s1.subs, `every subsection under its section (${s1.subs})`);
  const wrong = [];
  for (const t of tree.flatMap(t => [t, ...t.items])) { const tc = await (await doc.getPage(t.page + 1)).getTextContent(); if (!norm(tc.items.map(i => i.str).join(' ')).includes(norm(t.title).slice(0, 24))) wrong.push(`${t.title} -> page ${t.page + 1}`); }
  check(wrong.length === 0, `each bookmark's page holds its title${wrong.length ? ': ' + wrong.slice(0, 4).join('; ') : ''}`);
  const ls1 = await p.evaluate(() => Object.keys(localStorage).sort().join(','));
  check(ls1 === ls0, `no new localStorage key (${ls1})`);
  check(!errs.length, `console errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`);
} catch (e) { check(false, String(e && e.stack || e)); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);
