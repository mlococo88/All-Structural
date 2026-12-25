// LP12: with an input error the notes beside the inputs must not keep the values of the last completed run, and the check summary names the error.
//   node tests/smoke/lightpole-input-error.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const o = await openPage(path.join(REPO, 'Light Pole and Sign Post.html'), { vw: 1500, vh: 1100 }), p = o.p; let bad = 0;
const check = (ok, m) => { console.log((ok ? '  ok   ' : '  FAIL ') + m); if (!ok) bad++; };
await p.waitForFunction(() => typeof window.applyState === 'function' && window.THREE && window.katex, null, { timeout: 20000 });
await p.evaluate(() => {
  window.tSet = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  window.tRun = (mode, i) => { const s = JSON.parse(JSON.stringify(DEFAULT_STATE)); s.appMode = mode; s.cablesEnabled = false; Object.assign(s.inputs, i); applyState(s); };
  window.tLook = () => { const g = id => document.getElementById(id).textContent; return { cf: g('lppCfNote'), gf: g('lppGfNote'), ice: g('iceNote'), ht: g('oSignHt'), dash: document.getElementById('lppDash').innerText, on: document.getElementById('lppInErr').classList.contains('on') }; };
});
// the engineer's case: a 4 in square pole changed to a round 5 / 9 in pole; the 9 in bolt circle no longer clears it
let r = await p.evaluate(() => { tRun('pole', { H: '27.67', poleShape: 'square', poleDiaTop: '4', poleDiaBase: '4', poleTwTop: '0.25', poleTwBase: '0.25', boltQty: '4', boltBC: '9', bpDia: '12', bpShape: 'round' }); return tLook(); });
check(!r.on && /used = 2\.000 .*square/.test(r.cf), 'square pole: C_f used = 2.000');
r = await p.evaluate(() => { tSet('poleShape', 'round'); tSet('poleDiaTop', '5'); tSet('poleDiaBase', '9'); tSet('poleTwTop', '0.1875'); return tLook(); });
check(r.on && !/2\.000|square/.test(r.cf) && /not calculated yet/.test(r.cf) && !r.gf && !r.ice, 'round pole with an input error, Auto: no value of the last run is left');
check(/Bolt circle BC 9\.00 in: a rod is not clear of the pole/.test(r.dash), 'the check summary names the error');
r = await p.evaluate(() => { tSet('cfPoleMode', 'manual'); tSet('cfPole', '0.7'); return tLook(); });
check(/used = 0\.70 \(manual\)/.test(r.cf) && !/2\.000/.test(r.cf), 'Manual: the note shows the entered 0.70');
r = await p.evaluate(() => { tSet('boltBC', '13'); tSet('bpDia', '16'); return { ...tLook(), used: lppLastInp && lppLastInp.cfPole, n: document.querySelectorAll('#lppDash .lpdCh').length }; });
check(!r.on && r.used === 0.7 && /used = 0\.70 \(manual\); Fig\. 29\.4-1 would give 0\.700/.test(r.cf) && r.gf && r.n > 5, 'error corrected: C_f = 0.70 is used, the notes and the checks are back');
r = await p.evaluate(() => { tRun('sign', {}); const a = tLook().ht; tSet('signClr', '12'); const b = tLook().ht; tSet('boltBC', '1'); return { a, b, c: tLook().ht }; });
check(/^11\.00 ft/.test(r.a) && /^16\.00 ft/.test(r.b) && r.c === '—', 'sign: the derived post height is blank while there is an error');
check(!o.errs.length, 'no console or page errors' + (o.errs.length ? ': ' + o.errs.join(' | ') : ''));
await o.b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
