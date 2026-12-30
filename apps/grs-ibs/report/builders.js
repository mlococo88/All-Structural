/* apps/grs-ibs/report/builders.js — the worked calculations as cards (window.GRSReport), one definition for the calculation tabs
   (ui/outputs.js) and the Report (ui/report.js). No DOM.
   cards(r, tab, i) -> [{ id, title, items }] for tab 'loads' | 'dia' | 'external' | 'internal' | 'settle' | 'layout' and abutment i (0, 1);
     items as shared/report.js: steps { scope, steps }, table, figure, note, kv. Scope 'B' = the bridge (the same for both abutments),
     'A1' / 'A2' = an abutment.
   model(r) -> the Report: §1 Summary, §2 Basis, §3 Input, then the tabs' cards (Abutment 2 after Abutment 1 when it differs). */
(function () {
  'use strict';
  const f = (v, d) => (typeof v === 'number' && isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) : '—');
  const c = (v, d, key) => ({ t: f(v, d), n: true, key }), N = t => ({ type: 'note', text: t }), okc = ok => (ok == null ? { t: 'not entered', cls: 'hi' } : ok ? { t: 'OK', cls: 'ok' } : { t: 'NG', cls: 'ng' });
  const upTo = (list, ids) => { const o = []; let k = 0; ids.forEach(id => { const j = list.findIndex(s => s.id === id); o.push(list.slice(k, j + 1)); k = j + 1; }); o.push(list.slice(k)); return o; };
  const assume = (r, k) => ({ id: 'as-' + k, title: 'Assumptions', items: window.GRSNotes.of(r.P)[k].map(N) });

  function cards(r, tab, i) {
    const A = r.ab[i], R = A.R, X = A.X, I = A.I, SE = A.SE, sc = 'A' + (i + 1), st = (s, scope) => ({ type: 'steps', scope: scope || sc, steps: s }), D = window.GRSDrawings, P = r.P, a = R.a;
    if (tab === 'loads') return [
      { id: 'll', title: 'Live load', items: [R.manual ? N(`The live load is entered: ${f(P.loads.LL, 1)} kip with the dynamic load allowance. The HL-93 reaction below is for comparison.`) : null, st(R.ll.steps, 'B')].filter(Boolean) },
      { id: 'st', title: 'Weight of the concrete strip', items: [st(R.st.steps, 'B')] },
      { id: 'gm', title: 'Heights and widths', items: [st(R.stepsGeom)] },
      { id: 'ld', title: 'Loads on the bed and on the abutment', items: [Object.assign(st(R.steps), { see: 'B' })] }, assume(r, 'loads')];
    if (tab === 'dia') { const [w, a1, v1, a2, v2, rest] = upTo(A.D.steps, ['dd.k', 'dd.bs', 'dd.v1', 'dd.ds', 'dd.v2']);
      return [{ id: 'fig', title: 'Section', items: [{ type: 'figure', svg: D.figStrip(r), caption: 'Section of the end diaphragm on its footing' }] }, { id: 'w', title: 'Load and moment factors along the abutment', items: [st(w, 'B')] }, { id: 's1', title: 'Stage 1: the footing alone', items: [st(a1.concat(v1), 'B')] }, { id: 's2', title: 'Stage 2: footing and diaphragm together', items: [st(a2.concat(v2), 'B')] }, { id: 'dt', title: 'Stirrups, joint, projection, crack control, temperature', items: [st(rest, 'B')] }, assume(r, 'dia')]; }
    if (tab === 'external') { const [s1, s2, s3] = upTo(X.steps, ['ex.s1', 'ex.s2', 'ex.s3']), fs = a.global.fs;
      return [{ id: 's1', title: 'Sliding at the base of the GRS', items: [st(s1)] }, { id: 's2', title: 'Sliding at the base of the RSF', items: [st(s2)] }, { id: 's3', title: 'Bearing of the foundation soil', items: [st(s3)] },
        { id: 'gs', title: 'Global stability', items: [{ type: 'kv', rows: [['Safety factor entered', fs > 0 ? `${f(fs)} (1.50 needed): ${fs >= 1.5 ? 'OK' : 'NG'}` : 'not entered'], ['Program and method', a.global.method || '—']] }] },
        X.stepsEq && X.stepsEq.length ? { id: 'eq', title: 'Earthquake', items: [st(X.stepsEq)] } : null, { id: 'ec', title: 'Eccentricity, for information', items: [st(X.stepsEcc)] }, assume(r, 'external')].filter(Boolean); }
    if (tab === 'internal') return [
      { id: 'in', title: 'Bearing of the strip on the GRS', items: [st(I.steps)] }, { id: 'tr', title: 'Reinforcement strength, the governing layer', items: [st(I.stepsT)] },
      { id: 'ly', title: 'Every layer', items: [{ type: 'table', caption: 'Lateral pressures (ksf) and tension (lb/ft). Factored values are in brackets. z is the depth below the top of the GRS.', head: ['Layer from top', 'z, ft', 'Bridge', 'Road base', 'Traffic', 'Soil', 'Total', 'T service', 'T factored', 'Strength', '2 % strain'],
        rows: I.layers.map(q => ({ cells: [{ t: String(q.i), n: true }, c(q.z), { t: `${f(q.hb, 3)} (${f(q.hbf, 3)})`, n: true }, { t: `${f(q.hr, 3)} (${f(q.hrf, 3)})`, n: true }, { t: `${f(q.ht, 3)} (${f(q.htf, 3)})`, n: true }, { t: `${f(q.hW, 3)} (${f(q.hWf, 3)})`, n: true }, { t: `${f(q.sh, 3)} (${f(q.shf, 3)})`, n: true }, c(q.T, 0), c(q.Tf, 0), okc(q.ok), okc(q.ok2)] })), wide: true }] }, assume(r, 'internal')];
    if (tab === 'settle') return [
      { id: 'df', title: 'Compression and bulging of the GRS', items: [st(I.stepsDef)] },
      { id: 'se', title: 'Settlement of the foundation soil', items: [st(SE.steps), { type: 'table', caption: 'Settlement of each sublayer', head: ['Layer', 'Depth to middle, ft', 'Thickness, ft', "σ'0, ksf", 'Δσ, ksf', "σ'f, ksf", 'Settlement, in'], rows: SE.rows.map(q => [q.name, c(q.zm), c(q.dz), c(q.s1, 3), c(q.ds, 3), c(q.sf, 3), c(q.S, 3)]) }] },
      { id: 'sd', title: 'Differential settlement of the bridge', items: [st(r.diff.steps, 'B')] }, assume(r, 'settle')];
    const s = A.sch, u = 12, F = v => window.SharedDxf.fmtFtIn(v * u);
    return [{ id: 'sec', title: `Section, Abutment ${i + 1}`, items: [{ type: 'figure', svg: D.figSection(r, i), caption: `Section through Abutment ${i + 1}` }] }, { id: 'el', title: 'Front elevation and plan', items: [{ type: 'figure', svg: D.figElevation(r, i), caption: `Front elevation, Abutment ${i + 1}` }].concat(i ? [] : [{ type: 'figure', svg: D.figPlan(r), caption: 'Plan' }]) },
      { id: 'zn', title: 'Reinforcement schedule', items: [{ type: 'table', head: ['Zone', 'Courses', 'Layers', 'Spacing', 'Length behind the facing', 'To the cut slope at its base'], rows: s.zones.map(z => [String(z.i), `${z.from} to ${z.to}`, { t: String(z.n), n: true }, { t: F(R.g.hb), n: true }, { t: F(z.L), n: true, cls: z.fits ? '' : 'hi' }, { t: F(z.av), n: true }]).concat([['Bearing bed', `top ${s.bed.length}`, { t: String(s.bed.length), n: true }, 'between the primary layers', { t: F(s.bedL), n: true }, ''], ['Beam seat', 'wrapped', { t: String(s.seat), n: true }, { t: F(s.seatH), n: true }, { t: F(s.bedL), n: true }, ''], ['Approach', 'wrapped', { t: String(s.nA), n: true }, { t: F(s.hA), n: true }, `${F(s.app[0].L)} to ${F(s.app[s.app.length - 1].L)}`, '']]) }] },
      { id: 'lm', title: 'Layout limits', items: [{ type: 'table', head: ['Item', 'Value', 'Limit', 'Status', 'Reference'], rows: A.lim.map(l => [l.label, l.val, l.lim, l.ok ? { t: 'OK', cls: 'ok' } : l.kind === 'must' ? { t: 'NG', cls: 'ng' } : { t: 'Review', cls: 'hi' }, l.ref]) }] },
      { id: 'qt', title: 'Quantities, one abutment', items: [{ type: 'table', head: ['Item', 'Net', 'Net + 10 %', 'Unit', 'Remark'], rows: A.qty.map(q => [q.item, c(q.val, 0), c(q.val * 1.1, 0), q.unit, q.note]) }] }, assume(r, 'layout')];
  }

  const TABS = [['loads', 'Loads'], ['dia', 'End diaphragm'], ['external', 'External stability'], ['internal', 'Reinforced soil'], ['settle', 'Movements'], ['layout', 'Layout and quantities']];
  /* the report key of a check: its step, or the section it is in */
  const keyOf = q => (q.step === 'layout' ? `layout${q.ab + 1}` : q.id === 'gs' ? `gs${q.ab + 1}` : `${/^(dd|sd)\./.test(q.step) ? 'B' : 'A' + (q.ab + 1)}/${q.step}`);
  function summary(r) {
    const A = r.ab[0], R = A.R, V = window.GRSRun.verdict(r);
    return [{ id: 'v', title: 'Result', items: [{ type: 'note', text: V.t.replace(/\.?$/, '.'), warn: V.c !== 'pass' }, ...r.issues.map(t => ({ type: 'note', text: t, warn: true })), { type: 'table', head: ['Check', 'Abutment', 'Demand / capacity', 'Status', 'Worked'], rows: window.GRSRun.rows(r).map(q => [q.label, q.group === 'End diaphragm' || q.ab < 0 || r.P.same ? 'both' : String(q.ab + 1), q.ratio == null ? '' : c(q.ratio), okc(q.ok), { t: '', key: keyOf(q) }]) }] },
      { id: 'k', title: 'Main dimensions and loads, Abutment 1', items: [{ type: 'kv', rows: [['Height H, bottom of facing to the strip', f(R.g.H) + ' ft', 'A1/gm.H'], ['Base reinforcement length B', f(R.g.B) + ' ft'], ['RSF', `${f(R.g.Br)} × ${f(R.g.D)} ft`, 'A1/gm.Br'], ['Strip', `${f(r.P.dia.b)} ft wide, ${f(R.st.Ls)} ft long`, 'B/st.Ls'], ['Dead load on the bed', f(R.QDC + R.QDW, 1) + ' kip', 'A1/ld.QDC'], ['Live load on the bed', f(R.QLL, 1) + ' kip', 'A1/ld.QLL'], ['Service pressure', f(R.qs) + ' ksf', 'A1/ld.qs'], ['Factored pressure', f(R.qu) + ' ksf', 'A1/ld.qu'], ['Bearing resistance of the GRS', f(A.I.qc) + ' ksf factored', 'A1/in.s4']] }] }];
  }
  function inputs(r) {
    const P = r.P, b = P.bridge, L = P.loads, d = P.dia, kv = (id, title, rows, tab) => ({ id, title, items: [{ type: 'kv', rows: rows.map(q => [q[0], q[1] === '' || q[1] == null ? '—' : String(q[1])]) }, { type: 'note', text: `Entered on the [[tab:in:${tab}|${title}]] input tab.` }] });
    const src = L.src && L.src.parts ? ['loads', 'geom'].filter(k => L.src.parts[k]).map(k => `${k === 'loads' ? 'loads' : L.src.parts[k].partial ? 'span and girder type' : 'geometry'} from ${L.src.parts[k].producer}, sent ${L.src.parts[k].producedAt}`).join('; ') : 'entered';
    const o = [kv('br', 'Bridge', [['Span', b.span + ' ft'], ['Width / clear roadway', `${b.width} / ${b.road} ft`], ['Skew', b.skew + '°'], ['Girders', `${b.nG} ${b.type === 'steel' ? 'steel' : 'prestressed'} at ${b.S} ft, overhangs ${b.ohL} and ${b.ohR} ft`], ['Girder depth', b.depth + ' in'], ['Deck / haunch', `${b.deckT} / ${b.haunch} in`]], 'bridge'),
      kv('lo', 'Loads', [['DC of the superstructure', L.DC + ' kip'], ['Of it, before the diaphragm is cast', L.DCs + ' kip'], ['DW', L.DW + ' kip'], ['PL', L.PL + ' kip'], ['Live load', L.llMode === 'manual' ? `${L.LL} kip, entered` : `HL-93, IM ${L.IM} %`], ['Source of the girder data', src]], 'loads'),
      kv('di', 'End diaphragm', [['Footing', `${d.b} ft × ${d.tf} in`], ['Diaphragm', `${d.w} ft wide, ${d.off} ft from the front of the footing`], ['Concrete', `f'c = ${d.fc} ksi, ${d.gc} pcf`], ['Bars', `fy = ${d.fy} ksi; ${d.botN}-#${d.botS} footing bottom, ${d.ftN}-#${d.ftS} footing top, ${d.topN}-#${d.topS} top`], ['Stirrups', `#${d.stS}, ${d.stLegs} legs, at ${d.stSp} in`], ['Transverse / side face', `#${d.trS} at ${d.trSp} in / #${d.sfS} at ${d.sfSp} in`]], 'dia')];
    (P.same ? [0] : [0, 1]).forEach(i => { const a = r.ab[i].R.a, s = a.soil, q = a.reinf, t = P.same ? '' : `, Abutment ${i + 1}`;
      o.push(Object.assign(kv('ab' + i, 'Abutments', [['Elevation, bottom of facing', P.same ? `${P.abut[0].elev} and ${P.abut[1].elev} ft` : a.elev + ' ft'], ['Facing', `${a.courses} courses of ${a.face.w} × ${a.face.h} × ${a.face.L} in, ${a.face.W} lb`], ['Clear space / setback', `${a.de} / ${a.ab} in`], ['B, RSF depth, RSF in front', `${a.B}, ${a.D}, ${a.x} ft`], ['RSF base below grade', a.Df + ' ft'], ['Cut slope', `${a.cut}H : 1V`], ['Wing walls', `${a.wingL} and ${a.wingR} ft`]], 'abut'), { title: 'Abutment' + (t || 's') }));
      o.push(Object.assign(kv('so' + i, 'Soils', [['Reinforced fill', `${s.gr} pcf, φ = ${s.phir}°, largest size ${s.dmax} in`], ['Retained soil', `${s.gb} pcf, φ = ${s.phib}°`], ['Road base / RSF fill', `${s.grb} / ${s.gRSF} pcf`], ['Foundation soil', `${s.gf} pcf, φ' = ${s.phif}°, c' = ${s.cf} psf`], ['Layers for settlement', a.settle.layers.map(y => `${y.name} ${y.t} ft (${y.kind === 'clay' ? `Cc ${y.Cc}, Cr ${y.Cr}, e0 ${y.e0}, σ'p ${y.sp} ksf` : `C' ${y.C}`})`).join('; ')]], 'soil'), { title: 'Soils' + t }));
      o.push(Object.assign(kv('re' + i, 'Reinforcement', [['Ultimate strength', q.Tf + ' lb/ft'], ['Strength at 2 % strain', q.T2 + ' lb/ft'], ['Bearing bed', `${q.bedN} courses`], ['Approach layers', `${q.sa} in, ${q.Ta} lb/ft`]], 'reinf'), { title: 'Reinforcement' + t })); });
    return o;
  }
  function model(r) {
    const P = r.P, t = P.title, two = !P.same, S = [{ id: 'sum', title: 'Summary', subs: summary(r).concat(P.notes ? [{ id: 'nt', title: 'Notes', items: [N(P.notes)] }] : []) }, { id: 'bas', title: 'Basis of design', subs: [{ id: 'b', title: 'Method and limits of this app', items: window.GRSNotes.of(P).basis.map(N) }] }, { id: 'inp', title: 'Input', subs: inputs(r) }];
    TABS.forEach(([k, label]) => (two && k !== 'dia' ? [0, 1] : [0]).forEach(i => S.push({ id: k + i, key: k === 'layout' ? 'layout' + (i + 1) : undefined, title: two && k !== 'dia' ? `${label}, Abutment ${i + 1}` : label, subs: cards(r, k, i).filter(q => !(i && /^(ll|st|sd|as-.*)$/.test(q.id))).map(q => ({ id: q.id, title: q.title, items: q.items, key: q.id === 'gs' ? 'gs' + (i + 1) : undefined })) })));
    let nf = 0; S.forEach(s => s.subs.forEach(u => { u.items = u.items.map(q => (q.type === 'figure' ? Object.assign({}, q, { caption: `Figure ${++nf}. ${q.caption}` }) : q)); }));
    return { title: 'GRS-IBS Abutment Design', subtitle: t.name || 'Single-span bridge on GRS abutments', code: 'FHWA-HRT-17-080 (June 2018); AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024)',
      info: [['Project', t.name], ['Project no.', t.number], ['Location', t.location], ['Client', t.client], ['Prepared by', t.by], ['Checked by', t.checker], ['Date', t.date], ['Revision', t.rev], ['Status', window.GRSRun.verdict(r).t]], head: { left: 'GRS-IBS Abutment Design', right: t.name || '' }, sections: S };
  }
  window.GRSReport = { cards, model, summary, TABS, okc };
})();
