#!/usr/bin/env node
// Retaining Wall Designer: "Save PDF" on the Report tab (RWPDF, 2026-12-08; shared/report-pdf.js as Steel / PS Bridge, PDFX). Headless
// Chromium, file://, the CDN libraries served from tests/libs (tests/lib.mjs). Default project, AASHTO, then a gravity wall:
//   1. the report built: Print report kept, "Save PDF" right after it; jsPDF / svg2pdf / MathJax not loaded before the click;
//   2. the click writes "<project or retaining-wall>-report.pdf"; every equation set by MathJax; every figure written (the result-tab
//      charts, <img> of SVG on screen, drawn as vectors by shared/report-pdf.js), no warning about the charts' characters;
//   3. pdf.js (Node): PageMode UseOutlines; the outline's top level = the report's § sections (h2.rp-h1, in order), every subsection under
//      its section; each bookmark's page holds its title; internal links (Contents, "see §"); the embedded fonts only;
//   4. every section title is in the PDF's text; 0 console errors; no localStorage key written by the PDF.
//   node tests/smoke/retaining-wall-report-pdf.mjs [--keep <dir>] [--basis ACI | AASHTO | GRAVITY]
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
let n = 0;

for (const basis of ['ACI', 'AASHTO', 'GRAVITY'].filter(x => !arg('--basis') || x === arg('--basis'))) {   // GRAVITY: the mass-concrete gravity wall's own report (GRAV)
  const t0 = Date.now();
  const { b, p, errs } = await openPage(path.join(REPO, 'Retaining Wall Designer.html'), { vw: 1400, vh: 900, timeout: 120000 });
  const ok = m => { n++; console.log('  ok  ', `${basis}: ${m}`); };
  try {
    await p.waitForFunction(() => window._R && typeof renderRwReport === 'function', null, { timeout: 60000 });
    if (basis === 'AASHTO') await p.evaluate(async () => { const el = document.getElementById('design_basis'); el.value = 'AASHTO'; el.dispatchEvent(new Event('change', { bubbles: true })); if (typeof syncConditionalUI === 'function') syncConditionalUI(); onInputChange(); await new Promise(r => setTimeout(r, 800)); });
    if (basis === 'GRAVITY') await p.evaluate(() => { for (const [k, v] of [['design_basis', 'AASHTO'], ['wall_type', 'gravity'], ['kh', 0.1], ['wt_depth', 5]]) document.getElementById(k).value = v; syncConditionalUI(); });
    const ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
    await p.click('.tab-btn[data-tab="report"]');
    await p.waitForSelector('#tab-report .rp-doc .rp-step', { timeout: 120000 }); await p.waitForTimeout(4000);   // the charts' images re-mount the report once
    await p.waitForSelector('#tab-report [data-rpdf="go"]');
    const s1 = await p.evaluate(() => { const pr = document.querySelector('#tab-report [data-rpact="print"]'), go = document.querySelector('#tab-report [data-rpdf="go"]');
      return { go: go && go.textContent, after: !!pr && pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf || (window.MathJax && window.MathJax.tex2svg)),
        secs: [...document.querySelectorAll('#tab-report .rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('#tab-report .rp-doc h3.rp-h2').length }; });
    assert.equal(s1.go, 'Save PDF'); assert.ok(s1.after, 'Save PDF right after Print report (kept)'); assert.equal(s1.libs, false, 'no library before use');
    ok(`"Save PDF" after Print report; ${s1.secs.length} sections, ${s1.subs} subsections; the PDF libraries not loaded at start-up`);
    const t1 = Date.now();
    const dlP = p.waitForEvent('download', { timeout: 1200000 });
    await p.click('#tab-report [data-rpdf="go"]');
    const dl = await Promise.race([dlP, p.waitForSelector('#tab-report .rp-pdfx.err', { timeout: 1200000 }).then(async () => { throw new Error(await p.textContent('#tab-report .rp-pdfx')); })]);
    assert.equal(dl.suggestedFilename(), 'retaining-wall-report.pdf');
    const bytes = fs.readFileSync(await dl.path()); if (KEEP) fs.writeFileSync(path.join(KEEP, `rw-${basis}-report.pdf`), bytes);
    const res = await p.evaluate(() => JSON.parse(document.querySelector('#tab-report .rp-pdfx').dataset.result || '{}'));
    assert.equal(res.eqErrors, 0, 'every equation set by MathJax');
    const warn = await p.evaluate(() => [...document.querySelectorAll('#tab-report .rp-pdfx li')].map(l => l.textContent));
    assert.deepEqual(warn.filter(w => /image|figure/i.test(w)), [], 'every figure written (the result-tab charts as SVG, drawn by shared/report-pdf.js)');
    assert.deepEqual(warn.filter(w => /[ᵤ◀]/.test(w)), [], 'the chart labels\' qᵤ and ◀ written');
    ok(`PDF written in ${((Date.now() - t1) / 1000).toFixed(0)} s: ${res.pages} pages, ${(bytes.length / 1048576).toFixed(2)} MB, ${res.equations} equations (${res.eqErrors} not set), ${res.warnings} warning(s); ${dl.suggestedFilename()}`);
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
    const fonts = new Set([...bytes.toString('latin1').matchAll(/\/BaseFont\s*\/([A-Za-z0-9+-]+)/g)].map(m => m[1].replace(/^[A-Z]{6}\+/, '')));
    assert.ok(nLinks > tree.length, `${nLinks} internal links`);
    assert.ok(fonts.size > 0 && [...fonts].every(f => /^ASReport/.test(f)), [...fonts].join(', '));
    let all = ''; for (let k = 0; k < doc.numPages; k++) all += '\n' + await textOf(k);
    assert.deepEqual(s1.secs.filter(s => !norm(all).includes(norm(s))), [], 'every section title in the text');
    ok(`outline ${tree.length} sections / ${tree.reduce((s, t) => s + 1 + t.items.length, 0)} entries, PageMode UseOutlines, each bookmark's page holds its title; ${nLinks} internal links; fonts ${[...fonts].join(', ')}; every section title in the text`);
    await doc.destroy();
    const ls1 = await p.evaluate(() => Object.keys(localStorage).sort());
    assert.deepEqual(ls1.filter(k => !ls0.includes(k) && /pdf|report/i.test(k)), [], 'no localStorage key of the PDF');
    assert.deepEqual(errs, [], 'console errors');
    ok(`0 console errors; no localStorage key; ${((Date.now() - t0) / 1000).toFixed(0)} s in all`);
  } finally { await b.close(); }
}
console.log(`\n${n} checks passed`);
