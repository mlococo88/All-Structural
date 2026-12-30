/* apps/steel-bridge/ui/loads.js — the cross-section and load inputs (the Cross-section and Loads input tabs, the support skews of the Bridge
   layout tab and w_c for E_c on the Materials tab; TABR, 2026-11-09) and the "Loads & LLDF" output tab (window.SBDUiLoads).
   Classic script. Reads window.SBDModel, SBDOwners, SBDLoads, SBDLldf, SharedSteps, SharedUnits at call time. The page (index.html)
   calls: ensure(P) before drawing the inputs; parts(P, helpers) for the input cards; onChange / onClick from its input listeners
   (true = handled, the page then saves and redraws); calc(P, g) when Calculate runs; output(R, ui, errors) for the output tab;
   onOutChange(e, ui) from the output listener. No storage of its own: the project is saved by the page (sbd2.* keys). */
(function () {
  'use strict';
  const S = () => window.SharedSteps, U = () => window.SharedUnits, O = () => window.SBDOwners, LD = () => window.SBDLoads;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = (x, d) => typeof x === 'number' && isFinite(x) ? U().fmt(x, d) : '—';
  const get = (P, path) => path.split('.').reduce((o, k) => o == null ? o : o[k], P);
  const setp = (P, path, v) => { const ks = path.split('.'), last = ks.pop(), o = ks.reduce((a, k) => (a[k] == null ? (a[k] = {}) : a[k]), P); o[last] = v; };

  /* ensure(P): a version 1 project saved before this tab gets the default cross-section and owner (additive; nothing else changes) */
  function ensure(P) {
    if (!P.xs) P.xs = window.SBDModel.defaultXs(P);
    if (!P.ownerRules) P.ownerRules = { owner: 'AASHTO', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } };
    if (!P.ownerRules.eta) P.ownerRules.eta = { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 };
  }

  /* applyOwnerDefaults(P): the "Apply <DOT> defaults" button. The same assignments as before (deck.tsac sets the total deck thickness to t_s + the
     sacrificial thickness; xs.ws.psf also switches the wearing surface to weight mode); the inputs it changes are recorded, UI message only:
     { owner, changes: [{ tab, field, unit, from, to }], same: [{ tab, field }] } (same: already at the default). Nothing computed changes. */
  const OD_LABEL = { 'materials.concrete.fc': ['Materials', 'Concrete f′c', 'ksi'], 'deck.tdeck': ['Cross-section', 'Total deck thickness', 'in'],
    'materials.concrete.wcE': ['Materials', 'w_c for E_c only', 'kcf'], 'xs.ws.psf': ['Loads', 'Future wearing surface', 'psf'],
    'xs.ws.mode': ['Loads', 'Wearing surface entered as', ''], 'xs.dlMethod': ['Loads', 'Dead load distribution', ''] };   // the input tab of each field (TABR, 2026-11-09)
  let lastOwnDef = null;
  function odText(path, v) {
    if (v == null || (typeof v === 'number' && !isFinite(v)) || v === '') return '(blank)';
    if (path === 'xs.ws.mode') return v === 'psf' ? 'Weight (psf)' : v === 'thk' ? 'Thickness × unit weight' : String(v);
    if (path === 'xs.dlMethod') return LD().METHODS[v] || String(v);
    return String(v);
  }
  function applyOwnerDefaults(P) {
    const owner = P.ownerRules.owner, changes = [], same = [];
    const assign = (path, v) => { const old = get(P, path); setp(P, path, v); const lab = OD_LABEL[path] || ['', path, ''];
      if (old === v) same.push({ tab: lab[0], field: lab[1] }); else changes.push({ tab: lab[0], field: lab[1], unit: lab[2], from: odText(path, old), to: odText(path, v) }); };
    O().defaults(owner).forEach(d => {
      if (d.path === 'deck.tsac') assign('deck.tdeck', P.deck.ts + d.value);
      else { assign(d.path, d.value); if (d.path === 'xs.ws.psf') assign('xs.ws.mode', 'psf'); } });
    return { owner, changes, same };
  }
  /* takeOwnerDefaults(): the record of the last "Apply defaults" click (once), or null. The page shows it as a message. */
  function takeOwnerDefaults() { const r = lastOwnDef; lastOwnDef = null; return r; }

  /* ---------- inputs ---------- */
  /* ownerCard(P, h): the "Bridge owner (DOT) rules" card. The page (index.html) draws it on the Project input tab, under the Project card
     (moved from the Cross-section & loads tab, UI only: same paths ownerRules.*, same ownDef button, handled by onClick below). */
  function ownerCard(P, h) {
    const own = P.ownerRules, o = own.owner, rI = O().rule(o, 'ld.etaI'), rD = O().rule(o, 'ld.etaD'), rR = O().rule(o, 'ld.etaR');
    const yn = [['no', 'No'], ['yes', 'Yes']];
    const defs = O().defaults(o);
    return h.card('Bridge owner (DOT) rules', `${h.sel('ownerRules.owner', 'Client / owner (DOT)', O().LIST.map(k => [k, k === 'AASHTO' ? 'AASHTO (no owner rules)' : `${k} (${O().RULES.owners[k].short})`]))}
      ${o === 'AASHTO' ? `${h.num('ownerRules.eta.eD', 'η<sub>D</sub>', '')}${h.num('ownerRules.eta.eR', 'η<sub>R</sub>', '')}${h.num('ownerRules.eta.eI', 'η<sub>I</sub>', '')}`
        : `${rD && !rD.value.fixed ? h.sel('ownerRules.eta.D', 'Nonductile components (η<sub>D</sub>)', yn) : ''}${rR ? h.sel('ownerRules.eta.R', 'Nonredundant (η<sub>R</sub>)', [['auto', 'Automatic (3 girders or fewer)'], ['no', 'No'], ['yes', 'Yes']]) : ''}${rI ? h.sel('ownerRules.eta.I', esc(rI.value.q || 'η<sub>I</sub> question'), yn) : ''}`}
      <p class="note">${esc(O().RULES.owners[o].manual)}. The owner's load rules (η, design load multiplier m, haunch in the section properties) are worked on the Loads &amp; LLDF tab.</p>
      ${defs.length ? `<p class="note">${esc(o)} defaults: ${defs.map(d => `${esc(d.label)} ${esc(d.show)} (${esc(d.cite)})`).join('; ')}.</p><button type="button" data-xsact="ownDef">Apply ${esc(o)} defaults</button>` : ''}`);
  }
  /* parts(P, h): the input cards of the cross-section and the loads, apart (TABR, 2026-11-09: the input tabs reorganised, display only; the
     page puts them on the Bridge layout (skews), Cross-section, Materials (w_c for E_c) and Loads tabs; same paths, kinds and handlers) */
  function parts(P, h) {
    const x = P.xs;
    const opt = (path, label, unit, note) => `<div class="fRow"><label for="i_${path}">${label}</label><input type="number" step="any" id="i_${path}" data-path="${path}" data-kind="xopt" value="${esc(get(P, path) == null ? '' : get(P, path))}" placeholder="${esc(note || '')}"><span class="unit">${unit || ''}</span></div>`;
    const list = (path, label, unit) => `<div class="fRow"><label for="i_${path}">${label}</label><input type="text" id="i_${path}" data-path="${path}" data-kind="xlist" value="${esc((get(P, path) || []).join(', '))}" style="width:180px"><span class="unit">${unit}</span></div>`;
    const tf = [['false', 'No'], ['true', 'Yes']];
    /* SWGRP (2026-11-24, engineer: "separate the left and right sidewalk … Same with the deck edges"; display only): each side under its own
       sub-heading, the labels without the side; the side stays in the label as hidden text (screen readers, the input-check banner). Same
       ids, paths and kinds. */
    const sdh = t => `<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">${t}: </span>`;
    const edge = sd => { const k = `xs.edges.${sd}.`, e = x.edges[sd], s = sdh(`${sd === 'L' ? 'Left' : 'Right'} deck edge`);
      return `<h4 class="sub">${sd === 'L' ? 'Left' : 'Right'} deck edge</h4>${h.sel(k + 'type', `${s}Edge type`, [['barrier', 'Barrier'], ['curb', 'Curb and railing']])}
        ${e.type === 'curb' ? `${h.num(k + 'cw', `${s}Curb width`, 'in')}${h.num(k + 'ch', `${s}Curb height`, 'in')}${h.num(k + 'rw', `${s}Railing weight`, 'klf')}${h.num(k + 'rp', `${s}Railing load point from edge`, 'ft')}${opt(k + 'rf', `${s}Railing traffic face from edge`, 'ft', 'blank = load point')}`
          : barrierRows(P, h, sd, k, e, s)}${opt(k + 'face', `${s}Edge to traffic face`, 'ft', 'optional')}`; };
    const sw = sd => { const k = `xs.sidewalks.${sd}.`, s = sdh(`${sd === 'L' ? 'Left' : 'Right'} sidewalk`);
      // RCURB (sb-ridot-curb PR, 2026-11-25; engineer decision 2026-11-26, RCURB Q1): "Mountable by vehicles" per sidewalk; absent = Automatic (the 12 in rule, as before)
      const mo = (x.sidewalks[sd] || {}).mount, mv = mo === 'yes' || mo === 'no' ? mo : 'auto';
      return `<h4 class="sub">${sd === 'L' ? 'Left' : 'Right'} sidewalk</h4>${h.num(k + 'w', `${s}Width`, 'ft')}${h.num(k + 't', `${s}Thickness`, 'in')}${h.sel(k + 'mount', `${s}Mountable by vehicles`, [['auto', 'Automatic (RIDOT: no thicker than the mountable curb height; others: thinner than 12 in)'], ['yes', 'Yes, mountable'], ['no', 'No, not mountable']], mv)}${opt(k + 'fence', `${s}Railing / fence`, 'klf', 'none')}${opt(k + 'fenceX', `${s}Fence from deck edge`, 'ft', 'none')}`; };
    const cats = Object.entries(LD().CATS), dists = [['auto', 'Follows the method'], ['pilecap', 'MassDOT pile-cap'], ['equal', 'Equal (all beams)'], ['two', 'Two adjacent beams']];
    const cell = (path, kind, v, w) => `<td><input type="${kind === 'text' ? 'text' : 'number'}" step="any" data-path="${path}" data-kind="${kind}" value="${esc(v)}" style="width:${w || 62}px"></td>`;
    const scell = (path, opts, v) => `<td><select data-path="${path}" data-kind="sel" style="width:auto">${opts.map(([k, t]) => `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></td>`;
    const extra = `<div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Description</th><th>Category</th><th>x<br>ft</th><th>w<br>klf</th><th>Distribution</th><th></th></tr></thead><tbody>
      ${(x.extra || []).map((r, i) => `<tr>${cell(`xs.extra.${i}.name`, 'text', r.name, 120)}${scell(`xs.extra.${i}.cat`, cats, r.cat)}${cell(`xs.extra.${i}.x`, 'num', r.x)}${cell(`xs.extra.${i}.plf`, 'num', r.plf)}${scell(`xs.extra.${i}.dist`, dists, r.dist)}<td><button type="button" data-xsact="delExtra" data-i="${i}" title="Remove this load">×</button></td></tr>`).join('')}
      </tbody></table></div><button type="button" data-xsact="addExtra">Add line load</button><p class="note">x from the left deck edge. Utilities (UT, UF) act on the noncomposite section (MassDOT 3.5.5).</p>`;
    const ovl = `<div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Overlay</th><th>Entered as</th><th>psf</th><th>t<br>in</th><th>γ<br>kcf</th><th></th></tr></thead><tbody>
      ${(x.overlays || []).map((r, i) => `<tr>${cell(`xs.overlays.${i}.name`, 'text', r.name, 120)}${scell(`xs.overlays.${i}.mode`, [['psf', 'Weight (psf)'], ['thk', 'Thickness × unit weight']], r.mode)}${cell(`xs.overlays.${i}.psf`, 'xopt', r.psf == null ? '' : r.psf)}${cell(`xs.overlays.${i}.thk`, 'xopt', r.thk == null ? '' : r.thk)}${cell(`xs.overlays.${i}.gam`, 'xopt', r.gam == null ? '' : r.gam)}<td><button type="button" data-xsact="delOvl" data-i="${i}" title="Remove this overlay">×</button></td></tr>`).join('')}
      </tbody></table></div><button type="button" data-xsact="addOvl">Add overlay</button>`;
    return {
      girders: h.card('Girders and overhangs', `${h.sel('xs.spMode', 'Girder spacing', [['individual', 'Individual spacings'], ['equal', 'Equal spacing']], x.spMode === 'equal' ? 'equal' : 'individual')}${h.num('xs.nb', 'Number of girders N<sub>b</sub>', '')}${x.spMode === 'equal' ? equalRows(P, h) : list('xs.bays', 'Girder spacings', 'left to right')}${h.num('xs.ohL', 'Left overhang (girder ℄ to deck edge)', 'ft')}${h.num('xs.ohR', 'Right overhang', 'ft')}
        <p class="note">Deck thickness, haunch and deck reinforcement: Deck card below. f′c and w<sub>c</sub>: Materials tab. Support skews: Bridge layout tab. The LLDF regions take their sections from the girder selected on the Girders &amp; plates tab.</p>`),
      edges: h.card('Deck edges', `${edge('L')}${edge('R')}<p class="note">Distances from the deck edge. A curb lower than 12 in is mountable (the railing face governs); an entered edge to traffic face governs.</p>`),
      sidewalks: h.card('Sidewalks and median', `${sw('L')}${sw('R')}<h4 class="sub">Pedestrian load and median</h4>${h.num('xs.sidewalks.ped', 'Pedestrian load', 'psf')}${opt('xs.sidewalks.mountH', 'Mountable sidewalk curb height (RIDOT)', 'in', `blank = ${LD().MOUNT_H} in`)}${opt('xs.sidewalks.curbW', 'Sidewalk curb width (owner width checks)', 'in', 'blank = 6 in')}${opt('xs.sidewalks.curbH', 'Approach curb reveal (CTDOT curb check)', 'in', 'blank = 6 in')}${h.num('xs.median.w', 'Raised median width', 'ft')}${h.num('xs.median.t', 'Median thickness', 'in')}${h.sel('xs.median.joint', 'Longitudinal joint at the median', tf, String(!!x.median.joint))}${opt('xs.wcA', 'Curb / sidewalk / median concrete', 'kcf', 'blank = w_c')}
        <p class="note">A mountable sidewalk does not move the live-load traffic face. Automatic: owner RIDOT, a sidewalk no thicker than the mountable curb height (blank = ${LD().MOUNT_H} in, engineer's setting); other owners, thinner than 12 in. Owner RIDOT or MassDOT, a mountable sidewalk: two live-load cases, the more severe governs (RIDOT BDM 3.4.1.1.1; MassDOT: AASHTO 3.6.1.6, engineer's decision 2026-12-03: lanes on the whole roadway between the barriers, a railing or fence on the sidewalk ignored, without the pedestrian load; lanes curb to curb with it, the pedestrian load counted as a loaded lane for m), Loads &amp; LLDF tab.</p>`),
      ws: h.card('Wearing surface, forms and steel', `${h.sel('xs.ws.mode', 'Wearing surface entered as', [['psf', 'Weight (psf)'], ['thk', 'Thickness × unit weight']])}${x.ws.mode === 'thk' ? `${opt('xs.ws.thk', 'Wearing surface thickness', 'in')}${opt('xs.ws.gam', 'Wearing surface unit weight', 'kcf')}` : h.num('xs.ws.psf', 'Future wearing surface', 'psf')}
        ${ovl}${h.num('xs.sip', 'Stay-in-place forms', 'psf')}${h.num('xs.allow', 'Steel detail allowance', '%')}`),
      extra: h.card('Utilities and other line loads', extra),
      dist: h.card('Distribution', `${h.sel('xs.dlMethod', 'Dead load distribution', Object.entries(LD().METHODS))}${(x.dlMethod || 'massdot') === 'massdot' ? `<p class="note" id="ld-md353-note">${esc(LD().MD353_NOTE)}</p>` : x.dlMethod === 'ridot' ? `<p class="note" id="ld-r64-note">${esc(LD().R64_NOTE)}</p>` : ''}${h.num('xs.lldf.gap', 'Gap between adjacent trucks', 'ft')}
        ${h.sel('xs.lldf.kg', 'K<sub>g</sub>', [['max', 'At the region section'], ['avg', 'Length-weighted over the region'], ['simple', 'Simplified terms (Table 4.6.2.2.1-3)']])}
        ${h.sel('xs.lldf.skewV', 'Shear skew correction', [['all', 'All girders'], ['ext', 'Exterior girders only']])}
        ${h.sel('xs.lldf.skewVx', 'Shear skew correction along the girder', [['whole', 'Whole length'], ['taper', 'Tapered: full at the support, 1.0 at mid-span']], x.lldf.skewVx === 'taper' ? 'taper' : 'whole').replace('<div class="fRow">', '<div class="fRow" style="flex-wrap:wrap">').replace('<select ', '<select style="flex:1 1 100%;max-width:100%" ')}
        <p class="note" id="ld-xmin-note">${xminHtml(P)}</p>
        <p class="note" id="ld-skewvx-note"><b>Shear skew correction along the girder</b> (AASHTO LRFD 10th Ed. Art. 4.6.2.2.3c). <b>Whole length</b> (default): the correction r<sub>V</sub> of Table 4.6.2.2.3c-1 on the shear distribution factor at every station of the span (the conservative reading). <b>Tapered</b>: r<sub>V</sub> in full at each support of every span, decreasing linearly to 1.0 at mid-span, r<sub>V</sub>(x) = 1 + (r<sub>V</sub> − 1)(1 − x/(L/2)); the article applies the correction between the support at the obtuse corner and mid-span and permits this linear decrease whatever the end condition (simple or continuous). An "end region only" option is not offered: the article gives no end region shorter than support to mid-span. The reactions and bearing stiffeners keep the support value; the factor at a station is worked on the <a href="#" data-gotab="an">Analysis tab</a> (steps g<sub>V</sub>(x)). An entered or pulled shear factor is not tapered.</p>`),
      geom: geoCard(P, h),   // OGW (2026-11-30): the owner's geometry warnings (RIDOT; engine/ownergeo.js), display only
      skews: list('xs.skews', 'Support skews', 'one per support line'),
      wcE: opt('materials.concrete.wcE', 'w<sub>c</sub> for E<sub>c</sub> only', 'kcf', 'blank = w_c')
    };
  }
  /* geoCard(P, h) (OGW, 2026-11-30; engineer's decisions 2026-11-30; CLAUDE.md §6): the owner's geometry WARNINGS (engine/ownergeo.js on
     shared/owner-geometry.js: RIDOT, CTDOT, MassDOT), each with its worked step; '' for AASHTO. Warnings and advisories only: not a check,
     no ratio, status or verdict. The same items: the Summary tab's warnings and the Report's Summary section.
     IOUT (2026-12-04, engineer: the worked steps belong on the output tabs): the Cross-section tab keeps the CTDOT input and the warnings, one
     line each, each linked (data-ogstep, index.html) to its worked step; the worked steps and the notes are on the Loads & LLDF output tab
     (geoOut, card "Owner geometry warnings", after the owner load rules). Display only. */
  const geoOf = P => { const G = window.SBDOwnerGeo; try { return G ? G.check(P) : null; } catch (e) { return null; } };
  const geoList = (R, go) => { const lst = (lv, t) => { const L = R.items.filter(q => q.level === lv); return L.length ? `<div class="alert"${lv === 'advisory' ? ' style="border-color:var(--color-border)"' : ''}><b>${t}</b><ul>${L.map(q => `<li>${esc(q.text)}${go(q.step)}</li>`).join('')}</ul></div>` : ''; };
    return R.items.length ? lst('warning', `${esc(R.owner)} geometry warnings (warnings only: not in any ratio, status or verdict)`) + lst('advisory', `${esc(R.owner)} geometry advisories`) : '<p class="note"><b>No owner geometry warning.</b></p>'; };
  function geoCard(P, h) {
    const R = geoOf(P); if (!R) return '';
    const ws = geoList(R, id => (id ? ` <a href="#" data-ogstep="${esc(id)}" title="Worked on the Loads &amp; LLDF tab, step ${esc(id)}">worked</a>` : ''));
    const ct = R.owner === 'CTDOT' ? h.sel('xs.ctState', 'State-maintained highway, 2 or more lanes (CTDOT 28 ft roadway)', [['yes', 'Yes (default)'], ['no', 'No']], P.xs.ctState === 'no' ? 'no' : 'yes') : '';
    return h.card(`Owner geometry warnings (${esc(R.edition)})`, `<div id="xs-og">${ct}${ws}
      <p class="note">Worked (each limit: symbol, values, result), with the notes: <a href="#" data-ogstep="">Loads &amp; LLDF tab</a>, card "Owner geometry warnings". The sidewalk curb width and the approach curb reveal: the Sidewalks card or <a href="#" data-sbset="own">Settings › Owner and load modifiers</a>.</p></div>`);
  }
  /* geoOut(P) (IOUT, 2026-12-04): the Loads & LLDF tab's "Owner geometry warnings" card: the warnings, the notes and the worked steps (ids
     st-og.*), as the Cross-section tab showed them before; '' for AASHTO */
  function geoOut(P) {
    const R = geoOf(P); if (!R) return '';
    const ws = geoList(R, id => (id ? ` <a href="#st-${esc(id)}">worked: ${esc(id)}</a>` : ''));
    return card(`Owner geometry warnings (${esc(R.edition)})`, `<div id="ld-og">${ws}${R.notes.length ? `<ul class="note">${R.notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <details class="sg-t"${R.items.length ? ' open' : ''}><summary>Worked steps (each limit: symbol, values, result)</summary><ul class="steps">${R.steps.map(stepLi).join('')}</ul></details>
      <p class="note">The owner's geometry rules of the cross-section and layout (shared/owner-geometry.js; the rule list, limits and articles: Report, Summary section). The fascia girder depth d = D + t<sub>ft</sub> + t<sub>fb</sub> of the plate girder on the edge line (its shallowest segment). Inputs: <a href="#" data-goto="xsec">Cross-section tab</a> (girders, overhangs, deck edges, sidewalks; the warnings are listed there too); the sidewalk curb width and the approach curb reveal: the Sidewalks card or Settings › Owner and load modifiers. Also in the Summary tab's warnings and the Report's Summary section ("Owner geometry warnings").</p></div>`);
  }
  /* BARG (2026-11-24; engineer: "RIDOT has a barrier that is a rectangle shape, not an F-shape barrier. Can I enter the barrier geometry …
     and let the app calculate the weight directly?"): per deck edge "Barrier weight from": Entered (absent: the typed width and weight, as
     before) or Geometry (bMode 'geom': the shape's inputs bShape, bDims { b, h, bt } in, bPts [[x, y]] in, bGam kcf; shared/barrier.js).
     With Geometry the width at the deck and the weight are computed, shown read-only in place of the two typed fields, worked here and on the
     Loads & LLDF tab (step dl.load.bar<L|R>), and written into bw and bwt as well (so the hand-offs and the .lga export read them). The
     engine (engine/loads.js edgeIn) computes them again from the shape; the load acts at the centroid x̄ (engineer 2026-11-24). */
  const BMODES = [['entered', 'Entered'], ['geom', 'Geometry']];
  /* SBRAIL (2026-12-09; engineer 2026-12-08/09): "Standard railing" (bMode 'preset'): an owner's standard railing or barrier (shared/railings.js,
     MassDOT Bridge Manual Part II Ch. 12) picked from a list; its outline at the project's HMA thickness gives the concrete weight, the traffic
     face and the centroid (the engine computes them again, engine/loads.js edgeIn); the metal railing and the pilasters are their own loads. */
  const hmaP = P => { const ws = (P.xs && P.xs.ws) || {}, L = window.SBDLoads; return L && L.hmaOf ? L.hmaOf(ws.mode, ws.thk) : null; };
  const preOf = (P, e) => { const RR = window.SharedRailings; return RR ? RR.compute(e.bPreset, { hma: hmaP(P), gam: e.bGam, metal: e.bRailW, pil: e.bPil === true, pilSp: e.bPilSp }) : null; };
  function presetRows(P, h, sd, k, e, s, mode) {
    const RR = window.SharedRailings, B = window.SharedBarrier, Pr = RR.get(e.bPreset), C = preOf(P, e);
    const v = p => { const x = get(P, k + p); return x == null || (typeof x === 'number' && !isFinite(x)) ? '' : x; };
    const gnum = (p, label, unit, ph) => `<div class="fRow"><label for="i_${k}${p}">${s}${label}</label><input type="number" step="any" id="i_${k}${p}" data-path="${k}${p}" data-kind="bgeo" value="${esc(v(p))}"${ph ? ` placeholder="${esc(ph)}"` : ''}><span class="unit">${unit}</span></div>`;
    const ro = (label, val, unit, t) => `<div class="fRow"><label>${s}${label}</label><input type="text" readonly tabindex="-1" value="${esc(val)}" style="background:#f1f5f9;color:#475569${String(val).length > 9 ? ';width:17em' : ''}" title="${esc(t || 'Computed from the standard railing')}"><span class="unit">${unit}</span></div>`;
    let o = mode + `<div class="fRow"><label for="i_${k}bPreset">${s}Standard railing</label><select id="i_${k}bPreset" data-path="${k}bPreset" data-kind="bgeo">${RR.OPTIONS.map(([id, t]) => `<option value="${esc(id)}"${id === e.bPreset ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
    if (!Pr) return o + '<div class="alert">Choose a standard railing.</div>';
    if (Pr.out) o += gnum('bGam', 'Unit weight γ', 'kcf', `blank = ${RR.GAMMA.toFixed(3)}`);
    if (Pr.metal && Pr.metal.kind === 'input') o += gnum('bRailW', `${Pr.sys} metal top rail weight`, 'klf', 'required');
    if (Pr.pil) o += `<div class="fRow"><label for="i_${k}bPil">${s}Pilasters (Dwg. 12.2.12, optional)</label><select id="i_${k}bPil" data-path="${k}bPil" data-kind="bgeo"><option value="no"${e.bPil === true ? '' : ' selected'}>None</option><option value="yes"${e.bPil === true ? ' selected' : ''}>Yes (${Pr.pil.each} lb each)</option></select></div>`
      + (e.bPil === true ? gnum('bPilSp', 'Pilaster spacing', 'ft', `blank = ${Pr.pil.sp}`) : '');
    if (!C || !C.ok) return o + `<div class="alert">${(C ? C.errors : []).map(x => esc(x.msg.charAt(0).toUpperCase() + x.msg.slice(1)) + '.').join(' ')}</div>`;
    const link = `<a href="#" data-gotab="loads" title="Loads &amp; LLDF tab, Barriers and wearing surface (DC2, DW), step dl.load.${C.w > 0 ? 'bar' : 'brail'}${sd}">Loads &amp; LLDF tab</a>`;
    o += ro('Heights from', Pr.seat === 'sidewalk' ? 'the sidewalk top' : `HMA ${f(C.hma, 2)} in (${C.hmaBy === 'project' ? 'wearing surface thickness' : 'the 3 in minimum'})`, '', Pr.seat === 'sidewalk' ? 'The railing stands on the sidewalk' : 'The sheets measure the heights from the top of the HMA (Dwg. 12.7.x: X", 3" min.)')
      + ro('Traffic face from the edge', f(C.bDeck, 3), 'ft');
    if (C.pts) o += ro('Concrete weight (from the outline)', f(C.wc, 4), 'klf') + ro('Centroid x̄ (load point)', f(C.xc, 3), 'ft')
      + (C.chk ? ro('Note 10 (check)', `${f(C.chk.note10, 3)} klf: ${C.chk.d >= 0 ? '+' : ''}${f(C.chk.d, 1)} %`, '', RR.NOTE10_REF)
        + ro('Concrete weight used (DC2)', `${f(C.w, 4)} (${C.wBy === 'note10' ? 'Note 10' : 'outline'})`, 'klf', 'The larger of the outline and Note 10: where the outline is lighter, MassDOT\'s tabulated weight may include parts the details do not show (engineer 2026-12-10)') : '');
    C.parts.forEach(q => { o += ro(q.key === 'metal' ? `${q.name[0].toUpperCase()}${q.name.slice(1)}` : 'Pilasters, per foot', `${f(q.w, 4)} klf at x = ${f(q.x, 3)} ft`, ''); });
    const sk = C.pts && B ? (() => { const sh = Math.max(0, -Math.min(...C.pts.map(q => q[0]))), G = B.compute(B.spec({ bShape: 'poly', bPts: C.pts.map(q => [q[0] + sh, q[1]]) })); return G.ok ? `<div>${B.svg(G, { w: 170, side: sd })}</div>${sh > 0 ? `<p class="note">The sketch's x is from the cap's back, ${f(sh, 2)} in outside the ${Pr.seat === 'sidewalk' ? 'sidewalk' : 'deck'} edge.</p>` : ''}` : ''; })() : '';
    return o + sk + `<ul class="note">${[`${RR.SOURCE}, ${Pr.sheets}.`, ...Pr.notes, `Traffic face: ${Pr.faceTxt}.`].map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <p class="note">Computed from the owner's outline (read-only); the concrete's DC2 line load acts at its centroid, ${C.parts.length ? 'the metal railing and the pilasters at their own points; ' : ''}worked with the dead loads on the ${link}. The DC2 concrete load is the larger of the outline's weight and MassDOT's Note 10 weight: where the outline is lighter, MassDOT's tabulated weight may include parts the Ch. 12 details do not show (engineer 2026-12-10); the load point stays the outline's centroid.</p>`;
  }
  function barrierRows(P, h, sd, k, e, s) {
    const B = window.SharedBarrier, RR = window.SharedRailings, pre = e.bMode === 'preset' && RR, geo = e.bMode === 'geom' && B;
    const mode = h.sel(k + 'bMode', `${s}Barrier weight from`, RR ? [...BMODES, ['preset', 'Standard railing (MassDOT)']] : BMODES, pre ? 'preset' : geo ? 'geom' : 'entered');
    if (pre) return presetRows(P, h, sd, k, e, s, mode);
    if (!geo) return `${B ? mode : ''}${h.num(k + 'bw', `${s}Barrier width at deck`, 'ft')}${h.num(k + 'bwt', `${s}Barrier weight`, 'klf')}`;
    const sp = B.spec(e), G = B.compute(sp), v = p => { const x = get(P, k + p); return x == null || (typeof x === 'number' && !isFinite(x)) ? '' : x; };
    const gnum = (p, label, unit, ph) => `<div class="fRow"><label for="i_${k}${p}">${s}${label}</label><input type="number" step="any" id="i_${k}${p}" data-path="${k}${p}" data-kind="bgeo" value="${esc(v(p))}"${ph ? ` placeholder="${esc(ph)}"` : ''}><span class="unit">${unit}</span></div>`;
    const ro = (label, val, unit) => `<div class="fRow"><label>${s}${label}</label><input type="text" readonly tabindex="-1" value="${esc(val)}" style="background:#f1f5f9;color:#475569" title="Computed from the barrier geometry"><span class="unit">${unit}</span></div>`;
    let o = mode + h.sel(k + 'bShape', `${s}Barrier shape`, B.SHAPES, sp.shape);
    if (sp.shape === 'poly') o += `<div class="fRow"><label for="i_${k}bPts">${s}Points x, y (in)</label><input type="text" id="i_${k}bPts" data-path="${k}bPts" data-kind="bgeo" value="${esc(B.ptsText(e.bPts))}" style="width:220px" placeholder="0, 0; 12, 0; 12, 42; 0, 42"></div>
      <p class="note">In order around the outline, separated by semicolons: x from the deck edge (toward the roadway), y up from the top of the deck; at least 3 points, an edge on the deck (y = 0), not crossing itself.</p>`;
    else o += gnum('bDims.b', sp.shape === 'slope' ? 'Base width b (on the deck)' : 'Barrier width b', 'in') + (sp.shape === 'slope' ? gnum('bDims.bt', 'Top width b<sub>t</sub>', 'in') : '') + gnum('bDims.h', 'Barrier height h', 'in');
    o += gnum('bGam', 'Unit weight γ', 'kcf', `blank = ${B.GAMMA.toFixed(3)}`);
    if (!G.ok) return o + `<div class="alert">${G.errors.map(x => esc(x.msg.charAt(0).toUpperCase() + x.msg.slice(1)) + '.').join(' ')}</div>`;
    // IOUT (2026-12-04): the worked steps of the area, width, weight and centroid are on the Loads & LLDF tab only (steps dl.load.bar<L|R>.geo.*,
    // engine/loads.js); here the shape drawing and the three computed values, linked to them
    const link = `<a href="#" data-gotab="loads" title="Loads &amp; LLDF tab, Barriers and wearing surface (DC2, DW), step dl.load.bar${sd}">Loads &amp; LLDF tab</a>`;
    return o + ro('Barrier width at deck', f(G.bDeck, 3), 'ft') + ro('Barrier weight', f(G.w, 4), 'klf') + ro('Centroid x̄ (load point)', f(G.xc, 3), 'ft')
      + `<div>${B.svg(G, { w: 170, side: sd })}</div>
      <p class="note">Computed from the geometry (read-only); the DC2 line load acts at the centroid x̄ from the deck edge. Worked (area, width at the deck, weight, centroid) with the dead loads on the ${link} (step dl.load.bar${sd}).</p>`;
  }
  /* barrierChange(P, sd, key, el): an input of the barrier geometry (BARG); true = handled */
  function barrierChange(P, sd, key, el) {
    const B = window.SharedBarrier, e = P.xs.edges[sd], v = el.value, nv = () => (v.trim() === '' ? null : Number(v));
    if (key === 'bMode') { e.bMode = v === 'geom' ? 'geom' : v === 'preset' && window.SharedRailings ? 'preset' : 'entered';
      if (e.bMode === 'preset' && !(window.SharedRailings.get(e.bPreset))) e.bPreset = window.SharedRailings.LIST[0].id;
      if (e.bMode === 'geom') { if (!e.bShape) e.bShape = 'rect'; if (!e.bDims) e.bDims = { b: +e.bw > 0 ? Math.round(+e.bw * 12 * 1e4) / 1e4 : null, h: null }; if (e.bGam == null) e.bGam = B ? B.GAMMA : 0.15; } }
    else if (key === 'bShape') { const prev = B ? B.outline({ ...B.spec(e) }) : null; e.bShape = ['rect', 'slope', 'poly'].includes(v) ? v : 'rect'; e.bDims = e.bDims || { b: null, h: null };
      if (e.bShape === 'slope' && e.bDims.bt == null) e.bDims.bt = e.bDims.b;
      if (e.bShape === 'poly' && !(Array.isArray(e.bPts) && e.bPts.length) && prev && prev.length >= 3 && prev.every(q => isFinite(q[0]) && isFinite(q[1]))) e.bPts = prev.map(q => [q[0], q[1]]); }
    else if (key === 'bPts') e.bPts = B ? B.parsePts(v) : [];
    else if (key === 'bPreset') e.bPreset = v;   // SBRAIL
    else if (key === 'bRailW' || key === 'bPilSp') e[key] = nv();
    else if (key === 'bPil') e.bPil = v === 'yes';
    else if (key === 'bGam') e.bGam = nv();
    else { e.bDims = e.bDims || {}; e.bDims[key.slice(6)] = nv(); }
    if (e.bMode === 'geom' && B) { const G = B.compute(B.spec(e)); if (G.ok) { e.bw = G.bDeck; e.bwt = G.w; } }   // the computed values in the two fields (hand-offs, .lga export)
    if (e.bMode === 'preset') { const C = preOf(P, e); if (C && C.ok) { e.bw = C.bDeck; e.bwt = C.w; } }   // SBRAIL: the same (the concrete; the metal and pilasters are their own loads)
    return true;
  }
  /* EQSP (2026-11-09; engineer's definition 2026-11-09): equal girder spacing. The engineer enters the exterior girder spacing W_cc (℄ to ℄ of
     the two exterior girders); S = W_cc / (N_b − 1) (SBDModel.equalSpacing) is written into every xs.bays entry, which everything computed
     reads as before. The overhangs stay inputs (deck width out to out = oh_L + W_cc + oh_R, shown). The S warning reuses the LLDF range of
     applicability of the Loads & LLDF tab (SBDLldf.RANGE.S, Table 4.6.2.2.2b-1); no new check. */
  function equalRows(P, h) {
    const x = P.xs, Q = window.SBDModel.equalSpacing(x), st = Q.step, Wd = +x.ohL + Q.Wcc + +x.ohR, R = window.SBDLldf && window.SBDLldf.RANGE && window.SBDLldf.RANGE.S;
    const out = R && isFinite(Q.S) && (Q.S < R[0] - 1e-9 || Q.S > R[1] + 1e-9);
    return `${h.num('xs.Wcc', 'Exterior girder spacing W<sub>cc</sub>', 'ft, ℄ to ℄ of G1 and G' + (isFinite(Q.nb) ? Q.nb : 'n'))}
      <ul class="steps"><li id="st-xs.eqS"><div class="lbl">${window.SBDSub.html(st.label)}</div><div>${S().line(st, true)}</div></li></ul>
      ${isFinite(Q.S) && !(Q.S > 0) ? '<div class="alert">The girder spacing S must be positive: enter an exterior girder spacing W<sub>cc</sub> greater than zero.</div>' : ''}
      ${out ? `<div class="alert">S = ${f(Q.S, 3)} ft is outside the range of applicability of the LLDF equations, ${f(R[0], 1)} ft ≤ S ≤ ${f(R[1], 1)} ft (Table 4.6.2.2.2b-1; as the <a href="#" data-gotab="loads">Loads &amp; LLDF tab</a> checks).</div>` : ''}
      <p class="note">All ${isFinite(Q.nb) && Q.nb >= 2 ? Q.nb - 1 : ''} bays take S; the per-bay spacings are written from it (choose Individual spacings to edit them, starting from these values). Deck width out to out = oh<sub>L</sub> + W<sub>cc</sub> + oh<sub>R</sub> = ${f(+x.ohL, 2)} + ${f(Q.Wcc, 2)} + ${f(+x.ohR, 2)} = ${f(Wd, 2)} ft.</p>`;
  }
  const applyEqual = P => { if (P.xs.spMode === 'equal') { const Q = window.SBDModel.equalSpacing(P.xs); if (Q.bays.length) P.xs.bays = Q.bays; } };
  /* onChange(el, P): the kinds this tab adds; true = handled */
  function onChange(el, P) {
    const path = el.dataset.path, k = el.dataset.kind; if (!path) return false;
    { const m = /^xs\.edges\.([LR])\.(bMode|bShape|bDims\.(?:b|bt|h)|bPts|bGam|bPreset|bRailW|bPil|bPilSp)$/.exec(path); if (m && P.xs.edges && P.xs.edges[m[1]]) return barrierChange(P, m[1], m[2], el); }   // BARG
    if (k === 'xlist') { setp(P, path, el.value.split(/[,;\s]+/).filter(Boolean).map(Number)); return true; }
    if (k === 'xopt') { setp(P, path, el.value.trim() === '' ? null : Number(el.value)); return true; }
    if (path === 'xs.nb') { const n = Math.round(Number(el.value)), B = P.xs.bays || []; P.xs.nb = n;
      if (n >= 2 && n < 100) { const last = B.length ? B[B.length - 1] : 9.5; P.xs.bays = Array.from({ length: n - 1 }, (_, i) => i < B.length ? B[i] : last); } applyEqual(P); return true; }
    if (path === 'xs.spMode') {   // EQSP: to Equal, W_cc starts at the present Σ bays (the same girder lines when the bays are equal); back to Individual keeps the bays
      P.xs.spMode = el.value === 'equal' ? 'equal' : 'individual';
      if (P.xs.spMode === 'equal') { P.xs.Wcc = Math.round((P.xs.bays || []).reduce((a, v) => a + +v, 0) * 1e6) / 1e6; applyEqual(P); } return true; }
    if ((path === 'xs.ohL' || path === 'xs.ohR') && P.xs.spMode === 'equal') { setp(P, path, el.value === '' ? NaN : Number(el.value)); return true; }   // EQSP: redraw the deck width shown
    if (path === 'xs.Wcc') { P.xs.Wcc = el.value === '' ? NaN : Number(el.value); applyEqual(P); return true; }
    if (path === 'xs.median.joint') { setp(P, path, el.value === 'true'); return true; }
    return false;
  }
  function onClick(e, P) {
    const b = e.target.closest('[data-xsact]'); if (!b) return false; const a = b.dataset.xsact, x = P.xs;
    if (a === 'addExtra') x.extra.push({ name: `Line load ${x.extra.length + 1}`, cat: 'DW', x: 0, plf: 0, dist: 'auto' });
    else if (a === 'delExtra') x.extra.splice(+b.dataset.i, 1);
    else if (a === 'addOvl') x.overlays.push({ name: `Overlay ${x.overlays.length + 1}`, mode: 'psf', psf: 0, thk: null, gam: null });
    else if (a === 'delOvl') x.overlays.splice(+b.dataset.i, 1);
    else if (a === 'ownDef') { lastOwnDef = applyOwnerDefaults(P); }
    else return false;
    return true;
  }

  /* ---------- results ---------- */
  function calc(P, gi) {
    ensure(P);
    try {
      const g = P.girders[gi] || P.girders[0], { b, p } = LD().fromModel(P, { girder: P.girders.indexOf(g) }), R = LD().compute(b, p);
      if (R.errors.length) return { errors: R.errors };
      R.steel = LD().steelWeight(g.segments, b.allow, g.id); R.girderLabel = g.label || g.id; R.girderId = g.id; R.ranges = window.SBDLldf.ranges(R, b.tsDeck, b.nb);
      // SBSW (2026-11-19, show the work of A2): haunch, SIP and DC1 with each plate segment's top flange, as the analysis takes them (display only)
      R.segDC1 = LD().segDC1(R.dead, g.segments); R.dead.steps = LD().segSteps(R.dead, g.segments);
      return R;
    } catch (e) { return { errors: [`The loads could not be computed: ${e.message}`] }; }
  }
  const stepLi = s => `<li id="st-${esc(s.id)}"><div class="lbl">${window.SBDSub.html(s.label)}${s.ref ? `<span class="ref">${esc(s.ref)}</span>` : ''}</div><div>${S().line(s, true)}</div>${s.note ? `<div class="nt">${window.SBDSub.html(s.note)}</div>` : ''}</li>`;
  const A = '10th Ed. Art. ', OPEN = new Set(), TPX = (...ks) => ks.map(k => window.SBDFlexureUI.TP[k]).filter(Boolean);

  /* ---------- topics of the worked steps (presentation spec A, 2026-10-31; as ui/shear.js): owner rules, geometry, dead loads, then the live-load distribution factors by sub-article ---------- */
  const PED = /^dl\.(load\.ped[LR]|G\d+\.(ped[LR]|PL))$/;   // SB2CASE: the pedestrian load's steps
  const TOPICS = { x: () => [
    { key: 'own', title: 'Owner load rules (η, m, haunch)', ref: '', ids: /^own\./, res: /^own\.eta$/ },
    { key: 'geo', title: 'Cross-section geometry and live-load faces', ref: A + '3.6.1.1.1, 4.6.2.2.1', ids: /^(xs\.(?!n$)|df\.geo\.)/, res: /^df\.geo\.NL$/ },
    { key: 'n', title: 'Modular ratio for the stiffness parameter', ref: A + '4.6.2.2.1', ids: /^(n\.|xs\.n$)/, res: /^n\.n$/ },
    { key: 'steel', title: 'Girder steel self-weight (DC1)', ref: A + '3.5.1', ids: /^dl\.steel\./, res: /\.avg$/ },
    { key: 'dc1', title: 'Deck, haunch and forms (DC1)', ref: A + '3.3.2, 3.5.1', ids: /^dl\.G\d+\.(trib|deck|haunch|sip|DC1)(\.b\d+)?$/, res: /\.DC1$/ },   // SBSW: .b<k> per top flange width
    { key: 'dc2', title: 'Barriers and wearing surface (DC2, DW)', ref: A + '3.3.2, 3.5.1', ids: /^dl\.(xbar|S\d+$|load\.(?!ped[LR]$)|G\d+\.(barL|barR|sw[LR]|fence[LR]|med|ws|DC2|DW)$)/, res: /\.DW$/ },
    { key: 'ped', title: 'Pedestrian load (sidewalks)', ref: A + '3.6.1.6', ids: PED, res: /\.PL$/ },
    { key: 'kg', title: 'Longitudinal stiffness parameter', ref: A + '4.6.2.2.1', ids: /^df\.[sp]\d+\.(eg|Kg\d*|KgAvg)$/, res: /\.Kg$/ },
    { key: 'int', title: 'Interior girder equations (one and two lanes)', ref: A + '4.6.2.2.2b, 4.6.2.2.3a', ids: /^df\.[sp]\d+\.G\d+\.(S|kterm|mom\d*|shr\d*)$/ },
    { key: 'lev', title: 'Lever rule', ref: A + '4.6.2.2.2d, 4.6.2.2.3b', ids: /^df\.[sp]\d+\.G\d+\.lev\d*\./ },
    { key: 'ext', title: 'Exterior girder: correction factor e', ref: A + '4.6.2.2.2d, 4.6.2.2.3b', ids: /^df\.[sp]\d+\.G\d+\.(de|eM|eV|mE|vE)$/ },
    { key: 'rig', title: 'Rigid cross-section (special analysis)', ref: A + 'C4.6.2.2.2d', ids: /^df\.[sp]\d+\.G\d+\.rig/ },
    { key: 'md1', title: 'MassDOT 3.5.3.11 Case I (exterior sidewalk beam)', ref: 'MassDOT Bridge Manual Part I 3.5.3.11, 3.5.3.7', ids: /^df\.[sp]\d+\.G\d+\.md1\./, res: /\.md1\.g$/ },   // MDSW (2026-12-15)
    { key: 'md2', title: 'MassDOT 3.5.3.11 Case II (sidewalk beam, Strength II)', ref: 'MassDOT Bridge Manual Part I 3.5.3.11', ids: /^md2\./, res: /^md2\.G\d+\.g$/ },   // MDSW2 (2026-12-15)
    { key: 'skew', title: 'Skew reduction and correction', ref: A + '4.6.2.2.2e, 4.6.2.2.3c', ids: /^df\.[sp]\d+\.(G\d+\.)?(c1|scfM|scfV|rVx)$/, res: /^df\.[sp]\d+\.scfV$/ },
    { key: 'gov', title: 'Distribution factors used (moment, shear)', ref: A + '4.6.2.2', ids: /^df\.[sp]\d+\.G\d+\.(g[MV]\d*|policy)$/, res: /\.gM$/ },
    { key: 'fat', title: 'Fatigue factors (one lane, multiple presence removed)', ref: A + '3.6.1.4, 4.6.2.2.2b', ids: /^df\.[sp]\d+\.G\d+\.fat/ },
    { key: 'def', title: 'Deflection distribution factor', ref: A + '2.5.2.6.2', ids: /^df\.[sp]\d+\.gDef$/ }] };
  const groups = (kind, list) => window.SharedSteps.group(list, TOPICS[kind || 'x'](), { strip: false }).map(t => (t.key === 'gov' ? { ...t, res: t.steps.find(q => /\.policy$/.test(q.id)) || t.res } : t));   // the factors used: after the exterior-not-less-than-interior policy, where it applies
  const stepsHtml = (list, kind) => window.SharedSteps.groupsHTML(groups(kind, list), { open: OPEN, item: stepLi });
  /* liveOf, deadOf: the steps of a loads result Q (R or a case of R.cases) for girder lg and region lr: the faces, geometry and distribution
     factors, and the dead (and pedestrian) loads of that girder */
  const liveOf = (Q, lg, lr) => [...Q.steps, ...Q.regions[lr].steps, ...Q.regions[lr].members[lg].steps, ...(Q.lldf && Q.lldf.caseII ? Q.lldf.caseII.steps.filter(s => s.id.startsWith(`md2.G${lg + 1}.`)) : [])];   // MDSW2: this girder's Case II steps
  const deadOf = (Q, lg) => Q.dead.steps.filter(s => !/^dl\.G\d+\./.test(s.id) || s.id.startsWith(`dl.G${lg + 1}.`));
  /* caseSets(R, lg, lr, own) (SB2CASE, 2026-12-29, engineer: both live-load cases worked, not one; CLAUDE.md §6; display only): the topics of the
     worked steps of a project with the two live-load cases (engine/loads.js cases): c1, c2: the topics whose steps differ between the cases, each
     with its case's own steps, and always the factors used; fence: with a fence as the traffic face of the Loads tables (cases c1fence) those
     topics with that face, else null; same: the topics alike in the cases, once (the dead loads do not depend on the case). The pedestrian load
     is in case 2 only (case 1: none). Step ids: the base result's (R's) keep their ids (every link of the tab), the others the prefix c1. / c2.;
     at(n, id): the id under which step id of case n is shown. */
  function caseSets(R, lg, lr, own) {
    const C = R.cases, T = L => new Map(groups('x', L).map(t => [t.key, t.steps])), txt = q => JSON.stringify(q || null), ped = s => PED.test(s.id), flat = m => [].concat(...m.values());
    const B = T(liveOf(R, lg, lr)), L1 = C.c1fence ? T(liveOf(C.c1, lg, lr)) : B, L2 = T(liveOf(C.c2, lg, lr));
    const split = new Set([...L1.keys(), ...L2.keys()].filter(k => k === 'gov' || txt(L1.get(k)) !== txt(L2.get(k)) || txt(B.get(k)) !== txt(L2.get(k)))), only = (m, on) => flat(new Map([...m].filter(([k]) => split.has(k) === on)));
    const lane = re => C.steps.filter(s => re.test(s.id)), at = { 1: new Map(), 2: new Map() };
    const mk = (L, pre, ns) => groups('x', L).map(t => { const nm = s => { const id = pre && !/^xs\.case\./.test(s.id) && !ped(s) ? pre + s.id : s.id; ns.forEach(n => at[n].set(s.id, id)); return { ...s, id }; }; return { ...t, steps: t.steps.map(nm) }; });
    const same = mk([...(own || []), ...only(B, false), ...deadOf(R, lg).filter(s => !ped(s)), ...((R.steel || {}).steps || [])], '', [1, 2]), c1 = mk([...lane(/^xs\.case\.(w1|NL1|PL1|fence1)$/), ...only(L1, true)], C.c1fence ? 'c1.' : '', [1]), c2 = mk([...lane(/^xs\.case\.(w2|NL2|PL2|pedm)$/), ...only(L2, true), ...deadOf(C.c2, lg).filter(ped)], 'c2.', [2]);
    return { c1, c2, fence: C.c1fence ? mk(only(B, true), '', []) : null, same, at: (n, id) => at[n].get(id) || id };
  }
  /* caseSteps(R, lg, lr, own): the worked steps card with the two cases */
  function caseSteps(R, lg, lr, own) {
    const C = R.cases, Q = caseSets(R, lg, lr, own), sides = C.sides.map(sd => (sd === 'L' ? 'left' : 'right')).join(' and '), sw = `${sides} sidewalk${C.sides.length > 1 ? 's' : ''}`;
    const part = (k, gr, h, t) => `<div class="ld-case" data-case="${k}" style="margin:14px 0 4px;padding-top:8px;border-top:2px solid #94a3b8"><b style="font-size:1.08em">${h}</b>${t ? `<div class="note">${t}</div>` : ''}</div>${window.SharedSteps.groupsHTML(gr.map(q => ({ ...q, key: `${k}:${q.key}` })), { open: OPEN, item: stepLi })}`;
    const val = (RR, pl) => { const rg = RR.regions[lr], m = rg.members[lg]; return `G${lg + 1}, ${esc(rg.label)}: g<sub>M</sub> = ${f(m.gM, 4)}${rg.kind === 'span' ? `, g<sub>V</sub> = ${f(m.gV, 4)}` : ''}, g<sub>fat,M</sub> = ${f(m.fatM, 4)}${pl == null ? '' : `, w<sub>PL</sub> = ${f(pl, 4)} klf`}.`; };
    return `<p class="note" id="ld-2case">Two live-load cases (${esc(C.cite)}), both worked here. This tab does not choose between them: at every station and for each effect the analysis takes the case with the larger factored live load (side by side with the factored totals: <a href="#" data-gotab="an">Analysis tab</a>, Live-load cases). The topics alike in both cases are at the end, once.</p>
      ${part('c1', Q.c1, `Case 1: lanes on the whole roadway, the mountable ${sw} included (N<sub>L</sub> = ${C.NL[0]}), no pedestrian load`, val(C.c1, null))}
      ${part('c2', Q.c2, `Case 2: lanes curb to curb (N<sub>L</sub> = ${C.NL[1]}), the pedestrian load on the ${sw}`, val(C.c2, C.c2.dead.pl[lg] || 0))}
      ${Q.fence ? part('fence', Q.fence, `The tables and the graphic above: lanes with the railing or fence as the traffic face (N<sub>L</sub> = ${R.regions[0].geo.NL})`, 'Neither case: the factors of the tables, the deck and the drawings. The analysis takes cases 1 and 2.') : ''}
      ${part('same', Q.same, 'The same in both cases', '')}`;
  }
  const wk = (id, t, sel) => `<a class="wk" href="#st-${esc(id)}"${sel && sel.lg != null ? ` data-lg="${sel.lg}"` : ''}${sel && sel.lr != null ? ` data-lr="${sel.lr}"` : ''}>${t || '§'}</a>`;
  const card = (t, b) => `<section class="sec"><div class="secHead">${t}</div><div class="secBody">${b}</div></section>`;
  /* xminHtml(P): SBXMIN (2026-12-30; CLAUDE.md §6): the exterior girders keep their own factors; Art. 2.5.2.7.1 is compared as a capacity */
  const xminHtml = P => { const X = LD(); return `<b>Exterior girder not less than the interior girder:</b> ${esc(X.XMIN_NOTE).replace('(Flexure)', '(<a href="#" data-gotab="flex">Flexure tab</a>)')}${P && P.xs && P.xs.lldf && P.xs.lldf.extMin ? ` <b>${esc(X.XMIN_OLD)}</b>` : ''}`; };
  /* segCard(R, lg): SBSW (2026-11-19; CLAUDE.md §6): where the plates' top flange width varies, the haunch, SIP forms and DC1 of girder lg
     per width, as the analysis takes them (A2, engine/analysis.js wetCorr; worked in steps dl.G<i>.*.b<k>). Display only. */
  function segCard(R, lg) {
    const rows = (R.segDC1 || [])[lg] || [], D = R.dead, g = `G${lg + 1}`; if (!rows.some(r => !r.base)) return '';
    const xr = r => r.xr.map(([a, b]) => `${f(a, 2)}–${f(b, 2)}`).join(', ');
    return `<p class="note" id="ld-segdc1"><b>${g}, DC1 with each plate segment's top flange (${esc(R.girderLabel)}'s plates), as the analysis takes it.</b> The table above works the haunch and the SIP forms with b<sub>f,0</sub> = ${f(D.bf * 12, 2)} in (the first region's top flange); the analysis adds the difference over each segment of another width (<a href="#" data-gotab="an">Analysis tab</a>, wet deck).</p>
      <div class="tscroll"><table class="tbl"><thead><tr><th>b<sub>f</sub> (in)</th><th class="lft">Segments x (ft)</th><th>Haunch</th><th>SIP</th><th>DC1</th></tr></thead><tbody>${rows.map((r, k) => `<tr><td>${f(r.topB, 2)}</td><td class="lft">${xr(r)}</td><td>${f(r.haunch, 4)} ${wk(r.base ? `dl.${g}.haunch` : `dl.${g}.haunch.b${k}`, '', { lg })}</td><td>${f(r.sip, 4)} ${wk(r.base ? `dl.${g}.sip` : `dl.${g}.sip.b${k}`, '', { lg })}</td><td>${f(r.dc1, 4)} ${wk(r.base ? `dl.${g}.DC1` : `dl.${g}.DC1.b${k}`, '', { lg })}</td></tr>`).join('')}</tbody></table></div>`;
  }
  /* casesCard(R, lg) (RCURB, sb-ridot-curb PR, 2026-11-25; CLAUDE.md §4, §6): RIDOT BDM 3.4.1.1.1 with a mountable sidewalk: the two live-load
     cases (engine/loads.js cases): the faces, roadway, lanes, this girder's factors and w_PL of each, linked to the worked steps card, which works both
     (SB2CASE). Which case governs at each station and effect is worked on the Analysis tab (steps an.case.*). '' without cases. */
  function casesCard(R, lg) {
    const C = R.cases; if (!C) return '';
    const c2 = C.c2, sdN = sd => (sd === 'L' ? 'left' : 'right'), sp = (RR, k) => RR.regions.find(q => q.id === 's0').members[k], k0 = R.regions.findIndex(q => q.id === 's0'), Q0 = caseSets(R, lg, k0), lk = (n, id) => wk(Q0.at(n, id), '', { lg, lr: k0 });   // lk: the step of case n, in span 1's steps
    const row = (n, RR, pl) => { const m = sp(RR, lg); return `<tr><td class="lft">Case ${n}</td><td>${f(RR.ll.L.r, 2)} / ${f(RR.ll.R.r, 2)}</td><td>${f(RR.regions[0].geo.roadway, 2)} ${wk(`xs.case.w${n}`)}</td><td>${RR.regions[0].geo.NL} ${wk(`xs.case.NL${n}`)}</td><td>${f(m.gM, 4)} ${lk(n, `df.s0.G${lg + 1}.gM`)}</td><td>${f(m.gV, 4)} ${lk(n, `df.s0.G${lg + 1}.gV`)}</td><td>${f(m.fatM, 4)} ${lk(n, `df.s0.G${lg + 1}.fatM`)}</td><td>${f(RR.regions.find(q => q.id === 's0').gDef, 4)} ${lk(n, 'df.s0.gDef')}</td><td>${f(pl, 4)} ${n === 2 ? lk(2, `dl.G${lg + 1}.PL`) : wk('xs.case.PL1')}</td><td class="lft">${esc(m.method)}</td></tr>`; };
    return card(`${esc(C.cite)}: two live-load cases (mountable ${C.sides.map(sdN).join(' and ')} sidewalk${C.sides.length > 1 ? 's' : ''}), G${lg + 1}`, `<p class="note">With a sidewalk the more severe of two cases governs (${esc(C.cite)}): <b>case 1</b>, the design lanes on the whole roadway between the barriers (the mountable sidewalk part of it; a railing or fence on the sidewalk ignored), no pedestrian load; <b>case 2</b>, the lanes on the curb-to-curb roadway, the pedestrian load on the sidewalks, counted as one loaded lane for the multiple presence factor m on the girders that take it (${esc(C.mCite || 'RIDOT BDM 3.4.1.1.2; AASHTO 3.6.1.1.2')}), in the lever rule and the rigid cross-section. Vehicles can mount the sidewalk, so the pedestrian load does not act with them in case 1 (AASHTO LRFD 10th Ed. Art. 3.6.1.6). ${C.c1fence ? 'The tables and the graphic above work the lanes with the fence as a traffic face (as the deck and the drawings).' : 'The tables and the graphic above show case 1.'} The worked steps below work both cases. At every station and for each effect the analysis takes the case with the larger factored live load (<a href="#" data-gotab="an">Analysis tab</a>, steps an.case.*).</p>
      <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Case</th><th>Faces L / R (ft)</th><th>Roadway (ft)</th><th>N<sub>L</sub></th><th>g<sub>M</sub></th><th>g<sub>V</sub></th><th>g<sub>fat,M</sub></th><th>g<sub>Δ</sub></th><th>w<sub>PL</sub> (klf)</th><th class="lft">Method (span 1)</th></tr></thead><tbody>
      ${row(1, C.c1fence ? C.c1 : R, 0)}${row(2, c2, c2.dead.pl[lg] || 0)}</tbody></table></div>`);
  }
  function output(R, ui, errors, P) {   // P (IOUT): the project, for the owner geometry card (geoOut)
    if (errors && errors.length) return `<div class="alert err"><b>Input errors.</b><ul>${errors.map(e => `<li>${esc(e.msg || e)}</li>`).join('')}</ul></div>`;
    if (!R) return '';
    if (R.errors && R.errors.length) return `<div class="alert err"><b>Loads.</b><ul>${R.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
    const N = R.dead.N, lg = Math.min(ui.lg || 0, N - 1), lr = Math.min(ui.lr || 0, R.regions.length - 1), g = `G${lg + 1}`, rg = R.regions[lr], L = R.lf;
    let h = `<div class="fRow"><label for="o_lg">Girder</label><select id="o_lg">${R.dead.cls.map((c, i) => `<option value="${i}"${i === lg ? ' selected' : ''}>G${i + 1} (${esc(LD().CLS[c] || c)})</option>`).join('')}</select>
      <label for="o_lr" style="min-width:0;margin-left:12px">Region</label><select id="o_lr">${R.regions.map((q, i) => `<option value="${i}"${i === lr ? ' selected' : ''}>${esc(q.label)}</option>`).join('')}</select></div>`;
    h += '<div id="gfx_ld"></div>';   // graphic (ui/gfxa.js, mounted by after())
    const ownSteps = L.steps || O().loadFactors(L.o, {}, N).steps;
    h += card('Owner load rules', `<div class="kv"><div><span>Owner</span><span>${esc(L.o || 'AASHTO')}</span></div><div><span>η (max. Strength factors)</span><span>${f(L.eta, 3)} ${wk('own.eta')}</span></div><div><span>η (min. Strength factors)</span><span>${f(L.etaN, 3)} ${wk('own.etaN')}</span></div>
      <div><span>Design load multiplier m</span><span>${f(L.m, 2)} ${wk('own.m')}</span></div><div><span>Haunch in section properties</span><span>${L.h0 ? '0 (owner rule)' : 'as entered'} ${wk('own.h0')}</span></div></div>
      <p class="note">m and η apply to the factored demands of later modules; the haunch rule applies here (K<sub>g</sub>) and to the section properties.</p>`);
    if (P) h += geoOut(P);   // IOUT (2026-12-04): the owner geometry warnings, worked (moved here from the Cross-section input tab)
    const D = R.dead, row = i => `<tr${i === lg ? ' class="sel"' : ''}><td class="lft">G${i + 1}</td><td class="lft">${esc(LD().CLS[D.cls[i]] || D.cls[i])}</td><td>${f(D.deck[i], 4)}</td><td>${f(D.haunch[i], 4)}</td><td>${f(D.sip[i], 4)}</td><td>${f(D.dc1[i], 4)} ${wk(`dl.G${i + 1}.DC1`, '', { lg: i })}</td><td>${f(D.dc2[i], 4)} ${wk(`dl.G${i + 1}.DC2`, '', { lg: i })}</td><td>${f(D.dw[i], 4)} ${wk(`dl.G${i + 1}.DW`, '', { lg: i })}</td>${D.pl.some(v => v) ? `<td>${f(D.pl[i], 4)}</td>` : ''}${D.ut ? `<td>${f(D.ut[i], 4)}</td><td>${f(D.uf[i], 4)}</td>` : ''}</tr>`;
    h += card(`Dead loads per girder (klf), ${esc(LD().METHODS[D.method])}`, `<div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Girder</th><th class="lft">Class</th><th>Deck</th><th>Haunch</th><th>SIP</th><th>DC1</th><th>DC2</th><th>DW</th>${D.pl.some(v => v) ? '<th>PL</th>' : ''}${D.ut ? '<th>UT</th><th>UF</th>' : ''}</tr></thead><tbody>${Array.from({ length: N }, (_, i) => row(i)).join('')}</tbody></table></div>
      <div class="kv"><div><span>Girder steel, ${esc(R.girderLabel)} (average)</span><span>${f(R.steel.avg, 4)} klf ${wk(`dl.steel.${R.girderId}.avg`)}</span></div>
      <div><span>Steel range along the girder</span><span>${f(R.steel.min, 4)} to ${f(R.steel.max, 4)} klf</span></div><div><span>Deck width</span><span>${f(D.Wd, 2)} ft</span></div><div><span>Live-load faces L / R</span><span>${f(R.ll.L.r, 2)} / ${f(R.ll.R.r, 2)} ft ${wk('xs.rL')}</span></div></div>
      ${segCard(R, lg)}${D.ohx ? `<p class="note" id="ld-ohx">${esc(LD().ohNote(D))} Worked: ${wk(`dl.G1.deck`, '', { lg: 0 })}.</p>` : ''}${D.method === 'massdot' ? `<p class="note" id="ld-md353-out">${esc(LD().MD353_NOTE)} Each girder's share is worked in its steps (DC2 ${wk(`dl.${g}.DC2`)}).</p>` : D.method === 'ridot' ? `<p class="note" id="ld-r64-out">${esc(LD().R64_NOTE)} Each girder's share is worked in its steps (DC2 ${wk(`dl.${g}.DC2`)}).</p>` : ''}
      <p class="note">DC1 excludes the girder self-weight (separate, per plate segment) and the cross-frames (point loads from the framing and the cross-frame weights, <a href="#" data-goto="framing">Framing &amp; bracing tab</a>); both are added in the analysis (Analysis tab). Line loads: ${D.per.map(q => `${esc(q.desc)} ${f(q.plf, 4)} klf at x = ${f(q.x, 2)} ft (${esc(q.cat)}, ${esc(LD().DIST[q.dist] || q.dist)}) ${wk('dl.load.' + q.id)}`).join('; ') || 'none'}.</p>${(() => { const tw = D.per.filter(q => q.dist === 'two' && (q.x < D.ub[0] - 1e-9 || q.x > D.ub[D.N - 1] + 1e-9));   // GD14 (engineer 2026-12-03)
        return tw.length ? `<p class="note" id="ld-two-relief"><b>Two adjacent beams, a load outside the exterior girder</b> (${tw.map(q => `${esc(q.desc)} ${wk('dl.load.' + q.id)}`).join('; ')}): the exterior girder takes P(1 + a/S); the negative share (relief) −P·a/S that the lever rule gives the first interior girder is ignored, taken as 0 (engineer's decision 2026-12-03, conservative; AASHTO LRFD 10th Ed. Art. 4.6.2.2.1 lever rule).</p>` : ''; })()}`);
    const geo = R.regions[0].geo, rows = R.regions.map((q, k) => q.members.map((m, j) => `<tr${j === lg && q === rg ? ' class="sel"' : ''}><td class="lft">${esc(q.label)}</td><td class="lft">${esc(m.label)} (${m.type === 'ext' ? 'ext.' : 'int.'})</td><td>${f(m.gM, 4)} ${wk(`df.${q.id}.G${j + 1}.gM`, '', { lg: j, lr: k })}</td><td>${q.kind === 'span' ? f(m.gV, 4) : '—'}</td><td>${f(m.fatM, 4)}</td><td>${q.kind === 'span' ? f(m.fatV, 4) : '—'}</td><td class="lft">${esc(m.method)}</td></tr>`).join('')).join('');
    h += card('Live-load distribution factors (lanes per girder)', `<div class="kv"><div><span>Design lanes N<sub>L</sub></span><span>${geo.NL} ${wk('df.geo.NL')}</span></div><div><span>Roadway</span><span>${f(geo.roadway, 2)} ft ${wk('df.geo.w')}</span></div><div><span>d<sub>e</sub> left / right</span><span>${f(geo.deL, 2)} / ${f(geo.deR, 2)} ft ${wk('df.geo.deL')}</span></div><div><span>Deflection factor</span><span>${f(R.regions[0].gDef, 4)} ${wk(`df.${R.regions[0].id}.gDef`, '', { lr: 0 })}</span></div></div>
      <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Region</th><th class="lft">Girder</th><th>g<sub>M</sub></th><th>g<sub>V</sub></th><th>g<sub>fat,M</sub></th><th>g<sub>fat,V</sub></th><th class="lft">Method</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${R.cases ? `<p class="note" id="ld-df-case"><b>${R.cases.c1fence ? 'These factors take the lanes with the railing or fence as the traffic face.' : 'These are the factors of live-load case 1.'}</b> The two cases (${esc(R.cases.cite)}) are compared in the next card and both worked in the steps below.</p>` : ''}
      <p class="note">Span regions: positive moment and shear (L = span); pier regions: negative moment and interior reactions (L = average of the adjacent spans). Fatigue: one lane, multiple presence 1.2 removed.</p>
      <p class="note" id="ld-xmin-out">${xminHtml(P)}</p>
      <p class="note"><b>Basis</b> (AASHTO LRFD 10th Ed.):</p><ul class="note" style="margin:4px 0 0 18px;padding:0">
      <li><b>Support skews</b> enter as their size |θ|; the sign gives only the direction (Tables 4.6.2.2.2e-1, 4.6.2.2.3c-1).</li>
      <li><b>Moment skew reduction</b> r<sub>M</sub>, judged per span: none in a span whose two support lines differ by more than 10°, and none in a pier region where either adjacent span's two support lines do (Art. 4.6.2.2.2e).<span id="ld-c1s"> Its coefficient c<sub>1</sub> takes each girder's own spacing S, as the girder's factor equations (Table 4.6.2.2.2e-1).</span></li>
      <li id="ld-nl1"><b>One design lane</b> (N<sub>L</sub> = 1, a roadway under 20 ft, Art. 3.6.1.1.1): only the one-lane factors are used; exterior girders the larger of the lever rule and the rigid cross-section, one lane each.</li>
      <li><b>Exterior girder fatigue factor:</b> not less than the rigid cross-section value (Art. 4.6.2.2.2d, Eq. C4.6.2.2.2d-1), one lane, ÷ 1.2 (Art. 3.6.1.4.3b).</li></ul>
      ${R.ranges.filter(q => !q.ok).length ? `<div class="alert">Outside the range of applicability (Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1, 4.6.2.2.2d-1): ${R.ranges.filter(q => !q.ok).map(q => `${esc(q.region)} ${esc(q.name)} = ${f(q.value, q.key === 'Kg' ? 0 : 2)}`).join('; ')}.</div>` : ''}`);
    h += casesCard(R, lg);   // RCURB (sb-ridot-curb PR)
    h += card(`Worked steps: ${g}, ${esc(rg.label)}`, `<p class="note">AASHTO LRFD 10th Ed. (2024). Distances from the left deck edge.</p>${R.cases ? caseSteps(R, lg, lr, ownSteps) : stepsHtml([...ownSteps, ...liveOf(R, lg, lr), ...deadOf(R, lg), ...R.steel.steps])}`);
    return h;
  }
  /* onOutClick(e, ui): a link to the steps of another girder or region selects it; returns the step element id to show, or null */
  function onOutClick(e, ui) { const a = e.target.closest('a.wk[data-lg], a.wk[data-lr]'); if (!a) return null; e.preventDefault();
    if (a.dataset.lg != null) ui.lg = +a.dataset.lg; if (a.dataset.lr != null) ui.lr = +a.dataset.lr; return a.getAttribute('href').slice(1); }
  function onOutChange(e, ui) { if (e.target.id === 'o_lg') { ui.lg = +e.target.value; return true; } if (e.target.id === 'o_lr') { ui.lr = +e.target.value; return true; } return false; }

  /* after(el, P, R, ui): the cross-section graphic of the LLDF cases (ui/gfxa.js), after the page has set the output's HTML */
  function after(el, P, R, ui) { if (R && !(R.errors && R.errors.length)) window.SharedSteps.wire(el, { onToggle: (k, open) => { if (open) OPEN.add(k); else OPEN.delete(k); } });
    const slot = el.querySelector('#gfx_ld'); if (!slot || !R || (R.errors && R.errors.length) || !window.SBDGfxA) return;
    window.SBDGfxA.loads(slot, { P, R, lg: Math.min(ui.lg || 0, R.dead.N - 1), lr: Math.min(ui.lr || 0, R.regions.length - 1) }); }
  window.SBDUiLoads = { TOPICS, groups, caseSets, after, ensure, ownerCard, parts, onChange, onClick, takeOwnerDefaults, applyOwnerDefaults, calc, output, onOutChange, onOutClick };
})();
