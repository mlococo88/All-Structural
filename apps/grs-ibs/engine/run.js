/* apps/grs-ibs/engine/run.js — the whole design (window.GRSRun). No DOM.
   run(P) -> { P, ab: [abutment 1, abutment 2], diff, slide, push, twist, checks, status, issues }. issues(P): bridge inputs that cannot all be right (texts).
   checks: [{ id, ab, group, label, ratio, ok, step, tab, info }].
   rows(r), verdict(r): for the check summary and the Report. status of a check: 'pass' | 'fail' | 'open' (not entered yet). */
(function () {
  'use strict';
  function abut(P, i) {
    const R = window.GRSLoads.bed(P, i), X = window.GRSExternal.external(P, R), I = window.GRSInternal.internal(P, R), D = window.GRSDiaphragm.design(P, R);
    const SE = window.GRSSettlement.settlement(P, R, X), L = window.GRSLayout, sch = L.schedule(P, R);
    const A = { i, R, X, I, D, SE, sch, lim: L.limits(P, R, sch, I, D), qty: L.quantities(P, R, sch, D) }; A.G = window.GRSStage.stage(P, A); return A;
  }
  function issues(P) {
    const b = P.bridge, o = [], n = v => String(Math.round(v * 100) / 100), g = (b.nG - 1) * b.S, q = P.loads.src && P.loads.src.parts && P.loads.src.parts.loads;
    if (g > b.width + 0.01) o.push(`${b.nG} girders at ${n(b.S)} ft take ${n(g)} ft, but the bridge is ${n(b.width)} ft wide.`);
    if (b.road > b.width + 0.01) o.push(`The clear roadway (${n(b.road)} ft) is wider than the bridge (${n(b.width)} ft).`);
    if (q && q.n && q.vals && P.loads.DC === q.vals[0] && (q.n !== b.nG || (q.span != null && Math.abs(q.span - b.span) > 0.05))) o.push(`The dead loads received are for ${q.n} girders and a ${n(q.span)} ft span. The Bridge tab has ${b.nG} girders and ${n(b.span)} ft.`);
    return o;
  }
  function run(P) {
    const a1 = abut(P, 0), a2 = abut(P, 1), diff = window.GRSSettlement.differential(P, a1.SE, a2.SE, a1.I, a2.I), slide = window.GRSExternal.bridgeSlide(P, a1.R, a1.X, a2.R, a2.X), push = window.GRSThermal.push(P, a1, a2), twist = window.GRSThermal.twist(P, a1, a2, push, slide), checks = [];
    [a1, a2].forEach(A => { A.M = window.GRSMse.compare(P, A, diff); });
    [a1, a2].forEach((A, i) => {
      const { X, I, D, SE } = A, add = (group, tab, step, label, ratio, ok, id) => checks.push({ id: id || step, ab: i, group, tab, step, label, ratio, ok, st: ok == null ? 'open' : ok ? 'pass' : 'fail' });
      add('External stability', 'external', 'ex.s1', 'Sliding at the base of the GRS', X.s1, X.s1 <= 1);
      add('External stability', 'external', 'ex.s2', 'Sliding at the base of the RSF', X.s2, X.s2 <= 1);
      add('External stability', 'external', 'ex.s3', 'Bearing of the foundation soil', X.s3, X.s3 <= 1 && X.max.be > 0);
      if (X.sE != null) add('External stability', 'external', 'eq.s', 'Sliding of the strip on the bed, earthquake', X.sE, X.sE <= 1);
      const fs = A.R.a.global.fs, has = typeof fs === 'number' && fs > 0; add('External stability', 'external', 'gs', 'Global stability, FS entered', has ? 1.5 / fs : null, has ? fs >= 1.5 : null);
      add('Reinforced soil', 'internal', 'in.s4', 'Bearing of the strip on the GRS', I.s4, I.s4 <= 1);
      add('Reinforced soil', 'internal', 'in.s5', 'Service pressure on the bed', I.s5, I.s5 <= 1);
      add('Reinforced soil', 'internal', 'tr.s8', 'Reinforcement strength', I.s8, I.s8 <= 1);
      add('Reinforced soil', 'internal', 'tr.s9', 'Reinforcement at 2 % strain', I.s9, I.s9 <= 1);
      add('Reinforced soil', 'internal', 'tr.bd', 'Depth of the bearing bed', I.bedMin / Math.max(1, A.R.a.reinf.bedN), I.bedOK);
      add('Movements', 'settle', 'df.s6', 'Vertical strain of the GRS', I.s6, I.s6 <= 1);
      add('Movements', 'settle', 'df.s7', 'Lateral strain of the GRS', I.s7, I.s7 <= 1);
      add('Movements', 'settle', 'se.s', 'Settlement of the foundation soil', SE.s, SE.s <= 1);
      /* before the beams are set: the worse of the uniform surcharge and the crane */
      const Gs = A.G, two = (k, label) => { const cr = Gs.c && Gs.c[k] > Gs.u[k] + 1e-9, v = cr ? Gs.c[k] : Gs.u[k]; add('Before the beams', 'stage', `${cr ? 'cc' : 'cu'}.${k}`, label + (cr ? ', with the crane' : ''), v, v <= 1, 'stage.' + k); };
      two('s1', 'Abutment alone: sliding at the base of the GRS'); two('s2', 'Abutment alone: sliding at the base of the RSF'); two('se', 'Abutment alone: eccentricity'); two('s3', 'Abutment alone: bearing of the foundation soil'); two('t', 'Abutment alone: reinforcement strength');
      if (Gs.c) { add('Before the beams', 'stage', 'cc.s0', 'Crane pad: service pressure', Gs.c.s0, Gs.c.s0 <= 1 + 1e-9); if (Gs.c.s4 != null) add('Before the beams', 'stage', 'cc.s4', 'Crane pad: bearing on the GRS', Gs.c.s4, Gs.c.s4 <= 1); }
      if (Gs.open && i === 0) checks.push({ id: 'crane', ab: -1, group: 'Before the beams', tab: 'stage', step: 'crane', label: 'Crane outrigger load', ratio: null, ok: null, st: 'open' });
      if (i === 0) {
        add('End diaphragm', 'dia', 'dd.as', 'Flexure, footing alone, bottom', D.f1b.r, D.f1b.ok); add('End diaphragm', 'dia', 'dd.bs', 'Flexure, footing alone, top', D.f1t.r, D.f1t.ok);
        add('End diaphragm', 'dia', 'dd.v1', 'Shear, footing alone', D.v1.r, D.v1.ok); add('End diaphragm', 'dia', 'dd.cs', 'Flexure, full depth, bottom', D.f2b.r, D.f2b.ok);
        add('End diaphragm', 'dia', 'dd.ds', 'Flexure, full depth, top', D.f2t.r, D.f2t.ok); add('End diaphragm', 'dia', 'dd.v2', 'Shear, full depth', D.v2.r, D.v2.ok);
        add('End diaphragm', 'dia', 'dd.avs', 'Stirrup minimum and spacing', Math.max(D.avm.r, P.dia.stSp / D.avm.sM), D.avm.ok); add('End diaphragm', 'dia', 'dd.vi', 'Joint of footing and diaphragm', D.vi.r, D.vi.ok);
        add('End diaphragm', 'dia', 'dd.tr', 'Footing projection', D.tr.r, D.tr.ok); add('End diaphragm', 'dia', 'dd.cr', 'Crack control', D.cr.r, D.cr.ok); add('End diaphragm', 'dia', 'dd.sf', 'Side face bars', D.sf.r, D.sf.ok);
      }
      const mu = A.lim.filter(l => l.kind === 'must'), bad = mu.filter(l => l.ok === false).length, no = mu.filter(l => l.ok == null).length; add('Layout', 'layout', 'layout', bad ? `Layout and site limits: ${bad} not met` : no ? `Layout and site limits: ${no} to enter` : 'Layout and site limits', null, bad ? false : no ? null : true);
      if (i === 0) {
        const all = (group, tab, step, label, ratio, ok) => checks.push({ id: step, ab: -1, group, tab, step, label, ratio, ok, st: ok == null ? 'open' : ok ? 'pass' : 'fail' }), p = diff.post;
        all('External stability', 'external', 'br.s', 'Sliding of the bridge on the beds, braking', slide.s, slide.ok);
        if (twist) all('External stability', 'external', 'tw.s', 'Turning of the skewed bridge in plan', twist.s, twist.ok);
        all('End diaphragm', 'dia', 'tp.m', 'Approach push, bending between the girders', push.m, push.mok); all('End diaphragm', 'dia', 'tp.v', 'Approach push, shear', push.v, push.vok);
        all('Movements', 'settle', 'sd.s', 'Differential settlement of the bridge', diff.s, diff.ok);
        if (p) { all('Movements', 'settle', 'sd.ps1', 'Settlement after construction (RIDOT)', p.s1, p.s1 == null ? null : p.s1 <= 1 + 1e-9); all('Movements', 'settle', 'sd.ps2', 'Differential settlement after construction (RIDOT)', p.s2, p.s2 == null ? null : p.s2 <= 1 + 1e-9); }
        if (!P.site.cross) all('Layout', 'layout', 'cross', 'What the bridge crosses', null, null);
      }
    });
    const iss = issues(P), st = iss.length || checks.some(c => c.st === 'fail') ? 'fail' : checks.some(c => c.st === 'open') ? 'open' : 'pass';
    return { P, ab: [a1, a2], diff, slide, push, twist, checks, status: st, issues: iss };
  }
  /* rows(r): one row per check; with two different abutments the worse of the two, marked with its abutment. verdict(r): the whole design */
  const rank = c => ({ fail: 2e6, open: 1e6, pass: 0 }[c.st] + (c.ratio == null ? 0 : c.ratio));
  function rows(r) { const m = new Map(); r.checks.forEach(c => { const o = m.get(c.id); if (!o || rank(c) > rank(o)) m.set(c.id, c); }); const G = ['External stability', 'Reinforced soil', 'Movements', 'Before the beams', 'End diaphragm', 'Layout']; return [...m.values()].sort((a, b) => G.indexOf(a.group) - G.indexOf(b.group)).map(c => Object.assign({ where: !r.P.same && c.ab >= 0 && c.group !== 'End diaphragm' ? `Abutment ${c.ab + 1}` : '' }, c)); }
  function verdict(r) { if (r.issues.length) return { c: 'fail', t: 'The bridge inputs do not agree, so the results are not valid yet.' }; const n = rows(r), f = n.filter(c => c.st === 'fail').length; return f ? { c: 'fail', t: `${f} check${f > 1 ? 's' : ''} not met` } : n.some(c => c.st === 'open') ? { c: 'open', t: `All worked checks met. ${n.filter(c => c.st === 'open').length} still to enter.` } : { c: 'pass', t: 'All checks met' }; }
  window.GRSRun = { run, abut, rows, verdict, issues };
})();
