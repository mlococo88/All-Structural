// CAD-2 (2026-12-12): MassDOT section symbols (Bridge Manual Part I 4.2.1.1: sections numbered 1, 2, 3 ... from the start to the end of the
// drawings, no number repeated; Part II Dwg 3.3.3 / 3.6.2 / 3.6.3: a circle split by a line, the number above, the sheet of the other end
// below, "-" on the same sheet). The field splice sections (one per splice) and the diaphragm connection section were titled SECTION A-A,
// each cut marked with two arrows lettered A. After: each cut is a bubble with a solid direction triangle, each title SECTION with the
// same bubble; engine/sheets.js secNumbers fills the bubbles after every sheet is drawn. Drawing only, no computed value changes.
// Check (built-in project, results on, 4 field splices):
//   paper D: sections 1 to 4 = FS1 to FS4 in sheet order, cut and section on one sheet ("-" in both bubbles);
//   paper B: each splice's cut on its elevation sheet (n OF 3 before the details), its section on the details sheet: each bubble names
//            the other's sheet;
//   diaphragms on (paper D): the diaphragm section numbered after the 4 splice sections (5), cut and section on one sheet.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const W = load(), M = W.SBDModel, CF = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
const tagsOf = B => { const T = []; B.sheets.forEach(s => { for (let i = s.i0; i < s.i1; i++) { const e = B.D.E[i]; if (e.sec) T.push({ ...e.sec, s: e.s, n: s.n, title: s.title }); } }); return T; };
const pairs = T => { const by = new Map(); T.forEach(t => { const o = by.get(t.key) || {}; (o[t.role] = o[t.role] || {})[t.part] = t.s; o[t.role].n = t.n; by.set(t.key, o); }); return by; };

test('CAD-2: field splice sections numbered in sheet order, the bubbles name the other sheet (paper D and B)', () => {
  const P = M.defaultProject(), G = W.SBDDrawings.model(P), RS = W.SBDSheets.results(P, G);
  for (const paper of ['D', 'B']) {
    const B = W.SBDSheets.build(G, RS, { paper, date: '2026-12-12' }), T = tagsOf(B), by = pairs(T), keys = [...by.keys()];
    assert.deepEqual(keys, ['FS1', 'FS2', 'FS3', 'FS4'].map(n => keys.find(k => k.startsWith(`spl:${n} `))), `${paper}: the splices in order`);
    let nPrev = 0;
    keys.forEach((k, i) => { const o = by.get(k);
      assert.equal(o.cut.n === undefined, false, `${paper} ${k}: a cut`); assert.equal(o.title.n === undefined, false, `${paper} ${k}: a title`);
      assert.equal(T.find(t => t.key === k && t.role === 'cut' && t.part === 'n').s, String(i + 1), `${paper} ${k}: number`);
      assert.equal(T.find(t => t.key === k && t.role === 'title' && t.part === 'n').s, String(i + 1), `${paper} ${k}: the title's number`);
      const cS = T.find(t => t.key === k && t.role === 'cut').n, tS = T.find(t => t.key === k && t.role === 'title').n;
      assert.ok(cS >= nPrev && tS >= cS, `${paper} ${k}: in sheet order (cut ${cS}, section ${tS})`); nPrev = tS;
      const cSh = T.find(t => t.key === k && t.role === 'cut' && t.part === 'sh').s, tSh = T.find(t => t.key === k && t.role === 'title' && t.part === 'sh').s;
      if (paper === 'D') { assert.equal(cS, tS, `D ${k}: one sheet`); assert.equal(cSh, '-'); assert.equal(tSh, '-'); }
      else { assert.notEqual(cS, tS, `B ${k}: the details on a sheet of their own`); assert.equal(cSh, String(tS), `B ${k}: the cut names the section's sheet`); assert.equal(tSh, String(cS), `B ${k}: the title names the cut's sheet`);
        assert.match(B.sheets[tS - 1].title, /FIELD SPLICE/, `B ${k}: sheet ${tS} is a splice sheet`); }
    });
    // no lettered section left; each section's title SECTION is drawn
    const texts = B.D.E.filter(e => e.t === 'TEXT').map(e => e.s);
    assert.ok(!texts.includes('SECTION A-A'), `${paper}: no SECTION A-A`);
    assert.ok(texts.filter(s => s === 'SECTION').length >= 4, `${paper}: the SECTION titles`);
    console.log(`       paper ${paper}: ${keys.map(k => { const c = T.find(t => t.key === k && t.role === 'cut'), s = T.find(t => t.key === k && t.role === 'title'); return `${k.split(' ')[0].slice(4)} = SECTION ${T.find(t => t.key === k && t.part === 'n').s} (cut sheet ${c.n}, drawn sheet ${s.n})`; }).join('; ')}`);
  }
});

test('CAD-2: the diaphragm connection section numbered after the splice sections, cut and section on one sheet', () => {
  const P = J(M.defaultProject()); P.crossframes = { ...J(M.defaultCrossframes()), dia: { ...J(CF.DEF.dia), on: 'yes', shape: 'C12x20.7' } };
  const G = W.SBDDrawings.model(P), B = W.SBDSheets.build(G, W.SBDSheets.results(P, G), { paper: 'D', date: '2026-12-12' }), T = tagsOf(B);
  const d = T.filter(t => t.key === 'dia');
  assert.deepEqual(d.map(t => `${t.role}/${t.part}=${t.s}`), ['cut/n=5', 'cut/sh=-', 'title/n=5', 'title/sh=-']);
  assert.ok(d.every(t => /DIAPHRAGM DETAILS/.test(t.title)), 'on the diaphragm details sheet');
  // the cut's triangle: one opaque SOLID on the dimension layer pointing down (the section looks down), its apex below its base
  const s = B.sheets.find(q => q.n === d[0].n), cut = B.D.E.findIndex((e, i) => i >= s.i0 && e.sec && e.sec.key === 'dia');
  const tri = B.D.E.slice(cut, cut + 4).find(e => e.t === 'SOLID'); assert.ok(tri, 'the direction triangle');
  const ys = tri.pts.map(p => p[1]); assert.ok(ys[2] < Math.min(ys[0], ys[1]) - 1e-9 && Math.abs(ys[0] - ys[1]) < 1e-9, 'pointing down');
  console.log(`       diaphragm: SECTION 5 on sheet ${d[0].n} (${d[0].title}); the triangle points down`);
});
