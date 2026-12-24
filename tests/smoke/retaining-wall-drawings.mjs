#!/usr/bin/env node
// Retaining Wall Designer, Drawings tab: the drawing upgrades carried from Steel Bridge (2026-12-08; fixlog/Retaining Wall Designer.md
// RWLA, RWD16, RWLO, RWFL, RWSEL). Headless Chromium, file://, pinned libraries from tests/libs. Display / export only.
//   RWLA  every dimension has filled arrowheads (DIM ar = 1, style SDA<k>); every callout leader ends in an opaque SOLID arrowhead whose
//         tip is the leader's start on the part; the load arrows' heads are opaque.
//   RWD16 feet-inches to 1/16 in (rwdwFI(55.2) = 4'-7 3/16"; the S1 "ENDS … ABOVE THE JOINT" text of the default project).
//   RWLO  no callout leader starts in or crosses a text (TEXT entities and dimension texts) on any sheet, for several walls.
//   RWFL  section fills: Off = the sheets without any fill entity; Color / Hatch / Color + hatch add only background entities on
//         RW-CONC-FILL / RW-CONC-HATCH, before the concrete outline, every other entity the same as Off in order; the band SOLIDs
//         cover the outline's area; the Drawings tab's select writes retaincalcpro.dwgFill.v1; the DXF valid in every mode.
//   RWSEL tick sheets 1 and 3: "2 of N sheets selected"; Print selected prints those two; Download DXF of selected writes a valid file
//         with their titles only; the full DXF unchanged; a tick box does not preview its sheet; the ticks kept across a recalculation;
//         no storage key written by the ticks.
//   RVWG  (2026-12-23) no text overprints another text on any sheet, and no concrete, pile, bar, grade or water line runs through one,
//         for the walls below.
//   GRAVD (2026-12-23) the same checks on the three sheets of the mass-concrete gravity wall (RWGravityDraw), and its bearing sheet
//         against the results: the resultant, its distance from the toe and the largest pressure as printed.
//   0 console / page errors.
//   node tests/smoke/retaining-wall-drawings.mjs [--file <file or git ref>]
import { openPage, resolveFile } from '../lib.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) { if (!av[i].startsWith('--')) continue; const k = av[i].slice(2); args[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true; }
const TOOL = 'Retaining Wall Designer.html';
const SRC = resolveFile(args.file || TOOL, TOOL);
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) failures++; };

const CASES = [
  ['default (ACI)', {}],
  ['AASHTO', { design_basis: 'AASHTO' }],
  ['ACI shear key 12 in, passive', { use_shear_key: true, dk: 12, incl_passive: true }],
  ['pile-supported footing', { fnd_type: 'pile' }],
  ['sloped backfill 20°', { beta: 20, q_sur: 0 }],
  ['AASHTO shear key', { design_basis: 'AASHTO', use_shear_key: true, dk: 12 }],
  ['short wall, short toe', { Hs: 5, Lt: 1, Lh: 3, tf: 12, ts_bot: 10, ts_top: 10 }],
  ['no toe', { Lt: 0, Lh: 9 }],
  ['soil over the toe', { design_basis: 'AASHTO', Df_add: 2, Hs: 20, Lh: 12, Lt: 4, tf: 24, ts_bot: 24 }],
  ['piles, shear key, stem projection', { fnd_type: 'pile', use_shear_key: true, h_proj: 2 }],
  ['AASHTO piles, collision, variable height', { design_basis: 'AASHTO', fnd_type: 'pile', aashto_ct_enable: true, bar_enable: true, vh_enable: true }],
  ['water, slope, column', { beta: 10, wt_depth: 6, Hs: 14, col_DL: 6, col_WL: -8 }],
  ['AASHTO barrier, surcharge, slope, stem projection', { design_basis: 'AASHTO', aashto_ct_enable: true, bar_enable: true, q_sur: 200, beta: 10, h_proj: 2 }],
  ...[['ACI', {}], ['AASHTO', { design_basis: 'AASHTO' }], ['ACI, everything', { grav_use: 'existing', grav_tens: 'none', grav_loss: 2, beta: 10, wt_depth: 5, q_sur: 100, kh: 0.1, incl_passive: true, col_DL: 2 }],
    ['AASHTO, everything', { design_basis: 'AASHTO', grav_loss: 1, wt_depth: 5, q_sur: 100, kh: 0.1, incl_passive: true, aashto_ct_enable: true, bar_enable: true, aashto_ecc_limit: 'rock' }],
    ['Coulomb, no footing', { grav_ep: 'coulomb', grav_tf: 0, grav_Lt: 0, grav_Lh: 0, kh: 0.1 }], ['resultant outside the base', { grav_xb: 0, grav_Lt: 0, grav_Lh: 0, grav_H: 18, grav_tf: 0 }],
    ['28 ft high, slope, water', { grav_H: 28, grav_bt: 2, grav_xf: 0.25, grav_xb: 12, grav_tf: 36, grav_Lt: 2, grav_Lh: 2, grav_Df: 4, beta: 15, wt_depth: 14 }]].map(([n, o]) => ['gravity: ' + n, { wall_type: 'gravity', ...o }]),
];

/* in the page: the checks of one wall (the drawing built in each fill mode) */
const PAGE = async ([set]) => {
  for (const [k, v] of Object.entries(set)) { const el = document.getElementById(k); if (!el) return { missing: k }; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true })); }
  if (Object.keys(set).length) { if (typeof syncConditionalUI === 'function') syncConditionalUI(); onInputChange(); }
  await new Promise(r => setTimeout(r, 800));
  const r = window._R, out = { modes: {} };
  const box = (s, x, y, hh, j, rot) => { const w = String(s).length * hh * 0.9, a = (rot || 0) * Math.PI / 180, sh = j === 2 ? -w : j === 1 ? -w / 2 : 0, c = Math.cos(a), sn = Math.sin(a), x0 = x + sh * c, y0 = y + sh * sn;
    const P = [[x0, y0], [x0 + w * c, y0 + w * sn], [x0 - hh * sn, y0 + hh * c], [x0 + w * c - hh * sn, y0 + w * sn + hh * c]];
    return [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))]; };
  const segBox = (a, b, B) => { let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - B[0]], [dx, B[2] - a[0]], [-dy, a[1] - B[1]], [dy, B[3] - a[1]]]) { if (Math.abs(p) < 1e-12) { if (q < 0) return false; continue; } const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
    return t1 - t0 > 1e-6; };
  const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
  const strip = E => E.filter(e => !e.bg).map(e => JSON.stringify(e));
  let off = null;
  for (const mode of ['off', 'color', 'hatch', 'both']) {
    const B = rwdwBuild(r, { fill: mode }), E = B.D.E, txt = B.D.toDXF({ ltscale: 1, insunits: 1 });
    const o = { valid: SharedDxf.validate(txt).ok, n: E.length, sheets: B.S.map(s => s.id) };
    o.fillLayers = [...new Set(E.filter(e => e.bg).map(e => e.l))].sort();
    o.allBgOnFill = E.filter(e => e.bg).every(e => /^RW-CONC-(FILL|HATCH)$/.test(e.l)) && E.filter(e => /^RW-CONC-(FILL|HATCH)$/.test(e.l)).every(e => e.bg);
    if (mode === 'off') off = strip(E); else o.sameAsOff = JSON.stringify(strip(E)) === JSON.stringify(off);
    o.fillSolids = E.filter(e => e.bg && e.t === 'SOLID').map(e => ({ c: e.sc, fo: e.fo }));
    // per filled sheet: the fill entities before the first concrete outline (RW-CONC PL) of the sheet; band area = the outline's area
    o.order = []; o.areas = [];
    B.S.forEach(s => { const Es = E.slice(s.i0, s.i1), iF = Es.map(e => !!e.bg).lastIndexOf(true), iC = Es.findIndex(e => e.t === 'PL' && e.l === 'RW-CONC' && e.closed);
      if (iF >= 0) { o.order.push(iF < iC);
        if (mode !== 'hatch') { const sol = Es.filter(e => e.bg && e.t === 'SOLID').reduce((a, e) => a + area(e.pts), 0), outl = Es.filter(e => e.t === 'PL' && e.l === 'RW-CONC' && e.closed).reduce((a, e) => a + area(e.pts), 0);
          o.areas.push([+sol.toFixed(3), +outl.toFixed(3)]); } } });
    if (mode === 'color') {
      // RWLA: dimensions and leader arrowheads (on the Color build: the default)
      const dims = E.filter(e => e.t === 'DIM');
      o.dims = dims.length; o.dimsAr = dims.filter(e => e.ar === 1 && /^SDA/.test(e.ds)).length;
      o.dxfArrows = /\n\s*3\n\s*SDA\d+/.test('\n' + txt) || txt.includes('SDA');
      const ldr = E.filter(e => e.t === 'LINE' && e.l === 'RW-LEADER'), heads = E.filter(e => e.t === 'SOLID' && e.l === 'RW-LEADER');
      o.heads = heads.length; o.headsOpaque = heads.filter(e => e.op === 1).length;
      o.headsOnLeader = heads.filter(h => ldr.some(l => Math.hypot(l.pts[0][0] - h.pts[0][0], l.pts[0][1] - h.pts[0][1]) < 1e-9)).length;
      o.loadHeads = E.filter(e => e.t === 'SOLID' && /RW-(LOAD|SURCHARGE)/.test(e.l)).length; o.loadHeadsOpaque = E.filter(e => e.t === 'SOLID' && /RW-(LOAD|SURCHARGE)/.test(e.l) && e.op === 1).length;
      // RWLO: leaders vs texts, per sheet (its view: the entities before the border)
      o.cross = [];
      B.S.forEach(s => { const Es = E.slice(s.i0, s.ic), m = 0.005 * s.k, T = [];
        Es.forEach(e => { if (e.t === 'TEXT' && String(e.s).trim()) T.push([e.s, box(e.s, e.pts[0][0], e.pts[0][1], e.hh, e.j, e.rot)]);
          if (e.t === 'DIM') SharedDxf.dimGeo(e).g.forEach(q => { if (q.t === 'TEXT' && String(q.s).trim()) T.push([q.s, box(q.s, q.pts[0][0], q.pts[0][1], q.hh, q.j, q.rot)]); }); });
        Es.filter(e => e.t === 'LINE' && e.l === 'RW-LEADER').forEach(e => T.forEach(([t, b]) => { const Bx = [b[0] + m, b[1] + m, b[2] - m, b[3] - m];
          if (segBox(e.pts[0], e.pts[1], Bx)) o.cross.push(s.id + ': "' + t + '"'); })); });
      // RVWG: texts over texts (widths at 0.62 of the height per character, about the drawn width), pile lines through texts
      o.over = []; const V = B.S.map(s => ({ id: s.id, k: s.k, Es: E.slice(s.i0, s.ic) }));
      if (r.gravity) for (const id of ['section', 'loads', 'notes']) { const F = rwdwBuild(r, { fig: id }), s = F.S[0]; V.push({ id: 'figure ' + id, k: s.k, Es: F.D.E.slice(s.i0, s.iv || s.ic) }); }   // GRAVD: the figures of the tabs and the Report
      V.forEach(s => { const Es = s.Es, T = [], tb = (q, a = 0.62) => { const w = String(q.s).length * q.hh * a, r0 = (q.rot || 0) * Math.PI / 180, c = Math.cos(r0), n = Math.sin(r0), sh = q.j === 2 ? -w : q.j === 1 ? -w / 2 : 0, x0 = q.pts[0][0] + sh * c, y0 = q.pts[0][1] + sh * n;
          const X = [x0, x0 + w * c, x0 - q.hh * n, x0 + w * c - q.hh * n], Y = [y0, y0 + w * n, y0 + q.hh * c, y0 + w * n + q.hh * c]; return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
        Es.forEach(e => { if (e.t === 'TEXT' && String(e.s).trim()) T.push([e.s, tb(e), e.rot % 90]); if (e.t === 'DIM') SharedDxf.dimGeo(e).g.forEach(q => { if (q.t === 'TEXT' && String(q.s).trim()) T.push([q.s, tb(q), 0]); }); });
        const m = 0.01 * s.k;
        for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const [a, A, ra] = T[i], [b2, C2, rb] = T[j]; if (ra || rb) continue;
          if (Math.min(A[2], C2[2]) - Math.max(A[0], C2[0]) > m && Math.min(A[3], C2[3]) - Math.max(A[1], C2[1]) > m) o.over.push(s.id + ': "' + a + '" / "' + b2 + '"'); }
        Es.filter(e => (e.t === 'LINE' || e.t === 'PL') && !e.bg && /^RW-(CONC|HIDDEN|SOIL|GRADE|REBAR|WATER)$/.test(e.l)).forEach(e => e.pts.slice(1).forEach((q, i) => T.forEach(([t, b, ro]) => { if (!ro && segBox(e.pts[i], q, [b[0] + m, b[1] + m, b[2] - m, b[3] - m])) o.over.push(s.id + ': ' + e.l + ' line through "' + t + '"'); }))); });
      o.fi = [rwdwFI(55.2), rwdwFI(11.97), rwdwFI(-55.2)];
      if (r.gravity) { const gv = RWGravityDraw.combos(r).gov, z = RWGravityDraw.zone(r, gv.c), s2 = B.S[1], tx = E.slice(s2.i0, s2.ic).filter(e => e.t === 'TEXT').map(e => String(e.s));
        o.grav = { base: tx.find(t => /GOVERNS BEARING/.test(t)) || '', R: tx.find(t => /^R = /.test(t)) || '', q: z ? z.max / 1000 : null, V: gv.c.V / 1000, xR: gv.c.xR, rows: tx.filter(t => /^\d+$/.test(t)).length, eq: r.g.kh > 0 && !r.isAASHTO, eqTx: E.some(e => e.t === 'TEXT' && /1\.0E/.test(e.s)), loads: RWGravityDraw.loads(r).length }; }
      o.s1Ends = (E.find(e => e.t === 'TEXT' && /^ENDS .* ABOVE THE JOINT$/.test(e.s)) || {}).s || '';
    }
    out.modes[mode] = o;
  }
  return out;
};

for (const [name, set] of CASES) {
  const { b, p, errs } = await openPage(SRC.file);
  await p.waitForFunction(() => window._R && typeof rwdwBuild === 'function', null, { timeout: 60000 });
  const o = await p.evaluate(PAGE, [set]);
  await b.close();
  console.log(name);
  if (o.missing) { check(false, 'input not found: ' + o.missing); continue; }
  const M = o.modes, C = M.color;
  check(Object.values(M).every(m => m.valid), 'DXF valid in every fill mode');
  check(M.off.fillLayers.length === 0, 'Off: no fill entity');
  for (const md of ['color', 'hatch', 'both']) {
    const m = M[md], want = md === 'color' ? ['RW-CONC-FILL'] : md === 'hatch' ? ['RW-CONC-HATCH'] : ['RW-CONC-FILL', 'RW-CONC-HATCH'];
    check(JSON.stringify(m.fillLayers) === JSON.stringify(want) && m.allBgOnFill, `${md}: background entities on ${want.join(', ')} only (${m.fillLayers.join(', ')})`);
    check(m.sameAsOff, `${md}: every other entity the same as Off, in order`);
    const gr = !!C.grav;
    check(m.order.length === (gr ? 1 : 2) && m.order.every(Boolean), `${md}: ${gr ? 'sheet 1' : 'sheets 1 and 2'} filled, the fill before the concrete outline (${JSON.stringify(m.order)})`);
    if (md !== 'hatch') { const op = md === 'color' ? 0.5 : 0.3;
      check(m.fillSolids.length > 0 && m.fillSolids.every(f => f.c === '#8f9aa5' && f.fo === op), `${md}: fill SOLIDs #8f9aa5 at ${op}`);
      check(m.areas.every(([a1, a2]) => Math.abs(a1 - a2) < 1e-6 * Math.max(1, a2)), `${md}: the band SOLIDs cover the outline's area ${JSON.stringify(m.areas)}`); }
  }
  check(C.dims > 0 && C.dimsAr === C.dims && C.dxfArrows, `RWLA: ${C.dimsAr} of ${C.dims} dimensions with arrowheads (style SDA)`);
  check(C.heads >= (C.grav ? 3 : 12) && C.headsOpaque === C.heads && C.headsOnLeader === C.heads, `RWLA: ${C.heads} leader arrowheads, opaque, tip at a leader's start`);
  check(C.loadHeads > 0 && C.loadHeadsOpaque === C.loadHeads, `RWLA: ${C.loadHeads} load arrowheads opaque`);
  check(C.cross.length === 0, `RWLO: no leader starts in or crosses a text${C.cross.length ? ': ' + C.cross.slice(0, 6).join('; ') : ''}`);
  check(C.over.length === 0, `RVWG: no text over another text, no concrete, pile, bar, grade or water line through a text${C.over.length ? ': ' + [...new Set(C.over)].slice(0, 8).join('; ') : ''}`);
  if (C.grav) { const g = C.grav, F2 = x => (Math.round(x * 100) / 100).toFixed(2);
    check(M.off.sheets.join() === 'section,loads,notes', 'GRAVD: three sheets: ' + M.off.sheets.join(', '));
    check(g.q == null ? /OUTSIDE THE BASE/.test(g.base) && !g.R : g.base.includes('Q = ' + F2(g.q) + ' KSF') && g.R === 'R = ' + F2(g.V) + ' K/FT', `GRAVD: base pressure as computed: ${g.base} ${g.R}`);
    check(g.rows >= g.loads, `GRAVD: ${g.loads} loads numbered`);
    check(g.eq === g.eqTx, 'GRAVD: the notes name the seismic concrete combinations only with k_h (ACI): ' + g.eqTx); }
  if (name.startsWith('default')) {
    check(JSON.stringify(C.fi) === JSON.stringify(['4\'-7 3/16"', '1\'-0"', '-4\'-7 3/16"']), `RWD16: rwdwFI(55.2, 11.97, -55.2) = ${C.fi.join(', ')}`);
    check(C.s1Ends === 'ENDS 7\'-2 13/16" ABOVE THE JOINT', `RWD16: ${C.s1Ends}`);
  }
  check(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
}

// the Drawings tab: the fill select, the sheet selection
{
  console.log('Drawings tab: Section fills and sheet selection');
  const { b, p, errs } = await openPage(SRC.file);
  await p.waitForFunction(() => window._R && typeof rwdwRender === 'function', null, { timeout: 60000 });
  const ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
  await p.click('.tab-btn[data-tab="drawings"]'); await p.waitForSelector('#rwdwPrintSel');
  await p.evaluate(() => { window.__prints = 0; window.print = () => { window.__prints++; }; window.__dl = []; const d0 = SharedDxf.download; SharedDxf.download = (t, n) => { window.__dl.push({ t, n }); }; });
  const s0 = await p.evaluate(() => ({ n: RWDW.B.S.length, txt: document.getElementById('rwdwSelN').textContent, dis: document.getElementById('rwdwPrintSel').disabled, fill: document.getElementById('rwdwFill').value, cur: RWDW.cur }));
  check(s0.txt === '0 of ' + s0.n + ' sheets selected' && s0.dis, `nothing ticked: "${s0.txt}", Print selected disabled`);
  check(s0.fill === 'color', 'Section fills shows Color (the default)');
  await p.click('input[data-rwsel="section"]'); await p.click('input[data-rwsel="loads"]');
  const s1 = await p.evaluate(() => ({ txt: document.getElementById('rwdwSelN').textContent, btn: document.getElementById('rwdwPrintSel').textContent, cur: RWDW.cur, head: document.getElementById('rwdwSelHead').indeterminate }));
  check(s1.txt === '2 of ' + s0.n + ' sheets selected' && s1.btn === 'Print selected (2)' && s1.head, `ticked 1 and 3: "${s1.txt}", "${s1.btn}", header box indeterminate`);
  check(s1.cur === s0.cur, 'a tick box does not preview its sheet');
  await p.click('#rwdwPrintSel');
  const pr = await p.evaluate(() => ({ n: document.querySelectorAll('#sdx-print .sdx-sheet').length, prints: window.__prints, t: [...document.querySelectorAll('#sdx-print .sdx-sheet')].map(e => e.textContent).join(' | ') }));
  check(pr.n === 2 && pr.prints === 1, `Print selected: print box with 2 sheets, window.print called (${pr.n}, ${pr.prints})`);
  check(/TYPICAL WALL SECTION/.test(pr.t) && /LOADS AND BEARING/.test(pr.t) && !/REINFORCEMENT DETAILS/.test(pr.t), 'the two printed sheets are sheets 1 and 3');
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await p.click('#rwdwDxfSel'); await p.click('#rwdwDxf');
  const dx = await p.evaluate(() => window.__dl.map(d => ({ n: d.n, ok: SharedDxf.validate(d.t).ok, len: d.t.length, sec: d.t.includes('TYPICAL WALL SECTION'), reb: d.t.includes('REINFORCEMENT DETAILS AND BAR SCHEDULE'), lds: d.t.includes('LOADS AND BEARING PRESSURE DIAGRAM'), notes: d.t.includes('WALL ELEVATION AND GENERAL NOTES'), same: d.t === RWDW.B.D.toDXF({ ltscale: 1, insunits: 1 }) })));
  check(dx.length === 2 && /_sheets_1_3\.dxf$/.test(dx[0].n) && dx[0].ok && dx[0].sec && dx[0].lds && !dx[0].reb && !dx[0].notes, `DXF of selected: ${dx[0] && dx[0].n}, valid, sheets 1 and 3 only (${dx[0] && dx[0].len} chars)`);
  check(dx[1] && /_sheets\.dxf$/.test(dx[1].n) && dx[1].ok && dx[1].same && dx[1].len > dx[0].len, `full DXF unchanged (${dx[1] && dx[1].n})`);
  // kept across a recalculation (the Drawings tab redrawn)
  await p.evaluate(async () => { const el = document.getElementById('Hs'); el.value = 13; el.dispatchEvent(new Event('change', { bubbles: true })); onInputChange(); await new Promise(r => setTimeout(r, 800)); rwdwRender(window._R); });
  const s2 = await p.evaluate(() => document.getElementById('rwdwSelN').textContent);
  check(s2 === '2 of ' + s0.n + ' sheets selected', `ticks kept across a recalculation: "${s2}"`);
  await p.click('#rwdwSelAll'); const s3 = await p.evaluate(() => document.getElementById('rwdwSelN').textContent);
  await p.click('#rwdwSelNone'); const s4 = await p.evaluate(() => document.getElementById('rwdwSelN').textContent);
  check(s3 === s0.n + ' of ' + s0.n + ' sheets selected' && s4 === '0 of ' + s0.n + ' sheets selected', `All / None: "${s3}", "${s4}"`);
  const ls1 = await p.evaluate(() => Object.keys(localStorage).sort());
  check(JSON.stringify(ls1.filter(k => !ls0.includes(k) && !/^retaincalcpro\.(autosave|dwgSheet)/.test(k))) === '[]', 'no storage key written by the ticks');
  await p.selectOption('#rwdwFill', 'hatch');
  const f = await p.evaluate(() => ({ v: localStorage.getItem('retaincalcpro.dwgFill.v1'), sel: document.getElementById('rwdwFill').value, n: RWDW.B.D.E.filter(e => e.l === 'RW-CONC-HATCH').length, c: RWDW.B.D.E.filter(e => e.l === 'RW-CONC-FILL').length }));
  check(f.v === 'hatch' && f.sel === 'hatch' && f.n > 0 && f.c === 0, `Section fills Hatch: key retaincalcpro.dwgFill.v1 = ${f.v}, the sheets redrawn stippled (${f.n} entities), no colour`);
  await p.evaluate(() => localStorage.removeItem('retaincalcpro.dwgFill.v1'));
  check(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
