/* shared/shoring-size.js — "Find sizes that pass" for the Sheet Pile Wall and Soldier Pile Wall apps (window.SharedShoringSize). No DOM. Created
   2026-12-31. Changes nothing itself: size(P) works on a copy and returns the changes. No formula here: every trial is the whole design of
   shared/shoring-design.js. For each check that is not met one part is made larger, in practical steps, until it is met; a check its part cannot
   satisfy leaves that part as it was. size(P) -> { issues } or { changes: [{ path, label, unit, from, to, why }], left: [{ id, label, group, st, tried, go }], res, runs }. */
(function () {
  'use strict';
  const M = window.SharedShoringModel, copy = M.of('sheet').copy, get = M.of('sheet').get, set = M.of('sheet').set, up = (v, s) => Math.round(Math.ceil(v / s - 1e-6) * s * 1e4) / 1e4, G = () => window.SharedShoringDesign;
  const MAX = { De: 80, Lu: 80, Lb: 40, n: 15, t: 8, pt: 4, pb: 24, bd: 30, bt: 1, bw: 0.5, sts: 1, gap: 16, As: 1.27, h: 16, tp: 1.5 };
  /* the shapes of a type, lightest first, with their strength */
  const lists = {}; function list(type) { return lists[type] || (lists[type] = G().names(type).map(nm => { const s = G().shape(type === '2C' ? 'C' : type, nm); return s ? { nm, W: s.W != null ? s.W : s.A * 3.4, Z: s.Zx, A: s.A } : null; }).filter(Boolean).sort((a, b) => a.W - b.W)); }
  const heavier = (type, now, r, why) => { const L = list(type), c = L.find(s => s.nm === now); if (!c) return null; const need = r > 1 && isFinite(r) ? Math.min(r, 6) : 1; return L.find(s => s.W > c.W + 1e-9 && (why === 'Z' ? s.Z >= c.Z * need * 0.98 : s.A > c.A)); };

  /* part(Q, r, c): one step on the copy Q for the check c; returns the paths changed, or null at the end of its range */
  const setTo = (Q, p, v) => { if (get(Q, p) === v) return null; set(Q, p, v); return [p]; };
  function part(Q, r, c) {
    const id = c.id, m = /^s(\d+)([a-z]?)\.?(.*)$/.exec(id), sup = m && r.sup[m[1] - 1], i = sup ? Q.sup.indexOf(sup) : -1;
    if (id === 'emb') { if (r.fail) return null; const v = up(Math.max(r.em.Dreq, Q.De + 0.01), 0.5); return v > MAX.De ? null : setTo(Q, 'De', v); }
    if (/^(se\.|si\.|de\.)/.test(id)) { if (r.sheet) { const T = window.SharedSheetPiles; if (!T || !T.pick) return null; const s = T.pick(Q.sheet.name, Q.sheet.S * Math.max(1, c.ratio) * 0.98); if (!s) return null; Object.assign(Q.sheet, s); return ['sheet.name']; } const s = heavier(Q.pile.type, Q.pile.name, c.ratio, 'Z'); return s ? setTo(Q, 'pile.name', s.nm) : null; }
    if (sup && m[2] === 'w') { const s = heavier(sup.ws.type, sup.ws.name, c.ratio, /v$/.test(id) ? 'A' : 'Z'); return s ? setTo(Q, `sup.${i}.ws.name`, s.nm) : null; }
    if (sup && m[2] === 'a') {
      if (id.endsWith('.t') || id.endsWith('.tt')) return sup.tendon.n >= MAX.n ? null : setTo(Q, `sup.${i}.tendon.n`, Math.min(MAX.n, Math.max(sup.tendon.n + 1, Math.floor(sup.tendon.n * c.ratio))));
      if (id.endsWith('.b')) { const v = up(sup.Lb * c.ratio, 1); return v > MAX.Lb ? null : setTo(Q, `sup.${i}.Lb`, v); } if (id.endsWith('.u')) { const v = up(sup.Lu * c.ratio, 1); return v > MAX.Lu ? null : setTo(Q, `sup.${i}.Lu`, v); }
      const bad = r.lv[m[1] - 1].a.lim.filter(l => !l.ok).map(l => l.id); if (bad.includes('lbmin')) return setTo(Q, `sup.${i}.Lb`, sup.rock ? 10 : 15); if (bad.includes('cover')) return sup.Lu + 1 > MAX.Lu ? null : setTo(Q, `sup.${i}.Lu`, up(sup.Lu + 0.01, 1)); return null; }
    if (sup && m[2] === 'd') { const block = h => { let b = null; for (let a = 0; a <= sup.z; a += 0.5) { const e = Math.abs(sup.z - 2 / 3 * ((a + h) ** 3 - a ** 3) / ((a + h) ** 2 - a * a)); if (!b || e < b.e) b = { a, e }; } if (h > 12 || b.a === sup.h1 && b.a + h === sup.h2) return null; Q.sup[i].h1 = b.a; Q.sup[i].h2 = b.a + h; return [`sup.${i}.h1`, `sup.${i}.h2`]; };   // the block h ft high with the middle of its pressure nearest the rod
      if (id.endsWith('.e')) return block(sup.h2 - sup.h1); if (id.endsWith('.r')) return sup.rod.d >= 4 ? null : setTo(Q, `sup.${i}.rod.d`, up(sup.rod.d + 0.01, 0.25)); if (id.endsWith('.xr')) return setTo(Q, `sup.${i}.x`, up(sup.x * c.ratio, 1)); if (sup.dL + 0.5 <= sup.sx) return setTo(Q, `sup.${i}.dL`, up(sup.dL + 0.01, 0.5)); return block(sup.h2 - sup.h1 + 0.5); }
    if (sup && m[2] === 'c') return conn(Q, r, c, i, m[3], r.lv[m[1] - 1]);
    if (sup && m[2] === 't') { const s = heavier(sup.sec.type, sup.sec.name, c.ratio, 'A'); return s ? setTo(Q, `sup.${i}.sec.name`, s.nm) : null; }
    const L = Q.lag; if (id === 'lag.timber' || id === 'lag.table' && c.ratio != null) return L.t >= MAX.t ? null : setTo(Q, 'lag.t', up(L.t + 0.01, 1)); if (id === 'lag.plate') return L.S > 0 || L.tp >= MAX.tp ? null : setTo(Q, 'lag.tp', up(L.tp + 0.01, 0.125));
    if (id === 'lag.conc') { if (L.As < MAX.As * L.d / 12) return setTo(Q, 'lag.As', Math.round((L.As + 0.04) * 100) / 100); if (L.h >= MAX.h) return null; L.h += 1; L.d += 1; return ['lag.h', 'lag.d']; } if (id === 'lag.studs') return L.sv > 6 ? setTo(Q, 'lag.sv', Math.max(6, L.sv - 2)) : L.sd >= 0.875 ? null : (L.sd = 0.875, L.shd = 1.375, ['lag.sd', 'lag.shd']);
    return null;
  }
  /* a connection: one part larger, in the steps of the plates and welds that shops use */
  function conn(Q, r, c, i, w, v) {
    const s = Q.sup[i], k = s.con, p = `sup.${i}.con.`, more = (q, by) => (k[q] + by > MAX[q] + 1e-9 ? null : setTo(Q, p + q, up(k[q] + by / 2, by))), weld = () => more('bw', 0.0625), stiffen = q => (!k[q] ? setTo(Q, p + q, true) : more('sts', 0.125));
    if (w === 'fit') { if (v.cn.gap) { const g = up(v.cn.gap, 0.5); return g > MAX.gap ? null : setTo(Q, `sup.${i}.ws.gap`, g); } const g = Math.floor(s.ws.gap / c.ratio * 2) / 2; return g >= 1 && g < s.ws.gap ? setTo(Q, `sup.${i}.ws.gap`, g) : null; }
    if (w === 'pd') { const h = up(v.cn.pd, 1); return h > MAX.pb ? null : setTo(Q, p + 'pd', h); } if (w === 'pm' || w === 'pv' || w === 'ct') return more('pt', 0.25); if (w === 'cb') return more('pb', 1); if (w === 'tw') return setTo(Q, p + 'tie', true); if (w === 'pw' || w === 'ew' || w === 'wm') return weld();
    if (w === 'wu' || w === 'wp') { const q = stiffen('st'); if (q) return q; const h = heavier(s.ws.type, s.ws.name, c.ratio, 'A'); return h ? setTo(Q, `sup.${i}.ws.name`, h.nm) : null; } if (w === 'ps') return stiffen('pst');
    if (w === 'br') return more('bd', 1) || more('bt', 0.125); if (w === 'wd') return (k.bw < 0.375 ? weld() : null) || more('bd', 1) || more('bt', 0.125) || weld(); return null;
  }
  const RANK = c => (c.id === 'emb' ? 0 : /^s\d/.test(c.id) ? 2 : /^lag/.test(c.id) ? 3 : 1), LAB = { De: ['Embedment', 'ft'], 'pile.name': ['Soldier pile', ''], 'sheet.name': ['Sheet pile', ''], 'lag.t': ['Timber lagging, thickness', 'in'], 'lag.tp': ['Steel lagging, thickness', 'in'], 'lag.As': ['Bars of the panel or facing', 'in²/ft'], 'lag.h': ['Thickness of the panel or facing', 'in'], 'lag.d': ['Depth of its bars', 'in'], 'lag.sv': ['Studs, spacing down the pile', 'in'], 'lag.sd': ['Studs, diameter', 'in'], 'lag.shd': ['Studs, head', 'in'] },
    SL = { 'ws.name': ['wale', ''], 'tendon.n': ['strands or bars', ''], Lb: ['bond length', 'ft'], Lu: ['unbonded length', 'ft'], 'rod.d': ['tie rod, root diameter', 'in'], x: ['deadman, distance behind the wall', 'ft'], dL: ['deadman, length', 'ft'], h1: ['deadman, top', 'ft'], h2: ['deadman, bottom', 'ft'], 'sec.name': ['strut or raker', ''],
      'ws.gap': ['gap between the channels', 'in'], 'con.pt': ['anchor plate, thickness', 'in'], 'con.pb': ['anchor plate, width', 'in'], 'con.pd': ['anchor plate, height', 'in'], 'con.tie': ['separators between the channels', ''], 'con.st': ['stiffeners in the wale', ''], 'con.pst': ['stiffeners in the soldier pile', ''], 'con.sts': ['stiffeners, thickness', 'in'], 'con.bt': ['bracket plates, thickness', 'in'], 'con.bd': ['bracket plates, height', 'in'], 'con.bw': ['fillet welds, leg', 'in'] };
  function size(P) {
    let runs = 0; const run = q => { runs++; return G().run(q); }, stuck = new Set(), why = {}, paths = []; let Q = copy(P), r = run(Q); if (r.issues.length) return { issues: r.issues };
    for (let k = 0; k < 60 && runs < 400; k++) {
      const c = r.checks.filter(x => x.st === 'fail' && !stuck.has(x.id)).sort((a, b) => RANK(a) - RANK(b))[0]; if (!c) break; const Q0 = copy(Q), did = new Set(); let met = false, x = c;
      for (let i = 0; i < 40 && !met; i++) { const p = part(Q, r, x); if (!p) break; p.forEach(y => did.add(y)); r = run(Q); x = r.checks.find(y => y.id === c.id); met = !x || x.st !== 'fail'; }
      if (met) did.forEach(p => { if (!paths.includes(p)) paths.push(p); (why[p] = why[p] || new Set()).add(c.label); }); else { Q = Q0; r = run(Q); stuck.add(c.id); } }
    const lab = p => { const m = /^sup\.(\d+)\.(.*)$/.exec(p); return m ? [`Support at ${Q.sup[m[1]].z} ft: ${SL[m[2]][0]}`, SL[m[2]][1]] : LAB[p] || [p, '']; };
    const changes = paths.map(path => ({ path, label: lab(path)[0], unit: lab(path)[1], from: get(P, path), to: get(Q, path), why: [...why[path]] })).filter(q => q.from !== q.to);
    return { changes, sheet: P.kind === 'sheet' ? Q.sheet : null, left: r.checks.filter(c => c.st !== 'pass').map(c => ({ id: c.id, label: c.label, group: c.group, st: c.st, tried: stuck.has(c.id) })), res: r, runs };
  }
  window.SharedShoringSize = { size, MAX };
})();
