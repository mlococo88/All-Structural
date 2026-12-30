/* apps/steel-bridge/engine/lldf.js — live-load distribution factors for steel I-girders with a concrete deck, cross-section
   type (a) (window.SBDLldf). Classic script, no DOM. Needs window.SharedLLDF (shared/lldf.js), window.SharedSteps and
   window.SBDSections, loaded first.

   A thin adapter (2026-10-29, fixlog/steel-bridge.md): the distribution factors come from shared/lldf.js, the engine of lldf.html
   (the suite's verified LLDF tool): geometry, skewFactors, empiricalInterior, leverConfig, leverAll, rigidMethod, memberDF. This file
   maps the app's regions (span and pier, K_g from the girder's plates) to SharedLLDF's input, maps the results back to the fields
   the app and its tests use; the worked steps (shared/steps.js format) are written by SharedLLDF.steps (shared/lldf.js; moved
   there unchanged on 2026-11-01 so that lldf.html's Report tab uses the same writer, fixlog/shared-lldf.md LLST). What stays here, as GirderDetail has it
   (Steel Bridge Design.html, LLDF and DLs module): K_g per region (KgOf, the length-weighted option), the region list (bridgeDef),
   the shear-skew option for exterior girders only, the exterior "not less than interior" policy (since SBXMIN, 2026-12-30, never asked for by the
   app: engine/loads.js fromModel passes extMin 'no'; kept for the parity tests with GirderDetail), the range checks (DF1).
   Skew θ in the tables is |θ| (SB2-O23, 2026-10-29; GirderDetail DFL6, as lldf.html).

   Engineer's decision 2026-10-29 (SB2-O19): the factors follow lldf.html where GirderDetail differed: (1) exterior fatigue
   factor = max(one-lane lever rule, one-lane rigid cross-section)/1.2 (4.6.2.2.2d); (2) no moment skew reduction for a span
   whose two support lines differ by more than 10° (4.6.2.2.2e, per span: SharedLLDF.momentSkewNoReduction); (3) with S > 16 ft
   or N_b = 3 the multi-lane lever rule is the governing of 2 … N_L trucks (leverMulti); (4) the lever rule also tests the exact
   kink positions.

   Units: spacings, overhangs, traffic faces, span lengths ft; slab thickness, plates, haunch in; K_g in^4; skew degrees.
   Code: AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Art. 4.6.2.2 (approximate method), cross-section (a). */
(function () {
  'use strict';
  const ED = 'AASHTO LRFD 10th Ed.';
  const St = () => window.SharedSteps;
  const n2 = x => St().n(x, 2), n3 = x => St().n(x, 3), n4 = x => St().n(x, 4), g0 = x => St().g(x, 0);
  const sum = a => a.reduce((s, x) => s + x, 0);   // GirderDetail sum()

  const SL = () => window.SharedLLDF, SS = () => window.SharedLLDF.steps;   // SS: the worked-step writer (shared/lldf.js, moved there 2026-11-01)
  /* multiple presence factor m, Table 3.6.1.1.2-1 (SharedLLDF.multiplePresence) */
  const MPF = n => SL().multiplePresence(n);
  /* ranges of applicability, Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1 (GirderDetail DF_RNG; the same limits as SharedLLDF.RANGES) */
  const RANGE = { S: [3.5, 16.0, 'ft', 'Average beam spacing S'], L: [20, 240, 'ft', 'Span length L'], ts: [4.5, 12.0, 'in', 'Slab thickness t_s'], Nb: [4, Infinity, '', 'Number of beams N_b'], Kg: [10000, 7000000, 'in⁴', 'Stiffness parameter K_g'] };
  /* simplified K_g terms, Table 4.6.2.2.1-3, type (a): (Kg/12Lts³)^0.1, (Kg/12Lts³)^0.25, (12Lts³/Kg)^0.3 (SharedLLDF.KG_SIMPLE) */
  const SIMPLE = { m: 1.02, c1: 1.03, v: 0.97 };

  /* lp(p): SharedLLDF's input (lldf.html's readInputs form) for this app's region input p: { Nb, spacings, OL, OR, rL, rR, L, ts,
     gap (ft, the same gap between every pair of trucks), simple (K_g terms of Table 4.6.2.2.1-3), thM, thV (moment and shear skew) }.
     type 'a': steel I-girders with a concrete deck. */
  const lp = p => ({ type: 'a', Nb: p.Nb, spacings: p.spacings, OL: p.OL, OR: p.OR, rL: p.rL, rR: p.rR, L: p.L, ts: p.ts,
    skew: p.thM != null ? p.thM : 0, skewV: p.thV != null ? p.thV : 0, truckGaps: new Array(64).fill(p.gap), kgSimple: !!p.simple, ...(p.pedLane ? { pedLane: true } : {}) });   // PEDM: p.pedLane (shared/lldf.js)

  /* geometry(p): girder positions and the roadway (SharedLLDF.geometry). p: { Nb, spacings [ft], OL, OR (overhangs, ft), rL, rR
     (deck edge to the live-load traffic face, ft) }. N_L, Art. 3.6.1.1.1: INT(w/12), a 20–24 ft roadway two lanes of w/2. */
  function geometry(p) { return SL().geometry(p); }
  function geometrySteps(p, geo) { const w = St().work('df.geo'); SS().geometry(w, p, geo); return w.steps; }   // the steps: SharedLLDF.steps (moved 2026-11-01)
  const typeOf = (p, j) => (j === 0 || j === p.Nb - 1) ? 'ext' : 'int';
  const spacingOf = (p, j) => j === 0 ? p.spacings[0] : j === p.Nb - 1 ? p.spacings[p.spacings.length - 1] : (p.spacings[j - 1] + p.spacings[j]) / 2;

  /* momentSkew(rg, skews): the region's skews for Tables 4.6.2.2.2e-1 / 4.6.2.2.3c-1 (deg, signed). Moment: the smaller skew of the
     region's support lines (GirderDetail), none (4.6.2.2.2e, engineer's decisions 2026-10-29) for a span whose two support lines
     differ by more than 10° (SharedLLDF.momentSkewNoReduction) and for a pier region if either adjacent span's two support lines do
     (SharedLLDF.momentSkewNoReductionPier; skews: every support line of the bridge); shear: the larger. The tables' θ is |θ| (the sign
     only gives the direction; SB2-O23, engineer's decision 2026-10-29, as lldf.html and GirderDetail DFL6); the 10° rule compares the
     signed skews (the angle between the two support lines). */
  function momentSkew(rg, skews) {
    const skA = rg.skA, skB = rg.skB, thMin = Math.min(Math.abs(skA), Math.abs(skB)), thMax = Math.max(Math.abs(skA), Math.abs(skB)), K = Array.isArray(skews) ? skews.map(v => +v || 0) : null;
    let noRed, dTh;
    if (rg.kind === 'sup' && K && K.length > rg.i) { const pv = rg.i > 0 ? K[rg.i - 1] : null, nx = rg.i + 1 < K.length ? K[rg.i + 1] : null, pr = K[rg.i];
      noRed = SL().momentSkewNoReductionPier(pv, pr, nx); dTh = Math.max(pv != null ? Math.abs(pr - pv) : 0, nx != null ? Math.abs(nx - pr) : 0); }
    else { noRed = SL().momentSkewNoReduction(skA, skB); dTh = Math.abs(skA - skB); }
    return { thMin, noRed, dTh, thM: noRed ? 0 : thMin, thV: thMax };
  }
  /* skew(p, geo, Kg): SharedLLDF.skewFactors (beam-slab rows: moment reduction 30° ≤ θ ≤ 60° (θ > 60°: 60°), shear correction).
     p.thM, p.thV from momentSkew. Returns SharedLLDF's object plus thM, thV, tanM, noRed, dTh, thMin. */
  function skew(p, geo, Kg) {
    const s = SL().skewFactors(lp(p), geo, Kg);
    return { ...s, thM: p.thM, thV: p.thV, tanM: s.tan || 0, tanV: s.tanV || 0, noRed: !!p.noRed, dTh: p.dTh || 0, thMin: p.thMin != null ? p.thMin : p.thM };
  }
  const skewSteps = (w, p, sk, Kg) => SS().skew(w, p, sk, Kg);
  /* emp(Kg, L, ts, S, simple): the interior-girder equations (SharedLLDF.empiricalInterior). Moment, Table 4.6.2.2.2b-1; shear,
     Table 4.6.2.2.3a-1. */
  function emp(Kg, L, ts, S, simple) { return SL().empiricalInterior(Kg, L, ts, S, simple); }

  /* lever rule (SharedLLDF leverContribution, leverConfig, leverAll, leverMulti): deck hinged over the girders; a train of N trucks
     (6 ft between wheel lines, gaps ≥ 4 ft between trucks, 3.6.1.3.1), outer wheels ≥ 2 ft from the traffic faces, moved on a
     0.25 ft grid and to the exact positions where a wheel is over a girder line (the kinks of R(s)) and the end of travel.
     Each result also carries c: the influence ordinate of every wheel line at the governing position (for the worked steps). */
  const leverC = (pos, Nb, j, uw) => SL().leverContribution(pos, Nb, j, uw);
  const withC = (p, geo, j, L) => SS().withC(p, geo, j, L);
  function lever(p, geo, j, N) { const q = lp(p); return withC(q, geo, j, SL().leverConfig(q, geo, j, N)); }
  function leverAll(p, geo, j) { const q = lp(p), r = SL().leverAll(q, geo, j), cfgs = r.cfgs.map(c => withC(q, geo, j, c)); return { cfgs, gov: r.gov ? cfgs[r.cfgs.indexOf(r.gov)] : null }; }
  function leverMulti(p, geo, j) { const q = lp(p); return withC(q, geo, j, SL().leverMulti(q, geo, j)); }
  /* rigid cross-section, Eq. C4.6.2.2.2d-1: R = N_L/N_b + X_ext Σe / Σx², g = m R (SharedLLDF.rigidMethod) */
  function rigid(p, geo, side) { return SL().rigidMethod(lp(p), geo, side); }

  /* member(p, geo, Kg, sk, j): the factors of girder j (0-based): SharedLLDF.memberDF (lldf.html memberDF, type (a)), mapped to
     { j, label, type, S, emp, alt, r: { mom1, mom2, shr1, shr2 }, gM, gV, fatM, fatV, method, … }. Interior: equations (S > 16 ft:
     lever rule; N_b = 3: moment the lesser of the equation and the lever rule, shear the lever rule; multi-lane lever rule = the
     governing of 2 … N_L trucks). Exterior: one lane lever rule; two or more lanes e × interior (d_e ≥ −1.0 ft), not less than the
     rigid cross-section value. Skew factors on every value. Fatigue: one-lane value / 1.2; exterior one-lane value = max(lever
     rule, rigid cross-section with one lane) (4.6.2.2.2d). sk: skew() (with scfV = 1 for the shear-skew option). */
  function member(p, geo, Kg, sk, j, w) { return SS().member(lp(p), geo, Kg, sk, j, w); }   // SharedLLDF.steps.member: memberDF mapped, and its steps

  /* Kg(s, n, hP, ts): longitudinal stiffness parameter, Eq. 4.6.2.2.1-1: K_g = n(I + A e_g²), e_g = (d − ȳ) + haunch + t_s/2
     (GirderDetail KgOf). s: steel section { A, yb, I, d } (SBDSections steel core); hP the haunch in the composite properties
     (0 under the owner rule OWN8). */
  function Kg(s, n, hP, ts) { const eg = (s.d - s.yb) + hP + ts / 2; return { eg, Kg: n * (s.I + s.A * eg * eg) }; }
  const steelOf = sec => window.SBDSections.steelCore(sec);

  /* compute(input): every region (span and pier) and every girder.
     input: { Nb, spacings [ft], OL, OR, rL, rR (ft), ts (structural slab, in), haunchP (haunch in the composite properties, in),
              n (modular ratio), gap (ft, ≥ 4), kg: 'max' | 'avg' | 'simple', skewV: 'all' | 'ext', skewVx: 'whole' | 'taper' (optional; absent: 'whole'), extMin: 'yes' | 'no',
              skews (deg, every support line, for the pier rule of 4.6.2.2.2e), pedJ (optional, PEDM 2026-11-26: [bool per girder], true = the
              pedestrian load acts on the girder with the vehicles and counts as a loaded lane for m in the lever rule and the rigid cross-section;
              set only by the RIDOT two-case check, engine/loads.js cases), regions: [{ id, i, kind: 'span' | 'sup', label, L (ft), skA, skB (support skews, deg), sec: plates { D, tw, topB, topT, botB, botT },
                          segs: [{ L, sec }] (the plate pieces of the region, for kg 'avg') }] }
     Returns { geo, regions: [{ …region, s, eg, Kg, KgAvg, pp, geo, sk, members, lever, mD, gDef, steps }], steps (geometry) }. */
  function compute(q) {
    const base = { Nb: q.Nb, spacings: q.spacings, OL: q.OL, OR: q.OR, rL: q.rL, rR: q.rR, fL: q.fL, fR: q.fR, ts: q.ts, gap: q.gap, simple: q.kg === 'simple' };
    const KgOf = s => Kg(s, q.n, q.haunchP, q.ts);
    const regions = q.regions.map(rg => {
      const s = steelOf(rg.sec), k0 = KgOf(s), eg = k0.eg; let Kgv = k0.Kg, KgAvg = null;
      if (rg.segs && rg.segs.length) { const Lt = sum(rg.segs.map(x => x.L)); KgAvg = { parts: rg.segs.map(x => ({ L: x.L, sec: x.sec, Kg: KgOf(steelOf(x.sec)).Kg })), Lt }; KgAvg.Kg = sum(KgAvg.parts.map(x => x.L * x.Kg)) / Lt; if (q.kg === 'avg') Kgv = KgAvg.Kg; }
      const ms = momentSkew(rg, q.skews), pp = { ...base, L: rg.L, skewM: ms.thMin, skewV: ms.thV, ...ms }, geo = geometry(pp), sk = skew(pp, geo, Kgv);   // ms: 4.6.2.2.2e per span / pier
      const w = St().work('df.' + rg.id);
      w.add({ id: 'eg', label: `${rg.label}: distance between the centers of gravity of the girder and the deck`, sym: 'e_{g}', eq: '(d - \\bar{y}) + h + \\frac{t_{s}}{2}', sub: `(${n3(s.d)} - ${n3(s.yb)}) + ${n2(q.haunchP)} + \\frac{${n2(q.ts)}}{2}`, value: eg, unit: 'in', d: 3, ref: `${ED} Art. 4.6.2.2.1`, note: q.haunchNote || '' });
      w.add({ id: 'Kg0', label: `${rg.label}: longitudinal stiffness parameter at the region's section`, sym: 'K_{g}', eq: 'n(I + Ae_{g}^{2})', sub: `${n3(q.n)}(${g0(s.I)} + ${n2(s.A)}(${n3(eg)})^{2})`, value: k0.Kg, unit: 'in^{4}', d: 0, ref: `${ED} Eq. 4.6.2.2.1-1` });
      if (KgAvg) w.add({ id: 'KgAvg', label: `${rg.label}: length-weighted K_g of the plate pieces`, sym: 'K_{g,avg}', eq: '\\frac{\\sum L_{i}K_{g,i}}{\\sum L_{i}}', sub: `\\frac{${KgAvg.parts.map(x => `${n2(x.L)}(${g0(x.Kg)})`).join(' + ')}}{${n2(KgAvg.Lt)}}`, value: KgAvg.Kg, unit: 'in^{4}', d: 0, ref: `${ED} Art. 4.6.2.2.1` });
      w.add({ id: 'Kg', label: `${rg.label}: K_g used`, sym: 'K_{g}', eq: q.kg === 'avg' && KgAvg ? 'K_{g,avg}' : 'K_{g}', sub: '', value: Kgv, unit: 'in^{4}', d: 0, note: q.kg === 'simple' ? 'Simplified K_g terms of Table 4.6.2.2.1-3 used in the equations.' : '' });
      const rMs = pp.spacings.map((_, j) => j).concat(q.Nb - 1).map(j => SL().memberSkew(lp(pp), geo, Kgv, sk, j).scfM);   // SHLL-A: r_M per girder (its own S)
      skewSteps(w, { ...pp, geoSavg: geo.Savg, pier: rg.kind === 'sup', ...(rMs.some(v => v !== sk.scfM) ? { rMs } : {}) }, sk, Kgv);
      const ppOf = j => (q.pedJ && q.pedJ[j] ? { ...pp, pedLane: true } : pp);   // PEDM
      const members = []; for (let j = 0; j < q.Nb; j++) { const mw = St().work(`df.${rg.id}.G${j + 1}`);
        const skj = q.skewV === 'ext' && typeOf(pp, j) === 'int' ? { ...sk, scfV: 1 } : sk;
        members.push(member(ppOf(j), geo, Kgv, skj, j, mw)); members[j].steps = mw.steps;
        members[j].rV = skj.scfV; members[j].rVg = skj.scfV; }   // N3 (2026-11-23): the shear skew correction r_V contained in fatV (rV) and in gV (rVg), for the taper along the girder (engine/analysis.js)
      if (q.extMin === 'yes') { const ints = members.filter(m => m.type === 'int'); if (ints.length) { const iM = Math.max(...ints.map(m => m.gM)), iV = Math.max(...ints.map(m => m.gV));
        members.filter(m => m.type === 'ext').forEach(m => { ownOf(m, iM, iV); if (iM > m.gM) { m.gM = iM; m.policyM = true; } if (iV > m.gV) { m.gV = iV; m.policyV = true; m.rVg = ints.find(t => t.gV === iV).rV; } if (m.policyM || m.policyV) { m.method += ', raised to interior (policy)';
          m.steps.push(St().step({ id: `df.${rg.id}.G${m.j + 1}.policy`, label: `${m.label}: exterior factors not less than the interior (owner / engineer policy)`, sym: 'g_{M}, g_{V}', eq: '\\max(g_{ext}, g_{int})', sub: '', value: `${n4(m.gM)}, ${n4(m.gV)}`, unit: '', d: 4, note: ownNote(m) })); } }); } }
      const lev = members.map((m, j) => leverAll(ppOf(j), geo, j)), mD = MPF(geo.NL), gDef = geo.NL * mD / q.Nb;
      w.add({ id: 'gDef', label: `${rg.label}: deflection distribution factor (all lanes loaded, all girders equal)`, sym: 'g_{\\Delta}', eq: '\\frac{N_{L}m}{N_{b}}', sub: `\\frac{${geo.NL}(${n2(mD)})}{${q.Nb}}`, value: gDef, unit: '', d: 4, ref: `${ED} Art. 2.5.2.6.2` });
      // N3 (2026-11-23, engineer's decision): the extent of the shear skew correction along the girder. 'taper' (q.skewVx): the correction is
      // full at each support of the span and decreases linearly to 1.0 at mid-span (4.6.2.2.3c: "may be decreased linearly to a value of 1.0
      // at mid-span, regardless of end condition"); 'whole' / absent: r_V over the whole span, as before (no step, nothing changed).
      if (q.skewVx === 'taper' && rg.kind === 'span' && sk.scfV > 1) { const rx = t => 1 + (sk.scfV - 1) * (1 - t);
        w.add({ id: 'rVx', label: `${rg.label}: shear skew correction along the girder: full at each support, 1.0 at mid-span (shown at the quarter point, x = L/4)`, sym: 'r_{V}(x)', eq: '1 + (r_{V} - 1)\\left(1 - \\frac{x}{L/2}\\right)',
          sub: `1 + (${n4(sk.scfV)} - 1)\\left(1 - \\frac{${n2(rg.L / 4)}}{${n2(rg.L)}/2}\\right)`, value: rx(0.5), unit: '', d: 4, ref: `${ED} Art. 4.6.2.2.3c`,
          note: `x: the distance from the nearer support of the span. At the support r_V(0) = ${n4(rx(0))}, at the quarter point ${n4(rx(0.5))}, at mid-span ${n4(rx(1))}. The article applies the correction between the support at the obtuse corner and mid-span and permits decreasing it linearly to 1.0 at mid-span, whatever the end condition. Here it is taken full at both supports of every span (the obtuse corner is at one end for one exterior girder and at the other end for the other), so the support values and the reactions are unchanged. The shear at a station uses g_V r_V(x)/r_V (Analysis tab, steps gVx).${q.skewV === 'ext' ? ' Exterior girders only (the option above): the interior girders have r_V = 1.0.' : ''}` }); }
      return { ...rg, s, eg, Kg: Kgv, KgAvg, pp, geo, sk, members, lever: lev, mD, gDef, steps: w.steps };
    });
    const geo0 = regions.length ? regions[0].geo : geometry({ ...base, L: 1, skewM: 0, skewV: 0 });
    return { regions, geo: geo0, steps: geometrySteps(base, geo0) };
  }

  /* EXTOWN (engineer 2026-12-21; display only): the setting "Exterior not less than interior" replaces an exterior girder's factor by the interior
     one, so the table showed the interior value without saying so. ownOf(m, iM, iV, how): called before the raise: m.own = { M, V }, for each
     factor that will be raised { g: the girder's own factor (with the skew correction), how: what governs it }; how: given for MassDOT Case I.
     ownText(m, k): the note beside g_M ('M') or g_V ('V'), '' when not raised. ownNote(m): the note of the policy step (tab and report). */
  function ownHow(m, k) {
    const a = k === 'M' ? m.r.mom1 : m.r.shr1, b = k === 'M' ? m.r.mom2 : m.r.shr2, e = k === 'M' ? m.mE : m.vE;
    return a >= b ? 'lever rule, one lane' : m.nl1 || m.rig.g > e ? 'rigid cross-section' : !m.alt ? 'e-factor' : k === 'M' && !/S > 16/.test(m.alt.why) ? 'N_b = 3: lesser of e-factor and lever rule' : 'lever rule, two or more lanes';
  }
  function ownOf(m, iM, iV, how) {
    const o = {}; if (iM > m.gM) o.M = { g: m.gM, how: how || ownHow(m, 'M') }; if (iV > m.gV) o.V = { g: m.gV, how: how || ownHow(m, 'V') };
    if (o.M || o.V) m.own = o;
  }
  const ownText = (m, k) => (m.own && m.own[k] ? `raised to interior; own value ${n4(m.own[k].g)} (${m.own[k].how})` : '');
  const ownNote = m => `${['M', 'V'].filter(k => m.own && m.own[k]).map(k => `g_${k} = ${n4(k === 'M' ? m.gM : m.gV)} is the interior girder's factor: ${m.label}'s own g_${k} = ${n4(m.own[k].g)} (${m.own[k].how}) is smaller and is raised to it.`).join(' ')} From the setting "Exterior not less than interior" = Yes (Loads & LLDF inputs), an owner or engineer policy. AASHTO LRFD 10th Ed. Art. 2.5.2.7.1 is a requirement on the exterior girder's load-carrying capacity (checked on the Flexure tab), not on its distribution factors.`;

  /* MDSW (engineer's decision 2026-12-15; CLAUDE.md §4): MassDOT LRFD Bridge Manual Part I 3.5.3.11 Case I, exterior sidewalk beam, the same
     method as lldf.html (LLMD I6, its anchor "LLMD (2026-12-01, I6)"): the HL-93 live load to the beam by the lever rule or the pile-cap
     (rigid cross-section) analogy ONLY, with the multiple presence factor, not the 4.6.2.2.2d approximate e-factor; the lanes from the traffic
     face (the sidewalk curb face: the wheels 2 ft from it). With a pedestrian load on that sidewalk it counts as one loaded lane for m
     (3.5.3.7: m of N + 1). g = max(m·R) over the lever-rule configurations (1 … N_L trucks) and the rigid-method trials (1 … N_L lanes),
     times the region's skew corrections; it REPLACES the beam's g_M and g_V. The fatigue factors and g_Δ are not changed.
     caseI(rg, j, ped): the trials of girder j (0 or N_b − 1) in region rg (a compute() region). Returns { side, ped, lv, rg, rig, best }. */
  function caseI(rg, j, ped) {
    const q = lp(rg.pp), geo = rg.geo, k = ped ? 1 : 0, side = j === 0 ? 'L' : 'R';
    const lv = SL().leverAll(q, geo, j).cfgs.map(c => ({ N: c.N, R: c.R, m: MPF(c.N + k), g: MPF(c.N + k) * c.R }));
    const rig = SL().rigidMethod(q, geo, side), rt = rig.trials.map(t => ({ n: t.n, sumE: t.sumE, R: t.R, m: MPF(t.n + k), g: MPF(t.n + k) * t.R }));
    const best = lv.concat(rt).reduce((x, y) => (!x || y.g > x.g ? y : x), null);
    return { side, ped, lv, rg: rt, rig, best };
  }
  /* applyCaseI(DF, cls, pedSide, extMin): on every region, the exterior girders (j = 0, N_b − 1) classed 'ext-sw' (engine/loads.js dead(),
     MassDOT Fig. 3.5.3-1, with the Class overrides) take the Case I factors; pedSide { L, R }: a pedestrian load on that sidewalk. Then the
     exterior "not less than interior" policy (extMin 'yes') is applied again, as for every exterior girder. Adds the worked steps
     df.<region>.G<j>.md1.* to the girder's steps. Changes DF in place; returns the list of girders changed ([] = none). */
  function applyCaseI(DF, cls, pedSide, extMin) {
    const done = [];
    DF.regions.forEach(rg => { const Nb = rg.members.length, ints = rg.members.filter(m => m.type === 'int');
      [0, Nb - 1].filter((j, i, a) => a.indexOf(j) === i && cls[j] === 'ext-sw').forEach(j => {
        const m = rg.members[j], c = caseI(rg, j, !!pedSide[j === 0 ? 'L' : 'R']); if (!c.best) return;
        m.steps = m.steps.filter(t => t.id !== `df.${rg.id}.G${j + 1}.policy`);   // the policy step of the replaced factors (applied again below)
        const before = { gM: m.gM, gV: m.gV, method: m.method }, rM = (m.sk || rg.sk).scfM, rV = rg.sk.scfV, id = `df.${rg.id}.G${j + 1}.md1`, ped = c.ped ? ' and the pedestrian load as one more loaded lane (3.5.3.7)' : '', ref = 'MassDOT LRFD Bridge Manual Part I 3.5.3.11 (Case I), 3.5.3.7';
        c.lv.forEach(t => m.steps.push(St().step({ id: `${id}.L${t.N}`, label: `${m.label}: MassDOT Case I, lever rule, ${t.N} truck${t.N > 1 ? 's' : ''}${ped}`, sym: 'mR', eq: 'm\\,R_{lever}', sub: `${n2(t.m)}(${n4(t.R)})`, value: t.g, unit: '', d: 4, ref,
          note: `R: the lever-rule reaction of the girder (deck hinged over the interior girders), the wheels at least 2 ft from the traffic face. m for ${t.N + (c.ped ? 1 : 0)} loaded lane${t.N + (c.ped ? 1 : 0) > 1 ? 's' : ''} (${ED} Table 3.6.1.1.2-1).` })));
        c.rg.forEach(t => m.steps.push(St().step({ id: `${id}.R${t.n}`, label: `${m.label}: MassDOT Case I, pile cap (rigid cross-section), ${t.n} lane${t.n > 1 ? 's' : ''}${ped}`, sym: 'mR', eq: 'm\\left(\\frac{N_{L}}{N_{b}} + \\frac{X_{ext}\\sum e}{\\sum x^{2}}\\right)',
          sub: `${n2(t.m)}\\left(\\frac{${t.n}}{${Nb}} + \\frac{${n3(c.rig.Xext)}(${n3(t.sumE)})}{${n2(c.rig.sumX2)}}\\right)`, value: t.g, unit: '', d: 4, ref: `${ref}; ${ED} Eq. C4.6.2.2.2d-1` })));
        const g = c.best.g, how = c.best.N ? `lever rule, ${c.best.N} truck${c.best.N > 1 ? 's' : ''}` : `pile cap, ${c.best.n} lane${c.best.n > 1 ? 's' : ''}`;
        m.gM = g * rM; m.gV = g * rV; m.rVg = rV; m.policyM = false; m.policyV = false; delete m.own;
        m.method = `MassDOT 3.5.3.11 Case I (${how}${c.ped ? ' + PL' : ''})`; m.mdCaseI = { ...c, before };
        m.steps.push(St().step({ id: `${id}.g`, label: `${m.label}: MassDOT 3.5.3.11 Case I distribution factors (exterior sidewalk beam): the largest m·R, with the skew corrections`, sym: 'g_{M},\\ g_{V}', eq: '\\max(mR)\\,r_{M},\\ \\max(mR)\\,r_{V}',
          sub: `${n4(g)}(${n4(rM)}),\\ ${n4(g)}(${n4(rV)})`, value: `${n4(m.gM)}, ${n4(m.gV)}`, unit: '', d: 4, ref,
          note: `Exterior sidewalk beam (Class column, Loads & LLDF tab), owner MassDOT: the HL-93 live load to this beam by the lever rule or the pile-cap analogy only, with the multiple presence factor, not the approximate e-factor (MassDOT 3.5.3.11 Case I, paraphrased); the lanes start from the sidewalk curb face, the wheels 2 ft from it.${c.ped ? ' The pedestrian load on this sidewalk counts as one loaded lane for m (3.5.3.7).' : ''} Governs: ${how}. These replace the AASHTO 4.6.2.2.2d values (g_M = ${n4(before.gM)}, g_V = ${n4(before.gV)}). The fatigue factors (one truck, lever rule or rigid method already) and the deflection factor are not changed.` }));
        // the design-factor steps g_M, g_V (topic "Distribution factors used", linked from the tables): now the Case I values, the AASHTO value in the note
        ['M', 'V'].forEach(k => { const i = m.steps.findIndex(t => t.id === `df.${rg.id}.G${j + 1}.g${k}`), r = k === 'M' ? rM : rV, v = k === 'M' ? m.gM : m.gV, old = m.steps[i]; if (i < 0) return;
          m.steps[i] = St().step({ id: old.id, label: `${m.label}: ${k === 'M' ? 'moment' : 'shear'} distribution factor used, MassDOT 3.5.3.11 Case I (exterior sidewalk beam)`, sym: `g_{${k}}`, eq: `\\max(mR)\\,r_{${k}}`, sub: `${n4(g)}(${n4(r)})`, value: v, unit: '', d: 4, ref,
            note: `Governs: ${how}${c.ped ? ', the pedestrian load as one more lane for m' : ''} (step ${id}.g, the trials above it). Replaces the AASHTO 4.6.2.2 value ${n4(k === 'M' ? before.gM : before.gV)} (${before.method}).` }); });
        if (extMin === 'yes' && ints.length) { const iM = Math.max(...ints.map(t => t.gM)), iV = Math.max(...ints.map(t => t.gV));
          ownOf(m, iM, iV, `MassDOT 3.5.3.11 Case I, ${how}`);
          if (iM > m.gM) { m.gM = iM; m.policyM = true; } if (iV > m.gV) { m.gV = iV; m.policyV = true; m.rVg = ints.find(t => t.gV === iV).rV; }
          if (m.policyM || m.policyV) { m.method += ', raised to interior (policy)';
            m.steps.push(St().step({ id: `${id}.policy`, label: `${m.label}: Case I factors not less than the interior (owner / engineer policy)`, sym: 'g_{M}, g_{V}', eq: '\\max(g_{ext}, g_{int})', sub: '', value: `${n4(m.gM)}, ${n4(m.gV)}`, unit: '', d: 4, note: ownNote(m) })); } }
        done.push({ region: rg.id, j }); }); });
    return done;
  }

  /* MDSW2 (engineer's decision 2026-12-15; CLAUDE.md §4): MassDOT LRFD Bridge Manual Part I 3.5.3.11 Case II, the sidewalk beams, the same
     arithmetic as lldf.html (LLMD I6, "Case II: the truck 2 ft from the barrier face"): one HL-93 design truck, its outer wheel line 2 ft from
     the barrier (or railing) face of that deck edge as if the sidewalk were not there (resultant 2 + 3 = 5 ft from the face), no other lane, no
     IM, no pedestrian load; the pile-cap (rigid cross-section) share R = 1/N_b + x_i e/Σx², m = 1.20: g_II = 1.20 R. Strength II. No skew
     correction (as lldf.html). caseII(geo, cls, OL, fL, fR): the beams classed 'ext-sw' or 'int-sw' (engine/loads.js dead(), Fig. 3.5.3-1,
     the Class overrides included) on each side (left half: the left face). geo: SharedLLDF.geometry (pos from the left exterior girder; xc,
     xrel, Σx², W_deck); fL, fR: deck edge to the barrier face (ft). Returns { rows: [{ j, side, f, xT, e, xi, R, g }], steps } or null. */
  function caseII(geo, cls, OL, fL, fR) {
    const Nb = geo.pos.length, rows = [], w = St().work('md2'), ref = 'MassDOT LRFD Bridge Manual Part I 3.5.3.11 (Case II)';
    ['L', 'R'].forEach(sd => { const beams = cls.map((c, i) => i).filter(i => (cls[i] === 'ext-sw' || cls[i] === 'int-sw') && ((sd === 'L') === (i < Nb / 2)));
      if (!beams.length) return; const f = sd === 'L' ? fL : fR, xT = (sd === 'L' ? f + 5 : geo.Wdeck - f - 5) - OL, e = xT - geo.xc;
      beams.forEach(i => { const xi = geo.xrel[i], R = 1 / Nb + xi * e / geo.sumX2, G = `G${i + 1}`;
        rows.push({ j: i, side: sd, f, xT, e, xi, R, g: 1.2 * R });
        w.add({ id: `${G}.e`, label: `Case II, ${G}: eccentricity of the truck about the girder group (one truck 2 ft from the ${sd === 'L' ? 'left' : 'right'} barrier face, its resultant 2 + 3 = 5 ft from the face, the sidewalk ignored)`, sym: 'e', eq: 'x_{truck} - \\bar{x}',
          sub: `(${sd === 'L' ? `${n3(f)} + 5` : `${n3(geo.Wdeck)} - ${n3(f)} - 5`} - ${n3(OL)}) - ${n3(geo.xc)}`, value: e, unit: 'ft', d: 3, ref, note: `x from the left exterior girder; the barrier face ${n3(f)} ft from the ${sd === 'L' ? 'left' : 'right'} deck edge (Cross-section tab), the left overhang ${n3(OL)} ft.` });
        w.add({ id: `${G}.R`, label: `Case II, ${G}: pile-cap (rigid cross-section) share of one truck`, sym: 'R', eq: '\\frac{1}{N_{b}} + \\frac{x_{i}e}{\\sum x^{2}}', sub: `\\frac{1}{${Nb}} + \\frac{(${n3(xi)})(${n3(e)})}{${n2(geo.sumX2)}}`, value: R, unit: '', d: 4, ref: `${ref}; ${ED} Eq. C4.6.2.2.2d-1` });
        w.add({ id: `${G}.g`, label: `Case II, ${G}: Strength II distribution factor (one lane, m = 1.20)`, sym: 'g_{II}', eq: '1.20R', sub: `1.20(${n4(R)})`, value: 1.2 * R, unit: '', d: 4, ref,
          note: 'Applied to one HL-93 design truck without IM, no lane load, no pedestrian load (MassDOT 3.5.3.11 Case II, paraphrased), for moment and shear (no skew correction); Strength II, γ_LL = 1.35 (AASHTO LRFD 10th Ed. Table 3.4.1-1). Checked on the Flexure and Shear & stiffeners tabs (card "MassDOT 3.5.3.11 Case II").' }); }); });
    return rows.length ? { rows, steps: w.steps } : null;
  }

  /* range checks (GirderDetail check DF1): [{ region, key, value, lo, hi, ok }] */
  function ranges(R, ts, Nb) {
    const out = [];
    R.regions.forEach(rg => { const g = rg.geo, v = { S: g.Savg, L: rg.L, ts, Nb, Kg: rg.Kg };
      Object.entries(RANGE).forEach(([k, [lo, hi, u, nm]]) => { const x = v[k]; out.push({ region: rg.label, key: k, name: nm, unit: u, value: x, lo, hi, ok: x >= lo - 1e-9 && x <= hi + 1e-9 }); });
      [['left', g.deL], ['right', g.deR]].forEach(([sd, de]) => out.push({ region: rg.label, key: 'de', name: `d_e ${sd}`, unit: 'ft', value: de, lo: -1.0, hi: 5.5, ok: de >= -1.0 - 1e-9 && de <= 5.5 + 1e-9 })); });
    return out;
  }

  /* regions(spans, cont, skews, segments, x): the span and pier regions of GirderDetail's bridge hand-off (Preliminary sizing
     bridgeDef): span i from support i to i + 1, its section at station x[i] (default mid-span; GirderDetail: the station of the
     largest positive moment of Preliminary sizing's analysis), its plate pieces between the supports; pier i (continuous only):
     L the average of the adjacent spans, its section at the support − 0.01 ft, its pieces from 0.2 of each adjacent span.
     segments: [{ x0, x1, D, tw, topB, topT, botB, botT }] (ft from the left end, in). */
  function regions(spans, cont, skews, segments, xs) {
    const sup = [0]; spans.forEach(L => sup.push(sup[sup.length - 1] + L));
    const secAt = x => { const s = segments.find(q => x >= q.x0 - 1e-9 && x <= q.x1 + 1e-9) || segments[segments.length - 1]; return { D: s.D, tw: s.tw, topB: s.topB, topT: s.topT, botB: s.botB, botT: s.botT }; };
    const segs = (a0, a1) => { const br = new Set([a0, a1]); segments.forEach(r => [r.x0, r.x1].forEach(v => { if (v > a0 + 1e-6 && v < a1 - 1e-6) br.add(v); }));
      const pts = [...br].sort((a, b) => a - b), out = []; for (let k = 0; k < pts.length - 1; k++) { const L = pts[k + 1] - pts[k]; if (L > 1e-6) out.push({ L: +L.toFixed(3), sec: secAt((pts[k] + pts[k + 1]) / 2) }); } return out; };
    const out = [], nSp = spans.length, sk = i => +(skews && skews[i]) || 0;
    for (let i = 0; i < nSp; i++) { const x0 = sup[i], x1 = sup[i + 1], x = xs && isFinite(xs[i]) ? xs[i] : (x0 + x1) / 2;
      out.push({ id: 's' + i, kind: 'span', i, label: `Span ${i + 1}`, L: +(x1 - x0).toFixed(3), x: +x.toFixed(2), sec: secAt(x), segs: segs(x0, x1), skA: sk(i), skB: sk(i + 1) }); }
    if (cont) for (let i = 1; i < nSp; i++) { const x = sup[i];
      out.push({ id: 'p' + i, kind: 'sup', i, label: `Pier ${i}`, L: +SL().useL(sup.slice(1).map((v, m) => v - sup[m]), 'M-', i).toFixed(3), x: +x.toFixed(2), sec: secAt(x - 0.01), segs: segs(x - 0.2 * (sup[i] - sup[i - 1]), x + 0.2 * (sup[i + 1] - sup[i])), skA: sk(i), skB: sk(i) }); }
    return out;
  }

  window.SBDLldf = { MPF, RANGE, SIMPLE, geometry, typeOf, spacingOf, momentSkew, skew, emp, leverC, lever, leverAll, leverMulti, rigid, member, Kg, compute, caseI, applyCaseI, caseII, ranges, regions, ownText };   // MDSW: caseI, applyCaseI; MDSW2: caseII
})();
