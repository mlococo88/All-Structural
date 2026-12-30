/* apps/steel-bridge/ui/handoffs.js — cross-tool hand-offs of the new app (window.SBDHandoffs, window.SBDHandoffUI). HANDOFF.md, channels
   under bridgeSuite.v1. (ui/bridgexfer.js, BridgeXfer v1, loaded first). Keys and payload formats are GirderDetail's, unchanged (CLAUDE.md §5):

   1. projectMeta (HANDOFF.md §4.1, schema bridge-project-meta): "Use shared project info" / "Share project info", as GirderDetail's
      `Shared project info` script (anchor `/* Shared project info (HANDOFF.md §4.1`). Fields: projectName → Project name, jobNo → Number,
      client → Client name, preparedBy → Designer, checkedBy → Checker, date → Date (text here, so any date text is taken); bridgeId and
      location: no such field here (sent blank, as GirderDetail sends the fields it does not have).
   2. lldf (HANDOFF.md §4.3, schema bridge-lldf-factors, receiver id 'steelbridge'): "Pull from LL & DL" for the girder selected on the
      Girders & plates tab, a port of GirderDetail gdLldfPlan / gdLldfDialog / gdLldfApply (anchor `const GD_LLDF =`): the same checks
      (units lanes per girder; span count refused; span lengths, girder count, cross-section type and skew warned; perFootStrip refused),
      the same choice (lldf's interior/exterior envelope for this girder's cross-section line, or lldf's beam with the same number), the
      same mapping (governingBySpan[i] to span i when complete, else governing to every span; governingNeg.gM to every pier). GirderDetail
      writes the factors into its manual inputs (sa.dfm, sa.dfSrc = 'manual'); here they go to the new optional field girders[i].dfPull
      { spans: [{ gM, gV, fatM, fatV }], piers: [{ gM }], source }, which engine/analysis.js dfOf lays over this girder's factors field by
      field (a field the payload lacks keeps its factor). "Stop using" removes it.
   3. superReactions (HANDOFF.md §4.4, schema bridge-super-reactions): "Send reactions to Substructure Loading" and "Export hand-off (JSON)",
      a port of GirderDetail gdSrPayload (anchor `const GD_SR =`): this app's analysis (engine/analysis.js analyzeGirder) for every girder
      G1…Gn of the cross-section, the unfactored DC1, DC2, DW (and the MassDOT UT, UF) reactions per support, allGirders:true, ownerRules,
      utilities, and the notes (LL+IM and pedestrian reactions, owner rules); also the copy bridgeSuite.v1.superReactions.by.girderdetail
      (the slot GirderDetail writes; this app replaces GirderDetail). A cross-section girder with no plate girder of its own takes the plates
      of the first plate girder of the same position (exterior: G1 and Gn), with its own loads and factors (girders[i].line = that girder).
      Since 2026-11-09 (GXF) also the per-project copy bridgeSuite.v1.superReactions.by.steelbridge.<project id> and its GitHub upload
      (shared/handoff-store.js, HANDOFF.md §5.1).
      SB-2 PR 4 (2026-11-13, girder types): once lines are assigned, each line is the girder type assigned to it, worked on that line
      (SBDModel.atLine: its own loads and factors), as the Summary checks it; lines() names them. The payload format is unchanged.
   4. superGeometry (HANDOFF.md §4.14, schema bridge-super-geometry; added 2026-11-09, GXF): sgPayload, the bridge geometry from the inputs
      (spans, skews, joints, girder layout, deck edges, deck, girder section) for Bridge Substructure Loading. One "Send to Substructure
      Loading" button with the Geometry and Reactions boxes (both ticked by default) and "Export hand-off (JSON)"; click only. Keys: the
      channel key, superGeometry.by.steelbridge and the per-project copy superGeometry.by.steelbridge.<project id> (§5.1).
   5. SHO (2026-11-23; engineer 2026-11-23: the PS Bridge app's hand-off stale banner here too, its decision HO-D2 of 2026-11-21): the
      hand-offs stay click only; when a channel's data changed since this project last sent or loaded it, a banner names the channel with
      a one-click Send / Load that runs the click action of this card (staleRefresh: #sbdHoBar above the output tabs' content, every tab,
      and the card's #hoStale). The check is engine/hostale.js (SBDHoStale) on shared/handoff-stale.js; the record of what this project
      last sent / loaded is the optional project field handoffs (engine/model.js header) and, for the LL & DL pull, dfPull.source (+ via).
      A project without the record shows no banner. Display only: no payload, key or computed value changes.
   6. deckGeometry (HANDOFF.md §4.18, schema bridge-deck-geometry, receiver id 'steelbridge'; added 2026-12-09, DKG): "Pull from Bridge
      Geometry" / "Import hand-off (JSON)" / "Stop using": the deck geometry (top of deck grids per span) for the Export to Revit
      (engine/deckgeo.js check / record). The dialog lists the checks (span and girder counts refused; span length, spacing, overhang and
      deck differences listed) and Apply stores it in the new optional field P.deckGeo (no design input changes); the marker
      bridgeSuite.v1.deckGeometry.adopted.steelbridge is written.
   girderDemands (§4.9): GirderDetail → ST-Girder inside the old app; this app has both roles, so it neither sends nor pulls it (a hand-off
   file from GirderDetail still opens on the check tabs, engine/demandfile.js). Nothing is applied without the user's click and confirm. */
(function () {
  'use strict';
  const PRODUCER = 'Steel Bridge Design', FILE = 'apps/steel-bridge/index.html', RX = 'steelbridge';
  const LLDF = { ch: 'lldf', schema: 'bridge-lldf-factors', ver: 1 }, SR = { ch: 'superReactions', schema: 'bridge-super-reactions', id: 'girderdetail' };
  const BX = () => window.BridgeXfer, AN = () => window.SBDAnalysis, OW = () => window.SBDOwners;
  const isNum = v => typeof v === 'number' && isFinite(v);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f0 = v => isNum(+v) ? (+v).toFixed(0) : '—', f2 = v => isNum(+v) ? (+v).toFixed(2) : '—', f3 = v => isNum(+v) ? (+v).toFixed(3) : '—';
  const r3 = v => Math.round(v * 1000) / 1000;
  const when = t => { const d = new Date(t); return t && isFinite(d) ? d.toLocaleString() : 'time unknown'; };

  /* ---------- 1. projectMeta ---------- */
  const PM = { projectName: 'name', bridgeId: null, jobNo: 'number', client: 'owner', location: null, preparedBy: 'designer', checkedBy: 'checker', date: 'date' };
  const PM_LBL = { projectName: 'Project name', bridgeId: 'Bridge ID', jobNo: 'Job / project no.', client: 'Client', location: 'Location', preparedBy: 'Prepared by', checkedBy: 'Checked by', date: 'Date' };
  function pmFields(P) { const f = {}, pr = P.project || {}; for (const k in PM) f[k] = PM[k] ? String(pr[PM[k]] == null ? '' : pr[PM[k]]).trim() : ''; return f; }
  function pmPayload(P) { const f = pmFields(P); return { _schema: 'bridge-project-meta', project: { name: f.projectName, bridgeId: f.bridgeId }, fields: f }; }
  /* pmPlan(P, payload): the title-block fields the shared info would change: [{ k, path, old, nu }] (blank shared fields left unchanged) */
  function pmPlan(P, pl) {
    const f = (pl && pl.fields) || {}, pr = P.project || {}, todo = [];
    for (const k in PM) { if (!PM[k]) continue; const v = f[k] == null ? '' : String(f[k]).trim(); if (!v) continue; const old = String(pr[PM[k]] == null ? '' : pr[PM[k]]);
      if (v === old) continue; todo.push({ k, path: PM[k], old, nu: v }); }
    return todo;
  }

  /* ---------- 2. lldf pull ---------- */
  const ext0 = (j, nb) => j === 0 || j === nb - 1;
  const projOf = pl => { const p = pl && pl.project; return p && typeof p === 'object' ? String(p.name || '') : String(p || ''); };
  /* lldfPlan(P, gi, pl, basis): GirderDetail gdLldfPlan on this app's bridge (spans, xs.nb, xs.skews) and plate girder gi (its cross-section
     line j). Returns { err, warn, rows: [{ lbl, old, nu, keep }], unused, j, ext, tKey, basis, bySpan, basisLbl, pull } (pull: the dfPull) */
  function lldfPlan(P, gi, pl, basis) {
    const err = [], warn = [], rows = [], unused = [], g = P.girders[gi];
    const spans = (P.spans.lengths || []).map(Number), ns = spans.length, nb = P.xs ? Math.round(P.xs.nb) : 0, cont = P.spans.continuity !== 'simple' && ns > 1;
    if (!g) return { err: ['Select a plate girder first.'], warn, rows, unused };
    if (!(nb > 0) || !ns) return { err: ['Define the spans and the cross-section (number of girders) first; the factors are mapped onto them.'], warn, rows, unused };
    const j = AN().lineOf(P, g), ext = ext0(j, nb), tKey = ext ? 'exterior' : 'interior';
    if (pl.units && pl.units.df != null && !/lanes? per girder/i.test(String(pl.units.df))) err.push(`Unsupported distribution factor unit "${pl.units.df}". This tool takes lanes per girder.`);
    const ls = Array.isArray(pl.spans) ? pl.spans : [];
    if (!ls.length || !ls.every(v => isNum(v) && v > 0)) err.push('The hand-off has no valid span lengths (positive numbers, ft).');
    else if (ls.length !== ns) err.push(`Span count differs: LL & DL has ${ls.length} span${ls.length > 1 ? 's' : ''}, this bridge has ${ns}. Pull factors only for the same bridge.`);
    else if (ls.some((L, i) => Math.abs(L - spans[i]) > 0.5)) warn.push(`Span lengths differ: LL & DL ${ls.map(f2).join(' + ')} ft, this bridge ${spans.map(f2).join(' + ')} ft.`);
    const plNb = Number(pl.Nb);
    if (pl.Nb != null && plNb !== nb) warn.push(`Number of girders differs: LL & DL ${pl.Nb}, this bridge ${nb}.`);
    if (basis === 'beam' && plNb !== nb) err.push('"Same beam number" needs the same number of girders in both tools. Use the interior / exterior envelope.');
    if (pl.perFootStrip === true) err.push('LL & DL sent cast-in-place slab factors: they are per 1-ft strip of slab width (AASHTO LRFD 4.6.2.3), not per girder. This tool needs girder factors.');
    if (pl.bridgeType && pl.bridgeType !== 'a') warn.push(`LL & DL computed the factors for cross-section type (${pl.bridgeType}); this tool designs steel I-girders, type (a).`);
    const sk = ((P.xs || {}).skews || []).map(Number).filter(isNum), skM = sk.length ? Math.max(...sk.map(Math.abs)) : 0;
    if (pl.skew != null && !isNum(pl.skew)) err.push('The hand-off skew is not a number.');
    else if (pl.skewShear != null && !isNum(pl.skewShear)) err.push('The hand-off shear skew (skewShear) is not a number.');
    else if (pl.skewShear != null && Math.abs(Math.abs(pl.skewShear) - skM) > 0.5) warn.push(`Skew differs: LL & DL ${f0(Math.abs(pl.skewShear))}° for shear (${f0(pl.skew)}° for moment), this bridge up to ${f0(skM)}°.`);
    else if (pl.skewShear == null && pl.skew != null && Math.abs(Math.abs(pl.skew) - skM) > 0.5) warn.push(`Skew differs: LL & DL ${f0(pl.skew)}°, this bridge up to ${f0(skM)}°.`);
    const pick = o => !o || typeof o !== 'object' ? null : basis === 'beam' ? (o.byBeam || {})[String(j + 1)] || null : o[tKey] || null;
    const pos = pick(pl.governing), neg = pick(pl.governingNeg);
    if (!pos) err.push(`The hand-off has no positive-region factors for ${basis === 'beam' ? `beam ${j + 1}` : `the ${tKey} girder`}.`);
    const num = (o, k, lbl, req) => { const v = o ? o[k] : undefined;
      if (v == null) { if (req) err.push(`${lbl} is missing.`); return null; }
      if (!isNum(v) || !(v > 0)) { err.push(`${lbl} is not a positive number (${v}).`); return null; } return v; };
    // the factors in use now (before the pull): this girder's factors without any earlier pull
    let cur = null; try { const g0 = { ...g }; delete g0.dfPull; const mod = g0.loads && g0.df ? null : AN().moduleOf(P, gi); cur = AN().dfOf(P, g0, ns, mod && !mod.errors ? mod : null); } catch (e) { cur = null; }
    const old = (i, k, pier) => cur ? (pier ? cur.piers[i] : cur.spans[i])[k] : null;
    const bySpan = Array.isArray(pl.governingBySpan) && pl.governingBySpan.length === ns && spans.every((_, i) => pick(pl.governingBySpan[i])) ? pl.governingBySpan : null;
    const pull = { use: true, spans: spans.map(() => ({})), piers: [] };
    const LB = { gM: 'g moment', gV: 'g shear', fatM: 'g fatigue moment', fatV: 'g fatigue shear' };
    if (pos) { let noFat = false;
      spans.forEach((_, i) => { const o = bySpan ? pick(bySpan[i]) : pos, sl = bySpan ? ` (span ${i + 1})` : '';
        [['gM', 'Moment factor', true], ['gV', 'Shear factor', true], ['fatM', 'Fatigue moment factor', false], ['fatV', 'Fatigue shear factor', false]].forEach(([k, lbl, req]) => {
          const v = num(o, k, lbl + sl, req); if (o && (o.fatM == null || o.fatV == null)) noFat = true;
          if (v != null) pull.spans[i][k] = v;
          rows.push({ lbl: `Span ${i + 1}: ${LB[k]}`, old: old(i, k), nu: v, keep: 'unchanged' }); }); });
      if (noFat) warn.push('The hand-off has no fatigue factor for this girder; those factors are left unchanged.'); }
    if (cont) {
      if (!neg) { warn.push('The hand-off has no negative-moment factors (LL & DL was set up with one span?). The pier factors are left unchanged.');
        for (let k = 0; k < ns - 1; k++) rows.push({ lbl: `Pier ${k + 1}: g moment`, old: old(k, 'gM', true), nu: null, keep: 'unchanged' }); }
      else { const v = num(neg, 'gM', 'Moment factor (negative region)', true);
        for (let k = 0; k < ns - 1; k++) { if (v != null) pull.piers[k] = { gM: v }; rows.push({ lbl: `Pier ${k + 1}: g moment`, old: old(k, 'gM', true), nu: v, keep: 'unchanged' }); } }
    } else if (neg) unused.push('Negative-moment factors (this bridge has no continuous interior supports)');
    if (neg) unused.push('Negative-region shear and fatigue factors (this app uses the span factors for shear and fatigue)');
    unused.push('Factors of the other girders, design lanes, K_g and the per-member table (shown in LL & DL)');
    unused.push('The deflection distribution factor (not in the hand-off; from this app)');
    const basisLbl = `${basis === 'beam' ? `LL & DL beam ${j + 1}` : `LL & DL ${tKey} envelope`}, ${bySpan ? 'per span' : 'all-span envelope'}`;
    pull.source = { producer: String(pl.producer || 'LL & DL Distribution'), producerFile: String(pl.producerFile || 'lldf.html'), producedAt: String(pl.producedAt || ''), project: projOf(pl),
      line: j, girder: `G${j + 1}`, basis, basisLbl: `for G${j + 1}, ${basisLbl}` };
    return { err: [...new Set(err)], warn, rows, unused, j, ext, tKey, basis, bySpan: !!bySpan, basisLbl, pull };
  }
  /* lldfApply(P, gi, plan, now): writes girders[gi].dfPull (GirderDetail gdLldfApply); returns the girder */
  function lldfApply(P, gi, plan, now, j, via) {
    const g = P.girders[gi], u = JSON.parse(JSON.stringify(plan.pull));
    u.source.adoptedAt = now || new Date().toISOString();
    if (via) u.source.via = String(via);   // SHO (2026-11-23): how it was pulled; marks a pull made since the stale check keeps a record (engine/hostale.js)
    u.source.fields = plan.rows.filter(r => r.nu != null).map(r => r.lbl);
    if (Number.isInteger(j)) { window.SBDModel.lineOvEntry(P, gi, j).dfPull = u; return g; }   // SBLO (SB-9): pulled for one line of the type (girders[gi].lineOv[j].dfPull)
    g.dfPull = u; return g;
  }
  /* lovT() (SBLO, 2026-11-13; engineer decision SB-9): the line the pull goes to: the Loads tab's line when "Line … only" is chosen there
     ({ gi, j }), else null (the girder type, as before) */
  const lovT = () => (ctx && ctx.lov ? ctx.lov() : null);

  /* ---------- 3. superReactions ---------- */
  /* lines(P): for each cross-section girder j, the plate girder that is analyzed for it: { j, gi, P (the project to analyze), own }.
     SB-2 PR 4 (2026-11-13; engineer decision SB-2, 2026-11-12: girder types): once a line is assigned (girders[i].lines), each assigned
     line j is its girder type gi worked on that line, the view SBDModel.atLine(P, gi, j) the Summary and the output tabs use (its own loads
     and distribution factors; the type's plates, entered loads and factors): { j, gi, P: atLine(P, gi, j), own: true, type: true }; two types
     on one line (a conflict the Girders & plates tab flags): the first. A line with no type, and every line of a project saved before
     girder types (no lines), as before. A line with no plate girder of its own borrows the plates of SBDAnalysis.plateOfLine (SBPR,
     2026-11-30, engineer decision A: one rule for the analysis, the Drawings, the Deflection tab and these hand-offs; the first plate
     girder of the line's position, else the first: the same girder as this function's own search before, so the payloads are unchanged). */
  function lines(P) {
    const nb = Math.round(P.xs.nb), out = [], M = window.SBDModel, LT = M && M.lineTypes && (P.girders || []).some(g => Array.isArray(g.lines)) ? M.lineTypes(P) : null;
    for (let j = 0; j < nb; j++) {
      if (LT && LT[j] && LT[j].length) { const gi = LT[j][0], g = P.girders[gi]; out.push({ j, gi, P: M.atLine(P, gi, j), own: true, type: true, conflict: LT[j].length > 1, label: g.label || g.id }); continue; }   // SB-2 PR 4
      const gi = P.girders.findIndex(g => AN().lineOf(P, g) === j);
      if (gi >= 0) { out.push({ j, gi, P, own: true, label: P.girders[gi].label || P.girders[gi].id }); continue; }
      const pos = ext0(j, nb) ? 'exterior' : 'interior', si = AN().plateOfLine(P, j, nb), samePos = (P.girders[si].position === 'exterior') === (pos === 'exterior');   // SBPR: the one rule (was: its own search by position)
      const Q = JSON.parse(JSON.stringify(P)), c = Q.girders[si]; c.line = j; c.position = pos; delete c.dfPull; delete c.loads; delete c.df;   // its own loads and factors (cross-section line j)
      Q.girders = [c]; out.push({ j, gi: 0, src: si, P: Q, own: false, samePos, label: P.girders[si].label || P.girders[si].id });
    }
    return out;
  }
  function ownerRulesData(P) {
    const O = OW(); if (!O) return null; const pr = P.ownerRules || {}, o = pr.owner || 'AASHTO', L = O.loadFactors(o, pr.eta, (P.xs || {}).nb), r4 = v => Math.round(v * 1e4) / 1e4;
    const ow = O.RULES.owners[L.o || o] || {}, row = id => O.rule(o, id), cit = r => r ? O.cite(r) : '';
    const rr = (o && o !== 'AASHTO') ? O.RULES.rules.find(r => r.owner === o && /^rate\./.test(r.id) && r.kind !== 'pending-reference') || null : null;
    const ec = [...new Set([L.cite && L.cite.D, L.cite && L.cite.R, L.cite && L.cite.I].filter(Boolean))].join('; ') || 'AASHTO LRFD 1.3.3 to 1.3.5';
    return { owner: L.o || o, manual: ow.manual || '', codeBasis: 'AASHTO LRFD 10th Ed. (2024) with the owner rules on top',
      llMultiplier: { m: L.m, cite: cit(row('ld.mult')), liveLoad: 'HL-93 LL+IM only; not the pedestrian load', limitStates: ['Strength I', 'Service I', 'Service II'], notApplied: ['live load deflection', 'fatigue', 'deck placement (constructibility)', 'load rating'] },
      eta: { D: L.eD, R: L.eR, I: L.eI, product: r4(L.eD * L.eR * L.eI), max: L.eta, min: L.etaN, cite: ec, limitStates: ['Strength'], rule: 'maximum Strength load factors x max; minimum factors x min (AASHTO LRFD 1.3.2.1)' },
      haunchInProperties: !L.h0, haunchCite: cit(row('ld.haunch0')),
      ratingTarget: rr ? { kind: rr.kind, rf: rr.value && +rr.value.rf > 0 ? +rr.value.rf : null, fatigue: rr.value && +rr.value.fat > 0 ? +rr.value.fat : null, cite: cit(rr), basis: 'HL-93 inventory design-load rating, AASHTO factors without m or eta' } : null, _L: L };
  }
  /* BRG-HO (2026-11-24): the pedestrian reaction as an optional separate item, the PS Bridge app's shape (HANDOFF.md §4.4 "Separate items",
     SRP #1683): girders[].separate = { PL, PLmin } (kip, unfactored, + up; max and min of the girder's pedestrian load reaction, R.pl.R) on
     the girders whose line carries a pedestrian load, and the top-level descriptor PL_SEP. The existing fields keep their meaning: the
     pedestrian load is in no other field (DC1, DC2, DW, UT, UF and liveLoad unchanged); this app's utilities stay in their own top-level
     girders[].UT / UF (outside DC1), so no utility goes in "separate" (Decision BRG-D12). A project without a pedestrian load sends the
     same payload as before. */
  const plHas = R => !!(R && R.loads && R.loads.PL > 0 && R.pl && R.pl.R && R.pl.R.some(q => q.max > 1e-9 || q.min < -1e-9));
  const PL_SEP = { note: 'Optional separate items under supports[].girders[].separate (kip, unfactored, + up). includedIn names the existing field that ALREADY contains the item; includedIn null: the item is in no other field. This app\'s utilities are its own fields girders[].UT / UF (outside DC1), as before.',
    pedestrian: { field: 'PL', fieldMin: 'PLmin', includedIn: null, loadType: 'PL', cite: 'AASHTO LRFD 10th Ed. 3.6.1.6', imIncluded: false, dfIncluded: false, basis: 'pedestrian live load of the sidewalks, the girder line\'s share (this app\'s w_PL); max / min over the influence line; no dynamic load allowance, no distribution factor' } };
  /* runLines(P): the analysis of every cross-section girder line, moved out of srPayload unchanged (BRG-HO, 2026-11-24, so that the bearing
     loads hand-off uses the same runs): { LN (lines(P)), Rs (one result per line), src (the run whose HL-93 per-lane envelope and
     pedestrian influence areas the line takes: the line's own full run, or the full run of the plates it borrows) } or { error } */
  function runLines(P) {
    const LN = lines(P), Rs = [], src = [], full = new Map();
    const run = (Q, gi, o) => { const R = AN().analyzeGirder(Q, gi, o); if (R.errors && R.errors.length) throw new Error(R.errors[0]); return R; };
    try {
      for (const q of LN) {
        if (q.own && q.P === P) { if (!full.has(q.gi)) full.set(q.gi, run(P, q.gi)); Rs.push(full.get(q.gi)); src.push(full.get(q.gi)); continue; }
        // a borrowed line, and (SB-2 PR 4) a girder type on a line other than its design line (atLine: the same plates, so the same
        // per-lane envelope as the type's design-line run): its own dead load run, the live load as below
        const si = q.own ? q.gi : q.src; if (!full.has(si)) full.set(si, run(P, si));
        const D = full.get(si), R = run(q.P, q.own ? q.gi : 0, { ll: false }), ns0 = R.spans.length;
        if (D.llR) R.llR = D.llR.map((r, k) => { const gV = AN().gVsup(R.df, k, ns0), pq = k > 0 && k < ns0 && R.df.piers && R.df.piers[k - 1]; return { k, gV, gvP: !!(pq && pq.gV > 0), max: gV * r.perLane.max, min: gV * r.perLane.min, perLane: r.perLane, two: r.two }; });
        if (R.loads.PL > 0) { if (D.pl && D.loads.PL > 0) R.pl = { w: R.loads.PL, R: D.pl.R.map(r => ({ k: r.k, max: r.max / D.loads.PL * R.loads.PL, min: r.min / D.loads.PL * R.loads.PL })) };
          else R.pl = run(q.P, q.own ? q.gi : 0).pl; }
        Rs.push(R); src.push(D);
      }
    } catch (e) { return { error: e.message }; }
    return { LN, Rs, src };
  }
  /* srPayload(P): GirderDetail gdSrPayload on this app's analysis. { ok, payload, sum } or { error } */
  function srPayload(P) {
    if (!AN()) return { error: 'The analysis module is not loaded.' };
    const nb = P.xs ? Math.round(P.xs.nb) : 0; if (!(nb > 0)) return { error: 'Define the cross-section (number of girders) first.' };
    // The HL-93 per-lane envelope (and the pedestrian influence areas) depend only on the spans and the plates (live-load stiffness), so a
    // cross-section girder that borrows a plate girder's plates takes them from that girder's full run, times its own g_V (SHLL-1: gVsup,
    // as engine/analysis.js llR) and its own w_PL; its dead loads come from its own run without live load (opt.ll = false).
    // The same values as a full run of that girder, without repeating the moving-load analysis (about 20 s per girder).
    const RL = runLines(P); if (RL.error) return { error: RL.error }; const LN = RL.LN, Rs = RL.Rs;   // BRG-HO: the runs moved to runLines (unchanged)
    const R0 = Rs[0], ns = R0.spans.length, lab = i => `G${i + 1}`;
    const sid = k => k === 0 ? 'Abut. 1' : k === ns ? 'Abut. 2' : `Pier ${k}`;
    const has = (R, k) => isNum(R.loads[k]) && R.loads[k] > 0;
    const supports = R0.sup.map((x, k) => ({ id: sid(k), x: r3(x),
      girders: Rs.map((R, i) => { const S = R.st; return { label: lab(i), position: ext0(i, nb) ? 'exterior' : 'interior', DC1: r3(S.DC1.R[k]), DC2: r3(S.DC2.R[k]), DW: r3(S.DW.R[k]),
        ...(has(R, 'UT') ? { UT: r3(S.UT ? S.UT.R[k] : 0) } : {}), ...(has(R, 'UF') ? { UF: r3(S.UF ? S.UF.R[k] : 0) } : {}),
        ...(plHas(R) ? { separate: { PL: r3(R.pl.R[k].max), PLmin: r3(R.pl.R[k].min) } } : {}) }; }) }));   // BRG-HO (SRP shape, PS #1683): the pedestrian reaction as the optional item separate.PL / PLmin
    const per = (fn, gs) => R0.sup.map((_, k) => `${sid(k)}: ${(gs || Rs.map((_, i) => i)).map(i => `${lab(i)} ${fn(Rs[i], k)}`).join(', ')}`).join('; ');
    const hasPL = Rs.some(plHas);
    const gUT = Rs.map((_, i) => i).filter(i => has(Rs[i], 'UT')), gUF = Rs.map((_, i) => i).filter(i => has(Rs[i], 'UF'));
    const ORD = ownerRulesData(P), L = ORD ? ORD._L : { o: 'AASHTO', m: 1, eta: 1, etaN: 1, eD: 1, eR: 1, eI: 1, h0: false }; if (ORD) delete ORD._L;
    const lfId = L.m === 1 && L.eta === 1 && L.etaN === 1 && !L.h0;
    const S0 = AN().settings(P), model = 'staged, variable stiffness (steel / 3n / n)';
    const typed = LN.filter(q => q.type), conf = typed.filter(q => q.conflict);   // SB-2 PR 4: the lines worked with their girder type
    const borrowed = LN.filter(q => !q.own).map(q => `G${q.j + 1} (plates of plate girder "${q.label}"${q.samePos ? '' : ', no plate girder of its position'})`);
    const notes = [
      `Whole bridge: every girder (G1 to G${nb}) from this app's analysis (Steel Bridge Design, apps/steel-bridge, engine/analysis.js), ${model} line-girder model${R0.cont ? ', continuous' : ', simple spans'}, run once per girder with the same settings; each girder with its own loads and distribution factors (Loads & LLDF). Each girder is labelled by its number, left to right.${typed.length ? ` Girder types (Girders & plates): each line is worked with the girder type assigned to it, on that line, as this app checks it: ${typed.map(q => `G${q.j + 1} ${q.label}`).join(', ')}${conf.length ? ` (${conf.map(q => `G${q.j + 1}`).join(', ')}: two types assigned, the first taken)` : ''}.` : ''}${borrowed.length ? ` ${typed.length ? 'Lines with no girder type' : 'Girders without plates of their own'} take the plates of the first plate girder of the same position (else the first plate girder): ${borrowed.join(', ')}.` : ''}`,
      `Unfactored, kip, + up. DC1 = girder steel (490 pcf x (1 + ${f0(R0.loads.steelAllowPct)}% detail allowance)), cross-frames and diaphragms (point loads at the girder's frames), deck, haunch, SIP forms and other DC1 loads, on the steel section; DC2 and DW on the long-term composite section; each load on the stage that carries it.`,
      `Live load is not sent (liveLoad null): Substructure Loading computes its own. For information, this app's LL+IM reactions per girder (HL-93, IM ${f0(S0.im)}% on the truck and tandem, x the girder's shear distribution factor with the skew correction: the end span's at an abutment, the pier region's (L = average of the adjacent spans) at an interior support; 90% of two trucks plus lane at interior supports), max / min, kip: ${per((R, k) => R.llR ? `${f2(R.llR[k].max)} / ${f2(R.llR[k].min)}` : 'n/a')}.`,
      ...(LN.some(q => !(q.own && q.P === P)) ? [`Assumption (engineer decision SB-13, 2026-11-13): the LL+IM values above for ${LN.filter(q => !(q.own && q.P === P)).map(q => `G${q.j + 1}`).join(', ')} (a line other than the one its girder type is run on here${borrowed.length ? ', or a line that borrows a plate girder' : ''}) are the HL-93 per-lane reaction envelope of that run of the same plates times that line's own shear distribution factor g_V (the larger of the adjacent spans), not a separate moving-load run of the line: the per-lane envelope depends only on the spans and the plates (live-load stiffness); each line's dead loads come from its own run.`] : []),
      ...(hasPL ? [`Pedestrian load: sent as the optional separate item girders[].separate { PL, PLmin } (max / min, kip, unfactored, no IM, no distribution factor: this app's w_PL is already the girder's share; in NO other field; described in the top-level "separate"). This app's pedestrian load reactions, max / min, kip: ${per((R, k) => R.pl && R.pl.R ? `${f2(R.pl.R[k].max)} / ${f2(R.pl.R[k].min)}` : '0.00 / 0.00')}.`] : []),
      ...(gUT.length || gUF.length ? [`MassDOT utilities (OWN16; MassDOT LRFD Bridge Manual Part I 3.5.5.2, 3.5.5.4) are NOT in DC1, DC2 or DW; they are sent as their own fields girders[].UT (existing) and girders[].UF (future allowance), unfactored, on the girders that carry them (0 on the others). ${gUT.length ? `Existing utilities (UT; factored as DW: Strength 1.50 where they add, 0.65 where they relieve), kip: ${per((R, k) => f2(R.st.UT ? R.st.UT.R[k] : 0), gUT)}.` : 'No existing utilities.'} ${gUF.length ? `Future utility allowance (UF; Strength 1.25 where it adds, 0 where it relieves), kip: ${per((R, k) => f2(R.st.UF ? R.st.UF.R[k] : 0), gUF)}.` : 'No future utility allowance.'}`] : []),
      ...(P.girders.some(g => g.dfPull && g.dfPull.use !== false) ? ['Distribution factors pulled from LL & DL apply to their own plate girder only; only the LL+IM values in these notes depend on them.'] : []),
      ...(!R0.cont && ns > 1 ? ['Simple spans: the reaction at a pier is the sum of the end reactions of the two spans on it (one support point in this model); split it between the back and ahead bearing rows by hand where needed.'] : []),
      lfId ? `Owner load rules: ${L.o || 'AASHTO'}, none on the loads (m = 1, eta = 1).${ORD ? ' Sent in ownerRules.' : ''}` : `Owner load rules of ${L.o} are NOT in these unfactored reactions: ${[L.m !== 1 ? `design load multiplier m = ${L.m} on HL-93 LL+IM at the Strength and Service limit states (not on the pedestrian load)` : '', L.eta !== 1 || L.etaN !== 1 ? `load modifier eta = ${(L.eD * L.eR * L.eI).toFixed(3)} on the Strength load factors (max ${L.eta}, 1/eta = ${L.etaN} on the minimum factors)` : ''].filter(Boolean).join('; ') || 'none on the loads'}${L.h0 ? '; the analysis takes the haunch as 0 in the composite section properties (owner rule)' : ''}. They are sent in ownerRules for information; this app applies them to its own checks, Substructure Loading applies its own load factors.`];
    const pr = P.project || {};
    const payload = { _schema: SR.schema, schemaVersion: 1, producer: PRODUCER, producerFile: FILE,
      project: { name: String(pr.name || ''), bridgeId: '' }, units: { force: 'kip', length: 'ft' }, factored: false, imIncluded: false, dfIncluded: false, perGirder: true,
      allGirders: true, span: { index: null, length: r3(R0.Lt) }, supports, liveLoad: null, notes, ...(ORD ? { ownerRules: ORD } : {}), ...(hasPL ? { separate: PL_SEP } : {}),
      ...(gUT.length || gUF.length ? { utilities: { cite: 'MassDOT LRFD Bridge Manual Part I 3.5.5.2, 3.5.5.4 (OWN16)', section: 'noncomposite (steel)',
        existing: gUT.length ? { field: 'UT', treatAs: 'DW', strMax: 1.50, strMin: 0.65, service: 1.0 } : null,
        future: gUF.length ? { field: 'UF', treatAs: 'DC', strMax: 1.25, strMin: 0, service: 1.0, serviceRelieving: 0 } : null } } : {}) };
    return { ok: true, payload, sum: supports.map(s => `  ${s.id} (x = ${f2(s.x)} ft): ${s.girders.map(g => `${g.label} ${f2(g.DC1)} / ${f2(g.DC2)} / ${f2(g.DW)}${g.UT != null || g.UF != null ? ` (UT ${f2(g.UT || 0)}, UF ${f2(g.UF || 0)})` : ''}`).join(', ')}`).join('\n') };
  }

  /* ---------- 3b. bearingLoads (HANDOFF.md §4.17; BRG-HO, 2026-11-24): the bearing loads for the Elastomeric Bearing Design Module ----------
     blPayload(P): from the same runs as srPayload (runLines). Every value is read from the analysis (unfactored, kip, + up, per girder):
       continuous girders, or one span: one bearing line per support (the girder is continuous over the pier on one bearing):
         DC1, DC2, DW = R.st.<stage>.R[k] (the Analysis tab's reactions, as superReactions); LL maxIM / minIM = R.llR[k] (HL-93 with IM,
         × g_V (SHLL-1: an interior support the pier region's, L = ½(L₁ + L₂), engine/analysis.js gVsup); 90 % of two trucks plus lane at interior supports, 3.6.1.3.1); PL / PLmin = R.pl.R[k];
       simple spans (more than one): two bearing lines per pier ("back" = span k right end, "ahead" = span k+1 left end), each the end shear
         of its span: ahead = V_R, back = −V_L at the support station (st.<stage>.VR / VL); a point load applied at the support station (the
         end cross-frame or diaphragm, the part R − (V_R − V_L) of the reaction) goes half to each end at a pier (Decision BRG-D13) and
         whole to the one end at an abutment, so the two lines sum to R; LL: the span's g_V × the HL-93 per-lane end shear with IM (the line's
         own R.ll, or for a line that borrows plates the per-lane envelope of that run, as srPayload's llR); PL: the end shear of R.pl
         (V_R / V_L; scaled by w_PL for a borrowed line, as srPayload);
       UT, UF (this app's MassDOT utilities, outside DC1 in superReactions): ADDED to DC1 here and sent as separate.UT / UF ALREADY INSIDE
         DC1, the meaning the bearingLoads channel gives them (shared/bearing-loads.js: P_DL = DC1 + DC2 + DW includes them, P_min takes them
         out); LL without IM: not sent (max / min null: this app's moving-load run has IM on the axles; a run without IM is not made).
     movement: material steel, the continuous unit or each span, fixity null (this app defines no bearing fixity; no thermal coefficient). */
  const BL_ID = 'steelbridge';
  function blPayload(P) {
    if (!AN()) return { error: 'The analysis module is not loaded.' };
    const SB = window.SharedBearingLoads; if (!SB) return { error: 'shared/bearing-loads.js is not loaded.' };
    const nb = P.xs ? Math.round(P.xs.nb) : 0; if (!(nb > 0)) return { error: 'Define the cross-section (number of girders) first.' };
    const RL = runLines(P); if (RL.error) return { error: RL.error };
    const Rs = RL.Rs, SRC = RL.src, R0 = Rs[0], ns = R0.spans.length, sup = R0.sup, perEnd = !R0.cont && ns > 1;
    const sid = k => k === 0 ? 'Abut. 1' : k === ns ? 'Abut. 2' : `Pier ${k}`;
    const has = (R, k) => isNum(R.loads[k]) && R.loads[k] > 0;
    const idxOf = (xs, v) => xs.reduce((b, x, i) => Math.abs(x - v) < Math.abs(xs[b] - v) ? i : b, 0);
    const lines = [];
    if (!perEnd) sup.forEach((x, k) => lines.push({ support: sid(k), side: k === 0 ? 'ahead' : k === ns ? 'back' : 'both', span: k === 0 ? 1 : k === ns ? ns : null, end: k === 0 ? 'left' : k === ns ? 'right' : '', x: r3(x), unit: 0, k }));
    else for (let s = 1; s <= ns; s++) { lines.push({ support: sid(s - 1), side: 'ahead', span: s, end: 'left', x: r3(sup[s - 1]), unit: s - 1, k: s - 1 }); lines.push({ support: sid(s), side: 'back', span: s, end: 'right', x: r3(sup[s]), unit: s - 1, k: s }); }
    // the value of one stage at a line: R (per support) or the end shear (+ the support point load: half at a pier, whole at an abutment)
    const at = (st, l) => {
      if (!st) return 0; if (!perEnd) return st.R[l.k];
      const i = idxOf(st.x, sup[l.k]), pt = st.R[l.k] - (st.VR[i] - st.VL[i]), sh = l.k === 0 || l.k === ns ? 1 : 0.5;
      return (l.end === 'left' ? st.VR[i] : -st.VL[i]) + sh * pt; };
    const llAt = (R, D, l) => {
      if (!perEnd) { const r = R.llR && R.llR[l.k]; return r ? { max: null, min: null, maxIM: r3(r.max), minIM: r3(r.min) } : null; }
      const L = R.ll || D.ll; if (!L) return null; const i = idxOf(L === R.ll ? R.st.DC1.x : D.st.DC1.x, sup[l.k]), gV = R.df.spans[l.span - 1].gV, h = L.perLane;
      return l.end === 'left' ? { max: null, min: null, maxIM: r3(gV * h.VRmax[i]), minIM: r3(gV * h.VRmin[i]) } : { max: null, min: null, maxIM: r3(-gV * h.VLmin[i]), minIM: r3(-gV * h.VLmax[i]) }; };
    const plAt = (R, D, l) => {
      if (!plHas(R)) return null;
      if (!perEnd) return { PL: r3(R.pl.R[l.k].max), PLmin: r3(R.pl.R[l.k].min) };
      const Q = R.pl.VRpos ? { q: R.pl, f: 1, x: R.st.DC1.x } : D.pl && D.pl.VRpos ? { q: D.pl, f: R.loads.PL / D.loads.PL, x: D.st.DC1.x } : null; if (!Q) return null;
      const i = idxOf(Q.x, sup[l.k]);
      return l.end === 'left' ? { PL: r3(Q.f * Q.q.VRpos[i]), PLmin: r3(Q.f * Q.q.VRneg[i]) } : { PL: r3(-Q.f * Q.q.VLneg[i]), PLmin: r3(-Q.f * Q.q.VLpos[i]) }; };
    let anyUT = false, anyUF = false, anyPL = false;
    lines.forEach(l => { l.girders = Rs.map((R, i) => {
      const S = R.st, ut = has(R, 'UT') ? at(S.UT, l) : null, uf = has(R, 'UF') ? at(S.UF, l) : null, pl = plAt(R, SRC[i], l);
      const sep = {}; if (pl) { Object.assign(sep, pl); anyPL = true; } if (ut != null) { sep.UT = r3(ut); anyUT = true; } if (uf != null) { sep.UF = r3(uf); anyUF = true; }
      const g = { label: `G${i + 1}`, position: ext0(i, nb) ? 'exterior' : 'interior', type: String((RL.LN[i] && RL.LN[i].label) || ''),
        DC1: r3(at(S.DC1, l) + (ut || 0) + (uf || 0)), DC2: r3(at(S.DC2, l)), DW: r3(at(S.DW, l)), ...(Object.keys(sep).length ? { separate: sep } : {}), LL: llAt(R, SRC[i], l) };
      g.service = SB.service(g); return g; }); delete l.k; });
    const X = [0]; R0.spans.forEach(v => X.push(r3(X[X.length - 1] + v)));
    const units = R0.cont || ns === 1 ? [{ spans: R0.spans.map((_, i) => i + 1), length: r3(R0.Lt) }] : R0.spans.map((v, i) => ({ spans: [i + 1], length: r3(v) }));
    const sepD = anyPL || anyUT || anyUF ? { note: 'Optional separate items under lines[].girders[].separate (kip, unfactored, + up). includedIn names the existing field that ALREADY contains the item (carry it on its own only after taking it out of that field); includedIn null: the item is in no other field.',
      ...(anyPL ? { pedestrian: PL_SEP.pedestrian } : {}),
      ...(anyUT || anyUF ? { utilities: { cite: 'MassDOT LRFD Bridge Manual Part I 3.5.5.2, 3.5.5.4 (OWN16)',
        existing: anyUT ? { field: 'UT', includedIn: 'DC1', section: 'noncomposite (steel)', treatAs: 'DW', strMax: 1.50, strMin: 0.65, service: 1.0 } : null,
        future: anyUF ? { field: 'UF', includedIn: 'DC1', section: 'noncomposite (steel)', treatAs: 'DC', strMax: 1.25, strMin: 0, service: 1.0, serviceRelieving: 0 } : null, composite: null } } : {}) } : null;
    const S0 = AN().settings(P), pr = P.project || {};
    const notes = [
      `Bearing loads of every girder line (G1 to G${nb}) from this app's analysis (Steel Bridge Design, apps/steel-bridge, engine/analysis.js; the same runs as the superReactions hand-off), ${R0.cont ? 'continuous girders: one bearing line per support (one bearing per girder over each pier)' : ns > 1 ? 'simple spans: one bearing line per girder end (a pier has a "back" line, span k right end, and an "ahead" line, span k+1 left end)' : 'one span: one bearing line per abutment'}.`,
      'Unfactored, kip, + up, per girder (one bearing per girder at each line: divide by the number of bearings where there are more). DC1 = girder steel with the detail allowance, cross-frames and diaphragms, deck, haunch, SIP forms and other DC1 loads, on the steel section, PLUS this app\'s MassDOT utilities UT and UF (sent again as separate.UT / UF, ALREADY INSIDE DC1); DC2 and DW on the long-term composite section.',
      ...(perEnd ? ['Simple spans: each line is its span\'s end shear (V_R ahead, −V_L back at the support station); a point load at the support station (end cross-frame or diaphragm) is split half to each end at a pier, whole to the end at an abutment, so the two lines of a pier add up to the Analysis tab\'s reaction.'] : []),
      `Live load: HL-93 with IM ${f0(S0.im)} % on the truck and tandem (3.6.2.1), × the girder's shear distribution factor g_V with the skew correction (multiple presence as in the factor), maxIM / minIM; ${perEnd ? 'the end shear of the span, × the span\'s g_V' : 'the support reaction, × the larger g_V of the adjacent spans, with 90 % of two trucks plus the lane at interior supports (3.6.1.3.1)'}. The live load without IM is not computed by this app (max / min null). The owner's design load multiplier (if any) is not included.`,
      'Service totals (load factor 1.0): Pdl = DC1 + DC2 + DW; PllIM = LL maxIM + PL (Pll null: no LL without IM); Pmin = DC1 + DC2 − UT − UF (the permanent DC load for the slip check: no DW, no utilities, no future allowance).',
      ...(anyPL ? ['Pedestrian load PL / PLmin (3.6.1.6; this app\'s w_PL, the girder\'s share: no IM, no distribution factor): max / min, in NO other field.'] : []),
      `Movement: material steel; ${R0.cont || ns === 1 ? `one unit of ${f2(R0.Lt)} ft` : 'each span its own unit'}; bearing fixity is not defined in this app and no coefficient of thermal expansion is an input: neither is sent. End rotations are not sent (not computed as an output of this app).`];
    const payload = { _schema: SB.SCHEMA, schemaVersion: 1, producer: PRODUCER, producerFile: FILE, project: { name: String(pr.name || ''), bridgeId: '' },
      units: { force: 'kip', length: 'ft' }, factored: false, perGirder: true,
      liveLoad: { vehicle: 'HL-93', dfIncluded: true, multiplePresence: 'as in the distribution factor', im: +S0.im / 100, fields: { noIM: [], withIM: ['maxIM', 'minIM'] } },
      spans: R0.spans.slice(), continuity: R0.cont ? 'continuous' : 'simple', lines, ...(sepD ? { separate: sepD } : {}),
      movement: { material: 'steel', continuity: R0.cont ? 'continuous' : 'simple', units, length: r3(R0.Lt), fixity: null }, notes };
    return { ok: true, payload, sum: lines.map(l => `  ${SB.lineName(l)}: ${l.girders.map(g => `${g.label} ${f2(g.service.Pdl)}/${g.service.PllIM == null ? '—' : f2(g.service.PllIM)}`).join(', ')}`).join('\n') };
  }

  /* ---------- 4. superGeometry (HANDOFF.md §4.14, added 2026-11-09, GXF) ----------
     sgPayload(P): the bridge geometry for Bridge Substructure Loading, read from the inputs only (no analysis): spans and continuity, each
     support's station, skew (as entered) and joint, the girder layout, the deck edges (the traffic-face width the live load uses,
     SBDLoads.edgeIn), the deck, and the girder section (total depth D + t_top + t_bot; the largest depth, flange width, flange thickness and
     web thickness over every plate girder, the deepest section at each support and in each span). Bearing fixity is not sent (the app has
     none). { ok, payload, sum } or { error } */
  const GEO = { ch: 'superGeometry', schema: 'bridge-super-geometry', id: 'steelbridge' };
  const HS = () => window.SharedHandoffStore;
  function sgSection(P, X) {
    const segs = []; (P.girders || []).forEach(g => (g.segments || []).forEach(s => { const D = +s.D, tT = +s.topT, tB = +s.botT, d = D + tT + tB;
      if ([D, tT, tB, +s.tw, +s.topB, +s.botB, +s.x0, +s.x1].every(isNum)) segs.push({ g: g.label || g.id, x0: +s.x0, x1: +s.x1, d, bf: Math.max(+s.topB, +s.botB), tf: Math.max(tT, tB), tw: +s.tw }); }));
    if (!segs.length) return null;
    const mx = (a, k) => a.length ? Math.max(...a.map(s => s[k])) : null, E = 1e-6;
    return { segs, depth: mx(segs, 'd'), bf: mx(segs, 'bf'), tf: mx(segs, 'tf'), tw: mx(segs, 'tw'),
      atSupports: X.map(x => mx(segs.filter(s => s.x0 <= x + E && s.x1 >= x - E), 'd')),
      spanMax: X.slice(1).map((xb, i) => mx(segs.filter(s => s.x0 < xb - E && s.x1 > X[i] + E), 'd')) };
  }
  function sgPayload(P) {
    const errs = [], spans = ((P.spans || {}).lengths || []).map(Number), ns = spans.length, xs = P.xs || {}, nb = Math.round(+xs.nb);
    if (!ns || !spans.every(v => isNum(v) && v > 0)) errs.push('Enter the span lengths (Bridge layout tab).');
    if (!(nb >= 1)) errs.push('Define the cross-section (number of girders, Cross-section tab).');
    const skews = (xs.skews || []).map(Number);
    if (ns && (skews.length !== ns + 1 || !skews.every(isNum))) errs.push(`Enter one skew for each of the ${ns + 1} supports (Bridge layout tab).`);
    const L = window.SBDLoads, ee = [], ws = xs.ws || {}, Ed = L && xs.edges ? L.edgeIn(xs.edges, ee, { hma: L.hmaOf ? L.hmaOf(ws.mode, ws.thk) : null }) : null;   // SBRAIL: a standard railing at the project's HMA
    if (!Ed) errs.push('Define the deck edges (barrier or curb, Cross-section tab).'); else ee.forEach(e => errs.push(e));
    if (errs.length) return { error: errs.join(' ') };
    const cont = (P.spans || {}).continuity !== 'simple' && ns > 1, X = [0]; spans.forEach(s => X.push(r3(X[X.length - 1] + s)));
    const sec = sgSection(P, X); if (!sec || sec.atSupports.some(v => v == null) || sec.spanMax.some(v => v == null)) return { error: 'Every support and span needs a plate girder segment (Girders & plates tab).' };
    const sid = k => k === 0 ? 'Abut. 1' : k === ns ? 'Abut. 2' : `Pier ${k}`, d = P.deck || {}, r4 = v => Math.round(v * 1e4) / 1e4;
    const edge = sd => { const q = Ed[sd], curb = q.type === 'curb';
      return { type: q.type, width: r4(q.f), faceBasis: q.fby, barrierWidth: curb ? null : r4(q.bw), curbWidth: curb ? r4(q.cw) : null, curbHeight: curb ? r4(q.ch) : null, height: null,
        railing: curb ? { loadPoint: r4(q.rp), trafficFace: q.rf == null ? null : r4(q.rf) } : null }; };
    const ORD = ownerRulesData(P); if (ORD) delete ORD._L;
    const supports = X.map((x, k) => ({ id: sid(k), x, skew: skews[k], joint: k === 0 || k === ns ? 'end' : cont ? 'continuous' : 'joint', depth: r4(sec.atSupports[k]) }));
    const pr = P.project || {};
    const payload = { _schema: GEO.schema, schemaVersion: 1, producer: PRODUCER, producerFile: FILE, project: { name: String(pr.name || ''), bridgeId: '' },
      units: { length: 'ft', skew: 'deg', deck: 'in', section: 'in', curb: 'in', height: 'in' },
      spans: spans.slice(), continuity: cont ? 'continuous' : 'simple', supports,
      girders: { count: nb, spacings: (xs.bays || []).map(Number), ohL: +xs.ohL, ohR: +xs.ohR },
      edges: { L: edge('L'), R: edge('R') },
      deck: { ts: +d.ts, total: +d.tdeck, haunch: +d.haunch },
      section: { depth: r4(sec.depth), bf: r4(sec.bf), tf: r4(sec.tf), tw: r4(sec.tw), atSupports: sec.atSupports.map(r4), spanMax: sec.spanMax.map(r4),
        definition: 'total depth = web depth D + top flange thickness + bottom flange thickness; bf, tf, tw: the largest of each over every plate girder and segment (each on its own)' },
      basis: { skew: 'as entered in Steel Bridge Design: the bearing of girder i is at x = x_support + (y_i - y_c) tan(skew), y from G1 toward Gn (left to right looking ahead station), so + = the right end of the support line is ahead station',
        spans: 'span lengths of the line-girder model, bearing to bearing; stations x from the first support' },
      ...(ORD ? { ownerRules: ORD } : {}),
      notes: [
        `From Steel Bridge Design (apps/steel-bridge) inputs: spans and continuity (Bridge layout), support skews (Bridge layout), girders, spacings and overhangs (Cross-section), deck edges (Cross-section; width = deck edge to the traffic face the live load uses: ${['L', 'R'].map(sd => `${sd === 'L' ? 'left' : 'right'} ${f2(Ed[sd].f)} ft, ${Ed[sd].fby}`).join('; ')}), deck thickness and haunch (Deck card), plates (Girders & plates).`,
        `Girder section (in): total depth = web depth + both flange thicknesses. Largest over every plate girder: depth ${f3(sec.depth)}, flange width ${f3(sec.bf)}, flange thickness ${f3(sec.tf)}, web thickness ${f3(sec.tw)}. Deepest at each support: ${supports.map(s => `${s.id} ${f3(s.depth)}`).join(', ')}. Deepest in each span: ${sec.spanMax.map((v, i) => `span ${i + 1} ${f3(v)}`).join(', ')}.`,
        'Skew: as entered here, + when the right end of the support line (looking ahead station) is ahead station.',
        `Supports: ${cont ? 'continuous over the piers' : 'simple spans (an expansion joint at each pier)'}; the abutments are deck ends. Bearing fixity is not defined in Steel Bridge Design and is not sent. Elevations and the substructure are not carried.`,
        'Barrier height: not an input of Steel Bridge Design (not sent). Curb height and the railing load point are sent for a curb edge.',
        ...(ORD ? [`Owner load rules (${ORD.owner}) sent in ownerRules for information only.`] : [])] };
    if (HS()) payload.contentHash = HS().geometryHash(payload);
    const chk = HS() ? HS().checkGeometry(payload) : { ok: true, errors: [] };
    if (!chk.ok) return { error: chk.errors.join('; ') };
    return { ok: true, payload, sum: `${HS() ? HS().summary(GEO.ch, payload) : `${ns} spans`}; skews ${skews.map(f2).join(', ')} deg; overhangs ${f2(+xs.ohL)} / ${f2(+xs.ohR)} ft; deck ${f2(+d.ts)} in, haunch ${f2(+d.haunch)} in; girder depth ${f3(sec.depth)} in (largest)` };
  }

  window.SBDHandoffs = { PRODUCER, FILE, RX, LLDF, SR, GEO, PM, pmFields, pmPayload, pmPlan, lldfPlan, lldfApply, lines, ownerRulesData, srPayload, sgPayload, blPayload, BL_ID, runLines };   // BRG-HO (2026-11-24): + blPayload, BL_ID, runLines

  /* ---------- UI: one card on the Project tab ---------- */
  let ctx = null;   // { getP, changed, ui }: set by init (index.html)
  const isNew = () => { try { return !!(BX() && BX().isNew(LLDF.ch, RX)); } catch (e) { return false; } };
  /* HOC (2026-11-10, engineer request "the push/pull should all be in the Project tab"): the card is laid out as "Hand-offs" with two
     groups, Receive from other tools and Send to other tools; one row per channel with its buttons (same data-ho actions, handlers, confirm
     dialogs and review panes as before), the source or target tool, the last received / sent time and project where the app keeps it, and
     a status where the app computes one. Display only: no payload, key or saved field changes. The LL & DL row carries the plate-girder
     choice of the Girders & plates tab (id i__gHo; the same ui.g as i__g). "Last sent" reads this browser's per-project copies
     (SharedHandoffStore.copyKey, read only). */
  const lastSent = (P, ch) => { try { const H = HS(); if (!H) return null; const pid = H.pidOf({ name: String((P.project || {}).name || ''), bridgeId: '' }); if (!pid) return null;
    const t = localStorage.getItem(H.copyKey(ch, GEO.id, pid)); const p = t ? JSON.parse(t) : null; return p && p.producedAt ? p : null; } catch (e) { return null; } };
  const lldfAt = () => { try { return localStorage.getItem(BX().NS + LLDF.ch + '.updatedAt') || ''; } catch (e) { return ''; } };
  function card(P0, ui) {
    const T = lovT(), P = T && T.gi === ((ui && ui.g) || 0) ? window.SBDModel.atLine(P0, T.gi, T.j) : P0;   // SBLO: the line's view when the pull goes to one line
    const g = P.girders[(ui && ui.g) || 0] || P.girders[0], u = g && g.dfPull, nb = P.xs ? Math.round(P.xs.nb) : 0, j = g && AN() ? AN().lineOf(P, g) : 0;
    const pname = P.project && String(P.project.name || '').trim();
    const src = u ? `<p class="note"><b>Last received for ${esc(g.label || g.id)}:</b> ${u.use === false ? '<b>not in use</b> (' : ''}pulled from ${esc(u.source.producer)} (${esc(u.source.producerFile)}), produced ${esc(when(u.source.producedAt))}${u.source.project ? `, project "${esc(u.source.project)}"` : ''}; pulled ${esc(when(u.source.adoptedAt))}, ${esc(u.source.basisLbl)}${u.use === false ? ')' : ''}.${u.source.line !== j ? ` <b>Check:</b> this plate girder now takes cross-section girder G${j + 1}; the factors were pulled for ${esc(u.source.girder)}. Pull again.` : ''} Worked in the <a href="#" data-ho="goAn">Analysis tab</a> (Live load distribution factors).</p>`
      : `<p class="note"><b>Last received for ${esc(g ? g.label || g.id : '')}:</b> none (the factors come from the Loads &amp; LLDF tab).</p>`;
    const st = !BX() ? '' : isNew() ? 'new data available' : lldfAt() ? 'no new data since the last pull' : 'nothing available (LL &amp; DL has not published)';
    const gSel = P.girders.length > 1 ? `<div class="fRow"><label for="i__gHo">For plate girder</label><select id="i__gHo">${P.girders.map((q, i) => `<option value="${i}"${i === ((ui && ui.g) || 0) ? ' selected' : ''}>${esc(q.label || q.id)}</option>`).join('')}</select></div>` : '';
    const sg = lastSent(P, GEO.ch), sr = lastSent(P, SR.ch);
    const sent = !pname ? 'not kept per project until the project has a name' : sg || sr ? [sg && `Geometry ${esc(when(sg.producedAt))}`, sr && `Reactions ${esc(when(sr.producedAt))}`].filter(Boolean).join('; ') + ` (project "${esc(pname)}", from this browser)` : `nothing sent yet for project "${esc(pname)}" from this browser`;
    const row = (title, who, body) => `<div class="hoRow"><div class="hoWho"><b>${title}</b> <span class="hoTool">${who}</span></div>${body}</div>`;
    return `<section class="sec" id="sbdHo"><div class="secHead">Hand-offs</div><div class="secBody">
      <div id="hoStale">${cardHtml(P0)}</div>
      <p class="note">Nothing is applied until you click and confirm: each pull shows what changes first. Every hand-off is a click: when a channel's data changes after this project sent or loaded it, a banner names it (here and above the results) with Send / Load, which is the same click as the button below. Each send is kept for this project, so the other tools can pull any project's latest; with Cloud sync (GitHub) set up the sent copies are also uploaded. Opened as files, the tools must be in one folder and opened in Chrome or Edge; otherwise use Export / Import hand-off (JSON).</p>
      <div class="hoGrp">Receive from other tools</div>
      ${row('Shared project info', 'from any tool', `<div class="fRow"><button type="button" data-ho="pmUse">Use shared project info</button></div>
        <p class="note">Fills project name, number, client, designer, checker and date from bridgeSuite.v1.projectMeta. You see what changes and confirm first.</p>`)}
      ${row('Live load distribution factors', 'from LL &amp; DL Distribution (lldf.html)', `${gSel}<div class="fRow"><button type="button" data-ho="lldfPull">Pull from LL &amp; DL <span class="badge"${isNew() ? '' : ' hidden'} data-ho-new>new data</span></button> <button type="button" data-ho="lldfFile">Import hand-off (JSON)</button>${u ? ` <button type="button" data-ho="lldfDrop">Stop using pulled factors</button>` : ''}<input type="file" data-ho="lldfInput" accept=".json,application/json" hidden></div>
        <p class="note">Fills the live load distribution factors of the plate girder selected ${P.girders.length > 1 ? 'here (the same choice as' : '(as'} the Girders &amp; plates tab: ${esc(g ? g.label || g.id : '')}, cross-section girder G${j + 1} of ${nb}) from those LL &amp; DL Distribution publishes. ${T && T.gi === ((ui && ui.g) || 0) ? `<b>For line G${T.j + 1} only</b> (the Loads tab's "Entered values for" choice); the type's other lines keep their factors. ` : (P.girders[(ui && ui.g) || 0] || {}).lines ? 'For the girder type, every line of it (to pull for one line only, choose "Line … only" on the Loads tab). ' : ''}You see what changes and confirm first.</p>
        ${st ? `<p class="note"><b>Status:</b> ${st}.</p>` : ''}${src}`)}
      ${dgRow(P0)}
      <div class="hoGrp">Send to other tools</div>
      ${row('Shared project info', 'to every tool', `<div class="fRow"><button type="button" data-ho="pmShare">Share project info</button></div>
        <p class="note">Shares project name, number, client, designer, checker and date (bridgeSuite.v1.projectMeta).</p>`)}
      ${row('Bearing loads', 'to the Elastomeric Bearing Design Module', `<div class="fRow"><button type="button" data-ho="brgSend">Send bearing loads to the Elastomeric Bearing module</button> <button type="button" data-ho="brgFile">Export hand-off (JSON)</button></div>
        <p class="note">Runs this app's analysis for every girder (as the reactions below) and sends, per girder at each bearing line (each support of continuous girders; each girder end of simple spans), the unfactored DC1 (with the MassDOT utilities, named again as separate items), DC2, DW, the HL-93 live load with IM × g<sub>V</sub>, the pedestrian load and P<sub>DL</sub>, P<sub>LL</sub>, P<sub>min</sub> (bridgeSuite.v1.bearingLoads), for the bearing module's "Pull bearing loads". Not sent: the live load without IM, end rotations and thermal movement (not computed or not inputs here). <b>Last sent:</b> ${(() => { const bl = lastSent(P, 'bearingLoads'); return !pname ? 'not kept per project until the project has a name' : bl ? `${esc(when(bl.producedAt))} (project "${esc(pname)}", from this browser)` : `nothing sent yet for project "${esc(pname)}" from this browser`; })()}.</p>`)}
      ${row('Geometry and reactions', 'to Bridge Substructure Loading', `<div class="fRow"><button type="button" data-ho="subSend">Send to Substructure Loading</button> <label><input type="checkbox" data-ho-opt="geo"${SEND.geo ? ' checked' : ''}> Geometry</label> <label><input type="checkbox" data-ho-opt="rx"${SEND.rx ? ' checked' : ''}> Reactions</label> <button type="button" data-ho="subFile">Export hand-off (JSON)</button></div>
        <p class="note"><b>Geometry</b> (bridgeSuite.v1.superGeometry): spans, support skews and joints, girder count, spacings and overhangs, the deck edges, the deck and haunch, and the girder section (largest depth, flange and web; the depth at each support and the deepest in each span), for Bridge Substructure Loading (Pull geometry from Steel Bridge Design). <b>Reactions</b> (bridgeSuite.v1.superReactions): runs this app's analysis for every girder (G1 to G${nb}) and sends each girder's unfactored DC1, DC2 and DW reactions at every support (kip; the Analysis tab's reactions) for its Pull from PS-Beam / GirderDetail; the MassDOT utilities go as their own values, the LL+IM and pedestrian reactions in the notes, the owner's load rules for information. Each send is kept for this project (${pname ? `"${esc(pname)}"` : 'enter a project name on this tab first'}). Nothing is sent until you click.</p>
        <p class="note"><b>Last sent:</b> ${sent}.</p>`)}
      ${row('Geometry and bearing loads', 'to GRS-IBS Abutment Design', `<div class="fRow"><button type="button" data-ho="grsSend">Send to GRS-IBS Abutment Design</button></div>
        <p class="note">Sends both hand-offs that app pulls, in one click: the geometry and the bearing loads described above. One span only. The concrete end diaphragm is designed there.</p>`)}
    </div></section>`;
  }
  /* DKG (2026-12-09): the deck geometry from Bridge Geometry (header item 6) */
  const DGX = () => window.SBDDeckGeo;
  function dgRow(P) {
    const dg = P.deckGeo, src = dg && dg.source || {}, nw = BX() && DGX() && BX().isNew(DGX().CH, DGX().RX);
    const st = dg ? `<b>Last received:</b> ${dg.use === false ? '<b>not in use</b> (' : ''}pulled from ${esc(src.producer || 'Bridge Geometry')}, produced ${esc(when(src.producedAt))}${src.project ? `, project "${esc(src.project)}"` : ''}; via ${esc(src.via || '?')}, ${esc(when(src.adoptedAt))}: ${dg.spans.length} span${dg.spans.length > 1 ? 's' : ''}, ${dg.spans[0].girders.length} girders${dg.use === false ? ')' : ''}. Used by the 3D view's Export to Revit (<a href="#" data-ho="go3d">3D view</a>).`
      : '<b>Last received:</b> none (the Export to Revit places the bridge flat at an entered elevation).';
    return `<div class="hoRow"><div class="hoWho"><b>Deck geometry</b> <span class="hoTool">from Bridge Geometry (Bridge Geometry.html)</span></div><div class="fRow"><button type="button" data-ho="dgPull">Pull from Bridge Geometry <span class="badge"${nw ? '' : ' hidden'} data-ho-dgnew>new data</span></button> <button type="button" data-ho="dgFile">Import hand-off (JSON)</button>${dg ? ` <button type="button" data-ho="dgDrop">Stop using the deck geometry</button>` : ''}<input type="file" data-ho="dgInput" accept=".json,application/json" hidden></div>
        <p class="note">The top of deck along every girder line, the deck edges and the crown (plan coordinates and elevations, every 5 ft or less), from Bridge Geometry's alignment, profile and cross slope. Only the 3D view's Export to Revit uses it, to place the girders, deck and cross-frames in 3D; no design input or result changes. You see the checks first.</p>
        <p class="note">${st}</p></div>`;
  }
  function showDg() {
    const P = ctx.getP(), pl = pend.pl, c = DGX().check(pl, P), li = a => a.length ? `<ul>${a.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
    pend.ok = !c.err.length;
    dialog(`<h3>Pull deck geometry from Bridge Geometry</h3>
      <p><b>From:</b> ${esc(pl.producer || 'Bridge Geometry')} (${esc(pl.producerFile || 'Bridge Geometry.html')}), produced ${esc(when(pl.producedAt))}${projOf(pl) ? `, project "${esc(projOf(pl))}"` : ''}; via ${esc(pend.via)}.</p>
      <p class="note">Stored in this project for the 3D view's Export to Revit only (it places the bridge on Bridge Geometry's top of deck); no design input or result changes. ${P.deckGeo ? 'It replaces the deck geometry pulled before.' : ''}</p>
      ${c.err.length ? `<div class="err"><b>Cannot pull:</b>${li(c.err)}</div>` : ''}${c.warn.length ? `<div class="warn"><b>Check:</b>${li(c.warn)}</div>` : ''}
      ${c.rows.length ? `<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Item</th><th>This project</th><th>Bridge Geometry</th></tr></thead><tbody>${c.rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${Array.isArray(pl.notes) && pl.notes.length ? `<p class="note"><b>Notes from Bridge Geometry:</b> ${pl.notes.map(esc).join(' ')}</p>` : ''}
      <div class="fRow"><button type="button" data-hod="apply"${c.err.length ? ' disabled' : ''}>Store the deck geometry</button> <button type="button" data-hod="cancel">Cancel</button></div>`);
  }
  let dlg = null, pend = null;
  function dialog(html) {
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'sbdHoDlg'; dlg.style.maxWidth = 'min(760px, 96vw)'; document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { const b = e.target.closest('[data-hod]'); if (!b) return; if (b.dataset.hod === 'cancel') { pend = null; dlg.close(); } else if (b.dataset.hod === 'apply') applyPend(); });
      dlg.addEventListener('change', e => { if (e.target.name === 'hoBasis' && pend) { pend.basis = e.target.value; showLldf(); } }); }
    dlg.innerHTML = html; if (!dlg.open) { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } }
  }
  function showLldf() {
    const P0 = ctx.getP(), gi = ctx.ui().g || 0, T = lovT(), P = T && T.gi === gi ? window.SBDModel.atLine(P0, gi, T.j) : P0, pl = pend.pl, plan = lldfPlan(P, gi, pl, pend.basis), notes = [].concat(Array.isArray(pl.notes) ? pl.notes : [], pl.note ? [pl.note] : []);
    const sameNb = Number(pl.Nb) === Math.round(P.xs.nb), li = a => a.length ? `<ul>${a.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '', g = P.girders[gi];
    pend.plan = plan;
    dialog(`<h3>Pull from LL &amp; DL Distribution</h3>
      <p><b>From:</b> ${esc(pl.producer || 'LL & DL Distribution')} (${esc(pl.producerFile || 'lldf.html')}), produced ${esc(when(pl.producedAt))}${projOf(pl) ? `, project "${esc(projOf(pl))}"` : ''}; via ${esc(pend.via)}.</p>
      <p><b>For:</b> ${esc(g.label || g.id)}, cross-section girder G${plan.j != null ? plan.j + 1 : '?'}${plan.j != null ? ` (${plan.ext ? 'exterior' : 'interior'})` : ''}, the plate girder selected on the Girders &amp; plates tab${T && T.gi === gi ? ` — <b>for line G${T.j + 1} only</b> (the Loads tab's "Entered values for: Line G${T.j + 1} only"; the type's other lines keep their factors)` : ''}.</p>
      <fieldset style="border:0;padding:0;margin:6px 0"><legend><b>Which LL &amp; DL factors to use</b></legend>
        <label style="display:block"><input type="radio" name="hoBasis" value="type"${pend.basis === 'type' ? ' checked' : ''}> Envelope of LL &amp; DL's ${plan.tKey || 'interior / exterior'} girders (default; does not depend on the girder numbering)</label>
        <label style="display:block"><input type="radio" name="hoBasis" value="beam"${pend.basis === 'beam' ? ' checked' : ''}${sameNb ? '' : ' disabled'}> LL &amp; DL's beam with the same number${sameNb ? '' : ' (needs the same number of girders)'}</label></fieldset>
      <p class="note">Basis: lanes per girder; LL &amp; DL includes multiple presence and the skew corrections; the fatigue factors are the one-lane factor ÷ 1.2. ${plan.bySpan ? 'Each span gets LL &amp; DL\'s factors for that span (positive moment and shear, L = span); every pier gets LL &amp; DL\'s envelope over all interior supports (negative moment).' : 'This payload has no per-span factors, so every span gets LL &amp; DL\'s envelope over all spans (positive moment and shear), and every pier its envelope over all interior supports (negative moment).'} The pulled factors replace this girder's factors from the Loads &amp; LLDF tab until you click Stop using pulled factors.</p>
      ${plan.err.length ? `<div class="err"><b>Cannot pull:</b>${li(plan.err)}</div>` : ''}${plan.warn.length ? `<div class="warn"><b>Check:</b>${li(plan.warn)}</div>` : ''}
      ${plan.rows.length ? `<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Factor</th><th>Now in use</th><th>After pull</th></tr></thead><tbody>${plan.rows.map(r => `<tr><td>${esc(r.lbl)}</td><td>${r.old == null ? '—' : f3(r.old)}</td><td>${r.nu == null ? esc(r.keep) : `<b>${f3(r.nu)}</b>`}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${plan.unused.length ? `<p class="note"><b>Not used:</b> ${plan.unused.map(esc).join('; ')}.</p>` : ''}${notes.length ? `<p class="note"><b>Notes from LL &amp; DL:</b> ${notes.map(esc).join(' ')}</p>` : ''}
      <div class="fRow"><button type="button" data-hod="apply"${plan.err.length ? ' disabled' : ''}>Apply these factors</button> <button type="button" data-hod="cancel">Cancel</button></div>`);
  }
  function applyPend() {
    if (pend && pend.kind === 'dg') { if (!pend.ok) return; const P = ctx.getP(); P.deckGeo = DGX().record(pend.pl, pend.via);
      try { BX().markAdopted(DGX().CH, DGX().RX, pend.pl.producedAt); } catch (e) { /* marker only */ }
      pend = null; dlg.close(); ctx.changed(true); return; }
    if (!pend || !pend.plan || pend.plan.err.length) return; const P = ctx.getP(), gi = ctx.ui().g || 0, pl = pend.pl, T = lovT();
    lldfApply(P, gi, pend.plan, null, T && T.gi === gi ? T.j : null, pend.via); try { BX().markAdopted(LLDF.ch, RX, pl.producedAt); } catch (e) { /* marker only */ }
    pend = null; dlg.close(); ctx.changed(true);
  }
  function onClick(e, P, ui) {
    if (onStale(e, P, ui)) return false;   // SHO: a stale banner's button (it calls ctx.changed itself when the project changed)
    const b = e.target.closest && e.target.closest('[data-ho]'); if (!b || b.tagName === 'INPUT') return false;
    return act(b.dataset.ho, P, ui, b, e);
  }
  /* act(a, P, ui, b, e, o): one click action of the card (a = its data-ho); true when the project changed. o (SHO, a stale banner's
     button): { basis } the basis the LL & DL pull opens with (the one recorded). */
  function act(a, P, ui, b, e, o) {
    if (a === 'goAn') { if (e) e.preventDefault(); const t = document.querySelector('#tabBar [data-otab="an"]'); if (t) t.click(); return false; }   // link to the worked factors (CLAUDE.md §6)
    if (!BX()) { alert('The hand-off helper is not available in this browser.'); return false; }
    if (a === 'pmShare') { const r = BX().publish('projectMeta', pmPayload(P), PRODUCER, FILE);
      if (!r.error && HSt()) { recPut(P, 'sent', 'projectMeta', { sig: HSt().pmSig(window.SBDHandoffs, P), at: (r.payload && r.payload.producedAt) || '' }); sentNow(); }   // SHO: what this project sent
      alert(r.error ? 'Could not share project info: ' + r.error : 'Project info shared. Other tools can load it with "Use shared project info".'); return false; }
    if (a === 'pmUse') { const r = BX().read('projectMeta', 'bridge-project-meta', 1);
      if (r.error) { alert(r.empty ? 'No shared project info yet. Click "Share project info" in a tool that has the project filled in.' : 'Cannot use shared project info: ' + r.error); return false; }
      const todo = pmPlan(P, r.payload), from = 'From: ' + BX().describe(r.payload);
      if (!todo.length) { alert('Shared project info has nothing new for this tool.\n\n' + from); return false; }
      if (!confirm('Use shared project info?\n\n' + from + '\n\nThis will overwrite:\n' + todo.map(t => `  ${PM_LBL[t.k]}: "${t.old}" -> "${t.nu}"`).join('\n') + '\n\nBlank shared fields are left unchanged.')) return false;
      todo.forEach(t => { P.project[t.path] = t.nu; });
      if (HSt()) recPut(P, 'loaded', 'projectMeta', { at: r.payload.producedAt || '', sig: 'same' });   // SHO: what this project loaded
      return true; }
    if (a === 'lldfPull') { const r = BX().read(LLDF.ch, LLDF.schema, LLDF.ver);
      if (r.error) { alert(r.empty ? 'Nothing has been published yet. In LL & DL Distribution (lldf.html) click "Send DFs to Design Apps", or use "Import hand-off (JSON)".' : `Cannot use the LL & DL hand-off: ${r.error}`); return false; }
      pend = { pl: r.payload, via: 'shared browser storage', basis: o && o.basis === 'beam' && Number(r.payload.Nb) === Math.round(P.xs.nb) ? 'beam' : 'type' }; showLldf(); return false; }
    if (a === 'lldfFile') { const f = b.parentNode.querySelector('[data-ho="lldfInput"]'); if (f) { f.value = ''; f.onchange = () => { const file = f.files && f.files[0]; if (!file) return;
      BX().importFile(file, LLDF.schema, LLDF.ver, r => { if (r.error) { alert(`Cannot import the hand-off file: ${r.error}`); return; } pend = { pl: r.payload, via: `file ${file.name}`, basis: 'type' }; showLldf(); }); }; f.click(); } return false; }
    if (a === 'lldfDrop') { const T = lovT(), o = T && T.gi === (ui.g || 0) ? window.SBDModel.lineOv(P, T.gi, T.j) : null;   // SBLO: the line's own pull first
      if (o && o.dfPull) { if (!confirm(`Stop using the factors pulled from LL & DL for line G${T.j + 1} only? The line takes the type's factors again (Undo restores them).`)) return false; window.SBDModel.lineOvReset(P, T.gi, T.j, 'dfPull'); return true; }
      const g = P.girders[ui.g || 0]; if (!g || !g.dfPull) return false; if (!confirm(`Stop using the factors pulled from LL & DL for ${g.label || g.id}? Its factors come from the Loads & LLDF tab again (Undo restores them).`)) return false; delete g.dfPull; return true; }
    if (a === 'go3d') { if (e) e.preventDefault(); const t = document.querySelector('#tabBar [data-otab="3d"]'); if (t) t.click(); return false; }
    if (a === 'dgPull' || a === 'dgFile') { if (!DGX()) { alert('The deck geometry reader is not loaded.'); return false; }
      if (a === 'dgPull') { const r = BX().read(DGX().CH, DGX().SCHEMA, DGX().VER);
        if (r.error) { alert(r.empty ? 'Nothing has been sent yet. In Bridge Geometry: Project tab, Hand-offs, "Send to Steel / Prestressed Bridge"; or use "Import hand-off (JSON)".' : `Cannot use the deck geometry hand-off: ${r.error}`); return false; }
        pend = { kind: 'dg', pl: r.payload, via: 'shared browser storage' }; showDg(); return false; }
      const f = b.parentNode.querySelector('[data-ho="dgInput"]'); if (f) { f.value = ''; f.onchange = () => { const file = f.files && f.files[0]; if (!file) return;
        BX().importFile(file, DGX().SCHEMA, DGX().VER, r => { if (r.error) { alert(`Cannot import the hand-off file: ${r.error}`); return; } pend = { kind: 'dg', pl: r.payload, via: `file ${file.name}` }; showDg(); }); }; f.click(); } return false; }
    if (a === 'dgDrop') { if (!P.deckGeo || !confirm('Stop using the deck geometry pulled from Bridge Geometry? The Export to Revit places the bridge flat again (Undo restores it).')) return false; delete P.deckGeo; return true; }
    if (a === 'subSend' || a === 'subFile') { subSend(P, a === 'subFile'); return false; }
    if (a === 'brgSend' || a === 'brgFile') { brgSend(P, a === 'brgFile'); return false; }   // BRG-HO
    if (a === 'grsSend') { grsSend(P); return false; }   // GRSB
    return false;
  }
  /* ---- SHO (2026-11-23): the stale banners (display only; each button is this card's own click action) ----
     staleItems(P): every channel this project has a record of (engine/hostale.js items), with its state; kept while the project text,
     its record, the input-error state and the stored hand-offs are the same.
     staleRefresh(): fills #sbdHoBar (above the output tab's content, every tab: the channels out of date, each with Send / Load) and the
     card's #hoStale (the same banners and each recorded channel's status). Called by index.html after each redraw, by a Send and when
     another tool writes a channel (storage event). */
  const HSt = () => window.SBDHoStale, SHS = () => window.SharedHandoffStale;
  const getRaw = ch => { try { return localStorage.getItem(BX().NS + ch) || ''; } catch (e) { return ''; } };
  /* recPut(P, part, id, rec): the record on the project (hidden property: engine/model.js setRec; header of engine/hostale.js) */
  function recPut(P, part, id, rec) {
    const M = window.SBDModel; if (!SHS() || !M || !M.setRec) return;
    if (!P.handoffs || typeof P.handoffs !== 'object') M.setRec(P, {});
    (part === 'sent' ? SHS().setSent : SHS().setLoaded)(P, id, rec);
  }
  const sentNow = () => { memo.key = null; if (ctx && ctx.sent) ctx.sent(); else staleRefresh(); };
  const WATCH = ['superGeometry', 'superReactions', 'bearingLoads', 'projectMeta', 'lldf'];
  let memo = { key: null, items: [] };
  function staleItems(P) {
    const S = HSt(); if (!S || !SHS() || !BX() || !P) return [];
    if (!P.handoffs && !S.lldfPulls(P).length) return [];   // nothing recorded (every project saved before): no banner
    const raw = {}; WATCH.forEach(c => { raw[c] = getRaw(c); });
    const errs = window.SBDInputCheck ? window.SBDInputCheck.collect(P).errors.length : 0;
    const key = [JSON.stringify(P), JSON.stringify(P.handoffs || null), errs].concat(WATCH.map(c => raw[c])).join('\u0001');
    if (memo.key === key) return memo.items;
    let it = []; try { it = S.items(window.SBDHandoffs, window.SBDModel, P, c => raw[c] || '', errs > 0); } catch (e) { console.warn(e); it = []; }
    memo = { key, items: it };
    return it;
  }
  const STX = { current: 'up to date', stale: 'out of date', unchecked: 'cannot be checked now (input errors, or the stored data is for another bridge or cannot be read)', none: 'the data is no longer in this browser', unknown: '' };
  const btnOf = q => `<button type="button" class="primary" data-hos="${q.id}"${q.gi != null ? ` data-gi="${q.gi}"` : ''}${q.j != null ? ` data-j="${q.j}"` : ''}>${q.btn}</button>`;
  function cardHtml(P) {
    const it = staleItems(P), st = it.filter(q => q.state === 'stale');
    const ban = st.map(q => `<div class="hoStaleN" data-hos-ch="${q.id}${q.gi != null ? '.' + q.gi : ''}${q.j != null ? '.' + q.j : ''}"><div><b>${esc(q.head)}</b>: ${esc(q.msg)}.</div><div class="nBtns">${btnOf(q)}</div></div>`).join('');
    const rows = it.map(q => `<li>${esc(q.head)}: ${q.dir === 'out' ? 'sent' : 'loaded'} ${esc(when(q.dir === 'out' ? q.rec.at : q.rec.pulled || q.rec.at))}${q.rec.via && q.rec.via !== 'shared browser storage' ? ` (${esc(q.rec.via)})` : ''} — <b>${esc(STX[q.state] || q.state)}</b>${q.later ? ` <span class="note">(the shared key now holds a later send, ${esc(when(q.later))})</span>` : ''}</li>`).join('');
    return ban + `<p class="note"><b>This project's hand-offs:</b> ${rows ? '' : 'nothing sent or loaded from this project yet (or only before this app kept a record of it), so no banner is shown.'}</p>${rows ? `<ul class="note hoStList">${rows}</ul>` : ''}`;
  }
  function barHtml(P) {
    const bar = staleItems(P).filter(q => q.state === 'stale'); if (!bar.length) return '';
    return `<div><b>Hand-offs out of date</b> (this project; nothing is sent or loaded until you click):<ul class="hoStList">${bar.map(q => `<li><b>${esc(q.head)}</b>: ${esc(q.msg)} ${btnOf(q)}</li>`).join('')}</ul></div><div class="nBtns"><button type="button" data-hos-go>Hand-offs card</button></div>`;
  }
  function staleRefresh() {
    if (!ctx) return; const P = ctx.getP();
    let c = '', b = ''; try { c = cardHtml(P); b = barHtml(P); } catch (e) { console.warn(e); }
    const el = document.getElementById('hoStale'); if (el && el.innerHTML !== c) el.innerHTML = c;
    const bar = document.getElementById('sbdHoBar'); if (bar) { if (bar.innerHTML !== b) bar.innerHTML = b; bar.hidden = !b; }
  }
  /* onStale(e, P, ui): a stale banner's button = the card's click action (the LL & DL pull: its girder type, and its line when the pull
     was for one line only, chosen first: ctx.pick). True when the click was a banner's. */
  function onStale(e, P, ui) {
    const t = e.target; if (!t || !t.closest) return false;
    if (t.closest('[data-hos-go]')) { e.preventDefault(); if (ctx && ctx.goin) ctx.goin(); return true; }
    const b = t.closest('[data-hos]'); if (!b) return false;
    e.preventDefault(); if (!BX() || !HSt()) { alert('The hand-off helper is not available in this browser.'); return true; }
    const id = b.dataset.hos;
    if (id === 'superGeometry' || id === 'superReactions') { subSend(P, false, [id === 'superGeometry' ? 'geo' : 'rx']); return true; }
    if (id === 'bearingLoads') { brgSend(P, false); return true; }   // BRG-HO
    if (id === 'projectMeta') { act('pmShare', P, ui, b, e); return true; }
    if (id === 'projectMetaIn') { if (act('pmUse', P, ui, b, e)) ctx.changed(true); return true; }
    if (id === 'lldf') { const gi = +b.dataset.gi, j = b.dataset.j != null ? +b.dataset.j : null, g = P.girders[gi]; if (!g) return true;
      const u = j == null ? g.dfPull : ((g.lineOv || {})[String(j)] || {}).dfPull;
      if (ctx.pick) ctx.pick(gi, j);
      act('lldfPull', P, ctx.ui(), b, e, { basis: u && u.source && u.source.basis }); return true; }
    return true;
  }
  /* GXF (2026-11-09): "Send to Substructure Loading" with the Geometry and Reactions boxes (both ticked by default; this page only, not saved).
     Send: each ticked channel is built first (nothing is sent when one fails), then published (channel key, .updatedAt), its .by.<id> copy
     (superGeometry.by.steelbridge; superReactions.by.girderdetail as before) and its per-project copy and GitHub upload (shared/handoff-store.js,
     HANDOFF.md §5.1; producer id steelbridge). Export: one file per ticked channel. */
  const SEND = { geo: true, rx: true };
  async function subSend(P, file, only, quiet) {   // only (SHO, the stale banner's Send): ['geo'] or ['rx'] whatever the boxes; quiet (GRSB, grsSend): returns the text in place of the closing message
    // SBINV (2026-11-10): nothing is sent or exported while the project has a blocking input error (engine/inputcheck.js; the banner lists them)
    const IE = window.SBDInputCheck ? window.SBDInputCheck.collect(P).errors : [];
    if (IE.length) { alert(`Nothing was ${file ? 'exported' : 'sent'}: ${IE.length} input${IE.length > 1 ? 's need' : ' needs'} fixing first.\n\n${IE.slice(0, 12).map(e => '- ' + e.msg).join('\n')}${IE.length > 12 ? `\n… and ${IE.length - 12} more (listed above the results).` : ''}`); return; }
    const todo = only || [SEND.geo && 'geo', SEND.rx && 'rx'].filter(Boolean);
    if (!todo.length) { alert('Tick Geometry, Reactions or both.'); return; }
    const built = {}, errs = [];
    todo.forEach(k => { const r = k === 'geo' ? sgPayload(P) : srPayload(P); if (r.error) errs.push(`${k === 'geo' ? 'Geometry' : 'Reactions (analysis)'}: ${r.error}`); else built[k] = r; });
    if (errs.length) { alert(`Nothing was ${file ? 'exported' : 'sent'}.\n\n${errs.join('\n')}`); return; }
    const sg = {}; if (HSt()) todo.forEach(k => { sg[k] = k === 'geo' ? SHS().sig(built[k].payload) : HSt().rxSig(P); });   // SHO: the sig of what is sent (before the device field)
    const dev = HS() ? HS().deviceName(localStorage) : '';
    todo.forEach(k => { if (dev) built[k].payload.device = dev; });   // §5.1 optional envelope field
    const CH = { geo: GEO, rx: SR };
    if (file) { todo.forEach(k => { const c = CH[k]; BX().exportFile(c.ch, { ...built[k].payload, producedAt: new Date().toISOString() }); }); return; }
    const out = [], pname = String((P.project || {}).name || '').trim();
    for (const k of todo) {
      const c = CH[k], w = BX().publish(c.ch, built[k].payload, PRODUCER, FILE);
      if (w.error) { out.push(`${k === 'geo' ? 'Geometry' : 'Reactions'}: NOT sent: ${w.error} Use "Export hand-off (JSON)" instead.`); continue; }
      try { localStorage.setItem(BX().NS + c.ch + '.by.' + c.id, JSON.stringify(w.payload)); } catch (er) { /* the channel key has it */ }   // per-producer copy (§4.4, §4.14)
      let cl = '';
      if (HS()) { const r = await HS().send({ storage: localStorage, channel: c.ch, producer: GEO.id, payload: w.payload, fetch: (u, i) => window.fetch(u, i) });
        cl = !r.ok ? ` (the per-project copy was not saved: ${r.error})` : !r.pid ? '' : r.cloud && r.cloud.ok ? '; also uploaded to GitHub' : r.cloud && r.cloud.queued ? `; GitHub upload waiting (${r.cloud.error})` : ''; }
      if (sg[k]) recPut(P, 'sent', k === 'geo' ? 'superGeometry' : 'superReactions', { sig: sg[k], at: w.payload.producedAt || '' });   // SHO: what this project sent
      out.push(k === 'geo' ? `Geometry sent: ${built.geo.sum}${cl}.` : `Reactions sent (unfactored, kip, DC1 / DC2 / DW per girder)${cl}:\n${built.rx.sum}`);
    }
    sentNow();   // SHO: the card's "Last sent", the record and the banners
    if (quiet) return out.join('\n\n');   // GRSB
    alert(`${pname ? `Kept for project "${pname}".` : 'This project has no name, so the send is kept only as the latest hand-off (no project). Enter a project name on the Project tab to keep one copy per project.'}\n\n${out.join('\n\n')}\n\nIn Bridge Substructure Loading: Project tab, Hand-offs card, "Pull geometry from Steel Bridge Design" and "Pull from PS-Beam / GirderDetail". Each asks which project first.`);
  }
  /* BRG-HO (2026-11-24): "Send bearing loads to the Elastomeric Bearing module" / "Export hand-off (JSON)": blPayload (HANDOFF.md §4.17)
     published (channel key, .updatedAt), its copy bearingLoads.by.steelbridge and its per-project copy (shared/handoff-store.js, producer id
     steelbridge, §5.1); recorded for the stale banner (handoffs.sent.bearingLoads, sig = rxSig as superReactions). Click only. */
  async function brgSend(P, file, quiet) {   // quiet (GRSB): as subSend
    const IE = window.SBDInputCheck ? window.SBDInputCheck.collect(P).errors : [];
    if (IE.length) { alert(`Nothing was ${file ? 'exported' : 'sent'}: ${IE.length} input${IE.length > 1 ? 's need' : ' needs'} fixing first.\n\n${IE.slice(0, 12).map(e => '- ' + e.msg).join('\n')}`); return; }
    const r = blPayload(P); if (r.error) { alert(`Nothing was ${file ? 'exported' : 'sent'}.\n\nBearing loads (analysis): ${r.error}`); return; }
    const sg = HSt() ? HSt().rxSig(P) : null, dev = HS() ? HS().deviceName(localStorage) : ''; if (dev) r.payload.device = dev;
    if (file) { BX().exportFile('bearingLoads', { ...r.payload, producedAt: new Date().toISOString() }); return; }
    const w = BX().publish('bearingLoads', r.payload, PRODUCER, FILE);
    if (w.error) { alert(`Bearing loads NOT sent: ${w.error} Use "Export hand-off (JSON)" instead.`); return; }
    try { localStorage.setItem(BX().NS + 'bearingLoads.by.' + BL_ID, JSON.stringify(w.payload)); } catch (er) { /* the channel key has it */ }
    let cl = '';
    if (HS()) { const q = await HS().send({ storage: localStorage, channel: 'bearingLoads', producer: BL_ID, payload: w.payload, fetch: (u, i) => window.fetch(u, i) });
      cl = !q.ok ? ` (the per-project copy was not saved: ${q.error})` : !q.pid ? '' : q.cloud && q.cloud.ok ? '; also uploaded to GitHub' : q.cloud && q.cloud.queued ? `; GitHub upload waiting (${q.cloud.error})` : ''; }
    if (sg) recPut(P, 'sent', 'bearingLoads', { sig: sg, at: w.payload.producedAt || '' });
    sentNow();
    if (quiet) return `Bearing loads sent${cl} (unfactored, kip, per girder; P_DL / P_LL with IM):\n${r.sum}`;   // GRSB
    const pname = String((P.project || {}).name || '').trim();
    alert(`${pname ? `Kept for project "${pname}".` : 'This project has no name, so the send is kept only as the latest hand-off (no project). Enter a project name on the Project tab to keep one copy per project.'}\n\nBearing loads sent${cl} (unfactored, kip, per girder; P_DL / P_LL with IM):\n${r.sum}\n\nIn the Elastomeric Bearing Design Module: Project tab, Hand-offs, "Pull bearing loads". It asks which project and which bearing line first.`);
  }
  /* GRSB (2026-12-30): "Send to GRS-IBS Abutment Design": the geometry (subSend) and the bearing loads (brgSend) in one click, the same
     payloads, keys and records as their own buttons (HANDOFF.md §4.19). One span only: that app designs a single-span bridge. */
  async function grsSend(P) {
    if (((P.spans || {}).lengths || []).length !== 1) { alert('Nothing was sent: GRS-IBS Abutment Design takes a bridge of one span.'); return; }
    const g = await subSend(P, false, ['geo'], true); if (!g) return;
    const l = await brgSend(P, false, true), pname = String((P.project || {}).name || '').trim();
    alert(`${pname ? `Kept for project "${pname}".` : 'This project has no name, so the send is kept only as the latest hand-off (no project). Enter a project name on the Project tab to keep one copy per project.'}\n\n${g}\n\n${l || 'Bearing loads: NOT sent (see the message before this one).'}\n\nIn GRS-IBS Abutment Design: Project tab, "Pull from the girder apps".`);
  }
  function init(o) { ctx = o; window.addEventListener('storage', e => { if (!e.key || e.key.indexOf(BX().NS + LLDF.ch) === 0) document.querySelectorAll('[data-ho-new]').forEach(s => { s.hidden = !isNew(); });
      if (DGX() && (!e.key || e.key.indexOf(BX().NS + DGX().CH) === 0)) document.querySelectorAll('[data-ho-dgnew]').forEach(s => { s.hidden = !BX().isNew(DGX().CH, DGX().RX); });   // DKG
      if (!e.key || WATCH.some(c => e.key.indexOf(BX().NS + c) === 0)) staleRefresh(); });   // SHO: the stale banners follow the other tools' sends
    const bar = document.getElementById('sbdHoBar'); if (bar) bar.addEventListener('click', e => { onStale(e, ctx.getP(), ctx.ui()); });   // SHO
    document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.hoOpt) SEND[t.dataset.hoOpt] = !!t.checked; }); }
  window.SBDHandoffUI = { card, onClick, init, staleRefresh, staleItems };
})();
