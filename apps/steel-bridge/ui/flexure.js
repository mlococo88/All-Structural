/* apps/steel-bridge/ui/flexure.js — the Flexure output tab (window.SBDFlexureUI): girder flexure, Strength I and Service II,
   at every location, from engine/flexure.js. Classic script; needs SharedSteps, SharedUnits, SBDSections, SBDFlexure.

   Demands: one of
     - "This project's analysis" (added 2026-10-30, report wiring PR; the default when the project is complete, SBDAnalysis.ready):
       engine/analysis.js for this girder at every analysis station, put in the shape of a hand-off by ui/rating.js fromAnalysis, with
       the project's plates, deck, materials and the stiffener layout's cross-frames (L_b), exactly as the Rating tab takes its flexure
       capacities (tests/engine/report-wiring.test.mjs: equal);
     - "Example" (the default while the project is not complete): GirderDetail's built-in Girder section moments at two locations
       (max. positive in span 1, pier 1), on the selected girder of this project (its plates at those stations, its deck and materials); or
     - a hand-off file (schema stgirder-external-demands, GirderDetail → ST-Girder): its stations, plates and deck, every
       station GirderDetail's "Check at any location" checks.
   Brace points (L_b, C_b) and f_ℓ (added 2026-10-30, paths PR; engineer's decisions SB2-W1, SB2-W2): one source for every path,
   engine/framing.js design(): the brace points of the Framing &amp; bracing tab (the girder's bearings and cross-frames; a project without framing keeps
   the stiffener layout's cross-frames, a file of another bridge its own spacing), and f_ℓ as entered on this tab (saved in the project,
   P.flexure.fl) or else from skew (C6.10.1: by the cross-frame layout, engine/framing.js flLayout; split between dead and live load per
   location with the Strength I / Service II factors, engine/flexure.js location(); F2/F3 2026-11-19, before: 1.25 × 10 / 7.5 ksi for both). The Rating tab
   takes its flexure from build() here, and the Constructibility tab the same brace points and skew f_ℓ (its own entry, P.constr.flC).
   Before, the analysis path took the stiffener layout's cross-frames and f_ℓ = 0 unless entered (the file path: framing and skew f_ℓ).
   The demand source and the other choices live in memory for this page view; f_ℓ entered is saved with the project.

   render(host, ctx): ctx = { P (project), g (girder index), changed() (f_ℓ entered, written to the project) } */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const S = { src: null, pl: null, plName: '', Lb: 20, Cb: 1, flT: 0, skew: 0, method: 'auto', R: null, key: '', sel: null, err: '' };
  /* f_ℓ entered for the girder design (ksi; saved in the project, P.flexure.fl; 0 or blank: none, the skew value is used) */
  const flEntered = P => { const v = +((P && P.flexure) || {}).fl; return isFinite(v) && v > 0 ? v : 0; };
  /* the sentence that states f_ℓ and where it comes from (equation, values, result: C6.10.1, engine/framing.js flSkew) */
  const flText = D => D.flSrc === 'entered' ? `f<sub>ℓ</sub> = ${fmt(D.fl, 2)} ksi as entered on the Flexure tab (Strength I and Service II)`
    : D.flS && D.flS.off ? `f<sub>ℓ</sub> = 0 (Strength I and Service II): ${esc(window.SBDFraming.flWhy(D.flS))} (<a href="#" data-sbset="framing.flSkOn">Settings</a>; the estimate is worked on the <a href="#" data-gotab="cf">Cross-frames tab</a>)`   // SKOFF (2026-12-01)
    : `f<sub>ℓ</sub> from skew (C6.10.1, p. 6-160, in lieu of a refined analysis): ${esc(window.SBDFraming.flWhy(D.flS))}. The unfactored f<sub>ℓ,skew</sub> is split at each location between dead and live load in the proportion of their unfactored stresses, each part with its load factor: Strength I f<sub>ℓ</sub> and Service II f<sub>ℓ,SII</sub> (GS12), steps fx.flp at each location (worked on the <a href="#" data-gotab="cf">Cross-frames tab</a>)`;
  const fmt = (x, d) => window.SharedUnits.fmt(x, d);
  /* the demand source: the one chosen (S.src), else the default: this project's analysis when the project is complete, else the example */
  const rdOf = ctx => (window.SBDAnalysis && window.SBDAnalysis.ready ? window.SBDAnalysis.ready(ctx.P, ctx.P.girders[ctx.g] ? ctx.g : 0) : { ok: false, why: ['The analysis module is not loaded.'] });
  // the choice made on the tab is saved with the project (P.demandSrc.flex, custom demands PR 2026-11-01; a hand-off file only for the page view)
  const srcOf = ctx => S.src || (window.SBDCustomDemands && window.SBDCustomDemands.srcGet(ctx.P, 'flex')) || (rdOf(ctx).ok ? 'analysis' : 'example');
  // GirderDetail's built-in Girder section rows (GM.gs.def.rows), unfactored, kip-ft
  const EX = [{ name: 'Span 1, max. positive moment', x: 44, region: 'pos', M: { DC1: 1450, DC2: 210, DW: 240, LLp: 1650, LLn: -400, UT: 0, UF: 0, FATp: 620, FATn: -150 } },
    { name: 'Pier 1', x: 109.99, region: 'neg', M: { DC1: -2300, DC2: -330, DW: -380, LLp: 250, LLn: -2400, UT: 0, UF: 0, FATp: 120, FATn: -520 } }];

  /* ---------- topics of the worked steps (presentation spec A, 2026-10-31; as the Shear & stiffeners tab, ui/shear.js) ----------
     SharedSteps.group sorts a step list into topics in the order of the check (inputs, section properties, demands, one topic per AASHTO
     sub-article, resistance, check); ids are matched whole (the list mixes the ids of several works: own., n., sec., pl., fx.). Presentation
     only: the steps, ids and values are the engines'. TP holds the topics other tabs share (Section properties, Fatigue & studs, Constructibility,
     Rating, Loads, ...): each tab takes the ones its list holds, the rest are left out when empty. */
  const A = '10th Ed. Art. ';
  const TP = {
    fyw: { key: 'fyw', title: 'Web yield strength used (hybrid section)', ref: A + '6.10.1.3', ids: /(^|\.)Fywu$/, res: /(^|\.)Fywu$/ },   // HYB-1 (2026-12-08): engine/sections.js fywStep, only where the cap applies
    own: { key: 'own', title: 'Owner load rules (η, m, haunch)', ref: '', ids: /^(own\.|fx\.own\.)/, res: /^own\.eta$/ },
    n: { key: 'n', title: 'Modular ratio and deck modulus', ref: A + '6.10.1.1.1b', ids: /^n\./, res: /^n\.n$/ },
    roll: { key: 'roll', title: 'Rolled shape: tabulated values and the three plates used', ref: '', ids: /^rolled\./, res: /^rolled\.rI$/, info: /./ },   // ROLL (2026-11-23): engine/rolled.js steps (a rolled segment only)
    steel: { key: 'steel', title: 'Steel section properties', ref: A + '6.10.1.1.1a', ids: /^sec\.s\./, res: /^sec\.s\.I$/ },
    c3: { key: 'c3', title: 'Composite section, long-term (3n)', ref: A + '6.10.1.1.1b', ids: /^sec\.c\d+\./, res: /^sec\.c\d+\.I$/ },
    cn: { key: 'cn', title: 'Composite section, short-term (n)', ref: A + '6.10.1.1.1b', ids: /^sec\.cn\./, res: /^sec\.cn\.I$/ },
    cr: { key: 'cr', title: 'Steel plus deck reinforcement (negative flexure)', ref: A + '6.10.1.1.1c', ids: /^sec\.cr\./, res: /^sec\.cr\.I$/ },
    plPos: { key: 'plPos', title: 'Plastic moment, positive flexure', ref: 'App. D6.1, Table D6.1-1', ids: /^pl\.pos\./, res: /^pl\.pos\.Mp$/, info: /./ },
    plNeg: { key: 'plNeg', title: 'Plastic moment, negative flexure', ref: 'App. D6.1, Table D6.1-2', ids: /^pl\.neg\./, res: /^pl\.neg\.Mp$/, info: /./ },
    dcRh: { key: 'dcRh', title: 'Web depth in compression and hybrid factor', ref: A + '6.10.1.10.1', ids: /^(dc|rh)\./, res: /^rh\./ },
    dem: { key: 'dem', title: 'Demands: factored moments and stresses', ref: 'Tables 3.4.1-1, -2', ids: /^(fx\.(gam\.|Mu$|Ms$|str\.|svc\.)|cd\.)/, res: /^fx\.Mu$/ },
    web: { key: 'web', title: 'Web bend-buckling resistance', ref: A + '6.10.1.9.1', ids: /^fx\.(DcS|Fcrw)$/, res: /^fx\.Fcrw$/ },
    svc: { key: 'svc', title: 'Service II: permanent deformations', ref: A + '6.10.4.2.2', ids: /^fx\.(svt\.ok|svb\.ok|web\.)/ },
    fat: { key: 'fat', title: 'Fatigue I stress range', ref: A + '6.6.1.2, 6.10.5.1', ids: /^fx\.fat[TB]$/, res: /^fx\.fatT$/ },
    lat: { key: 'lat', title: 'Flange lateral bending', ref: A + '6.10.1.6', ids: /^(flsk\.|fx\.(flim|flp)\.)/ },
    apl: { key: 'apl', title: 'Applicability of the plastic moment M_p (compact composite section)', ref: A + '6.10.6.2.2', ids: /^fx\.(apl\.\w+|cmp)$/, res: /^fx\.cmp$/ },   // MPAPL (2026-12-10)
    yld: { key: 'yld', title: 'Yield moment', ref: A + '6.10.7.1.1', ids: /^fx\.(MyT|MyB|Rh|Dp|My|Sxt)$/, res: /^fx\.My$/ },
    mn: { key: 'mn', title: 'Compact positive flexure: nominal resistance and ductility', ref: A + '6.10.7.1.2, 6.10.7.3', ids: /^fx\.(Mn\d*|cap\d*|mn\.ok|DtD|duct\.ok)$/ },
    rev: { key: 'rev', title: 'Opposite extreme (moment reversal)', ref: '', ids: /^fx\.rev$/, info: /./ },
    rb: { key: 'rb', title: 'Web load-shedding factor', ref: A + '6.10.1.10.2', ids: /^fx\.(Dc|Rb)$/, res: /^fx\.Rb$/ },
    flb: { key: 'flb', title: 'Flange local buckling', ref: A + '6.10.8.2.2', ids: /^fx\.(Fyr|FLB)$/, res: /^fx\.FLB$/ },
    ltb: { key: 'ltb', title: 'Lateral-torsional buckling', ref: A + '6.10.8.2.3', ids: /^fx\.(Cb|npr\.|rt|Lp|FyrL|Lr|LTB)/, res: /^fx\.LTB$/ },
    fnc: { key: 'fnc', title: 'Nominal flexural resistance of the compression flange', ref: A + '6.10.8.2.1', ids: /^fx\.Fnc$/ },
    chk: { key: 'chk', title: 'Check, Strength I (6.10.8)', ref: A + '6.10.8.1', ids: /^fx\.(fbu|fl|fnc\.ok|fnt\.ok)$/ },
    a6: { key: 'a6', title: 'Appendix A6 (web compact or noncompact)', ref: A + '6.10.6.2.3, App. A6', ids: /^fx\.a\d/, info: /^fx\.a\d+\.(ok|crw)$/ },
    prop: { key: 'prop', title: 'Cross-section proportions and minimum deck reinforcement (GS1–GS4)', ref: A + '6.10.2, 6.10.1.7', ids: /^fx\.gs(1|2|3|4|22)(\.|$)/ }   // engine/proportions.js (B3)
  };
  const TOPICS = { sec: ['fyw', 'own', 'n', 'roll', 'steel', 'c3', 'cn', 'cr', 'plPos', 'plNeg', 'dcRh'].map(k => TP[k]), x: ['fyw', 'own', 'n', 'steel', 'c3', 'cn', 'cr', 'plPos', 'plNeg', 'dcRh', 'prop', 'dem', 'web', 'svc', 'fat', 'lat', 'apl', 'yld', 'mn', 'rev', 'rb', 'flb', 'ltb', 'fnc', 'chk', 'a6'].map(k => TP[k]) };
  /* propHtml(rows): the proportion limits over the girder (engine/proportions.js summary): the largest ratio of each of GS1–GS4 with its
     location (a link selects it), and the warnings (GS4 top-layer share, GS22) */
  function propHtml(rows) {
    const PR = window.SBDProportions; if (!PR) return '';
    const S = PR.summary(rows); if (!S.gov.length && !S.warn.length) return '';
    const w = [...new Set(S.warn.map(q => q.id))].map(id => { const L = S.warn.filter(q => q.id === id); return `${id} at ${L.length} location${L.length > 1 ? 's' : ''} (${esc(L[0].c.na)})`; });
    return `<p class="note"><b>Proportions (6.10.2) and minimum deck reinforcement (6.10.1.7), largest ratio over the girder:</b> ${S.gov.map(q => `<a href="#" data-fxsel="${rows.indexOf(q.row)}">${esc(q.id)}</a> ${tt(q.c.title)} at ${esc(q.row.name)}: <span class="${cls(q.c.ratio)}">${fmt(q.c.ratio, 3)}</span>`).join('; ')}.${w.length ? ` <b>Warnings:</b> ${w.join('; ')}.` : ''}</p>`;
  }
  const groups = (kind, list) => window.SharedSteps.group(list, TOPICS[kind] || TOPICS.x, { strip: false });
  const OPEN = new Set();

  function css() {
    if (document.getElementById('fx-css')) return;
    const st = document.createElement('style'); st.id = 'fx-css';
    st.textContent = `.fx-ok{background:#e7f4ec;} .fx-hi{background:#fdf3d8;} .fx-ng{background:#fbe1dd;font-weight:600;} tr.fx-gov td:first-child{box-shadow:inset 4px 0 0 #b23a2a;}
      .fx-list{max-height:340px;overflow:auto;} .fx-list tr{cursor:pointer;} .fx-na{color:#64748b;font-style:italic;}`;
    document.head.appendChild(st);
  }
  const tt = t => esc(t).replace(/_\{?([A-Za-z0-9ℓ]+)(?!_)\}?/g, '<sub>$1</sub>');   // check titles: f_bu -> f<sub>bu</sub>
  const cls = r => Number.isNaN(r) || r === Infinity ? 'fx-ng' : !isFinite(r) ? '' : r > 1 + 1e-9 ? 'fx-ng' : r >= 0.9 ? 'fx-hi' : 'fx-ok';
  /* SB2-R2: the ratio of a check as shown; a non-finite ratio that is not "not applicable" carries its reason (c.ng: NG or error) */
  const rtx = c => !c ? '—' : isFinite(c.ratio) ? fmt(c.ratio, 3) : c.ng ? (Number.isNaN(c.ratio) ? esc(c.ng) : `∞ (${esc(c.ng)})`) : '—';

  /* ---------- custom demands (added 2026-11-01, custom demands PR; ui/demands.js) ---------- */
  /* fatI(P): Fatigue I γ of the Fatigue & studs inputs (P.fatigue.gam.fI), the one source for every module (FGAM, 2026-11-01); 1.75 without one */
  const fatI = P => { const v = +(((P && P.fatigue) || {}).gam || {}).fI; return v > 0 ? v : 1.75; };
  const FAC1 = { dc: 1, dw: 1, dcMin: 1, dwMin: 1, ll: 1, sll: 1, fat: 1 };   // factored rows: every load factor 1 (the values are factored already)
  /* facPl(pl): factored rows (Mu_s, Mu_l, Mu_n, …) as payload moments for fromPayload's region, C_b and nonprismatic data with the
     factors FAC1: M_DC1 = M_u,steel, M_DC2 = M_u,long-term, both LL+IM envelopes = M_u,short-term (so that the Strength I envelope at a
     station is the entered total M_u); the location's own demands are then the factored values (cust) */
  const facPl = pl => ({ ...pl, stations: pl.stations.map(s => ({ ...s, M_DC1: s.Mu_s, M_DC2: s.Mu_l, M_LLpos: s.Mu_n, M_LLneg: s.Mu_n })) });
  /* cust(locs, C, pl): the locations at the entered stations; C_b where the entered rows do not reach both brace points of the location's
     unbraced length: 1.0 (6.10.8.2.3: the moment gradient is not known there; C_b = 1.0 is always permitted), with the nonprismatic
     γ_e of the segment from its local stress (no moment diagram); factored rows: loc.factored (engine/flexure.js: each stage moment
     factored, on its own section), linear between the entered rows */
  function cust(locs, C, pl) {
    const FX = window.SBDFlexure, xs = pl.stations.map(s => s.x), x0 = Math.min(...C.xs), x1 = Math.max(...C.xs), arr = k => pl.stations.map(s => +s[k] || 0);
    return window.SBDCustomDemands.keepAt(locs, C.xs).map(L => {
      const o = { ...L }, sg = o.seg;
      if (o.region === 'neg' && sg && !(x0 <= sg.xa + 0.25 && x1 >= sg.xb - 0.25)) { o.Cb = 1; o.cbParts = null; o.cdCb = true; if (o.npr && o.npr.kind === 'ge') o.npr = { ...o.npr, geA: null, gov: null, K: '' }; }
      if (C.mode === 'fac') { const at = k => FX.feAt(xs, arr(k), o.x);
        o.factored = { str: { DC1: at('Mu_s'), DC2: at('Mu_l'), LL: at('Mu_n') }, svc: { DC1: at('Ms_s'), DC2: at('Ms_l'), LL: at('Ms_n') }, fat: { p: at('Mf_p'), n: at('Mf_n') } };
        delete o.pl; }   // the region: fromPayload's, from the factored M_u (FAC1)
      return o; });
  }
  /* stepsOf(R, r): the worked steps of location r; with custom demands the step that names them first ("Demands: entered (Custom)") */
  const stepsOf = (R, r) => { if (!R || !R.custom) return r.steps;
    const C = R.custom, x0 = Math.min(...C.xs), x1 = Math.max(...C.xs), sg = r.seg, s = window.SBDCustomDemands.step('flex', C, r.x);
    if (r.region === 'neg' && sg && !(x0 <= sg.xa + 0.25 && x1 >= sg.xb - 0.25)) s.note += ` C_b = 1.0: the entered rows do not reach both brace points of this unbraced length (${fmt(sg.xa, 2)} to ${fmt(sg.xb, 2)} ft), so the moment gradient is not known (6.10.8.2.3: C_b = 1.0).`;
    return [s].concat(r.steps); };
  function inputs(ctx) {
    const P = ctx.P, M = window.SBDModel, G = M.GRADES, m = P.materials, d = P.deck, g = P.girders[ctx.g] || P.girders[0], SEC = window.SBDSections, FX = window.SBDFlexure;
    // ctx.src / ctx.pl / ctx.plName / ctx.fl / ctx.method: the caller's choices (the Report tab, build()), else the tab's own (S)
    const src = ctx.src || srcOf(ctx), plIn = ctx.pl !== undefined ? ctx.pl : S.pl, plName = ctx.plName != null ? ctx.plName : S.plName, flIn = ctx.fl != null ? ctx.fl : flEntered(P), meth = ctx.method || S.method;
    if (src === 'file') {
      if (!plIn) return { err: 'Choose a hand-off file (GirderDetail → ST-Girder demands, .json).' };
      // brace points: this project's framing when the file is of this bridge (its supports), girder = the file's girder (SB2-O9); else every ≤ L_b
      // f_ℓ: the value entered, else from the file's skews as GirderDetail takes it (C6.10.1: 1.25 × 10 / 7.5 ksi where a support is skewed > 20°)
      const pl = plIn, gd = pl.girderDetail || {}, FRM = window.SBDFraming;
      const D = FRM.design(P, ctx.g, { sup: (pl.member || {}).supports, line: (+gd.girder || 1) - 1, skews: (gd.skew || {}).bySupport || [0], ext: gd.position === 'exterior', fl: flIn }), frB = D.br, fl = D.fl;
      // the file's owner (pl.ownerRules.owner; paths PR 2026-10-30: OWN8 haunch 0 in the section properties for RIDOT / MassDOT, as GirderDetail
      // stored the file and as the Rating tab took it; before: the payload's haunch as stated); a file without ownerRules: as stated
      const own = (pl.ownerRules || {}).owner;
      // the owner load rules the file states (ownerRules: eta max/min, llMultiplier m; GirderDetail's own checks apply them; sb-ped-owner PR)
      const ro = pl.ownerRules || {}, re = ro.eta || {}, lfF = { eta: +re.max > 0 ? +re.max : 1, etaN: +re.min > 0 ? +re.min : 1, m: ro.llMultiplier && +ro.llMultiplier.m > 0 ? +ro.llMultiplier.m : 1, o: ro.owner || '' };
      const F = FX.fromPayload(pl, { fl, locFl: D.locFl, lf: lfF, G: { fat: fatI(P) }, ...(own ? { owner: own } : {}), ...(frB ? { braces: frB.braces, lenOf: frB.lenOf } : {}) });
      F.prj.a6.method = meth;
      return { prj: F.prj, locs: F.locs, supports: F.supports, fl, flS: D.flS, frB, D, what: `${esc(plName)}: ${F.locs.length} stations (every station GirderDetail checks); plates, deck and skews from the file; L<sub>b</sub>, C<sub>b</sub> ${frB ? `from this project's framing, girder G${frB.line + 1} (its own bearings and cross-frames; Cross-frames tab)` : `from its cross-frame spacing ${fmt(F.Lb, 2)} ft (the file is not of this project's bridge, or the project has no framing)`}; ${flText(D)}.` };
    }
    if (src === 'analysis' || src === 'custom') {
      // as ui/rating.js build() with this app's analysis (the Rating tab's flexure capacities): the same payload, options and project overrides
      // custom (added 2026-11-01, custom demands PR): the rows entered on this tab (ui/demands.js payload: this project's plates, deck,
      // materials, skews and owner), the same path; only the locations at the entered stations are kept (cust() below)
      const RUI = window.SBDRatingUI, RT = window.SBDRating, OW = window.SBDOwners, gi = P.girders[ctx.g] ? ctx.g : 0, CD = window.SBDCustomDemands;
      if (src === 'custom' && !CD) return { err: 'ui/demands.js is not loaded.' };
      const C = src === 'custom' ? CD.payload(P, gi, 'flex') : null; if (C && C.err) return { err: C.err };
      if (!C && (!RUI || !RUI.fromAnalysis)) return { err: 'ui/rating.js is not loaded (it puts the analysis in the shape of a hand-off).' };
      const A = C ? { pl: C.mode === 'fac' ? facPl(C.pl) : C.pl, R: null } : ctx.an || RUI.fromAnalysis(P, gi); if (A.err) return { err: A.err };   // ctx.an: the caller's fromAnalysis (the Rating tab: one analysis)
      // A.pl as it is (sb-ped-owner PR): LL+IM includes the pedestrian load (pedestrianInLL) and M_PL gives its part, so that the owner
      // multiplier m is kept off it; fromPayload does not add M_PL again (SB2-R1). The owner load rules η, m: factorsOwner (OWN6/OWN7)
      const plR = A.pl, sup = (plR.member || {}).supports || [], own = (P.ownerRules || {}).owner || 'AASHTO', lf = OW.loadFactors(own, (P.ownerRules || {}).eta, (P.xs || {}).nb);
      // brace points and f_ℓ: engine/framing.js design() (SB2-W1, SB2-W2): the Framing &amp; bracing tab, f_ℓ entered or from skew
      const D = window.SBDFraming.design(P, gi, { fl: flIn }), fopt = { owner: own, rebar: window.SBDModel.deckRebar(P), fl: D.fl, locFl: D.locFl, lf, G: { fat: fatI(P), ...(ctx.G || {}) } };   // MDSW2: ctx.G, factors in place of the defaults (MassDOT Case II: { ll: 1.35 }); absent: as before
      let bTxt;
      if (D.br) { fopt.braces = D.braces; fopt.lenOf = D.lenOf; bTxt = `the Framing &amp; bracing tab: G${D.br.line + 1}'s bearings and cross-frames (${D.braces.length} brace points; Cross-frames tab)`; }
      else { const fr = ((P.stiffeners || {}).layout || {}).frames || {};   // no framing (Framing &amp; bracing tab) or its layout has errors: the stiffener layout's cross-frames, as before
        if (Array.isArray(fr.at) && fr.at.length) fopt.braces = [...new Set([...sup, ...fr.at.map(Number)])].sort((a, b) => a - b); else fopt.Lb = +fr.Lb || 25;
        bTxt = `the cross-frames of the stiffener layout (the project has no framing on the Framing &amp; bracing tab, or its layout has errors: ${fopt.braces ? `${fopt.braces.length} brace points` : `L<sub>b</sub> = ${fmt(fopt.Lb, 2)} ft`})`; }
      if (C && C.mode === 'fac') { delete fopt.lf; fopt.G = FAC1; }   // factored as entered: no load factor, η or m (the region and C_b from the factored M_u)
      const F = FX.fromPayload(plR, fopt);
      if (C) F.locs = cust(F.locs, C, plR);
      F.prj.mat = window.SBDModel.fywMat(P, { Fyt: G[m.steel.top].Fy, Fyb: G[m.steel.bot].Fy, Fyw: G[m.steel.web].Fy, Fyr: m.rebar.Fyr, fc: m.concrete.fc });   // HYB-1: F_yw used ≤ 1.20 F_yf,min (Art. 6.10.1.3)
      F.prj.deck = { composite: d.composite !== false, ts: d.ts, tdeck: d.tdeck, haunch: OW.haunchInProps(d.haunch, lf), rebar: window.SBDModel.deckRebar(P) };   // SBLB: the longitudinal bars (A_r on each location's b_eff)
      F.prj.n = SEC.modularRatio(m.concrete.fc, m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc, m.concrete.K1, m.concrete.nRule).n;
      F.prj.rebarInPositive = !!d.rebarInPositiveMp;
      F.prj.rolled = window.SBDRolled ? window.SBDRolled.webs(P.girders[gi]) : [];   // ROLLTW (2026-12-03): GS1 t_w ≥ 0.25 in of a rolled shape (6.7.3)
      F.prj.plateSegs = window.SBDRolled ? ((P.girders[gi] || {}).segments || []).filter(s => !window.SBDRolled.shapeOf(s)).map(s => ({ x0: +s.x0, x1: +s.x1 })) : [];   // SBLTB2 (2026-12-08): built-up wins at a rolled / plate joint (A6 k_c, LTB F_yr)
      F.prj.a6.method = meth;
      const AR = A.R;
      if (C) return { prj: F.prj, locs: F.locs, supports: F.supports, fl: D.fl, flS: D.flS, frB: D.br, D, custom: C,
        what: `Demands: entered (Custom), ${C.mode === 'fac' ? `factored (${esc(CD.SPECS.flex.fac.combo)})` : 'unfactored by load case, with the Strength I and Service II load factors and the owner\'s η and m of this project'}: ${C.rows.length} row(s) on ${esc(P.girders[gi].label || P.girders[gi].id)}, ${F.locs.length} location(s) checked (each entered station; both sides of a support or plate change there); the project's plates, deck and materials at each station; L<sub>b</sub> from ${bTxt}; C<sub>b</sub> from the entered moments where the rows reach both brace points of the unbraced length, else 1.0; ${flText(D)}.` };
      return { prj: F.prj, locs: F.locs, supports: F.supports, fl: D.fl, flS: D.flS, frB: D.br, D,
        what: `This project's analysis of ${esc(P.girders[gi].label || P.girders[gi].id)} (Analysis tab: settings, loads, factors): ${F.locs.length} locations on ${plR.stations.length} stations, ${sup.length - 1} span(s); the project's plates, deck and materials; L<sub>b</sub>, C<sub>b</sub> from ${bTxt}; ${flText(D)}. The same locations and capacities as the Rating tab.${AR && AR.warnings && AR.warnings.length ? '<br>' + AR.warnings.map(esc).join('<br>') : ''}` };
    }
    // owner rules as the Section properties tab (index.html calc()): OWN8 haunch 0 in the section properties, OWN17 w_c for E_c
    const OW = window.SBDOwners, own = P.ownerRules || {}, lf = OW ? OW.loadFactors(own.owner, own.eta, P.xs && P.xs.nb) : null, hP = OW ? OW.haunchInProps(d.haunch, lf) : d.haunch;
    const nr = SEC.modularRatio(m.concrete.fc, m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc, m.concrete.K1, m.concrete.nRule);
    const nc = d.composite === false;   // noncomposite: 6.10.8 / App. A6 in both regions, steel section alone (engine/flexure.js)
    const prj = { deck: { composite: !nc, ts: d.ts, tdeck: d.tdeck, haunch: hP, rebar: window.SBDModel.deckRebar(P) }, mat: window.SBDModel.fywMat(P, { Fyt: G[m.steel.top].Fy, Fyb: G[m.steel.bot].Fy, Fyw: G[m.steel.web].Fy, Fyr: m.rebar.Fyr, fc: m.concrete.fc }),
      n: nr.n, rebarInPositive: !!d.rebarInPositiveMp, G: lf ? FX.factorsOwner(lf, { fat: fatI(P) }) : FX.factors({ fat: fatI(P) }), a6: { method: S.method, skews: [S.skew], curved: false }, rolled: window.SBDRolled ? window.SBDRolled.webs(g) : [] };   // ROLLTW (2026-12-03)
    const GS = window.SBDModel.wsSegments(P, g.segments), segAt = x => GS.find(s => x >= s.x0 && x < s.x1) || GS[GS.length - 1];   // UWS: the design (net) plates
    const DX = window.SBDFraming.design(P, ctx.g, { fl: flIn });   // f_ℓ entered, else from the project's skews (SB2-W1); L_b, C_b as entered here
    const cont = P.spans.continuity === 'continuous' && P.spans.lengths.length > 1;
    const bOf = (window.SBDModel && window.SBDModel.beffOf ? window.SBDModel.beffOf(P, g) : g.beff);   // BEFF (2026-11-25): this line's b_eff (calculated, or the type's override)
    const locs = EX.filter(e => cont || e.region === 'pos').map(e => { const s = segAt(e.x); return { name: e.name, x: e.x, region: e.region, cont, plates: { D: s.D, tw: s.tw, topB: s.topB, topT: s.topT, botB: s.botB, botT: s.botT }, beff: bOf, Lb: S.Lb, Cb: S.Cb, fl: DX.fl, ...DX.locFl(e.x), flT: nc ? S.flT : 0, M: e.M }; });
    return { prj, locs, supports: null, fl: DX.fl, flS: DX.flS, frB: null, D: DX, what: `Example demands: GirderDetail's built-in Girder section moments, on ${esc(g.label || g.id)} (its plates at x = 44 and 109.99 ft). L<sub>b</sub> = ${fmt(S.Lb, 2)} ft, C<sub>b</sub> = ${fmt(S.Cb, 2)} as entered; ${flText(DX)}.`
      + (lf && lf.h0 && !nc ? ` Haunch taken as 0 in the section properties (${esc(lf.cite.h)}; owner rule OWN8), as on the Section properties tab.` : '')
      + (nc ? ' <b>Noncomposite girder:</b> every load on the steel section alone, no deck rebar; 6.10.8 or App. A6 (6.10.6.2.3) in both regions, top flange in compression in positive flexure; Service II Eq. 6.10.4.2.2-3.' : '') };
  }
  /* MDSW2 (2026-12-15, engineer's decision; CLAUDE.md §4): MassDOT LRFD Bridge Manual Part I 3.5.3.11 Case II, the sidewalk beams in the
     Strength II combination: engine/analysis.js R.caseII (one HL-93 design truck at g_II, no IM, no lane, no pedestrian load) in place of
     LL+IM, γ_LL = 1.35 (× the owner's η, m), the permanent-load factors as Strength I; the same locations, brace points and f_ℓ as this
     tab. Only the strength checks GS6 to GS10 (ductility, proportions, Service II and fatigue are not part of Case II). caseII(ctx): null
     when the girder type has no Case II (not MassDOT, no sidewalk beam on its lines, or the demands are not this project's analysis);
     else { g, c (R.caseII), rows, gov } or { err }. ctx = { P, g, method, AR (the analysis, optional) }. */
  const C2_KEEP = /^GS(6|7|8|9|10)$/, C2_LAB = 'Strength II (MassDOT 3.5.3.11 Case II)', C2_REF = 'MassDOT LRFD Bridge Manual Part I 3.5.3.11 (Case II); AASHTO LRFD 10th Ed. Table 3.4.1-1 (Strength II)';
  const c2Txt = t => String(t == null ? '' : t).replace(/Strength I(?![IV])/g, 'Strength II');
  function caseII(ctx) {
    const P = ctx.P, gi = P.girders[ctx.g] ? ctx.g : 0, AN = window.SBDAnalysis, RUI = window.SBDRatingUI, FX = window.SBDFlexure; if (!AN || !RUI || !RUI.fromAnalysis) return null;
    let AR = ctx.AR; if (!AR) { try { AR = AN.analyzeGirder(P, gi); } catch (e) { return { err: 'Analysis: ' + (e && e.message) }; } }
    if (!AR || !AR.caseII) return null;
    const A = RUI.fromAnalysis(P, gi, { R: { ...AR, pl: null }, ll: AR.caseII }); if (A.err) return { err: A.err };   // no pedestrian load with the truck on the sidewalk
    const F = build({ P, g: gi, src: 'analysis', an: A, method: ctx.method, G: { ll: 1.35 } }); if (F.err) return { err: F.err };
    const c = AR.caseII, g = c.g;
    F.rows.forEach(r => { r.checks = r.checks.filter(q => C2_KEEP.test(q.id)).map(q => ({ ...q, title: c2Txt(q.title) })); r.gov = FX.govern(r.checks);
      const lane = g > 0 ? r.MLL / g : 0;
      let memo = null; Object.defineProperty(r, 'stepsII', { enumerable: false, get: () => memo || (memo = [{ id: 'fx.gam.c2', label: `MassDOT 3.5.3.11 Case II live load at this location: one HL-93 design truck (14 to 30 ft rear axle spacing) with the Case II factor g_II, no IM, no lane load, no pedestrian load`, sym: 'M_{LL,II}', eq: 'g_{II}\\,M_{truck}',
        sub: `${window.SharedSteps.n(g, 4)} \\times ${window.SharedSteps.n(lane, 2)}`, value: r.MLL, unit: 'kip-ft', d: 1, ref: C2_REF, note: `g_II = ${window.SharedSteps.n(g, 4)}: the largest on this girder type's lines ${c.lines.map(j => 'G' + (j + 1)).join(', ')} (Loads & LLDF tab, MassDOT 3.5.3.11 Case II). M_truck: the truck's per-lane envelope at this location (the moving-load engine, the Analysis tab's live-load model). In the steps below M_LL+IM is this M_LL,II.` }]
        .concat(r.steps.map(q => ({ ...q, label: c2Txt(q.label), note: q.note ? c2Txt(q.note) : q.note })))) }); });   // r.steps is a lazy getter: stepsII likewise
    const gov = F.rows.reduce((b, r) => (r.gov && (!b || FX.gr(r.gov) > FX.gr(b.gov)) ? r : b), null);
    return { g, c, rows: F.rows, gov, what: F.what };
  }
  function calc(ctx) {
    S.err = ''; S.R = null;
    const I = inputs(ctx); if (I.err) { S.err = I.err; S.key = key(ctx); return; }   // SPERR2: the key of the run, so its error shows
    try { const R = window.SBDFlexure.girder(I.locs, I.prj, { supports: I.supports }); S.R = { ...R, what: I.what, custom: I.custom || null }; S.sel = R.gov ? R.rows.indexOf(R.gov) : 0; }
    catch (e) { S.err = 'Calculation error: ' + (e && e.message); }
    S.XC = null; if (S.R && window.SBDExtCap && ['analysis', 'custom'].includes(ctx.src || srcOf(ctx))) S.XC = window.SBDExtCap.check(ctx.P, ctx.g || 0);   // SBEXC (2026-12-29): the exterior girder's capacity (Art. 2.5.2.7.1; ui/extcap.js)
    S.C2 = null; S.sel2 = null; if (S.R && (ctx.src || srcOf(ctx)) === 'analysis') try { S.C2 = caseII({ P: ctx.P, g: ctx.g, method: S.method }); } catch (e) { S.C2 = { err: 'MassDOT Case II: ' + (e && e.message) }; }   // MDSW2
    S.key = key(ctx);
  }
  const key = ctx => JSON.stringify([ctx.P, ctx.g, srcOf(ctx), S.plName, S.Lb, S.Cb, S.flT, S.skew, S.method]);   // f_ℓ entered is in ctx.P (P.flexure.fl)
  /* build(ctx): the tab's calculation without the page (the Report tab, the Rating tab): ctx = { P, g, src, pl, plName, fl, method, an }
     (each optional, else the tab's own choice; fl: an f_ℓ to use instead of the project's entry; an: ui/rating.js fromAnalysis(P, g),
     already run); returns engine/flexure.js girder() { rows, gov, … } plus { prj, what, fl, flS, frB, D (engine/framing.js design) } or
     { err }. */
  function build(ctx) {
    const I = inputs(ctx); if (I.err) return { err: I.err };
    return { ...window.SBDFlexure.girder(I.locs, I.prj, { supports: I.supports }), prj: I.prj, what: I.what, fl: I.fl, flS: I.flS, frB: I.frB, D: I.D, custom: I.custom || null };
  }

  /* SBNG (2026-11-24): a step that a failing check row of this location links to (c.step) red with "NG" (ui/sub.js mark); display only */
  const stepLi = (s, ST) => { const k = window.SBDSub.mark(s, ST); return `<li id="st-${esc(s.id)}"${k.cls ? ` class="${k.cls}"` : ''}><div class="lbl">${k.tag}${window.SBDSub.html(s.label)}${s.ref ? `<span class="ref">${esc(s.ref)}</span>` : ''}</div><div>${window.SharedSteps.line(s, true)}</div>${s.note ? `<div class="nt">${window.SBDSub.html(s.note)}</div>` : ''}</li>` };
  /* MDSW2: the Case II card (caseII result C; sel: the selected location). The worked steps of the location keep their topics; their DOM ids
     take the prefix c2- (st-c2-fx.Mu …) so that they do not clash with the Strength I steps above. */
  function c2Card(C, sel) {
    if (!C) return '';
    if (C.err) return `<section class="sec" id="fx-c2"><div class="secHead">MassDOT 3.5.3.11 Case II (Strength II), sidewalk beams</div><div class="secBody"><div class="alert err">${esc(C.err)}</div></div></section>`;
    const rows = C.rows, gv = C.gov, r = rows[sel] != null ? rows[sel] : gv || rows[0], pre = q => ({ ...q, id: 'c2-' + q.id });
    const chk = r ? r.checks.map(c => ({ ...c, step: c.step ? 'c2-' + c.step : c.step })) : [];
    return `<section class="sec" id="fx-c2"><div class="secHead">MassDOT 3.5.3.11 Case II (Strength II), sidewalk beams</div><div class="secBody">
      <p class="note">MassDOT LRFD Bridge Manual Part I 3.5.3.11, Case II: a sidewalk beam also carries one HL-93 design truck with its wheel line 2 ft from the barrier face, as if there were no sidewalk, in the Strength II combination (γ<sub>LL</sub> = 1.35, AASHTO LRFD 10th Ed. Table 3.4.1-1; the owner's η and m as Strength I). The truck alone: no impact (IM), no design lane load, no tandem, no pedestrian load (the truck is on the sidewalk). Factor g<sub>II</sub> = ${fmt(C.g, 4)} by the rigid cross-section method (one lane, m = 1.20) (worked on the <a href="#" data-gotab="loads">Loads &amp; LLDF tab</a>, topic MassDOT 3.5.3.11 Case II), the largest on this girder type's lines ${C.c.lines.map(j => 'G' + (j + 1)).join(', ')}; no skew correction. Checked here: the strength flexure checks GS6 to GS10 at the same locations, brace points and f<sub>ℓ</sub> as above. Shear: Shear &amp; stiffeners tab. Ductility, proportions, Service II and fatigue are not part of Case II.</p>
      ${gv ? `<p>Governing: <b>${esc(gv.name)}</b>${gv.x != null && !/x = /.test(gv.name) ? ` (x = ${fmt(gv.x, 2)} ft)` : ''}, ${esc(gv.gov.id)} ${tt(gv.gov.title)}: ratio <b class="${cls(gv.gov.ratio)}">${rtx(gv.gov)}</b>.</p>` : '<p>No strength check applies.</p>'}
      <div class="tscroll fx-list fx-c2list"><table class="tbl"><thead><tr><th class="lft">Location</th><th>x (ft)</th><th>Region</th><th>M<sub>u,II</sub> (kip-ft)</th><th class="lft">Governing check</th><th>Ratio</th></tr></thead><tbody>
      ${rows.map((q, i) => `<tr data-fxc2="${i}" class="${q === r ? 'sel' : ''}${q === gv ? ' fx-gov' : ''}"><td class="lft">${esc(q.name)}</td><td>${q.x != null ? fmt(q.x, 2) : ''}</td><td>${q.pos ? 'positive' : 'negative'}</td><td>${fmt(q.Mu, 1)}</td>
        <td class="lft">${q.gov ? esc(q.gov.id) + ' ' + tt(q.gov.title) : ''}</td><td class="${q.gov ? cls(q.gov.ratio) : ''}">${q.gov ? rtx(q.gov) : '—'}</td></tr>`).join('')}
      </tbody></table></div>
      ${r ? `<h4>${esc(r.name)}${r.x != null && !/x = /.test(r.name) ? `, x = ${fmt(r.x, 2)} ft` : ''}: Case II checks</h4><div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Check</th><th>Demand</th><th>Capacity</th><th>Ratio</th><th class="lft">AASHTO LRFD 10th Ed.</th><th></th></tr></thead><tbody>
        ${chk.map(c => isFinite(c.ratio) || c.ng ? `<tr${r.gov && r.gov.id === c.id && r.gov.key === c.key ? ' class="fx-gov"' : ''}><td class="lft">${esc(c.id)} ${tt(c.title)}${c.inUse ? '' : ' <span class="fx-na">(not the method in use)</span>'}</td><td>${fmt(c.demand, 2)} ${esc(c.unit)}</td><td>${fmt(c.capacity, 2)} ${esc(c.unit)}</td><td class="${c.inUse || c.ng ? cls(c.ratio) : ''}">${rtx(c)}</td><td class="lft">${esc(String(c.ref || '').replace('AASHTO LRFD 10th Ed. ', ''))}</td><td>${c.step ? `<a class="wk" href="#st-${esc(c.step)}">§</a>` : ''}</td></tr>`
          : `<tr><td class="lft">${esc(c.id)} ${tt(c.title)}</td><td colspan="3" class="lft fx-na">${window.SBDSub.html(c.na || '')}</td><td class="lft">${esc(String(c.ref || '').replace('AASHTO LRFD 10th Ed. ', ''))}</td><td></td></tr>`).join('')}
        </tbody></table></div>
        <div class="kv"><div><span>M<sub>LL,II</sub> = g<sub>II</sub>M<sub>truck</sub></span><span>${fmt(r.MLL, 1)} kip-ft <a class="wk" href="#st-c2-fx.gam.c2">§</a></span></div><div><span>M<sub>u,II</sub></span><span>${fmt(r.Mu, 1)} kip-ft <a class="wk" href="#st-c2-fx.Mu">§</a></span></div></div>
        <p class="note">Worked steps of this location under Case II (the Strength I steps with M<sub>LL,II</sub> in place of M<sub>LL+IM</sub> and γ<sub>LL</sub> = 1.35):</p>
        ${window.SharedSteps.groupsHTML(groups('x', r.stepsII).map(t => ({ ...t, key: 'c2-' + t.key, steps: t.steps.map(pre) })), { open: OPEN, item: (ST => q => stepLi(q, ST))(window.SBDSub.stepSt(window.SBDSub.rows(chk))) })}` : ''}
    </div></section>`;
  }
  function render(host, ctx) {
    css();
    const stale = (!S.R && !S.err) || S.key !== key(ctx), src = srcOf(ctx), rd = rdOf(ctx);   // SPERR2: a run that ended in an error is current (its message shows), not out of date
    const nc = ctx.P.deck.composite === false && src === 'example';
    const opt = (v, t, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${t}</option>`;
    const AUI = window.SBDAnalysisUI, gl = ctx.P.girders[ctx.g] || ctx.P.girders[0] || {};
    let h = (AUI && AUI.srcBar ? AUI.srcBar({ src, auto: !S.src && !(window.SBDCustomDemands && window.SBDCustomDemands.srcGet(ctx.P, 'flex')), rd, g: gl.label || gl.id, plName: S.plName, example: 'GirderDetail built-in moments at two locations' }) : '')
      + `<section class="sec"><div class="secHead">Flexure: demands and options</div><div class="secBody">
      <div class="fRow"><label for="fx_src">Demands</label><select id="fx_src">${opt('analysis', 'This project\'s analysis (Analysis tab)', src)}${opt('example', 'Example (GirderDetail built-in moments)', src)}${opt('file', 'Hand-off file (GirderDetail → ST-Girder)', src)}${window.SBDCustomDemands ? opt('custom', 'Custom (entered)', src) : ''}</select></div>
      ${src === 'file' ? `<div class="fRow"><label for="fx_file">File</label><input type="file" id="fx_file" accept=".json,application/json"><span class="unit">${esc(S.plName)}</span></div>`
        : src === 'analysis' || src === 'custom' ? '' : `<div class="fRow"><label for="fx_Lb">L<sub>b</sub>, ${nc ? 'both flanges' : 'bottom flange'}</label><input type="number" step="any" id="fx_Lb" value="${S.Lb}"><span class="unit">ft</span></div>
           <div class="fRow"><label for="fx_Cb">C<sub>b</sub></label><input type="number" step="any" id="fx_Cb" value="${S.Cb}"><span class="unit"></span></div>
           <div class="fRow"><label for="fx_skew">Largest support skew</label><input type="number" step="any" id="fx_skew" value="${S.skew}"><span class="unit">° (6.10.6.2.3)</span></div>`}
      ${(() => { const skOn = window.SBDFraming.skOn((ctx.P || {}).framing);   // SKOFF (2026-12-01): the note of the input says what blank or 0 means with the setting on and off
        return `<div class="fRow"><label for="fx_fl">f<sub>ℓ</sub>, discretely braced flange (first order; blank or 0: ${skOn ? 'from skew, C6.10.1' : 'none, the C6.10.1 skew estimate is off in <a href="#" data-sbset="framing.flSkOn">Settings</a>'}; also used by the Rating tab; saved)</label><input type="number" step="any" min="0" id="fx_fl" value="${flEntered(ctx.P) || ''}" placeholder="${skOn ? `${fmt(window.SBDFraming.design(ctx.P, ctx.g).fl, 2)} (skew)` : '0 (off)'}"><span class="unit">ksi</span></div>`; })()}
      ${nc ? `<div class="fRow"><label for="fx_flT">f<sub>ℓ</sub>, top flange (first order)</label><input type="number" step="any" id="fx_flT" value="${S.flT}"><span class="unit">ksi (noncomposite)</span></div>` : ''}
      <div class="fRow"><label for="fx_m">${nc ? 'Flexure (noncomposite)' : 'Negative flexure'}</label><select id="fx_m">${opt('auto', 'Appendix A6 where permitted, else 6.10.8', S.method)}${opt('6108', '6.10.8 only', S.method)}</select></div>
      <p class="note">Load factors AASHTO LRFD 10th Ed. Tables 3.4.1-1, -2: Strength I γ<sub>DC</sub> 1.25/0.90, γ<sub>DW</sub> 1.50/0.65 by the sign of each moment, LL+IM 1.75; Service II 1.30; Fatigue I ${fmt(fatI(ctx.P), 2)} (<a href="#" data-goto="fs" data-sbset="fatigue.gam.fI">Settings › Analysis and limit states</a>; a factored Custom table: as entered). φ<sub>f</sub> = 1.0. Owner load rules (<a href="#" data-gotab="loads">Loads &amp; LLDF</a>; a file: its ownerRules): η on the Strength I factors (1/η on the minimum ones), m on HL-93 LL+IM at Strength I and Service II, not on the pedestrian load; worked in each location's steps. The demand source and f<sub>ℓ</sub> are saved with the project (a hand-off file is not), the other choices here are not.</p>
      <p class="note">${tt(window.SBDFlexure.FYR_NOTE.basis)} Worked in each location's steps (F<sub>yr</sub>, F<sub>yr</sub> LTB, App. A6 k<sub>c</sub> and F<sub>yr</sub>).</p>
      ${ctx.P.deck && ctx.P.deck.composite === false ? `<p class="note" id="fx-ncrev">Noncomposite girder: lateral-torsional buckling under reverse curvature (both flanges in compression over parts of one unbraced length, AASHTO LRFD 10th Ed. Art. 6.10.8.2.3, App. A6.3.3) is not checked. Each location checks the compression flange of its own region (the top flange in positive flexure, the bottom flange in negative flexure) with the C<sub>b</sub> of its unbraced length. This tool is for new composite designs.</p>` : ''}
      <p class="note">Constructibility (deck placement, 6.10.3: GS14–GS16, overhang brackets OH1–OH5) is checked with the construction-stage loads on the <a href="#" data-gotab="cn">Constructibility tab</a>.</p></div></section>`;
    if (window.SBDFramingUI && window.SBDFramingUI.skewOffHtml) h += window.SBDFramingUI.skewOffHtml(ctx.P, { id: 'fx-skoff', fl: flEntered(ctx.P), what: 'Flexure' });   // SKOFF (2026-12-01): '' with the setting on
    if (src === 'custom' && window.SBDCustomDemands) h += window.SBDCustomDemands.card(ctx.P, 'flex', ctx.g);   // the entered rows (ui/demands.js)
    h += `<div class="alert stale"${stale ? '' : ' hidden'}><span>Flexure results are out of date: inputs changed or nothing calculated yet.</span><button type="button" class="primary" id="fx_calc">Calculate</button></div>`;
    if (S.err && !stale) h += `<div class="alert err">${esc(S.err)}</div>`;
    else if (S.R && !stale) {
      const R = S.R, rows = R.rows, gv = R.gov;
      h += '<div id="gfx_fx"></div>';   // graphics (ui/gfxa.js)
      h += `<section class="sec"><div class="secHead">Flexure results by location</div><div class="secBody"><p class="note">${R.what}</p>${window.SBDSub && window.SBDSub.beffNote ? window.SBDSub.beffNote(ctx.P, ctx.g || 0) : ''}
        ${gv ? `<p>Governing: <b>${esc(gv.name)}</b>${gv.x != null && !/x = /.test(gv.name) ? ` (x = ${fmt(gv.x, 2)} ft)` : ''}, ${esc(gv.gov.id)} ${tt(gv.gov.title)}: ratio <b>${rtx(gv.gov)}</b>.</p>` : ''}
        ${propHtml(rows)}
        ${R.oos ? '<div class="alert">A positive-flexure location has its plastic neutral axis below the web (outside Table D6.1-1): GS5 and GS6 are not reported for that span.</div>' : ''}
        <div class="tscroll fx-list"><table class="tbl"><thead><tr><th class="lft">Location</th><th>x (ft)</th><th>Region</th><th>Method (6.10.8 / A6)</th><th class="lft">Governing check</th><th>Ratio</th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr data-fx="${i}" class="${i === S.sel ? 'sel' : ''}${r === gv ? ' fx-gov' : ''}"><td class="lft">${esc(r.name)}</td><td>${r.x != null ? fmt(r.x, 2) : ''}</td><td>${r.pos ? 'positive' : 'negative'}</td>
          <td>${r.p7 ? '' : r.useA6 ? 'App. A6' : '6.10.8'}</td><td class="lft">${r.gov ? esc(r.gov.id) + ' ' + tt(r.gov.title) : ''}</td><td class="${r.gov ? cls(r.gov.ratio) : ''}">${r.gov ? rtx(r.gov) : '—'}</td></tr>`).join('')}
        </tbody></table></div></div></section>`;
      const r = rows[S.sel] || rows[0];
      if (r) {
        h += `<section class="sec"><div class="secHead">${esc(r.name)}${r.x != null && !/x = /.test(r.name) ? `, x = ${fmt(r.x, 2)} ft` : ''}: checks</div><div class="secBody"><div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Check</th><th>Demand</th><th>Capacity</th><th>Ratio</th><th class="lft">AASHTO LRFD 10th Ed.</th><th></th></tr></thead><tbody>
          ${r.checks.map(c => isFinite(c.ratio) || c.ng ? `<tr${r.gov === c ? ' class="fx-gov"' : ''}><td class="lft">${esc(c.id)} ${tt(c.title)}${c.inUse ? '' : ' <span class="fx-na">(not the method in use)</span>'}${c.note ? `<div class="fx-na">${esc(c.note)}</div>` : ''}</td><td>${fmt(c.demand, 2)} ${esc(c.unit)}</td><td>${fmt(c.capacity, 2)} ${esc(c.unit)}</td><td class="${c.inUse || c.ng ? cls(c.ratio) : ''}">${rtx(c)}</td><td class="lft">${esc(c.ref.replace('AASHTO LRFD 10th Ed. ', ''))}</td><td><a class="wk" href="#st-${esc(c.step)}">§</a></td></tr>`
            : `<tr><td class="lft">${esc(c.id)} ${tt(c.title)}</td><td colspan="3" class="lft fx-na">${window.SBDSub.html(c.na || '')}</td><td class="lft">${esc(c.ref.replace('AASHTO LRFD 10th Ed. ', ''))}</td><td>${c.step ? `<a class="wk" href="#st-${esc(c.step)}">§</a>` : ''}</td></tr>`).join('')}
          </tbody></table></div>
          <div class="kv"><div><span>M<sub>u</sub> / M<sub>s</sub></span><span>${fmt(r.Mu, 1)} / ${fmt(r.Ms, 1)} kip-ft <a class="wk" href="#st-fx.Mu">§</a></span></div>
          ${r.p7 ? `<div><span>Section</span><span>${r.below ? 'PNA below the web' : r.compact ? 'compact' : 'noncompact'} <a class="wk" href="#st-fx.cmp">§</a></span></div>` : `<div><span>F<sub>nc</sub> (FLB / LTB)</span><span>${fmt(r.lt.FLB, 2)} / ${fmt(r.lt.LTB, 2)} ksi <a class="wk" href="#st-fx.Fnc">§</a></span></div><div><span>App. A6</span><span>${r.A6.ok ? (r.useA6 ? 'permitted, used' : 'permitted, not selected') : 'not permitted'} <a class="wk" href="#st-fx.a6.ok">§</a></span></div>`}
          <div><span>D<sub>c</sub> (Service II)</span><span>${fmt(r.DcS, 3)} in <a class="wk" href="#st-fx.DcS">§</a></span></div><div><span>Fatigue I Δf top / bottom</span><span>${fmt(r.dfT, 2)} / ${fmt(r.dfB, 2)} ksi <a class="wk" href="#st-fx.fatT">§</a></span></div></div></div></section>`;
        h += `<section class="sec"><div class="secHead">Worked steps, ${esc(r.name)}</div><div class="secBody"><p class="note">Flexure steps first, then the section properties of this location (also on the Section properties tab). AASHTO LRFD 10th Ed. (2024); y up from the bottom of the steel; tension +.</p>
          ${window.SharedSteps.groupsHTML(groups('x', stepsOf(R, r)), { open: OPEN, item: (ST => q => stepLi(q, ST))(window.SBDSub.stepSt(window.SBDSub.rows(r.checks))) })}</div></section>`;
      }
      h += c2Card(S.C2, S.sel2);   // MDSW2: MassDOT 3.5.3.11 Case II (empty without it)
      if (S.XC) h += window.SBDExtCap.card(S.XC);   // SBEXC (2026-12-29): only on a girder type with an exterior line
    }
    host.innerHTML = h;
    window.SharedSteps.wire(host, { onToggle: (k, open) => { if (open) OPEN.add(k); else OPEN.delete(k); } });
    { const sl = host.querySelector('#gfx_fx'); if (sl && S.R && !stale && !S.err && window.SBDGfxA) window.SBDGfxA.flexure(sl, { P: ctx.P, gi: ctx.g, R: S.R, sel: S.sel, onSelect: k => { S.sel = k; redraw(); } }); }
    const on = (id, ev, f) => { const el = host.querySelector('#' + id); if (el) el.addEventListener(ev, f); };
    const redraw = () => render(host, ctx);
    on('fx_src', 'change', e => { const v = e.target.value; S.src = v === 'file' ? 'file' : null;   // saved with the project (P.demandSrc.flex), a file for the page view
      if (window.SBDCustomDemands) window.SBDCustomDemands.srcSet(ctx.P, 'flex', v === 'file' ? null : v); if (ctx.changed && v !== 'file') ctx.changed(); else redraw(); });
    if (src === 'custom' && window.SBDCustomDemands) window.SBDCustomDemands.wire(host, ctx.P, 'flex', ctx.g, () => (ctx.changed ? ctx.changed() : redraw()));
    on('fx_m', 'change', e => { S.method = e.target.value; redraw(); });
    ['Lb', 'Cb', 'flT', 'skew'].forEach(k => on('fx_' + k, 'change', e => { const v = Number(e.target.value); if (isFinite(v)) S[k] = v; redraw(); }));
    on('fx_fl', 'change', e => { const t = e.target.value, v = t === '' ? 0 : Number(t); if (!(isFinite(v) && v >= 0)) return;   // f_ℓ entered: saved in the project (SB2-W1)
      const P = ctx.P; if (v > 0) P.flexure = { ...(P.flexure || {}), fl: v }; else if (P.flexure) { delete P.flexure.fl; if (!Object.keys(P.flexure).length) delete P.flexure; } if (ctx.changed) ctx.changed(); else redraw(); });
    on('fx_calc', 'click', () => { calc(ctx); redraw(); });
    host.querySelectorAll('[data-gotab]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); const b = document.querySelector(`#tabBar [data-otab="${el.dataset.gotab}"]`); if (b) b.click(); }));   // link to another tab (Constructibility, SB2-O10)
    on('fx_file', 'change', e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const j = JSON.parse(String(rd.result)), ck = window.SBDDemandFile.check(j); if (!ck.ok) throw new Error(ck.error); const pl = ck.pl;   // B1: GirderDetail hand-offs only (engine/demandfile.js)
        S.pl = pl; S.plName = f.name; S.err = ''; } catch (er) { alert('Cannot read this file: ' + er.message); /* nothing changed: the previous file, if any, stays */ } redraw(); };
      rd.readAsText(f); });
    host.querySelectorAll('[data-fxsel]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); S.sel = +el.dataset.fxsel; redraw(); }));   // B3: a proportions link selects its location
    { const l2 = host.querySelector('.fx-c2list'); if (l2) l2.addEventListener('click', e => { const tr = e.target.closest('[data-fxc2]'); if (!tr) return; S.sel2 = +tr.dataset.fxc2; redraw(); }); }   // MDSW2
    const list = host.querySelector('.fx-list'); if (list) list.addEventListener('click', e => { const tr = e.target.closest('[data-fx]'); if (!tr) return; S.sel = +tr.dataset.fx; redraw(); });
  }

  window.SBDFlexureUI = { render, build, TP, TOPICS, groups, stepsOf, caseII, c2Card };   // MDSW2: caseII, c2Card
})();
