#!/usr/bin/env node
// Concrete Beam Capacity: the drawings and charts are true to the model and the symbols are real subscripts (CBSEC, CBASV, ASBAR, RBFIG, CBSYM,
// 2026-12-24). Headless, file://.
//   - cross-section: b_f, b_w, h, the bar diameters and d of every layer measured on the drawing at its own scale (px per in) = the inputs; the stirrup's
//     outside is at the clear cover; n bars per layer; a 12 in slab strip with bars at 4 in shows 3 bars (A_s counts 3);
//   - φM_n curve: varies the layer in tension under the governing moment and passes through φM_n of the design; φV_n curve: the permitted part ends
//     at the smaller of the Detailing and Torsion spacing limits and passes through φV_n of the design;
//   - ASD: under negative moment the compression zone is at the bottom, as wide as the web; the bars at d are those of Beam Capacity;
//   - no visible "_" in the three tabs' pages, no "M_U (K-FT)" (headings in capitals), "k-ft" only as "kip-ft"; text still reads "M_u" when copied;
//   - no factored loads: the chip says so instead of "DCR … ✓"; no console errors.
//   node tests/smoke/cbc-figures.mjs [--file <Concrete Beam Capacity.html>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const i = process.argv.indexOf('--file'), FILE = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(REPO, 'Concrete Beam Capacity.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= t;
const { b, p, errs } = await openPage(FILE, { hash: '#capacity', vw: 1500, vh: 1000 });
const F = async w => (await p.$('#suite-frame-' + w)).contentFrame(), C = await F('capacity'), A = await F('asd'), D = await F('dev');
await C.waitForFunction(() => typeof computeAll === 'function' && typeof CC !== 'undefined' && CC, null, { timeout: 30000 });
await p.waitForTimeout(800);

ok(await C.evaluate(() => document.getElementById('statusChip').textContent) === 'NO LOADS', 'start-up, no loads entered: the chip reads "NO LOADS"');

/* --- the section drawing measured */
const measure = (neg) => C.evaluate(neg => {
  const T = document.createElement('div'); T.style.cssText = 'position:absolute;left:0;top:0;width:900px'; T.innerHTML = svgSection(neg); document.body.appendChild(T);
  const svg = T.querySelector('svg'), sc = CBOV.sec.sc, con = [...svg.querySelectorAll('path,rect')].find(e => e.getAttribute('fill') === '#E9E8E3').getBBox();
  const G = layerGeom(neg), bars = {}; svg.querySelectorAll('circle[data-layer]').forEach(c => { const k = c.getAttribute('data-layer'), q = c.getBBox(); (bars[k] = bars[k] || []).push({ y: (q.y + q.height / 2 - con.y) / sc, d: (2 * +c.getAttribute('r') + (+c.getAttribute('stroke-width') || 0)) / sc }); });
  const st = [...svg.querySelectorAll('path')].filter(e => e.getAttribute('fill') === 'none' && e.getAttribute('stroke') === '#64748B').map(e => ({ q: e.getBBox(), w: +e.getAttribute('stroke-width') })).sort((a, b) => b.q.height - a.q.height)[0];
  const tx = [...svg.querySelectorAll('text')].map(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, s: e.textContent }; }), hit = [];
  tx.forEach((u, i) => tx.slice(i + 1).forEach(v => { if (Math.min(u.r, v.r) - Math.max(u.l, v.l) > 1.5 && Math.min(u.b, v.b) - Math.max(u.t, v.t) > 2.5) hit.push(u.s + ' / ' + v.s); }));
  const R = { w: con.width / sc, h: con.height / sc, bars, G: G.map(L => ({ i: L.i, n: L.n, db: L.db, y: L.yTop })), hit,
    stir: st ? { l: (st.q.x - con.x - st.w / 2) / sc, t: (st.q.y - con.y - st.w / 2) / sc, h: (st.q.height + st.w) / sc } : null, cc: S.cover.cc, bw: S.sec.bw, bf: S.sec.bf, H: S.sec.h };
  T.remove(); return R;
}, neg);
const TEE = () => { S.sec = { ...S.sec, type: 'tee', bw: 14, h: 28, bf: 60, hf: 6 }; S.layers = [{ n: 4, size: '8', face: 'tension', dMan: null }, { n: 2, size: '8', face: 'tension', dMan: null }, { n: 2, size: '6', face: 'compression', dMan: null }];
  S.stir = { ...S.stir, size: '4', legs: 2, s: 8 }; S.loadMode = 'factored'; S.combos = [{ name: 'U1', Mu: 320, Vu: 62, Tu: 9 }, { name: 'U2', Mu: -70, Vu: 62, Tu: 0 }]; S.tor.Al = 1.2; refresh(); };
await C.evaluate(TEE);
for (const neg of [false, true]) {
  const r = await measure(neg);
  ok(near(r.w, r.bf, 0.02) && near(r.h, r.H, 0.02), `T-beam${neg ? ', −M' : ''}: drawn ${r.w.toFixed(2)} × ${r.h.toFixed(2)} in = b_f × h (60 × 28)`);
  ok(r.G.every(L => (r.bars[L.i] || []).length === L.n && r.bars[L.i].every(q => near(q.y, L.y, 0.02) && near(q.d, L.db, 0.06))), `${neg ? '−M' : '+M'}: every layer at its depth with n bars of diameter d_b (${r.G.map(L => L.n + ' at ' + L.y.toFixed(2)).join('; ')})`);
  ok(r.stir && near(r.stir.t, r.cc, 0.06) && near(r.stir.h, r.H - 2 * r.cc, 0.12), `${neg ? '−M' : '+M'}: the stirrup's outside at the clear cover ${r.cc} in (top ${r.stir && r.stir.t.toFixed(2)}, height ${r.stir && r.stir.h.toFixed(2)})`);
  ok(!r.hit.length, 'no two texts overlap ' + r.hit.slice(0, 3).join(' | '));
}

/* --- the charts */
const charts = () => C.evaluate(async () => {
  S.ui.tab = 'tabVisuals'; refresh(); await new Promise(r => setTimeout(r, 900));
  const H = [...document.querySelectorAll('.js-plotly-plot')], m = H.find(e => /bars in layer/.test(e.layout.xaxis.title.text)), v = H.find(e => /stirrup spacing/.test(e.layout.xaxis.title.text));
  const gM = CC.combos.reduce((a, r) => r.dcM > a.dcM ? r : a), gV = CC.combos.reduce((a, r) => r.dcV > a.dcV ? r : a), sD = gV.det.find(d => d.id === 'dStirS'), tr = n => v.data.find(d => new RegExp(n).test(d.name));
  const star = m.data.find(d => /current/.test(d.name)), cur = m.data[0], k = cur.x.indexOf(star.x[0]);
  return { neg: gM.neg, lay: m.layout.xaxis.title.text, onM: Math.abs(cur.y[k] - gM.phiMn), y: cur.y, phiMn: gM.phiMn, star: star.y[0], sEnd: tr('permitted').x.slice(-1)[0], lim: Math.min(sD && !sD.na ? sD.need : Infinity, gV.tor && !gV.tor.negligible ? gV.tor.sMax : Infinity), vStar: tr('current').y[0], phiVn: gV.sh ? gV.sh.phiVn : null, bad: tr('exceeds').x[0] };
});
let c = await charts();
ok(!c.neg && /layer T1/.test(c.lay) && c.onM < 1e-6 && near(c.star, c.phiMn, 1e-6), `φM_n curve, +M: ${c.lay}, through φM_n = ${c.phiMn.toFixed(2)} kip-ft at the design`);
ok(near(c.sEnd, c.lim, 1e-6) && near(c.bad, c.lim, 1e-6), `φV_n curve: the permitted part ends at s_max = ${c.lim.toFixed(2)} in (here the torsion limit p_h/8 = 8.25), the other part starts there`);
await C.evaluate(() => { S.combos = [{ name: 'U1', Mu: 60, Vu: 40, Tu: 0 }, { name: 'U2', Mu: -90, Vu: 62, Tu: 0 }]; refresh(); }); c = await charts();
ok(c.neg && /layer T3/.test(c.lay) && c.onM < 1e-6 && c.y[7] > 2.5 * c.y[1], `φM_n curve, −M governs: ${c.lay} (the top bars; φM_n ${c.y[1].toFixed(0)} with 2, ${c.y[7].toFixed(0)} with 8 bars; the bottom layer was varied before, a flat curve)`);

/* --- ASD tab (shown: a hidden frame measures nothing) */
await p.click('#suite-tab-asd'); await p.waitForTimeout(700);
for (const neg of [false, true]) {
  const r = await A.evaluate(neg => { S.mode.momentType = neg ? 'neg' : 'pos'; refresh(); const T = document.createElement('div'); T.innerHTML = drawSection(CC); document.body.appendChild(T); const svg = T.querySelector('svg');
    const con = svg.querySelector('path').getBBox(), z = [...svg.querySelectorAll('rect[fill="#93C5FD"]')].map(e => e.getBBox()), sc = con.height / CC.h, bars = [...svg.querySelectorAll('circle')].map(e => (+e.getAttribute('cy') - con.y) / sc); T.remove();
    const y0 = Math.min(...z.map(q => q.y)), y1 = Math.max(...z.map(q => q.y + q.height)); return { top: (y0 - con.y) / sc, bot: (y1 - con.y) / sc, w: Math.max(...z.map(q => q.width)) / sc, kd: CC.kd, h: CC.h, bw: CC.b_w, be: CC.b_eff, bars, d: CC.d }; }, neg);
  const dm = r.bars.reduce((a, y) => a + (neg ? r.h - y : y), 0) / (r.bars.length || 1);
  ok(neg ? near(r.bot, r.h, 0.01) && near(r.top, r.h - r.kd, 0.01) && near(r.w, r.bw, 0.01) : near(r.top, 0, 0.01) && near(r.bot, r.kd, 0.01) && near(r.w, r.be, 0.01),
    `ASD ${neg ? '−M: compression at the bottom, b_w wide' : '+M: compression at the top, b_eff wide'}, kd = ${r.kd.toFixed(2)} in deep`);
  ok(r.bars.length === (neg ? 2 : 6) && near(dm, r.d, 0.02), `ASD ${neg ? '−M' : '+M'}: ${r.bars.length} bars, centroid at d = ${r.d.toFixed(2)} in`);
}

/* --- slab strip */
await p.click('#suite-tab-capacity'); await p.waitForTimeout(300);
let r = await C.evaluate(() => { S.memberType = 'slab'; S.slab = { stSize: '4', stS: 12 }; S.sec = { ...S.sec, type: 'rect', bw: 12, h: 8 }; S.layers = [{ n: 3, s: 4, size: '5', face: 'tension', dMan: null }]; S.stir = { ...S.stir, present: false }; S.combos = [{ name: 'U1', Mu: 8, Vu: 4, Tu: 0 }]; refresh(); return CC.combos[0].F.As; });
const sl = await measure(false);
ok(near(r, 0.93, 1e-9) && sl.bars[0].length === 3, `slab strip, #5 @ 4 in 12 in: A_s ${r} in² (3 bars), ${sl.bars[0].length} bars drawn`);
await C.evaluate(TEE);

/* --- symbols and units on every page of the three tabs */
const scan = async (f, name) => { const labs = await f.$$eval('#tabBar button,#tabs button', a => a.map(x => x.textContent.trim())), bad = {}; let read = '';
  for (const l of labs) { await f.evaluate(l => [...document.querySelectorAll('#tabBar button,#tabs button')].find(b => b.textContent.trim() === l).click(), l); await p.waitForTimeout(350);
    const q = await f.evaluate(() => { const B = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const e = n.parentElement; if (!e || e.closest('script,style,.katex,option,textarea,code') || !e.getClientRects().length) continue; const s = n.nodeValue, cs = getComputedStyle(e);
        if (/[A-Za-zφεψλρ′)]_[A-Za-z0-9]/.test(s)) B.push(s.trim().slice(0, 50)); if (/(^|[^A-Za-z])k-(ft|in)\b/.test(s)) B.push('unit: ' + s.trim().slice(0, 40)); if (e.tagName === 'SUB' && cs.textTransform === 'uppercase') B.push('capitals: ' + e.parentElement.textContent.slice(0, 40)); }
      return { B, t: document.body.innerText.length, th: [...document.querySelectorAll('th')].map(e => e.textContent).join('|') }; });
    if (q.B.length) bad[l] = q.B.slice(0, 4); read += q.th; }
  ok(!Object.keys(bad).length, `${name}: ${labs.length} pages, no visible "_", no capitals in symbols, moments in kip-ft ${JSON.stringify(bad)}`); return read; };
const th = await scan(C, 'Beam Capacity'); await p.click('#suite-tab-asd'); await scan(A, 'ASD Beam Calcs'); await p.click('#suite-tab-dev'); await scan(D, 'Development & Splice');
ok(/M_u/.test(th), 'the text of a heading still reads "M_u" (copying, searching)');
ok(!errs.length, 'console errors: ' + errs.length + ' ' + errs.slice(0, 2).join(' | '));
await b.close(); console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed'); process.exit(fails ? 1 : 0);
