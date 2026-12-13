// DIAFL (2026-12-12, engineer, on the DIAPHRAGM DETAILS sheet's CONNECTION PLATE view: "the girder cross section is not shown correctly"):
// engine/sheets.js diaDet0 view C drew each flange from 2 in left of the web to 2 in past the connection plate, both flanges alike (a
// stub, with no break line), so the web read off-centre and the bottom flange the same width as the top. After: each flange its full
// width and thickness, centred on the web. Drawing only, no computed value changes.
// Check (built-in project, diaphragms on, paper B, the last diaphragm details sheet, 4 of 4 since CAD-5
// (3 of 3 before): the connection plate view alone): the girder-layer rectangles are the
// web (D x t_w) and the two flanges; each flange's width : thickness = b_f : t_f of the section drawn, its centre on the web's centre line,
// and the view's scale (the web's height / D) gives the flange widths b_f (built-in: 16 in top and bottom).
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const W = load(), M = W.SBDModel, CF = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);

test('DIAFL: the connection plate view draws both flanges full width, centred on the web', () => {
  const P = J(M.defaultProject()); P.crossframes = { ...J(M.defaultCrossframes()), dia: { ...J(CF.DEF.dia), on: 'yes', shape: 'C12x20.7' } };
  const G = W.SBDDrawings.model(P), B = W.SBDSheets.build(G, null, { paper: 'B', date: '2026-12-12' }), s = B.sheets.filter(q => /^cf/.test(q.id)).pop();
  assert.ok(s && /\(4 OF 4\)/.test(s.title), 'the last diaphragm details sheet (4 of 4)');
  const R = B.D.E.slice(s.i0, s.iC).filter(e => e.l === 'S-GRDR' && e.pts.length === 4).map(e => { const xs = e.pts.map(p => p[0]), ys = e.pts.map(p => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
  assert.equal(R.length, 3, 'web and two flanges');
  const web = R.reduce((a, r) => (r.y1 - r.y0 > a.y1 - a.y0 ? r : a)), [bot, top] = R.filter(r => r !== web).sort((a, b) => a.y0 - b.y0), cx = (web.x0 + web.x1) / 2;
  const sec = G.girders.map(g => g.segs[0]).find(q => Math.abs((web.y1 - web.y0) / q.D - (web.x1 - web.x0) / q.tw) < 1e-6) || G.girders[0].segs[0], m = (web.y1 - web.y0) / sec.D;
  for (const [f, b, t, w] of [[bot, sec.botB, sec.botT, 'bottom'], [top, sec.topB, sec.topT, 'top']]) {
    close((f.x1 - f.x0) / m, b, 1e-6, `${w} flange width`); close((f.y1 - f.y0) / m, t, 1e-6, `${w} flange thickness`); close((f.x0 + f.x1) / 2, cx, 1e-6, `${w} flange centred on the web`); }
  close(bot.y1, web.y0, 1e-6, 'web on the bottom flange'); close(top.y0, web.y1, 1e-6, 'top flange on the web');
  console.log(`       web ${sec.D} x ${sec.tw} in; flanges ${sec.topB} x ${sec.topT} (top), ${sec.botB} x ${sec.botT} (bottom), centred`);
});
