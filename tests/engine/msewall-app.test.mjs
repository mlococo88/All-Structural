// The MSE Wall app (apps/mse-wall) without a browser: the whole design of engine/run.js and what the screens are fed by.
//   1. hand checks of what the published examples do not cover (extreme events, the panel, a block connection, layout rules); 2. a wide range of
//   projects: no NaN, no step shown twice, every check's step on the tab its link opens, every step string valid KaTeX, valid DXF files;
//   3. the ratios move the right way; 4. the saved project; 5. the sizes that pass, checked by a new run; 6. the page's files exist.
// The published examples: msewall-published.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';

const A = '../apps/mse-wall/', W = loadShared('steps.js', 'report.js', 'dxf.js', ...['model', 'loads', 'external', 'internal', 'extreme', 'facing', 'run', 'size', 'notes', 'drawings'].map(f => A + 'engine/' + f + '.js'), A + 'report/builders.js');
const M = W.MSEModel, D = W.MSERun, B = W.MSEReport, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), J = v => JSON.parse(JSON.stringify(v));
const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js'));
const line = x => { W.katex = katex; try { return W.SharedSteps.line(x, true); } finally { delete W.katex; } };
const cls = (P, c) => { P.rein.cls = c; P.rein.types = M.TYPES[c](); };
const V = {
  start: () => {}, full: P => { P.eq.on = true; P.ct.on = true; P.conn.Rn = 10; P.stab = { gs: 1.4, cs: 1.5, method: 'Bishop', dS: 0.5 }; P.soil.f.qs = 6; P.soil.f.cu = 2500; P.soil.f.zw = 5; P.soil.f.local = true; P.soil.r.Cu = 7; P.notes = 'A note'; },
  slope: P => { P.back = { type: 'infinite', beta: 20, S: 8 }; P.geom.L = 22; P.rein.steel = 'sm'; P.geom.front = 's2'; P.eq.on = true; }, broken: P => { P.back = { type: 'broken', beta: 26.565, S: 6 }; P.load.qD = 100; P.eq.on = true; P.geom.L = 18; P.ct.on = true; P.ct.type = 'post'; },
  blocks: P => { cls(P, 'sheet'); P.face.type = 'block'; P.face.wp = 5; P.layers = M.spread(20, 2, 0.67, 1, 1); P.conn = { Rn: null, a: 1.2, lam: 35, Tmax: 4, RFcr: 1.8 }; P.eq.on = true; P.ct.on = true; }, blocksm: P => { V.blocks(P); P.rein.geo = 'sm'; P.back = { type: 'broken', beta: 20, S: 5 }; },
  wire: P => { cls(P, 'grid'); P.face.type = 'wire'; P.rein.fill = 'high'; P.rein.life = 100; P.layers = M.spread(20, 2, 1, 1); }, twowire: P => { cls(P, 'twowire'); P.face.type = 'large'; P.face.hu = 18; P.face.Wu = 28; P.conn.a = 2; P.conn.lam = 30; P.eq.on = true; P.eq.site = 'B'; }, geostrip: P => { cls(P, 'geostrip'); P.eq.on = true; P.eq.kh = 0.15; },
  clay: P => { Object.assign(P.soil.f, { phi: 0, c: 2500, cu: 2500, g: 115 }); P.geom.sup = true; P.scour = 2; P.frost = 3; P.eq.on = true; }, steep: P => { P.back = { type: 'infinite', beta: 26, S: 1 }; P.eq.on = true; P.eq.PGA = 0.5; P.geom.L = 28; }, entered: P => { P.eq.on = true; P.eq.PAE = 12; P.eq.ya = 0.5; P.soil.f.qn = 20; P.soil.f.rock = true; P.crit.ecc = 0.25; P.crit.FS = 1.35; P.rein.F0 = 1.8; P.rein.F20 = 0.6; },
  tall: P => { P.geom.H = 45; P.geom.L = 34; P.geom.emb = 3; P.layers = M.spread(45, 2.5, 1.25, 3); P.load.x = 12; }, low: P => { P.geom.H = 6; P.geom.L = 8; P.layers = M.spread(6, 2.5, 1.25, 2); P.load.q = 0; P.face.hp = 5; }
};
const make = v => { const P = M.defaults(); V[v](P); return M.normalize(P); }, stepsOf = r => new Map(D.steps(r).map(s => [s.id, s.value])), chk = (r, id) => r.checks.find(c => c.id === id);

/* H 20 ft, L 15 ft, 125 pcf, level: W = 37.5 k/ft. Site Class D, PGA 0.2, S1 0.08: Fpga 1.4, Fv 2.4, kh0 0.28; alpha = 1 + 0.2 (0.5 (2.4)(0.08)/0.28 - 1)
   = 0.8686; kh 0.2432; theta 13.67 degrees. Mononobe-Okabe with phi 30, delta 20 degrees: numerator cos2(16.33) = 0.9210; the root
   sqrt(sin 50 sin 16.33 / cos 33.67) = 0.5087; KAE = 0.9210 / (0.9717 x 0.8323 x 2.2762) = 0.5003. PAE = 0.5 (0.5003)(0.12)(400) = 12.01 k/ft. */
test('earthquake, by hand', () => {
  const P = make('start'); P.eq.on = true; const r = D.run(P), s = stepsOf(r), Q = r.Q; near(s.get('eq.a'), 0.8686, 1e-3, 'alpha'); near(Q.kh, 0.2432, 1e-3, 'kh'); near(Q.kae, 0.5003, 2e-3, 'KAE'); near(Q.PAE, 12.01, 0.05, 'PAE'); near(s.get('eq.PIR'), 0.2432 * 37.5, 0.02, 'PIR');
  const q = 0.5 * 0.25, Pq = Q.kae * q * 20, c = Math.cos(Math.PI / 9), sn = Math.sin(Math.PI / 9), H1 = (Q.PAE + Pq) * c + 0.5 * Q.kh * 37.5, V1 = 37.5 + (Q.PAE + Pq) * sn; near(Q.C[0].H, H1, 1e-6, 'H'); near(Q.C[0].rs, H1 / (V1 * Math.tan(Math.PI / 6)), 1e-6, 'sliding: friction of the foundation soil');
  const PA = r.R.Kab * 0.12 * 400 / 2; near(Q.C[1].T, Math.max(0.5 * Q.PAE, PA), 1e-6, 'the second combination');
  /* the failure surface of steel: 0.3H wide down to H/2, then to the toe: 0.3(20)(10) + 0.3(10)2 = 90 ft2; a 5.5 in panel 0.06875 ksf x 20 */
  near(s.get('eq.Wa'), 0.125 * 90 + 1.375, 1e-3, 'W_a'); near(Q.layers.reduce((a, y) => a + y.Tmd, 0), Q.kh * (11.25 + 1.375), 1e-3, 'the layers share the inertia');
});
test('vehicle impact, by hand', () => {
  const P = make('start'); P.ct.on = true; const r = D.run(P), t = r.T.layers[0], l = r.I.layers[0]; assert.equal(t.tr, 2.3); assert.equal(t.tp, 1.3); near(t.rup, (t.T + 2.3) / (r.I.phi.tx * l.n * l.t.R / 5), 1e-6, 'rupture');
  /* pullout over the whole 15 ft: F* sigma C Le Rc, 250 psf on the soil (2 ft of it) */
  near(t.Pr, r.I.phi.px * l.F * 1 * (0.125 * l.z + 0.25) * 2 * 15 * l.Rc, 0.02 * t.Pr, 'pullout'); P.ct.type = 'post'; const u = D.run(P).T.layers; assert.equal(u[0].tr, 0.15); assert.equal(u[1].tr, 0.15);
});
/* a 5 ft panel under 0.4 ksf, anchors 1.25 ft from the top and 2.5 ft apart: R1 = R2 = 1.0 k/ft, M1 = M3 = 0.3125, M2 = 1.0 (1.0/0.8 - 1.25) = 0. */
test('the panel, by hand', () => {
  const P = make('start'), r = D.run(P), X = r.F, s = X.sig; near(X.R1, 2.5 * s, 1e-9, 'R1'); near(X.R2, 2.5 * s, 1e-9, 'R2'); near(X.M1, s * 0.78125, 1e-9, 'M1'); near(X.M2, 0, 1e-9, 'M2'); near(X.Mh, s * 6.25 / 8, 1e-9, 'M across'); near(X.sig, Math.max(...r.I.layers.map(l => l.Tr / l.Sv)), 1e-9, 'pressure');
  const a = 0.2 * 60 / (0.85 * 4 * 12); near(X.Mr, 0.9 * 12 * (2.75 - a / 2) / 12, 1e-9, 'M_r'); near(X.Vr, 0.9 * 0.0632 * 2 * 12 * Math.max(2.75 - a / 2, 0.72 * 5.5), 1e-9, 'V_r'); const P2 = make('start'); P2.face.z2 = 2; const Y = D.run(P2).F; near(Y.R1 + Y.R2, 5 * Y.sig, 1e-9, 'the reactions hold the load'); near(Y.M3, Y.sig * 1.75 ** 2 / 2, 1e-9, 'M3');
});
test('a block connection, by hand', () => {
  const r = D.run(make('blocks')), l = r.I.layers[2], C = l.C, N = Math.min(0.13 * l.z, C.N + 1e-9), T = Math.min(4, 1.2 + N * Math.tan(35 * Math.PI / 180)); near(C.Tc, T, 1e-6, 'test strength'); near(C.Tac, T / (1.8 * 1.1), 1e-6, 'long-term'); near(l.con, l.Tr / (r.I.phi.t * C.Tac * l.Rc), 1e-6, 'demand / capacity');
});
test('layout rules', () => {
  const f = g => { const P = make('start'); g(P); return D.run(P); }; near(f(() => {}).Y.Lmin, 14, 1e-9, '0.7H'); near(f(P => { P.geom.H = 10; P.geom.L = 10; P.layers = M.spread(10, 2.5, 1.25, 2); }).Y.Lmin, 8, 1e-9, '8 ft'); near(f(P => { P.geom.front = 's2'; }).Y.emb, 20 / 7, 1e-9, 'embedment on a 2H:1V slope'); near(f(P => { P.scour = 3; }).Y.emb, 5, 1e-9, 'scour');
  const rock = f(P => { P.soil.f.rock = true; P.soil.f.qn = 30; P.geom.emb = 0; }); near(rock.Y.emb, 0, 1e-12, 'no embedment on rock'); assert.ok(!rock.checks.some(c => c.id === 'ly.d')); near(f(P => { P.soil.f.rock = true; P.scour = 1; }).Y.emb, 3, 1e-9, 'scour on rock');
  const big = f(P => { Object.assign(P.face, { type: 'large', hu: 18, Wu: 24, gu: 140 }); P.layers = M.spread(20, 2.5, 1.25, 2); }); near(chk(big, 'ly.t').ratio, 1.25 / 3, 1e-6, 'large blocks: top layer within 1.5 depths'); near(chk(big, 'ly.b').ratio, 1.25 / 2, 1e-6, 'and one depth below the lowest');
  assert.equal(chk(f(P => { P.stab.gs = 1.35; }), 'gs.gs').st, 'pass'); assert.equal(chk(f(P => { P.stab.gs = 1.35; P.geom.sup = true; }), 'gs.gs').st, 'fail'); const ds = v => chk(f(P => { P.stab.dS = v; }), 'ly.ds').st; assert.equal(ds(11.9), 'pass', '1 in 100 is 12 in per 100 ft'); assert.equal(ds(12.1), 'fail');
});

test('a wide range of projects: values, steps, links, the report, the drawings', () => {
  const bad = [], seen = new Set(), tex = (s, w) => { if (!s || seen.has(s)) return; seen.add(s); try { katex.renderToString(s, { ...W.SharedSteps.katexOpt, throwOnError: true }); } catch (e) { bad.push(`${w}: ${s} (${e.message.slice(0, 80)})`); } };
  Object.keys(V).forEach(at => {
    const P = make(at), r = D.run(P), ids = new Set(), m = B.model(r); assert.equal(r.issues.length, 0, `${at}: ${r.issues}`); assert.ok(r.checks.length > 8, at); r.checks.forEach(c => { if (c.ratio != null && Number.isNaN(c.ratio)) bad.push(`${at}: ${c.id} NaN`); if (!B.TABS.some(t => t[0] === c.tab)) bad.push(`${at}: ${c.id} tab ${c.tab}`); });
    m.sections.forEach(s => s.subs.forEach(u => u.items.forEach(q => { if (/NaN|undefined|Infinity|null ?[,"\]] ?k/.test(JSON.stringify(q))) bad.push(`${at}: ${u.id} ${JSON.stringify(q).match(/.{0,40}(NaN|undefined|Infinity).{0,20}/)}`); if (q.type !== 'steps') return;
      q.steps.forEach(x => { if (ids.has(x.id)) bad.push(`${at}: ${x.id} twice`); ids.add(x.id); if (!Number.isFinite(x.value)) bad.push(`${at}: ${x.id} = ${x.value}`); if (B.tabOf(x.id) !== s.id) bad.push(`${at}: ${x.id} opens ${B.tabOf(x.id)}, is on ${s.id}`); tex(x.sym, x.id); tex(x.eq, x.id); tex(x.sub, x.id); tex(W.SharedSteps.unitTeX(x.unit), `unit of ${x.id}`); if (/katex-error/.test(line(x))) bad.push(`${at}: ${x.id} does not typeset`); }); })));
    D.steps(r).forEach(x => { if (!ids.has(x.id) && !/^ty/.test(x.id)) bad.push(`${at}: ${x.id} is worked but not shown`); }); r.checks.forEach(c => { if (c.step && !ids.has(c.step)) bad.push(`${at}: no step ${c.step}`); if (c.ratio != null && !c.step) bad.push(`${at}: ${c.id} has no step`); });
    const t = W.SharedReport.text(W.SharedReport.build(m)); const x = /\[\[|NaN|undefined|§\?/.exec(t); if (t.length < 4000 || x) bad.push(`${at}: report text ${x && t.slice(x.index - 40, x.index + 40)}`); W.MSENotes.symbols(P).forEach(q => tex(q[0], 'symbol')); const n = W.MSENotes.of(P); Object.values(n).forEach(L => L.forEach(s => { if (typeof s !== 'string' || !s || /undefined|NaN/.test(s)) bad.push(`${at}: note ${s}`); })); assert.ok(!/pending engineer/i.test(JSON.stringify(n)));
    ['D', 'B'].forEach(paper => { const b = W.MSEDraw.build(r, { paper }), v = W.SharedDxf.validate(b.D.toDXF()); assert.ok(v.ok, `${at} ${paper}: ${v.errors.slice(0, 2)}`); assert.equal(b.sheets.length, 3); });
  }); assert.deepEqual(bad.slice(0, 15), []);
});

test('the ratios move the right way', () => {
  const of1 = f => { const P = M.defaults(); P.conn.Rn = 10; P.eq.on = true; f(P); return Object.fromEntries(D.run(M.normalize(P)).checks.map(c => [c.id, c.ratio])); }, a = of1(() => {}), up = (f, ids, m) => { const b = of1(f); ids.forEach(i => assert.ok(b[i] > a[i] + 1e-6, `${m}, ${i}: ${a[i]} -> ${b[i]}`)); };
  up(P => { P.load.q = 500; }, ['ex.s', 'ex.ec', 'ex.b', 'in.rup', 'in.con', 'eq.s'], 'surcharge'); up(P => { P.soil.b.phi = 26; }, ['ex.s', 'ex.ec', 'ex.b', 'eq.s'], 'weaker retained soil'); up(P => { P.soil.r.phi = 30; }, ['in.rup', 'in.po', 'in.con'], 'weaker fill'); up(P => { P.geom.L = 12; }, ['ex.s', 'ex.ec', 'in.po', 'in.Le', 'ly.L', 'eq.s', 'eq.po'], 'shorter reinforcement');
  up(P => { P.back = { type: 'infinite', beta: 20, S: 1 }; P.load.q = 0; }, ['ex.s', 'ex.ec', 'in.rup'], 'slope'); up(P => { P.eq.PGA = 0.3; }, ['eq.s', 'eq.ec', 'eq.b', 'eq.rup', 'eq.po', 'eq.con'], 'stronger shaking'); up(P => { P.rein.life = 100; }, ['in.rup'], 'longer life'); up(P => { P.rein.types[0].Fy = 50; }, ['in.rup', 'eq.rup'], 'weaker steel');
});

test('the inputs that do not agree are named, and nothing is worked', () => {
  const bad = f => { const P = M.defaults(); f(P); const r = D.run(P); assert.ok(r.issues.length, String(f)); assert.equal(r.checks.length, 0); assert.equal(D.verdict(r).c, 'open'); assert.ok(W.SharedReport.text(W.SharedReport.build(B.model(r))).includes(r.issues[0].slice(0, 20))); };
  bad(P => { P.geom.H = 0; }); bad(P => { P.layers = []; }); bad(P => { P.layers[2].z = 25; }); bad(P => { P.back = { type: 'infinite', beta: 35, S: 1 }; }); bad(P => { P.face.d = 6; }); bad(P => { P.soil.f.phi = 0; }); bad(P => { P.geom.batter = 12; }); bad(P => { P.eq.on = true; P.eq.PGA = 0; });
});

test('the saved project: a round trip, an old or damaged one, its own keys', () => {
  const P = make('full'), st = new Map(), LS = { getItem: q => (st.has(q) ? st.get(q) : null), setItem: (q, v) => st.set(q, String(v)), removeItem: q => st.delete(q) }; P.title.name = 'A'; assert.deepEqual(J(M.normalize(J(P))), J(P)); assert.deepEqual(J(M.fromFile(J(M.toFile(P))).project), J(P)); assert.throws(() => M.fromFile({ format: 'other' })); assert.ok(M.save(LS, P)); assert.deepEqual(J(M.load(LS).project), J(P));
  Object.values(M.KEYS).forEach(q => assert.ok(q.startsWith('msewall.'), q)); assert.equal(M.KEYS.projects, 'msewall.projects.v1'); LS.setItem(M.KEYS.current, '{bad'); const r = M.load(LS); assert.equal(r.unreadable, true); assert.equal(st.get(M.KEYS.unreadable), '{bad'); assert.deepEqual(J(M.normalize({ geom: { H: 'x' }, layers: 3, soil: null, rein: { cls: 'zz' } })), J(M.normalize(M.defaults())));
  assert.throws(() => M.normalize(Object.assign(M.defaults(), { v: 2 })), /newer/); const Q = M.defaults(); Q.extra = { a: 1 }; assert.deepEqual(J(M.normalize(Q)).extra, { a: 1 }, 'unknown fields are kept');
});

test('sizes that pass: the new project is run again and meets the checks it says it meets', () => {
  let found = 0; Object.keys(V).forEach(v => { const P = make(v), b = JSON.stringify(P), z = W.MSESize.size(P); assert.equal(JSON.stringify(P), b, 'the project is not changed'); const Q = J(P); z.changes.forEach(c => M.set(Q, c.path, c.to)); const f = J(D.run(Q).checks.filter(c => c.st === 'fail').map(c => c.id).sort()); assert.deepEqual(f, J(z.left).map(c => c.id).sort(), v); if (z.found) { found++; assert.deepEqual(f.filter(i => /^(ex\.(s|ec|b)|in\.)/.test(i)), [], v); } }); assert.ok(found >= 8, `${found} found`);
});

test('the page loads files that exist, and every file of the app', () => {
  const d = path.join(ROOT, 'apps/mse-wall'), h = fs.readFileSync(path.join(d, 'index.html'), 'utf8'), f = [...h.matchAll(/'((?:\.\.\/\.\.\/shared|engine|ui|report)\/[\w-]+\.(?:js|css))'/g)].map(m => m[1]); f.forEach(q => assert.ok(fs.existsSync(path.join(d, q)), q)); ['engine', 'ui', 'report'].forEach(k => fs.readdirSync(path.join(d, k)).forEach(q => assert.ok(f.includes(`${k}/${q}`), `${k}/${q} is not loaded`))); assert.ok(!/type="module"/.test(h));
});
