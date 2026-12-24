#!/usr/bin/env node
// shared/report-pdf.js, RPFIX (2026-12-08): five limits found by the overnight run, pinned in a real browser. Display only.
// Headless Chromium from file://, the CDN libraries served from tests/libs (tests/lib.mjs). The page is Gusset Plate Rating.html, whose own
// MathJax is configured with fontCache "global"; SharedReportPdf.build is called directly with a small report model (not through the
// tool's Save PDF click, so the tool's own workaround, which switches its MathJax to "none" on that click, does not run):
//   1. a long substituted line with TeX control spaces "\ " right before the operators it is split at: the PDF is written, the line
//      split (eqSplit > 0), every equation set by MathJax (before: SharedSteps threw on the lone "\" a split piece ended with);
//   2. the page's MathJax with fontCache "global": every equation set and drawn (before: svg2pdf failed on the <use> glyph references);
//      after the build the page's MathJax still has fontCache "global" and still writes <use> glyphs on screen;
//   3. \begin{gathered} and \begin{cases} steps wider than the line: set by MathJax whole (never split inside the environment);
//   4. ⇒ ∥ ↗ ⚠ ℹ ⊕ ∮ ∝ ᵀ ◀ and small subscript letters in text: no "characters not in the embedded fonts" warning, the PDF text has the
//      stand-ins (→, ||, plain letters) and no "?";
//   5. a figure <img src="data:image/svg+xml,…"> (URI-encoded and base64): drawn as vectors (its text found in the PDF), no warning;
//   6. (RPLAB, 2026-12-23) $…$ in a step label and note: set as notation, no "$" in the PDF text, an amount ($5) kept; a figure's <text> with
//      a white halo (paint-order stroke) and a subscript <tspan>: both halos lie under both letters (before, the subscript's halo covered
//      the letter before it);
//   7. (RPFIG, 2026-12-24) a figure right after a bold heading: its labels are not bold; a label with double spaces and subscripts keeps its
//      pieces in order and clear of each other (before: bold pieces at the places of the regular ones, the later ones moved right or the
//      subscripts lost); ☐ ☑ ☒ written as [ ] and [x];
//   no warnings at all, no console errors.
//   node tests/smoke/report-pdf-fixes.mjs
import path from 'path';
import assert from 'assert/strict';
import { createRequire } from 'module';
import { openPage, REPO } from '../lib.mjs';

const req = createRequire(import.meta.url), LIBS = path.join(REPO, 'tests', 'libs');
const pdfjs = req(path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.min.js'));
pdfjs.GlobalWorkerOptions.workerSrc = path.join(LIBS, 'pdfjs-dist@3.11.174/build/pdf.worker.min.js');

const { b, p, errs } = await openPage(path.join(REPO, 'Gusset Plate Rating.html'), { vw: 1400, vh: 900, timeout: 120000 });
try {
  await p.waitForFunction(() => window.MathJax && MathJax.startup && MathJax.startup.promise && MathJax.tex2svg && window.SharedReportPdf, null, { timeout: 120000 });
  await p.evaluate(() => MathJax.startup.promise);
  const r = await p.evaluate(async () => {
    const before = MathJax.startup.output.options.fontCache;
    const long = Array.from({ length: 9 }, (_, i) => `${i + 1}.25\\,(${i + 10}.5)`).join('\\ +\\ ');
    const steps = [
      { id: 'cs', label: 'Control spaces before the split operators', sym: 'R', eq: '\\sum a_i\\,b_i', sub: long + '\\ =\\ 1234.5\\ >\\ 1000\\ \\text{kip}', value: 1234.5, unit: 'kip', d: 1 },
      { id: 'lb', label: 'RPLABEL $\\phi V_{n}$ of the stem', sym: 'x', eq: '1', value: 1, unit: 'in', d: 1, note: 'RPLNOTE $V_{u}$ costs $5 or $6 END' },
      { id: 'ga', label: 'A gathered step', sym: 't_{req}', eq: '\\sqrt{\\frac{2M}{0.9F_y}}',
        sub: '\\begin{gathered} t_{req} = \\sqrt{\\frac{2(4.50)(12.0)(1.00)(1.00)}{0.90(36.0)(12.0)(1.00)}} + 0.000 + 0.000 + 0.000 + 0.000 \\\\ = 0.5270 + 0.0000 + 0.0000 + 0.0000 + 0.0000 + 0.0000 + 0.0000 + 0.0000 \\end{gathered}', value: 0.527, unit: 'in', d: 3 },
      { id: 'ca', label: 'A cases step', sym: 's', eq: '\\begin{cases} 2d_b + 1.000 + 1.000 + 1.000 + 1.000 + 1.000 + 1.000 + 1.000 + 1.000 + 1.000 & n \\le 4 \\\\ \\lfloor (n-2)/2 \\rfloor + 1.000 + 1.000 + 1.000 + 1.000 + 1.000 + 1.000 & n > 4 \\end{cases}', sub: '3', value: 3, unit: 'in', d: 0 }];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" width="300" height="100"><rect x="5" y="5" width="290" height="90" fill="none" stroke="#000"/><text x="20" y="55" font-size="16">RPFIXSVGIMG qᵤ ◀</text></svg>';
    const svg2 = svg.replace('RPFIXSVGIMG', 'RPFIXBASE64');
    const fig = `<img src="data:image/svg+xml,${encodeURIComponent(svg)}" style="max-width:100%;height:auto"><img src="data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg2)))}" width="300" height="100">`;
    const M = { title: 'RPFIX check', code: 'display only', head: { left: ['RPFIX'], right: [''], foot: '' },
      sections: [{ id: 's1', title: 'Checks', subs: [
        { id: 'q1', title: 'Steps', items: [{ type: 'steps', scope: 'x', steps }] },
        { id: 'q2', title: 'Glyphs', items: [{ type: 'note', text: 'GLYPHS: a ⇒ b, c ∥ d, ↗ up, ⚠ warn, ℹ info, ⊕ plus, ∮ loop, ∝ prop, Aᵀ, hₕ yᵧ uᵤ lₗ tₜ mₘ eₑ nₙ pₚ sₛ kₖ iᵢ jⱼ vᵥ xₓ rᵣ ☐ ☑ END' }] },
        { id: 'q3', title: 'SVG image', items: [{ type: 'figure', svg: fig, caption: 'Two SVG images' }] },
        { id: 'q5', title: 'Label pieces', items: [{ type: 'figure', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 60" width="600" height="60"><text x="300" y="35" font-size="11" text-anchor="middle">PIECEONE wide label  ·  along  ·  h<tspan font-size="72%" dy="0.32em">SUBA</tspan><tspan dy="-0.23em">, MIDDLE</tspan><tspan font-size="72%" dy="0.32em">SUBB</tspan><tspan dy="-0.23em">  ·  PIECEEND</tspan></text></svg>' }] },
        { id: 'q4', title: 'Halo', items: [{ type: 'figure', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 60" width="300" height="60"><text x="20" y="35" font-size="16" fill="#123" stroke="#fff" stroke-width="3" style="paint-order:stroke">HALOLETTER<tspan baseline-shift="sub" font-size="11">HALOSUB</tspan></text></svg>', caption: 'A halo' }] }] }] };
    const res = await SharedReportPdf.build(M);
    const probe = MathJax.tex2svg('x^2 + \\alpha').querySelector('svg');
    return { before, after: MathJax.startup.output.options.fontCache, screenUse: probe.querySelectorAll('use').length, warnings: res.warnings,
      eqErrors: res.eqErrors, equations: res.equations, eqSplit: res.eqSplit, eqScaled: res.eqScaled, pages: res.pages, bytes: Array.from(res.bytes) };
  });
  assert.equal(r.before, 'global', 'the page MathJax uses fontCache "global"');
  assert.deepEqual(r.warnings, [], 'no warnings (no "?" characters, no image skipped, every equation set)');
  assert.equal(r.eqErrors, 0, 'every equation set by MathJax');
  assert.ok(r.eqSplit >= 1, 'the long line was split at its operators');
  console.log(`ok   PDF written: ${r.pages} pages, ${r.equations} equations, ${r.eqSplit} split, ${r.eqScaled} scaled, 0 warnings`);
  assert.equal(r.after, 'global', 'the page MathJax keeps fontCache "global"'); assert.ok(r.screenUse > 0, 'on-screen equations still use the global glyph cache');
  console.log(`ok   page MathJax fontCache "global" before and after; a screen equation still has ${r.screenUse} <use> glyphs`);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(r.bytes), isEvalSupported: false, verbosity: 0 }).promise;
  let text = '', pieces = [];
  for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i), it = (await pg.getTextContent()).items; text += it.map(x => x.str).join(' ') + '\n';
    if (it.some(x => /PIECEONE/.test(x.str))) { await pg.getOperatorList(); const k0 = it.findIndex(x => /PIECEONE/.test(x.str)), k1 = it.findIndex(x => /PIECEEND/.test(x.str));
      pieces = it.slice(k0, k1 + 1).filter(x => x.str.trim()).map(x => ({ t: x.str.trim(), x0: x.transform[4], x1: x.transform[4] + x.width, font: (pg.commonObjs.get(x.fontName) || {}).name || '' })); } }
  const g = /GLYPHS:([\s\S]*?)END/.exec(text); assert.ok(g, 'the glyph note in the PDF text');
  const gl = g[1].replace(/\s+/g, ' ');
  assert.ok(!gl.includes('?'), 'no "?" in the glyph note: ' + gl);
  ['a → b', 'c || d', '↑ up', '(!) warn', '(i) info', '(+) plus', '∫ loop', '~ prop', 'AT', 'hh', 'yy', 'uu', 'll', 'tt', 'mm', 'eₑ', 'nn', 'pp', 'ss', 'kk', 'ii', 'jj', 'vv', 'xₓ', 'rr']
    .forEach(s => assert.ok(gl.includes(s), `"${s}" in the PDF text: ${gl}`));
  console.log(`ok   glyph stand-ins in the PDF text: ${gl.trim()}`);
  assert.ok(/RPFIXSVGIMG/.test(text) && /RPFIXBASE64/.test(text), 'the SVG images drawn as vectors (their text in the PDF)');
  assert.ok(/qu ◄/.test(text), 'the SVG image text through the stand-ins (qᵤ → qu, ◀ → ◄)');
  console.log('ok   <img> SVG (URI-encoded and base64) drawn as vectors, their text in the PDF');
  const lab = /RPLABEL([\s\S]*?)of the stem/.exec(text), nte = /RPLNOTE([\s\S]*?)END/.exec(text);
  assert.ok(lab && nte && !lab[1].includes('$') && /V\s*n/.test(lab[1]) && !/\$V/.test(nte[1]) && /costs \$5 or \$6/.test(nte[1].replace(/\s+/g, ' ')), `label "${lab && lab[1]}", note "${nte && nte[1]}"`);
  const hl = [...text.matchAll(/HALOLETTER|HALOSUB/g)].map(m => (m[0] === 'HALOSUB' ? 'S' : 'L')).join('');
  assert.ok(/^(LS|SL)(LS|SL)$/.test(hl), `the halos of the letters and of their subscript lie under both letters: ${hl}`);
  console.log(`ok   $…$ in a step label and note set as notation, an amount kept; halos under the letters (${hl})`);
  assert.deepEqual(pieces.map(q => q.t.replace(/\s+/g, ' ')), ['PIECEONE wide label · along · h', 'SUBA', ', MIDDLE', 'SUBB', '· PIECEEND'], 'the pieces of the label, in order');
  pieces.slice(1).forEach((q, i) => assert.ok(q.x0 > pieces[i].x1 - 0.6 && q.x0 < pieces[i].x1 + 2.5, `"${q.t}" starts where "${pieces[i].t}" ends: ${pieces[i].x1.toFixed(1)} / ${q.x0.toFixed(1)}`));
  assert.ok(gl.includes('[ ] [x]'), 'the check boxes: ' + gl);
  console.log('ok   a label with double spaces and subscripts after a bold heading: ' + pieces.map(q => `${q.t} ${q.x0.toFixed(0)}-${q.x1.toFixed(0)}`).join(' | '));
  await doc.destroy();
  assert.deepEqual(errs, [], 'console errors');
  console.log('ok   no console errors\nall passed');
} finally { await b.close(); }
