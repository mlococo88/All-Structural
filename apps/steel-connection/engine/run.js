/* apps/steel-connection/engine/run.js — the design of every connection (window.SCRun). No DOM.
   design(c, method) -> { c, g, err, checks, rows, limits, status, ratio, worst }: each check is the one of the load row that governs it, with all:
     [ratio per row]; rows: [{ name, ratio, id }] the greatest ratio of each load row. run(P) -> { P, conns, status }. summary(d) -> the lines of the check
   summary, the layout rules as one. size(c, method) -> connections that pass, smallest first ("Find sizes that pass"). */
(function () {
  'use strict';
  const M = window.SCModel, fam = c => M.KINDS[c.kind].fam, eng = c => ({ moment: window.SCMoment, hss: window.SCHss }[fam(c)] || window.SCShear), hss = c => fam(c) === 'hss';
  const TABS = ['bolts', 'conn', 'beam', 'weld', 'sup', 'layout'], GROUP = { bolts: 'Bolts', conn: 'Plates & angles', beam: 'Beam', weld: 'Welds', sup: 'Support', layout: 'Layout' };
  const group = (c, tab) => (!hss(c) ? GROUP[tab] : tab === 'beam' ? { hb: 'Beam', hs: 'Members' }[c.kind] || 'Branch' : tab === 'sup' && c.kind !== 'hb' ? 'Chord' : GROUP[tab]), tabs = c => (!hss(c) ? TABS : TABS.filter(t => t === 'weld' || t === 'layout' || (t === 'beam' && c.kind !== 'hk') || (t === 'sup' && c.kind !== 'hs')));   // the tabs that have something for this type
  /* checks that size one part from another, whatever the load (plate thickness against the bolts, welds that develop a plate or a branch): they pass or fail as the others do, but they are not part of the greatest ratio of a load row or of the connection */
  const rule = (c, k) => k.id === 'tm' || k.id === 'eh' || (k.id === 'wp' && c.kind === 'spl') || (hss(c) && /^wd/.test(k.id));
  function problems(c) {
    const o = [], b = c.bolts; if (hss(c)) return problemsH(c); if (!(b.n >= 1) || b.n > 30) o.push('Enter 1 to 30 rows of bolts.'); if (!(c.beam.Fy > 0 && c.beam.Fu > 0 && c.sup.Fy > 0 && c.sup.Fu > 0)) o.push('Enter Fy and Fu of the beam and the support.');
    if (!c.loads.some(r => r.V || r.N || r.M)) o.push('Enter a load.'); return o;
  }
  /* an HSS joint: the loads its type uses (report/builders.js shows the same columns) */
  const LOADS = { hb: ['V', 'N', 'M', 'Vh', 'Mh', 'T'], hs: ['V', 'N', 'M', 'Vh', 'Mh', 'T'], ht: ['N', 'M', 'Mh'], hk: ['N', 'N2'] };
  function problemsH(c) { const o = [], h = c.hs, m = [c.beam, c.sup].concat(c.kind === 'hk' ? [h.b2] : []); if (!m.every(q => q.Fy > 0 && q.Fu > 0)) o.push('Enter Fy and Fu of every member.'); if (!c.loads.some(r => LOADS[c.kind].some(k => r[k]))) o.push('Enter a load.'); if (c.kind === 'hk' && h.lay === 'lap' && !(h.ov > 0 && h.ov <= 100)) o.push('Enter an overlap from 25 to 100 %.'); if ([h.E, h.Ee, h.E2].some(v => !(v > 0))) o.push('Enter a groove weld throat above zero.'); return o; }
  function design(c, method) {
    const E = eng(c), d = { c, checks: [], rows: [], limits: [], err: '', worst: null, ratio: 0 }, by = new Map(); d.err = problems(c).join(' '); if (d.err) { d.status = 'open'; return d; }
    try {
      d.g = E.geom(c); if (!hss(c) && c.kind !== 'eep' && !(c.kind === 'da' && c.ang.web === 'weld') && c.kind !== 'ep' && !(d.g.lehb1 > 0)) throw new Error('the first bolts are past the end of the beam: increase the distance to the bolts or reduce the setback'); if (!(d.g.hc > 0)) throw new Error('the copes are deeper than the beam');
      c.loads.forEach((r, i) => { const L = E.checks(c, method, r), row = { name: r.name || `Row ${i + 1}`, ratio: 0, id: '' }; L.forEach(k => { if (k.ratio != null && !(k.ratio >= 0)) throw new Error(`${k.label.toLowerCase()} has no result with these inputs`); if (rule(c, k)) k.rule = true; else if (k.ratio != null && k.ratio > row.ratio) { row.ratio = k.ratio; row.id = k.id; } let e = by.get(k.id); if (!e) by.set(k.id, e = Object.assign({ all: c.loads.map(() => null) }, k, { at: i })); else if ((k.ratio == null ? (k.pick != null ? k.pick > e.pick : Math.abs(r.M || 0) > Math.abs(e.row.M || 0)) : k.ratio > e.ratio)) Object.assign(e, k, { at: i }); e.all[i] = k.ratio; }); d.rows.push(row); });
      d.checks = [...by.values()].sort((a, b) => TABS.indexOf(a.tab) - TABS.indexOf(b.tab)); d.limits = E.limits(c, d.g);
    } catch (e) { d.err = `This connection cannot be worked: ${e.message}.`; d.checks = []; d.rows = []; d.limits = []; d.status = 'open'; return d; }
    d.checks.forEach(k => { if (!k.rule && k.ratio != null && (!d.worst || k.ratio > d.worst.ratio)) d.worst = k; }); d.ratio = d.worst ? d.worst.ratio : 0; const bad = d.limits.filter(l => l.kind === 'must' && !l.ok).length;
    d.bad = bad; d.status = bad || d.checks.some(k => !k.ok) ? 'fail' : 'pass'; return d;
  }
  /* the lengths worked from the inputs that the checks and the layout rules use (steps 'gm.*') */
  function dims(d) {
    if (hss(d.c)) return window.SCHss.dims(d); const { c, g } = d, w = window.SharedSteps.work('gm'), n = window.SharedSteps.n, b = c.bolts, m = c.beam, k = c.kind, s = g.s, f3 = v => n(v, 3), add = (id, label, sym, eq, sub, value, note) => w.add({ id, label, sym, eq, sub, value, unit: 'in', d: 3, note: note || '' }), web = k !== 'eep', bolted = !g.welded;
    if (web) {
      if (bolted) { add('L', 'Length of the fitting', 'l', '(n - 1) s + 2l_{ev}', `(${b.n} - 1) \\times ${f3(b.s)} + 2 \\times ${f3(g.lev)}`, g.L); add('dh', 'Bolt hole in a net area', "d'_{h}", 'd_{h} + \\frac{1}{16}', `${n(g.dh, 4)} + 0.0625`, g.dn); }
      if (bolted) add('y0', 'Top of the beam to the top of the fitting', 'y_{0}', 'y_{1} - l_{ev}', `${f3(b.y1)} - ${f3(g.lev)}`, g.y0); add('y2', 'Top of the beam to the bottom of the fitting', 'y_{2}', 'y_{0} + l', `${f3(g.y0)} + ${f3(g.L)}`, g.y2);
      if (k !== 'ep' && !(k === 'da' && c.ang.web === 'weld')) add('leh', 'Beam end to the first bolts, for a beam cut short', 'l_{eh}', 'a - \\text{setback} - \\text{tolerance}', `${f3(g.a)} - ${f3(m.sb)} - ${f3(m.under)}`, g.lehb1);
      if (g.top) { add('hc', 'Depth of the web at the copes', 'h_{c}', g.bot ? 'd - d_{ct} - d_{cb}' : 'd - d_{ct}', `${n(s.d)} - ${f3(m.dct)}${g.bot ? ` - ${f3(m.dcb)}` : ''}`, g.hc); if (bolted && k !== 'ep') add('lev', 'Cope to the first bolt', 'l_{ev}', 'y_{1} - d_{ct}', `${f3(b.y1)} - ${f3(m.dct)}`, g.levb); }
      if (k === 'spl' || g.fam === 'moment') add('w', 'Width of the plate', 'w_{p}', 'a + (n_{c} - 1) s_{h} + l_{eh}', `${f3(c.plate.a)} + ${g.nc - 1} \\times ${f3(b.sh)} + ${f3(c.plate.leh)}`, g.w);
      if (k === 'da') { add('g', 'Gage of the bolts in the support', 'g', 't_{w} + 2g_{o}', `${f3(s.tw)} + 2 \\times ${f3(c.ang.go)}`, g.gage); add('w', 'Width over the two angles', 'w', 't_{w} + 2l_{leg}', `${f3(s.tw)} + 2 \\times ${f3(c.ang.lo)}`, g.w); }
      if (k === 'ep') add('leh', 'Edge distance of the end plate', 'l_{eh}', '\\frac{b - g}{2}', `\\frac{${f3(c.plate.b)} - ${f3(c.plate.g)}}{2}`, g.leh);
    }
    if (k === 'bfp') { const f = c.fp; add('Lf', 'Length of a flange plate', 'l_{p}', 'a + (n - 1) s + l_{ev}', `${f3(f.a)} + ${f.n - 1} \\times ${f3(f.s)} + ${f3(f.lev)}`, g.Lf); add('le', 'Edge distance of the flange plate', 'l_{eh}', '\\frac{b_{p} - g}{2}', `\\frac{${f3(f.b)} - ${f3(f.g)}}{2}`, g.le); add('leb', 'Edge distance of the beam flange', 'l_{eh}', '\\frac{b_{f} - g}{2}', `\\frac{${n(s.bf)} - ${f3(f.g)}}{2}`, g.leb); add('lf', 'Beam end to the first flange bolts, for a beam cut short', 'l_{ev}', 'a - \\text{setback} - \\text{tolerance}', `${f3(f.a)} - ${f3(m.sb)} - ${f3(m.under)}`, g.lebf); }
    if (k === 'eep') { const e = c.epm; add('Lp', 'Length of the end plate', 'l_{p}', 'd + 2 (p_{fo} + d_{e})', `${n(s.d)} + 2 \\times (${f3(e.pfo)} + ${f3(e.de)})`, g.Lp); add('c', 'Outer to inner row of bolts', 'c', 'p_{fo} + t_{f} + p_{fi}', `${f3(e.pfo)} + ${f3(s.tf)} + ${f3(e.pfi)}`, g.cr); add('bp', 'Width of the end plate that counts', 'b_{p}', '\\text{min}(b_{p}, b_{f} + 1)', `\\text{min}(${f3(e.b)}, ${n(s.bf)} + 1)`, g.bp); }
    if (g.fam === 'moment') { const e = c.epm, wf = k === 'eep' && e.weld === 'fillet' ? e.wf / 16 : 0; add('lb', 'Length of the column web that takes a flange force', 'l_{b}', k === 'eep' ? `t_{f} ${wf ? '+ 2w ' : ''}+ 2t_{p}` : k === 'bfp' ? 't_{p}' : 't_{f}', k === 'eep' ? `${f3(s.tf)} ${wf ? `+ 2 \\times ${f3(wf)} ` : ''}+ 2 \\times ${f3(e.t)}` : f3(g.lb), g.lb); }
    return w.steps;
  }
  function run(P) { const conns = P.conns.map(c => design(c, P.method)); return { P, conns, status: conns.some(d => d.status === 'fail') ? 'fail' : conns.some(d => d.status === 'open') ? 'open' : 'pass' }; }
  function summary(d) { const o = d.checks.filter(k => !k.info).map(k => ({ id: k.id, tab: k.tab, group: group(d.c, k.tab), label: k.label, ratio: k.ratio, rule: !!k.rule, st: k.ok ? 'pass' : 'fail', step: k.step, at: k.at })); if (!d.err) o.push({ id: 'lim', tab: 'layout', group: 'Layout', label: d.bad ? `Layout rules: ${d.bad} not met` : 'Layout rules', ratio: null, st: d.bad ? 'fail' : 'pass', step: 'layout', at: null }); return o; }
  const verdict = d => (d.err ? { c: 'open', t: d.err } : d.status === 'pass' ? { c: 'pass', t: 'All checks are met' } : { c: 'fail', t: (n => `${n} check${n > 1 ? 's' : ''} not met`)(summary(d).filter(k => k.st === 'fail').length) });

  /* ---- sizes that pass ---- */
  const T = [0.25, 0.3125, 0.375, 0.5, 0.625, 0.75], TM = [0.375, 0.5, 0.625, 0.75, 0.875, 1, 1.125, 1.25, 1.5], W = [3, 4, 5, 6, 8, 10, 12];
  const ok = d => !d.err && d.status === 'pass';
  /* the rows of a shear connection that fit the web, centered in it or at the top */
  function place(c, n) { const g = window.SCShear.geom(Object.assign({}, c, { bolts: Object.assign({}, c.bolts, { n }) })), s = g.s, y1 = g.top ? c.beam.dct : s.kdes, y2 = g.bot ? s.d - c.beam.dcb : s.d - s.kdes, room = y2 - y1 - g.L; if (room < -1e-9) return null; const y = g.top ? y1 + Math.min(room, 0.25) : y1 + Math.min(room / 2, 3); return Math.ceil((y + (g.welded ? 0 : g.lev)) * 4 - 1e-6) / 4; }
  function minD(t) { return t <= 0.25 ? 2 : t <= 0.5 ? 3 : t <= 0.75 ? 4 : 5; }
  function size(c0, method) {
    if (hss(c0)) { try { return window.SCHss.size(c0, c => design(c, method)); } catch (e) { return []; } }
    const out = [], base = M.copy(c0), k = c0.kind, seen = new Set(), add = (c, w) => { const d = design(c, method); if (!ok(d)) return false; const id = JSON.stringify(c); if (!seen.has(id)) { seen.add(id); out.push({ c, d, w }); } return true; };
    let geo; try { geo = eng(c0).geom(c0); } catch (e) { return out; } const nmax = 14, part = fam(c0) === 'moment' ? null : k === 'da' ? 'ang' : 'plate';
    const shear = (c, n, t) => {   // set rows, thickness and welds of the web connection
      const a = k === 'da' ? c.ang : c.plate; c.bolts.n = n; a.t = t; if (geo.welded) a.L = 3 * n - 0.5; if (k === 'da') { const m = Math.max(minD(Math.min(t, geo.s.tw)), 3), cap = t < 0.25 ? t * 16 : t * 16 - 1; a.ww = Math.min(cap, m); a.wo = Math.min(cap, Math.max(3, minD(Math.min(t, geo.tsup)))); }
      else if (k === 'ep') a.w = Math.max(3, minD(Math.min(t, geo.s.tw))); else a.w = Math.max(Math.ceil(0.625 * t * 16 - 1e-9), minD(Math.min(t, geo.tsup)), 3);
      const y = place(c, n); if (y == null) return false; c.bolts.y1 = y; return true; };
    /* rows × thickness with the bolts entered; when nothing passes, with larger bolts, then with Group B bolts */
    const grow = b0 => { for (let n = 2; n <= nmax; n++) { let any = false; for (const t of T) { if (k === 'ep' && t > 0.375) break; if (k === 'da' && t > 0.625) break; const c = M.copy(b0); if (!shear(c, n, t)) break; any = true; let hit = add(c, n * 100 + t * 10);
        for (let u = 0; !hit && u < 3 && k !== 'spl'; u++) { const a = k === 'da' ? c.ang : c.plate; if (k === 'da') { const cap = t < 0.25 ? t * 16 : t * 16 - 1; if (a.ww >= cap && a.wo >= cap) break; a.ww = Math.min(cap, a.ww + 1); a.wo = Math.min(cap, a.wo + 1); } else a.w++; hit = add(M.copy(c), n * 100 + t * 10 + u); } if (hit) break; } if (!any && n > 2) break; if (out.length >= 4) break; } };
    if (part) { grow(base); if (!geo.welded) for (const grp of [c0.bolts.grp, 'B']) for (const z of M.SIZES) { if (out.length || z.d > 1.125 || (grp === c0.bolts.grp && z.d <= c0.bolts.d)) continue; if (z.d < c0.bolts.d) continue;
      const c = M.copy(base), b = c.bolts; b.d = z.d; b.grp = grp; b.s = Math.max(b.s, Math.ceil(z.d * 8 / 3 * 4 - 1e-9) / 4); b.sh = Math.max(b.sh, b.s); if (k === 'da') { const a = c.ang; a.lev = Math.max(a.lev, z.edge); if (a.lw - a.gw < z.edge || a.lo - a.go < z.edge) continue; } else { const p = c.plate; p.lev = Math.max(p.lev, z.edge); if (k === 'spl') { p.leh = Math.max(p.leh, 2 * z.d); p.a = Math.max(p.a, c.beam.sb + 2 * z.d); } else if ((p.b - p.g) / 2 < z.edge) p.b = p.g + 2 * z.edge; } grow(c); } }
    if (!part) {
      const step = (c, id) => { const d = design(c, method); return d.err ? null : d; };
      /* web plate first, then the flange parts, then the column: each made larger until its own checks pass */
      const web = k === 'eep' ? [base] : (() => { const o = []; for (let n = 2; n <= nmax && o.length < 1; n++) for (const t of T) { const c = M.copy(base); c.bolts.n = n; c.plate.t = t; c.plate.w = Math.max(3, minD(Math.min(t, geo.tsup))); const y = place(c, n); if (y == null) break; c.bolts.y1 = y; const d = step(c); if (d && d.checks.filter(q => ['bg', 'sl2', 'py', 'pr', 'pb', 'wp', 'sw', 'by'].includes(q.id)).every(q => q.ok)) { o.push(c); break; } } return o.length ? o : [base]; })();
      const flange = c => { const o = []; if (k === 'dwf') return [c];
        if (k === 'bfp') for (let n = 2; n <= 8 && o.length < 3; n++) for (const t of TM) { const q = M.copy(c); q.fp.n = n; q.fp.t = t; for (const w of W) { q.fp.w = w; if (q.fp.weld === 'cjp' || w >= minD(Math.min(t, geo.p.tf))) { const d = step(q); if (d && (d.checks.find(x => x.id === 'fw') || { ok: true }).ok) break; } } const d = step(q); if (d && d.checks.filter(x => ['fv', 'fs', 'ty', 'tr', 'tb', 'fk', 'tc', 'fw'].includes(x.id)).every(x => x.ok)) { o.push(q); break; } }
        if (k === 'eep') for (const s of M.SIZES.filter(z => z.d >= 0.75 && z.d <= 1.25)) { for (const t of TM) { const q = M.copy(c); q.epm.d = s.d; q.epm.t = t; q.epm.pfo = q.epm.pfi = Math.max(1.5, Math.ceil((s.d + (s.d <= 1 ? 0.5 : 0.75)) * 4) / 4); q.epm.de = Math.max(1.5, s.edge); for (const w of W) { q.epm.ww = w; const d = step(q); if (d && d.checks.filter(x => x.tab === 'weld' && x.id !== 'ef').every(x => x.ok) && w >= minD(Math.min(t, geo.s.tw))) break; } const d = step(q); if (d && d.checks.filter(x => ['et', 'ep', 'ey', 'er', 'ev', 'es', 'ew', 'eh'].includes(x.id)).every(x => x.ok)) { o.push(q); break; } } if (o.length >= 3) break; }
        return o; };
      const column = c => { const q = M.copy(c), p = geo.p, bw = k === 'bfp' ? c.fp.b : geo.s.bf, bt = k === 'bfp' ? c.fp.t : geo.s.tf, up = (x, s) => Math.ceil(x * s - 1e-9) / s; q.col.stiff = false; q.col.dbl = 0; let d = step(q); if (!d) return null;
        if (d.checks.some(x => x.id === 'pz' && !x.ok)) for (const t of [0.25, 0.375, 0.5, 0.625, 0.75, 1, 1.25, 1.5]) { q.col.dbl = t; d = step(q); if (d.checks.find(x => x.id === 'pz').ok) break; }
        if (d.checks.some(x => ['cf', 'cy', 'cc', 'cb'].includes(x.id) && !x.ok)) { q.col.stiff = true; q.col.full = true; q.col.clip = Math.max(0.75, up(p.kdes - p.tf, 8)); q.col.bs = Math.min(up((p.bf - p.tw) / 2 - 0.25, 4) - 0.25 + 0.0, Math.max(up(bw / 2 - p.tw / 2, 4), up(bw / 3, 4))); for (const t of [0.375, 0.5, 0.625, 0.75, 0.875, 1, 1.25]) { if (t < Math.max(bt / 2, bw / 16) - 1e-9) continue; q.col.ts = t; for (const w of W) { if (w < minD(Math.min(t, p.tf))) continue; q.col.ws = w; q.col.ww = Math.max(minD(Math.min(t, p.tw)), Math.min(w, 5)); if (ok(step(q))) return q; } } }
        return q; };
      web.forEach(w => flange(w).forEach((f, i) => { if (ok(design(f, method))) add(f, i); else { const q = column(f); if (q) add(q, i + 0.5); } }));
    }
    return out.sort((a, b) => a.w - b.w).slice(0, 6);
  }
  window.SCRun = { design, dims, run, summary, verdict, size, GROUP, TABS, LOADS, group, tabs, fam };
})();
