// apps/steel-bridge/engine/crossframes.js against GirderDetail's own Cross-frames module (GM.cf.compute, GM.cf.checks with cfDiaChecks)
// and its DC1 cross-frame weight (gdXfW, gdXfModel, gdXfPts), taken from "Steel Bridge Design.html" and run in a Node vm (gd-source.mjs).
// Inputs: the GirderDetail states recorded from the page itself: tests/projects/sbd2-fat/*.json (P.cf, P.df.bridge with its frame list
// P.df.bridge.xf; 5 projects × 4 owners) and tests/projects/sbd2-stiff/*.json (P.cf, P.ts, P.bs, P.df.bridge; 40), GirderDetail's built-in
// inputs, and variations (frame types, member sizes, connections, wind, stability bracing on/off, user forces, fatigue ranges, the diaphragm
// with every channel and W, end diaphragms with jacking, owners).
// 1. This engine = GirderDetail in Node: every member value (A, r_x, r_z, ℓ, forces, KL/r, Q, P_e, P_n, P_r, A_n, U, resistances), the truss
//    unit forces, wind, the stability bracing values, every check item's ratio and status (CF1 to CF11, CFD, CFE), naWhy.
// 2. Weight: xfModel / xfW / xfPts = gdXfModel / gdXfW / gdXfPts on the recorded frame lists (every girder's point loads).
// (The frame list itself, engine/framing.js plXfDef = Preliminary sizing's, and Preliminary sizing in Node = the recorded P.df.bridge.xf: tests/engine/framing.test.mjs.)
// 3. Hand checks (arithmetic in the comments).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadShared, test, ROOT } from './harness.mjs';
import { gdBlock, gdDecl } from './gd-source.mjs';

const ENG = f => path.join(ROOT, 'apps/steel-bridge/engine', f);
const W = loadShared('units.js', 'steps.js', ENG('owners.js'), ENG('sections.js'), ENG('flexure.js'), ENG('model.js'), ENG('framing.js'), ENG('crossframes.js'));
const CF = W.SBDCrossframes, OW = W.SBDOwners;
const J = o => JSON.parse(JSON.stringify(o));
const rd = d => fs.readdirSync(path.join(ROOT, 'tests/projects', d)).filter(f => f.endsWith('.json')).sort().map(f => ({ f: `${d}/${f}`, ...JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/projects', d, f), 'utf8')) }));
const FIX = [...rd('sbd2-fat'), ...rd('sbd2-stiff')];

/* ---------- GirderDetail in Node ---------- */
const TAG = '\n// crossframes.test.mjs';
let GD = null;
function gd() {
  if (GD) return GD;
  const ctx = { console }; vm.createContext(ctx);
  vm.runInContext('var P = { df: { bridge: {} }, cf: {} }; var GM = {};', ctx);
  const loaded = new Set();
  const add = k => { if (loaded.has(k)) return; const d = gdDecl(k); if (!d) throw new Error(`GirderDetail declaration not found: ${k}`); loaded.add(k); vm.runInContext(d + TAG, ctx, { filename: `Steel Bridge Design.html (${k})` }); };
  const run = fn => { for (let k = 0; k < 400; k++) { try { return fn(ctx); } catch (e) { const m = /^(\w+) is not defined/.exec((e && e.message) || ''); if (!m || loaded.has(m[1])) throw e; add(m[1]); } } throw new Error('too many missing declarations'); };
  // constants first (optimized code does not see a const added later; gd-source.mjs)
  ['ES', 'T', 'GD_GR', 'RANK', 'ge', 'worst', 'parseDim', 'nm', 'rc', 'ckNew', 'LE', 'f0', 'f2', 'f3', 'frac', 'esc', 'PHI', 'BOLT', 'FUB', 'ANGLES', 'angleProps', 'CF_MEM', 'CF_CH', 'CF_DIA',
    'OWN_LIST', 'OWN_RULES', 'gdOwner', 'gdOwnR', 'gdOwnRules', 'gdOwnCite', 'LF_ONE', 'gdLF', 'steelProps', 'sum', 'ltbFnc', 'cfDiaSec', 'cfDiaOn', 'cfIsDia', 'cfDiaGap', 'cfDiaEnd', 'cfTypeRec', 'cfTsCP', 'cfCPsize', 'cfBsCP', 'cfCP', 'cfDiaFit', 'cfDiaChecks',
    'XF_ROW', 'gdXfW', 'gdXfModel', 'gdXfPts', 'dfOpt'].forEach(add);
  // SBXDG (2026-12-30, engineer approval): the stability bracing force of the diagonals (C6.7.4.2.2) is new in this app; GirderDetail has none there. The
  // reference gets the same one line, so that everything that follows from it (members, bolts, checks) is still compared; the force itself is checked by
  // hand in tests/engine/sb-brace-diagonals.test.mjs
  const cfTxt = gdBlock('GM.cf = {', '\n};\n') + '\n};', ubrLn = "[['TL', 1 / h, 0], ['BL', -1 / h, 0]]).forEach((f, i) => EL[i].ubr = f);"; assert.equal(cfTxt.split(ubrLn).length, 2, 'GirderDetail: the brace moment line');
  // SBPSB (2026-12-31, engineer approval): the stiffness check of Art. 6.7.4.2.2 (φ_sb = 0.80, 0.8 of the girder depth, β_sec of Eq. -12) is corrected in this
  // app; the reference gets the same three lines, so that what follows (C, M_br, bolts, checks) is still compared; the values by hand: sb-brace-stiffness.test.mjs
  const SBP = [['const deepFrame = hBr >= 0.8 * Dg,', 'const deepFrame = hBr >= 0.8 * (Dg + tc + tt),'], ['deep = hBr >= 0.8 * Dg,', 'deep = SB.full,'],
    ['bsec = deep ? Infinity : 3.3 * ES / ho * (1.5 * ho * tw ** 3 / 12 + tsp * bs ** 3 / 12);', 'wF = x => (x > 1e-9 ? 3.3 * ES / x * (Dg / x) ** 2 * (1.5 * x * tw ** 3 / 12 + tsp * bs ** 3 / 12) : Infinity), bsec = deep ? Infinity : 1 / (1 / wF((Dg + tt - tc - hBr) / 2) + 1 / wF((Dg + tc - tt - hBr) / 2));'],
    ['const Cs = SB.full ? 2.4 : 3.6 / 0.75, bReq = Cs * L * Mu ** 2 / (n * ES * Iyeff * Cb ** 2);', 'const Cs = C, bReq = C * L / (0.8 * n * ES * Iyeff) * (Mu / Cb) ** 2;']];
  const cfTx2 = SBP.reduce((s, [a, b]) => { assert.equal(s.split(a).length, 2, `GirderDetail: ${a}`); return s.replace(a, b); }, cfTxt);
  run(c => vm.runInContext(cfTx2.replace(ubrLn, ubrLn + " EL.forEach(e => { if (e.k === 'diag') e.ubr = (p.type === 'X' ? 1 : 2) * e.L / (S * h); });") + TAG, c, { filename: 'Steel Bridge Design.html (GM.cf)' }));
  const setP = P => { ctx.P = { cf: J(P.cf || {}), ts: J(P.ts || {}), bs: J(P.bs || {}), df: { bridge: J(P.dfBridge || {}), dl: J(P.dl || {}) } }; };
  GD = { ctx, run, setP,
    cf: P => { setP(P); return run(c => { const R = c.GM.cf.compute(c.P.cf); return { R, C: R.errors && R.errors.length ? null : c.GM.cf.checks(R) }; }); },
    xf: (P, b) => { setP(P); return run(c => { const X = c.gdXfModel(); return { X, G: c.gdXfPts(b, X) }; }); },
    def: () => J(run(c => c.GM.cf.def)) };
  return GD;
}
/* this engine's env from the recorded GirderDetail state (gdOwner, gdLF, P.ts, P.bs, P.df.bridge.skews) */
function envOf(P) {
  const b = P.dfBridge || {}, l = b.lf, lf = l && typeof l === 'object' && +l.m > 0 && +l.eta > 0 && +l.etaN > 0 ? l : { m: 1, eta: 1, etaN: 1 };
  return { owner: OW.LIST.includes(b.owner) ? b.owner : 'AASHTO', lf, skews: Array.isArray(b.skews) ? b.skews : null, ts: P.ts ? J(P.ts) : null, bs: P.bs ? J(P.bs) : null };
}

/* ---------- comparison ---------- */
const stats = { vals: 0, items: 0, cases: 0, diffs: [], worst: { rel: 0, what: '' } };
function cmp(list, where) {
  for (const [k, a, b] of list) {
    stats.vals++;
    if (Object.is(a, b) || a === b) continue;
    if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) continue;
    const rel = typeof a === 'number' && typeof b === 'number' && isFinite(a) && isFinite(b) ? Math.abs(a - b) / Math.max(1e-300, Math.abs(b)) : Infinity;
    if (rel > stats.worst.rel) stats.worst = { rel, what: `${where} ${k}: ${a} vs ${b}` };
    if (rel === 0) continue;
    stats.diffs.push(`${where} ${k}: ${a} vs GirderDetail ${b}`);
  }
}
const MEMK = ['A', 'rx', 'rz', 'xbar', 'L', 'Tu', 'Cu', 'cT', 'cC', 'lrx', 'KLr', 'bt', 'lim', 'Q', 'Po', 'Pe', 'Pn', 'Pr', 'Pyr', 'An', 'Lc', 'U', 'Pur', 'slC', 'Fmax', 'phRb', 'boltR', 'brgA', 'brgG', 'brgR', 'gage', 'edge', 'dP', 'df', 'name'];
const SBK = ['Dg', 'Iyc', 'Iyt', 'Iyeff', 'cD', 'tD', 'ho', 'L', 'n', 'Mu', 'Cb', 'Lb', 'C', 'Mbr', 'full', 'deepFrame', 'hBr', 'Ad', 'Lc', 'Ah', 'bbr', 'deep', 'bs', 'tsp', 'bsec', 'ng', 'bg', 'bT', 'bReq', 'Ix'];
const DIAK = ['d', 'Mn', 'Fnc', 'Vn', 'C', 'Fw', 'Mw', 'Vw', 'Mbr', 'nb', 's', 'ecc', 'sy2', 'ym', 'V', 'Vt', 'M', 'fmax', 'Mc', 'fw', 'res', 'phiRs', 'phiRb'];
function compareCF(P, where) {
  const g = gd().cf(P), R = CF.compute(J(P.cf), envOf(P));
  if (g.R.errors && g.R.errors.length) { assert.deepEqual(J(R.errors), J(g.R.errors), `${where} errors`); return; }
  assert.equal(R.errors.length, 0, `${where}: ${R.errors.join('; ')}`); stats.cases++;
  const a = R, b = g.R, L = [];
  ['S', 'h', 'Lb', 'dft', 'FT', 'gF', 'n', 's', 'e0', 'tg', 'Fy', 'Fu', 'Fub', 'thr', 'dh', 'emin', 'primary'].forEach(k => L.push([k, a[k], b[k]]));
  ['III', 'V'].forEach(w => ['V', 'PZ', 'W', 'Fw'].forEach(k => L.push([`W.${w}.${k}`, a.W[w][k], b.W[w][k]])));
  b.frames.forEach((e, i) => ['L', 'unit', 'ubr', 'lbl', 'k'].forEach(k => L.push([`frame${i}.${k}`, a.frames[i][k], e[k]])));
  b.combos.forEach((c, i) => c.f.forEach((q, j) => ['w', 'u', 'br', 'T', 'Cc'].forEach(k => L.push([`combo ${c.id}.${j}.${k}`, a.combos[i].f[j][k], q[k]]))));
  Object.keys(b.mem).forEach(k => MEMK.forEach(q => L.push([`mem.${k}.${q}`, a.mem[k][q], b.mem[k][q]])));
  assert.equal(!!a.SB, !!b.SB, `${where} SB`); if (b.SB) SBK.forEach(k => L.push([`SB.${k}`, a.SB[k], b.SB[k]]));
  cmp(L, where);
  const C = CF.checks(R);
  assert.deepEqual(J(C.map(c => c.id)), J(g.C.map(c => c.id)), `${where} check list`);
  // SBDX (2026-11-10, engineer approval): CFD / CFE have items new in this app (sbdx: axial, slenderness, axial + flexure) and a channel's M_n
  // per 6.12.2.2.5 (GirderDetail: 6.10.8): those are left out of the parity here (tests/engine/sb-diaphragm.test.mjs checks them by hand);
  // SB-25 (2026-11-13): the diaphragm fit item (sb25, CFD) is new in this app too and is left out the same way (tests/engine/sb-dia-fit.test.mjs).
  // SBLAT (2026-12-03, engineer decision): CFE's informational line (lat, no check) and SBEST's torsional stiffness at the supports (est) are new in this app and left out the same way (sb-dia-end-lat, sb-dia-end-stiff tests).
  // every other item equals GirderDetail's. The check's status and governing item include the new items, so they are compared for the rest only.
  const dia = id => /^CF[DE]$/.test(id), chOf = id => !!CF.cfDiaSec(id === 'CFE' ? CF.cfDiaEnd(P.cf.dia || {}) : P.cf.dia || {}).chS;
  g.C.forEach((c, i) => { const m0 = C[i], m = dia(c.id) ? { ...m0, items: m0.items.filter(it => !it.sbdx && !it.sb25 && !it.lat && !it.est) } : m0, skipMn = dia(c.id) && chOf(c.id);
    assert.equal(m.items.length, c.items.length, `${where} ${c.id} items`);
    if (!dia(c.id)) { assert.equal(m.status, c.status, `${where} ${c.id} status`); assert.equal(m.gov, c.gov, `${where} ${c.id} governing item`); }
    assert.equal(!!m.naWhy, !!c.naWhy, `${where} ${c.id} naWhy`);
    c.items.forEach((it, j) => { if (skipMn && m.items[j].mn) return; stats.items++; assert.equal(m.items[j].st === 'na' && m.items[j].lbl === 'component (see β_T)' && c.id === 'CF8' ? (m.items[j].step === 'cf.sb.bg' && m.items[j].r > 1 ? 'fail' : 'pass') : m.items[j].st, it.st, `${where} ${c.id} item ${j} (${it.loc}) status`);   // SBBS (2026-11-13): CF8's β_sec is a component of β_T ('na', labelled), GirderDetail's 'pass'; SBBG: β_br ('pass') and β_g (GirderDetail: fail when β_g < β_T,req) too cmp([[`${c.id}.${j}.r`, m.items[j].r ?? null, it.r ?? null]], where);
      if (it.cells && m.items[j].cells && c.id !== 'CF10') cmp(it.cells.map((v, q) => [`${c.id}.${j}.cell${q}`, m.items[j].cells[q], v]).filter(([, x, y]) => !/[a-zA-Z(]/.test(String(y))), where); }); });
  ['i', 'e'].forEach(k => { const x = b.DIA && b.DIA[k], y = a.DIA && a.DIA[k]; assert.equal(!!y, !!x, `${where} DIA.${k}`); if (x) cmp(DIAK.filter(q => !(q === 'Mn' && y.chS)).map(q => [`DIA.${k}.${q}`, y[q], x[q]]), where);
    if (x && y.chS) cmp([[`DIA.${k}.MnI (6.10.8, as GirderDetail)`, y.MnI, x.Mn]], where); });   // SBDX: a channel's 6.10.8 value is kept as MnI
  return { R, C };
}
/* variations of a GirderDetail state */
function variations(P0) {
  const out = [], v = (lbl, fn) => { const P = J(P0); P.cf = Object.assign(gd().def(), P.cf || {}); fn(P.cf, P); out.push([lbl, P]); };
  v('as recorded', () => {});
  ['X', 'Kb', 'Kt'].forEach(t => v(`type ${t}`, c => { c.type = t; }));
  v('L6x6x5/8 chords, L4x4x1/2 diagonals', c => { c.mem.top.sec = 'L6x6x5/8'; c.mem.bot.sec = 'L6x6x5/8'; c.mem.diag.sec = 'L4x4x1/2'; });
  v('LLV angles', c => { c.mem.top.sec = 'L5x3-1/2x3/8 (LLV)'; c.mem.diag.sec = 'L6x4x1/2 (LLV)'; c.type = 'Kt'; });
  v('custom slender angle', c => { c.mem.diag = { sec: 'custom', b1: 6, b2: 6, t: 0.3125 }; });
  v('grade 50 angles, 4 bolts of 1 in A490 threads excluded', c => { c.gA = '50'; c.conn = { ...c.conn, d: '1', gr: 'A490', thr: 'excl', n: 4, s: 3.5, e: 1.75, tg: 0.625 }; });
  v('3 bolts', c => { c.conn.n = 3; });
  v('1 bolt (error)', c => { c.conn.n = 1; });
  v('user forces and fatigue ranges', c => { c.user = { StrI: { top: 12, bot: -35, diag: 48 }, Con: { top: -20, bot: 15, diag: -30 }, Fat: { top: 2.5, bot: 4, diag: 6 } }; c.fatCat = 'E'; });
  v('fatigue E prime', c => { c.user.Fat = { top: 0, bot: 1.2, diag: 3 }; c.fatCat = 'Ep'; });
  v('stability bracing off', c => { c.sb.on = 'no'; });
  v('stability bracing, not full depth', c => { c.sb.full = 'no'; c.h = 30; });
  v('stability bracing, long span, large M_u', c => { c.sb.L = 180; c.sb.Mu = 9000; c.sb.n = 2; c.Lb = 30; });
  v('wind 160 mph, K_z 1.2', c => { c.wind.V = 160; c.wind.Kz = 1.2; });
  v('primary members', c => { c.primary = c.primary === 'yes' ? 'no' : 'yes'; });
  v('shallow girder', c => { c.dg = 40; c.sb.D = 36; c.h = 28; });
  // W14x22, W14x26, W18x46 … W18x65 (added 2026-12-10, ADW18) are not in GirderDetail's list: not compared (autodesign-cpfit.test.mjs checks their dimensions)
  [...CF.CF_DIA.map(s => s[0]).filter(n => !['W14x22', 'W14x26', 'W18x46', 'W18x50', 'W18x55', 'W18x60', 'W18x65'].includes(n)), ...CF.CF_CH.map(s => s[0])].forEach(sh => v(`diaphragm ${sh}`, c => { c.dia = { ...c.dia, on: 'yes', shape: sh }; }));
  v('diaphragm, end diaphragms MC18x42.7 with jacking', c => { c.dia = { ...c.dia, on: 'yes', shape: 'W24x55', eShape: 'MC18x42.7', eNb: 5, end: 'yes', Rj: 120, aj: 14, nb: 4, pitch: 3, ecc: 3.5 }; });
  v('diaphragm, custom W, stability off', c => { c.dia = { ...c.dia, on: 'yes', shape: 'custom', d: 30, bf: 10, tf: 0.75, tw: 0.5 }; c.sb.on = 'no'; });
  v('diaphragm, 2 bolts at 6 in, grade 36', c => { c.dia = { ...c.dia, on: 'yes', shape: 'C15x33.9', nb: 2, pitch: 6, gr: '36', ecc: 5 }; });
  return out;
}

test('This engine = GirderDetail GM.cf compute and checks (recordings × variations; every value, check item ratio and status)', () => {
  for (const fx of FIX) for (const [lbl, P] of variations(fx.P)) compareCF(P, `${fx.f} ${lbl}`);
  // GirderDetail's built-in inputs, AASHTO
  compareCF({ cf: gd().def(), dfBridge: {} }, 'built-in');
  console.log(`       cross-frames: ${stats.cases} cases, ${stats.vals} values, ${stats.items} check items; largest relative difference ${stats.worst.rel}${stats.worst.what ? ` (${stats.worst.what})` : ''}`);
  assert.deepEqual(stats.diffs.slice(0, 10), []);
  assert.ok(stats.cases > 1500, `${stats.cases}`);
});

test('DC1 cross-frame weight: xfModel, xfW, xfPts = gdXfModel, gdXfW, gdXfPts on the recorded frame lists (every girder point load)', () => {
  let n = 0, worst = 0;
  const modes = [{}, { xf: 'auto', xfAllow: 0 }, { xf: 'auto', xfAllow: 15 }, { xf: 'ovr', xfInt: 0.6, xfEnd: '' }, { xf: 'ovr', xfInt: 0.5, xfEnd: 1.2 }, { xf: 'off' }];
  for (const fx of rd('sbd2-fat')) { const b = fx.P.dfBridge;
    for (const dl of modes) for (const dia of [false, true]) {
      const P = J(fx.P); P.dl = dl; if (dia) P.cf.dia = { ...P.cf.dia, on: 'yes', shape: 'W24x55', eShape: 'C15x33.9' };
      const g = gd().xf(P, { spans: b.spans, xf: b.xf }), set = { mode: dl.xf || 'auto', allow: dl.xfAllow === undefined ? undefined : dl.xfAllow, Wi: dl.xfInt, We: dl.xfEnd };
      if (dl.xfAllow === undefined && !dl.xf) set.allow = undefined;
      const X = CF.xfModel(set, J(P.cf));
      ['on', 'kind', 'type', 'h', 'At', 'Ab', 'Ad', 'A', 'g', 'Ae', 'ge', 'Wi', 'We'].forEach(k => assert.deepEqual(X[k], g.X[k], `${fx.f} ${JSON.stringify(dl)} ${dia} X.${k}`));
      const G = CF.xfPts({ spans: b.spans, xf: b.xf }, X);
      if (!g.G) { assert.equal(G, null); continue; }
      g.G.forEach((pts, i) => pts.forEach((q, j) => { ['x', 'P', 'W', 'Lf'].forEach(k => { const d = Math.abs(G[i][j][k] - q[k]); worst = Math.max(worst, d); assert.ok(d === 0, `${fx.f} girder ${i + 1} point ${j} ${k}: ${G[i][j][k]} vs ${q[k]}`); }); assert.equal(G[i][j].end, q.end); n++; }));
    } }
  console.log(`       weight: ${n} point loads identical (largest difference ${worst})`);
  assert.ok(n > 10000, `${n}`);
});

test('Hand check: GirderDetail built-in cross-frame, L5x5x3/8 single angles, X-frame S = 114 in, h = 48 in', () => {
  // Angle L5x5x3/8 by leg rectangles: A = 5(0.375) + (5 − 0.375)(0.375) = 1.875 + 1.734375 = 3.609375 in².
  // Diagonal ℓ = √(114² + 48²) = √(12,996 + 2,304) = √15,300 = 123.693 in.
  // Wind, Strength III: P_Z = 2.56e-6(130²)(1.0)(1.0)(1.3) = 0.0562432 ksf; W = 0.0562432(62.5/12)/2 = 0.146467 kip/ft; F_w = 0.146467(25) = 3.66167 kip.
  // Strength V: P_Z = 2.56e-6(80²)(1.3) = 0.0212992 ksf; F_w = 0.0212992(5.208333)/2(25) = 1.38667 kip.
  const R = CF.compute(J(CF.DEF), {}), d = R.mem.diag;
  assert.ok(Math.abs(d.A - 3.609375) < 1e-12);
  assert.ok(Math.abs(d.L - Math.sqrt(15300)) < 1e-9);
  assert.ok(Math.abs(R.W.III.PZ - 0.0562432) < 1e-12 && Math.abs(R.W.III.Fw - 3.6616666) < 1e-6);
  assert.ok(Math.abs(R.W.V.Fw - 1.3866666) < 1e-6);
  // Compression (CF1): ℓ/r_x = 123.693/r_x; (KL/r)_eff = 72 + 0.75ℓ/r_x when ℓ/r_x ≤ 80, else 32 + 1.25ℓ/r_x.
  const lrx = d.L / d.rx, KLr = lrx <= 80 ? 72 + 0.75 * lrx : 32 + 1.25 * lrx, Pe = Math.PI ** 2 * 29000 * d.A / KLr ** 2, Po = 36 * d.A;   // P_o = QF_yA_g, Q below
  assert.ok(Math.abs(d.KLr - KLr) < 1e-12 && Math.abs(d.Pe - Pe) < 1e-9);
  // b/t = 5/0.375 = 13.333 > 0.45√(29,000/36) = 12.772, ≤ 0.91√(29,000/36) = 25.83: Q = 1.34 − 0.76(13.333)√(36/29,000) = 1.34 − 0.35702 = 0.98298
  assert.ok(Math.abs(d.Q - (1.34 - 0.76 * (5 / 0.375) * Math.sqrt(36 / 29000))) < 1e-12 && Math.abs(d.Q - 0.98298) < 1e-5);
  assert.ok(Math.abs(d.Po - d.Q * Po) < 1e-9);
  // Bolt shear (CF4): 2(0.80)(0.45)(0.6013)(120) = 51.9523 kip
  assert.ok(Math.abs(d.boltR - 51.95232) < 1e-9);
  // Stability bracing (CF7): I_yc = 0.75(16³)/12 = 256, I_yt = 1.125(16³)/12 = 384 in⁴; h_o = 60 + (0.75 + 1.125)/2 = 60.9375 in
  assert.ok(Math.abs(R.SB.Iyc - 256) < 1e-12 && Math.abs(R.SB.Iyt - 384) < 1e-12 && Math.abs(R.SB.ho - 60.9375) < 1e-12);
  // (SBPSB, 2026-12-31: h = 48 in is less than 0.8 of the girder depth, 49.50 in, so C = 3.6; before 2.4)
  // M_br = 3.6(1320)/(3(29,000)I_yeff)(24,984/1.0)²(300/(500(60.9375))), with I_yeff = 256 + (t/c)384; the step carries the value used
  const S = R.SB, Mbr = 3.6 * 1320 / (3 * 29000 * S.Iyeff) * (2082 * 12) ** 2 * 300 / (500 * 60.9375);
  assert.ok(Math.abs(S.Mbr - Mbr) < 1e-9); assert.equal(R.steps.find(s => s.id === 'cf.sb.Mbr').value, S.Mbr);
});

test('Hand check: weight of one interior X-frame in DC1 (S = 9.5 ft, h = 48 in, L5x5x3/8, +10 %)', () => {
  // S = 114 in; d = √(114² + 48²) = 123.693 in; W = (114(3.609375 + 3.609375) + 2(123.693)(3.609375))(0.2836)/1000 (1.10)
  //   = (822.938 + 892.909)(0.2836e-3)(1.10) = 1715.846(0.2836e-3)(1.10) = 0.535284 kip; each girder takes W/2 = 0.267642 kip.
  const X = CF.xfModel({ mode: 'auto', allow: 10 }, J(CF.DEF)), Wf = CF.xfW(X, 9.5, false);
  const ref = (114 * 2 * 3.609375 + 2 * Math.sqrt(15300) * 3.609375) * 0.2836 / 1000 * 1.1;
  assert.ok(Math.abs(Wf - ref) < 1e-15 && Math.abs(Wf - 0.535284) < 1e-5);
});

test('Analysis takes the cross-frame point loads of the framing (SB2-A6): source, count, total, equilibrium; explicit girder loads still win', () => {
  const W2 = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', ENG('model.js'), ENG('sections.js'), ENG('owners.js'), ENG('lldf.js'), ENG('loads.js'), ENG('flexure.js'), ENG('framing.js'), ENG('crossframes.js'), ENG('analysis.js'));
  const P = W2.SBDModel.defaultProject(); P.xs.skews = [28, 28, 28, 28];
  const AN = W2.SBDAnalysis, R = AN.analyzeGirder(P, 0, { ll: false }), LD = AN.loadsOf(P, P.girders[0], AN.moduleOf(P, 0));
  const X = W2.SBDCrossframes.pointLoads(P, 0);
  assert.equal(LD.src.xf, 'module'); assert.equal(LD.xf.length, X.pts.length); assert.ok(X.pts.length > 10);
  assert.ok(Math.abs(LD.xf.reduce((a, q) => a + q.P, 0) - X.tot) < 1e-12);
  // ΣR = steel + cross-frames, within 1e-7 relative (round-off). Before SB2-X1 was fixed (shared/moving-load.js staticAnalysis: a point load
  // 0.006 ft from the 218 ft station was meshed as a very short element) ΣR was 0.75 lb short of 102.66 kip (7.3e-6); now 2.4e-9.
  const wsTot = R.segs.reduce((a, s, i) => a + R.wSteel[i] * (s.x1 - s.x0), 0), sR = R.st.DC1steel.R.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sR - wsTot - X.tot) / (wsTot + X.tot) < 1e-7, `ΣR ${sR} vs ${wsTot + X.tot}`);
  assert.equal(X.line, 1, 'the plate girder takes cross-section girder G2 (interior): frames on both sides, W/2 each');
  const P2 = JSON.parse(JSON.stringify(P)); P2.girders[0].loads = { DC1wet: 1, DC2: 0.2, DW: 0.2, xf: [{ x: 50, P: 1 }] };
  assert.equal(AN.loadsOf(P2, P2.girders[0], null).src.xf, 'girder');
  P.crossframes.weight.mode = 'off'; assert.equal(AN.loadsOf(P, P.girders[0], null).src.xf, 'none');
});

test('Entered member forces: "Add to computed" (default, absent in older projects) or "Replace computed" per group (CFRM, 2026-11-01)', () => {
  const run = mut => { const p = J(CF.DEF); p.user.StrI = { top: 6, bot: -8, diag: 12 }; p.user.Con = { top: 2, bot: -1.5, diag: 3 }; mut(p); const R = CF.compute(p, null); return { R, C: CF.checks(R) }; };
  const strip = o => JSON.parse(JSON.stringify(o, (k, v) => k === 'steps' || k === 'p' || k === 'UM' || k === 'E' ? undefined : v));
  // 1. userMode absent = { add, add } = today's results, bit for bit (members, combos, checks)
  const A0 = run(() => {}), A1 = run(p => { p.userMode = { StrI: 'add', Con: 'add' }; });
  assert.deepEqual(strip(A1.R.mem), strip(A0.R.mem)); assert.deepEqual(strip(A1.R.combos), strip(A0.R.combos)); assert.deepEqual(strip(A1.C), strip(A0.C));
  assert.deepEqual(J(CF.userModes({})), { StrI: 'add', Con: 'add' }); assert.deepEqual(J(CF.defaults().userMode), { StrI: 'add', Con: 'add' });
  // 2. Constructibility, hand check (GirderDetail's built-in inputs): h = 48 in, f_br = 1/h = 0.0208333 per kip-in, M_br = 583.839 kip-in (SBPSB, 2026-12-31: h = 48 in is less than 0.8 of the girder depth, 49.50 in, so C = 3.6; before 2.4)
  //    top chord: |f_br M_br| = 583.839/48 = 12.1633 kip; add: T = 2 + 12.1633 = 14.163, C = −(2 − 12.1633) = 10.163 kip; replace: T = 2, C = 0
  const Rc = run(p => { p.userMode = { StrI: 'add', Con: 'replace' }; });
  const top = R => R.combos.find(c => c.id === 'Con').f.find(q => q.e.k === 'top');
  assert.ok(Math.abs(A0.R.SB.Mbr - 583.8394) < 1e-3); assert.ok(Math.abs(top(A0.R).T - (2 + A0.R.SB.Mbr / 48)) < 1e-9 && Math.abs(top(A0.R).Cc - (A0.R.SB.Mbr / 48 - 2)) < 1e-9);
  assert.equal(top(Rc.R).T, 2); assert.equal(top(Rc.R).Cc, 0);
  // top chord demands: add Tu 14.163 (Con), Cu 10.163 (Con); replace Tu 6 (Strength I), Cu 0; CF1 top 10.163/52.71 = 0.1928 → 0
  assert.ok(Math.abs(A0.R.mem.top.Tu - 14.163) < 1e-3 && A0.R.mem.top.cT === 'Con'); assert.equal(Rc.R.mem.top.Tu, 6); assert.equal(Rc.R.mem.top.cT, 'StrI'); assert.equal(Rc.R.mem.top.Cu, 0);
  const cf = (C, id) => C.find(c => c.id === id);
  assert.ok(Math.abs(cf(A0.C, 'CF1').items[0].r - 0.1928) < 1e-4); assert.equal(cf(Rc.C, 'CF1').items[0].r, 0);
  assert.ok(!cf(A0.C, 'CF7').naWhy && /Replace computed/.test(cf(Rc.C, 'CF7').naWhy) && cf(Rc.C, 'CF7').items.length === 0);
  assert.deepEqual(strip(cf(Rc.C, 'CF8')), strip(cf(A0.C, 'CF8')), 'CF8 (stiffness) unchanged');
  // 3. Strength, replace: the Strength III and V wind cases are not used; diagonal, Strength III: add |−0.69511 × 3.6617| = 2.545 kip; replace 0. The largest
  //    compression is Constructibility's either way (SBXDG, 2026-12-30): F_br L_d/S = 12.1633(123.693)/114 = 13.1975 kip, less the entered +3: 10.198 kip; the tension 3 + 13.198 = 16.198 kip governs over Strength I's 12
  const Rs = run(p => { p.userMode = { StrI: 'replace', Con: 'add' }; });
  assert.ok(Rs.R.combos.filter(c => c.off).map(c => c.id).join() === 'StrIII,StrV' && Rs.R.combos.filter(c => c.off).every(c => c.f.every(q => q.T === 0 && q.Cc === 0)));
  const dg = (R, id) => Math.max(...R.combos.find(c => c.id === id).f.filter(q => q.e.k === 'diag').map(q => q.Cc)); assert.ok(Math.abs(dg(A0.R, 'StrIII') - 0.69511 * 3.6617) < 2e-4); assert.equal(dg(Rs.R, 'StrIII'), 0);
  [A0, Rs].forEach(q => assert.ok(Math.abs(q.R.mem.diag.Cu - (A0.R.SB.Mbr / 48 * Math.sqrt(15300) / 114 - 3)) < 1e-9 && Math.abs(q.R.mem.diag.Cu - 10.198) < 1e-3 && q.R.mem.diag.cC === 'Con'));
  assert.ok(Math.abs(Rs.R.mem.diag.Tu - 16.198) < 1e-3); assert.deepEqual(strip(Rs.R.mem.top), strip(A0.R.mem.top), 'top chord: Constructibility governs either way');
  // 4. worked steps: which mode applies; none added where nothing is entered and the mode is the default
  const st = R => R.steps.filter(s => /^cf\.user\./.test(s.id));
  assert.deepEqual(J(st(A0.R).map(s => s.id)), ['cf.user.StrI', 'cf.user.Con']); assert.ok(st(A0.R).every(s => /Add to computed/.test(s.label)));
  assert.ok(/Replace computed/.test(st(Rc.R)[1].label) && /not added/.test(st(Rc.R)[1].note)); assert.ok(/not used/.test(st(Rs.R)[0].note));
  const D = CF.compute(J(CF.DEF), null); assert.equal(st(D).length, 0); assert.ok(!D.steps.find(s => s.id === 'cf.top.forces').note);
  // 5. the diaphragm: the entered (angle member) forces do not apply, its checks are the same in either mode
  const dia = m => { const p = J(CF.DEF); p.dia.on = 'yes'; p.userMode = { StrI: m, Con: m }; p.user.Con = { top: 2, bot: 0, diag: 0 }; return CF.checks(CF.compute(p, null)).filter(c => /^CF[DE]$/.test(c.id)); };
  assert.deepEqual(strip(dia('replace')), strip(dia('add')));
});
