/* apps/steel-bridge/ui/extcap.js — the exterior girder's load-carrying capacity against the interior girder's (window.SBDExtCap; SBEXC,
   2026-12-29, engineer: "Yes, add the capacity check ... just the steel section"; CLAUDE.md §4). AASHTO LRFD 10th Ed. Art. 2.5.2.7.1
   (p. 2-14; paraphrased): unless a future widening is virtually inconceivable, an exterior beam's load-carrying capacity is not less than an interior
   beam's. Art. 4.6.2.2.1 (p. 4-33) repeats it as a resistance, whatever the method of analysis.
   What is compared: the STEEL. The exterior girder type's plates (and its own stiffener entries) are put in the interior girder's place: the
   interior line's deck width b_eff, brace points, moments and web-panel layout, because after a widening the exterior girder has them. So
   only the steel differs, and today's narrower exterior deck width does not count against it. Strength I flexure (GS6 to GS9) and shear (φ_vV_n).
   Nothing new is calculated for a resistance: both girders go through the Flexure tab's and the Shear & stiffeners tab's own build()
   (ui/flexure.js, ui/shear.js) on one set of demands (the interior girder's analysis), without f_ℓ. The moment resistance at a location:
     M_r = M_u / (the largest D/C of the flexure checks in use),
   which is φ_fM_n for a compact section, and for a check in stress (6.10.7.2, 6.10.8) the moment at which it reaches its limit with every load
   grown in proportion. The result: the smallest M_r,ext / M_r,int over the positive and over the negative locations, and V_r,ext / V_r,int; ≥ 1.0.
   check(P, gi) → null (type gi is on no exterior line, or the bridge has no interior line);
     { gi, ext: [lines], same: true, ints } when its steel is that of every interior type (met without a calculation);
     { gi, ext, pairs: [{ ii, j, err | rows, v, gp, gn, gv, miss, ok, k }], ok, gov } else. rows: { x, pos, Mu, i, e, k, ri, re }; v: { x, Vu, i, e, k, ri, re }.
   A result under 1.0 is REVIEW, not FAIL, in the Summary and the Report: the article leaves out bridges that will not be widened, which is the
   engineer's judgement. Never part of a D/C, a rating or Auto design. */
(function () {
  'use strict';
  const REF = 'AASHTO LRFD 10th Ed. Art. 2.5.2.7.1', TOL = 1e-6, M = () => window.SBDModel, St = () => window.SharedSteps;
  const f = (x, d) => window.SharedUnits.fmt(x, d), nm = j => 'G' + (j + 1), lab = g => (g && (g.label || g.id)) || '';
  const DIM = ['D', 'tw', 'topB', 'topT', 'botB', 'botT'];
  /* plates(g): the plate segments, equal neighbours joined, a rolled shape by its name too */
  function plates(g) {
    const out = [], RL = window.SBDRolled; ((g && g.segments) || []).forEach(s => { const q = { x0: +s.x0, x1: +s.x1, sh: RL && RL.shapeOf && RL.shapeOf(s) ? String((RL.shapeOf(s) || {}).name || 'rolled') : '', d: DIM.map(k => +s[k]) }, p = out[out.length - 1];
      if (p && p.sh === q.sh && p.d.every((v, i) => Math.abs(v - q.d[i]) < 1e-6)) p.x1 = q.x1; else out.push(q); }); return out;
  }
  /* baysOf(P, gi): the stiffener entries per bay of type gi (only with the layout "per cross-frame bay"), in order along the girder */
  const baysOf = (P, gi) => { const L = ((P.stiffeners || {}).layout) || {}; return L.web !== 'unstiffened' && L.mode === 'bays' && Array.isArray(L.bays) ? L.bays.filter(q => +q.g === gi + 1).sort((a, b) => a.a - b.a) : []; };
  const sameSteel = (P, a, b) => { const p = plates(P.girders[a]), q = plates(P.girders[b]), u = baysOf(P, a), w = baysOf(P, b);
    return p.length === q.length && p.every((s, i) => s.sh === q[i].sh && Math.abs(s.x0 - q[i].x0) < 1e-6 && Math.abs(s.x1 - q[i].x1) < 1e-6 && s.d.every((v, k) => Math.abs(v - q[i].d[k]) < 1e-6))
      && u.length === w.length && u.every((s, i) => ['n', 'e0', 'e1'].every(k => (+s[k] || 0) === (+w[i][k] || 0))); };
  /* linesOf(P, gi): the exterior lines of type gi and every girder type that has an interior line ({ ii, j }: its line on the output tabs when
     that is an interior one, else its first interior line); null when there is nothing to compare */
  function linesOf(P, gi) {
    const Mo = M(), nb = Math.round(+((P.xs || {}).nb)); if (!(nb >= 3) || !P.girders[gi]) return null;
    const ext = Mo.typeLines(P, gi).filter(j => Mo.isExtLine(P, j)); if (!ext.length) return null;
    const ints = P.girders.map((g, ii) => { const L = Mo.typeLines(P, ii).filter(j => !Mo.isExtLine(P, j)), d = Mo.designLine(P, g); return L.length ? { ii, j: L.includes(d) ? d : L[0], lines: L } : null; }).filter(Boolean);
    return ints.length ? { ext, ints } : null;
  }
  /* withPts(pl, xs): the payload with a station (linear between its neighbours, as the checks read it) at and 0.01 ft either side of each plate
     change of either girder, so that both girders are worked at the same locations */
  function withPts(pl, xs) {
    const st = pl.stations.slice(); xs.flatMap(c => [c - 0.01, c, c + 0.01]).forEach(x => { if (st.some(s => Math.abs(s.x - x) < 1e-6)) return; const k = st.findIndex(s => s.x > x); if (k <= 0) return;
      const a = st[k - 1], b = st[k], t = (x - a.x) / (b.x - a.x), o = {}; Object.keys(a).forEach(q => { o[q] = q === 'x' ? x : a[q] + t * (b[q] - a[q]); }); st.splice(k, 0, o); });
    return { ...pl, stations: st };
  }
  const best = r => r.checks.filter(c => /^GS[6-9]$/.test(c.id) && c.inUse && c.na == null && c.ratio !== undefined).reduce((a, c) => (!a || !(c.ratio <= a.ratio) ? c : a), null);
  const small = (L, wt) => L.reduce((a, q) => (!a || q.k < a.k - TOL || (Math.abs(q.k - a.k) <= TOL && wt(q) > wt(a)) ? q : a), null);   // the smallest ratio; equal ones: the largest demand
  function pair(P, gi, I) {
    const V = M().atLine(P, I.ii, I.j), RU = window.SBDRatingUI, FU = window.SBDFlexureUI, SU = window.SBDShearUI, A = RU.fromAnalysis(V, I.ii), out = { ii: I.ii, j: I.j, lines: I.lines }; if (A.err) return { ...out, err: A.err };
    const ly = (P.stiffeners || {}).layout, bi = baysOf(P, I.ii), be = baysOf(P, gi), xs = [...new Set([I.ii, gi].flatMap(k => P.girders[k].segments.slice(0, -1).map(s => +s.x1)))];
    // the interior line with the plates of type k; its own stiffener entries put on the interior girder's bays, in order
    const view = k => ({ ...V, framing: { ...(V.framing || {}), flSkOn: 'no' }, girders: Array.from(V.girders).map((g, q) => (q === I.ii ? { ...g, segments: P.girders[k].segments } : g)),
      ...(k !== I.ii && be.length ? { stiffeners: { ...P.stiffeners, layout: { ...ly, bays: ly.bays.filter(q => +q.g !== I.ii + 1).concat(be.map((q, n) => ({ ...q, g: I.ii + 1, ...(be.length === bi.length ? { a: bi[n].a, b: bi[n].b } : {}) }))) } } } : {}) });
    const run = k => { const Q = view(k), F = FU.build({ P: Q, g: I.ii, src: 'analysis', fl: 0, method: 'auto', an: { pl: withPts(RU.fromAnalysis(Q, I.ii, { R: A.R }).pl, xs), R: A.R } }); if (F.err) return F;
      const h = SU.fromAnalysis(Q, I.ii, A.R); if (h.err) return h; const H = SU.build({ P: Q, g: I.ii, pl: withPts(h.pl, xs) }); return H.err ? H : { F, H }; };
    const a = run(I.ii), b = run(gi); if (a.err || b.err) return { ...out, err: a.err || b.err };
    const at = (L, x, ok) => L.find(q => Math.abs(q.x - x) < 0.004 && (!ok || ok(q))); let miss = 0; const rows = [], v = [];
    // the plate change itself is worked by neither girder's own flexure check at its own changes (it takes 0.01 ft either side): both sides are compared instead
    a.F.rows.forEach(r => { if (xs.some(c => Math.abs(c - r.x) < 0.004)) return; const q = at(b.F.rows, r.x, z => z.region === r.region), c = best(r), d = q && best(q); if (!(Math.abs(r.Mu) > 1e-6)) return;
      if (!c || !d || !(c.ratio > 0) || !(d.ratio > 0) || !isFinite(c.ratio)) { miss++; return; }
      rows.push({ x: r.x, pos: r.pos, Mu: Math.abs(r.Mu), i: Math.abs(r.Mu) / c.ratio, e: Math.abs(r.Mu) / d.ratio, k: c.ratio / d.ratio, ci: c, ce: d, ri: r, re: q }); });
    a.H.stations.forEach(r => { const q = at(b.H.stations, r.x); if (!q || !(r.sh.Vn > 0) || !isFinite(q.sh.Vn)) { miss++; return; } v.push({ x: r.x, Vu: r.VuP != null ? r.VuP : r.Vu, i: r.sh.Vn, e: q.sh.Vn, k: q.sh.Vn / r.sh.Vn, ri: r, re: q }); });
    const gp = small(rows.filter(r => r.pos), r => r.Mu), gn = small(rows.filter(r => !r.pos), r => r.Mu), gv = small(v, r => r.Vu), L = [gp, gn, gv].filter(Boolean), mx = (Q, g) => Q.reduce((m, q) => Math.max(m, g(q)), 0);
    const k = L.length ? Math.min(...L.map(q => q.k)) : NaN;
    return { ...out, rows, v, gp, gn, gv, miss, k, ok: L.length > 0 && !miss && k >= 1 - TOL, dcP: mx(rows.filter(r => r.pos), r => r.Mu / r.e), dcN: mx(rows.filter(r => !r.pos), r => r.Mu / r.e), dcV: mx(v, r => r.Vu / r.e) };
  }
  /* the results are kept for the last project states (the deck, framing, loads and plates; not the entries of the check tabs) */
  const CACHE = new Map(), keyOf = (P, gi) => gi + '|' + JSON.stringify({ ...P, rating: undefined, flexure: undefined, custom: undefined, demandSrc: undefined, girders: Array.from(P.girders || []).map((g, k) => (k === gi ? { ...g, line: undefined } : g)) });
  function check(P, gi) {
    const L = P && P.girders ? linesOf(P, gi) : null; if (!L) return null;
    const oth = L.ints.filter(I => I.ii !== gi && !sameSteel(P, gi, I.ii)), base = { gi, label: lab(P.girders[gi]), ext: L.ext, ints: L.ints };
    if (!oth.length) return { ...base, same: true, ok: true };
    const key = keyOf(P, gi); if (CACHE.has(key)) return CACHE.get(key);
    const pairs = oth.map(I => { let r; try { r = pair(P, gi, I); } catch (e) { r = { ii: I.ii, j: I.j, lines: I.lines, err: 'Calculation error: ' + (e && e.message) }; } return { ...r, label: lab(P.girders[I.ii]) }; });
    const R = { ...base, same: false, pairs, ok: pairs.every(p => !p.err && p.ok), gov: pairs.filter(p => !p.err).reduce((a, p) => (!a || p.k < a.k ? p : a), null) };
    CACHE.set(key, R); while (CACHE.size > 6) CACHE.delete(CACHE.keys().next().value); return R;
  }
  /* ---------- what the tab, the Summary and the Report show ---------- */
  const TITLE = 'Exterior girder capacity (Art. 2.5.2.7.1)', LAB = { gp: 'Moment, positive', gn: 'Moment, negative', gv: 'Shear' };
  const who = R => `${R.label} (${R.ext.map(nm).join(', ')})`, whoI = p => `${p.label} (${nm(p.j)})`;
  /* value(R), line(R): one line for the Summary and the Report's lists */
  const value = R => (R.same ? 'same steel' : R.gov ? f(R.gov.k, 3) : '—');
  function line(R) {
    if (R.same) return `${who(R)} has the same steel as the interior girders.`;
    const e = R.pairs.find(p => p.err); if (e) return `${who(R)} against ${whoI(e)}: not evaluated (${e.err})`;
    const p = R.gov, k = ['gp', 'gn', 'gv'].filter(q => p[q]).sort((a, b) => p[a].k - p[b].k)[0], q = p[k], u = k === 'gv' ? 'kip' : 'kip-ft';
    return `${who(R)} against ${whoI(p)}: ${LAB[k].toLowerCase()}, x = ${f(q.x, 2)} ft, ${f(q.e, 1)} ${q.k >= 1 - TOL ? '≥' : '<'} ${f(q.i, 1)} ${u}${p.miss ? `; ${p.miss} location(s) not evaluated` : ''}`;
  }
  /* steps(p, R): the worked steps of one pair: for each governing location the two resistances and their ratio. ids xc.<ii>.<gp|gn|gv>.<i|e|k> */
  function steps(p, R) {
    const w = St().work('xc.' + p.ii), n = (x, d) => St().n(x, d), out = [];
    ['gp', 'gn', 'gv'].forEach(k => { const q = p[k]; if (!q) return; const sh = k === 'gv', at = `x = ${f(q.x, 2)} ft`, un = sh ? 'kip' : 'kip-ft', Y = sh ? 'V' : 'M', n0 = w.steps.length;
      [['i', `Interior girder ${nm(p.j)}`, q.ci, q.i, 'int'], ['e', `The steel of ${R.ext.map(nm).join(', ')} in the place of ${nm(p.j)}`, q.ce, q.e, 'ext']].forEach(([s, t, c, val, sb]) => w.add(sh
        ? { id: `${k}.${s}`, label: `${t}: shear resistance, ${at}`, sym: `V_{r,${sb}}`, eq: '\\phi_{v}V_{n}', sub: '', value: val, unit: un, d: 1, ref: 'AASHTO LRFD 10th Ed. Art. 6.10.9', note: s === 'e' ? 'Worked below.' : 'As on the Shear & stiffeners tab at this location of that girder type.' }
        : { id: `${k}.${s}`, label: `${t}: moment resistance, ${at}`, sym: `M_{r,${sb}}`, eq: '\\frac{|M_{u}|}{D/C}', sub: `\\frac{${n(q.Mu, 1)}}{${n(c.ratio, 4)}}`, value: val, unit: un, d: 1, ref: c.ref,
          note: `D/C: ${c.id}, ${c.title}, with the interior girder's M_u and no f_ℓ.${c.unit === 'kip-ft' ? ' A check in moment: M_r is its capacity.' : ' A check in stress: M_r is the moment that brings it to its limit with every load grown in proportion.'}${s === 'e' ? ' Worked below.' : ''}` }));
      w.add({ id: `${k}.k`, label: `${LAB[k]}: the exterior girder's steel against the interior girder's`, sym: `k_{${Y}}`, eq: `\\frac{${Y}_{r,ext}}{${Y}_{r,int}}`, sub: `\\frac{${n(q.e, 1)}}{${n(q.i, 1)}}`, value: q.k, unit: '', d: 3, ref: REF, note: q.k >= 1 - TOL ? '≥ 1.0: OK, not less than the interior girder.' : '< 1.0: less than the interior girder: for review (the article excepts a bridge that will not be widened).' });
      out.push({ k, q, steps: w.steps.slice(n0) }); });
    return out;
  }
  const shSteps = r => (r.steps || []).filter(s => !/(^|\.)(pl\.|Vu|okC|okF|VuC|VuF|ok$)/.test(String(s.id)));   // the shear resistance only (no demand: the comparison has none)
  /* worked(p, k): the full steps of the exterior girder's steel at the governing location of k */
  const worked = (p, k) => (k === 'gv' ? shSteps(p.gv.re) : p[k].re.steps);
  /* note(tex): what is compared (the tab: HTML; the Report: tex marks), CLAUDE.md §6 */
  const NOTE = ['AASHTO LRFD 10th Ed. Art. 2.5.2.7.1: unless a future widening is virtually inconceivable, an exterior girder\'s load-carrying capacity is not less than an interior girder\'s; Art. 4.6.2.2.1 repeats it as a resistance, whatever the method of analysis. It is a requirement on the resistance, not on the live load distribution factors.',
    'The steel is compared. The exterior girder\'s plates are put in the interior girder\'s place, with that girder\'s effective deck width, brace points, moments and web panels, because after a widening the exterior girder has them; today\'s narrower exterior deck width is not counted against it. The deck stays in the comparison: in positive flexure the bottom flange works with it, so the moment of inertia or the strength of the steel alone would not be the capacity.',
    'Compared: Strength I flexure (Art. 6.10.7, 6.10.8, App. A6) without flange lateral bending, and shear (Art. 6.10.9), at every analysis station and both sides of every plate change. Service II, fatigue, constructibility and splices are not compared. A result under 1.0 is REVIEW, not FAIL: whether the bridge can be widened is the engineer\'s judgement.'];
  function card(R) {
    if (!R) return ''; const E = window.SharedUnits.esc || (t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
    const bad = (t, c) => `<span class="${c}">${t}</span>`;
    let h = `<section class="sec" id="fx-xc"><div class="secHead">${TITLE}</div><div class="secBody">`;
    if (R.same) return h + `<p id="fx-xc-same"><b class="fx-ok">OK</b>: ${E(line(R))} Placed as an interior girder, it has the same capacity.</p><p class="note">${E(NOTE[0])}</p></div></section>`;
    h += NOTE.map(t => `<p class="note">${E(t)}</p>`).join('');
    R.pairs.forEach(p => {
      h += `<h4>${E(who(R))} against ${E(whoI(p))}${p.err ? '' : `: ${p.ok ? bad('OK', 'fx-ok') : bad('REVIEW', 'fx-ng')}`}</h4>`;
      if (p.err) { h += `<div class="alert err">Not evaluated: ${E(p.err)}</div>`; return; }
      const G = steps(p, R), dc = { gp: p.dcP, gn: p.dcN, gv: p.dcV };
      h += `<div class="tscroll"><table class="tbl fx-xct"><thead><tr><th class="lft">Governing location</th><th>x (ft)</th><th>Interior girder</th><th>Exterior girder's steel</th><th>Exterior / interior</th><th>Largest D/C as an interior girder</th></tr></thead><tbody>`
        + G.map(g => `<tr data-xc="${p.ii}.${g.k}"><td class="lft">${LAB[g.k]}</td><td>${f(g.q.x, 2)}</td><td>${f(g.q.i, 1)} ${g.k === 'gv' ? 'kip' : 'kip-ft'}</td><td>${f(g.q.e, 1)} ${g.k === 'gv' ? 'kip' : 'kip-ft'}</td><td class="${g.q.k >= 1 - TOL ? 'fx-ok' : 'fx-ng'}">${f(g.q.k, 3)} <a class="wk" href="#st-xc.${p.ii}.${g.k}.k">§</a></td><td>${f(dc[g.k], 3)}</td></tr>`).join('')
        + `</tbody></table></div><p class="note">Largest D/C as an interior girder: the exterior girder's steel under the interior girder's own Strength I moments (without f<sub>ℓ</sub>) and shears, for information: at or under 1.0 it would carry them.${p.miss ? ` <b>${p.miss} location(s) could not be evaluated.</b>` : ''}</p>`;
      const li = s => `<li id="st-${E(s.id)}"><div class="lbl">${window.SBDSub.html(s.label)}${s.ref ? `<span class="ref">${E(s.ref)}</span>` : ''}</div><div>${St().line(s, true)}</div>${s.note ? `<div class="nt">${window.SBDSub.html(s.note)}</div>` : ''}</li>`;
      G.forEach(g => { h += `<details class="fx-xcd"${g.q.k >= 1 - TOL ? '' : ' open'}><summary>${LAB[g.k]}: worked steps</summary><ol class="steps">${g.steps.map(li).join('')}</ol></details>
        <details class="fx-xcd"><summary>${LAB[g.k]}: the resistance of the exterior girder's steel at x = ${f(g.q.x, 2)} ft</summary><ol class="steps">${worked(p, g.k).map(s => li({ ...s, id: `xc.${p.ii}.${g.k}.w.${s.id}` })).join('')}</ol></details>`; });
    });
    return h + '</div></section>';
  }
  window.SBDExtCap = { REF, TITLE, NOTE, LAB, linesOf, plates, sameSteel, check, value, line, steps, worked, card, who, whoI };
})();
