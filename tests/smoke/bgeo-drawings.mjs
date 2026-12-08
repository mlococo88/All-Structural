#!/usr/bin/env node
// Bridge Geometry, Drawings tab: the drawing upgrades carried from Steel Bridge (2026-12-08; fixlog/Bridge Geometry.md BGLA, BGD16,
// BGLO, BGFL, BGSEL). Headless Chromium, file://, pinned libraries from tests/libs. Display / export only.
//   BGLA  every dimension has filled arrowheads (DIM ar = 1, style SDA<k>; DXF dimension style SDA…).
//   BGD16 dimension texts in feet-inches to 1/16 in (SharedDxf.fmtFtIn16; the typical-section OUT TO OUT of each bridge equals
//         fmtFtIn16 of the measured deck width).
//   BGLO  no leader (the profile's bearing-line label leaders, BGDL) starts in or crosses a text (TEXT entities and dimension texts),
//         on any sheet, for the demo bridge and the 5 examples.
//   BGFL  section fills: Off = no fill entity; Color / Hatch / Color + hatch add only background entities on BG-DECK-FILL / BG-DECK-HATCH,
//         before the deck slab outline of each typical section, every other entity the same as Off in order; the band SOLIDs cover the
//         slab's area; the Drawings tab's select writes bridgeGeomEngine.dwgFill.v1; the DXF valid in every mode.
//   BGSEL tick sheets 1 and 3: "2 of N sheets selected"; Print selected prints those two; Download DXF of selected writes a valid file
//         with their titles only; the full DXF unchanged; a tick box does not preview its sheet; the range box "1-2, 4"; the ticks kept
//         across a recalculation; no storage key written by the ticks.
//   0 console / page errors (map tiles aside).
//   node tests/smoke/bgeo-drawings.mjs [--file <file or git ref>]
import { openPage, resolveFile } from '../lib.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) { if (!av[i].startsWith('--')) continue; const k = av[i].slice(2); args[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true; }
const TOOL = 'Bridge Geometry.html';
const SRC = resolveFile(args.file || TOOL, TOOL);
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) failures++; };
const noise = e => /Failed to load resource/.test(e);   // map tiles (no network in the test kit)
const ready = p => p.waitForFunction(() => typeof ENG !== 'undefined' && ENG && typeof bgdwBuild === 'function', null, { timeout: 60000 });

/* in the page: the checks of one bridge (the drawing built in each fill mode); ex = '' (the demo) or the Load example value */
const PAGE = async ex => {
  if (ex) { const sel = document.getElementById('bg_example'); sel.value = ex; sel.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 900)); }
  const out = { modes: {} };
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
    const B = bgdwBuild({ fill: mode }), E = B.D.E, txt = B.D.toDXF({ ltscale: 1 });
    const o = { valid: SharedDxf.validate(txt).ok, n: E.length, sheets: B.S.map(s => s.id) };
    o.fillLayers = [...new Set(E.filter(e => e.bg).map(e => e.l))].sort();
    o.allBgOnFill = E.filter(e => e.bg).every(e => /^BG-DECK-(FILL|HATCH)$/.test(e.l)) && E.filter(e => /^BG-DECK-(FILL|HATCH)$/.test(e.l)).every(e => e.bg);
    if (mode === 'off') off = strip(E); else o.sameAsOff = JSON.stringify(strip(E)) === JSON.stringify(off);
    o.fillSolids = E.filter(e => e.bg && e.t === 'SOLID').map(e => ({ c: e.sc, fo: e.fo }));
    o.secSheets = B.S.filter(s => /^sec/.test(s.id)).length;
    o.order = []; o.areas = [];
    B.S.forEach(s => { const Es = E.slice(s.i0, s.i1), iF = Es.map(e => !!e.bg).lastIndexOf(true), iC = Es.findIndex(e => e.t === 'PL' && e.l === 'BG-SECTION' && e.closed);
      if (iF >= 0) { o.order.push(/^sec/.test(s.id) && iF < iC);
        if (mode !== 'hatch') { const sol = Es.filter(e => e.bg && e.t === 'SOLID').reduce((a, e) => a + area(e.pts), 0), outl = Es.filter(e => e.t === 'PL' && e.l === 'BG-SECTION' && e.closed).reduce((a, e) => a + area(e.pts), 0);
          o.areas.push([+sol.toFixed(3), +outl.toFixed(3)]); } } });
    if (mode === 'color') {
      const dims = E.filter(e => e.t === 'DIM');
      o.dims = dims.length; o.dimsAr = dims.filter(e => e.ar === 1 && /^SDA/.test(e.ds)).length; o.dxfArrows = txt.includes('SDA');
      o.dimTxt = dims.map(e => e.s);
      // BGD16: the OUT TO OUT of each typical section = fmtFtIn16(the measured width)
      o.o2o = B.S.filter(s => /^sec/.test(s.id)).map(s => { const d = E.slice(s.i0, s.i1).find(e => e.t === 'DIM' && /OUT TO OUT/.test(e.s)); return d ? [d.s, SharedDxf.fmtFtIn16(d.meas) + ' OUT TO OUT'] : null; });
      // BGLO: the leaders (open 4-point polylines on BG-TEXT: the BGDL label leaders) vs every text of their sheet
      o.cross = []; o.leaders = 0;
      B.S.forEach(s => { const Es = E.slice(s.i0, s.i1), m = 0.005 * s.k, T = [];
        Es.forEach(e => { if (e.t === 'TEXT' && String(e.s).trim()) T.push([e.s, box(e.s, e.pts[0][0], e.pts[0][1], e.hh, e.j, e.rot)]);
          if (e.t === 'DIM') SharedDxf.dimGeo(e).g.forEach(q => { if (q.t === 'TEXT' && String(q.s).trim()) T.push([q.s, box(q.s, q.pts[0][0], q.pts[0][1], q.hh, q.j, q.rot)]); }); });
        Es.filter(e => e.t === 'PL' && e.l === 'BG-TEXT' && !e.closed && e.pts.length === 4).forEach(e => { o.leaders++;
          for (let i = 0; i + 1 < e.pts.length; i++) T.forEach(([t, b]) => { const Bx = [b[0] + m, b[1] + m, b[2] - m, b[3] - m];
            if (segBox(e.pts[i], e.pts[i + 1], Bx)) o.cross.push(s.id + ': "' + t + '"'); }); }); });
    }
    out.modes[mode] = o;
  }
  return out;
};

const EX = ['', '0', '1', '2', '3', '4'];
for (const ex of EX) {
  const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
  await ready(p); await p.waitForTimeout(600);
  const o = await p.evaluate(PAGE, ex);
  await b.close();
  console.log(ex === '' ? 'demo bridge' : 'example ' + (+ex + 1));
  const M = o.modes, C = M.color;
  check(Object.values(M).every(m => m.valid), 'DXF valid in every fill mode');
  check(M.off.fillLayers.length === 0, 'Off: no fill entity');
  for (const md of ['color', 'hatch', 'both']) {
    const m = M[md], want = md === 'color' ? ['BG-DECK-FILL'] : md === 'hatch' ? ['BG-DECK-HATCH'] : ['BG-DECK-FILL', 'BG-DECK-HATCH'];
    check(JSON.stringify(m.fillLayers) === JSON.stringify(want) && m.allBgOnFill, `${md}: background entities on ${want.join(', ')} only (${m.fillLayers.join(', ')})`);
    check(m.sameAsOff, `${md}: every other entity the same as Off, in order`);
    check(m.order.length === m.secSheets && m.secSheets > 0 && m.order.every(Boolean), `${md}: the ${m.secSheets} typical section sheet(s) filled, the fill before the slab outline`);
    if (md !== 'hatch') { const op = md === 'color' ? 0.5 : 0.3;
      check(m.fillSolids.length > 0 && m.fillSolids.every(f => f.c === '#8f9aa5' && f.fo === op), `${md}: fill SOLIDs #8f9aa5 at ${op}`);
      check(m.areas.every(([a1, a2]) => Math.abs(a1 - a2) < 1e-6 * Math.max(1, a2)), `${md}: the band SOLIDs cover the slab's area ${JSON.stringify(m.areas)}`); }
  }
  check(C.dims > 0 && C.dimsAr === C.dims && C.dxfArrows, `BGLA: ${C.dimsAr} of ${C.dims} dimensions with arrowheads (style SDA)`);
  check(C.o2o.length > 0 && C.o2o.every(q => q && q[0] === q[1]), `BGD16: OUT TO OUT to 1/16 in: ${C.o2o.map(q => q && q[0]).join('; ')}`);
  check(C.dimTxt.every(t => !/\d\/(?!16"|8"|4"|2")\d+"/.test(t)), 'BGD16: dimension fractions in 1/16 in steps');
  check(C.cross.length === 0, `BGLO: no leader (${C.leaders}) starts in or crosses a text${C.cross.length ? ': ' + C.cross.slice(0, 6).join('; ') : ''}`);
  check(errs.filter(e => !noise(e)).length === 0, 'no console errors' + (errs.length ? ': ' + errs.filter(e => !noise(e)).slice(0, 3).join(' | ') : ''));
}

// BGD16: the format itself and a run that does not add up (runText)
{
  const { b, p } = await openPage(SRC.file, { vw: 1280, vh: 900 }); await ready(p);
  const f = await p.evaluate(() => [SharedDxf.fmtFtIn16(102.06), SharedDxf.fmtFtIn(102.06), SharedDxf.runText(3, 100.03, SharedDxf.fmtFtIn16).t]);
  check(f[0] === '8\'-6 1/16"' && f[1] === '8\'-6"', `fmtFtIn16(102.06 in) = ${f[0]} (fmtFtIn before: ${f[1]})`);
  check(f[2] === '3@8\'-4" = 25\'-0"', `a run of 3 x 100.03 in: ${f[2]}`);
  await b.close();
}

// the Drawings tab: the fill select, the sheet selection
{
  console.log('Drawings tab: Section fills and sheet selection');
  const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
  await ready(p); await p.waitForTimeout(600);
  const ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
  await p.click('.tabbtn[data-tab="drawings"]'); await p.waitForSelector('#bgdwPrintSel');
  await p.evaluate(() => { window.__prints = 0; window.print = () => { window.__prints++; }; window.__dl = []; SharedDxf.download = (t, n) => { window.__dl.push({ t, n }); }; });
  const s0 = await p.evaluate(() => ({ n: BGDW.B.S.length, ids: BGDW.B.S.map(s => s.id), titles: BGDW.B.S.map(s => s.title), txt: document.getElementById('bgdwSelN').textContent, dis: document.getElementById('bgdwPrintSel').disabled, fill: document.getElementById('bgdwFill').value, cur: BGDW.cur }));
  check(s0.txt === '0 of ' + s0.n + ' sheets selected' && s0.dis, `nothing ticked: "${s0.txt}", Print selected disabled`);
  check(s0.fill === 'color', 'Section fills shows Color (the default)');
  await p.click(`input[data-bgsel="${s0.ids[0]}"]`); await p.click(`input[data-bgsel="${s0.ids[2]}"]`);
  const s1 = await p.evaluate(() => ({ txt: document.getElementById('bgdwSelN').textContent, btn: document.getElementById('bgdwPrintSel').textContent, cur: BGDW.cur, head: document.getElementById('bgdwSelHead').indeterminate }));
  check(s1.txt === '2 of ' + s0.n + ' sheets selected' && s1.btn === 'Print selected (2)' && s1.head, `ticked 1 and 3: "${s1.txt}", "${s1.btn}", header box indeterminate`);
  check(s1.cur === s0.cur, 'a tick box does not preview its sheet');
  await p.click('#bgdwPrintSel');
  const pr = await p.evaluate(() => ({ n: document.querySelectorAll('#sdx-print .sdx-sheet').length, prints: window.__prints, t: [...document.querySelectorAll('#sdx-print .sdx-sheet')].map(e => e.textContent).join(' | ') }));
  check(pr.n === 2 && pr.prints === 1, `Print selected: print box with 2 sheets, window.print called (${pr.n}, ${pr.prints})`);
  check(/TYPICAL SECTION/.test(pr.t) && !/PROFILE ALONG PGL/.test(pr.t), `the two printed sheets are sheets 1 and 3 (${s0.titles[0]}, ${s0.titles[2]})`);
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await p.click('#bgdwDxfSel'); await p.click('#bgdwDxf');
  const dx = await p.evaluate(() => window.__dl.map(d => ({ n: d.n, ok: SharedDxf.validate(d.t).ok, len: d.t.length, prof: d.t.includes('PROFILE ALONG PGL'), sec: d.t.includes('TYPICAL SECTION'), same: d.t === BGDW.B.D.toDXF({ ltscale: 1 }) })));
  check(dx.length === 2 && /_sheets_1_3\.dxf$/.test(dx[0].n) && dx[0].ok && dx[0].sec && !dx[0].prof, `DXF of selected: ${dx[0] && dx[0].n}, valid, sheets 1 and 3 only (${dx[0] && dx[0].len} chars)`);
  check(dx[1] && /_sheets\.dxf$/.test(dx[1].n) && dx[1].ok && dx[1].same && dx[1].len > dx[0].len, `full DXF unchanged (${dx[1] && dx[1].n})`);
  // kept across a recalculation (the Drawings tab redrawn)
  await p.evaluate(async () => { compute(); await new Promise(r => setTimeout(r, 500)); bgdwRender(); });
  const s2 = await p.evaluate(() => document.getElementById('bgdwSelN').textContent);
  check(s2 === '2 of ' + s0.n + ' sheets selected', `ticks kept across a recalculation: "${s2}"`);
  await p.fill('#bgdwSelRange', '1-2, 4'); await p.press('#bgdwSelRange', 'Enter');
  const s5 = await p.evaluate(() => ({ t: document.getElementById('bgdwSelN').textContent, ids: BGDW.B.S.filter(s => BGDW.sel.has(s.id)).map(s => BGDW.B.S.indexOf(s) + 1) }));
  check(JSON.stringify(s5.ids) === '[1,2,4]', `range "1-2, 4": sheets ${s5.ids.join(', ')} ticked ("${s5.t}")`);
  await p.click('#bgdwSelAll'); const s3 = await p.evaluate(() => document.getElementById('bgdwSelN').textContent);
  await p.click('#bgdwSelNone'); const s4 = await p.evaluate(() => document.getElementById('bgdwSelN').textContent);
  check(s3 === s0.n + ' of ' + s0.n + ' sheets selected' && s4 === '0 of ' + s0.n + ' sheets selected', `All / None: "${s3}", "${s4}"`);
  const ls1 = await p.evaluate(() => Object.keys(localStorage).sort());
  const newKeys = ls1.filter(k => !ls0.includes(k));
  check(newKeys.every(k => /^bridgeGeomEngine\.(project|dwgSheet|autosave)/.test(k)), 'no storage key written by the ticks ' + JSON.stringify(newKeys));
  await p.selectOption('#bgdwFill', 'hatch');
  const f = await p.evaluate(() => ({ v: localStorage.getItem('bridgeGeomEngine.dwgFill.v1'), sel: document.getElementById('bgdwFill').value, n: BGDW.B.D.E.filter(e => e.l === 'BG-DECK-HATCH').length, c: BGDW.B.D.E.filter(e => e.l === 'BG-DECK-FILL').length }));
  check(f.v === 'hatch' && f.sel === 'hatch' && f.n > 0 && f.c === 0, `Section fills Hatch: key bridgeGeomEngine.dwgFill.v1 = ${f.v}, the sheets redrawn stippled (${f.n} entities), no colour`);
  await p.evaluate(() => localStorage.removeItem('bridgeGeomEngine.dwgFill.v1'));
  check(errs.filter(e => !noise(e)).length === 0, 'no console errors' + (errs.length ? ': ' + errs.filter(e => !noise(e)).slice(0, 3).join(' | ') : ''));
  await b.close();
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
