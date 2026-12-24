#!/usr/bin/env node
// Light Pole and Sign Post, Report tab "Save PDF" (LPPDF, 2026-12-08; shared/report-pdf.js as Steel and PS Bridge, PDFX). Display only.
// Headless Chromium from file://, the CDN libraries served from tests/libs (tests/lib.mjs); the default pole (IBC report), a two-post sign (IBC report) and a monopost
// sign in the LRFDLTS mode (the LRFDLTS report):
//   1. the report built: "Save PDF" in the report bar after Print report; jsPDF / svg2pdf / MathJax not loaded before the click;
//   2. the click writes the PDF: download "<project>-report.pdf" / "<project>-lrfdlts-report.pdf"; no warning, no table in smaller type;
//   3. the file read with pdf.js (Node): PageMode UseOutlines; the outline's top level = the report's § sections in order, every
//      subsection under its section; each bookmark's page holds its title;
//   4. no console errors.
//   node tests/smoke/lightpole-report-pdf.mjs
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';

const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
// No warning allowed (LP-1a/LP-1c, 2026-12-13: the ∥ ⇒ U+20D7 "?" warning was fixed in shared/report-pdf.js, RPFIX 2026-12-08), and no table
// set in smaller type (r.tableSmall): the two-post sign case checks the "Key design inputs" table (LP-1c: was 6.2 pt, words broken).

const CASES = {
  ibc: { host: '#lprHost', file: /-report\.pdf$/, state: null },
  sign2: { host: '#lprHost', file: /-report\.pdf$/, state: { top: { appMode: 'sign', signPosts: 2 } } },   // LP-1c: a two-post sign (IBC report)
  lts: { host: '#ltsRptHost', file: /-lrfdlts-report\.pdf$/, state: { inputs: { bromsSoil: 'cohesive', bromsC: '1.2' }, top: { codeMode: 'lts', appMode: 'sign', signPosts: 1 } } },
};
for (const [name, C] of Object.entries(CASES)) {
  const { b, p, errs } = await openPage(path.join(REPO, 'Light Pole and Sign Post.html'), { vw: 1400, vh: 900, timeout: 120000 });
  try {
    await p.waitForFunction(() => typeof window.applyState === 'function' && typeof LPP_SUMCTX !== 'undefined' && LPP_SUMCTX, null, { timeout: 30000 });
    if (C.state) await p.evaluate(m => { const st = JSON.parse(JSON.stringify(DEFAULT_STATE)); Object.assign(st.inputs, m.inputs || {}); Object.assign(st, m.top || {}); applyState(st); }, C.state);
    await p.evaluate(() => switchTab('report'));
    const sel = C.host + ' [data-rpdf="go"]';
    await p.waitForSelector(sel, { timeout: 120000 });
    const s1 = await p.evaluate(h => { const H = document.querySelector(h), pr = H.querySelector('[data-rpact="print"]'), go = H.querySelector('[data-rpdf="go"]');
      return { go: go.textContent, afterPrint: !pr || pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf),
        secs: [...H.querySelectorAll('.rp-doc h2.rp-h1')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), subs: H.querySelectorAll('.rp-doc h3.rp-h2').length }; }, C.host);
    // LP9 (2026-12-24): Ctrl+P prints the report of the code mode shown (before: the IBC report in the LRFDLTS mode)
    const pr = await p.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); const r = [...document.querySelectorAll('#rp-print h2.rp-h1')].map(x => x.textContent.replace(/\s+/g, ' ').trim()); window.dispatchEvent(new Event('afterprint')); return r; });
    assert.ok(pr.length > 0); assert.deepEqual(pr, s1.secs, 'Ctrl+P: the report shown');
    console.log(`ok   ${name}: Ctrl+P prints the report shown (${pr.length} sections)`);
    assert.equal(s1.go, 'Save PDF'); assert.ok(s1.afterPrint, 'after Print report'); assert.equal(s1.libs, false, 'no library before use');
    console.log(`ok   ${name}: "Save PDF" in the report bar; ${s1.secs.length} sections, ${s1.subs} subsections`);
    const dlP = p.waitForEvent('download', { timeout: 900000 });
    await p.click(sel);
    const dl = await Promise.race([dlP, p.waitForSelector(C.host + ' .rp-pdfx.err', { timeout: 900000 }).then(async () => { throw new Error(await p.textContent(C.host + ' .rp-pdfx')); })]);
    assert.ok(C.file.test(dl.suggestedFilename()), dl.suggestedFilename());
    const bytes = fs.readFileSync(await dl.path());
    const r = await p.evaluate(h => JSON.parse(document.querySelector(h + ' .rp-pdfx').dataset.result || '{}'), C.host);
    const warns = await p.evaluate(h => [...document.querySelectorAll(h + ' .rp-pdfx li')].map(l => l.textContent), C.host);
    assert.deepEqual(warns, [], 'no warnings');
    assert.deepEqual(r.tableSmall || [], [], 'no table set in smaller type');
    console.log(`ok   ${name}: PDF ${dl.suggestedFilename()}: ${r.pages} pages, ${r.equations} equations (${r.eqErrors} not set), ${(bytes.length / 1048576).toFixed(2)} MB; warnings: ${warns.length}`);
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
    assert.equal(await doc.getPageMode(), 'UseOutlines');
    const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, page: await doc.getPageIndex(o.dest[0]), items: await walk(o.items) })));
    const tree = await walk(await doc.getOutline());
    assert.deepEqual(tree.map(t => norm(t.title)), s1.secs.map(norm), 'top level = the § sections');
    assert.equal(tree.reduce((s, t) => s + t.items.length, 0), s1.subs, 'every subsection under its section');
    const wrong = [];
    for (const t of tree.flatMap(t => [t, ...t.items])) { const tc = await (await doc.getPage(t.page + 1)).getTextContent(); if (!norm(tc.items.map(i => i.str).join(' ')).includes(norm(t.title).slice(0, 24))) wrong.push(t.title); }
    assert.deepEqual(wrong, [], 'each bookmark page holds its title');
    console.log(`ok   ${name}: outline: ${tree.length} sections, ${s1.subs} subsections, each on its page; PageMode UseOutlines`);
    await doc.destroy();
    assert.deepEqual(errs, [], 'console errors');
    console.log(`ok   ${name}: no console errors`);
  } finally { await b.close(); }
}
console.log('all passed');
