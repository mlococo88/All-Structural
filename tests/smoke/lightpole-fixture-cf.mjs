// LP13: the fixture drag coefficient C_f is a column of the fixtures table (one value per fixture); saves made with the one C_f of the Pole tab
// (inputs.cfLum) give the same forces.   node tests/smoke/lightpole-fixture-cf.mjs [--shots <dir>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const si = process.argv.indexOf('--shots'), shots = si > 0 ? process.argv[si + 1] : null;
const o = await openPage(path.join(REPO, 'Light Pole and Sign Post.html'), { vw: 1500, vh: 1100 }), p = o.p; let bad = 0;
const check = (ok, m) => { console.log((ok ? '  ok   ' : '  FAIL ') + m); if (!ok) bad++; };
await p.waitForFunction(() => typeof window.applyState === 'function' && window.THREE && window.katex, null, { timeout: 20000 });
await p.evaluate(() => {
  window.tRun = (cfLum, cf, top) => { const s = JSON.parse(JSON.stringify(DEFAULT_STATE)); s.cablesEnabled = false; if (cfLum === undefined) delete s.inputs.cfLum; else s.inputs.cfLum = cfLum;
    s.fixtures = [{ hf: 30, th: 0, a: 6, epa: 2, aIce: 2, tIce: 0.5, W: 55, armD: 0 }, { hf: 30, th: 180, a: 6, epa: 2, aIce: 2, tIce: 0.5, W: 55, armD: 0 }]; if (cf) s.fixtures.forEach((x, i) => { x.cf = cf[i]; }); Object.assign(s, top || {}); applyState(s); };
  window.tLook = () => { const F = LPP_SUMCTX.stacks[0].asd.perF.map(({ fc: f }) => [f.Fw, f.Fwi, f.qz]), c = [...document.querySelectorAll('#fixBody [data-k="cf"]')].map(e => e.value), s = captureState(); return { F, c, cfLum: s.inputs.cfLum, cf: s.fixtures.map(x => x.cf), on: document.getElementById('lppInErr').classList.contains('on'), dash: document.getElementById('lppDash').innerText }; };
});
const near = (a, b) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));
let r = await p.evaluate(() => { tRun('1.25'); return tLook(); });
check(r.c.join() === '1.25,1.25' && r.F.length === 2 && r.F.every(f => near(f[0], f[2] * 2 * 1.25)) && r.cfLum === '1.25', 'older save, one C_f = 1.25: every row takes it, F = q_z·EPA·1.25');
const f0 = r.F;
r = await p.evaluate(() => { const e = document.querySelectorAll('#fixBody [data-k="cf"]')[1]; e.value = '1.0'; e.dispatchEvent(new Event('input', { bubbles: true })); return tLook(); });
check(near(r.F[0][0], f0[0][0]) && near(r.F[1][0], f0[1][0] / 1.25) && near(r.F[1][1], f0[1][1] / 1.25), 'C_f of fixture 2 = 1.0: only its forces change, bare and iced');
check(r.cf.join() === '1.25,1' && r.cfLum === '1.25', 'saved per row; inputs.cfLum keeps the largest for older copies');
r = await p.evaluate(() => { const s = captureState(); applyState(s); const a = tLook(); s.inputs.cfLum = '1.4'; applyState(s); return { a, b: tLook() }; });
check(r.a.cf.join() === '1.25,1' && r.b.cf.join() === '1.4,1.4', 'reopened as saved; a save changed in an older copy takes that copy\'s one C_f');
r = await p.evaluate(() => { tRun(undefined); const a = tLook(); document.getElementById('addFix').click(); const b = tLook(); const e = document.querySelectorAll('#fixBody [data-k="cf"]')[0]; e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); return { a, b, c: tLook() }; });
check(r.a.c.join() === '1.1,1.1' && r.b.c.join() === '1.1,1.1,1.1', 'no C_f in the save: 1.1; a new row takes the C_f of the row above');
check(r.c.on && /Fixture 1: C_?f must be greater than 0/.test(r.c.dash), 'a blank C_f is an input error, not zero wind');
r = await p.evaluate(() => { tRun('1.1', [1.1, 1]); const T = s => document.querySelector(s); switchTab('loading', true);
  const v = { pole: !!T('#lppInPane_pole #cfLum') || !!document.getElementById('cfLum'), pane: T('#fixTbl').closest('[id^=lppInPane_]').id, out: [...document.querySelectorAll('#fixLoadTbl tr')].map(q => [...q.cells].map(c => c.textContent).join(' ')).join('; '), page: document.getElementById('page-loading').textContent };
  codeMode = 'lts'; applyMode(); v.lts = getComputedStyle(T('#fixBody [data-k="cf"]').closest('td')).display; codeMode = 'ibc'; applyMode(); v.ibc = getComputedStyle(T('#fixBody [data-k="cf"]').closest('td')).display; return v; });
check(!r.pole && r.pane !== 'lppInPane_pole', 'not on the Pole tab any more; in the fixtures table (' + r.pane + ')');
check(/F1 30\.0 0 6\.0 2\.00 1\.10/.test(r.out) && /F2 30\.0 180 6\.0 2\.00 1\.00/.test(r.out) && /F1: 1\.10, F2: 1\.00/.test(r.page), 'EPA and C_f shown with the fixture loads; the coefficients list both');
check(r.lts === 'none' && r.ibc !== 'none', 'hidden in the LRFDLTS mode, whose wind uses the EPA alone (as before)');
if (shots) { await p.evaluate(() => { [...document.querySelectorAll('.lppInTab')].find(b => /Fixtures/.test(b.textContent)).click(); }); await p.waitForTimeout(400); await p.screenshot({ path: `${shots}/fixcf.png` }); }
check(!o.errs.length, 'no console or page errors' + (o.errs.length ? ': ' + o.errs.join(' | ') : ''));
await o.b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
