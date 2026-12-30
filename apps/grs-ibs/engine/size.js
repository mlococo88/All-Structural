/* apps/grs-ibs/engine/size.js — sizes that pass (window.GRSSize). No DOM. Changes nothing itself: size(P) works on a copy and returns the
   changes. No formula here: every trial is the whole design of engine/run.js. For each check or limit that is not met, one part is made
   larger in practical steps (LEVER) until it is met; a check that its part cannot satisfy within the range leaves that part as it was.
   size(P) -> { issues } or { changes: [{ path, label, unit, from, to, why: [check] }], left: [{ id, ab, label, st, tried, go }], res, runs }. */
(function () {
  'use strict';
  const M = window.GRSModel, copy = o => JSON.parse(JSON.stringify(o)), up = (v, s) => Math.ceil(v / s - 1e-6) * s, r4 = v => Math.round(v * 1e4) / 1e4;
  const MAX = { b: 12, BH: 1.5, tf: 48, Tf: 9600, T2: 3000, sp: 6 };   // the largest strip width (ft), B/H, footing (in), strengths (lb/ft); the closest bars (in)

  /* the parts: each takes the project, the abutment and the last results, makes one step, and returns the paths changed; null at the end of its range */
  const setTo = (path, v) => (Q, a) => { const p = path.replace('@', `abut.${a}`); if (M.get(Q, p) === v) return null; M.set(Q, p, v); return [p]; };
  function strip(Q) {
    const d = Q.dia, c = w => Math.max(0, r4((w - d.w) / 2));
    if (d.b >= d.w && Math.abs(d.off - c(d.b)) > 0.02) { d.off = c(d.b); return ['dia.off']; }
    const b = up(d.b + 0.01, 0.25); if (b > MAX.b) return null; d.b = b; d.off = c(b); return ['dia.b', 'dia.off'];
  }
  function base(Q, a, r) { const q = Q.abut[a], g = r.ab[a].R.g, B = up(q.B + 0.01, 0.5); if (B > Math.max(MAX.BH * g.H, Q.dia.b + q.ab / 6 + 0.5)) return null; q.B = B; return [`abut.${a}.B`]; }
  function front(Q, a, r) { const v = up(0.25 * r.ab[a].R.g.Bt - 0.01, 0.25), q = Q.abut[a]; if (v <= q.x) return null; q.x = v; return [`abut.${a}.x`]; }
  function seat(Q, a, r) { const q = Q.abut[a], v = up(Math.max(3, 0.24 * r.ab[a].R.g.H), 0.5); if (v <= q.de) return null; q.de = v; return [`abut.${a}.de`]; }
  function bed(Q, a, r) { const q = Q.abut[a].reinf, v = Math.min(r.ab[a].I.bedMin, r.ab[a].R.g.N); if (v <= q.bedN) return null; q.bedN = v; return [`abut.${a}.reinf.bedN`]; }
  const strength = (k, s, st) => (Q, a, r) => { const q = Q.abut[a].reinf, v = up(q[k] * r.ab[a].I[s], st); if (v <= q[k] || v > MAX[k]) return null; q[k] = v; return [`abut.${a}.reinf.${k}`]; };
  const bars = (N, S, w) => Q => { const d = Q.dia; if ((d[w] * 12 - 6) / d[N] >= 5) { d[N]++; return ['dia.' + N]; } if (d[S] >= 11) return null; d[S]++; return ['dia.' + S]; };
  const closer = (S, sp, big) => Q => { const d = Q.dia; if (d[sp] > MAX.sp) { d[sp] = Math.max(MAX.sp, Math.ceil(d[sp]) - 1); return ['dia.' + sp]; } if (d[S] >= big) return null; d[S]++; return ['dia.' + S]; };
  const thick = Q => { const v = up(Q.dia.tf + 0.01, 3); if (v > MAX.tf) return null; Q.dia.tf = v; return ['dia.tf']; };

  /* check or limit -> its part, in the order they are worked: owner's minimums, strip, base, reinforcement, bars */
  const LEVER = [
    [['lim.ria'], setTo('@.ab', 24)], [['lim.ab'], setTo('@.ab', 8)], [['lim.rit'], setTo('dia.tf', 24)], [['lim.rid'], setTo('@.Df', 4)], [['lim.D'], setTo('@.D', 1.5)], [['lim.de'], seat], [['lim.sa'], setTo('@.reinf.sa', 12)],
    [['lim.b', 'lim.dia', 'in.s4', 'in.s5', 'df.s6', 'df.s7'], strip], [['lim.Bt', 'lim.BH', 'lim.Bb', 'ex.s1', 'ex.s2', 'ex.s3', 'se.s', 'stage.s1', 'stage.s2', 'stage.se', 'stage.s3'], base], [['lim.x'], front],
    [['lim.bed', 'tr.bd'], bed], [['tr.s8'], strength('Tf', 's8', 100)], [['tr.s9'], strength('T2', 's9', 10)],
    [['dd.v1'], thick], [['dd.as', 'dd.cs', 'dd.cr'], bars('botN', 'botS', 'b')], [['dd.bs'], bars('ftN', 'ftS', 'b')], [['dd.ds'], bars('topN', 'topS', 'w')],
    [['dd.v2', 'dd.avs', 'dd.vi'], closer('stS', 'stSp', 6)], [['dd.tr'], closer('trS', 'trSp', 8)], [['dd.sf', 'tp.m', 'tp.v'], closer('sfS', 'sfSp', 8)]];
  const ORDER = [], PART = {}; LEVER.forEach(([ids, f]) => ids.forEach(i => { ORDER.push(i); PART[i] = f; }));

  /* every check and limit not met: [{ id, ab, label, st, go }]; the layout check as its limits */
  function open(r) {
    const same = r.P.same, o = r.checks.filter(c => c.st !== 'pass' && c.id !== 'layout' && !(same && c.ab === 1)).map(c => ({ id: c.id, ab: c.ab, label: c.label, st: c.st, go: c.st === 'open' ? 'in|crit' : `out|${c.tab}|${c.step}|${c.ab < 0 ? '' : c.ab}` }));
    r.ab.slice(0, same ? 1 : 2).forEach((A, i) => A.lim.filter(l => l.kind === 'must' && l.ok !== true).forEach(l => o.push({ id: 'lim.' + l.id, ab: i, label: l.label, st: l.ok == null ? 'open' : 'fail', go: l.ok == null ? 'in|crit' : 'out|layout||' + i })));
    return o;
  }
  const PATHS = [['dia.b', 'Strip footing width b', 'ft'], ['dia.off', 'Front of the footing to the diaphragm', 'ft'], ['dia.tf', 'Strip footing thickness', 'in'], ['@.ab', 'Setback, facing to the strip', 'in'], ['@.de', 'Clear space under the strip', 'in'],
    ['@.B', 'Base reinforcement length B', 'ft'], ['@.x', 'RSF in front of the face', 'ft'], ['@.D', 'RSF depth', 'ft'], ['@.Df', 'RSF base below the lowest grade', 'ft'], ['@.reinf.bedN', 'Bearing bed, courses', ''], ['@.reinf.Tf', 'Geosynthetic, ultimate strength', 'lb/ft'], ['@.reinf.T2', 'Geosynthetic, strength at 2 % strain', 'lb/ft'], ['@.reinf.sa', 'Wrapped layers of the approach, spacing', 'in'],
    ['dia.botN', 'Footing bottom bars, number', ''], ['dia.botS', 'Footing bottom bars, size #', ''], ['dia.ftN', 'Footing top bars, number', ''], ['dia.ftS', 'Footing top bars, size #', ''], ['dia.topN', 'Diaphragm top bars, number', ''], ['dia.topS', 'Diaphragm top bars, size #', ''],
    ['dia.stSp', 'Stirrup spacing', 'in'], ['dia.stS', 'Stirrups, size #', ''], ['dia.trSp', 'Transverse footing bars, spacing', 'in'], ['dia.trS', 'Transverse footing bars, size #', ''], ['dia.sfSp', 'Side face bars, spacing', 'in'], ['dia.sfS', 'Side face bars, size #', '']];

  function size(P) {
    const run = q => { runs++; return window.GRSRun.run(q); }, key = c => c.id + '/' + c.ab, stuck = new Set(), why = {}; let runs = 0, Q = copy(P), r = run(Q);
    if (r.issues.length) return { issues: r.issues };
    for (let k = 0; k < 80; k++) {
      const c = open(r).filter(x => x.st === 'fail' && PART[x.id] && !stuck.has(key(x))).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id) || a.ab - b.ab)[0]; if (!c) break;
      const Q0 = copy(Q), r0 = r, did = new Set(); let met = false;
      for (let i = 0; i < 60 && !met; i++) { const p = PART[c.id](Q, Math.max(0, c.ab), r); if (!p) break; p.forEach(x => did.add(x)); r = run(Q); met = !open(r).some(x => x.st === 'fail' && key(x) === key(c)); }
      if (met) did.forEach(p => { (why[p] = why[p] || new Set()).add(c.label); }); else { Q = Q0; r = r0; stuck.add(key(c)); }
    }
    const changes = []; (P.same ? [0] : [0, 1]).forEach(i => PATHS.forEach(([p, label, unit]) => {
      if (i && p[0] !== '@') return; const path = p.replace('@', `abut.${i}`), from = M.get(P, path), to = M.get(Q, path);
      if (from !== to) changes.push({ path, label: label + (P.same || p[0] !== '@' ? '' : `, Abutment ${i + 1}`), unit, from, to, why: [...(why[path] || [])] }); }));
    return { changes, left: open(r).map(c => Object.assign(c, { tried: stuck.has(key(c)) })), res: r, runs };
  }
  window.GRSSize = { size, MAX };
})();
