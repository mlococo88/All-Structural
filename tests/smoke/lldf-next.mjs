#!/usr/bin/env node
// LL & DL Distribution (lldf.html), NXLL (2026-12-22): cross-section type "NEXT F beams with a cast-in-place deck", per stem, each stem a
// type (k) stringer (shared/lldf.js nextMember / nextDF, as Prestressed Bridge Design NX-1); dead loads per stem, folded to the beams
// (as Prestressed Bridge Design NX-O2). Headless Chromium, file://:
//   1. the type is offered with its stem-spacing input; the hand case (4 beams at 10 ft, L 70 ft, t_s 8 in, K_g,beam 860,160 in⁴, overhangs
//      6 ft, stems 60 in apart): interior g_M 0.9527, g_V 1.1925, fatigue 0.6002; exterior (lever 0.6 governs) 1.0763, 1.1963, 0.8001;
//   2. the notes: the per-stem info note, the NEXT D note, the basis items (MassDOT 3.5.4.3);
//   3. LL worked steps tab: the exterior beam's lever-rule stem step, the interior beam's two-stem step; no KaTeX errors, no raw LaTeX text;
//   4. dead loads: the deck DC1 on each beam's tributary width (11 / 10 ft), each beam the sum of its two stems, the stem step on the
//      Dead load tab, the classes (B1 exterior, B2 interior); Report: the NEXT topics and the stem table;
//   5. saved and restored with inputs.nextCC; a stem spacing of 48 in changes the exterior factor; owner RIDOT, skew 20°: the 15° note;
//      no console errors.
//   node tests/smoke/lldf-next.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const near = (a, b, t = 1e-9) => Math.abs(a - b) <= t;
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = v => p.evaluate(v => { for (const [k, x] of Object.entries(v)) {
    if (k === 'spacings') { state.spacings = x; renderSpacingTable(); continue; }
    if (k === 'spans') { state.spans = x; continue; }
    const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x;
    e.dispatchEvent(new Event(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', { bubbles: true })); } run(); }, v);
  const get = () => p.evaluate(() => { const L = window.lldfLast; return { p: L.p, m: L.R.members.map(m => ({ method: m.method, gM: m.gM, gV: m.gV, fatM: m.fatM })),
    w: L.R.warnings.map(w => w.msg) }; });
  const opt = await p.evaluate(() => [...document.getElementById('bridgeType').options].some(o => o.value === 'next' && /NEXT F/.test(o.text)));
  check(opt, '1. the type "NEXT F beams with a cast-in-place deck" is offered');
  await set({ owner: 'AASHTO', bridgeType: 'next', kgMode: 'entered', I: 860160, A: 1, eg: 0, n: 1, ts: 8, spans: [70], spacings: [10, 10, 10], OL: 6, OR: 6, skew: 0, nextCC: 60 });
  const shown = await p.evaluate(() => document.getElementById('nextRow').style.display !== 'none');
  check(shown, '1. the stem spacing input is shown');
  let r = await get();
  const want = [[1.0763, 1.1963, 0.8001], [0.9527, 1.1925, 0.6002], [0.9527, 1.1925, 0.6002], [1.0763, 1.1963, 0.8001]];
  check(r.m.every((m, j) => near(m.gM, want[j][0], 5e-5) && near(m.gV, want[j][1], 5e-5) && near(m.fatM, want[j][2], 5e-5)),
    '1. hand case: ' + r.m.map(m => [m.gM, m.gV, m.fatM].map(x => x.toFixed(4)).join('/')).join(', '));
  check(/exterior \+ interior stem/.test(r.m[0].method) && /2 interior stems/.test(r.m[1].method), '1. methods: exterior + interior stem, 2 interior stems');
  // 2.
  check(r.w.some(m => /each stem is a type \(k\) stringer/.test(m)) && r.w.some(m => /NEXT D beams/.test(m)), '2. the per-stem note and the NEXT D note');
  const basis = await p.evaluate(() => document.getElementById('llBasis').textContent);
  check(/NEXT F/.test(basis) && /3\.5\.4\.3/.test(basis) && /Dead loads/.test(basis), '2. the basis notes (NEXT F, MassDOT 3.5.4.3, dead loads per stem)');
  // 3.
  const stepsOf = async j => { await p.evaluate(j => { const s = document.getElementById('memberSelect'); s.value = String(j); s.dispatchEvent(new Event('change', { bubbles: true })); }, j);
    return p.evaluate(() => [...document.querySelectorAll('.calcstep')].map(e => e.textContent)); };
  let t = await stepsOf(0);
  check(t.some(x => /Exterior stem — lever rule/.test(x)) && t.some(x => /Exterior NEXT beam B1/.test(x)), '3. exterior beam: the lever-rule stem step and the beam sum');
  t = await stepsOf(1);
  check(t.some(x => /Interior NEXT beam B2/.test(x)) && !t.some(x => /Exterior stem/.test(x)), '3. interior beam: two interior stems, no exterior stem');
  check(await p.evaluate(() => document.querySelectorAll('.katex-error').length) === 0, '3. no KaTeX errors');
  const rawOf = async j => { await stepsOf(j); return p.evaluate(() => [...document.querySelectorAll('.calcstep .katex-html')].map(e => e.textContent).filter(x => /left\(|right\)|frac|begin\{|boxed/.test(x))); };
  const raw = [...(await rawOf(0)), ...(await rawOf(1))];
  check(!raw.length, '3. no raw LaTeX text in the rendered steps' + (raw.length ? ': ' + raw[0].slice(0, 120) : ''));
  // 4.
  const d = await p.evaluate(() => { const L = window.lldfLast, D = MD.distribute(L.p, L.R.geo), S = D.stems;
    const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
    return { trib: D.rows.map(r => r.trib), dc1: D.rows.map(r => r.deckDC1), gc: ((e => (e && +e.value > 0) ? +e.value : 0.150)(document.getElementById('uwConc'))), cls: D.rows.map(r => r.cls), Nst: S.rows.length,
      fold: D.rows.every((r, i) => ['dc1', 'dc2', 'dw', 'pl'].every(k => Math.abs(r[k] - S.rows[2 * i][k] - S.rows[2 * i + 1][k]) < 1e-12)),
      tot: [sum(D.rows, 'dc2'), sum(S.rows, 'dc2')], dlt: document.getElementById('dlSteps') ? document.getElementById('dlSteps').textContent : '' }; });
  check(d.Nst === 8 && near(d.trib[0], 11, 1e-9) && near(d.trib[1], 10, 1e-9), `4. 8 stems; tributary widths ${d.trib.map(x => x.toFixed(2)).join(' / ')} ft`);
  check(near(d.dc1[0], 11 * 8 / 12 * d.gc, 1e-12) && near(d.dc1[1], 10 * 8 / 12 * d.gc, 1e-12), `4. deck DC1 = w_trib t_s/12 γ_c: ${d.dc1.map(x => x.toFixed(3)).join(' / ')} klf`);
  check(d.fold && near(d.tot[0], d.tot[1], 1e-12), '4. each beam the sum of its two stems (DC1, DC2, DW, PL)');
  check(d.cls[0] === 'ext-curb' && d.cls[1] === 'interior' && d.cls[3] === 'ext-curb', '4. classes from the stems: ' + d.cls.join(', '));
  check(/NEXT F — each beam the sum of its two stems/.test(d.dlt) && /B1a/.test(d.dlt) && /B4b/.test(d.dlt), '4. Dead load tab: the stems (B1a … B4b) and the fold step');
  const repText = await p.evaluate(() => { const t = [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(e => /Report/.test(e.textContent)); if (t) t.click();
    return new Promise(res => setTimeout(() => res(document.body.innerText), 1500)); });
  check(/NEXT F: exterior stem/.test(repText) && /NEXT F: each beam the sum of its two stems/.test(repText) && !/NaN|undefined/.test(repText), '4. Report: the NEXT F topics and the stem table, no NaN / undefined');
  await p.evaluate(() => { const t = [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(e => /Summary|Results|Sheet/.test(e.textContent)); if (t) t.click(); });
  // 5.
  await set({ nextCC: 48 }); r = await get();
  const g48 = r.m[0].gM;
  check(!near(g48, want[0][0], 1e-4) && near(r.m[1].gM, want[1][0], 5e-5), `5. stems 48 in apart: exterior g_M ${g48.toFixed(4)} (was ${want[0][0]}); interior unchanged`);
  const snap = await p.evaluate(() => JSON.stringify(serialize(false)));
  check(JSON.parse(snap).inputs.type === 'next' && JSON.parse(snap).inputs.nextCC === 48, '5. saved: inputs.type next, inputs.nextCC 48');
  await set({ bridgeType: 'k', nextCC: 60 });
  await p.evaluate(s => { applyState(JSON.parse(s)); run(); }, snap); r = await get();
  check(r.p.type === 'next' && r.p.nextCC === 48 && near(r.m[0].gM, g48, 1e-12), '5. restored: type next, stems 48 in, same factors');
  await set({ owner: 'RIDOT', skew: 20 }); r = await get();
  check(r.w.some(m => /NEXT Type F beam is recommended for support skews up to 15°/.test(m)), '5. RIDOT, skew 20°: the 15° note');
  check(!errs.length, '5. no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) { F++; console.log('  FAIL ' + (e && e.stack || e)); }
await b.close();
console.log(`lldf-next: ${N - F} of ${N} checks passed`);
process.exit(F ? 1 : 0);
