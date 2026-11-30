#!/usr/bin/env node
// "Add bookmarks to a saved PDF…" on the Report tabs of Steel Bridge (apps/steel-bridge) and PS Bridge (apps/ps-bridge) (PDFBM, 2026-11-28;
// shared/pdf-bookmarks.js). Headless Chromium, the pages opened from file://, the CDN libraries served from tests/libs (tests/lib.mjs).
// For each app (the built-in project):
//   1. the report built: the button in the viewer's bar and the help line; pdf.js and pdf-lib NOT loaded yet (no script tag, no global);
//   2. Print report (window.print stubbed), page.pdf() of the printed page: a PDF with no outline (as Chrome's "Save as PDF");
//   3. that PDF given to the button's file input: the libraries load then; the status gives the download link "<name>-bookmarked.pdf"
//      (the download's suggested name checked) and 0 headings not found; the saved file read with pdf.js (Node): PageMode UseOutlines,
//      the top-level entries equal the report's § sections (h2.rp-h1 text), the subsections under them, and every entry's page target
//      holds its heading's text (number and the start of the title), at or below the destination's top;
//   4. file://, worker refused: window.Worker made to throw (as a browser that refuses the cross-origin worker), the same PDF dropped on
//      the report (a drop event with the file): pdf.js runs on its main-thread "fake worker" (pdf.worker.min.js loaded as a classic script)
//      and the result is the same outline;
//   0 console errors (pdf.js's "Setting up fake worker" is a warning), no localStorage key written by the tool.
//   node tests/smoke/pdf-bookmarks.mjs [--app steel|ps] [--keep <dir>]   (--keep: the printed and the bookmarked PDFs saved there)
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const APPS = arg('--app') ? [arg('--app')] : ['steel', 'ps'], KEEP = arg('--keep'); if (KEEP) fs.mkdirSync(KEEP, { recursive: true });
const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };

async function readOutline(bytes) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
  const pageText = new Map(), text = async k => { if (!pageText.has(k)) { const tc = await (await doc.getPage(k + 1)).getTextContent(); pageText.set(k, tc.items.map(i => ({ s: norm(i.str), top: i.transform[5] + Math.abs(i.height || 0) })).filter(i => i.s)); } return pageText.get(k); };
  const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, page: await doc.getPageIndex(o.dest[0]), top: o.dest[3], items: await walk(o.items) })));
  const r = { pages: doc.numPages, mode: await doc.getPageMode(), tree: await walk(await doc.getOutline()) };
  // every entry: its heading's text on its page, starting at or below the destination's top (the needle of shared/pdf-bookmarks.js)
  const flat = []; (function f(L, lv) { L.forEach(t => { flat.push({ ...t, lv }); f(t.items, lv + 1); }); })(r.tree, 1);
  r.flat = flat; r.wrong = [];
  for (const t of flat) {
    const items = await text(t.page), joined = items.map(i => i.s).join(''), nd = norm(t.title).slice(0, 24);
    const st = []; let acc = 0; items.forEach(it => { st.push(acc); acc += it.s.length; });
    let i = joined.indexOf(nd), hit = null; while (i >= 0) { const k = st.indexOf(i); if (k >= 0) { hit = items[k]; break; } i = joined.indexOf(nd, i + 1); }
    if (!hit) r.wrong.push(`${t.title} (page ${t.page + 1}: not on the page at the start of a text item)`);
    else if (hit && hit.top > t.top + 0.5) r.wrong.push(`${t.title} (page ${t.page + 1}: heading top ${hit.top.toFixed(1)} above the destination ${t.top})`);
  }
  await doc.destroy(); return r;
}

for (const app of APPS) {
  const FILE = path.join(REPO, app === 'steel' ? 'apps/steel-bridge/index.html' : 'apps/ps-bridge/index.html');
  const { b, p, errs, blocked } = await openPage(FILE, { vw: 1400, vh: 1000, timeout: 120000 });
  const warns = []; p.on('console', m => { if (m.type() === 'warning') warns.push(m.text().slice(0, 200)); });
  try {
    await p.waitForSelector('#tabBar [data-otab="rpt"]', { timeout: 120000 });
    const ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
    await p.click('#tabBar [data-otab="rpt"]');
    if (app === 'steel') await p.click('#rp_build');
    await p.waitForSelector('.rp-doc .rp-step', { timeout: 300000 }); await p.waitForTimeout(500);
    // 1. the button, the help line; nothing loaded yet
    const s1 = await p.evaluate(() => ({ btn: !!document.querySelector('.rp-bar [data-pdfbm="go"]'), txt: (document.querySelector('.rp-bar [data-pdfbm="go"]') || {}).textContent,
      help: (document.querySelector('.rp-pdfbm') || {}).textContent || '', libs: !!window.pdfjsLib || !!window.PDFLib,
      tags: [...document.scripts].filter(s => /pdf\.min\.js|pdf-lib/.test(s.src)).length,
      secs: [...document.querySelector('.rp-doc').querySelectorAll('h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()),
      subs: [...document.querySelector('.rp-doc').querySelectorAll('h3.rp-h2')].length }));
    assert.ok(s1.btn && s1.txt === 'Add bookmarks to a saved PDF…', JSON.stringify(s1));
    assert.ok(/Print report.*Save as PDF.*Add bookmarks to a saved PDF/.test(s1.help), s1.help);
    assert.equal(s1.libs, false, 'pdf.js / pdf-lib not loaded before the button is used'); assert.equal(s1.tags, 0, 'no library script tag before use');
    ok(`${app}: button and help line in the Report bar; ${s1.secs.length} sections, ${s1.subs} subsections; libraries not loaded at start-up`);
    // 2. print, page.pdf()
    await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await p.click('[data-rpact="print"]'); await p.waitForFunction(() => window.__printed > 0, null, { timeout: 120000 });
    await p.emulateMedia({ media: 'print' });
    const pdf = await p.pdf({ format: 'Letter', preferCSSPageSize: true });
    await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    const plain = await readOutline(pdf);
    assert.equal(plain.tree.length, 0, 'the printed PDF has no outline');
    if (KEEP) fs.writeFileSync(path.join(KEEP, `${app}-report.pdf`), pdf);
    ok(`${app}: printed ${plain.pages} pages (page.pdf), no outline`);
    // 3. the button's file input
    const name = `${app}-report.pdf`;
    await p.setInputFiles('[data-pdfbm="file"]', { name, mimeType: 'application/pdf', buffer: pdf });
    await p.waitForSelector('.rp-pdfbm a[data-pdfbm="save"], .rp-pdfbm-st.err', { timeout: 300000 });
    const s3 = await p.evaluate(() => ({ st: document.querySelector('.rp-pdfbm-st').textContent, err: document.querySelector('.rp-pdfbm-st').classList.contains('err'), res: JSON.parse(document.querySelector('.rp-pdfbm').dataset.result || '{}'),
      dl: (document.querySelector('a[data-pdfbm="save"]') || {}).download, tags: [...document.scripts].filter(s => /pdf\.min\.js|pdf-lib|pdf\.worker/.test(s.src)).map(s => s.src.replace(/^https:\/\//, '')) }));
    assert.ok(!s3.err, s3.st); assert.equal(s3.dl, `${app}-report-bookmarked.pdf`); assert.equal(s3.res.unplaced, 0, s3.st);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('a[data-pdfbm="save"]')]);
    assert.equal(dl.suggestedFilename(), `${app}-report-bookmarked.pdf`);
    const out = fs.readFileSync(await dl.path());
    if (KEEP) fs.writeFileSync(path.join(KEEP, `${app}-report-bookmarked.pdf`), out);
    const o = await readOutline(out);
    assert.equal(o.mode, 'UseOutlines'); assert.equal(o.pages, plain.pages, 'same page count');
    assert.deepEqual(o.tree.map(t => t.title), s1.secs, 'top-level bookmarks = the report\'s § sections');
    assert.equal(o.tree.reduce((s, t) => s + t.items.length, 0), s1.subs, 'every subsection under its section');
    assert.deepEqual(o.wrong, [], 'page targets');
    ok(`${app}: ${s3.st.split('.')[0]}; pdf.js on the ${s3.res.worker} (file://; scripts injected on use: ${s3.tags.join(', ')}); outline ${o.tree.length} sections / ${o.flat.length} entries, PageMode UseOutlines, every target page holds its heading; saved as ${dl.suggestedFilename()}`);
    // 4. worker refused (file://): a drop of the same PDF on the report
    await p.evaluate(() => { window.__W = window.Worker; window.Worker = function () { throw new Error('worker refused (test)'); }; document.querySelector('.rp-pdfbm a[data-pdfbm="save"]').remove(); });
    await p.evaluate(async b64 => { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const dt = new DataTransfer(); dt.items.add(new File([u8], 'dropped.pdf', { type: 'application/pdf' }));
      const t = document.querySelector('.rp-doc'); t.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); t.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, pdf.toString('base64'));
    await p.waitForSelector('.rp-pdfbm a[data-pdfbm="save"], .rp-pdfbm-st.err', { timeout: 300000 });
    const s4 = await p.evaluate(() => ({ st: document.querySelector('.rp-pdfbm-st').textContent, err: document.querySelector('.rp-pdfbm-st').classList.contains('err'), res: JSON.parse(document.querySelector('.rp-pdfbm').dataset.result || '{}'),
      dl: (document.querySelector('a[data-pdfbm="save"]') || {}).download, fake: !!window.pdfjsWorker }));
    assert.ok(!s4.err, s4.st); assert.equal(s4.res.worker, 'main thread'); assert.ok(s4.fake, 'pdf.worker.min.js loaded as a classic script (window.pdfjsWorker)');
    assert.equal(s4.dl, 'dropped-bookmarked.pdf'); assert.equal(s4.res.n, s3.res.n); assert.equal(s4.res.unplaced, 0);
    const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('a[data-pdfbm="save"]')]);
    const o2 = await readOutline(fs.readFileSync(await dl2.path()));
    assert.deepEqual(o2.flat.map(t => [t.title, t.page]), o.flat.map(t => [t.title, t.page]), 'same outline on the main-thread fake worker');
    ok(`${app}: worker refused (file://) → pdf.js main-thread fake worker; the dropped PDF gives the same ${o2.flat.length} bookmarks (${dl2.suggestedFilename()})`);
    const ls1 = await p.evaluate(() => Object.keys(localStorage).sort());
    assert.deepEqual(ls1.filter(k => !ls0.includes(k) && /pdf|bookmark/i.test(k)), [], 'no localStorage key of the tool');
    assert.deepEqual(errs, [], 'console errors');
    ok(`${app}: 0 console errors; no localStorage key written by the tool${blocked.size ? `; blocked requests: ${[...blocked].join(', ')}` : ''}; warnings: ${[...new Set(warns.filter(w => /pdf|worker/i.test(w)))].join(' | ') || 'none'}`);
  } finally { await b.close(); }
}
console.log(`\n${n} checks passed`);
