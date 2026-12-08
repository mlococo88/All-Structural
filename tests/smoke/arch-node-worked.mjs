#!/usr/bin/env node
// Stone Masonry Arch Load Rating: the node worked calculation (Nodal Results tab and the Report's governing node, NODAL.worked)
// reproduces the solver (ARNW, 2026-12-08). For each case below (default; 1.0 ft fill with no credit, 1.15H and 1.75H; 0.5 ft fill
// with 1.15H, where the LRFD spread is cut below 1.0 ft, and with the slab width E = 4 + 0.06S; two lanes): HS20, SU7 and EV3 at lead
// positions -45 to 40 ft (1.7 ft steps) in both directions, every free node:
//   1. the printed "Equivalent nodal load on the strip" q_j equals ARCH.nodalLL q[i] (to the printed 5 decimals);
//   2. the printed p_i sum to q_j / t_j (sum of the steps' results, to print precision);
//   3. the 6.4.1 note says "not dispersed" only where an axle is concentrated, and names E = 4 + 0.06S only with the slab width;
//   4. 0 console errors.
//   node tests/smoke/arch-node-worked.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'Stone Masonry Arch Load Rating.html');
const CASES = [
  ['default', {}],
  ['1.0 ft fill, no credit (tire width)', { cover: '1.0' }],
  ['1.0 ft fill, 1.15H credit', { cover: '1.0', shallowRate: '1.15' }],
  ['1.0 ft fill, 1.75H credit', { cover: '1.0', shallowRate: '1.75' }],
  ['0.5 ft fill, 1.15H credit (cut below 1.0 ft)', { cover: '0.5', shallowRate: '1.15' }],
  ['0.5 ft fill, slab width', { cover: '0.5', shallowE: 'slab' }],
  ['1.0 ft fill, 1.15H, two lanes', { cover: '1.0', shallowRate: '1.15', lanes: '2' }],
];
const { b, p, errs } = await openPage(FILE);
let n = 0;
try {
  await p.waitForFunction(() => window.__modelForTest && window.__modelForTest(), null, { timeout: 60000 });
  const base = await p.evaluate(() => window.__snapshotForTest());
  for (const [name, f] of CASES) {
    const o = JSON.parse(JSON.stringify(base)); Object.assign(o.fields, f);
    await p.evaluate(o => window.__restoreForTest(o), o);
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const M = __modelForTest(), pp = M.p, out = { n: 0, badQ: [], badP: [], conc: 0, notDisp: 0, notDispWrong: 0, slabTxt: 0 };
      const val = s => parseFloat(String(s).replace(/\\[a-z]+/g, '').replace(/[^0-9.eE+-]/g, ''));
      for (const vid of ['HS20', 'SU7', 'EV3']) {
        const veh = ARCH.ALL_VEHICLES.find(v => v.id === vid), offs = veh.axles.map(a => a.x), maxOff = offs[offs.length - 1];
        for (let pos = -45; pos <= 40; pos += 1.7) for (const dir of [1, -1]) {
          const q = ARCH.nodalLL(M, veh, pos, dir);
          const regs = veh.axles.map(ax => ARCH.llRegime(M, dir > 0 ? pos + ax.x : pos + maxOff - ax.x));
          const anyPt = regs.some(g => g.conc && !(g.r > 0));
          for (let i = 1; i < M.nN - 1; i++) {
            window.__archRptCap = [];
            const html = NODAL.worked(pp, M, veh, pos, dir, i);
            const caps = window.__archRptCap; window.__archRptCap = null;
            out.n++;
            const s = caps.find(c => /^Equivalent nodal load on the strip/.test(c.label || ''));
            const got = s ? val(s.res) : 0;
            if (Math.abs(got - q[i]) > 5e-5 + 1e-4 * Math.abs(q[i]) && out.badQ.length < 3) out.badQ.push({ vid, pos: +pos.toFixed(2), dir, i, printed: got, solver: +q[i].toFixed(5) });
            if (s) {
              const ps = caps.filter(c => /^(Pressure from the axle|Concentrated axle)/.test(c.label || ''));
              let sum = 0; for (const c of ps) { if (/^Concentrated/.test(c.label)) { const m = /p_i = ([0-9.]+) ksf/.exec(c.note); sum += m ? +m[1] : NaN; } else sum += val(c.res); }
              const pt = q[i] / M.tribH[i];
              if (!(Math.abs(sum - pt) <= 1e-4 * ps.length + 1e-4 * pt) && out.badP.length < 3) out.badP.push({ vid, pos: +pos.toFixed(2), dir, i, sum, pt });
            }
            if (html.includes('Some axles at this position')) {
              out.conc++;
              if (html.includes('<b>not</b> dispersed')) { out.notDisp++; if (!anyPt) out.notDispWrong++; }
              if (html.includes('E = 4 + 0.06S')) out.slabTxt++;
            }
          }
        }
      }
      return out;
    });
    assert.deepEqual(r.badQ, [], `${name}: printed q_j = solver q`);
    assert.deepEqual(r.badP, [], `${name}: printed p_i sum to q_j / t_j`);
    assert.equal(r.notDispWrong, 0, `${name}: "not dispersed" only with a concentrated axle`);
    if (f.shallowE !== 'slab') assert.equal(r.slabTxt, 0, `${name}: no E = 4 + 0.06S text with the tire width`);
    else assert.equal(r.slabTxt, r.conc, `${name}: E = 4 + 0.06S named with the slab width`);
    if (f.shallowRate && f.cover === '1.0') assert.equal(r.notDisp, 0, `${name}: credited axles are not called concentrated`);
    n++; console.log('  ok  ', `${name}: ${r.n} node calculations, printed q_j = solver; 6.4.1 note at ${r.conc} (concentrated wording ${r.notDisp})`);
  }
  assert.deepEqual(errs, [], 'console errors');
  n++; console.log('  ok   0 console errors');
} finally { await b.close(); }
console.log(`\n${n} checks passed`);
