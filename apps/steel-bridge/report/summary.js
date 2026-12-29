/* apps/steel-bridge/report/summary.js — the governing results of every girder for the Summary output tab (window.SBDSummary). Classic
   script, no DOM. Created 2026-11-09 (engineer: "There is no Summary output tab, we need to add one"; display only).

   Nothing is calculated here. Each module is run through report/data.js compute() (the same build() its own output tab calls, with the
   shared analysis cache of #1260 / the paths PR), one module of one girder per call so that the page can yield between them; the
   module results of a girder are then put through report/builders.js model() (the Report's own governing rows: the values the Report's
   Summary section shows), and each column of the Summary is the governing row of its group(s):
     flexStr / flexSvc / flexProp  the Flexure module's checks (engine/flexure.js rows) split by limit state: Strength I (GS5–GS10),
                                   Service II (GS12, GS13), cross-section proportions (GS1–GS4, GS22). The largest of the three is the
                                   Flexure tab's own governing ratio (its girder() gov), the same selection rule (govern(): a check
                                   in use whose ratio is not a number governs, as Infinity).
     shear     Report groups "Shear & stiffeners: Web panels" and "…: Stations" (GS11, GS16, GS18)
     stiff     "…: Transverse stiffeners", "…: Bearing stiffeners" and "…: Jacking" (SBJACK)
     fat       "Fatigue & studs: Fatigue details" and "…: Flanges, every station" (GS17);  studs  "Fatigue & studs: Studs"
     cn        "Constructibility (deck placement)";  cf  "Cross-frames";  spl  "Field splices";  wd  the three "Welds: …" groups
     defl      "Analysis: SA3 live-load deflection";  rtInv / rtOpr  "Rating: Inventory RF" / "Rating: Operating RF"
   Demands: this project's analysis, or Custom where a tab has "Custom (entered)" chosen (report/data.js src 'tabs', saved with the
   project in P.demandSrc). A hand-off file or the Example chosen on a tab for the page view is not used here (stated on the tab).

   API: MODS (run order), COLS, run(P, gi, modKey) -> part, cells(P, gi, parts) -> girder summary, overall(P, girders) -> verdict. */
(function () {
  'use strict';
  const W = () => window;
  /* the modules, in run order: k = report/data.js want key; cols = the Summary columns it fills; tab = its output tab */
  const MODS = [
    { k: 'an', name: 'Analysis', tab: 'an', cols: ['defl'] },
    { k: 'flex', name: 'Flexure and rating', tab: 'flex', cols: ['flexStr', 'flexSvc', 'flexProp', 'rtInv', 'rtOpr', 'rtVeh', 'md2'] },   // md2: MDSW2, built with the flexure (report/data.js B.c2)   // compute() builds the rating with the flexure (one object)
    { k: 'shear', name: 'Shear & stiffeners', tab: 'shear', cols: ['shear', 'stiff'] },
    { k: 'fat', name: 'Fatigue & studs', tab: 'fat', cols: ['fat', 'studs'] },
    { k: 'cn', name: 'Constructibility', tab: 'cn', cols: ['cn'] },
    { k: 'frm', name: 'Cross-frames', tab: 'cf', cols: ['cf'] },
    { k: 'spl', name: 'Field splices', tab: 'spl', cols: ['spl'] },
    { k: 'wd', name: 'Welds', tab: 'wt', cols: ['wd'] }];
  /* the columns: id, heading, short heading, module group (the chips of the left summary), output tab, rating factor (RF: OK ≥ 1) */
  const COLS = [
    { id: 'flexStr', grp: 'Flexure', head: 'Flexure, Strength I', short: 'Str I', tab: 'flex', what: 'GS5–GS10' },
    { id: 'flexSvc', grp: 'Flexure', head: 'Flexure, Service II', short: 'Svc II', tab: 'flex', what: 'GS12, GS13' },
    { id: 'flexProp', grp: 'Flexure', head: 'Proportions (6.10.2, 6.10.1.7)', short: 'Prop.', tab: 'flex', what: 'GS1–GS4' },
    { id: 'shear', grp: 'Shear', head: 'Shear', short: 'Shear', tab: 'shear', what: 'web panels; GS11, GS16, GS18' },
    { id: 'stiff', grp: 'Stiffeners', head: 'Stiffeners', short: 'Stiff.', tab: 'shear', what: 'transverse, bearing, jacking' },
    { id: 'fat', grp: 'Fatigue', head: 'Fatigue', short: 'Fatigue', tab: 'fat', what: 'FA1–FA3, GS17' },
    { id: 'studs', grp: 'Studs', head: 'Studs', short: 'Studs', tab: 'fat', what: 'SC1, SC2' },
    { id: 'cn', grp: 'Constructibility', head: 'Constructibility', short: 'Constr.', tab: 'cn', what: 'GS14–GS16, OH' },
    { id: 'cf', grp: 'Cross-frames', head: 'Cross-frames / diaphragms', short: 'X-frames', tab: 'cf', what: 'CF1–CF11' },
    { id: 'spl', grp: 'Field splices', head: 'Field splices', short: 'Splices', tab: 'spl', what: 'flange, web' },
    { id: 'wd', grp: 'Welds', head: 'Welds', short: 'Welds', tab: 'wt', what: 'FW1–FW4, TR1–TR4' },
    { id: 'defl', grp: 'Deflection', head: 'LL deflection', short: 'Defl.', tab: 'defl', what: 'SA3' },   // tab 'defl' since DEFL (2026-11-09): the Deflection tab works SA3 (before: 'an')
    { id: 'rtInv', grp: 'Rating', head: 'Rating, Inventory RF', short: 'RF Inv.', tab: 'rt', rf: true },
    { id: 'rtOpr', grp: 'Rating', head: 'Rating, Operating RF', short: 'RF Opr.', tab: 'rt', rf: true }];
  // VEH_COL (2026-11-23): the lowest rating factor of the legal and permit vehicles ticked on the Rating tab; a column only of a project with such
  // vehicles (cols(P), vehOn(P)): without them COLS is the list, no cell is made and every count, table and verdict is as before. RF < 1.0: FAIL, as
  // the HL-93 columns. ALL: COLS and this column (the loops that take whatever cells exist).
  const VEH_COL = { id: 'rtVeh', grp: 'Rating', head: 'Rating, legal / permit RF', short: 'RF L/P', tab: 'rt', rf: true }, ALL = [...COLS, VEH_COL];
  /* MD2_COL (MDSW2, 2026-12-15): MassDOT LRFD Bridge Manual Part I 3.5.3.11 Case II, the sidewalk beams' Strength II flexure (GS6–GS10)
     and shear (GS11, web panels) (ui/flexure.js and ui/shear.js caseII; report/data.js B.c2). A column only of a MassDOT project with a
     sidewalk (md2On); a girder type without a sidewalk beam on its lines: n/a. Any other project: no column, no cell, as before. */
  const MD2_COL = { id: 'md2', grp: 'MassDOT Case II', head: 'MassDOT 3.5.3.11 Case II (Strength II)', short: 'Case II', tab: 'flex', what: 'GS6–GS11' };
  const md2On = P => { const o = ((P || {}).ownerRules || {}).owner || ((P || {}).project || {}).owner, sw = ((P || {}).xs || {}).sidewalks || {}; return o === 'MassDOT' && ['L', 'R'].some(sd => +((sw[sd] || {}).w) > 0); };
  ALL.push(MD2_COL);
  const vehOn = P => { const v = ((P || {}).rating || {}).veh; return !!v && ((Array.isArray(v.on) && v.on.length > 0) || !!(v.permit && v.permit.key)); };
  const cols = P => { const L = vehOn(P) ? [...COLS, VEH_COL] : COLS; return md2On(P) ? [...L, MD2_COL] : L; };   // MDSW2: + MD2_COL (before: vehOn(P) ? ALL : COLS)
  const GROUPS = [...new Set(COLS.map(c => c.grp))];
  /* DK (2026-11-23): the deck slab design (engine/deck.js; the bridge's deck, not a girder's) joins the verdict only where the project has it
     switched on (P.deckDesign.on). It is not a column of the girder table: deckOf(P) -> null (off), or { R, cells, st, gov } with one cell per
     check DK1–DK8 (a ratio over 1.0: fail; DK4 to DK8 with their demand / limit pair dem, cap, DKTS 2026-11-24), or one REVIEW cell when its inputs are in error. overall() counts those cells once for the bridge
     (after at least one girder module has run, so that the verdict is never the deck's alone) and returns them as .deck. DECK_COL / DECK_G:
     the column and "girder" of such a cell where a governing check is named (tab 'dk'). A project without deck design: nothing changes. */
  const DECK_COL = { id: 'deck', grp: 'Deck', head: 'Deck slab', short: 'Deck', tab: 'dk', what: 'DK1–DK8' }, DECK_G = { gi: 0, label: 'bridge deck', deck: true, cells: {} };
  function deckOf(P) {
    const DK = W().SBDDeck; if (!DK || !DK.isOn || !DK.isOn(P)) return null;
    let R; try { R = DK.calc(P); } catch (e) { R = { on: true, err: 'Calculation error: ' + (e && e.message) }; }
    const cells = R.err ? [{ st: 'review', r: null, mod: 'Deck', check: 'Deck design: input error', loc: R.err, tab: 'dk', why: R.err }]
      : R.checks.map(c => ({ st: stOf(c.r, false, false), r: c.r, mod: 'Deck', check: `${c.id} ${c.title}`, loc: c.loc, tab: 'dk', step: c.step, id: c.id, Mu: c.Mu, phiMn: c.phiMn,
          ...(c.Mu == null ? { req: c.req, prov: c.prov, unit: c.unit, dem: c.dem || null, cap: c.cap || null } : {}) }));   // DKTS (2026-11-24): DK4 to DK6 show their demand / limit (before: '—')
    const rank = { fail: 3, review: 2, pass: 1 }, st = cells.reduce((a, q) => (rank[q.st] > rank[a] ? q.st : a), 'pass');
    const gov = cells.filter(q => q.r != null).reduce((a, q) => (!a || gr(q.r) > gr(a.r) ? q : a), null) || cells[0];
    return { R, cells, st, gov };
  }
  /* HYB-1 (engineer decision 2026-12-08): hybCell(P): the AASHTO LRFD 10th Ed. Art. 6.10.1.3 minimum web yield strength of a hybrid project
     (report/builders.js hybReq: F_yw ≥ max(0.70F_yf,max, 36 ksi), the grades as specified; a requirement, no ratio), null for a project
     without a hybrid section. Not a column of the girder table (the grades are the project's, one set for every girder type): overall()
     counts it once for the bridge, after at least one girder module has run (as the deck slab), PASS or FAIL (N.G.), and returns it as .hyb.
     A project without a hybrid section: nothing changes. */
  function hybCell(P) {
    const RB = W().SBDReportBuild; let H = null; try { H = RB && RB.hybReq ? RB.hybReq(P) : null; } catch (e) { H = null; }
    return H ? { st: H.ok ? 'pass' : 'fail', r: null, ok: H.ok, value: H.value, mod: 'Hybrid girder', check: H.check, loc: H.loc, tab: 'sec', need: H.need, Fyw: H.Fyw } : null;
  }
  /* SBDIA (2026-11-10): with a rolled or channel diaphragm as the intermediate bracing (crossframes.dia.on = 'yes') the Cross-frames column
     and chip read "Diaphragms" (checks CF10, CF11, CFD, CFE; CF1 to CF9 are not made). Display only: the column id 'cf' and the group key
     'Cross-frames' (data-sdgrp, the Report's governing group) are unchanged. label(c, P): the column as shown; grpLabel(grp, P): the chip name. */
  const isDia = P => !!(P && W().SBDCrossframes && W().SBDCrossframes.cfDiaOn(P.crossframes || {}));
  const label = (c, P) => c && c.id === 'cf' && isDia(P) ? { ...c, head: 'Diaphragms', short: 'Diaphr.', what: 'CF10, CF11, CFD, CFE', grp: 'Diaphragms' } : c;
  const grpLabel = (grp, P) => grp === 'Cross-frames' && isDia(P) ? 'Diaphragms' : grp;
  /* SBEXC (2026-12-29): xcapOf(list): Art. 2.5.2.7.1 (ui/extcap.js), one entry per exterior girder type whose steel is not that of every interior
     girder type: { gi, label, st: 'pass' | 'review', ok, value (the smallest exterior / interior resistance), check, loc, step (its worked step on
     the Flexure tab) }. No D/C ratio, not a column of the girder table: overall() counts each once. REVIEW, not FAIL, under 1.0: the article
     leaves out a bridge that will not be widened. [] where the exterior lines carry an interior girder's steel (nothing to compare). */
  function xcapOf(list) {
    const X = W().SBDExtCap, seen = new Set(); if (!X) return [];
    return (list || []).filter(G => G && G.xcap && !seen.has(G.gi) && seen.add(G.gi)).map(G => { const R = G.xcap, p = R.gov, k = p && ['gp', 'gn', 'gv'].filter(q => p[q]).sort((a, b) => p[a].k - p[b].k)[0];
      return { gi: G.gi, label: G.label, st: R.ok ? 'pass' : 'review', ok: R.ok, r: null, value: X.value(R), check: 'Art. 2.5.2.7.1: exterior girder capacity not less than the interior girder\'s', loc: X.line(R), mod: 'Flexure', tab: 'flex', step: k ? `xc.${p.ii}.${k}.k` : null }; });
  }
  const modOf = col => MODS.find(m => m.cols.includes(col));
  /* the Report's governing groups (report/builders.js model().gov[].grp) of each column */
  const GRP = { shear: /^Shear & stiffeners: (Web panels|Stations)$/, stiff: /^Shear & stiffeners: ((Transverse|Bearing) stiffeners|Jacking)$/, fat: /^Fatigue & studs: (Fatigue details|Flanges, every station)$/,
    studs: /^Fatigue & studs: Studs$/, cn: /^Constructibility/, cf: /^Cross-frames$/, spl: /^Field splices$/, wd: /^Welds: /, defl: /^Analysis: SA3/, rtInv: /^Rating: Inventory RF$/, rtOpr: /^Rating: Operating RF$/, rtVeh: /^Rating: Legal and permit RF$/ };
  const FLEX_CLS = id => /^GS1[23]$/.test(id) ? 'flexSvc' : /^GS([1-4]|22)$/.test(id) ? 'flexProp' : 'flexStr';
  const gr = r => (isFinite(r) ? r : Infinity);   // engine/flexure.js gr(): a ratio that is not a number governs

  /* run(P, gi, k): one module of one girder (report/data.js compute with want = that module), as the module's tab calculates it */
  function run(P, gi, k) {
    const t0 = Date.now(), want = { [k]: true };
    let B; try { B = W().SBDReportData.compute(P, gi, { src: 'tabs', want }); } catch (e) { return { k, err: { [k]: 'Calculation error: ' + (e && e.message) }, t: Date.now() - t0 }; }
    const part = { k, err: { ...B.err }, t: Date.now() - t0, custom: B.custom, src: B.src };
    ['an', 'flex', 'rating', 'flexSame', 'c2', 'xcap', 'shear', 'fat', 'cn', 'frm', 'spl', 'wd', 'sup'].forEach(q => { if (B[q] !== undefined && B[q] !== null) part[q] = B[q]; });
    if (k !== 'an' && k !== 'flex' && k !== 'spl') delete part.an;   // only the modules that read it (deflection; flexure's report rows)
    return part;
  }

  /* cell of a Summary column from Report rows or a flexure check */
  const stOf = (r, rf, warn) => rf ? (!isFinite(r) ? 'review' : r < 1 - 1e-9 ? 'fail' : 'pass') : !isFinite(r) ? 'review' : r > 1 + 1e-9 ? 'fail' : warn ? 'review' : 'pass';
  const tabStep = key => { const s = String(key || ''), i = s.indexOf('/'); return i < 0 ? { scope: '', step: s } : { scope: s.slice(0, i), step: s.slice(i + 1) }; };

  /* md2Cell(B, c) (MDSW2): the Case II cell, the largest ratio of its flexure (B.c2.f, the Flexure tab's Case II card) and shear (B.c2.s,
     the Shear & stiffeners tab's: the stations' GS11 and the web panels); n/a without a sidewalk beam on this girder type's lines */
  function md2Cell(B, c) {
    const C = B.c2, e = B.err && B.err.md2;
    if (!C) return e ? { st: 'review', tab: c.tab, why: e, check: 'MassDOT Case II: calculation error', loc: e } : { st: 'na', tab: c.tab, why: 'No MassDOT 3.5.3.11 sidewalk beam on this girder type\'s lines (Case II applies to the sidewalk beams), or the demands are not this project\'s analysis.' };
    const cand = [], F = C.f, S = C.s;
    if (F && F.err) return { st: 'review', tab: 'flex', why: F.err, check: 'MassDOT Case II flexure: error', loc: F.err };
    if (F && F.gov) cand.push({ r: F.gov.gov.ratio, mod: 'Flexure', check: `${F.gov.gov.id} ${F.gov.gov.title} (Strength II, Case II)`, loc: /x = /.test(F.gov.name) ? F.gov.name : `${F.gov.name}, x = ${(+F.gov.x).toFixed(2)} ft`, tab: 'flex', scope: 'fxc2@' + F.rows.indexOf(F.gov), step: F.gov.gov.step ? 'c2-' + F.gov.gov.step : null });
    if (S && !S.err && S.stGov) cand.push({ r: S.stGov.gov.ratio, mod: 'Shear', check: 'GS11 Shear, V_u ≤ φ_vV_n (Strength II, Case II)', loc: S.stGov.name, tab: 'shear', scope: 'shc2@' + S.stations.indexOf(S.stGov), step: 'c2-sh.ok' });
    if (S && !S.err && S.gm && S.gm.dem && S.panels && S.panels.gov) cand.push({ r: S.panels.gov.r, mod: 'Shear', check: 'Web panel V_u ≤ φ_vV_n (6.10.9; Strength II, Case II)', loc: `Panel ${(+S.panels.gov.p).toFixed(2)}–${(+S.panels.gov.q).toFixed(2)} ft`, tab: 'shear', scope: '', step: null });
    if (!cand.length) return { st: 'na', tab: c.tab, why: S && S.err ? S.err : 'No Case II check applies.' };
    const b = cand.reduce((a, q) => (!a || gr(q.r) > gr(a.r) ? q : a), null);
    return { st: stOf(b.r, false, false), r: b.r, rf: null, mod: b.mod, check: b.check, loc: b.loc, tab: b.tab, key: null, scope: b.scope, step: b.step, nWarn: 0 };
  }
  /* cells(P, gi, parts): the Summary of girder gi from its module results (parts: { modKey: part }); a module not in parts is "not run" */
  function cells(P, gi, parts) {
    const g = P.girders[gi] || {}, out = { gi, label: g.label || g.id || `G${gi + 1}`, cells: {}, warn: [], notes: [], err: {} };
    const B = { P, g: gi, src: 'analysis', pl: null, plName: '', err: {}, girder: P.girders[gi] || P.girders[0], t: {}, custom: null };
    Object.values(parts || {}).forEach(p => { Object.assign(B.err, p.err || {}); if (p.custom) B.custom = p.custom; Object.keys(p).forEach(q => { if (!['k', 'err', 't', 'custom', 'src'].includes(q)) B[q] = p[q]; }); });
    out.err = { ...B.err };
    let M = null; try { M = W().SBDReportBuild.model(B, { detail: 'gov', cells: true }); } catch (e) { out.warn.push('Summary: the report model failed: ' + (e && e.message)); }
    if (B.xcap && !B.xcap.same) out.xcap = B.xcap;   // SBEXC (2026-12-29): xcapOf()
    const gov = M ? M.gov : []; out.gov = gov;   // the Report's governing rows (the girder elevation figure, engine/tabgraphics-b.js summary)
    cols(P).forEach(c => {
      const m = modOf(c.id);
      if (!parts || !parts[m.k]) { out.cells[c.id] = { st: 'notrun', tab: c.tab }; return; }
      if (/^flex/.test(c.id)) { out.cells[c.id] = flexCell(B, c); return; }
      if (c.id === 'md2') { out.cells.md2 = md2Cell(B, c); return; }   // MDSW2
      const rows = gov.filter(q => GRP[c.id].test(q.grp || ''));
      if (!rows.length) { const e = errOf(B, m.k, c.id); out.cells[c.id] = { st: 'na', tab: c.tab, why: e }; return; }
      const best = rows.reduce((b, q) => (!b || (c.rf ? q.rf < b.rf : gr(q.r) > gr(b.r)) ? q : b), null), v = c.rf ? best.rf : best.r;
      const ks = tabStep(best.key);
      // a Warning item of the module (Welds TR4, a cross-frame warning) that is not the governing ratio: REVIEW, the value unchanged
      const wItems = c.id === 'wd' && B.wd && B.wd.C ? B.wd.C : c.id === 'cf' && B.frm && B.frm.C ? B.frm.C : null, nW = wItems ? wItems.reduce((a, k) => a + k.items.filter(it => it.st === 'warn').length, 0) : 0;
      // SBDLV (2026-12-03): an LL deflection over the optional criterion with no owner rule (engine status 'review'): REVIEW, not FAIL
      out.cells[c.id] = { st: best.status === 'review' && isFinite(v) ? 'review' : stOf(v, c.rf, best.status === 'warn' || nW > 0), nWarn: nW, r: c.rf ? null : best.r, rf: c.rf ? best.rf : null, mod: best.mod, check: best.check, loc: best.loc, tab: c.tab, key: best.key || null, scope: ks.scope, step: ks.step, grp: best.grp };
    });
    // warnings of the modules (the Report's own list) and those not in a group's ratio
    if (M && M.sections) M.sections.forEach(s => (s.subs || []).forEach(q => (q.items || []).forEach(it => { if (it.type === 'note' && it.warn && /^Welds: |Not evaluated/.test(it.text || '')) out.warn.push(it.text); })));
    if (B.frm && B.frm.C) B.frm.C.forEach(c => c.items.forEach(it => { if (it.st === 'warn') out.warn.push(`${isDia(P) ? 'Diaphragms' : 'Cross-frames'}: ${c.id} ${c.title}, ${it.loc}: Warning.`); }));
    if (B.an && B.an.warnings) B.an.warnings.forEach(w => out.warn.push('Analysis: ' + (w.msg || w)));
    if (B.flex && !B.flex.err && W().SBDProportions) { const PS = W().SBDProportions.summary(B.flex.rows);
      if (PS && PS.warn.length) [...new Set(PS.warn.map(q => q.id))].forEach(id => { const L = PS.warn.filter(q => q.id === id); out.warn.push(`Flexure: ${id} at ${L.length} location(s), e.g. ${L[0].row.name}: ${L[0].c.na}`); }); }
    if (B.flex && B.flex.oos) out.warn.push('Flexure: a positive-flexure location has its plastic neutral axis below the web (outside Table D6.1-1): GS5 and GS6 are not reported for that span.');
    if (B.wd && B.wd.C) B.wd.C.forEach(c => c.items.forEach(it => { if (it.st === 'warn' || it.st === 'adv') out.warn.push(`Welds: ${c.id} ${it.loc}: ${it.st === 'warn' ? 'Warning' : 'Advisory'}${it.note ? ' (' + it.note + ')' : ''}.`); }));
    if (B.spl && B.spl.list) B.spl.list.forEach(s => (s.warn || []).forEach(w => out.warn.push(`Field splices: ${s.name}: ${w}`)));
    out.warn = [...new Set(out.warn)];
    try { out.own = ownerItems(B); } catch (e) { out.own = []; }   // OWV (2026-12-10)
    // F6 (2026-11-19): span-to-depth guidance (2.5.2.6.3, optional): a note only; not a column, chip, ratio, status or verdict count
    { const AD = W().SBDAutoDesign; if (AD && AD.depthFlag) { try { const q = AD.depthFlag(P, gi); if (q) out.depth = q; } catch (e) { /* informational only */ } } }
    return out;
  }
  /* OWV (2026-12-10, engineer: "a feature ... indicating what waivers or approvals we need from the bridge owner ... everything where we don't
     meet the applicable bridge manual"; scope decided 2026-12-10: the owner geometry warnings and every check that fails an owner-manual rule,
     even where AASHTO also fails). ownerItems(B): one girder's check items (B: the merged module results, as cells() and the Report build them)
     that are FAIL or Warning under a rule of the owner's manual: [{ mod, tab, id, title, loc, st: 'fail' | 'warn', ref }]. An item is the
     owner's when its card is marked src 'DOT' or its citation (card ref, or the item location for the splice gap) names the owner's manual
     (SBDOwners cite, e.g. "RIDOT BDM 9.4.1.4"); a card whose limit is AASHTO's with the owner's parameter (e.g. SC3) is counted too.
     Also: the live load deflection under the owner's rule (status fail / warn), the owner's design rating target not met, and the analysis
     warnings that cite the owner (the construction live load minimum). The owner geometry warnings (bridge level) are added by the callers
     (SBDOwnerGeo.check). [] for AASHTO. Display only: never in a ratio, status or the verdict. */
  function ownerItems(B) {
    const O = W().SBDOwners, own = ((B.P || {}).ownerRules || {}).owner; if (!O || !own || own === 'AASHTO') return [];
    const fmt = (x, d) => (isFinite(+x) ? W().SharedUnits.fmt(+x, d) : '—');
    const sh = (O.RULES.owners[own] || {}).short || own, has = t => String(t || '').includes(sh), out = [];
    const cards = (mod, tab, L) => (L || []).forEach(c => (c.items || []).forEach(it => { if (it.st !== 'fail' && it.st !== 'warn') return;
      if (!(c.src === 'DOT' || has(c.ref) || has(it.loc))) return;
      out.push({ mod, tab, id: c.id, title: c.title, loc: it.loc || '', st: it.st, ref: has(c.ref) ? c.ref : has(it.loc) ? `${c.ref}; ${sh}` : c.ref }); }));
    if (B.shear) { cards('Shear & stiffeners', 'shear', B.shear.tsC); cards('Shear & stiffeners', 'shear', B.shear.bsC); cards('Shear & stiffeners', 'shear', B.shear.jkC); }
    if (B.fat) { cards('Fatigue', 'fat', B.fat.FC); cards('Studs', 'fat', B.fat.SCC); }
    if (B.frm) cards(isDia(B.P) ? 'Diaphragms' : 'Cross-frames', 'cf', B.frm.C);
    if (B.wd) cards('Welds', 'wt', B.wd.C);
    if (B.spl && B.spl.list) B.spl.list.forEach(q => cards(`Field splices, ${q.name}`, 'spl', q.CK));
    if (B.flex && !B.flex.err && B.flex.rows) { const by = {};
      B.flex.rows.forEach(r => (r.checks || []).forEach(c => { if (!has(c.ref)) return;
        const bad = c.warn || c.ok === false || (c.inUse !== false && c.na == null && isFinite(c.ratio) && c.ratio > 1 + 1e-9); if (!bad) return;
        const z = by[c.id] || (by[c.id] = { c, n: 0, at: r.name, fail: false }); z.n++; if (!c.warn) z.fail = true; }));
      Object.values(by).forEach(z => out.push({ mod: 'Flexure', tab: 'flex', id: z.c.id, title: z.c.title, loc: `${z.n} location${z.n > 1 ? 's' : ''}, e.g. ${z.at}`, st: z.fail ? 'fail' : 'warn', ref: z.c.ref })); }
    if (B.an && B.an.lld) B.an.lld.forEach(q => { if (!q.own || (q.status !== 'fail' && q.status !== 'warn')) return;
      out.push({ mod: 'Deflection', tab: 'defl', id: 'SA3', title: `Live load deflection ${fmt(q.d, 2)} in against L/${q.status === 'warn' && q.pref ? q.pref : q.ratio} = ${fmt(q.status === 'warn' && q.limP ? q.limP : q.lim, 2)} in${q.status === 'warn' ? ' (the owner\'s preferred limit)' : ''}`, loc: `span ${q.k + 1}`, st: q.status, ref: q.own.cite }); });
    const Rs = B.rating && B.rating.sum; if (Rs && Rs.target && Rs.tgt) [['inv', 'HL-93 Inventory'], ['fat', 'Fatigue']].forEach(([k, t]) => { const q = Rs.tgt[k]; if (q && q.pass === false)
      out.push({ mod: 'Rating', tab: 'rt', id: 'RT', title: `Owner design rating target, ${t}: RF ${fmt(q.rf, 2)} < ${fmt(q.need, 2)}`, loc: '', st: 'fail', ref: Rs.target.cite }); });
    if (B.an && B.an.warnings) B.an.warnings.forEach(w => { const t = String((w && w.msg) || w); if (has(t)) out.push({ mod: 'Analysis', tab: 'an', id: '', title: t, loc: '', st: 'warn', ref: sh }); });
    return out;
  }
  /* OWV: ownerGroup(items): the items of one check (mod, id, title, status, citation) as one row: { ...first, locs: [locations], where:
     the first three locations and "+ n more" } */
  function ownerGroup(L) {
    const by = new Map(); (L || []).forEach(q => { const k = [q.mod, q.id, q.title, q.st, q.ref].join('|'), z = by.get(k);
      if (z) { if (q.loc && !z.locs.includes(q.loc)) z.locs.push(q.loc); } else by.set(k, { ...q, locs: q.loc ? [q.loc] : [] }); });
    return [...by.values()].map(z => ({ ...z, where: z.locs.length > 3 ? `${z.locs.length} items: ${z.locs.slice(0, 3).join('; ')}; + ${z.locs.length - 3} more` : z.locs.join('; ') }));
  }
  function errOf(B, k, col) {
    const e = B.err[k] || (k === 'flex' ? B.err.rt : '') || B.err.an || '';
    if (e) return e;
    if (col === 'defl') return 'No live-load deflection limit checked (the owner rule or the Analysis settings: optional criterion, 2.5.2.6.2).';
    if (col === 'spl') return 'No field splice on this girder.';
    if (col === 'cf') return isDia(B.P) ? 'No diaphragm check with a ratio.' : 'No cross-frame check with a ratio.';
    return 'No check with a ratio.';
  }
  /* flexCell(B, col): the governing flexure check of one limit state over every location (the Flexure tab's rows) */
  function flexCell(B, c) {
    const F = B.flex; if (!F || F.err) return { st: 'na', tab: 'flex', why: (F && F.err) || B.err.flex || B.err.rt || B.err.an || 'Not calculated.' };
    let best = null;
    F.rows.forEach((r, i) => r.checks.forEach(k => { if (!(k.inUse && k.na == null && k.ratio !== undefined) || FLEX_CLS(k.id) !== c.id) return; if (!best || gr(k.ratio) > gr(best.k.ratio) || (gr(k.ratio) === gr(best.k.ratio) && W().SBDFlexure.rowCmp(r, best.r, q => FLEX_CLS(q.id) === c.id) > 0)) best = { r, i, k }; }));   // DUCT: a tie, the next ratio
    if (!best) return { st: 'na', tab: 'flex', why: c.id === 'flexSvc' ? 'No Service II check in use.' : 'No check in use.' };
    const f = (x, d) => W().SharedUnits.fmt(x, d);
    return { st: stOf(best.k.ratio, false, false), r: best.k.ratio, mod: 'Flexure', check: `${best.k.id} ${best.k.title}`, loc: `${best.r.name}${best.r.x != null && !/x = /.test(best.r.name) ? `, x = ${f(best.r.x, 2)} ft` : ''}`,
      tab: 'flex', key: `flex@${best.i}/${best.k.step}`, scope: 'flex@' + best.i, step: best.k.step, grp: c.head };
  }

  /* overall(P, list): counts of PASS / FAIL / REVIEW over every girder and column run, the governing check (the largest demand / capacity
     ratio that is a number; with no ratio, the smallest RF), the cells whose ratio is not a number (nan: REVIEW), and each column's
     governing girder */
  function overall(P, list) {
    const n = { pass: 0, fail: 0, review: 0, na: 0, notrun: 0 }, nan = []; let top = null, low = null;
    const byCol = {};
    list.forEach(G => ALL.forEach(c => { const q = G.cells[c.id]; if (!q) return; n[q.st] = (n[q.st] || 0) + 1;
      if (q.r != null && !isFinite(q.r) && q.st !== 'notrun') nan.push({ G, c, q });
      if (q.r != null && isFinite(q.r) && (!top || q.r > top.q.r)) top = { G, c, q };   // the governing check: the largest ratio that is a number (one that is not: REVIEW, listed apart)
      if (q.rf != null && isFinite(q.rf) && (!low || q.rf < low.q.rf)) low = { G, c, q };
      const b = byCol[c.id], v = c.rf ? q.rf : q.r;
      if (q.st === 'notrun' || q.st === 'na') { if (!b) byCol[c.id] = { G, c, q }; return; }
      if (!b || b.q.st === 'notrun' || b.q.st === 'na' || (c.rf ? v < (b.c.rf ? b.q.rf : b.q.r) : gr(v) > gr(b.q.r))) byCol[c.id] = { G, c, q }; }));
    // DK: the deck slab checks, once for the bridge, when the project has them on and a girder module has run
    const deck = deckOf(P), ran = list.some(G => Object.values(G.cells || {}).some(q => q && q.st !== 'notrun')), deckIn = !!deck && ran;
    if (deckIn) deck.cells.forEach(q => { n[q.st] = (n[q.st] || 0) + 1;
      if (q.r != null && !isFinite(q.r)) nan.push({ G: DECK_G, c: DECK_COL, q });
      if (q.r != null && isFinite(q.r) && (!top || q.r > top.q.r)) top = { G: DECK_G, c: DECK_COL, q }; });
    if (deckIn) byCol.deck = { G: DECK_G, c: DECK_COL, q: deck.gov };
    // HYB-1 (2026-12-08): the Art. 6.10.1.3 minimum web yield strength of a hybrid project, once for the bridge (pass / fail), when a girder module has run
    const hyb = hybCell(P), hybIn = !!hyb && ran;
    if (hybIn) n[hyb.st] = (n[hyb.st] || 0) + 1;
    // SBEXC (2026-12-29): the exterior girder capacity, Art. 2.5.2.7.1, once per exterior girder type whose steel is not the interior girders' (pass / review)
    const xcap = xcapOf(list); xcap.forEach(q => { n[q.st]++; });
    const verdict = n.fail ? 'FAIL' : n.review ? 'REVIEW' : n.pass ? 'PASS' : '—';
    return { n, top, low, nan, byCol, verdict, gov: top || low, ...(deck ? { deck, deckIn } : {}), ...(hyb ? { hyb, hybIn } : {}), ...(xcap.length ? { xcap } : {}) };
  }
  /* grpStat(list, grp): one chip of the left summary: the columns of a module group over every girder */
  function grpStat(list, grp) {
    const cols = ALL.filter(c => c.grp === grp && ((c !== VEH_COL && c !== MD2_COL) || list.some(G => G.cells[c.id]))), all = [];
    list.forEach(G => cols.forEach(c => { const q = G.cells[c.id]; if (q) all.push({ G, c, q }); }));
    const run = all.filter(z => z.q.st !== 'notrun'), real = run.filter(z => z.q.st !== 'na');
    const rf = cols.every(c => c.rf);
    const gov = real.reduce((b, z) => (!b ? z : rf ? (z.q.rf < b.q.rf ? z : b) : (gr(z.q.r) > gr(b.q.r) ? z : b)), null);
    const st = !all.length || run.length < all.length && !real.length ? 'notrun' : !real.length ? 'na' : real.some(z => z.q.st === 'fail') ? 'fail' : real.some(z => z.q.st === 'review') ? 'review' : 'pass';
    return { grp, cols, all, gov, st, partial: run.length < all.length };
  }

  /* weight(P, parts by girder): the girder steel weight of each plate girder from its analysis (engine/analysis.js: Σ w_s ℓ, the DC1 girder
     steel with the detail allowance, worked in the Analysis tab's step eq.DC1steel), kip; null where the analysis has not run */
  function weight(an) { return an && an.segs && an.wSteel ? an.segs.reduce((a, s, i) => a + an.wSteel[i] * (s.x1 - s.x0), 0) : null; }

  /* units(P) (SB-2 PR 2, 2026-11-12; engineer: each girder type is checked on every line assigned to it): [{ u, gi, j, P }] — type gi on
     line j, P the project as seen with the type on that line (SBDModel.atLine; the type's design line is the project itself). A type with
     no line assigned is worked on its design line, as before. In type order, each type's lines ascending. */
  function units(P) {
    const M = W().SBDModel, out = [];
    (P.girders || []).forEach((g, gi) => { const L = M && M.typeLines ? M.typeLines(P, gi) : [];
      (L.length ? L : [M && M.designLine ? M.designLine(P, g) : null]).forEach(j => out.push({ u: out.length, gi, j, P: j == null ? P : M.atLine(P, gi, j) })); });
    return out;
  }
  /* merge(P, gi, us): the summary of type gi from those of its lines (us: [{ j, G }] where G = cells() of the type on line j): each column the
     line whose value governs (the largest ratio, a ratio not a number first, or the smallest RF; a run before a check not run / not
     applicable), its cell with ln = that line. One line: that line's summary itself, unchanged. */
  function merge(P, gi, us) {
    const g = P.girders[gi] || {}, lab = g.label || g.id || `G${gi + 1}`, J = us.filter(q => q.G);
    if (!J.length) return null;
    if (J.length === 1) return J[0].G;   // one line: its summary unchanged (the line is the type's design line, or the only one)
    const out = { gi, label: lab, cells: {}, warn: [], notes: [], err: {}, lines: J.map(q => q.j), byLine: J.map(q => ({ j: q.j, cells: q.G.cells })) };
    ALL.forEach(c => { let b = null;
      J.forEach(q => { const x = q.G.cells[c.id]; if (!x) return; const v = c.rf ? x.rf : x.r;
        const rank = z => z.st === 'notrun' ? 0 : z.st === 'na' ? 1 : 2;
        if (!b || rank(x) > rank(b.x) || (rank(x) === 2 && rank(b.x) === 2 && (c.rf ? v < b.x.rf : gr(v) > gr(b.x.r)))) b = { x, j: q.j }; });
      if (b) out.cells[c.id] = { ...b.x, ln: b.j }; });
    const top = J.reduce((b, q) => { const r = Math.max(-Infinity, ...COLS.filter(c => !c.rf).map(c => { const x = q.G.cells[c.id]; return x && x.st !== 'notrun' && x.st !== 'na' ? gr(x.r) : -Infinity; })); return !b || r > b.r ? { q, r } : b; }, null);
    out.gov = (top ? top.q.G : J[0].G).gov; out.govLine = top ? top.q.j : J[0].j; if (J[0].G.depth) out.depth = J[0].G.depth; { const x = J.find(q => q.G.xcap); if (x) out.xcap = x.G.xcap; }   // F6: per girder type
    const wl = new Map(); J.forEach(q => (q.G.warn || []).forEach(w => { if (!wl.has(w)) wl.set(w, []); wl.get(w).push(q.j); }));   // a warning of several lines listed once, with its lines
    wl.forEach((js, w) => out.warn.push(`${js.map(j => 'G' + (j + 1)).join(', ')}: ${w}`));
    J.forEach(q => { Object.entries(q.G.err || {}).forEach(([k, v]) => { if (!out.err[k]) out.err[k] = v; }); });
    out.own = J.flatMap(q => (q.G.own || []).map(x => ({ ...x, ln: q.j })));   // OWV (2026-12-10): each line's owner items, with its line
    return out;
  }
  /* govLine(byLine) (SBGL, 2026-11-25, engineer's request; display only): the governing line of a girder type from the Summary cells of each
     of its lines (byLine: [{ j, cells }], merge()'s byLine or one entry per line): the line with the highest controlling ratio (the largest
     demand / capacity of the type's checks, the D/C columns; a ratio not a number counts as the largest, as in merge(); the rating factor
     columns are not ratios and are left out); on a tie the next largest ratio of each line decides, and so on; a full tie: the first line.
     null while a line has a check not run yet (the governing line is not known) or with no line. Returns { j, r, col, ratios }. */
  function govLine(byLine) {
    const L = (byLine || []).filter(q => q && q.cells); if (!L.length) return null;
    if (L.some(q => Object.values(q.cells).some(x => x && x.st === 'notrun'))) return null;
    const rs = L.map(q => { const v = COLS.filter(c => !c.rf).map(c => { const x = q.cells[c.id]; return x && x.st !== 'na' && x.r != null ? { r: gr(x.r), c } : null; }).filter(Boolean).sort((a, b) => b.r - a.r);
      return { j: q.j, v }; });
    const cmp = (a, b) => { for (let i = 0; i < Math.max(a.v.length, b.v.length); i++) { const x = a.v[i] ? a.v[i].r : -Infinity, y = b.v[i] ? b.v[i].r : -Infinity; if (x !== y) return y - x > 0 ? 1 : -1; } return a.j - b.j; };
    const best = rs.slice().sort(cmp)[0];
    return { j: best.j, r: best.v.length ? best.v[0].r : NaN, col: best.v.length ? best.v[0].c.id : null, ratios: rs.map(q => ({ j: q.j, r: q.v.length ? q.v[0].r : NaN })) };
  }
  window.SBDSummary = { govLine, units, merge, weight, MODS, COLS, ALL, cols, vehOn, md2On, MD2_COL, GROUPS, run, cells, overall, grpStat, modOf, FLEX_CLS, label, grpLabel, deckOf, DECK_COL, DECK_G, hybCell, xcapOf, ownerItems, ownerGroup };
})();
