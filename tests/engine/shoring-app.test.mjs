// The Sheet Pile Wall and Soldier Pile Wall apps (apps/sheet-pile-wall, apps/soldier-pile-wall) without a browser: the whole design of
// shared/shoring-design.js and what the screens are fed by (shoring-model, -report, -notes, -draw, -size).
//   1. a wall with one tieback worked by hand, by allowable stress and by LRFD; 2. a wide range of projects: no NaN, no step shown twice, every
//   check's step on the tab its link opens, every step string valid KaTeX, valid DXF files; 3. the ratios move the right way; 4. the saved
//   project; 5. the sizes that pass, checked by a new run; 6. both pages load the same files, and every file exists.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';

const W = loadShared('steps.js', 'report.js', 'aisc-w.js', 'aisc-hp-c.js', 'aisc-hss.js', 'dxf.js', 'sheet-piles.js', 'shoring-soil.js', 'shoring-wall.js', 'shoring-support.js', 'shoring-connect.js', 'shoring-model.js', 'shoring-design.js', 'shoring-draw.js', 'shoring-notes.js', 'shoring-report.js', 'shoring-size.js');
const D = W.SharedShoringDesign, R = W.SharedShoringReport, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), J = v => JSON.parse(JSON.stringify(v));
const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js')), KINDS = ['sheet', 'soldier'], of = k => W.SharedShoringModel.of(k);
const V = {
  start: () => {}, cantilever: P => { P.sup = []; P.geom.H = 10; P.De = 14; },
  clay: (P, M) => { P.soil.layers = [M.layer({ name: 'Clay', kind: 'clay', su: 700, g: 115, gs: 115, t: 30 }), M.layer({ name: 'Clay 2', kind: 'clay', su: 1500, g: 120, gs: 120 })]; P.stab.B = 40; P.stab.Lx = 80; P.soil.clayMin = true; P.sup.push(M.support('tieback', { z: 13, ang: 20, sx: 8 })); },
  permanent: P => { P.use = 'perm'; P.eq.on = true; P.eq.kv = 0.05; P.lag.type = 'cip'; P.geom.beta = 10; P.vert.PD = 5; P.vert.PL = 3; P.vert.e = 6; P.vert.fs = 1; P.vert.qp = 20; P.stab.gs = 1.6; P.crit.defl = 1; },
  levels: (P, M) => { P.geom.H = 30; P.De = 20; P.sup = [6, 15, 23].map((z, i) => M.support(['tieback', 'deadman', 'raker'][i], { z, ang: 20, sx: 8 })); P.water = { on: true, zr: 15, zf: null, flow: 'seep' }; P.sur.qD = 100; P.sur.local = [M.local(), Object.assign(M.local(), { type: 'line', Q: 2, x: 6 }), Object.assign(M.local(), { type: 'point', P: 20, x: 8, y: 2 }), M.local({ type: 'rail', S: 22, H1: 1 })]; },
  asd: P => { P.basis = 'asd'; P.lag.type = 'precast'; P.soil.ka = 'coulomb'; P.soil.kp = 'wall'; P.soil.layers.forEach(l => { l.da = 12; l.dp = 12; }); },
  asdeq: P => { P.basis = 'asd'; P.use = 'perm'; P.eq.on = true; P.lag.type = 'plate'; P.sup[0].tendon = { type: 'bar', n: 1, A: 1.58, fu: 150 }; }, strut: (P, M) => { P.sup[0] = M.support('strut', { z: 5, sx: 12 }); P.lag.type = 'plate'; P.lag.S = 3; P.method.one = 'app'; }
};
const make = (k, v) => { const M = of(k), P = M.defaults(); V[v](P, M); return P; };

/* H 15 ft, one tieback at 4 ft every 8 ft, sand 30 degrees and 120 pcf, no surcharge, passive safety factor 1.5: Ka 1/3, Kp/FS 2, so 0.04 and 0.24 ksf/ft.
   Moments about the tieback: active above the excavation 4.5 k (arm 6 ft) = 27; below it 0.6 D at 11 + D/2, and the net triangle (0.24 - 0.04)/2 D2
   at 11 + 2D/3. So 27 + 6.6 D - 0.8 D2 - 0.0667 D3 = 0: D = 7.698 ft. T = 4.5 + 0.6 D - 0.1 D2 = 3.193 k/ft. The shear is zero at z = sqrt(T/0.02) =
   12.64 ft, where M = T (z - 4) - 0.02 z3/3 = 14.12 k-ft/ft. Wale: T L2/10 = 20.4 k-ft; the anchor at 15 degrees: 8 T / cos 15 = 26.4 k. */
const hand = basis => { const M = of('sheet'), P = M.defaults(); P.basis = basis; P.geom.H = 15; P.De = 10; P.sur.qL = P.sur.qD = 0; P.soil.layers = [M.layer({ name: 'Sand', t: 60, g: 120, gs: 125, phi: 30, c: 0 })]; P.sup = [M.support('tieback', { z: 4, sx: 8, ang: 15 })]; P.method.inc1 = 1; return P; };
test('one tieback, allowable stress, by hand', () => {
  const P = hand('asd'), r = D.run(P), q = r.fin.cases.S1.r; let d = 7; for (let i = 0; i < 50; i++) d -= (27 + 6.6 * d - 0.8 * d * d - d ** 3 / 15) / (6.6 - 1.6 * d - d * d / 5);
  near(d, 7.698, 0.001, 'the cubic'); assert.equal(r.issues.length, 0); near(q.D, d, 0.001, 'D'); const T = 4.5 + 0.6 * d - 0.1 * d * d, z = Math.sqrt(T / 0.02), Mm = T * (z - 4) - 0.02 * z ** 3 / 3; near(T, 3.193, 0.001, 'T'); near(q.T[0], T, 0.002, 'T'); near(q.dg.M, Mm, 0.01, 'M'); near(Mm, 14.12, 0.01, 'M by hand');
  const st = id => { for (const s of r.stages) for (const c of Object.values(s.cases)) { const x = (c.steps || []).find(y => y.id === id); if (x) return x.value; } return null; }; near(st('w2S1.M'), Mm, 0.01, 'the step');
  near(r.lv[0].ld.M, T * 6.4, 0.02, 'wale'); near(r.lv[0].a.T, 8 * T / Math.cos(Math.PI / 12), 0.03, 'anchor'); const f = r.checks.find(c => c.id === 'se.m'), big = Math.max(...r.stages.map(s => s.cases.S1.r.dg.M)); near(f.ratio, big / (P.sheet.Fy * P.sheet.S / 12 / 1.67), 0.002, 'flexure');
});
test('one tieback, LRFD: load factor 1.5 and resistance factor 0.75 give the same balance as a passive safety factor of 2', () => {
  const r = D.run(hand('lrfd')), a = hand('asd'); a.crit.fsP = 2; const s = D.run(a), q = r.fin.cases.S1.r, p = s.fin.cases.S1.r; near(q.D, p.D, 1e-6, 'D'); near(q.T[0], 1.5 * p.T[0], 1e-6, 'T'); near(q.dg.M, 1.5 * p.dg.M, 1e-6, 'M');
});

test('a wide range of projects: values, steps, links, the report, the drawings', () => {
  const bad = [], seen = new Set(), tex = (s, w) => { if (!s || seen.has(s)) return; seen.add(s); try { katex.renderToString(s, { ...W.SharedSteps.katexOpt, throwOnError: true }); } catch (e) { bad.push(`${w}: ${s} (${e.message.slice(0, 80)})`); } };
  KINDS.forEach(k => Object.keys(V).forEach(v => {
    const P = make(k, v), r = D.run(P), at = `${k} ${v}`, ids = new Set(), m = R.model(r); assert.equal(r.issues.length, 0, `${at}: ${r.issues}`); assert.ok(r.checks.length > 5, at);
    r.checks.forEach(c => { if (c.ratio != null && Number.isNaN(c.ratio)) bad.push(`${at}: ${c.id} NaN`); });
    m.sections.forEach(s => s.subs.forEach(u => u.items.forEach(q => { if (/NaN|undefined|Infinity/.test(JSON.stringify(q))) bad.push(`${at}: ${u.id} ${JSON.stringify(q).match(/.{0,40}(NaN|undefined|Infinity).{0,20}/)[0]}`); if (q.type !== 'steps') return;
      q.steps.forEach(x => { if (ids.has(x.id)) bad.push(`${at}: ${x.id} twice`); ids.add(x.id); if (!Number.isFinite(x.value)) bad.push(`${at}: ${x.id} = ${x.value}`); if (R.tabOf(x.id) !== s.id) bad.push(`${at}: ${x.id} opens ${R.tabOf(x.id)}, is on ${s.id}`); tex(x.sym, x.id); tex(x.eq, x.id); tex(x.sub, x.id); }); })));
    r.checks.forEach(c => { if (c.step && c.step.includes('.') && !ids.has(c.step)) bad.push(`${at}: no step ${c.step}`); }); m.sections.forEach(s => s.subs.forEach(u => u.items.forEach(q => (q.steps || []).forEach(x => String(x.note || '').replace(/§([\w.]+\w)/g, (a, id) => { if (!ids.has(id)) bad.push(`${at}: note to ${id}`); })))));
    const t = W.SharedReport.text(W.SharedReport.build(m)); assert.ok(t.length > 4000 && !/\[\[|NaN|undefined/.test(t), at); W.SharedShoringNotes.symbols(P).forEach(q => tex(q[0], 'symbol')); assert.ok(!/pending engineer/i.test(JSON.stringify(W.SharedShoringNotes.of(P))));
    ['D', 'B'].forEach(paper => { const b = W.SharedShoringDraw.build(r, { paper }), x = W.SharedDxf.validate(b.D.toDXF()); assert.ok(x.ok, `${at} ${paper}: ${x.errors.slice(0, 2)}`); assert.equal(b.sheets.length, 3); });
  })); assert.deepEqual(bad.slice(0, 12), []);
});

test('the ratios move the right way', () => {
  KINDS.forEach(k => { const of1 = f => { const P = of(k).defaults(); f(P); const r = D.run(P); return Object.assign({ De: r.em.Dreq }, Object.fromEntries(r.checks.map(c => [c.id, c.ratio]))); }, a = of1(() => {});
    const up = (f, ids, m) => { const b = of1(f); ids.forEach(i => assert.ok(b[i] > a[i] + 1e-6, `${k}: ${m}, ${i}: ${a[i]} -> ${b[i]}`)); }; up(P => { P.geom.H += 3; }, ['De', 'emb', 'se.m', 's1w.m', 's1a.t', 's1a.b'], 'deeper'); up(P => { P.sur.qL += 300; }, ['De', 'se.m', 's1a.t'], 'surcharge');
    up(P => { P.soil.layers.forEach(l => { l.phi -= 4; }); }, ['De', 'se.m', 's1a.t'], 'weaker sand'); up(P => { P.water = { on: true, zr: 8, zf: null, flow: 'none' }; }, ['De', 'se.m', 's1a.t'], 'water'); up(P => { P.use = 'perm'; }, ['se.m', 's1w.m'], 'steel loss'); });
  const two = D.run(make('sheet', 'levels')), tot = two.fin.cases.S1; assert.ok(tot.r.T.every(t => t > 0)); near(tot.r.T.reduce((a, b) => a + b, 0) + tot.r.Rb, tot.tab.reduce((a, b) => a + b.F, 0), 0.02, 'the supports and the embedment hold the whole load');
});

test('a tie rod off the middle of the pressure on its deadman is a check, and the sizes move the block', () => {
  const M = of('sheet'), P = M.defaults(); P.sup = [M.support('deadman', { z: 6, h1: 3, h2: 9 })]; const e = r => r.checks.find(c => c.id === 's1d.e'); assert.equal(e(D.run(P)).ok, true);   // middle of the pressure 2/3 (9^3 - 3^3)/(9^2 - 3^2) = 6.5 ft, 0.5 ft off, 1.0 ft at most
  near(D.run(P).lv[0].d.off, 0.5, 1e-9, 'e'); P.sup[0].h1 = 0.5; P.sup[0].h2 = 6.5; assert.equal(e(D.run(P)).ok, false); const z = W.SharedShoringSize.size(P); assert.ok(z.changes.some(c => /h1$/.test(c.path))); assert.equal(e(z.res).ok, true);
});

test('the saved project: a round trip, an old or damaged one, one key family for each app', () => {
  KINDS.forEach(k => { const M = of(k), P = make(k, 'levels'), st = new Map(), LS = { getItem: q => (st.has(q) ? st.get(q) : null), setItem: (q, v) => st.set(q, String(v)), removeItem: q => st.delete(q) }; P.title.name = 'A';
    assert.deepEqual(J(M.normalize(J(P))), J(P)); assert.deepEqual(J(M.fromFile(J(M.toFile(P))).project), J(P)); assert.throws(() => M.fromFile({ format: 'other' })); assert.ok(M.save(LS, P)); assert.deepEqual(J(M.load(LS).project), J(P));
    Object.values(M.KEYS).forEach(q => assert.ok(q.startsWith(k === 'sheet' ? 'spwall.' : 'soldierwall.'), q)); LS.setItem(M.KEYS.current, '{bad'); const r = M.load(LS); assert.equal(r.unreadable, true); assert.equal(st.get(M.KEYS.unreadable), '{bad');
    assert.deepEqual(J(M.normalize({ geom: { H: 'x' }, sup: 3, soil: null, basis: 'zz' })), J(Object.assign(M.defaults(), { conn: false })));
    const old = J(M.defaults()); delete old.conn; old.sup.forEach(q => { delete q.con; delete q.ws.gap; }); const o = M.normalize(old), g = D.run(o), f = D.run(M.defaults()); assert.equal(o.conn, false, 'a project saved before the connections opens with them off'); assert.ok(!g.checks.some(c => /^s1c/.test(c.id)) && f.checks.some(c => /^s1c/.test(c.id))); g.checks.forEach(c => assert.equal(c.ratio, f.checks.find(q => q.id === c.id).ratio, c.id)); const O = of(k === 'sheet' ? 'soldier' : 'sheet'); assert.throws(() => O.fromFile(J(M.toFile(P))), 'a file of the other wall is refused'); });
});

test('sizes that pass: the new project is run again and meets the checks it says it meets', () => {
  KINDS.forEach(k => Object.keys(V).forEach(v => { const P = make(k, v), b = JSON.stringify(P), z = W.SharedShoringSize.size(P), at = `${k} ${v}`; assert.equal(JSON.stringify(P), b, 'the project is not changed'); const Q = J(P), M = of(k); z.changes.forEach(c => { if (c.path !== 'sheet.name') M.set(Q, c.path, c.to); else Q.sheet = J(z.sheet); });
    const r = D.run(Q), f = r.checks.filter(c => c.st === 'fail').map(c => c.id).sort(); assert.deepEqual(f, z.left.filter(c => c.st === 'fail').map(c => c.id).sort(), at); }));
});

test('both pages load the same files, and every file exists', () => {
  const L = KINDS.map(k => { const d = path.join(ROOT, `apps/${k}-pile-wall`), h = fs.readFileSync(path.join(d, 'index.html'), 'utf8'), f = [...h.matchAll(/'(\.\.\/\.\.\/shared\/[\w-]+\.js)'/g)].map(m => m[1]); f.forEach(q => assert.ok(fs.existsSync(path.join(d, q)), q)); assert.match(h, new RegExp(`data-wall="${k}"`)); return f; }); assert.deepEqual(L[0], L[1]); assert.ok(L[0].length > 15);
});

/* Permanent wall by allowable stress: not more than 0.55 Fy on the elastic modulus (FHWA-IF-99-015 Section 5.4.1), no steel loss here.
   PZC 18: 0.55(50)(33.5)/12 = 76.8 k-ft/ft, against 50(33.5)/12/1.67 = 83.6 by AISC. HP14X73: 0.55(50)(107)/12 = 245.2 k-ft. */
test('permanent wall, allowable stress: 0.55 Fy, or AISC when chosen; no change to a temporary wall or to LRFD', () => {
  const cap = (k, f) => { const M = of(k), P = M.defaults(); Object.assign(P, { basis: 'asd', use: 'perm', loss: 0 }); if (f) f(P); const r = D.run(P), s = r.sec; return { M: s.Mcap, b: s.steps.some(q => /Mb$/.test(q.id)), r: s.flex.r }; };
  const a = cap('sheet'), b = cap('sheet', P => { P.crit.fbPerm = 'aisc'; }); near(a.M, 76.77, 0.01, 'PZC 18, 0.55 Fy'); near(b.M, 83.58, 0.01, 'PZC 18, AISC'); near(a.r / b.r, 83.58 / 76.77, 1e-3, 'ratio');
  const c = cap('soldier'), d = cap('soldier', P => { P.crit.fbPerm = 'aisc'; }); near(c.M, 245.2, 0.1, 'HP14X73, 0.55 Fy'); assert.ok(d.M > c.M && !d.b && c.b);
  assert.ok(!cap('sheet', P => { P.use = 'temp'; }).b && !cap('sheet', P => { P.basis = 'lrfd'; }).b); near(cap('sheet', P => { P.crit.omB = 2; }).M, 50 * 33.5 / 24, 1e-6, 'the smaller governs');
});

test('cohesion with a friction angle: a caution, and the load stays; an earthquake with no Mononobe-Okabe solution says so', () => {
  for (const k of KINDS) { const M = of(k), run = f => { const P = M.defaults(); f(P); return D.run(P); }, a = run(() => {}), b = run(P => P.soil.layers.forEach(l => { l.c = 2000; }));
    assert.equal(a.cautions.length, 0); assert.match(b.cautions[0], /cohesion/); assert.ok(b.lv[0].R > 0.7 * a.lv[0].R, `${k}: ${b.lv[0].R} vs ${a.lv[0].R}`);
    const q = P => { P.use = 'perm'; P.eq.on = true; P.eq.kh = 0.2; P.geom.beta = 20; }, c = run(q), d = run(P => { q(P); P.eq.Kae = 0.7; });
    assert.match(c.checks[0].label, /^Earthquake: the Mononobe-Okabe formula has no solution/); assert.equal(c.checks[0].ok, false); assert.doesNotMatch(d.checks[0].label, /Earthquake/); assert.ok(!c.press.steps.some(s => typeof s.value === 'number' && Number.isNaN(s.value)));
    assert.ok(!run(P => { P.use = 'perm'; }).press.steps.some(s => s.id === 'pr.th'), 'no earthquake steps when it is off'); }
});

test('the wale is drawn as its strength is worked: web level, its depth out from the wall', () => {
  const wo = W.SharedShoringDraw.waleOf, ex = L => { const q = L.flat(); return [0, 1].map(k => Math.max(...q.map(p => p[k])) - Math.min(...q.map(p => p[k]))); };
  [['2C', 'C12X20.7'], ['2C', 'MC18X42.7'], ['W', 'W14X90'], ['HP', 'HP14X73']].forEach(([type, name]) => { const w = wo({ type, name, gap: 8 }), s = w.s, L = w.prof(0, 0), [x, y] = ex(L); near(x, s.d, 1e-9, name + ' depth out from the wall'); near(y, type === '2C' ? 2 * s.bf + 8 : s.bf, 1e-9, name + ' height on the wall');
    // the outline bends about its strong axis under a load out from the wall: its own I about the vertical axis is Ix of the table (fillets left out)
    let I = 0; L.forEach(q => { let a = 0, cx = 0, ix = 0; q.forEach((p, i) => { const r = q[(i + 1) % q.length], c = p[0] * r[1] - r[0] * p[1]; a += c / 2; cx += (p[0] + r[0]) * c / 6; ix += (p[0] * p[0] + p[0] * r[0] + r[0] * r[0]) * c / 12; }); I += Math.abs(ix - cx * cx / a); }); near(I / ((type === '2C' ? 2 : 1) * s.Ix), 1, 0.05, name + ' I'); });
});
