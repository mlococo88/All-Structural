#!/usr/bin/env node
// LLPDF (2026-12-08): "Save PDF" on the LL & DL Distribution (lldf.html) Report tab (shared/report-pdf.js, as Steel Bridge and PS Bridge
// use it; tests/smoke/report-pdf.mjs is their smoke). Headless Chromium from file://, the CDN libraries served from tests/libs (tests/lib.mjs),
// the page's default bridge. Display only.
//   1. the report shown: "Save PDF" right after Print report (Print report kept), no PDF library loaded before use;
//   2. the click writes "<project>-report.pdf" (LLRP.pdfName(); "bridge-report.pdf" with no project name);
//   3. read with pdf.js: PageMode UseOutlines; the outline's top level = the report's § sections (h2.rp-h1, in order), every subsection under
//      its section; each bookmark's page holds its title; internal links (Contents, "see §");
//   4. every number of the report text on screen (SharedReport.text of the model shown) is in the PDF's text; every section title is;
//   5. 0 console errors; no localStorage key written for the PDF; no PDF warning (☑ ☐ ↳ ◀ written as [x] [ ] - <, pdfSafe).
//   node tests/smoke/lldf-report-pdf.mjs [--keep <dir>]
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
const nums = s => (String(s).normalize('NFKC').replace(/−/g, '-').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => x.replace(/,/g, ''));
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const t0 = Date.now();
const { b, p, errs, blocked } = await openPage(path.join(REPO, 'lldf.html'), { vw: 1400, vh: 900, timeout: 180000 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForFunction(() => window.lldfLast);
  const ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
  await p.evaluate(() => { const m0 = SharedReport.mount; SharedReport.mount = (h, M, o) => { window.__M = M; return m0(h, M, o); }; });
  await p.evaluate(() => { const t = [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(e => /Report/i.test(e.textContent)); t.click(); });
  await p.waitForSelector('.rp-doc .rp-step', { timeout: 300000 }); await p.waitForTimeout(500);
  const s1 = await p.evaluate(() => { const pr = document.querySelector('[data-rpact="print"]'), go = document.querySelector('[data-rpdf="go"]');
    return { go: go && go.textContent, after: !!pr && pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf || (window.MathJax && window.MathJax.tex2svg)),
      secs: [...document.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('.rp-doc h3.rp-h2').length,
      name: LLRP.pdfName(), screen: SharedReport.text(SharedReport.build(window.__M)) }; });
  assert.equal(s1.go, 'Save PDF'); assert.ok(s1.after, 'Save PDF right after Print report'); assert.equal(s1.libs, false, 'no library before use');
  ok(`"Save PDF" after Print report; ${s1.secs.length} sections, ${s1.subs} subsections; no PDF library loaded at start-up`);
  const dlP = p.waitForEvent('download', { timeout: 1800000 });
  await p.click('[data-rpdf="go"]');
  const dl = await Promise.race([dlP, p.waitForSelector('.rp-pdfx.err', { timeout: 1800000 }).then(async () => { throw new Error(await p.textContent('.rp-pdfx')); })]);
  const want = `${s1.name}.pdf`; assert.equal(dl.suggestedFilename(), want);
  const bytes = fs.readFileSync(await dl.path()); if (KEEP) fs.writeFileSync(path.join(KEEP, want), bytes);
  const res = await p.evaluate(() => JSON.parse(document.querySelector('.rp-pdfx').dataset.result || '{}'));
  assert.equal(res.warnings, 0, "no PDF warning (the checkbox, arrow and pointer symbols written as text, pdfSafe)");
  ok(`PDF written: ${want}, ${res.pages} pages, ${(bytes.length / 1048576).toFixed(2)} MB, ${res.equations} equations (${res.eqErrors} not set), ${res.warnings} warning(s)`);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
  assert.equal(await doc.getPageMode(), 'UseOutlines');
  const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, page: await doc.getPageIndex(o.dest[0]), items: await walk(o.items) })));
  const tree = await walk(await doc.getOutline());
  assert.deepEqual(tree.map(t => norm(t.title)), s1.secs.map(norm), 'top level = the § sections');
  assert.equal(tree.reduce((s, t) => s + t.items.length, 0), s1.subs, 'every subsection under its section');
  const pageText = []; const textOf = async k => { if (pageText[k] == null) { const tc = await (await doc.getPage(k + 1)).getTextContent(); pageText[k] = tc.items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join(''); } return pageText[k]; };
  const wrong = [];
  for (const t of tree.flatMap(t => [t, ...t.items])) if (!norm(await textOf(t.page)).includes(norm(t.title).slice(0, 24))) wrong.push(`${t.title} → page ${t.page + 1}`);
  assert.deepEqual(wrong, [], 'each bookmark page holds its title');
  let nLinks = 0; for (let k = 0; k < doc.numPages; k++) nLinks += (await (await doc.getPage(k + 1)).getAnnotations()).filter(a => a.subtype === 'Link' && a.dest).length;
  assert.ok(nLinks > tree.length, `${nLinks} internal links`);
  ok(`outline: ${tree.length} sections / ${tree.reduce((s, t) => s + 1 + t.items.length, 0)} entries, UseOutlines, each bookmark's page holds its title; ${nLinks} internal links`);
  let all = ''; for (let k = 0; k < doc.numPages; k++) all += '\n' + await textOf(k);
  const have = new Set(nums(all)), need = new Set(nums(s1.screen)), missing = [...need].filter(x => !have.has(x));
  assert.deepEqual(missing, [], 'numbers of the report on screen missing from the PDF text');
  assert.deepEqual(s1.secs.filter(s => !norm(all).includes(norm(s))), []);
  ok(`text: all ${need.size} distinct numbers of the report text and every section title are in the PDF`);
  await doc.destroy();
  const ls1 = await p.evaluate(() => Object.keys(localStorage).sort());
  assert.deepEqual(ls1.filter(k => !ls0.includes(k) && /pdf/i.test(k)), [], 'no PDF localStorage key');
  assert.deepEqual(errs, [], 'console errors');
  ok(`0 console errors; no PDF storage key${blocked.size ? `; blocked: ${[...blocked].join(', ')}` : ''}; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} finally { await b.close(); }
console.log(`\n${n} checks passed`);
