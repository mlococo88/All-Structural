// The Drilled Shaft app (apps/drilled-shaft) without a browser: the whole design of engine/run.js and what the screens are fed by.
//   1. hand checks of what the published examples do not cover (uplift, drag load, scour, casing, socket, rock, IGM, groups, the bars); 2. a wide
//   range of projects: no NaN, no step shown twice, every check's step on the tab its link opens, every step string valid KaTeX, valid DXF files;
//   3. the ratios move the right way; 4. the saved project; 5. the sizes that pass, checked by a new run; 6. the page's files exist.
// The published examples: drilled-shaft-published.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';

const A = '../apps/drilled-shaft/', W = loadShared('steps.js', 'report.js', 'dxf.js', 'py-engine.js', ...['model', 'soil', 'axial', 'settle', 'section', 'group', 'lateral', 'struct', 'run', 'size', 'notes', 'drawings'].map(f => A + 'engine/' + f + '.js'), A + 'report/builders.js');
const M = W.DSModel, D = W.DSRun, B = W.DSReport, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), J = v => JSON.parse(JSON.stringify(v)), PI = Math.PI;
const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js'));
const line = x => { W.katex = katex; try { return W.SharedSteps.line(x, true); } finally { delete W.katex; } };
const clay = (o, top) => M.layer(Object.assign({ name: 'Clay', type: 'clay', g: 120, su: 2, top: top || 0 }, o)), rock = (o, top) => M.layer(Object.assign({ name: 'Rock', type: 'rock', g: 150, qu: 120, rqd: 90, top: top || 30 }, o)), ld = (ls, P, V, Mo) => M.loadRow({ name: { str: 'Strength', svc: 'Service', ext: 'Extreme' }[ls], ls, P, V: V || 0, M: Mo || 0 });
const V = {
  start: () => {}, clay: P => { P.layers = [clay()]; P.geom.zw = null; }, uplift: P => { P.loads = [ld('str', -250, 20, 100), ld('str', 500), ld('svc', 380, 10, 50), ld('ext', -300, 30, 200)]; }, drag: P => { P.drag = { on: true, P: 400, S: 3, z: 35 }; P.sLT = 0.2; P.wt = 'net'; },
  rock: P => { P.layers = [clay({ su: 0.8, g: 110 }), rock()]; P.geom.L = 42; P.bars.n = 14; P.sock = { on: true, z: 30, D: 4 }; P.cas.on = true; P.cas.L = 30; }, jointed: P => { P.layers = [M.layer({ type: 'gravel', N: 35, g: 130 }), rock({ tip: 'jointed', side: 'caving', rqd: 50, gsi: 45, open: true, dist: 0.3 }, 20)]; P.geom.L = 35; P.tip.over = false; }, igm: P => { P.layers = [clay({ su: 1 }), M.layer({ name: 'Shale', type: 'igm', top: 25, g: 135, qu: 30, rqd: 60 })]; P.geom.L = 50; },
  scour: P => { P.geom.stick = 8; P.geom.L = 90; P.geom.scour = 6; P.geom.scourX = 12; P.bars.two = true; P.bars.z = 75; P.bars.n2 = 12; P.tie.type = 'spiral'; P.tie.s = 6.5; }, liq: P => { P.layers[1].liq = true; P.geom.L = 75; P.py.cyclic = true; P.loads[2].P = 300; }, fixed: P => { P.head = 'fixed'; P.conc.colD = 4; P.tie.lap = true; P.crit.single = true; },
  groupclay: P => { P.layers = [clay({ su: 1.5 })]; Object.assign(P.group, { on: true, nx: 3, ny: 2, sx: 14, sy: 14 }); P.loads.push(ld('str', -100)); P.loads[0].P = 400; }, groupsand: P => { P.layers = [M.layer({ type: 'sand', N: 25, g: 120 })]; Object.assign(P.group, { on: true, nx: 2, ny: 2, sx: 12.5, sy: 15 }); P.loads[0].P = 400; }, line: P => { Object.assign(P.group, { on: true, nx: 1, ny: 4, sy: 12, pm: 0.7 }); },
  noload: P => { P.loads = [ld('str', 600)]; }, service: P => { P.loads = [ld('svc', 500, 20, 100)]; }, sideonly: P => { P.tip.base = false; P.geom.L = 95; P.wt = 'eff'; P.notes = 'A note'; P.title.name = 'Shaft A'; }, tiponly: P => { P.tip.side = false; P.layers[1].type = 'none'; }, small: P => { P.geom.D = 2; P.geom.L = 20; P.bars.n = 8; P.bars.size = 8; P.bars.cover = 4; P.loads = [ld('str', 60, 5, 20), ld('svc', 40, 3, 10)]; }, big: P => { P.geom.D = 10; P.geom.L = 130; P.bars.n = 56; P.bars.size = 14; P.loads.forEach(l => { l.P *= 5; l.V *= 6; l.M *= 8; }); }
};
const make = v => { const P = M.defaults(); V[v](P); return M.normalize(P); }, run1 = f => { const P = M.defaults(); f(P); const r = D.run(M.normalize(P)); assert.deepEqual(J(r.issues), []); return r; }, chk = (r, id) => r.checks.find(c => c.id === id), stepsOf = r => new Map(D.steps(r).map(s => [s.id, s.value]));

/* 5 ft shaft, 65 ft, clay with Su 2 ksf: su/pa 0.943, alpha 0.55, qs 1.1 ksf. Rs = pi (5)(60)(1.1) = 1036.7 kip (the top 5 ft not counted); qp = 9 x 2 = 18,
   Rp = 19.635 x 18 = 353.4. RR = 0.45 (1036.7) + 0.40 (353.4) = 607.9. Uplift: 0.35 (1036.7) = 362.9 kip, and 0.9 of the weight 19.635 (65)(0.15) = 191.4: 172.3. */
test('a shaft in clay, compression and uplift, by hand', () => {
  const r = run1(P => { P.layers = [clay()]; P.geom.zw = null; P.loads = [ld('str', 500), ld('str', -400), ld('ext', -400)]; }), a = r.A.str.sum, Rs = PI * 5 * 60 * 1.1, Rp = PI * 6.25 * 18; near(a.Rs, Rs, 0.1, 'Rs'); near(a.Rp, Rp, 0.1, 'Rp'); near(a.fR, 0.45 * Rs + 0.4 * Rp, 0.1, 'RR'); near(chk(r, 'ax.cs').ratio, 500 / 607.9, 1e-3, 'compression');
  const Wt = PI * 6.25 * 65 * 0.15; near(r.A.W.str.eff, Wt, 0.1, 'weight'); near(chk(r, 'ax.us').ratio, (400 - 0.9 * Wt) / (0.35 * Rs), 2e-3, 'uplift'); near(chk(r, 'ax.ux').ratio, (400 - 0.9 * Wt) / (0.8 * Rs), 0.06, 'uplift, Extreme Event');
});
/* scour of 10 ft in a uniform clay: 10 ft less of side resistance below the 5 ft that are not counted; the casing takes 40 % off along its length */
test('scour and casing, by hand', () => {
  const r = run1(P => { P.layers = [clay()]; P.geom.scour = 10; P.geom.zw = null; }), c = run1(P => { P.layers = [clay()]; P.cas.on = true; P.cas.L = 25; P.cas.k = 0.6; P.geom.zw = null; }); near(r.A.str.sum.Rs, PI * 5 * 50 * 1.1, 0.1, 'scour'); near(r.A.ext.sum.Rs, PI * 5 * 60 * 1.1, 0.1, 'no scour in the Extreme Event'); near(c.A.str.sum.Rs, PI * 5 * 1.1 * (40 + 0.6 * 20), 0.1, 'casing');
});
/* rock, qu 120 ksf, concrete 4 ksi (576 ksf): qs = pa sqrt(qu/pa) = 2.12 sqrt(56.6) = 15.95 ksf; 4 ft socket 12 ft long: 150.8 x 15.95 = 2405 kip; tip 2.5 (120) = 300 ksf on 12.566 ft2 */
test('a rock socket, by hand', () => {
  const r = run1(V.rock), s = r.A.str.S.filter(q => q.kind === 'rock'); near(s.reduce((a, q) => a + q.Rn, 0), PI * 4 * 12 * 2.12 * Math.sqrt(120 / 2.12), 2, 'side'); near(r.A.str.sum.Rp, 300 * PI * 4, 1, 'tip'); const o = run1(P => { V.rock(P); P.tip.over = false; }); assert.ok(o.A.str.S.filter(q => q.kind === 'clay').every(q => q.Rn === 0)); assert.ok(o.A.str.sum.fR < r.A.str.sum.fR);
  const weak = run1(P => { V.rock(P); P.conc.fc = 3; P.layers[1].qu = 2000; }), q = weak.A.str.S.find(x => x.kind === 'rock'); near(q.f, 2.12 * Math.sqrt(3 * 144 / 2.12), 0.35, 'the strength of the concrete limits it');
});
/* the neutral plane: above it the ground pushes the shaft down. In a stiff case the load there is the permanent load plus the drag load, and equals what holds the shaft below it */
test('drag load: the shaft is in equilibrium at the neutral plane', () => {
  const r = run1(V.drag), d = r.S.drag, q = d.q; near(d.Nm, 400 + d.DR, 1e-6, 'N at the neutral plane'); const below = q.col.filter(e => e.z > d.zn).reduce((a, e) => a + e.t * (e.dz || 1), 0); assert.ok(Number.isFinite(below)); near(q.col[q.col.length - 1].N2, q.tip, 0.02 * Math.max(1, d.Nm), 'the last element stands on the tip'); near(d.ws(d.zn), q.col.reduce((a, e) => (Math.abs(e.z - d.zn) < Math.abs(a.z - d.zn) ? e : a)).w, 0.12, 'shaft and ground settle alike there');
  const P0 = run1(P => { V.drag(P); P.drag.P = 700; }).S.drag; assert.ok(P0.zn < d.zn, 'more permanent load: a higher neutral plane'); assert.ok(P0.DR < d.DR);
});
/* group in clay, 14 ft on 5 ft shafts: 2.8 diameters; eta = 0.65 + 0.35 (0.3)/3.5 = 0.68. In sand 12.5 ft: 2.5 diameters: the value of the table. p-multiplier: the mean of the rows */
test('groups, by hand', () => {
  const c = run1(V.groupclay), s = run1(V.groupsand); near(c.G.eta, 0.68, 1e-9, 'clay'); near(s.G.eta, 0.67, 1e-9, 'sand, 2.5 diameters'); near(c.G.pm.pm, c.G.pm.rows.reduce((a, b) => a + b, 0) / c.G.pm.rows.length, 1e-9, 'mean of the rows'); assert.ok(run1(P => { V.groupclay(P); P.group.firm = true; }).G.eta === 1); near(run1(V.line).L.pm, 0.7, 1e-9, 'entered');
  const far = run1(P => { V.groupclay(P); P.group.sx = P.group.sy = 30; }); near(far.G.eta, 1, 1e-9, '6 diameters'); near(far.L.pm, (1 + 0.85 + 0.7) / 3, 1e-9, 'beyond 5 diameters the rows keep the values of 5');
});
/* 60 in, 20 #11: Ast 31.2, Ag 2827.4, rho 1.103 %. P0 = 0.85 (4)(2827.4 - 31.2) + 31.2 (60) = 11,379; welded hoops 0.85 P0 (0.75) = 7254 kip. Clear distance: ring 46.59 in: pi (46.59)/20 - 1.41 = 5.91 in */
test('the concrete shaft, by hand', () => {
  const r = run1(() => {}), S = r.C.Z[0].S; near(S.P0, 0.85 * 4 * (S.Ag - 31.2) + 31.2 * 60, 1, 'P0'); near(0.75 * S.Pmax, 7254, 3, 'P_r'); near(r.C.cs, PI * (60 - 12 - 1.41) / 20 - 1.41, 0.01, 'clear distance'); near(S.Tn, 31.2 * 60, 1e-6, 'tension');
  const u = run1(P => { P.loads = [ld('str', -250)]; P.geom.L = 90; }); near(chk(u, 'rc.ts').ratio, 250 / (0.9 * 31.2 * 60), 1e-3, 'bars in tension');
  // Extreme Event: phi 0.9 on axial load and bending (Art. 5.11.4.1.2): P_r = 0.9 (0.85)(11,379) = 8705 kip; M_r is 0.9 of the nominal moment at P_u / 0.9
  near(chk(r, 'rc.px').ratio, 540 / (0.9 * 0.85 * S.P0), 1e-3, 'P_r, Extreme Event'); const SE = W.DSSection; near(SE.Mr(S, 540, 0.9).M, 0.9 * SE.Mr(S, 600, 1).M, 20, 'M_r, Extreme Event'); const one = run1(P => { P.crit.fx = 1; }); assert.ok(one.C.pm.Mr > r.C.pm.Mr); near(stepsOf(r).get('rc.Mr'), 0.9 * stepsOf(r).get('rc.Mn'), 2, 'phi M_n');
});

test('a wide range of projects: values, steps, links, the report, the drawings', () => {
  const bad = [], seen = new Set(), tex = (s, w) => { if (!s || seen.has(s)) return; seen.add(s); try { katex.renderToString(s, { ...W.SharedSteps.katexOpt, throwOnError: true }); } catch (e) { bad.push(`${w}: ${s} (${e.message.slice(0, 80)})`); } };
  Object.keys(V).forEach(at => {
    const P = make(at), r = D.run(P), ids = new Set(); assert.equal(r.issues.length, 0, `${at}: ${r.issues}`); const m = B.model(r); assert.ok(r.checks.length > 8, at); r.checks.forEach(c => { if (c.ratio != null && Number.isNaN(c.ratio)) bad.push(`${at}: ${c.id} NaN`); if (!B.TABS.some(t => t[0] === c.tab)) bad.push(`${at}: ${c.id} tab ${c.tab}`); });
    m.sections.forEach(s => s.subs.forEach(u => u.items.forEach(q => { const js = JSON.stringify(q); if (/NaN|undefined|Infinity/.test(js)) bad.push(`${at}: ${u.id} ${js.match(/.{0,40}(NaN|undefined|Infinity).{0,20}/)[0]}`); if (q.type === 'figure' && !/^<svg/.test(q.svg)) bad.push(`${at}: ${u.id} has no figure`); if (q.type === 'table') q.rows.forEach(w => { if (w.length !== q.head.length) bad.push(`${at}: ${u.id} row of ${w.length} under ${q.head.length}`); }); if (q.type !== 'steps') return; if (!q.steps.length) bad.push(`${at}: ${u.id} has an empty list of steps`);
      q.steps.forEach(x => { if (ids.has(x.id)) bad.push(`${at}: ${x.id} twice`); ids.add(x.id); if (!Number.isFinite(x.value) && !/^(no equilibrium|not stable|not reached|beyond the curve)$/.test(x.value)) bad.push(`${at}: ${x.id} = ${x.value}`); if (B.tabOf(x.id) !== s.id) bad.push(`${at}: ${x.id} opens ${B.tabOf(x.id)}, is on ${s.id}`); tex(x.sym, x.id); tex(x.eq, x.id); tex(x.sub, x.id); tex(W.SharedSteps.unitTeX(x.unit), `unit of ${x.id}`); if (/katex-error/.test(line(x))) bad.push(`${at}: ${x.id} does not typeset`); }); })));
    D.steps(r).forEach(x => { if (!ids.has(x.id)) bad.push(`${at}: ${x.id} is worked but not shown`); }); r.checks.forEach(c => { if (c.step && !ids.has(c.step)) bad.push(`${at}: ${c.id}: no step ${c.step}`); if (c.ratio != null && !c.step) bad.push(`${at}: ${c.id} has no step`); });
    const t = W.SharedReport.text(W.SharedReport.build(m)); const x = /\[\[|NaN|undefined|§\?/.exec(t); if (t.length < 4000 || x) bad.push(`${at}: report text ${x && t.slice(x.index - 60, x.index + 40)}`); W.DSNotes.symbols(P).forEach(q => tex(q[0], 'symbol')); const n = W.DSNotes.of(P); Object.values(n).forEach(L => L.forEach(s => { if (typeof s !== 'string' || /undefined|NaN/.test(s)) bad.push(`${at}: note ${s}`); })); assert.ok(!/pending engineer/i.test(JSON.stringify(n)));
    ['D', 'B'].forEach(paper => { const b = W.DSDraw.build(r, { paper }), v = W.SharedDxf.validate(b.D.toDXF()); assert.ok(v.ok, `${at} ${paper}: ${v.errors.slice(0, 2)}`); assert.equal(b.sheets.length, 2); });
  }); assert.deepEqual(bad.slice(0, 25), []);
});

test('the ratios move the right way', () => {
  const of1 = f => { const P = M.defaults(); f(P); return Object.fromEntries(D.run(M.normalize(P)).checks.map(c => [c.id, c.ratio])); }, a = of1(() => {}), up = (f, ids, m) => { const b = of1(f); ids.forEach(i => assert.ok(b[i] > a[i] + 1e-6, `${m}, ${i}: ${a[i]} -> ${b[i]}`)); };
  up(P => { P.geom.L = 55; }, ['ax.cs', 'ax.cx', 'st.s'], 'shorter'); up(P => { P.layers[2].su = 1.5; }, ['ax.cs', 'ax.cx', 'st.s'], 'weaker clay'); up(P => { P.loads.forEach(l => { l.V *= 2; l.M *= 2; }); }, ['la.ps', 'la.px', 'la.s', 'rc.b', 'rc.v'], 'more lateral load'); up(P => { P.bars.n = 12; }, ['rc.b'], 'fewer bars'); up(P => { P.geom.scour = P.geom.scourX = 10; }, ['ax.cs', 'ax.cx', 'la.ps', 'la.s', 'rc.b'], 'scour');
  up(P => { P.layers[0].N = 4; }, ['ax.cs', 'la.ps', 'la.s'], 'looser sand'); up(P => { P.geom.D = 4; }, ['ax.cs', 'la.ps', 'la.s', 'rc.b'], 'narrower'); up(P => { P.tie.s = 9; }, ['rc.v'], 'wider hoops'); up(P => { Object.assign(P.group, { on: true, nx: 3, ny: 1, sx: 15 }); }, ['la.ps', 'la.s'], 'group'); up(P => { P.py.cyclic = true; }, ['la.ps'], 'cyclic'); up(P => { P.geom.zw = 0; }, ['ax.cs'], 'high water'); up(P => { P.wt = 'eff'; }, ['ax.cs', 'ax.cx'], 'weight added');
});

test('the inputs that do not agree are named, and nothing is worked', () => {
  const bad = f => { const P = M.defaults(); f(P); const r = D.run(P); assert.ok(r.issues.length, String(f)); assert.equal(r.checks.length, 0); assert.equal(D.verdict(r).c, 'open'); assert.ok(W.SharedReport.text(W.SharedReport.build(B.model(r))).includes(r.issues[0].slice(0, 20))); };
  bad(P => { P.geom.D = 0; }); bad(P => { P.loads = []; }); bad(P => { P.layers[1].top = 0; }); bad(P => { P.layers[0].g = 60; }); bad(P => { P.geom.scour = 70; }); bad(P => { P.sock = { on: true, z: 90, D: 4 }; }); bad(P => { P.sock = { on: true, z: 50, D: 6 }; }); bad(P => { P.bars.n = 4; }); bad(P => { P.bars.cover = 32; }); bad(P => { Object.assign(P.group, { on: true, sx: 4 }); }); bad(P => { P.geom.stick = 64; });
});

test('the saved project: a round trip, an old or damaged one, its own keys', () => {
  const P = make('scour'), st = new Map(), LS = { getItem: q => (st.has(q) ? st.get(q) : null), setItem: (q, v) => st.set(q, String(v)), removeItem: q => st.delete(q) }; P.title.name = 'A'; assert.deepEqual(J(M.normalize(J(P))), J(P)); assert.deepEqual(J(M.fromFile(J(M.toFile(P))).project), J(P)); assert.throws(() => M.fromFile({ format: 'other' })); assert.ok(M.save(LS, P)); assert.deepEqual(J(M.load(LS).project), J(P));
  Object.values(M.KEYS).forEach(q => assert.ok(q.startsWith('drilledshaft.'), q)); assert.equal(M.KEYS.projects, 'drilledshaft.projects.v1'); LS.setItem(M.KEYS.current, '{bad'); const r = M.load(LS); assert.equal(r.unreadable, true); assert.equal(st.get(M.KEYS.unreadable), '{bad'); assert.deepEqual(J(M.normalize({ geom: { D: 'x' }, layers: 3, conc: null, head: 'zz', tie: { type: 'zz' } })), J(M.normalize(M.defaults())));
  assert.throws(() => M.normalize(Object.assign(M.defaults(), { v: 2 })), /newer/); const dry = M.defaults(); dry.geom.zw = null; assert.equal(M.normalize(J(dry)).geom.zw, null, 'no groundwater stays so'); const Q = M.defaults(); Q.extra = { a: 1 }; assert.deepEqual(J(M.normalize(Q)).extra, { a: 1 }, 'unknown fields are kept');
});

test('sizes that pass: the new project is run again and meets the checks it says it meets', () => {
  const S = { heavy: P => { P.loads[0].P = 1400; P.loads[1].P = 1000; }, lateral: P => { P.loads.forEach(l => { l.V *= 5; l.M *= 5; }); }, rock: P => { V.rock(P); P.loads[0].P = 4000; P.loads[1].P = 2600; } }; Object.keys(S).forEach(v => { const P = M.defaults(); S[v](P); const P1 = M.normalize(P), b = JSON.stringify(P1); assert.equal(D.run(P1).status, 'fail', v); const z = W.DSSize.size(P1); assert.equal(JSON.stringify(P1), b, 'the project is not changed'); const Q = J(P1); z.changes.forEach(c => M.set(Q, c.path, c.to)); assert.deepEqual(J(D.run(M.normalize(Q)).checks.filter(c => c.st === 'fail').map(c => c.id).sort()), J(z.left).map(c => c.id).sort(), v); assert.ok(z.found, v); assert.equal(z.left.length, 0, v); });
});

test('the page loads files that exist, and every file of the app', () => {
  const d = path.join(ROOT, 'apps/drilled-shaft'), h = fs.readFileSync(path.join(d, 'index.html'), 'utf8'), f = [...h.matchAll(/'((?:\.\.\/\.\.\/shared|engine|ui|report)\/[\w-]+\.(?:js|css))'/g)].map(m => m[1]); f.forEach(q => assert.ok(fs.existsSync(path.join(d, q)), q)); ['engine', 'ui', 'report'].forEach(k => fs.readdirSync(path.join(d, k)).forEach(q => assert.ok(f.includes(`${k}/${q}`), `${k}/${q} is not loaded`))); assert.ok(!/type="module"/.test(h));
});
