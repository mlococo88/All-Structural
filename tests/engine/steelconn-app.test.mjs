// Steel Connection Design (apps/steel-connection): change of type, copes, sizes, the report, the notes and the drawings.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = path.join(ROOT, 'apps/steel-connection'), ENG = ['model', 'groups', 'checks', 'shear', 'column', 'moment', 'hss', 'run', 'notes', 'parts', 'hss-drawings', 'drawings'].map(f => path.join(E, 'engine', f + '.js'));
const W = loadShared('steps.js', 'report.js', 'aisc-w.js', 'aisc-hss.js', 'dxf.js', ...ENG, path.join(E, 'report/builders.js')), M = W.SCModel, R = W.SCRun;
const st = (d, id) => { for (const k of d.checks) { const s = k.steps.find(x => x.id === id); if (s) return s.value; } throw new Error('no step ' + id); }, near = (a, b, m) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.abs(b), `${m}: ${a} vs ${b}`);
/* one project with every type and the variants that draw or report something else */
function all(method) {
  const P = M.defaults(); P.method = method || 'LRFD'; P.title.name = 'Test frame'; P.conns = []; const add = (k, o, f) => { const c = M.connection(k, o); if (f) f(c); M.add(P, c); };
  Object.keys(M.KINDS).forEach(k => add(k)); add('dwf', { col: { stiff: true, dbl: 0.375, full: false } }); add('bfp', { fp: { weld: 'cjp' }, col: { stiff: true } }); add('eep', { epm: { weld: 'fillet', wf: 8 }, sup: { top: 3 } });
  add('spl', { sup: { type: 'cw' }, beam: { sb: 7.25 }, bolts: { nc: 2, type: 'SC', hole: 'SSLT' }, plate: { t: 0.5, a: 9, w: 5 } }, c => { c.loads = [M.load('A', { V: 36, N: 20 }), M.load('B', { V: 30, N: -10 })]; });
  for (const [web, out] of [['weld', 'bolt'], ['bolt', 'weld'], ['weld', 'weld']]) add('da', { sup: { type: 'gw', shape: 'W21X62' }, ang: { web, out } }, M.fitCopes); add('ep', { beam: { cb: 4, dcb: 1.5 } }); return P;
}

test('Steel Connection: a change of type keeps the members and the loads', () => {
  const c = M.connection('spl', { mark: 'C9', id: 'c9', note: 'n', sup: { type: 'gw', shape: 'W21X62', drop: 1 }, beam: { shape: 'W24X84', ct: 5, dct: 2 }, bolts: { grp: 'B', n: 6 } }); c.loads = [M.load('a', { V: 12, N: 3 })];
  const d = M.rekind(c, 'da'); assert.deepEqual([d.kind, d.mark, d.note, d.beam.shape, d.beam.ct, d.sup.type, d.bolts.grp, d.bolts.n, d.loads[0].V], ['da', 'C9', 'n', 'W24X84', 5, 'gw', 'B', 6, 12]);
  const e = M.rekind(c, 'eep'); assert.deepEqual([e.sup.type, e.sup.drop, e.beam.dct, e.beam.sb, e.bolts.nc], ['cf', 0, 0, 0, 1]); assert.equal(M.rekind(c, 'spl'), c); assert.equal(c.beam.ct, 5);
});
test('Steel Connection: copes that pass the girder', () => {   // W21X62: bf 8.24, tw 0.400, kdes 1.12; W18X50 d 18.0; W12X26 d 12.2
  const c = M.connection('da', { sup: { type: 'gw', shape: 'W21X62' } }); M.fitCopes(c); assert.deepEqual([c.beam.ct, c.beam.dct, c.beam.cb, c.beam.dcb], [4, 1.25, 0, 0]);   // 3.92 - 0.5 + 0.5 -> 4; 1.12 -> 1.25
  const k = M.connection('da', { sup: { type: 'gw', shape: 'W18X50' }, beam: { shape: 'W18X50' } }); M.fitCopes(k); const cn = (7.5 - 0.355) / 2; assert.equal(k.beam.cb, Math.ceil(cn * 4) / 4); assert.ok(k.beam.dcb >= 0.972 && k.beam.dcb <= 1.25);
  [c, k].forEach(q => assert.deepEqual(R.design(q, 'LRFD').limits.filter(l => /cope|girder/i.test(l.label) && !l.ok).length, 0)); c.sup.type = 'cf'; M.fitCopes(c); assert.equal(c.beam.dct, 0);
});
test('Steel Connection: slip with a force along short slots (Section J3.8(b))', () => {
  const c = M.connection('spl', { bolts: { type: 'SC', hole: 'SSLT' } }), at = (N, m) => { c.loads = [M.load('x', { V: 20, N })]; const d = R.design(c, m), k = d.checks.find(q => q.label === 'Bolts, slip'); return st(d, k.id + '.Rc') / st(d, k.id + '.Rn'); };
  near(at(0, 'LRFD'), 1, 'across the slots'); near(at(8, 'LRFD'), 0.85, 'along'); near(at(0, 'ASD'), 1 / 1.5, 'across, ASD'); near(at(8, 'ASD'), 1 / 1.76, 'along, ASD');
});
test('Steel Connection: larger bolts are tried when the bolts entered do not work', () => {
  const c = M.connection('spl'); c.loads = [M.load('x', { V: 79 })]; const s = R.size(c, 'LRFD'); assert.ok(s.length); s.forEach(o => { assert.ok(o.c.bolts.d > 0.75 || o.c.bolts.grp === 'B'); assert.equal(R.design(o.c, 'LRFD').status, 'pass'); });
  const w = M.connection('da', { ang: { web: 'weld', out: 'weld', L: 8.5, wo: 3 } }); w.loads = [M.load('x', { V: 110 })]; assert.equal(R.design(w, 'LRFD').status, 'fail'); const z = R.size(w, 'LRFD'); assert.ok(z.length && z[0].c.ang.L >= 8.5);
});
test('Steel Connection: the worked dimensions are the ones the checks use', () => {
  all().conns.forEach(c => { const d = R.design(c, 'LRFD'); assert.equal(d.err, ''); const S = R.dims(d); assert.ok(S.length >= (c.kind === 'hs' ? 1 : 4), c.mark); S.forEach(s => { assert.ok(isFinite(s.value), s.id); if (!s.sub) return; let x = String(s.sub).replace(/\\left|\\right/g, '').replace(/\\text\{min\}/, 'Math.min').replace(/\\times/g, '*'); while (/\\frac/.test(x)) x = x.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/, '(($1)/($2))'); const v = eval(x); assert.ok(/^Held to/.test(s.note) ? v > s.value : Math.abs(v - s.value) < (M.KINDS[c.kind].fam === 'hss' ? 0.006 : 0.0021), `${c.mark} ${s.id}: ${x} vs ${s.value}`); }); });
});
for (const method of ['LRFD', 'ASD']) test(`Steel Connection: the report and the links of the notes, ${method}`, () => {
  const r = R.run(all(method)), doc = W.SharedReport.build(W.SCReport.model(r)), t = W.SharedReport.text(doc); assert.equal(doc.unresolved.length, 0, JSON.stringify(doc.unresolved)); assert.ok(!/NaN|undefined|Infinity|§\?|\[\[/.test(t), (/.{60}(NaN|undefined|Infinity|§\?|\[\[).{20}/.exec(t) || [])[0]);
  r.conns.forEach(d => { const ids = new Set(d.checks.flatMap(k => k.steps).concat(R.dims(d)).map(s => s.id)); d.checks.forEach(k => k.steps.forEach(s => (String(s.note || '').match(/§[a-z]\w*\.\w+/g) || []).forEach(x => assert.ok(ids.has(x.slice(1)), `${d.c.mark} ${s.id} names ${x}`)))); assert.equal(new Set(d.checks.map(k => k.id)).size, d.checks.length); });
  assert.ok(method === 'LRFD' ? /ϕ|φ/.test(t) && !/Method: ASD/.test(t) : /Method: ASD/.test(t)); r.conns.forEach(d => Object.values(W.SCNotes.of(d.c, d)).flat().forEach(x => assert.ok(x.length > 20 && !/undefined|NaN|pending/.test(x), x)));
});
test('Steel Connection: the note on the support welds of double angles', () => {   // the elastic strength is used; the instantaneous center method gives 2 to 30 % more
  const of = (o, L) => { const c = M.connection('da', { ang: o }); c.loads = L || c.loads; return W.SCNotes.of(c, R.design(c, 'LRFD')).weld.join(' '); }, E1 = /elastic strength, not the instantaneous center strength/;
  assert.match(of({ out: 'weld' }), E1); assert.match(of({ out: 'weld', web: 'weld' }), E1); assert.doesNotMatch(of({ out: 'bolt' }), E1); assert.doesNotMatch(of({ out: 'weld' }), /axial/); assert.match(of({ out: 'weld' }, [M.load('x', { V: 30, N: 10 })]), /this bearing is not counted/);
  for (const l of [5.5, 8.5, 14.5, 23.5, 35.5]) for (const e of [2.5, 4, 6]) { const r = W.SCGroups.welds([[0, 0, 0, l]], 0, 1, e) / (l * W.SCGroups.F16 / Math.sqrt(1 + 12.96 * e * e / (l * l))); assert.ok(r > 1.02 && r < 1.3, `${l} ${e} ${r}`); }
});
test('Steel Connection: the detail sheets are valid DXF, on both papers', () => {
  const r = R.run(all()), S = W.SharedDxf; for (const paper of ['B', 'D']) { const b = W.SCDrawings.build(r, { paper }); assert.equal(b.sheets.length, r.conns.length); const v = S.validate(b.D.toDXF()); assert.ok(v.ok, v.errors && v.errors.slice(0, 3).join('; ')); }
  r.conns.forEach(d => { const s = W.SCDrawings.figure(d); assert.ok(/^<svg/.test(s) && !/NaN|undefined|Infinity/.test(s), d.c.mark); const Q = W.SCParts.parts(d); Q.solids.forEach(q => assert.ok(q.z1 > q.z0 && q.poly.length >= 4, `${d.c.mark} ${q.k} ${q.n}`)); });
});
