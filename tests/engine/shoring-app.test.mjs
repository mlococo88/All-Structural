// The Sheet Pile Wall and Soldier Pile Wall apps (apps/sheet-pile-wall, apps/soldier-pile-wall) without a browser: the whole design of
// shared/shoring-design.js and what the screens are fed by (shoring-model, -report, -notes, -draw, -size).
//   1. a wall with one tieback worked by hand, by allowable stress and by LRFD; 2. a wide range of projects: no NaN, no step shown twice, every
//   check's step on the tab its link opens, every step string valid KaTeX, valid DXF files; 3. the ratios move the right way; 4. the saved
//   project; 5. both pages load the same files, and every file exists. The sizes that pass: shoring-size.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test, ROOT } from './harness.mjs';
import { W, D, R, near, J, katex, KINDS, of, V, make } from './shoring-cases.mjs';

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
    assert.deepEqual(J(M.normalize({ geom: { H: 'x' }, sup: 3, soil: null, basis: 'zz' })), J(Object.assign(M.defaults(), { conn: false, spr: { on: false, ka: 1 } })));
    const old = J(M.defaults()); delete old.conn; old.sup.forEach(q => { delete q.con; delete q.ws.gap; }); const o = M.normalize(old), g = D.run(o), f = D.run(M.defaults()); assert.equal(o.conn, false, 'a project saved before the connections opens with them off'); assert.ok(!g.checks.some(c => /^s1c/.test(c.id)) && f.checks.some(c => /^s1c/.test(c.id))); g.checks.forEach(c => assert.equal(c.ratio, f.checks.find(q => q.id === c.id).ratio, c.id)); const O = of(k === 'sheet' ? 'soldier' : 'sheet'); assert.throws(() => O.fromFile(J(M.toFile(P))), 'a file of the other wall is refused'); });
});

test('design sections: one project, several walls; each is the same design as on its own', () => {
  KINDS.forEach(k => {
    const M = of(k), P = M.defaults(), one = JSON.stringify(M.defaults()), old = J(P); delete old.secs; delete old.at; assert.equal(JSON.stringify(M.normalize(old)), one, 'a project saved before opens as one section'); assert.equal(M.sections(P).length, 1); assert.equal(M.sections(P)[0].P, P);
    M.addSection(P); assert.deepEqual(J(P.secs.map(s => [s.name, !!s.d])), [['Section 1', true], ['Section 2', false]]); V.clay(P, M); P.geom.H = 24; P.secs[1].name = 'Deep end'; M.addSection(P); V.cantilever(P, M); P.crit.phiP = 0.7; assert.equal(P.at, 2);
    const own = v => { const Q = M.defaults(); v(Q); Q.crit.phiP = 0.7; return Q; }, alone = [own(() => {}), own(Q => { V.clay(Q, M); Q.geom.H = 24; }), own(Q => { V.clay(Q, M); Q.geom.H = 24; V.cantilever(Q, M); })], num = r => JSON.stringify([r.checks, r.dem.steps, r.em.steps]);
    const check = (X, at) => M.sections(X).forEach((s, i) => assert.equal(num(D.run(s.P)), num(D.run(alone[i])), `${k} ${at}, ${s.name}`)); check(P, 'as built'); M.openSection(P, 0); assert.equal(P.geom.H, 18); check(P, 'another one open'); const F = M.fromFile(J(M.toFile(P))).project; assert.equal(JSON.stringify(F), JSON.stringify(P), 'file'); check(F, 'from its file');
    const L = M.sections(P).map(s => ({ ...s, r: D.run(s.P) })), m = R.model(L), d = W.SharedReport.build(m), t = W.SharedReport.text(d); assert.deepEqual(J(d.unresolved), []); assert.deepEqual(J([...d.dup]), []); assert.ok(!/NaN|undefined|\[\[/.test(t)); assert.match(t, /Deep end: Wall analysis/); assert.ok(m.sections.filter(s => /Nomenclature/.test(s.title)).length === 1 && /@1:in:soil/.test(JSON.stringify(m)));
    const B = W.SharedShoringDraw.build(L, { paper: 'D' }), v = W.SharedDxf.validate(B.D.toDXF()); assert.ok(v.ok, v.errors[0]); assert.equal(B.sheets.length, 9); assert.equal(new Set(B.sheets.map(s => s.id)).size, 9); assert.match(B.D.toDXF(), /DEEP END: ELEVATION/); assert.match(B.D.toDXF(), /SHEET S[PL]W-9 OF 9/);
    M.dropSection(P, 0); assert.deepEqual(J([P.at, P.geom.H, P.secs.map(s => s.name)]), [0, 24, ['Deep end', 'Section 3']]); M.dropSection(P, 1); assert.deepEqual(J([P.secs, P.at, P.geom.H]), [[], 0, 24]);
    const bad = M.normalize({ ...J(F), at: 9 }); assert.equal(bad.at, 0); assert.equal(M.normalize({ ...J(F), secs: [{ name: 'A' }, 7, { name: 'B' }] }).secs.length, 0, 'a section with no data is left out');
  });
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

test('taking the supports out: the stages, the loads on what is left, the slabs, and no change without steps', () => {
  KINDS.forEach(k => {
    const P = make(k, 'out'), r = D.run(P), P0 = J(P); P0.rem = []; const r0 = D.run(P0); assert.deepEqual(J(r.stages.map(s => [s.H, s.n, !!s.rem])), [[8, 0, false], [16, 1, false], [22, 2, false], [22, 1, true], [22, 0, true]]); assert.equal(r.fin.i, 2); assert.match(r.stages[4].name, /Stage 5: Floor slab in place at 12\.0 ft, support 1 taken out/);
    near(r.fin.cases.S1.r.D, r0.fin.cases.S1.r.D, 1e-12, 'the stages of the excavation are the same'); near(r.lv[1].T, r0.lv[1].T, 1e-12, 'support 2 is gone in the new stages'); assert.ok(r.lv[0].T > 1.2 * r0.lv[0].T, 'support 1 takes more'); assert.ok(r.dem.M > r0.dem.M && r.defl.y > r0.defl.y);
    // stage 4: hinges at the slab and the excavation, the full diagram: support 1 by moments about the slab
    const A = r.fin.app, w = k === 'sheet' ? 1 : P.pile.s, c = P.crit, q = r.stages[3].cases.S1; let M = 0; for (let i = 0; i < 21500; i++) { const z = (i + 0.5) / 1000, s = r.fin.m; M += (c.AEP * W.SharedShoringWall.ordinate(A.pts, z) + c.LS * W.SharedShoringSoil.side(s, z).LS) * w * (21.5 - z) / 1000; } near(q.T[0] / (M / 15.5), 1, 1e-3, 'T1 at stage 4'); assert.equal(q.T[1], undefined);
    near(r.br[0].T, q.B[0], 1e-12, 'base slab'); near(r.br[1].T, r.stages[4].cases.S1.B[1], 1e-12, 'floor slab'); assert.equal(r.stages[4].cases.S1.B[0], 0, 'the wall leaves the base slab'); const notes = W.SharedShoringDraw.noteList(r).filter(t => /DO NOT TAKE OUT/.test(t)); assert.equal(notes.length, 2); assert.match(notes[0], /LEVEL 2 UNTIL THE BASE SLAB AT EL\. 78\.50/);
    P.rem[0].z = 22; assert.match(D.run(P).issues.join(), /"Base slab" must be above the bottom of the excavation/); const old = J(of(k).defaults()); delete old.rem; assert.deepEqual(J(of(k).normalize(old).rem), []); assert.deepEqual(J(of(k).normalize({ ...old, rem: [{ z: 9 }, 3] }).rem), [{ name: 'Base slab', z: 9, n: 1 }]);
    const Q = make(k, 'out0'), qr = D.run(Q); assert.equal(qr.stages.length, 3); near(qr.stages[2].cases.S1.r.D0, D.run(Object.assign(J(Q), { sup: [], rem: [] })).fin.cases.S1.r.D0, 1e-9, 'every support out and no slab: a cantilever');
  });
});
