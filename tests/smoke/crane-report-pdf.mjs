#!/usr/bin/env node
// Crane Pick Analyzer (apps/crane-pick): "Save PDF" on the Report tab (CPPDF, 2026-12-08; shared/report-pdf.js as Steel / PS Bridge PDFX).
// Headless Chromium, file://, the CDN libraries served from tests/libs (tests/lib.mjs), the project of tests/smoke/crane-drawings.mjs.
//   1. the project; 2. "Save PDF" after Print report, no PDF library loaded before use; 3. the PDF: outline = the report's § sections in
//   order with every subsection under its section, each bookmark's page holds its title; no new localStorage key; 0 console errors.
//   node tests/smoke/crane-report-pdf.mjs
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');
const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}.§]+/gu, '');

const SHOTS = process.env.SHOTS;
const FILE = path.join(REPO, 'apps/crane-pick/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs ${b} (tol ${tol})`);
const raw = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/smoke/crane-fake-wheeled.json'), 'utf8'));
raw.app_inputs = Object.assign({}, raw.app_inputs, { ph4: { carrierLb: 40000, carrierCg: 0, upperLb: 30000, upperCg: 0, boomLb: 6000, cwRad: 10 } });
const FW = path.join(process.env.TMPDIR || '/tmp', 'crane-fake-wheeled-ph4.json'); fs.writeFileSync(FW, JSON.stringify(raw));
const { b, p, errs } = await openPage(FILE, { vw: 1280, vh: 900, ls: { 'crane.ui': '{"base":"none","itab":"cranes","dwg":{"aerial":false}}' } });
const shot = async nm => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, nm + '.png') }); } };
const rowsOf = sel => p.$$eval(sel + ' tbody tr', r => r.map(x => [...x.querySelectorAll('td')].map(t => t.innerText.trim())));
try {
  await p.waitForSelector('[data-sp=chip]'); await p.waitForTimeout(300);
  await p.setInputFiles('#crFiles', [FW]); await p.waitForFunction(() => /1 crane loaded/.test(document.querySelector('#crStatus').textContent));
  await p.click('[data-ca=add]'); await p.waitForTimeout(200);
  await p.evaluate(() => { const K = CranePickCranes, M = CranePickModel, c = CranePickApp.P.cranes[0], g = K.groups(c.def).find(g => Object.values(g.configs).some(x => x.id === 'or-full-360')).key;
    CranePickApp.update(P => {
      P.title = Object.assign({}, P.title, { name: 'SMOKE LIFT PLAN', number: 'S-7', by: 'ABC', checker: 'DEF' });
      P.setups.push(M.normSetup({ id: 'u0', name: 'Crane A', craneId: c.id, x: 500, y: 2000, heading: 0, group: g, boom: 60, pad: 100, ground: { mat: { type: 'timber', B: 4, L: 4, t: 12, Fb: 1200, Fv: 150, E: 1.2e6 }, qa: 4000 } }));
      [1000, 1100].forEach((x, i) => P.setups.push(M.normSetup({ id: 'u' + (i + 1), name: 'Crane ' + (i + 1), craneId: c.id, x, y: 2000, heading: 0, group: g, boom: 80, pad: 100 })));
      P.picks.push(M.normPick({ id: 'k1', name: 'Pick 1', setupId: 'u0', pick: { x: 500, y: 2030 }, set: { x: 500, y: 2020 }, load: 20000, rigging: 1000, hook: 1000, ded: 0, swing: 'short' }));
      P.tandems.push(M.normTandem({ id: 't1', name: 'Tandem 1', type: 'tandem', slots: ['u1', 'u2'], girder: { L: 60, W: 40000, cg: 28, H: 6 },
        hooks: [{ s: 10, rig: 1000, hook: 1000, rigH: 10, blk: 4 }, { s: 50, rig: 1000, hook: 1000, rigH: 10, blk: 4 }], pick: { x: 1050, y: 1980, h: 90, z: 105 }, set: { x: 1050, y: 2000, h: 90, z: 120 } }));
      P.routes.push(M.normRoute({ id: 'r1', name: 'Route 1', pts: [{ x: 900, y: 1700 }, { x: 1050, y: 1700 }, { x: 1050, y: 1990 }], rad: [null, 80, null], tandemId: 't1',
        veh: { type: 'semi', L1: 20, e: 1, L2: 40, Wtr: 20000, xt: 8, Wtl: 15000, xtl: 25, nS: 1, nD: 2, nR: 3, tS: 2, tD: 4, tR: 4 }, load: { r: 2, h: 6, B: 8 } }));
      P.items.push(M.normItem({ type: 'power', name: 'OH 115 kV', kv: 115, pts: [{ x: 470, y: 2050 }, { x: 560, y: 2045 }] }));
    }, 'setups'); });
  ok('a project: one single pick with ground and a mat, one tandem girder lift, one trucking route, a power line');

  // 2. the Report tab: "Save PDF" after Print report; no PDF library before use
  const ls0 = await p.evaluate(() => Object.keys(localStorage).sort().join(','));
  await p.click('#tabBar [data-otab=rpt]'); await p.waitForSelector('[data-rpdf="go"]', { timeout: 60000 }); await p.waitForTimeout(500);
  const s1 = await p.evaluate(() => { const pr = document.querySelector('[data-rpact="print"]'), go = document.querySelector('[data-rpdf="go"]');
    return { go: go && go.textContent, afterPrint: !!pr && pr.nextElementSibling === go, libs: !!(window.jspdf || window.svg2pdf), tags: [...document.scripts].filter(s => /jspdf|svg2pdf|mathjax|report-pdf-fonts/.test(s.src)).length,
      secs: [...document.querySelectorAll('.rp-doc h2.rp-h1')].map(h => h.textContent.replace(/\s+/g, ' ').trim()), subs: document.querySelectorAll('.rp-doc h3.rp-h2').length }; });
  assert.ok(s1.go === 'Save PDF' && s1.afterPrint && !s1.libs && s1.tags === 0 && s1.secs.length > 5, JSON.stringify(s1));
  ok(`"Save PDF" after Print report; ${s1.secs.length} sections, ${s1.subs} subsections; no PDF library loaded before use`);

  // 3. the PDF: file name, outline = the § sections and their subsections, each bookmark's page holds its title
  const dlP = p.waitForEvent('download', { timeout: 900000 });
  await p.click('[data-rpdf="go"]');
  const dl = await Promise.race([dlP, p.waitForSelector('.rp-pdfx.err', { timeout: 900000 }).then(async () => { throw new Error(await p.textContent('.rp-pdfx')); })]);
  const res = await p.evaluate(() => JSON.parse(document.querySelector('.rp-pdfx').dataset.result || '{}'));
  const bytes = fs.readFileSync(await dl.path());
  assert.match(dl.suggestedFilename(), /^SMOKE.LIFT.PLAN-report\.pdf$/); assert.equal(dl.suggestedFilename(), res.name);
  assert.equal(res.eqErrors, 0);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
  const walk = async L => Promise.all((L || []).map(async o => ({ title: o.title, page: await doc.getPageIndex(o.dest[0]), items: await walk(o.items) })));
  const tree = await walk(await doc.getOutline());
  assert.equal(await doc.getPageMode(), 'UseOutlines');
  assert.deepEqual(tree.map(t => norm(t.title)), s1.secs.map(norm));
  assert.equal(tree.reduce((s, t) => s + t.items.length, 0), s1.subs);
  const wrong = [];
  for (const t of tree.flatMap(t => [t, ...t.items])) { const tc = await (await doc.getPage(t.page + 1)).getTextContent(); if (!norm(tc.items.map(i => i.str).join(' ')).includes(norm(t.title).slice(0, 24))) wrong.push(`${t.title} -> page ${t.page + 1}`); }
  assert.deepEqual(wrong, []);
  const ls1 = await p.evaluate(() => Object.keys(localStorage).sort().join(','));
  assert.equal(ls1, ls0, 'no new localStorage key');
  assert.deepEqual(errs, []);
  ok(`PDF ${dl.suggestedFilename()}: ${res.pages} pages, ${res.equations} equations (${res.eqErrors} not set); outline = the ${tree.length} § sections with their ${s1.subs} subsections; each bookmark's page holds its title; no new key; 0 console errors`);
  console.log(`crane-report-pdf: ${n} checks passed`);
} catch (e) { console.error(e); console.error('console errors:', errs); process.exitCode = 1; } finally { await b.close(); }
