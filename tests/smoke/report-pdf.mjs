#!/usr/bin/env node
// "Save PDF (preview)" on the Steel Bridge Report tab (shared/report-pdf.js, PDFX 2026-11-30, PROTOTYPE): the app writes the report PDF
// itself. Headless Chromium, the page opened from file://, the CDN libraries served from tests/libs (tests/lib.mjs), the built-in project:
//   1. the report built: the button right after Print report; jsPDF, svg2pdf and MathJax NOT loaded yet (no script tag, no global);
//   2. cdnjs and jsDelivr refused (as a blocked network): the click shows a red message inside the sticky bar, in view while the report is
//      scrolled to section 9, naming the sites; nothing is downloaded;
//   3. the network back: the click writes the PDF: progress shown in the bar, the download "<project>-report.pdf", a "Save …" link;
//   4. the file read with pdf.js (Node): PageMode UseOutlines; the outline's top level = the report's § sections (h2.rp-h1, in order),
//      every subsection under its section; each bookmark's page holds its title; the Contents page lists every section with the page
//      its bookmark goes to; links to places in the document (the Contents and "see §"); the embedded fonts (no standard font);
//   5. text: every number of the report shown (SharedReport.text of the model the viewer mounted: steps, tables, notes, values; and
//      the text of its figures' SVG, legends and captions) is in the PDF's text; every section title is;
//   0 console errors, no localStorage key written by the tool.
//   node tests/smoke/report-pdf.mjs [--keep <dir>]   (--keep: the PDF saved there)
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KEEP = arg('--keep'); if (KEEP) fs.mkdirSync(KEEP, { recursive: true });
const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
const nums = s => (String(s).normalize('NFKC').replace(/−/g, '-').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => x.replace(/,/g, ''));
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };

const t0 = Date.now();
const { b, p, errs, blocked } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1400, vh: 900, timeout: 180000, ls: { ...SBD_SEED } });
try {
  await p.waitForSelector('#tabBar [data-otab="rpt"]', { timeout: 180000 });
  const ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
  await p.evaluate(() => { const m0 = SharedReport.mount; SharedReport.mount = (h, M, o) => { window.__M = M; return m0(h, M, o); }; });   // the model shown (the text check below)
  await p.click('#tabBar [data-otab="rpt"]'); await p.click('#rp_build');
  await p.waitForSelector('.rp-doc .rp-step', { timeout: 600000 }); await p.waitForTimeout(500);
  // 1.
  const s1 = await p.evaluate(() => { const pr = document.querySelector('[data-rpact="print"]'), go = document.querySelector('[data-rpdf="go"]');
    return { go: go && go.textContent, after: !!pr && pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf || (window.MathJax && window.MathJax.tex2svg)),
      tags: [...document.scripts].filter(s => /jspdf|svg2pdf|mathjax|report-pdf-fonts/.test(s.src)).length,
      secs: [...document.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('.rp-doc h3.rp-h2').length,
      name: JSON.parse(localStorage.getItem('sbd2.project.current')).project.name,
      // the report's text as the viewer has it (SharedReport.text of the model shown: every step, table, note, value) and the figures' own text
      screen: SharedReport.text(SharedReport.build(window.__M)) + '\n' + window.__M.sections.flatMap(S => S.subs.flatMap(q => q.items.filter(it => it.type === 'figure'))).map(it => {
        const d = document.createElement('div'); d.innerHTML = it.svg || ''; return [...d.querySelectorAll('text, .va-leg, .vk-cap')].map(x => x.textContent).join('\n'); }).join('\n') }; });
  assert.equal(s1.go, 'Save PDF (preview)'); assert.ok(s1.after, 'the button right after Print report');
  assert.equal(s1.libs, false, 'no library before use'); assert.equal(s1.tags, 0, 'no library script tag before use');
  ok(`button "Save PDF (preview)" after Print report; ${s1.secs.length} sections, ${s1.subs} subsections; jsPDF / svg2pdf / MathJax / fonts not loaded at start-up`);
  // 2. the CDNs refused
  const refuse = r => r.abort();
  await p.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/(jspdf|svg2pdf)|cdn\.jsdelivr\.net\/npm\/(jspdf|svg2pdf)/, refuse);
  await p.evaluate(() => document.querySelectorAll('.rp-doc h2.rp-h1')[8].scrollIntoView());
  await p.click('[data-rpdf="go"]');
  await p.waitForSelector('.rp-pdfx.err', { timeout: 120000 });
  const s2 = await p.evaluate(() => { const l = document.querySelector('.rp-pdfx'), r = l.getBoundingClientRect(); return { t: l.textContent, inView: r.top >= 0 && r.bottom <= innerHeight && r.height > 0, inBar: !!l.closest('.rp-bar'), color: getComputedStyle(l).color }; });
  assert.ok(s2.inView && s2.inBar, JSON.stringify(s2)); assert.ok(/PDF not written/.test(s2.t) && /cdnjs\.cloudflare\.com/.test(s2.t), s2.t);
  assert.equal(s2.color, 'rgb(153, 27, 27)', 'red message');
  ok(`CDNs refused: red message in the sticky bar, in view with the report scrolled to §9: "${s2.t.slice(0, 120)}…"`);
  await p.unroute(/cdnjs\.cloudflare\.com\/ajax\/libs\/(jspdf|svg2pdf)|cdn\.jsdelivr\.net\/npm\/(jspdf|svg2pdf)/, refuse);
  // 3. the PDF
  const t1 = Date.now(); let seen = '';
  const dlP = p.waitForEvent('download', { timeout: 1800000 });
  await p.click('[data-rpdf="go"]');
  await p.waitForFunction(() => /Setting the equations|Writing page/.test(document.querySelector('.rp-pdfx').textContent), null, { timeout: 300000 });
  seen = await p.evaluate(() => { const l = document.querySelector('.rp-pdfx'), r = l.getBoundingClientRect(); return `${l.textContent.slice(0, 80)} (in view: ${r.top >= 0 && r.bottom <= innerHeight})`; });
  const dl = await Promise.race([dlP, p.waitForSelector('.rp-pdfx.err', { timeout: 1800000 }).then(async () => { throw new Error(await p.textContent('.rp-pdfx')); })]);
  const want = `${s1.name}-report.pdf`;
  assert.equal(dl.suggestedFilename(), want);
  const bytes = fs.readFileSync(await dl.path()); if (KEEP) fs.writeFileSync(path.join(KEEP, want), bytes);
  const res = await p.evaluate(() => ({ t: document.querySelector('.rp-pdfx').textContent, r: JSON.parse(document.querySelector('.rp-pdfx').dataset.result || '{}'), link: (document.querySelector('a[data-rpdf="save"]') || {}).download }));
  assert.equal(res.link, want);
  ok(`PDF written in ${((Date.now() - t1) / 1000).toFixed(0)} s: ${res.r.pages} pages, ${(bytes.length / 1048576).toFixed(2)} MB, ${res.r.equations} equations (${res.r.eqErrors} not set), ${res.r.warnings} warning(s); progress "${seen}"; download ${dl.suggestedFilename()}`);
  // 4. outline, contents, links, fonts
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
  assert.equal(doc.numPages, res.r.pages); assert.equal(await doc.getPageMode(), 'UseOutlines');
  const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, page: await doc.getPageIndex(o.dest[0]), top: o.dest[3], items: await walk(o.items) })));
  const tree = await walk(await doc.getOutline());
  assert.deepEqual(tree.map(t => norm(t.title)), s1.secs.map(norm), 'top level = the § sections');
  assert.equal(tree.reduce((s, t) => s + t.items.length, 0), s1.subs, 'every subsection under its section');
  const pageText = []; const textOf = async k => { if (pageText[k] == null) { const tc = await (await doc.getPage(k + 1)).getTextContent(); pageText[k] = tc.items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join(''); } return pageText[k]; };
  const wrong = [];
  for (const t of tree.flatMap(t => [t, ...t.items])) if (!norm(await textOf(t.page)).includes(norm(t.title).slice(0, 24))) wrong.push(`${t.title} → page ${t.page + 1}`);
  assert.deepEqual(wrong, [], 'each bookmark page holds its title');
  const tocItems = []; for (let k = 1; k < 6; k++) (await (await doc.getPage(k + 1)).getTextContent()).items.forEach(i => { const v = norm(i.str); if (v) tocItems.push(v); });
  const tocMiss = tree.filter(t => { const i = tocItems.findIndex(v => v.startsWith(norm(t.title).slice(0, 20))); if (i < 0) return true;
    const j = tocItems.findIndex((v, k) => k > i && /^\d+$/.test(v)); return j < 0 || +tocItems[j] !== t.page + 1; });   // the entry, then its page number
  assert.deepEqual(tocMiss.map(t => t.title), [], 'the Contents gives each section its bookmark\'s page');
  let nLinks = 0; for (let k = 0; k < doc.numPages; k++) nLinks += (await (await doc.getPage(k + 1)).getAnnotations()).filter(a => a.subtype === 'Link' && a.dest).length;
  const fonts = new Set([...bytes.toString('latin1').matchAll(/\/BaseFont\s*\/([A-Za-z0-9+-]+)/g)].map(m => m[1].replace(/^[A-Z]{6}\+/, '')));
  assert.ok(nLinks > tree.length, `${nLinks} internal links`);
  assert.ok(fonts.size > 0 && [...fonts].every(f => /^ASReport/.test(f)), [...fonts].join(', '));
  ok(`outline ${tree.length} sections / ${tree.reduce((s, t) => s + 1 + t.items.length, 0)} entries, PageMode UseOutlines, each bookmark's page holds its title; Contents page numbers = bookmark pages; ${nLinks} internal links; fonts ${[...fonts].join(', ')}`);
  // 5. text
  let all = ''; for (let k = 0; k < doc.numPages; k++) all += '\n' + await textOf(k);
  const have = new Set(nums(all)), need = new Set(nums(s1.screen)), missing = [...need].filter(x => !have.has(x));
  assert.deepEqual(missing, [], 'numbers of the report on screen missing from the PDF text');
  const lostSec = s1.secs.filter(s => !norm(all).includes(norm(s)));
  assert.deepEqual(lostSec, []);
  ok(`text: all ${need.size} distinct numbers of the report (its text and its figures' labels) are in the PDF's text; every section title`);
  await doc.destroy();
  const ls1 = await p.evaluate(() => Object.keys(localStorage).sort());
  assert.deepEqual(ls1.filter(k => !ls0.includes(k) && /pdf|report/i.test(k)), [], 'no localStorage key of the tool');
  assert.deepEqual(errs.filter(e => !/net::ERR_FAILED|Failed to load resource/.test(e)), [], 'console errors');
  ok(`0 console errors (the refused CDN loads of step 2 aside); no localStorage key${blocked.size ? `; blocked requests: ${[...blocked].join(', ')}` : ''}; ${((Date.now() - t0) / 1000).toFixed(0)} s in all`);
} finally { await b.close(); }
console.log(`\n${n} checks passed`);
