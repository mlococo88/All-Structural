#!/usr/bin/env node
// index.html (MIDAS MCT generator), 2026-12-08 overnight run: IXFNC, IXROL, IXPDF (display only; no computed result changes).
//   IXFNC: Steel Calc zones: Fnc / Mnc / Mn and Vn worked ("Show the work" on the zone card; Report §4 "Steel zones: flexural and
//          shear resistance worked"). The zone values are the check cases of fixlog/index.md (claude/aashto10-index-fyr, #347),
//          pinned here: they must not move.
//   IXROL: a zone whose plates match a rolled shape but has no "Rolled shape" setting shows the hint (card and Report); not when the
//          box was set either way.
//   IXPDF: "Save PDF" right after Print report on the Report step; the PDF's outline = the report's § sections (with --pdf; slow).
// Seeds the model, the zones and synthetic MIDAS rows as tests/smoke/index-report.mjs does (its open()).
//   node tests/smoke/index-fnc.mjs [--file index.html] [--pdf]
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { CASES, open, step, subTab } from './index-report.mjs';
import { REPO } from '../lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FILE = path.resolve(arg('file', path.join(REPO, 'index.html'))), PDF = process.argv.includes('--pdf');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const Z = (id, x0, x1, o) => ({ id, startX: x0, endX: x1, type: 'quickcalc', MnPos: 0, MnNeg: 0, Vn: 0, Fy: 50, ZxPos: 0, ZxNeg: 0, Aw: 0, SxPos: 0, SxNeg: 0, aremaComps: null, outToOut: 42, ...o });
// fixlog/index.md #347 check cases 1, 3 (welded) and 4 (welded); a W36X150 (rolled-shape table) with no rolled field; the same with rolled: false
const W = { d: 35.9, bf: 12, tf: 0.94, tw: 0.625 };   // W36X150 as in the page's ROLLED_SHAPES
CASES.fnc = { ...CASES.lfr, zones: [
  Z('c1', 0, 20, { d: 68, tw: 0.4375, bfTop: 16, tfTop: 1, bfBot: 16, tfBot: 1, Lb: 20 }),
  Z('c3', 20, 40, { d: 36, tw: 0.6, bfTop: 12, tfTop: 1, bfBot: 12, tfBot: 1, Lb: 12 }),
  Z('c4', 40, 60, { d: 36, tw: 0.6, bfTop: 16, tfTop: 0.8, bfBot: 16, tfBot: 0.8, Lb: 0 }),
  Z('w1', 60, 80, { d: W.d, tw: W.tw, bfTop: W.bf, tfTop: W.tf, bfBot: W.bf, tfBot: W.tf, Lb: 10 }),
  Z('w2', 80, 100, { d: W.d, tw: W.tw, bfTop: W.bf, tfTop: W.tf, bfBot: W.bf, tfBot: W.tf, Lb: 10, rolled: false }),
] };
const t0 = Date.now();
const o = await open(FILE, 'fnc'); const p = o.p;
try {
  // 1. the page's own functions: pinned values, and the worked lines end on the value the rating uses
  const R = await p.evaluate(() => { const zs = JSON.parse(localStorage.getItem('mct_cap_zones_v1'));
    return zs.map(z => { const c = steelZoneCaps(z); return { id: z.id, MnPos: c.MnPos, MnNeg: c.MnNeg, Vn: c.Vn, b: c.basis, hint: capRolledMatch(z) }; }); });
  const by = Object.fromEntries(R.map(r => [r.id, r]));
  assert.equal(by.c1.MnPos, 4464.8); assert.equal(by.c3.MnPos, 2168.7); assert.equal(by.c4.MnPos, 2537.7);
  ok(`Mn⁺ unchanged (fixlog #347 check cases): case 1 ${by.c1.MnPos}, case 3 ${by.c3.MnPos}, case 4 ${by.c4.MnPos} ft·k`);
  for (const r of R) for (const [k, L] of [['MnPos', r.b.posW], ['MnNeg', r.b.negW]]) {
    assert.ok(Array.isArray(L) && L.length >= 4, r.id + ' ' + k + ' worked');
    assert.ok(L[L.length - 1].endsWith('= ' + r[k].toFixed(1) + ' ft·k'), r.id + ' ' + k + ': ' + L[L.length - 1]); }
  for (const r of R) assert.ok(r.b.vW.endsWith('Vn = ' + r.Vn.toFixed(1) + ' kip as used'), r.id + ' Vn: ' + r.b.vW);
  ok('every zone: the worked Mn⁺ / Mn⁻ lines end on the Mn the rating uses; the worked Vn on Vn');
  const has = (L, s) => assert.ok(L.some(l => l.includes(s)), 'missing "' + s + '" in\n' + L.join('\n'));
  has(by.c1.b.posW, 'LTB (6.10.8.2.3a)'); has(by.c1.b.posW, '= 39.26 ksi'); has(by.c1.b.posW, 'Lr = 433.32 in');
  has(by.c3.b.posW, 'LTB (A6.3.3.1)'); has(by.c3.b.posW, '1 − 25.00×'); has(by.c3.b.posW, '= 2168.7 ft·k');
  has(by.c4.b.posW, 'λrf = 0.95·√(E·kc/FL) = 0.95×√(29000×0.528/35.00) = 19.88');   // kc = 0.52842 unrounded (the fixlog's 19.87 used kc = 0.528)
  ok('hand values of the check cases are in the worked lines (case 1 Fnc 39.26 ksi, Lr 433.32 in; case 3 Fyr 25 ksi; case 4 λrf 19.88)');
  assert.equal(by.w1.hint, 'W36X150'); assert.equal(by.w2.hint, null); assert.equal(by.c1.hint, null);
  ok('rolled-shape hint: W36X150 plates with no setting → hint; rolled: false → none; plate girder → none');
  const ls0 = await p.evaluate(() => JSON.stringify([localStorage.getItem('mct_cfg_v3'), localStorage.getItem('mct_cap_zones_v1')]));
  // 2. zone cards
  await step(p, 'AASHTO Rating'); await subTab(p, 'Inputs & Setup');
  const card = await p.evaluate(() => { document.querySelectorAll('details[data-ixfnc]').forEach(d => { d.open = true; });
    return { det: document.querySelectorAll('details[data-ixfnc]').length, rol: [...document.querySelectorAll('[data-ixrol]')].map(e => e.textContent),
      txt: [...document.querySelectorAll('details[data-ixfnc]')].map(d => d.innerText).join('\n') }; });
  assert.equal(card.det, 5, 'Show the work on each Steel Calc card'); assert.equal(card.rol.length, 1); assert.ok(/W36X150/.test(card.rol[0]));
  assert.ok(card.txt.includes('= 39.26 ksi') && card.txt.includes('= 4464.8 ft·k'));
  ok(`zone cards: ${card.det} "Show the work" boxes with the worked lines; 1 rolled-shape hint (W36X150)`);
  // 3. Report §4
  await step(p, 'Report'); await p.waitForTimeout(2500);
  const rep = await p.evaluate(() => { const M = window.IDRP.model, s = M.sections.find(x => x.title === 'Capacity zones'), sub = s && s.subs.find(q => /^Steel zones/.test(q.title));
    const pr = document.querySelector('[data-rpact="print"]'), go = document.querySelector('[data-rpdf="go"]');
    return { sub: sub ? sub.items.map(i => i.text).join('\n') : '', go: go && go.textContent, after: !!pr && pr.nextElementSibling === go,
      libs: !!(window.jspdf || window.svg2pdf || (window.MathJax && window.MathJax.tex2svg)), doc: [...document.querySelectorAll('.rp-doc h3.rp-h2')].map(h => h.textContent).join('\n'),
      secs: [...document.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()) }; });
  assert.ok(rep.sub.includes('Zone 1 (Steel Calc, x = 0.00 to 20.00 ft): M_n+ = 4464.8 kip-ft'), rep.sub.slice(0, 400));
  assert.ok(rep.sub.includes('= 39.26 ksi') && rep.sub.includes('W36X150'));
  assert.ok(rep.doc.includes('Steel zones: flexural and shear resistance worked'));
  ok('Report §4: "Steel zones: flexural and shear resistance worked" with each zone\'s lines and the rolled-shape hint');
  assert.equal(rep.go, 'Save PDF'); assert.ok(rep.after, 'Save PDF right after Print report'); assert.equal(rep.libs, false, 'no PDF library before use');
  ok(`"Save PDF" right after Print report; no PDF library loaded at start-up; ${rep.secs.length} § sections`);
  if (PDF) {
    const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
    const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
    pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
    const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');
    const dlP = p.waitForEvent('download', { timeout: 1800000 });
    await p.click('[data-rpdf="go"]');
    const dl = await Promise.race([dlP, p.waitForSelector('.rp-pdfx.err', { timeout: 1800000 }).then(async () => { throw new Error(await p.textContent('.rp-pdfx')); })]);
    assert.equal(dl.suggestedFilename(), 'Three Span-report.pdf');
    const bytes = fs.readFileSync(await dl.path());
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
    assert.equal(await doc.getPageMode(), 'UseOutlines');
    const top = (await doc.getOutline()).map(t => norm(t.title));
    assert.deepEqual(top, rep.secs.map(norm), 'outline top level = the § sections');
    let all = ''; for (let k = 0; k < doc.numPages; k++) { const tc = await (await doc.getPage(k + 1)).getTextContent(); all += tc.items.map(i => i.str).join(' '); }
    assert.ok(norm(all).includes(norm('Steel zones: flexural and shear resistance worked')));
    ok(`PDF ${dl.suggestedFilename()}: ${doc.numPages} pages, ${(bytes.length / 1048576).toFixed(2)} MB; outline = the ${top.length} § sections; §4 worked lines in its text`);
    await doc.destroy();
  }
  const ls1 = await p.evaluate(() => JSON.stringify([localStorage.getItem('mct_cfg_v3'), localStorage.getItem('mct_cap_zones_v1')]));
  assert.equal(ls1, ls0, 'cfg and zones in storage unchanged by viewing the cards, the Report (and the PDF)');
  assert.deepEqual(o.errs, [], 'console errors');
  ok(`saved model and zones unchanged; 0 console errors; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} finally { await o.b.close(); }
console.log(`\n${n} checks passed`);
