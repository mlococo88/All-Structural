/* apps/cc-wind/engine/run.js — all the pressures of a project (window.CWRun). No DOM. Created 2027-01-02.
     run(P) -> { P, issues: [text], remarks: [text], W (site), D (zone widths), C: [component results, engine/comps.js], q: [{ id, title, steps }], status }
     issues: inputs that stop the work. rows(r): the governing pressures, for the left column and the summary. verdict(r) { c, t }; steps(r) every worked step */
(function () {
  'use strict';
  const M = () => window.CWModel, n = (v, d) => (+v).toFixed(d == null ? 0 : d);
  function issuesOf(P) {
    const o = [], s = P.site, b = P.bldg, k = P.crit, name = (c, i) => c.name || `Component ${i + 1}`;
    if (!(s.V >= 60 && s.V <= 300)) o.push('Enter the wind speed in mph, from 60 to 300.'); if (!(b.B > 0 && b.L > 0 && b.h > 0)) o.push('Enter the plan sides and the height of the building.'); if (b.theta < 0 || b.theta >= 90) o.push('Enter a roof slope from 0 to 90 degrees.');
    if (s.topo !== 'none' && !(s.H > 0 && s.Lh > 0 && s.x >= 0)) o.push('Enter the height, the length and the distance of the hill.'); if (!(k.Kd > 0 && k.pmin >= 0 && k.asd > 0)) o.push('Enter the values of the Factors tab.');
    if (!P.comps.length) o.push('Add a component.');
    P.comps.forEach((c, i) => { const w = t => o.push(`${name(c, i)}: ${t}`), area = c.am === 'ent' ? c.A > 0 : c.am === 'min' || (c.kind === 'can' ? c.b > 0 && c.w > 0 : c.L > 0 && (c.kind === 'fin' ? c.b > 0 : c.w > 0)), ent = c.kind === 'ent' || (c.kind === 'fin' && c.fm === 'ent'); if (!ent && !area) w('enter its span and width, or its effective wind area.'); if (!(c.z > 0)) w('enter its height above the ground.'); if (c.kind === 'fin' && !(c.ang > 0 && c.ang <= 90)) w('enter an angle from the wall above 0 and up to 90 degrees.'); if (c.kind === 'fin' && c.fm === 'ent' && !(c.cf > 0)) w('enter the net coefficient.'); if (c.kind === 'ent' && (c.cp < 0 || c.cn > 0)) w('the coefficient toward the surface is positive, the one away from it negative.'); });
    return o;
  }
  function remarks(P, r) {
    const o = [], b = P.bldg, t = window.CWWind.site(P).kzt(b.h), code = M().CODE[P.ed], nm = L => L.map(q => q.c.name || `Component ${q.i + 1}`).join(', ');
    r.C.filter(q => q.err).forEach(q => o.push(`${q.c.name || `Component ${q.i + 1}`} is not worked: ${q.err}`));
    if (t.no) o.push(`The hill is not counted: ${t.no} (${code} Section 26.8.1).`); if (P.site.V < 90) o.push('The wind speed looks low. ASCE 7 needs the strength-level speed of its maps, not the older allowable-stress speed.');
    if (r.E.he <= 0) o.push('The slope and the plan put the eave at or below the ground. Check the height, the slope and the side the ridge runs along.');
    const big = r.C.filter(q => !q.err && q.A > 700 && !['fin', 'ent', 'can'].includes(q.kind)); if (big.length) o.push(`${nm(big)}: if the tributary area is more than 700 ft², the pressures of the main wind force resisting system may be used (${code} Section 30.2.3).`);
    if (b.encl === 'open') o.push('The building is open. The wall and roof coefficients here are for enclosed, partially enclosed and partially open buildings. An open building takes the net coefficients C_N: enter them with the kind "Other".');
    const e = r.C.filter(q => (q.kind === 'ent' || (q.kind === 'fin' && q.c.fm === 'ent')) && !q.c.src.trim()); if (e.length) o.push(`${nm(e)}: say where the entered coefficients come from, for the report.`);
    if (P.ed === '7-22' && (P.site.rc === 'III' || P.site.rc === 'IV')) o.push('ASCE 7-22 Chapter 32 has tornado loads for Risk Category III and IV. They are not worked here.'); return o;
  }
  function run(P) {
    const r = { P, issues: issuesOf(P), remarks: [], C: [], q: [], status: 'none' }; if (r.issues.length) return r; const W = window.CWWind; r.W = W.site(P); r.D = W.dims(P); r.E = W.eave(P); r.C = P.comps.map((c, i) => window.CWComps.work(P, r.W, r.D, c, i));
    const H = [{ z: P.bldg.h, id: 'h', sub: 'h', what: 'the mean roof height' }]; r.C.forEach(q => q.qs.forEach(x => { if (!H.some(y => y.id === x.id)) H.push(x); }));
    r.q = H.map((x, i) => ({ id: x.id, title: `At ${x.what}${/^z/.test(x.id) ? `: ${P.comps[+x.id.slice(1) - 1].name || `Component ${x.id.slice(1)}`}` : ''}, ${n(x.z, 1)} ft`, steps: (i ? [] : [W.keStep(P, r.W)]).concat(W.steps(P, r.W, x.z, x.id, x.sub, x.what)) }));
    r.gi = W.giStep(P); r.remarks = remarks(P, r); r.status = r.C.some(q => q.err) ? 'part' : 'ok'; return r;
  }
  const rows = r => r.C;
  function verdict(r) { if (r.issues.length) return { c: 'open', t: 'Inputs are missing' }; const e = r.C.filter(q => q.err).length, g = r.C.filter(q => !q.err).reduce((a, q) => { const v = Math.max(q.pos.pos, -q.neg.neg); return !a || v > a.v ? { v, q } : a; }, null); return e ? { c: 'open', t: `${e} component${e > 1 ? 's are' : ' is'} not worked` } : { c: 'pass', t: `Largest pressure: ${n(g.v, 1)} psf, ${g.q.c.name || `Component ${g.q.i + 1}`}` }; }
  const steps = r => (r.issues.length ? [] : [].concat(...r.q.map(x => x.steps), [r.gi], r.D.steps, ...r.C.map(q => q.steps)));
  window.CWRun = { run, rows, verdict, steps };
})();
