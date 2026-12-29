// CAD-3 (2026-12-12, engineer: "when I select the larger sheet size there is less overall info on each sheet"; elevations: "typical for
// identical"): paper D only, drawings only (no computed value changes).
// 1. Girders whose elevation sheets are the same drawing apart from the girder's label share one sheet (GIRDERS G2-G4 ELEVATION).
// 2. Consecutive small sheets of one kind (the three tables; the girder elevations; the details) share a sheet where they fit together,
//    each at the scale it has alone.
// Checked: every sheet of the one-per-sheet set (combine: false, the set before, its sheets as in tests/baselines/dxf-sheets.json) is in
// exactly one sheet of the combined set, in order; each combined sheet fits; each part's texts are on it (the typical elevation's with the
// label replaced); the typical group's girders' own drawings are the same apart from the label; the cover lists every title; no new text
// overlaps; paper B is unchanged.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { textOverlaps } from './overlap.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o));
const p11 = () => { const P = J(M.defaultProject()); Object.assign(P.xs, { nb: 11, bays: new Array(10).fill(4), ohL: 4.125, ohR: 4.125, skews: P.xs.skews.map(() => 30) }); return P; };
const short = () => { const P = J(M.defaultProject()); P.spans = { lengths: [60], continuity: 'simple' };   // a 60 ft simple span, 5 girders: the typical section and the girder section on one sheet
  P.girders.forEach(g => { g.segments = [{ ...g.segments[0], x0: 0, x1: 60 }]; }); P.xs.skews = P.xs.skews.slice(0, 2); return P; };
const projects = () => [['built-in', J(M.defaultProject())], ['built-in with results', J(M.defaultProject()), true], ['11 girders', p11()], ['60 ft simple span', short()]];
const body = (B, s) => B.D.E.slice(s.i0, s.iC);
const texts = E => E.filter(e => e.t === 'TEXT' || e.t === 'DIM').map(e => String(e.s));
const REF = /\bSHEETS? (\d+)\b(?! OF)/g, norm = t => t.replace(REF, m => m.replace(/\d+/, '#')), refs = t => [...t.matchAll(REF)].map(m => +m[1]);   // a cross-reference to a sheet (not the title block's SHEET n OF N)
const count = a => a.reduce((m, t) => m.set(t, (m.get(t) || 0) + 1), new Map());

test('CAD-3: paper D, every sheet of the one-per-sheet set on exactly one sheet, in order; each combined sheet fits and carries its parts', () => {
  const log = []; let nRef = 0;
  for (const [name, P, withRS] of projects()) {
    const G = DW.model(P); assert.equal(G.errors.length, 0, name); const RS = withRS ? SH.results(P, G) : null;   // with results: the tables (summary, reactions, fatigue) and the detail sheets
    const B0 = SH.build(G, RS, { paper: 'D', date: '2026-12-12', combine: false }), B1 = SH.build(G, RS, { paper: 'D', date: '2026-12-12' });
    { const at = id => B0.sheets.findIndex(s => s.id === id), up = a => a.every((v, i) => !i || v > a[i - 1]);   // SBLINE (2026-12-29): a typical group need not be consecutive girders (G2 and G4): each sheet's parts in order, the sheets by their first part
      assert.deepEqual(B1.sheets.flatMap(s => s.ids).map(at).sort((a, b) => a - b), B0.sheets.map((_, i) => i), `${name}: the same sheets, each once`);
      assert.ok(up(B1.sheets.map(s => at(s.ids[0]))), `${name}: in order`); }
    assert.ok(B1.sheets.length < B0.sheets.length, `${name}: fewer sheets`);
    B1.sheets.forEach((s, i) => { assert.ok(!s.over, `${name} ${s.id}: fits`); assert.equal(s.n, i + 1); });
    const cover = texts(body(B1, B1.sheets[0]));
    B1.sheets.slice(1).forEach(s => assert.ok(cover.includes(X.str(s.title)), `${name}: the index lists ${s.title}`));
    for (const s of B1.sheets.filter(q => q.ids.length > 1)) {
      const T = count(texts(body(B1, s))), parts0 = s.ids.map(id => B0.sheets.find(q => q.id === id)), rep = s.ids[0] === 'elev' && s.ids[1] === 'gelev1' ? parts0[1] : null, parts = parts0.filter(q => q !== rep), L = G.girders.map(g => g.label), gid = l => `gelev${L.indexOf(l) + 1}`;
      // typical groups from the title's parts (GIRDERS G2-G4 ELEVATION: a range of labels, or a list)
      const groups = s.title.split('; ').map(t => (t.match(/^GIRDERS (.+) ELEVATION$/) || [])[1]).filter(Boolean).map(lab => {
        const m = lab.match(/^(\S+)-(\S+)$/), ls = m ? L.slice(L.indexOf(m[1]), L.indexOf(m[2]) + 1) : lab.split(', '); return { lab, ids: ls.map(gid) }; });
      const inGrp = id => groups.find(g => g.ids.includes(id));
      // the typical group: the girders' own drawings equal but for the label (relative to the sheet's corner)
      for (const g of groups) { const [a, ...rest] = g.ids.map(id => B0.sheets.find(q => q.id === id)), Ea = body(B0, a), la = L[+a.id.slice(5) - 1];
        assert.ok(rest.length > 0 && g.ids.every(id => s.ids.includes(id)), `${name} ${g.lab}: on this sheet`);
        rest.forEach(b => { const Eb = body(B0, b), lb = L[+b.id.slice(5) - 1]; assert.equal(Eb.length, Ea.length, `${name} ${b.id}: entity count`);
          Eb.forEach((e, k) => { const f = Ea[k]; assert.equal(e.t, f.t); assert.equal(e.l, f.l);
            if (e.s != null) assert.equal(String(e.s).replaceAll(lb, '#'), String(f.s).replaceAll(la, '#'), `${name} ${b.id}`);
            e.pts.forEach((p, j) => { assert.ok(Math.abs(p[0] - b.ox - (f.pts[j][0] - a.ox)) < 0.05 && Math.abs(p[1] - f.pts[j][1]) < 0.05, `${name} ${b.id} vs ${a.id}: geometry`); }); }); }); }
      // SBSHT (2026-12-29): the first girder's own sheet is left out where no other girder is drawn like it: the elevation and camber sheet has every text of it, but for the camber diagram's title and table (that girder only)
      if (rep) { assert.match(s.title, /^GIRDER G1 ELEVATION AND CAMBER, ALL GIRDERS/); const Tn = new Set([...T.keys()].map(norm)), miss = texts(body(B0, rep)).map(norm).filter(t => !Tn.has(t)); assert.ok(miss.every(t => /^CAMBER DIAGRAM, G1 /.test(t)), `${name}: not on the elev sheet: ${miss.join(' | ')}`); }
      // each part's texts are on the combined sheet (a typical group's first girder with the label replaced by the group's)
      parts.filter(q => !inGrp(q.id) || inGrp(q.id).ids[0] === q.id).forEach(q => { const g = inGrp(q.id), l = L[+q.id.slice(5) - 1];
        const own = t => (g ? t.replace(new RegExp(`\\b${l}\\b`, 'g'), g.lab).replace(/^GIRDER (G\d+(?:-G\d+|(?:, G\d+)+)) ELEVATION/, 'GIRDERS $1 ELEVATION') : t), T1 = texts(body(B1, s));
        const need = count(texts(body(B0, q)).map(t => norm(own(t)))), Tn = count(T1.map(norm));
        need.forEach((n, t) => assert.ok((Tn.get(t) || 0) >= n, `${name} ${s.id}: "${t}" of ${q.id}`));
        // each sheet cross-reference (sheet numbers masked above) points to the sheet that holds the drawing it named in the one-per-sheet set
        texts(body(B0, q)).filter(t => refs(t).length).forEach(t0 => { const t1 = T1.find(x => norm(x) === norm(own(t0))); assert.ok(t1, `${name}: "${t0}"`);
          refs(t0).forEach((n0, i) => { const n1 = refs(t1)[i], id = B0.sheets[n0 - 1].id; assert.ok(B1.sheets[n1 - 1].ids.includes(id), `${name} ${s.id}: "${t1}": sheet ${n1} holds ${id}`); nRef++; }); }); });
      // every part's SCALE note is on the sheet (each part at the scale it has alone)
      const sn = E => texts(E).filter(t => /^SCALE: /.test(t)), drawn = parts.filter(q => !inGrp(q.id) || inGrp(q.id).ids[0] === q.id);
      assert.deepEqual(count(sn(body(B1, s))), count(drawn.flatMap(q => sn(body(B0, q)))), `${name} ${s.id}: SCALE notes`);
      // no text overlap the parts did not have
      const o1 = textOverlaps({ ...B1.D, E: body(B1, s) }, X).length, o0 = parts.reduce((a, q) => a + textOverlaps({ ...B0.D, E: body(B0, q) }, X).length, 0);
      assert.ok(o1 <= o0, `${name} ${s.id}: text overlaps ${o1}, the parts alone ${o0}`);
      log.push(`${name}: ${s.title} (${s.ids.join(', ')}) 1:${s.k}`);
    }
    // the sheets left alone: the same texts in the same order, their sheet cross-references renumbered to the sheet holding the drawing named
    for (const s of B1.sheets.filter(q => q.ids.length === 1 && q.id !== 'cover')) { const q = B0.sheets.find(x => x.id === s.id), t0 = texts(body(B0, q)), t1 = texts(body(B1, s));
      assert.equal(t1.length, t0.length, `${name} ${s.id}: texts`);
      t0.forEach((t, i) => { assert.equal(norm(t1[i]), norm(t), `${name} ${s.id}`); refs(t).forEach((n0, j) => { const n1 = refs(t1[i])[j], id = B0.sheets[n0 - 1].id; assert.ok(B1.sheets[n1 - 1].ids.includes(id), `${name} ${s.id}: "${t1[i]}": sheet ${n1} holds ${id}`); nRef++; }); }); }
    log.push(`${name}: ${B0.sheets.length} → ${B1.sheets.length} sheets`);
  }
  log.push(`${nRef} sheet cross-references (every sheet but the cover): each points to the sheet holding the drawing named`); console.log('       ' + log.join('\n       '));
});

test('CAD-3: paper B unchanged (combine has no effect)', () => {
  for (const [name, P] of projects()) {
    const G = DW.model(P), a = SH.build(G, null, { paper: 'B', date: '2026-12-12' }), b = SH.build(G, null, { paper: 'B', date: '2026-12-12', combine: false });
    assert.equal(a.D.toDXF({ ltscale: 1 }), b.D.toDXF({ ltscale: 1 }), name);
  }
});
