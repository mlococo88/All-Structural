// SBSET (2026-12-29, engineer: "Yes, split the set and fill the sheets"): the Drawings tab's two sets, SBDSheets.build(G, RS, { set }): 'P' the
// plans, 'D' the design sheets (girder sections with loads and distribution factors, analysis diagrams, design summary, fatigue), each with its
// own cover, index and numbers; on paper D the drawings of a set share sheets, and girders with the same plates share one elevation with
// tables of what differs. It replaces CAD-3's combining of consecutive small sheets (was sb-cad3-fill.test.mjs). Drawings only.
// Checked against the one-drawing-per-sheet list (no set; unchanged, tests/baselines/dxf-sheets.json) and against each girder's own values:
//   1. every drawing on the sheets of exactly one set, with its texts; every sheet fits, clear of the border and the title block; no new text overlaps;
//   2. index, numbers and sheet cross-references; 3. the typical elevation's tables = each girder's plates, locations, studs and camber;
//   4. the diagram rows = the envelopes; 5. paper B.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { textOverlaps, textBoxes, describe } from './overlap.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o)), date = '2026-12-29';
const mk = f => { const P = J(M.defaultProject()); f(P); return P; };
const simple = P => { P.spans = { lengths: [100], continuity: 'simple' }; P.framing = { ...M.defaultFraming(), splices: [] }; P.stiffeners.layout.web = 'unstiffened';
  P.girders = [{ ...P.girders[0], name: 'Typical', segments: [{ x0: 0, x1: 100, D: 24, tw: 0.75, topB: 20, topT: 2, botB: 24, botT: 2.25 }] }];
  Object.assign(P.xs, { nb: 7, bays: [8, 8, 8, 8, 8, 8], skews: [30, 30], dlMethod: 'ridot' }); P.xs.sidewalks = { L: { w: 6, t: 8 }, R: { w: 6, t: 8 }, ped: 75 }; };
const CASES = [['3 spans, 4 splices, results', () => mk(() => {}), true], ['simple span, 7 girders, sidewalks, 30 deg skew, results', () => mk(simple), true],
  ['3 spans, 11 girders, 30 deg skew', () => mk(P => Object.assign(P.xs, { nb: 11, bays: Array(10).fill(4), ohL: 4.125, ohR: 4.125, skews: P.xs.skews.map(() => 30) }))],
  ['3 spans, 18 girders', () => mk(P => Object.assign(P.xs, { nb: 18, bays: Array(17).fill(5), ohL: 3, ohR: 3 }))]];
let ALL = null; const all = () => ALL || (ALL = CASES.map(([name, f, withRS]) => { const P = f(); let G = DW.model(P); assert.deepEqual(J(G.errors), [], name); const RS = withRS ? SH.results(P, G) : null;
  if (RS) { const by = RS.ln.map(r => r.fat.SR.zones.map(q => ({ x1: q.x1, x2: q.x2, nr: q.nr, p: q.p }))); if (!((P.studs || {}).zones || []).length) G = DW.model(P, { studZonesBy: by }); }   // as the Drawings tab
  const b = (paper, set) => SH.build(G, RS, { paper, set, date }); return { name, P, G, RS, D: { raw: b('D'), P: b('D', 'P'), D: b('D', 'D') }, B: { raw: b('B'), P: b('B', 'P'), D: b('B', 'D') } }; }));
const ents = (B, s) => B.D.E.slice(s.i0, s.iC), txts = E => E.filter(e => (e.t === 'TEXT' || e.t === 'DIM') && e.s != null).map(e => X.str(String(e.s)));
const DES = /^(gsec|diag|summ|fat)/, over = (B, s) => textOverlaps({ ...B.D, E: ents(B, s) }, X);

/* the tables of the entities E whose title matches re: [{ title, cols, rows }], read from the cells' places (a column's texts share an x) */
function tables(E, re) { const T = E.filter(e => e.t === 'TEXT').map(e => ({ s: X.str(String(e.s)), x: e.pts[0][0], y: e.pts[0][1], hh: e.hh, l: e.l })), eq = (a, b, h) => Math.abs(a - b) < 0.05 * h;
  return T.filter(t => re.test(t.s)).map(t => { const h = t.hh, tb = T.filter(q => q.l === t.l && q.y < t.y - 0.5 * h), hy = Math.max(...tb.filter(q => q.x > t.x - h && q.x < t.x + 3 * h).map(q => q.y));
    let head = tb.filter(q => eq(q.y, hy, h) && q.x > t.x - h).sort((a, b) => a.x - b.x);
    // the header's cells: up to the next table (another title at the same height as t)
    const nx = Math.min(Infinity, ...T.filter(q => q !== t && q.l === t.l && q.x > t.x + h && eq(q.y, t.y, h)).map(q => q.x)); head = head.filter(q => q.x < nx - h);
    const xs = head.map(q => q.x), rows = []; let y0 = hy; for (;;) { const next = tb.filter(q => xs.some(x => eq(x, q.x, h)) && q.y < y0 - 0.5 * h); const y = Math.max(-Infinity, ...next.map(q => q.y)); if (!(y0 - y < 2.4 * h)) break; y0 = y;
      rows.push(xs.map(x => (next.find(q => eq(q.x, x, h) && eq(q.y, y, h)) || { s: '' }).s)); }
    return { title: t.s, cols: head.map(q => q.s), rows }; }); }
/* the girders of a list of labels: "G1, G3-G5" */
const girdersOf = s => s.split(', ').flatMap(q => { const m = /^G(\d+)(?:-G(\d+))?$/.exec(q); assert.ok(m, `labels "${s}"`); return [...Array(+(m[2] || m[1]) - +m[1] + 1)].map((_, i) => +m[1] - 1 + i); });

test('SBSET: paper D, every drawing in exactly one set with its texts; every sheet fits; no new text overlaps', () => {
  for (const { name, G, D } of all()) { const { raw } = D;
    for (const q of raw.sheets.filter(s => s.id !== 'cover')) { const at = ['P', 'D'].flatMap(k => D[k].sheets.filter(s => s.ids.includes(q.id) || (/^gsec\d+$/.test(q.id) && !G.P.girders[+q.id.slice(4)] && s.id.startsWith('gsec'))).map(s => [k, s]));
      assert.ok(at.length, `${name}: ${q.id}`); assert.ok(at.every(([k]) => k === (DES.test(q.id) ? 'D' : 'P')), `${name}: ${q.id} in the ${DES.test(q.id) ? 'design sheets' : 'plans'}`);
      if (/^(g?elev|diag|gsec)/.test(q.id)) continue;   // their own tests
      // every word of the drawing's texts (but its scale notes and sheet numbers) on its sheets; the section's notes and quantities on the first sheet, the stud pitch table with the elevations
      const S = new Set([...at.map(a => a[1]), ...(q.id === 'sec' ? D.P.sheets.filter(s => s.ids.includes('notes')) : [])]), words = E => txts(E).filter(t => !/^(HORIZONTAL )?SCALE: /.test(t)).join(' ').replace(/,? SHEETS? \d+/g, '').replace(/[,;:.](?=\s|$)/g, '').split(/\s+/);
      const have = new Set([...S].flatMap(s => words(ents(D.P.sheets.includes(s) ? D.P : D.D, s)))); let E = ents(raw, q); if (q.id === 'sc') { const i = E.findIndex(e => e.t === 'TEXT' && /^STUD PITCH ZONES/.test(e.s)); assert.ok(i > 0); E = E.slice(0, i).filter(e => !/TABL$/.test(e.l)); }
      if (q.id === 'sec') E = E.filter(e => !/^(SECTION AT CL BRG|TYPICAL CROSS-SECTION|FLANGE-TO-WEB|\(FIRST|(BOT\. FL\.|WEB|GIRDER|HAUNCH|DECK|OVERHANG) )/.test(X.str(String(e.s == null ? '' : e.s))) && !(/ANNO-TEXT$/.test(e.l) && X.str(String(e.s || '')) === '5/16"'));   // SBTYP: the sizes and welds on the typical girder section (sb-typ-section.test.mjs)
      const miss = [...new Set(words(E))].filter(w => w && !have.has(w)); assert.deepEqual(miss, [], `${name} ${q.id}: words not on its sheet`); }
    for (const k of ['P', 'D']) { const B = D[k]; B.sheets.forEach((s, i) => { assert.equal(s.n, i + 1); assert.ok(!s.over, `${name} ${k} ${s.id}: fits`);
      const K = s.k, o = over(B, s), n0 = s.ids.reduce((a, id) => a + raw.sheets.filter(q => q.id === id).reduce((m, q) => m + over(raw, q).length, 0), 0); assert.ok(o.length <= n0, `${name} ${k} ${s.id}: ${o.length} text overlaps, the drawings alone ${n0}: ${o.slice(0, 3).map(describe).join('; ')}`);
      const pts = [...ents(B, s).filter(e => e.t !== 'TEXT').flatMap(e => e.pts), ...textBoxes({ ...B.D, E: ents(B, s) }, X).flatMap(b => b.poly)], e = 0.12 * K;
      pts.forEach(([x, y]) => { assert.ok(x >= s.ox + 0.75 * K - e && x <= s.ox + s.W - 0.5 * K + e && y >= 0.5 * K - e && y <= s.H - 0.5 * K + e, `${name} ${s.id}: inside the border`); assert.ok(x < s.tb[0] || y > s.tb[3] - e, `${name} ${s.id}: clear of the title block`); });
      textBoxes({ ...B.D, E: ents(B, s) }, X).forEach(b => assert.ok(b.hh / K >= 0.125 - 1e-6, `${name} ${s.id}: "${b.s}" ${b.hh / K} in`)); }); }
    assert.ok(D.P.sheets.length + D.D.sheets.length < raw.sheets.length, name); console.log(`       ${name}: ${raw.sheets.length} drawings on ${D.P.sheets.length} plan sheets + ${D.D.sheets.length} design sheets`); }
});

test('SBSET: the index lists every sheet of its set; numbers and names; sheet cross-references point to the drawing named', () => {
  for (const { name, D, B: pB, RS } of all()) for (const [paper, Q] of [['D', D], ['B', pB]]) for (const k of ['P', 'D']) { const B = Q[k], cv = B.sheets.filter(s => s.ids.includes('cover') || /^cover/.test(s.id)).flatMap(s => txts(ents(B, s))), all1 = cv.join(' ').replace(/\s+/g, ' ');
    assert.ok(all1.includes(k === 'P' ? 'STEEL GIRDER SUPERSTRUCTURE: PLANS' : 'STEEL GIRDER SUPERSTRUCTURE: DESIGN SHEETS'), `${name} ${paper}`);
    B.sheets.forEach(s => { if (paper === 'D') assert.ok(cv.includes(X.str(s.title)), `${name} ${paper} ${k}: "${s.title}"`);
      const tb = txts(B.D.E.slice(s.iC, s.i1)); assert.ok(tb.includes(k === 'P' ? `SHEET ${s.n} OF ${B.sheets.length} SHEETS` : `DESIGN SHEET ${s.n} OF ${B.sheets.length}`), `${name} ${paper} ${k} ${s.n}: ${tb.join(' | ')}`); });
    assert.equal(new Set(B.sheets.map(s => s.id)).size, B.sheets.length, 'sheet ids'); assert.equal(new Set(B.sheets.map(s => s.title)).size, B.sheets.length, `${name} ${paper} ${k}: titles differ`);
    if (paper === 'D' && k === 'P' && RS) { const s = B.sheets.find(q => q.ids.includes('sc')), t = txts(ents(B, s)).find(q => /SEE PITCH TABLE/.test(q)), n = +(/SHEET (\d+)/.exec(t) || [])[1]; assert.ok(tables(ents(B, B.sheets[n - 1]), /^SHEAR STUDS: /).length, `${name}: ${t}`); }
    B.miss.forEach(([w]) => assert.equal(/^(ANALYSIS DIAGRAMS|DESIGN SUMMARY|FATIGUE|GIRDER SECTION)/.test(w), k === 'D', `${name}: ${w}`)); }
});

test('SBSET: the typical elevation: its tables are each girder\'s own plates, connection plates, stiffeners, studs and camber', () => {
  for (const { name, G, RS, D } of all()) { const B = D.P, E = B.sheets.filter(s => s.ids.some(i => /elev/.test(i))).flatMap(s => ents(B, s)), F = v => X.str(X.fmtFtIn16(v * 12)); let n = 0;
    assert.equal(B.sheets.filter(s => s.ids.includes('elev')).length >= 1, true); assert.equal(E.filter(e => e.t === 'TEXT' && /^GIRDERS? .* ELEVATION \(GIRDER TYPE/.test(e.s)).length, new Set(G.girders.map(g => g.pg)).size, `${name}: one elevation a type`);
    const loc = (re, f) => { const by = []; tables(E, re).forEach(t => { let gs = null; t.rows.forEach(r => { if (r[0]) { gs = girdersOf(r[0]); gs.forEach(i => { assert.ok(!by[i], `${name} G${i + 1} twice`); by[i] = { n: +r[1], L: [] }; }); } r[2].split(', ').filter(Boolean).forEach(q => { const m = /^(.*?)(?: \((\d+)\))?$/.exec(q); gs.forEach(i => { for (let c = 0; c < +(m[2] || 1); c++) by[i].L.push(m[1]); }); }); }); });
      // hand check of an entry: the station from CL brg. abut. 1 in feet x 12, to the nearest 1/16 in (girders within 1/16 in share a row)
      const in16 = s => { const m = /^(?:(\d+)'-)?(\d+)?(?: ?(\d+)\/(\d+))?"$/.exec(s); assert.ok(m, s); return +(m[1] || 0) * 12 + +(m[2] || 0) + (m[3] ? m[3] / m[4] : 0); };
      G.girders.forEach((g, i) => { const w = f(g).map(s => (s - g.bear[0]) * 12).sort((a, b) => a - b); if (!w.length) { assert.ok(!by[i] || !by[i].L.length); return; } assert.ok(by[i], `${name}: G${i + 1} in ${re}`); assert.equal(by[i].n, w.length, `${name} G${i + 1}: number`); assert.equal(by[i].L.length, w.length, `${name} G${i + 1}: list`);
        by[i].L.map(in16).forEach((v, j) => { n++; assert.ok(Math.abs(v - w[j]) <= 1 / 16 + 1 / 32 + 1e-6, `${name} G${i + 1}: ${by[i].L[j]} for ${w[j]} in`); }); }); };
    loc(/^CONNECTION PLATE LOCATIONS/, g => g.cps.map(c => c.s)); loc(/^INTERMEDIATE TRANSVERSE STIFFENER LOCATIONS/, g => g.stiff);
    // plates: every segment of the girders' type
    const PT = tables(E, /^PLATE SCHEDULE/); assert.equal(PT.length, new Set(G.girders.map(g => g.pg)).size); PT.forEach((t, j) => { const g = G.girders.find(q => q.pg === [...new Set(G.girders.map(x => x.pg))][j]); g.segs.forEach(q => { const has = (p, s) => t.rows.some(r => r[0] === p && r[4] === s); assert.ok(has('TOP FLANGE', `${X.str(DW.dIn ? DW.dIn(q.topB) : String(q.topB))} x ${W.SharedDxf.frac ? W.SharedDxf.frac(q.topT) : q.topT}`.replace(/"/g, '')) || t.rows.some(r => r[0] === 'TOP FLANGE' && r[4].startsWith(String(q.topB) + ' x ')), `${name}: top flange ${q.topB} x ${q.topT}`); }); });
    if (!RS) { assert.ok(txts(E).some(t => /^CAMBER: RESULTS NOT CALCULATED/.test(t))); continue; }
    // studs: each zone's rows and pitch; the studs of all girders add up to the quantity
    const ST = tables(E, /^SHEAR STUDS: /), num = s => { const m = /^(\d+)?(?: ?(\d+)\/(\d+))?"$/.exec(s); return +(m[1] || 0) + (m[2] ? m[2] / m[3] : 0); }; let tot = 0;
    G.girders.forEach((g, i) => { const t = ST.find(q => q.cols.slice(3).some(c => girdersOf(c).includes(i))), c = t.cols.findIndex((q, j) => j > 2 && girdersOf(q).includes(i)); let ng = 0;
      g.studs.forEach((z, j) => { const [a, b] = t.rows[j][c].split(' @ '); assert.equal(+a, z.nr); assert.ok(Math.abs(num(b) - z.p) < 1 / 16, `${name} G${i + 1} zone ${j + 1}: ${b} for ${z.p}`); assert.equal(t.rows[j][1], F(z.s0)); ng += Math.floor((z.s1 - z.s0) * 12 / z.p + 1 + 1e-9) * z.nr; n++; });
      const T = t.rows[g.studs.length]; assert.equal(T[2], 'STUDS PER GIRDER'); assert.equal(+T[c], ng, `${name} G${i + 1}: studs`); tot += ng; });
    assert.equal(tot, +B.Q.rows.find(r => r[0] === 'SHEAR STUDS')[1].replace(/,/g, ''), `${name}: all studs`);
    // camber: every girder in one table, its values within the 0.01 in of its group (+ the rounding)
    const CT = tables(E, /^CAMBER, G/); const seen = [];
    CT.forEach(t => girdersOf(/^CAMBER, (.*?) \(IN\)/.exec(t.title)[1]).forEach(i => { assert.ok(!seen[i]); seen[i] = 1; const A = RS.ln[i].an; SH.tenths(A.sup).forEach((p, j) => { const r = t.rows[j]; [['steel', 1], ['wet', 2], ['total', r.length - 1]].forEach(([k, c]) => { n++; assert.ok(Math.abs(+r[c] - SH.at(A.camber.x, A.camber[k], p.x)) <= 0.0151, `${name} G${i + 1} ${r[0]} ${k}: ${r[c]}`); }); }); }));
    assert.equal(seen.filter(Boolean).length, G.nb, `${name}: camber of every girder`);
    // the analysis stations of a girder with results in one group: its own; the moment envelope is on the design sheets only
    assert.ok(!txts(B.D.E).some(t => /MOMENT ENVELOPE/.test(t)), `${name}: no design moments on the plans`); console.log(`       ${name}: ${n} table values = the girders' own`); }
});

test('SBSET: the diagram rows: every girder in one group, the values printed are its envelopes; line types and notes on every sheet of them', () => {
  for (const { name, P, G, RS, D } of all()) { if (!RS) continue; const B = D.D, Ss = B.sheets.filter(s => s.ids.some(i => /^diag/.test(i))), seen = []; let n = 0; assert.ok(Ss.length);
    for (const s of Ss) { const E = ents(B, s), T = E.filter(e => e.t === 'TEXT').map(e => ({ s: X.str(String(e.s)), x: e.pts[0][0], y: e.pts[0][1] })); assert.ok(T.some(t => /^LIVE LOAD DEFLECTION/.test(t.s)) && T.some(t => t.s === 'STRENGTH I MIN.'), `${name} ${s.id}: notes`);
      T.filter(t => / MOMENT \(KIP-FT; /.test(t.s)).forEach(t => { const gs = girdersOf(t.s.split(' MOMENT ')[0]), A = RS.ln[gs[0]].an, V = SH.env(A, P);
        const next = T.filter(q => / (SHEAR|MOMENT|DEAD LOAD)/.test(q.s) && q !== t && q.x < t.x + 2 * s.k && q.y < t.y).map(q => q.y), yLo = Math.max(-Infinity, ...next), xHi = Math.min(Infinity, ...T.filter(q => / SHEAR \(KIP; /.test(q.s) && Math.abs(q.y - t.y) < 0.5 * s.k && q.x > t.x).map(q => q.x));
        const vals = new Set(T.filter(q => /^-?\d+$/.test(q.s) && q.y < t.y && q.y > yLo && q.x < xHi).map(q => +q.s)), mx = Math.max(...SH.tenths(A.sup).map(p => SH.at(A.x, V.Mp, p.x)));
        assert.ok(vals.has(Math.round(mx)), `${name} ${t.s}: ${mx.toFixed(1)} kip-ft, printed ${[...vals].join(' ')}`); n++;
        gs.forEach(i => { assert.ok(!seen[i]); seen[i] = 1; const a = RS.ln[i].an, v = SH.env(a, P); a.x.forEach((x, j) => assert.ok(Math.abs(v.Mp[j] - V.Mp[j]) <= 1e-3 * Math.abs(mx) + 0.5, `${name} G${i + 1}: grouped with G${gs[0] + 1}`)); }); }); }
    assert.equal(seen.filter(Boolean).length, G.nb, `${name}: every girder`); console.log(`       ${name}: ${n} groups`); }
});

test('SBSET: paper B (11 x 17): each drawing in one set, every sheet fits, no new text overlaps', () => {
  for (const { name, B: { raw, P, D } } of all()) { const base = id => id.replace(/p\d+$/, '').replace(/^gelev\d+$/, 'elev').replace(/^(plan|sec|cover)\d+$/, '$1').replace(/^gsec.*/, 'gsec').replace(/^(tgir|notes).*/, 'sec'), ids = B => new Set(B.sheets.map(s => base(s.id))), a = ids(P), b = ids(D), r = ids(raw);
    assert.deepEqual([...r].filter(i => i !== 'cover').sort(), [...a, ...b].filter(i => i !== 'cover').sort(), name); [...a].forEach(i => assert.ok(i === 'cover' || !b.has(i), i));
    for (const B of [P, D]) B.sheets.forEach(s => { assert.ok(!s.over, `${name} ${s.id}: fits`); const q = raw.sheets.find(t => t.id === s.id), o = over(B, s); assert.ok(o.length <= (q ? over(raw, q).length : 0), `${name} ${s.id}: ${o.slice(0, 3).map(describe).join('; ')}`); });
    console.log(`       ${name}: paper B ${raw.sheets.length} sheets -> ${P.sheets.length} plans + ${D.sheets.length} design`); }
});
