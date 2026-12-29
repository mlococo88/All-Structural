/* apps/steel-bridge/ui/fatigue.js — the "Fatigue & studs" input tab and the "Fatigue & studs" output tab (window.SBDFatigueUI), from
   engine/fatigue.js and engine/studs.js. Classic script; needs SharedSteps, SharedUnits, SBDModel, SBDOwners, SBDSections, SBDFlexure,
   SBDShear, SBDStiffeners, SBDFatigue, SBDStuds.

   Inputs (saved in the project, P.fatigue and P.studs): the traffic and fatigue limit state, the flange detail categories (GS17), the
   distortion-induced fatigue details, the studs, the field splice plates, the b_eff option (bridge-wide as GirderDetail, or per girder) and
   the pitch zones (empty: the zones of the hand-off file, or GirderDetail's built-in zones in the example).
   Demands (until the analysis module lands), as the Flexure and Shear tabs: either
     - "Example": GirderDetail's built-in Fatigue details (GM.fa.def rows) and Shear connectors zones and regions (GM.sc.def), with this
       project's fatigue settings, studs, deck and b_eff; GS17 needs a file; or
     - a hand-off file (schema stgirder-external-demands, GirderDetail → ST-Girder): GS17 at every station GirderDetail checks; the fatigue
       details of this girder (engine/fatigue.js detailsFromPayload); the studs per zone and region as GirderDetail sends them (fromPayload),
       with this project's stud inputs, splices and pitch zones where entered (V_f of a zone entered here: the largest V_FAT,pos − V_FAT,neg
       of the file's stations in the zone); or
     - "This project's analysis" (fromAnalysis, below).
   The default (2026-10-30, report wiring PR): this project's analysis when the project is complete (SBDAnalysis.ready), else the
   example; the line at the top of the tab names the source in use. The demand choice is saved with the project (P.demandSrc; a hand-off file is not).

   inputs(P, h, ui) / onClick(e, P, ui) for the input tab; render(host, ctx) for the output tab, ctx = { P, g }; build(ctx) (tests). */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (x, d) => window.SharedUnits.fmt(x, d);
  const S = { src: null, pl: null, plName: '', R: null, key: '', err: '', sel: null };
  /* the demand source (added 2026-10-30, report wiring PR): the one chosen (S.src), else the default: this project's analysis when the
     project is complete (SBDAnalysis.ready), else the example */
  const rdOf = ctx => (window.SBDAnalysis && window.SBDAnalysis.ready ? window.SBDAnalysis.ready(ctx.P, ctx.P.girders[ctx.g] ? ctx.g : 0) : { ok: false, why: ['The analysis module is not loaded.'] });
  // the choice made on the tab is saved with the project (P.demandSrc.fat, custom demands PR 2026-11-01; a hand-off file only for the page view)
  const srcOf = ctx => S.src || (window.SBDCustomDemands && window.SBDCustomDemands.srcGet(ctx.P, 'fat')) || (rdOf(ctx).ok ? 'analysis' : 'example');
  const cls = r => Number.isNaN(r) || r === Infinity ? 'fx-ng' : !isFinite(r) ? '' : r > 1 + 1e-9 ? 'fx-ng' : r >= 0.9 ? 'fx-hi' : 'fx-ok';
  const rt3 = v => Number.isNaN(v) ? 'error: ratio is NaN' : v === Infinity ? '∞' : fmt(v, 3);   // SB2-R2
  const CATS = ['A', 'B', "B'", 'C', "C'", 'D', 'E', "E'"], ct = c => String(c).replace(/'/g, '′');

  /* ---------- input tab ---------- */
  function ensure(P) { const M = window.SBDModel; if (!P.fatigue) P.fatigue = M.defaultFatigue(); if (!P.studs) P.studs = M.defaultStuds(); return P; }
  /* fatI(P) (SCGAM, 2026-11-01, engineer's "one source", as Welds #525 and Splices #545): Fatigue I γ of the studs = the Fatigue & studs input
     fatigue.gam.fI (1.75 without one). oldGamFat(P): the saved studs.gamFat (this tab's former "γ Fatigue I (studs)" input; kept in the file,
     not used) when it differs from it, else null */
  /* F1 (2026-11-19): the deck concrete for E_c and n as every other tab takes it (Section properties, Flexure, Analysis: OWN17 w_c for E_c,
     materials.concrete.wcE, blank = w_c; the project's K_1 and n rounding). prjN(pl): demands of this project (its analysis, Custom rows or
     the example), not a GirderDetail hand-off file (whose own materials stay as given). Before: w_c (not w_c for E_c) and, on the analysis
     and Custom paths, K_1 = 1 and n exact. */
  const wcE = m => (m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc);
  const prjN = pl => !pl || pl._schema === 'sbd2-analysis' || pl._schema === 'sbd2-custom';
  const nPrj = m => ({ fc: m.concrete.fc, wc: wcE(m), K1: m.concrete.K1, nRule: m.concrete.nRule });
  const fatI = P => { const v = +(((P && P.fatigue) || {}).gam || {}).fI; return v > 0 ? v : 1.75; };
  const oldGamFat = P => { const v = ((P && P.studs) || {}).gamFat; return v != null && v !== '' && !(Math.abs(+v - fatI(P)) <= 1e-9) ? { was: v, now: fatI(P) } : null; };
  function inputs(P, h) {
    ensure(P); const Z = P.studs.zones || [];
    return h.card('Traffic and fatigue limit state (6.6.1.2)', `${h.sel('fatigue.limit', 'Fatigue limit state', [['auto', 'By ADTT (Fatigue I where ADTT_SL ≥ the infinite-life equivalent)'], ['I', 'Fatigue I (infinite life) for every detail'], ['II', 'Fatigue II (finite life) for every detail']])}
        ${h.num('fatigue.ADTT', 'ADTT, one direction', 'trucks/day')}${h.num('fatigue.p', 'Lane fraction p', '')}${h.num('fatigue.life', 'Design life', 'years')}
        ${h.num('fatigue.gam.fI', 'γ Fatigue I', '')}${h.num('fatigue.gam.fII', 'γ Fatigue II', '')}
        ${h.sel('fatigue.catT', 'Top flange category (GS17)', CATS.map(c => [c, ct(c)]))}${h.sel('fatigue.catB', 'Bottom flange category (GS17)', CATS.map(c => [c, ct(c)]))}
        ${h.sel('fatigue.negSec', 'Negative-moment section at the details', [['cracked', 'Steel + reinforcement (conservative)'], ['uncracked', 'Short-term composite (deck effective)']])}
        <p class="note">ADTT<sub>SL</sub> = p × ADTT (3.6.1.4.2). These settings apply to the whole bridge: the details (FA1), the flange stress range (GS17) and the studs (SC1) use Fatigue I or II as decided here, as GirderDetail's Fatigue module does.</p>`)
      + evCard(P, h)
      + h.card('Distortion-induced fatigue (6.6.1.3)', `${h.sel('fatigue.dist.cp', 'Connection plates attached to both flanges', [['yes', 'Yes'], ['no', 'No'], ['na', 'No connection plates']])}${h.sel('fatigue.dist.skew', 'Skewed or oblique welded attachments', [['no', 'No'], ['yes', 'Yes']])}
        ${h.sel('fatigue.dist.lat', 'Lateral bracing', [['no', 'None'], ['yes', 'Yes']])}${h.sel('fatigue.dist.latLoc', 'Lateral connection plates on', [['flange', 'Flange'], ['web', 'Web']])}
        ${h.sel('fatigue.dist.latStiff', 'Web stiffened at the plate', [['yes', 'Yes'], ['no', 'No']])}${h.num('fatigue.dist.latDist', 'Vertical distance from flange', 'in')}${h.num('fatigue.dist.latBf', 'Flange width at the plate', 'in')}`)
      + h.card('Shear connectors: studs (6.10.10)', `${h.sel('studs.d', 'Stud diameter', [[0.75, '3/4 in'], [0.875, '7/8 in'], [1, '1 in']])}${h.num('studs.h', 'Stud height h', 'in')}${h.num('studs.st', 'Transverse spacing s<sub>t</sub>', 'in')}${h.num('studs.Fu', 'Stud F<sub>u</sub>', 'ksi')}
        ${h.num('studs.Qn10', 'Q<sub>n</sub> entered (0 = Eq. 6.10.10.4.3-1)', 'kip')}<div class="fRow"><label>γ Fatigue I (studs)</label><span style="display:inline-block;min-width:5em;font-weight:600">${fmt(fatI(P), 2)}</span><span class="unit"><a href="#" data-fsgo="fatigue.gam.fI">γ Fatigue I above</a> (one source, Table 3.4.1-1)</span></div>
        ${oldGamFat(P) ? `<div class="alert">This project has a γ Fatigue I for the studs saved from this tab's former input that differs from the project's and is <b>no longer used</b>: ${esc(oldGamFat(P).was)} (now ${fmt(oldGamFat(P).now, 2)}). It stays in the project file unchanged.</div>` : ''}
        ${h.sel('studs.skew', 'Radial term F<sub>fat</sub> = F<sub>rc</sub>/w', [['auto', 'Auto: a support skewed more than 20°'], ['yes', 'Yes (skewed > 20° or curved)'], ['no', 'No']])}${h.num('studs.Frc', 'Cross-frame force range F<sub>rc</sub>', 'kip')}${h.num('studs.wv', 'Effective deck length w', 'in')}
        ${h.num('studs.splX', 'Field splice stations (no studs over the plates)', '', { text: true })}${h.num('studs.splL', 'Top splice plate length', 'ft')}${h.num('studs.splC', 'Clearance at each plate end', 'in')}
        ${h.sel('studs.beffMode', 'b<sub>eff</sub> for the studs', [['girder', 'Each girder its own b_eff (6.10.10; default)'], ['bridge', 'Bridge-wide, as GirderDetail (one set of zones)']])}
        <p class="note">GirderDetail checks one set of pitch zones and strength regions for the whole bridge, with one b<sub>eff</sub> (the girder with the largest fatigue shear range, usually the exterior). This app's default is "Each girder its own b<sub>eff</sub>": the pitch (AASHTO LRFD 10th Ed. Art. 6.10.10.1.2) and the strength (Art. 6.10.10.4.2) take the girder's own b<sub>eff</sub> (in its composite section); "Bridge-wide" is GirderDetail's envelope, with one b<sub>eff</sub> for every girder: the smallest b<sub>eff</sub> of the girder lines (each line's tributary width, 4.6.2.6.1, or its type's entered value when Override b<sub>eff</sub> is ticked; engineer's decision BEFF-1, 2026-11-26). The difference is reported on the output tab. Splice stations: comma separated; with a hand-off file and none entered, the file's splice gaps are used.</p>`)
      + h.card('Pitch zones', `${Z.length ? `<div class="tscroll"><table class="tbl"><thead><tr><th>From (ft)</th><th>To (ft)</th><th>Studs per row</th><th>Pitch (in)</th><th></th></tr></thead><tbody>
          ${Z.map((z, i) => `<tr>${['x1', 'x2', 'nr', 'p'].map(k => `<td><input type="number" step="${k === 'nr' ? 1 : 'any'}" data-path="studs.zones.${i}.${k}" data-kind="num" value="${esc(z[k])}" aria-label="zone ${i + 1} ${k}"></td>`).join('')}<td><button type="button" data-fzdel="${i}" title="Remove this zone">×</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No zones entered: the hand-off file\'s pitch zones (or GirderDetail\'s built-in zones in the example) are used.</p>'}
        <button type="button" id="fz_add">Add zone</button>${Z.length ? ' <button type="button" id="fz_clear">Clear (use the file\'s zones)</button>' : ''}
        <p class="note">Stations from the left end of the girder. The plates of each zone are taken at its middle; V<sub>f</sub> from the demands (see the output tab).</p>`);
  }
  /* evCard(P, h) (2026-11-10): the remaining fatigue life of an existing bridge, MBE 4th Ed. (2026) Section 7 (engine/fatigue.js evalRow).
     P.fatigue.ev is optional: absent (every project saved before) or on = 'no', no evaluation, as before; "Evaluate" creates it with the
     defaults of SBDFatigue.EV_DEF. Blank optional fields take the defaults stated beside them. */
  function evCard(P, h) {
    const V = P.fatigue.ev, FA = window.SBDFatigue;
    if (!V || V.on !== 'yes') return h.card('Remaining fatigue life (MBE 4th Ed. Section 7)', `<p class="note">Not evaluated${V ? ' (turned off; the values entered are kept)' : ''}. For an existing bridge: the infinite-life check (FA5) and the remaining fatigue life (FA6) of every fatigue detail, by the AASHTO MBE 4th Ed. (2026) Section 7 method.</p>
      <button type="button" id="fev_on">Evaluate remaining fatigue life</button>`);
    return h.card('Remaining fatigue life (MBE 4th Ed. Section 7)', `${h.num('fatigue.ev.yearOpen', 'Year opened to traffic', '')}${h.num('fatigue.ev.yearEval', 'Year of evaluation', '')}
      ${h.num('fatigue.ev.ADTT', 'Present ADTT<sub>SL</sub>, single lane', 'trucks/day')}${h.num('fatigue.ev.ADTT0', 'First-year ADTT<sub>SL</sub> (blank: present/(1+g)<sup>a</sup>)', 'trucks/day', { text: true })}
      ${h.num('fatigue.ev.g', 'Expected annual growth g', '%/yr')}${h.num('fatigue.ev.ADTTlim', 'ADTT<sub>SL</sub> limit (blank: not checked)', 'trucks/day', { text: true })}
      ${h.num('fatigue.ev.ADTTall', '[ADTT]<sub>PRESENT</sub>, all directions and lanes, for R<sub>p</sub> (blank: present ADTT<sub>SL</sub>/p)', 'trucks/day', { text: true })}${h.num('fatigue.ev.nL', 'Striped lanes n<sub>L</sub> (R<sub>p</sub>)', '')}
      ${h.num('fatigue.ev.Rp', 'R<sub>p</sub> entered (blank: Eq. 7.2.2.1-1)', '', { text: true })}
      ${h.sel('fatigue.ev.wim', 'Truck weight', [['no', 'LRFD fatigue truck (3.6.1.4): (Δf)max = Rp × Fatigue I range'], ['yes', 'Weigh-in-motion study: (Δf)max = 2.2(Δf)eff with Rs = 1.0']])}
      ${h.num('fatigue.ev.Rs', 'R<sub>s</sub> = R<sub>sa</sub>R<sub>st</sub> (Table 7.2.2.1-1)', '')}
      ${h.sel('fatigue.ev.level', 'Fatigue life level', [['min', 'Minimum'], ['E1', 'Evaluation 1'], ['E2', 'Evaluation 2'], ['mean', 'Mean']])}${h.num('fatigue.ev.target', 'Required remaining life', 'years')}
      ${h.num('fatigue.ev.rrE1', 'R<sub>R</sub> Evaluation 1 (blank: Table 7.2.5.1-1)', '', { text: true })}${h.num('fatigue.ev.rrE2', 'R<sub>R</sub> Evaluation 2 (blank: Table 7.2.5.1-1)', '', { text: true })}${h.num('fatigue.ev.rrMean', 'R<sub>R</sub> mean (blank: Table 7.2.5.1-1)', '', { text: true })}
      <p class="note">${esc(FA.EV_BASIS)} Defaults: a blank first-year ADTT<sub>SL</sub> is the present value grown back at g over the present age (the past growth equal to g, as the earlier method assumed); a blank [ADTT]<sub>PRESENT</sub> is the present ADTT<sub>SL</sub>/p (one direction: enter the two-direction total for a two-way bridge); L of R<sub>p</sub> is the span holding each detail; R<sub>s</sub> 1.0 is simplified analysis with the LRFD fatigue truck (0.95 refined analysis or WIM, 0.90 both). Δf is the unfactored fatigue-truck range of each detail (the Fatigue details table); γ<sub>I</sub>, γ<sub>II</sub> are the Traffic card's. R<sub>R</sub>: eight values A, B, B′, C, C′, D, E, E′.</p>
      <button type="button" id="fev_off">Turn off the evaluation</button>`);
  }
  function onClick(e, P) {
    ensure(P); const Z = P.studs.zones, t = e.target;
    if (t.id === 'fev_on') { const FA = window.SBDFatigue; P.fatigue.ev = P.fatigue.ev ? { ...P.fatigue.ev, on: 'yes' } : { ...JSON.parse(JSON.stringify(FA.EV_DEF)), on: 'yes' }; return true; }
    if (t.id === 'fev_off') { if (P.fatigue.ev) P.fatigue.ev.on = 'no'; return true; }
    if (t.id === 'fz_add') { const L = (P.spans.lengths || []).reduce((a, b) => a + (+b || 0), 0), x1 = Z.length ? Z[Z.length - 1].x2 : 0; Z.push({ x1, x2: Math.min(L || x1 + 10, x1 + 10), nr: 3, p: 12 }); return true; }
    if (t.id === 'fz_clear') { P.studs.zones = []; return true; }
    const d = t.closest && t.closest('[data-fzdel]'); if (d) { Z.splice(+d.dataset.fzdel, 1); return true; }
    const go = t.closest && t.closest('[data-fsgo]'); if (go) { e.preventDefault(); const f = document.querySelector(`#inPanes [data-path="${go.dataset.fsgo}"]`); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } return false; }   // SCGAM: a link, no input change
    return false;
  }

  /* ---------- demands from this app's analysis (engine/analysis.js) ---------- */
  /* fromAnalysis(P, gi): the analysis of girder gi as a hand-off-shaped object (stations, supports, plate zones, deck, materials), so the
     same paths as a file run on it. Shears are magnitudes here (the sign is not used by these checks). Without pitch zones in the project,
     the zones and strength regions are made the way Preliminary sizing makes them for GirderDetail (detailExport): each span in tenths;
     per zone n_r = max(2, min(4, ⌊(b_tf − 2 − d)/4⌋ + 1)), V_f the largest fatigue shear range (V_FAT,pos − V_FAT,neg) of the stations in
     the zone, pitch p = max(6d, min(24, ⌊2 p_req⌋/2)) with p_req = n_rZ_r/(γV_fQ/I), γ = Fatigue I of the inputs, Z_r = 7.0A_sc (Fatigue I); regions from each
     support to the point of maximum Strength I positive moment of the span (the owner's η, m: factorsOwner). b_eff for the studs: the smallest b_eff of the girder lines (SBDModel.beffBridge; BEFF-1, engineer's decision 2026-11-26)
     (GirderDetail: the girder type with the largest fatigue shear range, usually the exterior), or this girder's. */
  function fromAnalysis(P, gi) {
    const AN = window.SBDAnalysis, FA = window.SBDFatigue, FX = window.SBDFlexure, Q = P.studs, M = window.SBDModel;
    if (!AN) return { err: 'The analysis module is not loaded.' };
    let R; try { R = AN.analyzeGirder(P, gi); } catch (e) { return { err: 'Analysis: ' + (e && e.message) }; }
    if (R.errors && R.errors.length) return { err: 'Analysis: ' + R.errors.join(' ') };
    if (!R.fat || !R.ll) return { err: 'Analysis: no live load results.' };
    // LL+IM: with the pedestrian load added once (SBDAnalysis.llPL; sb-ped-owner PR). Here only the Strength I envelope that places the stud
    // regions uses it; every fatigue check takes the fatigue truck alone (M_FAT, V_FAT: no pedestrian load, 3.6.1.4 / Table 3.4.1-1)
    const g = P.girders[gi], xs = R.x, st = R.st, f = R.fat, ll = AN.llPL ? AN.llPL(R) : R.ll, q = R.pl, A = (o, i) => (o ? o.M[i] : 0);
    // V_FAT at an interior support (2026-11-01): both values from one side of the support, the side with the larger range (V_FAT,pos − V_FAT,neg).
    // Before: the larger positive shear of either side and the more negative of either side, i.e. the right side's + and the left side's −, a
    // range across the support (about twice a side's: curb G1, x = 110 ft: 55.13 + 54.77 = 109.90 kip vs 55.13 + 1.73 = 56.86 kip), which
    // no section sees. Elsewhere unchanged.
    const inner = new Set((R.supIdx || []).slice(1, -1));
    const vf = i => { if (!inner.has(i)) return [Math.max(f.VRpos[i], f.VLpos[i]), Math.min(f.VRneg[i], f.VLneg[i])];
      return f.VRpos[i] - f.VRneg[i] >= f.VLpos[i] - f.VLneg[i] ? [f.VRpos[i], f.VRneg[i]] : [f.VLpos[i], f.VLneg[i]]; };
    const stations = xs.map((x, i) => ({ x, M_DC1: st.DC1.M[i], M_DC2: st.DC2.M[i], M_DW: st.DW.M[i], M_LLpos: ll.Mpos[i], M_LLneg: ll.Mneg[i], M_UT: A(st.UT, i), M_UF: A(st.UF, i),
      M_FATpos: f.Mpos[i], M_FATneg: f.Mneg[i], V_DC1: Math.abs(st.DC1.VR[i]), V_DC2: Math.abs(st.DC2.VR[i]), V_DW: Math.abs(st.DW.VR[i]),
      V_FATpos: vf(i)[0], V_FATneg: vf(i)[1], ...(q ? { M_PLpos: q.Mpos[i], M_PLneg: q.Mneg[i] } : {}) }));
    const zones = window.SBDModel.wsSegments(P, g.segments).map(s => ({ startX: s.x0, endX: s.x1, web: { depth: s.D, thickness: s.tw }, topFlange: { width: s.topB, thickness: s.topT }, botFlange: { width: s.botB, thickness: s.botT } }));
    const m = P.materials, d = P.deck, h0 = R.h0, ext = P.girders.find(q => q.position === 'exterior'), beffB = (window.SBDModel && window.SBDModel.beffBridge ? window.SBDModel.beffBridge(P, g) : (ext || g).beff);
    const pl = { _schema: 'sbd2-analysis', pedestrianInLL: !!q, stations, member: { supports: R.sup.slice(), spans: R.spans.slice() }, section: { zones },
      ownerRules: { owner: (P.ownerRules || {}).owner || 'AASHTO', haunchInProperties: !h0 },
      girderDetail: { label: g.label || g.id, girder: gi + 1, position: M.posOf(P, g), materials: { Fyf: M.GRADES[m.steel.top].Fy, Fyw: M.GRADES[m.steel.web].Fy, fc: m.concrete.fc, wc: m.concrete.wc, gradeFlange: m.steel.top, gradeWeb: m.steel.web },
        deck: { ts: d.ts, haunch: d.haunch, beff: (window.SBDModel && window.SBDModel.beffOf ? window.SBDModel.beffOf(P, g) : g.beff), Ar: window.SBDModel.arTotal(P, window.SBDModel.beffOf ? window.SBDModel.beffOf(P, g) : g.beff) }, bracing: { Lb: (P.stiffeners && P.stiffeners.layout.frames.Lb) || 25 },
        skew: { bySupport: ((P.xs || {}).skews || []).slice(), max: Math.max(0, ...((P.xs || {}).skews || []).map(Math.abs)) }, details: {} } };
    // studs: the project's zones (build() takes them over), or Preliminary sizing's auto zones and regions (studsOf, the same for custom rows)
    pl.girderDetail.details = studsOf(P, gi, stations, R.sup, R.spans, h0, R.cont);
    return { pl, R };
  }
  /* studsOf(P, gi, stations, sup, spans, h0, cont): the payload's details.studs and details.fatigue made from the stations (split out of
     fromAnalysis unchanged, custom demands PR 2026-11-01, so that custom rows take the same zones and regions; a zone without a row there has
     V_f = 0, as the analysis path gives a zone without stations) */
  function studsOf(P, gi, stations, sup, spans, h0, cont, pedIn) {
    const FA = window.SBDFatigue, FX = window.SBDFlexure, Q = P.studs, g = P.girders[gi], m = P.materials, d = P.deck, ext = P.girders.find(q => q.position === 'exterior'), beffB = (window.SBDModel && window.SBDModel.beffBridge ? window.SBDModel.beffBridge(P, g) : (ext || g).beff);
    const R = { sup, spans, cont };
    const GS = window.SBDModel.wsSegments(P, g.segments), dd = +Q.d, Zr = 7.0 * Math.PI * dd * dd / 4, segAt = x => GS.find(s => x >= s.x0 - 1e-9 && x < s.x1) || GS[GS.length - 1];   // UWS: the design (net) plates
    const n = window.SBDSections.modularRatio(m.concrete.fc, wcE(m), m.concrete.K1, m.concrete.nRule).n, r1 = v => +(+v).toFixed(1), r2 = v => +(+v).toFixed(2);
    const vRng = (a, b) => Math.max(0, ...stations.filter(s => s.x >= a - 1e-9 && s.x <= b + 1e-9).map(s => s.V_FATpos - s.V_FATneg));
    const zs = [], qz = [];
    R.spans.forEach((L, k) => { const x0 = R.sup[k]; for (let z = 0; z < 10; z++) { const a = x0 + z * L / 10, b = a + L / 10, s = segAt((a + b) / 2), S = FA.secSet(s.D, s, { ts: d.ts, hh: h0 ? 0 : d.haunch, beff: beffB, n, Ar: 0, dr: 0 }), c = S.cn, Qs = beffB * d.ts / n * (S.ySlab - c.yb);
      const nr = Math.max(2, Math.min(4, Math.floor((s.topB - 2 - dd) / 4) + 1)), vr = r1(vRng(a, b)), preq = vr > 0 ? nr * Zr / (fatI(P) * vr * Qs / c.I) : 48, p = Math.max(6 * dd, Math.min(24, Math.floor(preq * 2) / 2));   // FONE: Fatigue I γ of the inputs (was 1.75)
      zs.push({ x1: r2(a), x2: r2(b), nr, p }); qz.push({ name: `Span ${k + 1}, ${z / 10}L to ${(z + 1) / 10}L`, Vfr: vr }); } });
    // FONE (2026-11-01): the Strength I envelope that places the regions with the owner's η, m (factorsOwner, as the Flexure tab; was FX.factors()); m kept off
    // the pedestrian part (GD45, as engine/flexure.js fromPayload); pedIn false (Custom rows): M_PL is its own column and is added (before: left out)
    const own = P.ownerRules || { owner: 'AASHTO', eta: {} }, G = FX.factorsOwner(window.SBDOwners.loadFactors(own.owner, own.eta, (P.xs && P.xs.nb) || 0)), mO = G.m > 0 ? G.m : 1, pe = (v, q) => (pedIn === false ? +v || 0 : (+v || 0) - (+q || 0)) + (+q || 0) / mO;   // HL-93 part + pedestrian part / m (pedIn false: M_PL in its own column, added as engine/flexure.js does)
    const Mup = stations.map(s => FX.envelopeStrI({ DC1: s.M_DC1, DC2: s.M_DC2, DW: s.M_DW, LLp: pe(s.M_LLpos, s.M_PLpos), LLn: pe(s.M_LLneg, s.M_PLneg), UT: s.M_UT, UF: s.M_UF }, G).max), ns = R.spans.length, supN = k => k === 0 ? 'Abut. 1' : k === ns ? 'Abut. 2' : `Pier ${k}`;
    const regions = []; R.spans.forEach((L, k) => { const x0 = R.sup[k]; let xm = x0 + L / 2, mx = -Infinity; stations.forEach((s, i) => { if (s.x > x0 && s.x < x0 + L && Mup[i] > mx) { mx = Mup[i]; xm = s.x; } });
      [[x0, k], [x0 + L, k + 1]].forEach(([xs0, ks]) => regions.push({ name: `${supN(ks)} to max. positive, Span ${k + 1}`, kind: ks > 0 && ks < ns && R.cont ? 'pier' : 'end', x1: r2(Math.min(xs0, xm)), x2: r2(Math.max(xs0, xm)) })); });
    return { studs: { d: dd, h: Q.h, Fu: Q.Fu, transverseSpacing: Q.st, zones: zs, results: { zones: qz, regions, gaps: [], beff: beffB, gamI: fatI(P), QnEntered: false } },   // SCGAM: was gamI: Q.gamFat
      fatigue: { ADTT: P.fatigue.ADTT, p: P.fatigue.p, life: P.fatigue.life, limit: P.fatigue.limit } };
  }

  /* ---------- calculation ---------- */
  function build(ctx) {
    const P = ensure(ctx.P), M = window.SBDModel, OW = window.SBDOwners, FA = window.SBDFatigue, SC = window.SBDStuds, FX = window.SBDFlexure, SB = window.SBDStiffeners, g = ctx.g || 0;
    const src = ctx.src || srcOf(ctx);   // ctx.src: the demand source chosen by the caller (the Report tab), else the tab's own choice
    let pl = ctx.pl !== undefined ? ctx.pl : src === 'file' ? S.pl : null, skV = null;   // skV (N3, 2026-11-23): the analysis' tapered shear skew correction, for the note on the studs card (display only)
    if (ctx.pl === undefined && src === 'file' && !pl) return { err: 'Choose a hand-off file (GirderDetail → ST-Girder demands, .json).' };
    if (ctx.pl === undefined && src === 'analysis') { const A = fromAnalysis(P, g); if (A.err) return A; pl = A.pl; skV = (A.R && A.R.skV) || null; }
    // custom (custom demands PR, 2026-11-01): the rows entered on this tab (ui/demands.js payload), the analysis path; the stud zones and regions
    // made from them (studsOf; enter the pitch zones on the input tab to check a given stud layout); the details between the first and last row, GS17 at the rows (below)
    let CU = null; if (ctx.pl === undefined && src === 'custom') { const CD = window.SBDCustomDemands; if (!CD) return { err: 'ui/demands.js is not loaded.' }; CU = CD.payload(P, g, 'fat'); if (CU.err) return { err: CU.err }; pl = CU.pl;
      const s0 = pl.member.supports; pl.girderDetail.details = studsOf(P, g, pl.stations, s0, pl.member.spans, pl.ownerRules.haunchInProperties === false, P.spans.continuity !== 'simple' && s0.length > 2, pl.pedestrianInLL === true); }
    const F = P.fatigue, Q = P.studs, own = P.ownerRules || { owner: 'AASHTO', eta: {} }, lf = OW.loadFactors(own.owner, own.eta, (P.xs && P.xs.nb) || 0);
    const set = FA.settings(F), m = P.materials, G = P.girders[g] || P.girders[0], bG = q => (window.SBDModel && window.SBDModel.beffOf ? window.SBDModel.beffOf(P, q) : q.beff);   // BEFF (2026-11-25)
    let sup = [0]; P.spans.lengths.forEach(L => sup.push(+(sup[sup.length - 1] + +L).toFixed(6)));
    if (pl) sup = (pl.member || {}).supports || sup;
    const spans = sup.slice(1).map((x, k) => x - sup[k]), cont = pl ? sup.length > 2 : P.spans.continuity === 'continuous' && sup.length > 2, B = FA.supports({ ok: true, spans, cont });
    const env = { owner: own.owner, lf, fat: { set, B } };
    // ---- fatigue details (FA1–FA7)
    const pg = pl ? pl.girderDetail || {} : null, dk = pg ? pg.deck || {} : null, pm = pg ? pg.materials || {} : null;
    const FRM = window.SBDFraming, frB = FRM && P.framing ? FRM.forGirder(P, pl && pl._schema !== 'sbd2-analysis' && pl._schema !== 'sbd2-custom' ? { line: (+((pl.girderDetail || {}).girder) || g + 1) - 1 } : { gi: g }, sup) : null;   // the project's framing (SB2-O17)
    const frames = frB ? frB.ints : (P.stiffeners && P.stiffeners.layout && P.stiffeners.layout.frames && P.stiffeners.layout.frames.at) || SB.framesDefault(sup, (P.stiffeners && P.stiffeners.layout && P.stiffeners.layout.frames && P.stiffeners.layout.frames.Lb) || 25);
    const splX = String(Q.splX || '').split(/[,;\s]+/).map(Number).filter(v => isFinite(v) && v > 0);
    const plSpl = pl ? (((pg.details || {}).studs || {}).results || {}).gaps || [] : [];
    const rows = pl ? FA.detailsFromPayload(pl, { frames, stiffened: !P.stiffeners || P.stiffeners.layout.web !== 'unstiffened', splices: splX.length ? splX : plSpl.map(q => q.x) }) : JSON.parse(JSON.stringify(FA.DEFAULT.rows));
    if (CU && Array.isArray(rows)) { const x0 = Math.min(...CU.xs), x1 = Math.max(...CU.xs); rows.splice(0, rows.length, ...rows.filter(r => +r.x >= x0 - 1e-6 && +r.x <= x1 + 1e-6)); }
    const faIn = { limit: F.limit, gam: { ...F.gam }, ADTT: F.ADTT, p: F.p, life: F.life, gW: m.steel.web, ...((q => (q && q.capped ? { fyw: q } : {}))(window.SBDModel.webFyOf(P))), negSec: F.negSec, dist: { ...F.dist }, ev: F.ev && F.ev.on === 'yes' ? { ...F.ev, spans } : { on: 'no' },   // MBE 4th Ed. evaluation (2026-11-10): P.fatigue.ev, optional; spans for R_p's L
      ts: pl ? dk.ts : P.deck.ts, hh: pl ? dk.haunch : P.deck.haunch, beff: pl ? dk.beff : (window.SBDModel && window.SBDModel.beffOf ? window.SBDModel.beffOf(P, G) : G.beff), ...(prjN(pl) ? nPrj(m) : { fc: +pm.fc, wc: +pm.wc || 0.15, K1: 1, nRule: 'exact' }),   // F1: the project's n (w_c for E_c, K_1, rounding); a hand-off file's own
      Ar: pl ? +dk.Ar || 0 : window.SBDModel.arTotal(P, window.SBDModel.beffOf ? window.SBDModel.beffOf(P, G) : G.beff), dr: pl ? dk.ts / 2 : P.deck.ts / 2, rows };
    const FR = FA.compute(faIn, { owner: own.owner, lf, dia: !!(window.SBDCrossframes && P.crossframes && window.SBDCrossframes.cfDiaOn(P.crossframes)) }), FC = FR.errors.length ? null : FA.checks(FR);
    // ---- GS17 (file only): every station GirderDetail checks
    let gs17 = null;
    const own_ = pl && (pl._schema === 'sbd2-analysis' || pl._schema === 'sbd2-custom'), fywP = own_ ? window.SBDModel.webFyOf(P) : undefined;   // HYB-1: this project's payload: its web F_y used (Art. 6.10.1.3); a file: the file's grades
    if (pl) { const d = FX.fromPayload(pl, { owner: own.owner, ...(frB ? { braces: frB.braces, lenOf: frB.lenOf } : {}), ...(fywP ? { fyw: fywP } : {}) });
      if (prjN(pl)) { const q = nPrj(m); d.prj.n = window.SBDSections.modularRatio(q.fc, q.wc, q.K1, q.nRule).n; }   // F1: as the Flexure tab (ui/flexure.js F.prj.n)
      const Gr = FX.girder(CU ? window.SBDCustomDemands.keepAt(d.locs, CU.xs) : d.locs, d.prj, { supports: d.supports });
      gs17 = Gr.rows.map(r => ({ r, o: FA.flange(r, { set, B, catT: F.catT, catB: F.catB }) })); }
    // ---- studs (SC1–SC7)
    let scIn, scEnv = env;
    if (pl) { const d0 = SC.fromPayload(pl, { beffMode: Q.beffMode, fI: fatI(P), ...(fywP ? { fyw: fywP } : {}) }); if (!d0) return { err: 'The hand-off file has no stud results (GirderDetail Shear connectors, S2-6): re-export it from GirderDetail.' }; scIn = d0.p; if (prjN(pl)) Object.assign(scIn, nPrj(m)); }
    else { scIn = JSON.parse(JSON.stringify(SC.DEFAULT)); Object.assign(scIn, { ts: P.deck.ts, hh: P.deck.haunch, tdeck: P.deck.tdeck, ...nPrj(m), gF: m.steel.top, gW: m.steel.web, ...((q => (q && q.capped ? { fyw: q } : {}))(window.SBDModel.webFyOf(P))),
      beff: Math.max(...P.girders.map(q => +bG(q) || 0)) || bG(G), ...(Q.beffMode === 'girder' ? { beffMode: 'girder', beffG: bG(G) } : {}) }); }   // BEFF (2026-11-25): each type's b_eff on its line
    Object.assign(scIn, { d: String(Q.d), h: Q.h, st: Q.st, Fu: Q.Fu, Qn10: Q.Qn10, gam: { fat: fatI(P) }, Frc: Q.Frc, wv: Q.wv });   // SCGAM (2026-11-01): was gam: { fat: Q.gamFat }; every path (analysis, file, Custom, example)
    if (Q.skew !== 'auto') scIn.skew = Q.skew; else if (!pl) scIn.skew = (P.xs && (P.xs.skews || []).some(s => Math.abs(s) > 20)) ? 'yes' : 'no';
    if (splX.length) Object.assign(scIn, { splX: splX.join(', '), splL: Q.splL, splC: Q.splC });
    if ((Q.zones || []).length) { const zAt = pl ? window.SBDShear.demands(pl).zAt : (x => { const GS = window.SBDModel.wsSegments(P, G.segments), s = GS.find(q => x >= q.x0 - 1e-9 && x < q.x1) || GS[GS.length - 1]; return { D: s.D, tw: s.tw, topB: s.topB, topT: s.topT, botB: s.botB, botT: s.botT }; });
      const St = pl ? pl.stations || [] : [], vf = (a, b) => Math.max(0, ...St.filter(s => +s.x >= a - 1e-9 && +s.x <= b + 1e-9).map(s => (+s.V_FATpos || 0) - (+s.V_FATneg || 0)));
      const ex = JSON.parse(JSON.stringify(SC.DEFAULT.zones)), vEx = (a, b) => Math.max(0, ...ex.filter(z => Math.min(z.x2, b) > Math.max(z.x1, a)).map(z => z.Vfr));
      scIn.zones = Q.zones.map((z, i) => ({ name: `Zone ${i + 1}, ${fmt(z.x1, 2)} to ${fmt(z.x2, 2)} ft`, x1: z.x1, x2: z.x2, nr: z.nr, p: z.p, Vfr: pl ? vf(z.x1, z.x2) : vEx(z.x1, z.x2), ...zAt((z.x1 + z.x2) / 2) })); }
    // the app's own pitch zones (this project's analysis or Custom rows, no zones entered): Preliminary sizing's rule (studsOf: fatigue pitch per
    // 0.1L from p_req = n_rZ_r/(1.75V_fQ/I), as GirderDetail received it) is then refined against this module's own checks (2026-11-01, D-2 of
    // docs/steel-bridge-comparison.md §d): a zone whose pitch exceeds its SC1 p_req takes ⌊2p_req⌋/2, and the zones of a region with fewer studs
    // than SC2 needs (n_prov < P/Q_r) take a pitch scaled by n_prov/n_req (rounded down to 1/2 in; at least 6d, 6.10.10.1.2), until both pass or
    // the pitch is at 6d. Before, the layout could fail SC1 and SC2 (e.g. xsA G1 exterior, SC2 1.372). Entered zones and hand-off files: as given.
    const autoZ = !!pl && (pl._schema === 'sbd2-analysis' || pl._schema === 'sbd2-custom') && !(Q.zones || []).length;
    let SR = SC.compute(scIn, scEnv);
    if (autoZ && !SR.errors.length) { const pMin = 6 * (+Q.d), fl2 = v => Math.floor(v * 2 + 1e-9) / 2;
      for (let it = 0; it < 40; it++) { let ch = false; const zs = scIn.zones;
        SR.zones.forEach((z, i) => { if (isFinite(z.preq) && z.p > z.preq + 1e-9) { const q = Math.max(pMin, fl2(z.preq)); if (q < zs[i].p - 1e-9) { zs[i].p = q; ch = true; } } });
        SR.regions.forEach(r => { if (!(r.nprov < r.nreq - 1e-9)) return; const f = r.nprov / r.nreq;
          r.parts.forEach(q => { const i = SR.zones.indexOf(q.z); if (i < 0) return; let v = Math.max(pMin, fl2(zs[i].p * f)); if (v >= zs[i].p - 1e-9) v = Math.max(pMin, zs[i].p - 0.5); if (v < zs[i].p - 1e-9) { zs[i].p = v; ch = true; } }); });
        if (!ch) break; SR = SC.compute(scIn, scEnv); } }
    const SCC = SR.errors.length ? null : SC.checks(SR);
    // the other b_eff mode, for the comparison line (GirderDetail open question)
    let alt = null; if (!SR.errors.length) { const q = JSON.parse(JSON.stringify(scIn)); if (SR.beffMode === 'girder') { delete q.beffMode; delete q.beffG; } else { q.beffMode = 'girder'; q.beffG = pl ? dk.beff : bG(G); }
      const A = SC.compute(q, scEnv); if (!A.errors.length) { const C = SC.checks(A), mx = (CK, id) => Math.max(0, ...CK.find(c => c.id === id).items.map(i => i.r).filter(isFinite)); alt = { beff: A.dk.beff, sc1: mx(C, 'SC1'), sc2: mx(C, 'SC2'), sc1o: mx(SCC, 'SC1'), sc2o: mx(SCC, 'SC2') }; } }
    // governing of each list
    const gov = (C, skip) => { let b = null; (C || []).forEach(c => c.items.forEach((it, i) => { if (skip && skip(c, it)) return; if ((isFinite(it.r) || (typeof it.r === 'number' && it.st === 'fail')) && it.r != null && (it.st === 'pass' || it.st === 'fail') && (!b || (x => isFinite(x) ? x : Infinity)(it.r) > (x => isFinite(x) ? x : Infinity)(b.it.r))) b = { c, it, i }; })); return b; };
    const g17 = gs17 ? gs17.reduce((b, q, i) => { q.o.items.forEach(it => { if (!b || (x => isFinite(x) ? x : Infinity)(it.r) > (x => isFinite(x) ? x : Infinity)(b.it.r)) b = { it, i }; }); return b; }, null) : null;
    return { skV, pl: !!pl, set, B, cats: { T: F.catT, B: F.catB }, oldFat: oldGamFat(P), FR, FC, faGov: gov(FC, c => c.id === 'FA4'), gs17, g17, SR, SCC, scGov: gov(SCC, c => c.id === 'SC6' && false), alt, env,
      custom: CU ? { rows: CU.rows, mode: 'unf' } : null,
      what: CU ? `Demands: entered (Custom), unfactored, on ${esc((pg || {}).label || '')}: ${CU.rows.length} row(s); GS17 at each entered station (${gs17 ? gs17.length : 0} location(s)); the fatigue details of the layout between the first and last row (${(FR.rows || []).length}; moments linear between the rows); ${(Q.zones || []).length ? 'the pitch zones of this project' : 'pitch zones (span tenths) and strength regions made from the rows as Preliminary sizing makes them (a zone with no row has V<sub>f</sub> = 0: enter the pitch zones on the Fatigue &amp; studs input tab to check a given stud layout)'}; the project's plates, deck and materials; b<sub>eff</sub> for the studs ${Q.beffMode === 'girder' ? 'this girder\'s' : 'the exterior girder\'s (bridge-wide)'}.`
        : pl && pl._schema === 'sbd2-analysis' ? `This project's analysis of ${esc((pg || {}).label || '')} (engine/analysis.js): ${(pl.stations || []).length} stations, ${sup.length - 1} span(s); fatigue moments and shears per girder (fatigue truck, IM, single-lane factors); ${(Q.zones || []).length ? 'the pitch zones of this project' : 'pitch zones and strength regions made as Preliminary sizing makes them for GirderDetail (span tenths)'}; b<sub>eff</sub> for the studs ${Q.beffMode === 'girder' ? 'this girder\'s' : 'the exterior girder\'s (bridge-wide)'}.`
        : pl ? `${esc(S.plName)}: ${(pl.stations || []).length} stations, ${sup.length - 1} span(s), ${esc((pg || {}).label || '')}; fatigue moments and shears, plates and deck from the file; the stud zones and regions GirderDetail sends${(Q.zones || []).length ? ' (pitch zones from this project)' : ''}; this project's fatigue settings and studs.`
        : 'Example: GirderDetail\'s built-in Fatigue details and Shear connectors zones and regions, with this project\'s fatigue settings, studs, deck and materials. GS17 at every station needs a hand-off file.' };
  }
  const key = ctx => JSON.stringify([ctx.P, ctx.g, srcOf(ctx), S.plName]);

  /* ---------- output tab ---------- */
  function css() {
    if (document.getElementById('fx-css') && document.getElementById('fa-css')) return;
    const st = document.createElement('style'); st.id = 'fa-css';
    st.textContent = `.fx-ok{background:#e7f4ec;} .fx-hi{background:#fdf3d8;} .fx-ng{background:#fbe1dd;font-weight:600;} tr.fx-gov td:first-child{box-shadow:inset 4px 0 0 #b23a2a;}
      .fx-list{max-height:300px;overflow:auto;} .fx-list tr{cursor:pointer;} .fx-na{color:#64748b;font-style:italic;}`;
    document.head.appendChild(st);
  }
  function render(host, ctx) {
    css();
    const stale = (!S.R && !S.err) || S.key !== key(ctx), opt = (v, t, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${t}</option>`;   // SPERR2: a run that ended in an error is current (its message shows), not out of date
    const AUI = window.SBDAnalysisUI, gl = ctx.P.girders[ctx.g] || ctx.P.girders[0] || {}, src = srcOf(ctx);
    let h = (AUI && AUI.srcBar ? AUI.srcBar({ src, auto: !S.src && !(window.SBDCustomDemands && window.SBDCustomDemands.srcGet(ctx.P, 'fat')), rd: rdOf(ctx), g: gl.label || gl.id, plName: S.plName, example: 'GirderDetail built-in details and zones' }) : '')
      + `<section class="sec"><div class="secHead">Fatigue &amp; studs: demands</div><div class="secBody">
      <div class="fRow"><label for="fa_src">Demands</label><select id="fa_src">${opt('analysis', 'This project\'s analysis (Analysis tab)', src)}${opt('example', 'Example (GirderDetail built-in details and zones)', src)}${opt('file', 'Hand-off file (GirderDetail → ST-Girder)', src)}${window.SBDCustomDemands ? opt('custom', 'Custom (entered)', src) : ''}</select></div>
      ${src === 'file' ? `<div class="fRow"><label for="fa_file">File</label><input type="file" id="fa_file" accept=".json,application/json"><span class="unit">${esc(S.plName)}</span></div>` : ''}
      <p class="note">Fatigue moments and shears are the unfactored fatigue truck with IM and the single-lane distribution factor (3.6.1.4); γ is applied here (Fatigue I or II, Table 3.4.1-1). Inputs: the Fatigue &amp; studs input tab.</p></div></section>`;
    if (src === 'custom' && window.SBDCustomDemands) h += window.SBDCustomDemands.card(ctx.P, 'fat', ctx.g);   // the entered rows (ui/demands.js)
    h += `<div class="alert stale"${stale ? '' : ' hidden'}><span>Fatigue results are out of date: inputs changed or nothing calculated yet.</span><button type="button" class="primary" id="fa_calc">Calculate</button></div>`;
    if (S.err && !stale) h += `<div class="alert err">${esc(S.err)}</div>`;
    else if (S.R && !stale) h += results(S.R, ctx);
    host.innerHTML = h;
    window.SharedSteps.wire(host, { onToggle: (k, open) => { if (open) OPEN.add(k); else OPEN.delete(k); } });
    const on = (id, ev, f) => { const el = host.querySelector('#' + id); if (el) el.addEventListener(ev, f); }, redraw = () => render(host, ctx);
    on('fa_src', 'change', e => { const v = e.target.value; S.src = v === 'file' ? 'file' : null;   // saved with the project (P.demandSrc.fat), a file for the page view
      if (window.SBDCustomDemands) window.SBDCustomDemands.srcSet(ctx.P, 'fat', v === 'file' ? null : v); if (ctx.changed && v !== 'file') ctx.changed(); else redraw(); });
    if (src === 'custom' && window.SBDCustomDemands) window.SBDCustomDemands.wire(host, ctx.P, 'fat', ctx.g, () => (ctx.changed ? ctx.changed() : redraw()));
    on('fa_calc', 'click', () => { S.err = ''; S.R = null; try { const R = build(ctx); if (R.err) S.err = R.err; else { S.R = R; S.sel = defaultSel(R); } } catch (er) { S.err = 'Calculation error: ' + (er && er.message); } S.key = key(ctx); redraw(); });
    on('fa_file', 'change', e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const j = JSON.parse(String(rd.result)), ck = window.SBDDemandFile.check(j); if (!ck.ok) throw new Error(ck.error); const pl = ck.pl;   // B1: GirderDetail hand-offs only (engine/demandfile.js)
        S.pl = pl; S.plName = f.name; S.err = ''; } catch (er) { alert('Cannot read this file: ' + er.message); /* nothing changed: the previous file, if any, stays */ } redraw(); };
      rd.readAsText(f); });
    host.querySelectorAll('.fx-list').forEach(el => el.addEventListener('click', e => { const tr = e.target.closest('[data-fa]'); if (!tr) return; const [k, i] = tr.dataset.fa.split(':'); S.sel = { k, i: +i }; redraw(); }));
    host.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const [k, i, id] = a.dataset.go.split(':'); S.sel = { k, i: +i }; redraw(); const t = host.querySelector('[id="st-' + (id || '').replace(/[^\w.-]/g, '') + '"]');   /* SUBT: an id with a dot (st-faD.cp) as an attribute, not '#st-faD.cp' (read as a class: the jump never ran) */ if (t) t.scrollIntoView({ block: 'center' }); }));
    if (S.R && !stale && !S.err && window.SBDTabGfxBUI) window.SBDTabGfxBUI.fatigue(host, ctx, S.R, S.sel, v => { S.sel = v; redraw(); });   // the graphics (ui/tabgraphics-b.js): a click selects the same row
  }
  function defaultSel(R) {
    const c = [];
    if (R.faGov) c.push({ k: 'fa', i: R.FR.rows.findIndex(r => R.faGov.it.step && R.faGov.it.step.startsWith(`fa${r.i}.`)), r: R.faGov.it.r });
    if (R.g17) c.push({ k: 'gs', i: R.g17.i, r: R.g17.it.r });
    if (R.SCC) c.push({ k: 'sc', i: 0, r: R.scGov ? R.scGov.it.r : 0 });
    return c.reduce((a, b) => (!a || b.r > a.r ? b : a), null) || { k: 'sc', i: 0 };
  }
  const stepLi = (s, ST) => { const k = window.SBDSub.mark(s, ST); return `<li id="st-${esc(s.id)}"${k.cls ? ` class="${k.cls}"` : ''}><div class="lbl">${k.tag}${window.SBDSub.html(s.label)}${s.ref ? `<span class="ref">${esc(s.ref)}</span>` : ''}</div><div>${window.SharedSteps.line(s, true)}</div>${s.note ? `<div class="nt">${window.SBDSub.html(s.note)}</div>` : ''}</li>` };
  const A = '10th Ed. Art. ', OPEN = new Set(), TPX = (...ks) => ks.map(k => window.SBDFlexureUI.TP[k]).filter(Boolean);

  /* ---------- topics of the worked steps (presentation spec A, 2026-10-31; as ui/shear.js): fatigue details, GS17 flanges, shear connectors; the flexure work they quote uses the topics of the Flexure tab ---------- */
  const TOPICS = { x: () => [...TPX('own', 'n', 'steel', 'c3', 'cn', 'cr', 'plPos', 'plNeg', 'dcRh', 'dem'),
    { key: 'fdet', title: 'Detail and category', ref: A + '6.6.1.2.3', ids: /^fa\d+\.(y|cat)$/ },
    { key: 'fstr', title: 'Stresses at the detail', ref: A + '6.6.1.2.1, 6.10.5.1', ids: /^fa\d+\.(fDL|fP|fN|fLLt|df)$/, res: /\.df$/ },
    { key: 'fcyc', title: 'Cycles and limit state', ref: A + '6.6.1.2.5', ids: /^fa\d+\.(ADTTSL|eq|nn|lim)$/ },
    { key: 'fdem', title: 'Factored stress range', ref: A + '3.4.1', ids: /^fa\d+\.dem$/ },
    { key: 'fres', title: 'Nominal fatigue resistance', ref: A + '6.6.1.2.5', ids: /^fa\d+\.res$/ },
    { key: 'fnet', title: 'Net-tension rule', ref: A + '6.6.1.2.1', ids: /^fa\d+\.net$/ },
    { key: 'fok', title: 'Check, load-induced fatigue', ref: A + '6.6.1.2.2', ids: /^fa\d+\.ok/ },
    { key: 'fd4', title: 'FA4: distortion-induced fatigue detailing', ref: A + '6.6.1.3', ids: /^faD\./ },   // SBLK (2026-11-24)
    { key: 'fev', title: 'Remaining fatigue life (MBE 4th Ed. Section 7)', ref: 'AASHTO MBE 4th Ed. (2026) Arts. 7.2.2 to 7.2.5', ids: /^fa\d+\.(Rp|dfII|dfe|prone|dfmax|inf|RR|Nav|T0|N1|Nck|Yrem0|fut|Ylim|life)$/, res: /\.life$/ },
    { key: 'gT', title: 'GS17: top flange stress range', ref: A + '6.10.5.1, 6.6.1.2', ids: /^gs\d+\.(n|T\.)/ },
    { key: 'gB', title: 'GS17: bottom flange stress range', ref: A + '6.10.5.1, 6.6.1.2', ids: /^gs\d+\.B\./ },
    { key: 'sgeo', title: 'Stud dimensions, cover and penetration', ref: A + '6.10.10.1.4', ids: /^sc\.(Asc|hd|cov|pen)$/ },
    { key: 'sn', title: 'Modular ratio and effective flange width', ref: A + '4.6.2.6.1, 6.10.1.1.1b', ids: /^sc\.(n|beff)$/ },
    { key: 'sZ', title: 'Fatigue resistance of one stud', ref: A + '6.10.10.2', ids: /^sc\.(ZrI|Ffat)$|^scz\d+\.Zr$/ },
    { key: 'sz', title: 'Fatigue pitch by zone', ref: A + '6.10.10.1.2, 6.10.10.2', ids: /^scz\d+\.(I|Q|Vfat|Ffat|Vsr|lim|preq|ok)$/ },
    { key: 'sp', title: 'Pitch limits and transverse spacing', ref: A + '6.10.10.1.2, 6.10.10.1.3', ids: /^scz\d+\.(pl|st|edge)$/ },
    { key: 'sQ', title: 'Strength resistance of one stud', ref: A + '6.10.10.4.1, 6.10.10.4.3', ids: /^sc\.(QnE|Qr)$/ },
    { key: 'sP', title: 'Longitudinal force in each region', ref: A + '6.10.10.4.2', ids: /^scr\d+\.(P|Pc|Pp|Ps|Pn|Pnc|Pns)$/ },
    { key: 'sN', title: 'Number of connectors required and provided', ref: A + '6.10.10.4.1', ids: /^scr\d+\.(nreq|nprov|ok|net)/ },
    { key: 'sg', title: 'Studs over splices', ref: A + '6.10.10.4.1', ids: /^scg\d+/ }] };
  const groups = (kind, list) => window.SharedSteps.group(list, TOPICS[kind || 'x'](), { strip: false });
  const stepsHtml = (list, kind, ST) => window.SharedSteps.groupsHTML(groups(kind, list), { open: OPEN, item: q => stepLi(q, ST) });   // SBNG: ST, ui/sub.js stepSt
  const go = (k, i, id, txt) => `<a class="wk" href="#st-${esc(id)}" data-go="${k}:${i}:${esc(id)}">${txt || '§'}</a>`;
  const stCell = st => `<td class="${st === 'fail' ? 'fx-ng' : st === 'warn' ? 'fx-hi' : st === 'na' ? 'fx-na' : 'fx-ok'}">${{ pass: 'OK', fail: 'Fail', warn: 'Warning', adv: 'Advisory', na: 'n/a' }[st] || esc(st)}</td>`;
  function results(R, ctx) {   // ctx: the tab's (BEFF, 2026-11-25: the b_eff link)
    const FA = window.SBDFatigue, SC = window.SBDStuds;
    let h = '';
    const gl = [];
    if (R.faGov) gl.push([R.faGov.it.r, `${window.SBDSub.html(R.faGov.it.loc)}: ${esc(R.faGov.c.id)} ${window.SBDSub.html(R.faGov.c.title)}`, go('fa', R.FR.rows.findIndex(r => R.faGov.it.step.startsWith(`fa${r.i}.`)), R.faGov.it.step), 'Fatigue details']);
    if (R.g17) gl.push([R.g17.it.r, `${window.SBDSub.html(R.g17.it.loc)}: GS17 flange stress range (Category ${ct(R.g17.it.cat)}, Fatigue ${R.g17.it.lim})`, go('gs', R.g17.i, R.g17.it.step), 'Flanges, every station']);
    if (R.scGov) gl.push([R.scGov.it.r, `${window.SBDSub.html(R.scGov.it.loc)}: ${esc(R.scGov.c.id)} ${window.SBDSub.html(R.scGov.c.title)}`, go('sc', 0, R.scGov.it.step), 'Studs']);
    const top = gl.reduce((a, b) => (!a || b[0] > a[0] ? b : a), null);
    h += `<section class="sec"><div class="secHead">Fatigue &amp; studs: governing</div><div class="secBody"><p class="note">${R.what}</p>${ctx && window.SBDSub && window.SBDSub.beffNote ? window.SBDSub.beffNote(ctx.P, ctx.g || 0) : ''}
      <p class="note">${window.SBDSub.html(FA.setText(R.set))}.</p>
      ${top ? `<p>Governing ratio <b class="${cls(top[0])}">${fmt(top[0], 3)}</b>: ${top[1]} ${top[2]}</p>` : ''}
      <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Group</th><th class="lft">Governing item</th><th>Ratio</th><th></th></tr></thead><tbody>
      ${gl.map(q => `<tr><td class="lft">${q[3]}</td><td class="lft">${q[1]}</td><td class="${cls(q[0])}">${rt3(q[0])}</td><td>${q[2]}</td></tr>`).join('')}</tbody></table></div>
      ${R.FR.errors.length ? `<div class="alert err">Fatigue: ${R.FR.errors.map(esc).join('; ')}</div>` : ''}${R.SR.errors.length ? `<div class="alert err">Shear connectors: ${R.SR.errors.map(esc).join('; ')}</div>` : ''}</div></section>`;
    h += `<section class="sec"><div class="secHead">Fatigue &amp; studs: graphics</div><div class="secBody"><div data-gfxb="fatigue"></div><div data-gfxb="fatigue-chart"></div></div></section>`;   // drawn by ui/tabgraphics-b.js from the results below
    // fatigue details
    if (!R.FR.errors.length) { const C = R.FC, ck = id => C.find(c => c.id === id);
      h += `<section class="sec"><div class="secHead">Fatigue details (FA1, FA2, FA3; 6.6.1.2, 6.10.5.3)</div><div class="secBody"><p class="note">ADTT<sub>SL</sub> = ${fmt(R.FR.ADTTSL, 0)} trucks/day. Each detail: Fatigue I where ADTT<sub>SL</sub> is at least its infinite-life equivalent, else Fatigue II. Exempt: net compression under the permanent loads (FA2).</p>
        <div class="tscroll fx-list"><table class="tbl"><thead><tr><th class="lft">Detail</th><th>Cat.</th><th>n</th><th>Limit state</th><th>γ(Δf) (ksi)</th><th>(ΔF)<sub>n</sub> (ksi)</th><th>FA1</th><th>FA3</th></tr></thead><tbody>
        ${R.FR.rows.map((r, i) => { const a = ck('FA1').items[i], v = ck('FA3').items.find(it => it.step === `fa${r.i}.okV`); return `<tr data-fa="fa:${i}" class="${S.sel && S.sel.k === 'fa' && S.sel.i === i ? 'sel' : ''}"><td class="lft">${esc(r.name)}${r.exempt ? ' (exempt)' : ''}</td><td>${ct(r.cat)}</td><td>${r.nn}</td><td>Fatigue ${r.lim}</td><td>${fmt(r.dem, 2)}</td><td>${fmt(r.res, 2)}</td><td class="${r.exempt ? 'fx-ok' : cls(a.r)}">${r.exempt ? 'exempt' : fmt(a.r, 3)}</td>${v ? `<td class="${cls(v.r)}">${fmt(v.r, 3)}</td>` : '<td class="fx-na">n/a</td>'}</tr>`; }).join('')}
        </tbody></table></div><p class="note">${C.filter(c => !['FA1', 'FA2', 'FA3'].includes(c.id)).map(c => `${esc(c.id)} ${window.SBDSub.html(c.title)}: ${c.items.length ? c.items.map(it => `${window.SBDSub.html(it.loc)} — ${{ pass: 'OK', fail: 'fails', warn: 'warning', na: 'n/a' }[it.st]}${/^faD\./.test(it.step || '') ? ` ${go('fd', 0, it.step)}` : ''}`).join('; ') : esc(c.naWhy)}`).join('. ')}.</p></div></section>`; }
    // remaining fatigue life (MBE 4th Ed. Section 7; 2026-11-10)
    if (!R.FR.errors.length && R.FR.ev.on) { const V = R.FR.ev, C = R.FC, ck = id => C.find(c => c.id === id) || { items: [] }, LN = { min: 'minimum', E1: 'Evaluation 1', E2: 'Evaluation 2', mean: 'mean' }[V.level];
      h += `<section class="sec" id="fa-ev"><div class="secHead">Remaining fatigue life (FA5, FA6; MBE 4th Ed. Section 7)</div><div class="secBody"><p class="note">${esc(window.SBDFatigue.EV_BASIS)}</p>
        <p class="note">Present age a = ${fmt(V.yearEval - V.yearOpen, 0)} years; present ADTT<sub>SL</sub> ${fmt(V.ADTT, 0)}${V.ADTT0 != null ? `, first year ${fmt(V.ADTT0, 0)}` : ' (first year: present/(1+g)<sup>a</sup>)'}; g = ${fmt(V.g, 2)} %/yr${V.ADTTlim != null ? `; ADTT<sub>SL</sub> limit ${fmt(V.ADTTlim, 0)}` : ''}; R<sub>s</sub> = ${fmt(V.Rs, 2)}; ${V.wim ? 'weigh-in-motion truck weights' : 'LRFD fatigue truck'}; ${LN} life; required ${fmt(V.target, 0)} years. Inputs: the Fatigue &amp; studs input tab.</p>
        <div class="tscroll fx-list"><table class="tbl"><thead><tr><th class="lft">Detail</th><th>Cat.</th><th>R<sub>p</sub></th><th>(Δf)<sub>eff</sub> (ksi)</th><th>(Δf)<sub>max</sub> (ksi)</th><th>(ΔF)<sub>TH</sub> (ksi)</th><th>FA5</th><th>R<sub>R</sub></th><th>Y<sub>REM</sub> (years)</th><th>FA6</th></tr></thead><tbody>
        ${R.FR.rows.map((r, i) => { const e = r.ev, lv = e.lives[V.level], f6 = ck('FA6').items.find(it => it.step === `fa${r.i}.life`);
          return `<tr data-fa="fa:${i}" class="${S.sel && S.sel.k === 'fa' && S.sel.i === i ? 'sel' : ''}"><td class="lft">${esc(r.name)}</td><td>${ct(r.cat)}</td><td>${fmt(e.Rp, 3)}</td><td>${fmt(e.dfe, 2)}</td><td>${fmt(e.dfmax, 2)}</td><td>${fmt(r.th, 2)}</td>${!e.prone ? '<td class="fx-ok">not fatigue-prone (7.2.3)</td><td></td><td>not evaluated</td>' : `<td class="${e.inf ? 'fx-ok' : 'fx-hi'}">${e.inf ? 'infinite' : 'finite'}</td><td>${e.inf ? '' : fmt(lv.RR, 2)}</td><td>${e.inf ? '∞' : fmt(lv.rem, 1)}</td>`}${f6 ? stCell(f6.st) : '<td class="fx-na">n/a</td>'}</tr>`; }).join('')}
        </tbody></table></div><p class="note">Click a row for its work (the steps below the fatigue checks). FA8 (Art. 7.2.3, Eq. 7.2.3-1, p. 7-5): a detail is evaluated only where 2.2(Δf)<sub>tension</sub> exceeds its unfactored dead-load compression; one that is not fatigue-prone is not evaluated. FA6 fails where Y<sub>REM</sub> is less than the required remaining life; its ratio (required / Y<sub>REM</sub>) counts in the governing fatigue ratio.</p></div></section>`; }
    // GS17
    if (R.gs17) h += `<section class="sec"><div class="secHead">Flange stress range at every station (GS17; 6.6.1.2, 6.10.5.1)</div><div class="secBody"><p class="note">Top flange Category ${ct(R.cats.T)}, bottom flange Category ${ct(R.cats.B)}; the Fatigue I ranges are those of the Flexure tab; n by station (Table 6.6.1.2.5-1).</p>
      <div class="tscroll fx-list"><table class="tbl"><thead><tr><th class="lft">Station</th><th>n</th><th>Top: limit state</th><th>Top ratio</th><th>Bottom: limit state</th><th>Bottom ratio</th></tr></thead><tbody>
      ${R.gs17.map((q, i) => `<tr data-fa="gs:${i}" class="${S.sel && S.sel.k === 'gs' && S.sel.i === i ? 'sel' : ''}${R.g17 && R.g17.i === i ? ' fx-gov' : ''}"><td class="lft">${esc(q.r.name)}</td><td>${q.o.fatN}</td><td>Fatigue ${q.o.fatT.lim}</td><td class="${cls(q.o.items[0].r)}">${fmt(q.o.items[0].r, 3)}</td><td>Fatigue ${q.o.fatB.lim}</td><td class="${cls(q.o.items[1].r)}">${fmt(q.o.items[1].r, 3)}</td></tr>`).join('')}
      </tbody></table></div></div></section>`;
    // studs
    if (!R.SR.errors.length) { const Sr = R.SR, C = R.SCC, ck = id => C.find(c => c.id === id) || { items: [] };
      const BB = Sr.beffMode !== 'girder' && ctx && ctx.P && window.SBDModel && window.SBDModel.beffBridgeOf ? window.SBDModel.beffBridgeOf(ctx.P, ctx.P.girders[ctx.g || 0]) : null;   // BEFF-1 (2026-11-26): the governing line
      h += `<section class="sec"><div class="secHead">Shear connectors (6.10.10): ${Sr.zones.length} pitch zones, ${Sr.regions.length} strength regions</div><div class="secBody">
        <p class="note" id="sc-edition">${SC_ED}</p>
        ${R.skV && R.skV.on && R.skV.spans.some(q => q.rVf > 1) ? `<p class="note" id="sc-skewvx">The fatigue shear range V<sub>f</sub> of each zone uses the shear skew correction tapered to 1.0 at mid-span (4.6.2.2.3c; Loads input tab, Distribution): g<sub>fat,V</sub>(x) at each station, worked on the <a href="#" data-gotab="an">Analysis tab</a> (steps an.gVx.fat).</p>` : ''}
        <p class="note">Studs ${fmt(Sr.d, 3)} × ${fmt(Sr.h, 2)} in: Q<sub>r</sub> = ${fmt(Sr.Qr, 2)} kip ${go('sc', 0, 'sc.Qr')}, Z<sub>r</sub> (Fatigue I) = ${fmt(Sr.Zr, 3)} kip ${go('sc', 0, 'sc.ZrI')}; b<sub>eff</sub> = ${fmt(Sr.dk.beff, 2)} in (${Sr.beffMode === 'girder' ? 'this girder\'s own, 6.10.10 (default)' : `bridge-wide, as GirderDetail (option): the smallest b<sub>eff</sub> of the girder lines${BB && BB.j != null ? `, min(${BB.list.map(q => `G${q.j + 1} ${fmt(q.v, 2)}`).join(', ')}) on G${BB.j + 1}` : ''}`}) ${go('sc', 0, 'sc.beff')}${ctx && window.SBDSub && window.SBDSub.beffLink && ctx.P.xs ? ' ' + window.SBDSub.beffLink(ctx.P, Sr.beffMode === 'girder' ? (ctx.g || 0) : BB && BB.j != null ? BB.gi : Math.max(0, ctx.P.girders.findIndex(q => q.position === 'exterior')), Sr.beffMode === 'girder' ? window.SBDAnalysis.lineOf(ctx.P, ctx.P.girders[ctx.g || 0]) : BB && BB.j != null ? BB.j : 0, 'worked') : ''}; F<sub>fat</sub> = ${fmt(Sr.Ffat, 4)} kip/in; γ Fatigue I = ${fmt(Sr.gf, 2)} (the Fatigue &amp; studs input, one source).</p>
        ${R.oldFat ? `<div class="alert">The saved γ Fatigue I (studs) ${esc(R.oldFat.was)} is no longer used (now ${fmt(R.oldFat.now, 2)}, the Fatigue &amp; studs input γ Fatigue I).</div>` : ''}
        ${R.alt ? `<p class="note">For comparison: with ${Sr.beffMode === 'girder' ? 'the bridge-wide (GirderDetail)' : 'this girder\'s own'} b<sub>eff</sub> = ${fmt(R.alt.beff, 2)} in the largest SC1 ratio would be ${fmt(R.alt.sc1, 3)} (now ${fmt(R.alt.sc1o, 3)}) and the largest SC2 ratio ${fmt(R.alt.sc2, 3)} (now ${fmt(R.alt.sc2o, 3)}).</p>` : ''}
        <div class="tscroll fx-list"><table class="tbl"><thead><tr><th class="lft">Zone</th><th>Studs</th><th>V<sub>f</sub> (kip)</th><th>Limit state</th><th>Z<sub>r</sub> (kip)</th><th>V<sub>sr</sub> (kip/in)</th><th>p<sub>max</sub> (in)</th><th>SC1</th><th>SC3</th><th>SC4</th></tr></thead><tbody>
        ${Sr.zones.map((z, i) => { const a = ck('SC1').items[i], b = ck('SC3').items[i], c4 = ck('SC4').items.filter(it => it.step && it.step.startsWith(`scz${z.i}.`)), w4 = c4.reduce((x, it) => it.st === 'fail' ? 'fail' : x, 'pass');
          return `<tr data-fa="sc:${i}"><td class="lft">${esc(z.name)} ${go('sc', 0, `scz${z.i}.ok`)}</td><td>${z.nr} @ ${fmt(z.p, 2)} in</td><td>${fmt(z.Vfr, 1)}</td><td>Fatigue ${z.fat.lim}</td><td>${fmt(z.Zr, 3)}</td><td>${fmt(z.Vsr, 3)}</td><td>${fmt(z.preq, 2)}</td><td class="${cls(a.r)}">${fmt(a.r, 3)}</td>${stCell(b.st)}${stCell(w4)}</tr>`; }).join('')}
        </tbody></table></div>
        <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Region</th><th>P (kip)</th><th>n required</th><th>n provided</th><th>SC2</th><th>SC6 (splices)</th></tr></thead><tbody>
        ${Sr.regions.map((r, i) => { const a = ck('SC2').items[i], b = ck('SC6').items.find(it => it.step === `scr${r.i}.net`);
          return `<tr><td class="lft">${esc(r.name)} ${go('sc', 0, `scr${r.i}.ok`)}</td><td>${fmt(r.P, 1)}</td><td>${fmt(r.nreq, 2)}</td><td>${r.nprov}${r.lost ? ` − ${r.lost}` : ''}</td><td class="${cls(a.r)}">${fmt(a.r, 3)}</td>${b ? `<td class="${cls(b.r)}">${fmt(b.r, 3)}</td>` : '<td class="fx-na">n/a</td>'}</tr>`; }).join('')}
        </tbody></table></div><p class="note">${C.filter(c => ['SC5', 'SC7'].includes(c.id)).map(c => `${esc(c.id)} ${window.SBDSub.html(c.title)}: ${c.items.map(it => `${window.SBDSub.html(it.loc)} — ${it.st === 'pass' ? 'OK' : 'fails'}`).join('; ')}`).join('. ')}. ${ck('SC6').naWhy ? 'SC6: ' + esc(ck('SC6').naWhy) : ''}</p></div></section>`; }
    // worked steps of the selection
    const sel = S.sel || { k: 'sc', i: 0 }; let title = '', list = [];
    if (sel.k === 'fa' && R.FR.rows && R.FR.rows[sel.i]) { const r = R.FR.rows[sel.i]; title = r.name; list = stepsOf(R, 'fa', r); }
    else if (sel.k === 'gs' && R.gs17 && R.gs17[sel.i]) { const q = R.gs17[sel.i]; title = `${q.r.name} (GS17)`; list = stepsOf(R, 'gs', q); }
    else if (sel.k === 'fd' && !R.FR.errors.length) { title = 'FA4 distortion-induced fatigue detailing'; list = stepsOf(R, 'fd'); }   // SBLK (2026-11-24): the § of FA4's items
    else if (!R.SR.errors.length) { title = 'shear connectors'; list = stepsOf(R, 'sc'); }
    /* SBNG (2026-11-24): the steps that a failing / warning check item links to (it.step), red "NG" / amber "Warning" (ui/sub.js mark; display
       only): fatigue details FA1–FA6 (FC), GS17 of the selected station (its own items: the GS17 step ids repeat from station to station),
       shear connectors SC1–SC7 (SCC) */
    const SB_ = window.SBDSub, ST = SB_.stepSt(sel.k === 'fa' || sel.k === 'fd' ? SB_.items(R.FC) : sel.k === 'gs' ? SB_.items(R.gs17 && R.gs17[sel.i] ? [R.gs17[sel.i].o] : []) : SB_.items(R.SCC));
    if (list.length) h += `<section class="sec"><div class="secHead">Worked steps, ${esc(title)}</div><div class="secBody"><p class="note">Click a row above to show its work. AASHTO LRFD 10th Ed. (2024).</p>${title === 'shear connectors' ? `<p class="note" id="sc-edition-steps">${SC_ED}</p>` : ''}${stepsHtml(list, undefined, ST)}</div></section>`;
    return h;
  }

  /* SC_ED (F5, engineer's decision 2026-11-23; text only): the edition note of the shear connector checks, on the studs card, above their worked
     steps and (SC_ED_TXT, plain text) in the report's stud section */
  const SC_ED = `<b>Edition.</b> The shear connector checks shown follow AASHTO LRFD 10th Ed. (2024) only: the fatigue resistance Z<sub>r</sub> (Art. 6.10.10.2), the pitch limits (Art. 6.10.10.1.2) and the strength Q<sub>n</sub> with φ<sub>sc</sub> (Art. 6.10.10.4, 6.5.4.2). A project designed to the 9th Ed. has different stud requirements; they are not shown here. The design specification is listed in the report's Basis of design (<a href="#" data-gotab="rpt">Report tab</a>).`;
  const SC_ED_TXT = 'Edition: the shear connector checks shown follow AASHTO LRFD 10th Ed. (2024) only: the fatigue resistance $Z_{r}$ (Art. 6.10.10.2), the pitch limits (Art. 6.10.10.1.2) and the strength $Q_{n}$ with $\\phi_{sc}$ (Art. 6.10.10.4, 6.5.4.2). A project designed to the 9th Ed. has different stud requirements; they are not shown here. The design specification is listed in Basis of design, Specification and owner.';
  /* stepsOf(R, kind, o): the worked steps of a fatigue detail ('fa', o = its row), GS17 location ('gs', o = { r, o }) or the shear connectors
     ('sc'); with custom demands the step that names them first (custom demands PR) */
  function stepsOf(R, kind, o) {
    if (kind === 'fd') return window.SBDFatigue.detSteps(R.FR);   // SBLK (2026-11-24): FA4 detailing (inputs, no demand)
    const list = kind === 'fa' ? window.SBDFatigue.steps(R.FR, o) : kind === 'gs' ? o.o.steps : window.SBDStuds.steps(R.SR);
    return R.custom ? [window.SBDCustomDemands.step('fat', R.custom, kind === 'sc' ? NaN : kind === 'gs' ? o.r.x : +o.x)].concat(list) : list;
  }
  window.SBDFatigueUI = { SC_ED, SC_ED_TXT, fatI, oldGamFat, ensure, inputs, onClick, render, build, fromAnalysis, studsOf, stepsOf, TOPICS, groups };
})();
