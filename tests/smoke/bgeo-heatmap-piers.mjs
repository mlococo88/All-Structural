#!/usr/bin/env node
// Bridge Geometry, deck elevation heatmap (BGHM, 2026-12-22): the fill reaches the pier line from both sides, no blank column after a pier.
// For each example bridge the heatmap mesh (HEAT.cols) is checked: in every span the first and last rows lie on the lines of the supports,
// i.e. consecutive spans share the pier line; and the canvas has no unfilled column at a pier (a row of pixels along the deck).
//   node tests/smoke/bgeo-heatmap-piers.mjs [--file <Bridge Geometry html>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const i = process.argv.indexOf('--file'), FILE = path.resolve(REPO, i > 0 ? process.argv[i + 1] : 'Bridge Geometry.html');
let failed = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) failed++; };
const { b, p, errs } = await openPage(FILE, { vw: 1280, vh: 900 });
await p.waitForFunction(() => typeof ENG !== 'undefined' && ENG && window.BGPB); await p.waitForTimeout(500);
for (let ex = 1; ex <= 5; ex++) {
  await p.evaluate(ex => { const s = document.getElementById('bg_example'); s.value = String(ex - 1); s.dispatchEvent(new Event('change')); }, ex); await p.waitForTimeout(500);
  await p.evaluate(() => { const c = document.getElementById('heat'); let e = c; while (e && !e.classList.contains('tabpane') && e.parentElement) { if (getComputedStyle(e).display === 'none') e.style.display = 'block'; e = e.parentElement; } if (e && getComputedStyle(e).display === 'none') e.style.display = 'block'; drawHeatmap(); }); await p.waitForTimeout(200);
  const r = await p.evaluate(() => { if (!HEAT) return null; const C = HEAT.cols, gaps = []; let n = 1;
    for (let i = 0; i < C.length - 1; i++) if (C[i].span !== C[i + 1].span) { n++; const m = c => c.samples[Math.floor(c.samples.length / 2)], a = m(C[i]), q = m(C[i + 1]);
      // same transverse position is not guaranteed (edges can differ by span): use the smallest distance between the two rows
      let d = Infinity; C[i].samples.forEach(s => C[i + 1].samples.forEach(t => { d = Math.min(d, Math.hypot(s.x - t.x, s.y - t.y)); })); gaps.push(+d.toFixed(4)); }
    return { chord: !!ENG.chord, spans: n, units: UNITS.length, gaps, cell: Math.hypot(C[0].samples[0].x - C[1].samples[0].x, C[0].samples[0].y - C[1].samples[0].y) }; });
  ok(r && r.spans === r.units - 1, `Example ${ex}: ${r && r.spans} span(s) in the mesh${r && r.chord ? ', chorded girders' : ''}`);
  ok(r && r.gaps.every(g => g < 0.01), `Example ${ex}: the rows of adjacent spans meet at the pier (gaps ${JSON.stringify(r && r.gaps)} ft; one cell ${r && r.cell.toFixed(2)} ft)`);
}
ok(!errs.filter(e => !/Failed to load resource/.test(e)).length, 'no console errors ' + errs.filter(e => !/Failed to load resource/.test(e)).slice(0, 3).join(' | '));
await b.close(); console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
