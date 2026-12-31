#!/usr/bin/env node
// Pile Designer: "Save PDF" on the Report output tab (PDPDF, 2026-12-08; shared/report-pdf.js as Steel / PS Bridge PDFX, Retaining Wall
// RWPDF). Headless Chromium, file://, the CDN libraries served from tests/libs (tests/lib.mjs libFor; React 18.3.1 from the kit's 18.2.0,
// as tests/smoke/pile-library.mjs). For each pile type (micropile = the new project, Driven Steel H-Pile, Integral Abutment):
//   1. the report built: Print report kept, "Save PDF" right after it; jsPDF / svg2pdf / MathJax not loaded before the click;
//   2. the click writes "pile-design-report.pdf" (no project name); every equation set by MathJax; every figure written (the Plotly
//      charts, <img> of SVG on screen, drawn as vectors by shared/report-pdf.js); no character missing from the fonts (shared stand-ins, PD-3);
//   3. pdf.js (Node): PageMode UseOutlines; the outline's top level = the report's § sections (h2.rp-h1, in order), every subsection
//      under its section; each bookmark's page holds its title; internal links (Contents, "see §"); the embedded fonts only;
//   4. every section title is in the PDF's text; 0 console errors; no localStorage key written by the PDF.
//   node tests/smoke/pile-report-pdf.mjs [--keep <dir>] [--types micropile,hpile,iab]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { REPO, HERE, loadPlaywright, chromiumPath, CHROMIUM_ARGS, libFor } from '../lib.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KEEP = arg('--keep'); if (KEEP) fs.mkdirSync(KEEP, { recursive: true });
const TYPES = (arg('--types') || 'micropile,hpile,iab').split(',');
const LABEL = { micropile: 'Drilled Micropile / CFST', hpile: 'Driven Steel H-Pile', iab: 'Integral Abutment (MassDOT)' };
const req = createRequire(import.meta.url), LIBS = path.join(HERE, 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const SUB = { 'unpkg.com/react@18.3.1/umd/react.production.min.js': path.join(LIBS, 'react@18.2.0/umd/react.production.min.js'),
  'unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js': path.join(LIBS, 'react-dom@18.2.0/umd/react-dom.production.min.js') };
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
let n = 0;

const { chromium } = await loadPlaywright();
for (const type of TYPES) {
  const t0 = Date.now();
  const b = await chromium.launch({ executablePath: chromiumPath(), args: CHROMIUM_ARGS });
  const ok = m => { n++; console.log('  ok  ', `${type}: ${m}`); };
  try {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
    await ctx.route('**/*', r => { const u = r.request().url(); if (/^(file|data|about|blob):/.test(u)) return r.continue();
      const f = SUB[u.replace(/^https?:\/\//, '').split('?')[0]] || libFor(u);
      if (f && fs.existsSync(f)) return r.fulfill({ path: f, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
      if (/^https?:\/\/fonts\./.test(u)) return r.fulfill({ body: '', contentType: 'text/css' }); if (/cdn\.tailwindcss\.com/.test(u)) return r.fulfill({ body: '', contentType: 'application/javascript' }); return r.abort(); });   // Tailwind not served (layout not checked here)
    const p = await ctx.newPage(), errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message.slice(0, 300)));
    await p.goto('file://' + path.join(REPO, 'apps/pile-designer/index.html'), { timeout: 60000 });
    await p.waitForFunction(() => document.querySelector('.input-rail input[type=number]') && window.__pdSetOutTab, null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    if (type !== 'micropile') { await p.click(`button:text-is("${LABEL[type]}")`); await p.waitForTimeout(2500); }
    const ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
    await p.evaluate(() => window.__pdSetOutTab('report'));
    await p.waitForSelector('#pd-report-tab .rp-doc .rp-step', { timeout: 120000 }); await p.waitForTimeout(5000);   // the charts' images re-mount the report once
    await p.waitForSelector('#pd-report-tab [data-rpdf="go"]');
    const s1 = await p.evaluate(() => { const pr = document.querySelector('#pd-report-tab [data-rpact="print"]'), go = document.querySelector('#pd-report-tab [data-rpdf="go"]');
      return { go: go && go.textContent, after: !!pr && pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf || (window.MathJax && window.MathJax.tex2svg)),
        imgs: document.querySelectorAll('#pd-report-tab .rp-doc img[src^="data:image/svg"]').length,
        secs: [...document.querySelectorAll('#pd-report-tab .rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('#pd-report-tab .rp-doc h3.rp-h2').length }; });
    assert.equal(s1.go, 'Save PDF'); assert.ok(s1.after, 'Save PDF right after Print report (kept)'); assert.equal(s1.libs, false, 'no library before use');
    ok(`"Save PDF" after Print report; ${s1.secs.length} sections, ${s1.subs} subsections, ${s1.imgs} chart image(s) on screen; the PDF libraries not loaded at start-up`);
    const t1 = Date.now();
    const dlP = p.waitForEvent('download', { timeout: 1200000 });
    await p.click('#pd-report-tab [data-rpdf="go"]');
    const dl = await Promise.race([dlP, p.waitForSelector('#pd-report-tab .rp-pdfx.err', { timeout: 1200000 }).then(async () => { throw new Error(await p.textContent('#pd-report-tab .rp-pdfx')); })]);
    assert.equal(dl.suggestedFilename(), 'pile-design-report.pdf');
    const bytes = fs.readFileSync(await dl.path()); if (KEEP) fs.writeFileSync(path.join(KEEP, `pile-${type}-report.pdf`), bytes);
    const res = await p.evaluate(() => JSON.parse(document.querySelector('#pd-report-tab .rp-pdfx').dataset.result || '{}'));
    assert.equal(res.eqErrors, 0, 'every equation set by MathJax');
    const warn = await p.evaluate(() => [...document.querySelectorAll('#pd-report-tab .rp-pdfx li')].map(l => l.textContent));
    assert.deepEqual(warn.filter(w => /image|figure|png/i.test(w)), [], 'every figure written (the Plotly charts as SVG, drawn by shared/report-pdf.js)');
    assert.deepEqual(warn.filter(w => /not in the embedded fonts/.test(w)), [], 'every character written (shared stand-ins)');
    ok(`PDF written in ${((Date.now() - t1) / 1000).toFixed(0)} s: ${res.pages} pages, ${(bytes.length / 1048576).toFixed(2)} MB, ${res.equations} equations (${res.eqErrors} not set), ${res.warnings} warning(s)${warn.length ? ' [' + warn.join(' | ').slice(0, 300) + ']' : ''}; ${dl.suggestedFilename()}`);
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
