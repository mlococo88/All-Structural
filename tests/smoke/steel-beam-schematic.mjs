#!/usr/bin/env node
// Steel Beam Design - AISC 15th: the beam schematic and the section outlines are true to the model (SBSCH / SBFIG, 2026-12-24). Headless, offline.
//   - a couple is drawn in the sense the analysis uses: + counter-clockwise (evalVM: +M at midspan gives R_A up), - clockwise;
//   - a negative distributed load has its arrow heads up, a positive one down; every distributed load has arrows on its own lane;
//   - one scale: beam depth / span on the drawing = d / L (unless the figure says the depth is drawn at another scale);
//   - no two texts of the schematic overlap, none is outside the figure, no point-load line runs through a load label;
//   - the drawn steel outlines enclose the tabulated area: W, HSS within 1 %, S, C, MC, M within 5 %;
//   - no raised stand-in letters (b, c, f, g, w) left in the on-screen text; no console errors.
//   node tests/smoke/steel-beam-schematic.mjs [--file <tool html>]
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
const i = process.argv.indexOf('--file'), FILE = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(REPO, 'Steel Beam Design - AISC 15th.html');
const pin = { t: 'pin' }, free = { t: 'free' }, fix = { t: 'fixed' };
const L = (id, type, lc, si, o) => ({ id, nm: id, type, lc, si, ...o });
const CASES = {
  'three spans': { spans: [24, 30, 8], nodes: [pin, pin, pin, free], loads: [L('P1', 'point', 'LL', 0, { mag: 18, pos: 12 }), L('P2', 'point', 'DL', 1, { mag: 12, pos: 10 }),
    L('w3', 'trap', 'SL', 1, { sm: 0.5, em: 1.5, sx: 5, ex: 25 }), L('M1', 'moment', 'DL', 0, { mag: 20, pos: 6 })] },
  cantilever: { spans: [18], nodes: [fix, free], loads: [L('P1', 'point', 'LL', 0, { mag: 8, pos: 18 }), L('P2', 'point', 'WL', 0, { mag: -5, pos: 17 }), L('P3', 'point', 'DL', 0, { mag: 3, pos: 16 }),
    L('w2', 'trap', 'SL', 0, { sm: 0, em: 0.8, sx: 6, ex: 18 }), L('w1', 'uniform', 'WL', 0, { mag: -0.4 }), L('M1', 'moment', 'DL', 0, { mag: -20, pos: 9 })] },
  'close loads': { spans: [16], nodes: [pin, pin], loads: [2, 2.7, 3.4, 4.1, 15].map((x, k) => L('P' + (k + 1), 'point', k % 2 ? 'LL' : 'DL', 0, { mag: 5 + k, pos: x })) },
};
const { b, p, errs } = await openPage(FILE, { vw: 1400 });
await p.waitForFunction(() => typeof AN !== 'undefined' && AN && AN.design, null, { timeout: 30000 });
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
for (const [name, c] of Object.entries(CASES)) {
  const r = await p.evaluate(c => {
    S.geom = { spans: c.spans.map(L => ({ L })), nodes: c.nodes }; S.loads = c.loads; S.ui.tab = 'tabSchem'; fullRebuild(); buildTabs(); renderTab();
    const svg = document.querySelector('.schemWrap svg'), R = svg.getBoundingClientRect(), bx = e => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, s: e.textContent }; };
    const k = R.width / svg.viewBox.baseVal.width, beam = svg.querySelector('rect'), texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(bx);
    const T = q => { const t = q.querySelector('title'); return t ? t.textContent : ''; };
    const arc = [...svg.querySelectorAll('path')].filter(q => /^M1: M/.test(T(q)) && / A/.test(q.getAttribute('d'))).map(q => +q.getAttribute('d').match(/ A\S+ \S+ 0 1 (\d)/)[1]);
    const lines = [...svg.querySelectorAll('line')].filter(q => /^P\d+: P/.test(T(q))).map(q => ({ x: R.left + k * +q.getAttribute('x1'), t: bx(q).t, b: bx(q).b, s: T(q) }));
    return { k, svg: bx(svg), depth: +beam.getAttribute('height'), len: +beam.getAttribute('width'), d: AN.sect.d / 12, L: totalL(), texts, arc, lines, scaleNote: /the depth is drawn/.test(svg.textContent), RA: AN.combos[0].R.map(q => q.v) };
  }, c);
  if (!r.scaleNote) assert.ok(Math.abs(r.depth / r.len - r.d / r.L) < 0.02 * r.d / r.L, `${name}: depth ${r.depth} / length ${r.len} = d / L`);
  if (/three|cant/.test(name)) { const mag = c.loads.find(q => q.type === 'moment').mag; assert.deepEqual(r.arc, [mag > 0 ? 0 : 1], `${name}: the couple turns ${mag > 0 ? 'counter-clockwise' : 'clockwise'} (SVG sweep flag)`); }
  const ov = (a, q) => a.l < q.r - 0.5 && q.l < a.r - 0.5 && a.t < q.b - 2 && q.t < a.b - 2, bad = [];
  r.texts.forEach((a, i) => { r.texts.slice(i + 1).forEach(q => { if (ov(a, q)) bad.push(`"${a.s}" / "${q.s}"`); }); if (a.l < r.svg.l || a.r > r.svg.r + 0.5 || a.t < r.svg.t - 1 || a.b > r.svg.b + 1) bad.push('outside: ' + a.s);
    r.lines.forEach(q => { if (q.x > a.l + 1 && q.x < a.r - 1 && q.t < a.b - 2 && q.b > a.t + 2) bad.push(`load line through "${a.s}"`); }); });
  assert.deepEqual(bad, [], name + ': no colliding text');
  ok(`${name}: scale, couple sense, ${r.texts.length} texts clear of each other and of the load lines`);
}
/* the analysis sense of a positive couple: simple span, +M at midspan: R_A = +M/L (up), so the couple is counter-clockwise */
const RA = await p.evaluate(() => { S.trib.on = false; S.trib.sw = false; S.geom = { spans: [{ L: 20 }], nodes: [{ t: 'pin' }, { t: 'pin' }] }; S.loads = [{ id: 'm', nm: 'M1', type: 'moment', lc: 'DL', si: 0, mag: 100, pos: 10 }]; fullRebuild(); const c = AN.combos[0]; return c.R[0].v / c.f.DL; });
assert.ok(Math.abs(RA - 5) < 1e-6, `R_A = 100/20 = 5 kip up (got ${RA})`); ok('+M = counter-clockwise in the analysis: R_A = M/L = 5.00 kip up');
/* distributed load arrows: heads up for uplift */
const up = await p.evaluate(() => { S.loads = [{ id: 'w', nm: 'w1', type: 'uniform', lc: 'WL', si: 0, mag: -0.5 }]; fullRebuild(); const f = () => [...drawSchematic().querySelectorAll('path')].map(q => q.getAttribute('d')).filter(d => /^M\S+ \S+ l-\d+\.\d (-?\d+\.\d) l\d+\.\d 0 z$/.test(d)).map(d => Math.sign(+d.match(/ l-\d+\.\d (-?\d+\.\d) /)[1]));
  const a = f(); S.loads[0].mag = 0.5; fullRebuild(); return [a, f()]; });
assert.ok(up[0].length > 10 && up[0].every(s => s === 1) && up[1].length > 10 && up[1].every(s => s === -1), 'arrow heads: up for a negative load, down for a positive one'); ok(`${up[0].length} arrows per load; uplift drawn upward`);
/* outline areas */
const A = await p.evaluate(() => { const ar = P => Math.abs(P.reduce((a, q, i) => { const r = P[(i + 1) % P.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2, o = {};
  for (const f of ['W', 'S', 'M', 'HP', 'C', 'MC', 'HSSR', 'HSSP']) { let w = 0, nm = ''; DB[f].forEach(r => { S.section = { family: f, label: r[0], grade: famMeta(f).defMat, builtUp: false, ovr: {} }; const p = resolveSection(S.section); if (p.lbl !== r[0]) throw new Error('resolved ' + p.lbl + ' for ' + r[0]); const g = xsecGeom(p), e = Math.abs((ar(g.paths[0]) - (g.paths[1] ? ar(g.paths[1]) : 0)) / p.A - 1); if (e > w) { w = e; nm = r[0]; } }); o[f] = [w, nm, DB[f].length]; } return o; });
for (const [f, [w, nm, k]] of Object.entries(A)) assert.ok(w <= (/^(W|HSS)/.test(f) ? 0.01 : 0.05), `${f}: outline area off by ${(100 * w).toFixed(1)} % (${nm})`);
ok('outline areas against the tabulated A: ' + Object.entries(A).map(([f, [w, , k]]) => `${f} (${k}) ${(100 * w).toFixed(1)} %`).join(', '));
/* symbols */
const raised = await p.evaluate(async () => { const out = []; for (const t of TABS().map(t => t[0]).filter(t => t !== 'sep')) { S.ui.tab = t; buildTabs(); renderTab(); await new Promise(r => setTimeout(r, 60)); const w = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT); let q; while (q = w.nextNode()) if (/[ᶜᶠᵇᵈᵍʷᶻ]/.test(q.nodeValue) && !q.parentElement.closest('script,style,option,textarea,.katex,svg')) out.push(t + ': ' + q.nodeValue.slice(0, 60)); } return out; });
assert.deepEqual(raised, [], 'raised stand-in letters'); ok('no raised stand-in letters in the text of any tab');
assert.deepEqual(errs, []); ok('no console errors');
await b.close(); console.log(`${n} checks passed`);
