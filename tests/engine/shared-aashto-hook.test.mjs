// shared/aashto-hook.js (X-5, 2026-12-13): AASHTO LRFD 10th Ed. hooked-bar l_dh (Eqs. 5.10.8.2.4a-1, -2), moved from the Rebar Development
// frame of Concrete Beam Capacity.html (calcHook, AASHTO branch, with the #14/#18 doubling of #1939). Checks:
//   (1) no Concrete Beam Capacity result changes: the frame's computeFactors + calcHook from git BEFORE (the code before the move) and from
//       this tree (calling the shared file) give the same returned object, field for field, over a grid of 5,376 AASHTO input sets
//       (bar #3 to #18, f'c 3 to 16 ksi, normal / lightweight, f_y 60 / 80 ksi, top bar, coated, ties, an entered R, c_b and k_tr, excess steel);
//   (2) a hand check: #8, f'c 4 ksi, f_y 60 ksi, normal weight, uncoated, lambda_rc = 1.0:
//       R = (6/2 + 0.5)(1.0) = 3.5 in, v = 0.85 - 4/20 = 0.65, F_h = 1.0(3.5)(0.65)(4) = 9.10 kip, (60 - 9.10/0.79)/(1.97(4^0.25)) = 48.481/2.786 = 17.4016,
//       l_db = 0.17(1.0)(17.4016)^2 = 51.479 in, l_dh = 51.479 + 3.5 + 0.5 = 55.479 in; #14 (d_b 1.693): the same Eq. doubled.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { loadShared, test, ROOT } from './harness.mjs';

const H = loadShared('aashto-hook.js').SharedAashtoHook;
const BEFORE = '29f0fcb8';   // origin/main before X-5
const unesc = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
function frame(src, withShared) { src = src.replace(/\r\n/g, "\n");   // the page is stored with CRLF line ends
  const a = src.indexOf('const BAR = {', src.indexOf('id="suite-frame-dev"')), b0 = src.indexOf('function calcHook(inp,f){', a), b = src.indexOf('\n}\n', b0) + 3;
  assert.ok(a > 0 && b0 > a && b > b0, 'rebar frame code found');
  const ctx = { console, document: {}, window: {} }; ctx.window = ctx; vm.createContext(ctx);
  if (withShared) vm.runInContext(fs.readFileSync(path.join(ROOT, 'shared', 'aashto-hook.js'), 'utf8'), ctx);
  vm.runInContext(unesc(src.slice(a, b)) + '\nthis.__cf = computeFactors; this.__ch = calcHook;', ctx);
  return { cf: ctx.__cf, ch: ctx.__ch };
}
// the two frames run in separate vm contexts (different Object prototypes): compare a serialization that keeps NaN, ±Infinity and undefined
const ser = o => JSON.stringify(Object.keys(o).sort().map(k => [k, typeof o[k] === 'number' && !isFinite(o[k]) ? String(o[k]) : o[k] === undefined ? '«undefined»' : o[k]]));
function grid() { const out = [];
  for (const barSize of ['3', '5', '8', '9', '11', '14', '18']) for (const [fc, lw] of [[3000, false], [4000, false], [8000, false], [16000, false], [5000, true], [12000, true]])
    for (const fy of [60000, 80000]) for (const topBar of [false, true]) for (const hookEpoxy of ['1', '1.2']) for (const hookConfined of [false, true])
      for (const hookR of ['', '2.5']) for (const [cb, Atr, sTr, nBars] of [[0, 0, 0, 0], [1.5, 0.4, 6, 3]]) for (const [useExcess, asReq, asProv] of [[false, 0, 0], [true, 1.5, 2.0]])
        out.push({ code: 'AASHTO', barSize, fc, lightweight: lw, lwLambda: lw ? '0.85' : '', fy, topBar, hookEpoxy, hookConfined, hookR, cb, Atr, sTr, nBars, useExcess, asReq, asProv, betaT: '' });
  return out; }

test('Concrete Beam Capacity: calcHook (AASHTO) before and after the move return the same object over 5,376 input sets', () => {
  let old; try { old = execFileSync('git', ['show', `${BEFORE}:Concrete Beam Capacity.html`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }); } catch (e) { old = null; }
  assert.ok(old, 'the file before the move found in git');
  const A = frame(old, false), B = frame(fs.readFileSync(path.join(ROOT, 'Concrete Beam Capacity.html'), 'utf8'), true);
  assert.ok(!/SharedAashtoHook/.test(A.ch.toString()) && /SharedAashtoHook\.ldh/.test(B.ch.toString()), 'old: inline; new: the shared file');
  const G = grid(); let n = 0;
  for (const inp of G) { const fa = A.cf(inp), fb = B.cf(inp); assert.equal(ser(fb), ser(fa), 'factors unchanged');
    const ha = A.ch(inp, fa), hb = B.ch(inp, fb); assert.equal(ser(hb), ser(ha), JSON.stringify(inp)); n++; }
  assert.equal(n, 5376);
});

test('hand check: #8, f\'c 4 ksi, f_y 60 ksi: l_dh = 55.479 in; #14 doubled; ties x 0.8 for #11 and smaller only', () => {
  const base = { db: 1.0, Ab: 0.79, barNum: 8, fc: 4, fc4: Math.pow(4, 0.25), fy: 60, excess: 1, lambda: 1, lamRl: 1, coated: false, lamRc: 1, lamRcRaw: 1, lamRc0: 1, lamRc0Raw: 1, confined: false, R: '' };
  const r = H.ldh(base);
  assert.equal(r.R, 3.5); assert.ok(Math.abs(r.v - 0.65) < 1e-12); assert.ok(Math.abs(r.Fh - 9.1) < 1e-9);
  assert.ok(Math.abs(r.ldb - 0.17 * Math.pow((60 - 9.1 / 0.79) / (1.97 * Math.pow(4, 0.25)), 2)) < 1e-9);
  assert.ok(Math.abs(r.ldh - 55.479) < 5e-4, String(r.ldh)); assert.equal(r.gov, 'calc');
  const t = H.ldh({ ...base, confined: true }); assert.ok(Math.abs(t.ldh - 0.8 * r.ldh_eq) < 1e-9 && t.ties === true);
  const b14 = H.ldh({ ...base, db: 1.693, Ab: 2.25, barNum: 14, confined: true }); assert.equal(b14.big, 2); assert.equal(b14.ties, false); assert.equal(b14.Dmin, 10);
  assert.ok(Math.abs(b14.ldh - 2 * b14.ldh_eq) < 1e-9);
});
