// Spread Footing: the figures, charts, 3D view, plan sheet and layout of 2026-12-24 (fixlog SFGX, SFUI): each figure shows the result it illustrates.
//   node tests/smoke/spread-footing-figures.mjs
import assert from 'node:assert/strict';
import { openPage, resolveFile } from '../lib.mjs';
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const o = await openPage(resolveFile('Spread Footing.html', 'Spread Footing.html').file, { vw: 1500, vh: 1000 }); await o.p.waitForTimeout(700);
const p = o.p; let n = 0; const ok = m => { n++; console.log('  ok  ' + m); };
const set = src => p.evaluate(src => { state = defaultState(); migrateState(); (new Function('state', src))(state); migrateState(); bindStaticInputs(); buildPedCards(); recalc(); }, src);
const tab = async (t, ms = 900) => { await p.click('#tabbar button[data-tab="' + t + '"]'); await p.waitForTimeout(ms); };

// Four pedestals of unlike load: the governing sagging section is not at the widest pedestal, and the footing hogs in both directions.
const FOUR = "state.geom={B:24,L:18,t:2.5,Df:4};state.peds=[1,2,3,4].map((n,i)=>{const z=newPed(n);z.x=i%2?8:-8;z.y=i<2?-5:5;z.loads.D.P=100+20*i;z.loads.L.P=60;z.loads.Wx.Vx=6;return z;});state.freinf.topX={size:6,spc:12,mode:'spacing'};state.freinf.topY={size:6,spc:12,mode:'spacing'};";
const PART = "state.geom={B:9,L:9,t:2,Df:5};state.peds.pop();Object.assign(state.peds[0],{label:'C1',x:0.5,y:0,bx:2,by:2,h:3.5});state.peds[0].loads.D.P=90;state.peds[0].loads.L.P=30;Object.assign(state.peds[0].loads.Wx,{Vx:18,My:140});";

await set(FOUR); await tab('tab-footdes');
{ const r = await p.evaluate(() => ['x', 'y'].map(d => { const des = d === 'x' ? P2.desX : P2.desY, g = document.getElementById('plot-vm-' + d), mk = g.data.filter(t => t.mode === 'markers').map(t => ({ x: t.x[0], y: t.y[0], ax: t.yaxis }));
    const lines = g.data.filter(t => t.mode === 'lines').map(t => ({ ax: t.yaxis, x: [...t.x], y: [...t.y] })), t = flexureSVG(des, d);
    return { mk, lines, V: des.maxV, vx: des.govVloc, Mp: des.MuPos, mx: des.govMloc, Mn: des.MuNeg, nx: des.govNegLoc, txt: t.textContent, B: d === 'x' ? R.B : R.L }; }));
  r.forEach((q, i) => { const at = (ax, x) => q.mk.find(m => m.ax === ax && Math.abs(m.x - x) < 1e-9);
    near(Math.abs(at('y', q.vx).y), q.V, 1e-9, 'V_u marker'); near(at('y2', q.mx).y, q.Mp, 1e-9, 'sagging marker'); near(at('y2', q.nx).y, -q.Mn, 1e-9, 'hogging marker');
    // the shear marker lies on the drawn shear diagram (interpolated by hand here)
    const L = q.lines.find(l => l.ax === 'y'); let k = 1; while (L.x[k] < q.vx) k++; const v = L.y[k - 1] + (L.y[k] - L.y[k - 1]) * (q.vx - L.x[k - 1]) / (L.x[k] - L.x[k - 1]); near(Math.abs(v), q.V, 0.02 * q.V, 'marker on the diagram');
    const f = q.txt.replace(/\s+/g, ' '); assert.ok(f.includes('Mu = ' + q.Mp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' k-ft, sagging'), 'flexure figure ' + 'xy'[i] + ': sagging moment'); assert.match(f, /k-ft, hogging/); });
  ok('V-M charts and flexure figures: markers at the governing sections with the design values, both directions'); }

{ // the flexure figure's section line is drawn at des.govMloc: x of the line = centre + govMloc x scale (footing rectangle: first rect, width B x scale)
  const r = await p.evaluate(() => { const t = flexureSVG(P2.desX, 'x'), f = [...t.querySelectorAll('rect')].find(q => q.getAttribute('fill') === '#f4efe4'), x0 = +f.getAttribute('x'), w = +f.getAttribute('width');
    return { xs: [...t.querySelectorAll('line')].filter(l => l.getAttribute('x1') === l.getAttribute('x2') && l.getAttribute('stroke-width') === '2.2').map(l => (+l.getAttribute('x1') - x0) / w * R.B - R.B / 2), m: P2.desX.govMloc, n: P2.desX.govNegLoc, face: R.peds.flatMap(q => [q.x - q.bx / 2, q.x + q.bx / 2]) }; });
  assert.equal(r.xs.length, 2); near(r.xs[0], r.m, 0.03, 'sagging section'); near(r.xs[1], r.n, 0.03, 'hogging section'); assert.ok(r.face.some(f => Math.abs(f - r.m) < 1e-6), 'at a pedestal face'); ok('flexure figure: sections drawn at the governing locations'); }

await set(PART); await tab('tab-schem');
{ const r = await p.evaluate(() => { const g = id => document.getElementById('tab-schem').textContent; const pl = planSVG(), s = sectSVG(); return { all: g(), plan: pl.querySelector('rect[fill="#e8dcc8"]') !== null, sec: s.textContent, planT: pl.textContent }; });
  assert.ok(r.plan); assert.match(r.sec, /Looking along \+y/); assert.match(r.planT, /Base in contact: \d+\.\d\d %/); ok('schematics: elevation with +x to the right looks along +y'); }
await tab('tab-bearing');
{ const r = await p.evaluate(() => { const g = [...document.querySelectorAll('#tab-bearing .js-plotly-plot')].find(q => q.data.some(t => t.type === 'heatmap' || t.type === 'contour')), h = g.data.find(t => t.type === 'heatmap' || t.type === 'contour'); return { x: g.layout.xaxis.range, y: g.layout.yaxis.range, zmax: Math.max(...h.z.flat().filter(v => v != null)), q: R.govBear.bear.qmax, na: g.layout.annotations.length }; });
  near(r.zmax, r.q, 0.02 * r.q, 'pressure map maximum = q_max'); assert.equal(r.na, 4); ok('pressure map: its maximum is q_max'); }

await tab('tab-3d', 2500);
for (const st of [PART, FOUR]) { await set(st); await p.waitForTimeout(900);
  const r = await p.evaluate(() => { const w = document.getElementById('v3dwrap'), W = w.clientWidth, H = w.clientHeight, L = v3dFree(W); updateCamera(); V3D.cam.updateMatrixWorld(); const pt = (x, y, z) => { const v = e2v(x, y, z).project(V3D.cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
    const P = []; [-1, 1].forEach(i => [-1, 1].forEach(j => [0, -R.t].forEach(z => P.push(pt(i * R.B / 2, j * R.L / 2, z))))); R.peds.forEach(q => P.push(pt(q.x, q.y, q.h + V3D_ARR * Math.max(R.B, R.L)))); return { P, W, H, L, az: V3D.orbit.az }; });
  r.P.forEach(([x, y]) => assert.ok(x > r.L && x < r.W && y > 0 && y < r.H, `point ${x.toFixed(0)}, ${y.toFixed(0)} inside ${r.L.toFixed(0)}-${r.W} x ${r.H}`)); }
{ const l = await p.evaluate(() => { const q = comboBearing(v3dActiveList().find(z => z.key === V3D.combo)).plane, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => Math.max(0, q.q0 + q.gx * i * R.B / 2 + q.gy * j * R.L / 2)); return { c: c.map(v => v > 1e-9 ? f2(v) + ' ksf' : 'no contact'), t: V3D.labels.filter(s => s.userData.lbl.q).map(s => s.userData.lbl.txt) }; });
  assert.deepEqual(l.t, l.c); ok('3D view: footing and load arrows inside the free part of the view; corner pressures labelled'); }

{ // plan sheet: each of the four section marks has a cut line with length and an arrow the way the section is viewed (A-A +y, B-B -x)
  const r = await p.evaluate(() => { const B = sfdwBuild(), s = B.S.find(q => q.id === 'plan'), E = B.D.E.slice(s.i0, s.i1).filter(e => e.l === 'S-CUT'); return { k: s.k, L: E.filter(e => e.t === 'LINE').map(e => e.pts.flat()), n: E.map(e => e.t), sample: E[0] }; });
  const len = r.L.map(l => Math.hypot(l[2] - l[0], l[3] - l[1]) / r.k); assert.equal(r.L.length, 8, JSON.stringify(r.sample)); assert.ok(len.every(v => v > 0.2), 'cut lines have length: ' + len.map(v => v.toFixed(2)).join(' ')); assert.equal(r.n.filter(t => t === 'SOLID').length, 4);
  const leg = r.L.filter((l, i) => i % 2); assert.ok(leg.slice(0, 2).every(l => l[3] > l[1] + 1e-6 && Math.abs(l[2] - l[0]) < 1e-6), 'A-A toward +y'); assert.ok(leg.slice(2).every(l => l[2] < l[0] - 1e-6 && Math.abs(l[3] - l[1]) < 1e-6), 'B-B toward -x'); ok('plan sheet: section marks with cut lines and view arrows'); }

{ // dashboard: the names keep their text (they are keys), A_s is set with a subscript; every status row still finds its reference
  const r = await p.evaluate(() => { const rows = sfdResultRows(); return { n: rows.length, noref: rows.filter(x => !x.ref).map(x => x.name), names: rows.map(x => x.name), sub: [...document.querySelectorAll('#dashboard .cn sub')].length, info: [...document.querySelectorAll('#dashboard .chip.na')].filter(c => c.querySelector('.sfdChR').textContent).every(c => c.querySelector('.cs').textContent === 'INFO') }; });
  assert.ok(r.names.includes('Dowel steel (min 0.005A_g)'), r.names.join('; ')); assert.ok(r.sub > 0); assert.ok(r.info); assert.ok(r.n - r.noref.length > 15, 'references: ' + r.noref.join('; ')); ok('dashboard: names unchanged, subscripts set, reported values read INFO'); }

{ // no dropdown cuts off the option it shows (1500 px window)
  const bad = []; for (const k of await p.$$eval('#sfdInTabs .sfdInTab', b => b.map(x => x.id))) { await p.click('#' + k); await p.waitForTimeout(120);
    bad.push(...await p.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); return $$('#inputPanel select').filter(s => s.offsetParent && s.selectedOptions[0]).map(s => { const q = getComputedStyle(s); c.font = q.fontSize + ' ' + q.fontFamily; return [s.dataset.path || s.id, s.selectedOptions[0].textContent, c.measureText(s.selectedOptions[0].textContent.trim()).width, s.clientWidth - 18]; }).filter(z => z[2] > z[3]); })); }
  assert.deepEqual(bad, []); ok('inputs: every dropdown shows its whole choice'); }

await tab('tab-report', 3500);
{ const r = await p.evaluate(() => { const q = document.getElementById('tab-report'); return { svg: q.querySelectorAll('svg.svgbox, .svgbox svg, svg').length, t: q.textContent, dcr: /\bDCR\b/.test(q.textContent), xy: /[Ll]ooking along \+y/.test(q.textContent) }; });
  assert.ok(r.svg >= 6, 'figures in the Report: ' + r.svg); assert.ok(r.xy); assert.ok(!r.dcr, 'D/C, one spelling'); ok('Report: the figures and one spelling of D/C'); }
{ // Report: symbols set with subscripts, no raw "P_u" or "$" left; scrolled, its bar sits below the tab strip
  const r = await p.evaluate(() => { const T = document.getElementById('tab-report'), st = [...T.querySelectorAll('.rp-tbl tr')].find(t => t.cells[0].textContent === 'Overturning').cells[3].textContent, W = document.createTreeWalker(T, NodeFilter.SHOW_TEXT), raw = []; while (W.nextNode()) { const x = W.currentNode; if (!x.parentElement.closest('.katex,svg,script,style,textarea') && /[A-Za-z\u0370-\u03ff]_[A-Za-z0-9]|\$/.test(x.nodeValue)) raw.push(x.nodeValue.slice(0, 60)); }
    const P = document.getElementById('outputPanel'); P.scrollTop = 3000; const b = document.getElementById('tabbar').getBoundingClientRect(), s = T.querySelector('.rp-bar').getBoundingClientRect(); return { raw, st, gap: s.top - b.bottom, un: SFRP.doc.unresolved.length, sub: T.querySelectorAll('.rp-note sub,.rp-tbl sub,.rp-d sub').length }; });
  assert.equal(r.st, 'INFO'); assert.deepEqual(r.raw, []); assert.ok(r.sub > 100); assert.equal(r.un, 0); assert.ok(Math.abs(r.gap) < 1.5, 'bar below the tab strip: ' + r.gap); ok('Report: subscripts; its bar stays below the tab strip'); }
await tab('tab-footdes');
{ const r = await p.evaluate(() => { const L = {}; ['tab-schem', 'tab-combos', 'tab-bearing', 'tab-stab', 'tab-footdes', 'tab-peddes'].forEach(id => { const W = document.createTreeWalker(document.getElementById(id), NodeFilter.SHOW_TEXT), raw = []; while (W.nextNode()) { const x = W.currentNode; if (!x.parentElement.closest('.katex,svg,script,style,textarea,option') && /[A-Za-z\u0370-\u03ff]_[A-Za-z0-9]/.test(x.nodeValue)) raw.push(x.nodeValue.slice(0, 60)); } if (raw.length) L[id] = raw; });
    const e = document.getElementById('o-fd-band'), c = e && (e.closest('details') || e).textContent; return { L, c }; });
  assert.deepEqual(r.L, {}); assert.match(r.c, /Combined footing:/); assert.doesNotMatch(r.c, /that 13\.3\.3\.3 requires/); ok('result tabs: subscripts; band steel of a combined footing is information only, as in the Report'); }
assert.deepEqual(o.errs, []); ok('0 console errors');
await o.b.close(); console.log(`${n} checks passed`); process.exit(0);
