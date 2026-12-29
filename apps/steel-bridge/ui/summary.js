/* apps/steel-bridge/ui/summary.js — the Summary output tab (window.SBDSummaryUI), first in the output tab bar. Classic script. Created
   2026-11-09 (engineer: "There is no Summary output tab, we need to add one"). Display only: every value is a module's own governing
   value (report/summary.js: the module's build() through report/data.js, the Report's governing rows), nothing is calculated here.

   The tab shows: the overall verdict (PASS / FAIL / REVIEW counts) and the governing check as a link; the project overview (spans,
   skews, cross-section, grades, deck, owner, girder steel weight from the analysis, the girder elevation with its governing checks);
   the per-girder table (rows G1…Gn, a column per check module, each cell a link to the output tab, girder and check that works it);
   the governing check of each column per girder; the checks not run / not applicable; the warnings (module warnings, Auto design
   WARNING flags of a run not applied, the owner-rule notes).

   Running (as #1260): on selection every module out of date for this project state is run, one module of one girder per timer tick
   ("Running Flexure and rating, G1 (2/8)…"; the girder analysis, the first module, cannot yield inside), through the shared analysis
   cache (report/data.js install). A project state already run shows at once. An input change while the tab is open runs again after
   600 ms of quiet. "Re-run all" runs every module again. The results are kept in memory for the last project state only (nothing saved).

   render(host, ctx): ctx = { P, ui, now (true: selected now: run at once), open() (is the Summary the tab shown), goto(tab, gi) (selects
   an output tab and girder), save() }. Also: state(), start(P, o), pending(P), subscribe(fn), focus(cell) (after goto: selects the cell's location on
   its tab, opens and flashes the step and the card that works it), gotoCell(gi, colId), txt(t). */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SM = () => window.SBDSummary, fmt = (x, d) => window.SharedUnits.fmt(x, d);
  const AUTO_MS = 600;
  const S = { pk: '', parts: [], list: [], busy: false, run: 0, prog: '', t0: 0, secs: null, timer: null, ctx: null, subs: [], host: null, err: '', open: new Set() };
  const LBL = { pass: 'PASS', fail: 'FAIL', review: 'REVIEW', na: 'n/a', notrun: 'not run' };

  /* text of a check (report notation: $tex$, f_bu subscripts) as HTML, with SharedSteps' built-in renderer (not KaTeX: small cells) */
  const lite = t => { const w = window, K = w.katex; let h; try { if (K) w.katex = undefined; h = window.SharedSteps.toHTML(t); } catch (e) { h = esc(t); } finally { if (K) w.katex = K; } return h; };
  const txt = t => String(t == null ? '' : t).split(/(\$[^$]+\$)/).map(p => (p.length > 2 && p[0] === '$' && p[p.length - 1] === '$' ? lite(p.slice(1, -1))
    : esc(p).replace(/_\{?([A-Za-z0-9ℓ,]+)(?!_)\}?/g, '<sub>$1</sub>'))).join('');   // as the tabs' tt() (QA2: ℓ too, f_ℓ, as QAO did in the tabs)

  function css() {
    if (document.getElementById('sbsum-css')) return;
    const st = document.createElement('style'); st.id = 'sbsum-css';
    st.textContent = `
.sum-verd{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;font-family:var(--font-ui)}
.sum-badge{font-weight:700;font-size:13pt;padding:3px 12px;border-radius:5px;border:2px solid;letter-spacing:.04em}
.sum-badge.fail{color:#991B1B;background:#FEF2F2;border-color:var(--fail)} .sum-badge.pass{color:#065F46;background:#ECFDF5;border-color:var(--pass)} .sum-badge.review{color:#92400E;background:#FFFBEB;border-color:var(--warn)} .sum-badge.none{color:#475569;background:var(--slate-100);border-color:var(--slate-400)}
.sum-cnt{display:inline-flex;gap:5px;flex-wrap:wrap} .sum-cnt span{font-size:8.5pt;font-weight:700;padding:1px 6px;border:1px solid;border-radius:3px;white-space:nowrap}
.sum-cnt .c-fail{color:#991B1B;background:#FEF2F2;border-color:var(--fail)} .sum-cnt .c-review{color:#92400E;background:#FFFBEB;border-color:var(--warn)} .sum-cnt .c-pass{color:#065F46;background:#ECFDF5;border-color:var(--pass)} .sum-cnt .c-na{color:#475569;background:var(--slate-100);border-color:var(--slate-400)}
.sum-gov{margin:8px 0 2px;font-size:10pt} .sum-gov .sum-low{display:block;margin-top:3px} .sum-run{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px;font-family:var(--font-ui);font-size:9pt;color:#475569}
.sum-run .spin{display:inline-block;width:12px;height:12px;border:2px solid #CBD5E1;border-top-color:var(--color-primary);border-radius:50%;animation:sbspin .8s linear infinite;vertical-align:-2px;margin-right:6px}
table.sum-tbl{width:auto;min-width:100%} table.sum-tbl th{font-family:var(--font-ui);font-size:8pt;font-weight:600;line-height:1.15;vertical-align:bottom} table.sum-tbl td{font-family:var(--font-ui);font-size:9pt;white-space:nowrap}
table.sum-tbl td.s-pass{background:#ECFDF5} table.sum-tbl td.s-fail{background:#FEE2E2;font-weight:700} table.sum-tbl td.s-review{background:#FEF3C7} table.sum-tbl td.s-na,table.sum-tbl td.s-notrun{color:#64748b;background:#F8FAFC}
table.sum-tbl td a{color:inherit;text-decoration:underline dotted;text-underline-offset:2px} table.sum-tbl td a:hover{text-decoration:underline}
table.sum-tbl td.s-pass a{color:#065F46} table.sum-tbl td.s-fail a{color:#991B1B} table.sum-tbl td.s-review a{color:#92400E}
table.sum-ov th{width:1%;white-space:nowrap;font-family:var(--font-ui);font-size:9pt;font-weight:600} table.sum-ov td{font-size:10pt}
table.sum-tbl th.g0,table.sum-tbl td.g0{border-left:2px solid #94A3B8} table.sum-tbl tr.sum-line td{font-size:8pt} table.sum-tbl tr.sum-line td.lft{color:#475569}
.sum-sub{font-size:7.5pt;color:#475569;font-weight:400;display:block}
.sum-fig{max-width:680px;margin:6px auto 0} .sum-fig svg{max-width:100%;height:auto;display:block}
.sum-list{margin:4px 0;padding-left:18px;font-size:9.5pt} .sum-list li{margin:2px 0}
details.sum-g>summary{cursor:pointer;font-family:var(--font-ui);font-size:9.5pt;padding:3px 0}
.sum-flash{animation:sumflash 2.2s ease-out 1} @keyframes sumflash{0%,35%{box-shadow:0 0 0 3px #F59E0B;background-color:#FFF7D6}100%{box-shadow:0 0 0 0 rgba(245,158,11,0)}}
@media (prefers-reduced-motion:reduce){.sum-flash{animation:none;outline:3px solid #F59E0B}}
@media screen and (max-width:600px){table.sum-ov th{white-space:normal;width:auto;min-width:90px}}
.sum-gfx{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
.sum-g1{margin:0;min-width:0} .sum-g1 figcaption{font-family:var(--font-ui);font-size:8.5pt;color:#475569;margin:0 0 4px} .sum-g1 .note{font-size:8.5pt}
.sum-gbox{background:#fff;color:#0F172A;border:1px solid #e4e7eb;border-radius:4px;padding:4px;color-scheme:light;overflow:hidden} .sum-gbox svg{display:block;width:100%;max-width:100%;height:auto;margin:0 auto} .sum-gbox .fp-sc svg{max-width:none}
@media print{.sum-gfx{grid-template-columns:minmax(0,1fr)} .sum-g1{break-inside:avoid} .sum-gbox{-webkit-print-color-adjust:exact;print-color-adjust:exact} .sum-gbox svg{width:100%!important;min-width:0!important}}
@media print{.sum-run button{display:none}}
table.sum-tbl td.s-off{background:#F1F5F9;color:#475569;font-weight:700;font-size:8pt} .sum-badge.off{color:#334155;background:#F1F5F9;border-color:#64748B}
.sum-ga{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin-top:8px;font-family:var(--font-ui);font-size:9pt;color:#334155} .sum-ga label{display:inline-flex;align-items:center;gap:3px;cursor:pointer;white-space:nowrap} .sum-ga input{margin:0}
.sum-off{margin-top:8px;padding:6px 8px;border:1px solid #64748B;border-left:4px solid #64748B;background:#F1F5F9;border-radius:4px;font-family:var(--font-ui);font-size:9.5pt} .sum-off button{margin-left:6px;font-size:8.5pt;padding:1px 8px}
@media print{.sum-ga,.sum-off button{display:none}}`;
    document.head.appendChild(st);
  }

  /* ---------- the run ---------- */
  const pkOf = P => JSON.stringify(P);
  /* SB-2 PR 2 (2026-11-12): the run is per unit (a girder type on one of its lines, report/summary.js units); S.parts[u] holds a unit's
     module results, S.ulist[u] its summary, S.list[gi] the type's summary over its lines (merge: each column's governing line) */
  const unitsOf = P => { if (!S.U || S.U.pk !== S.pk) S.U = { pk: S.pk, list: SM().units(P) }; return S.U.list; };
  /* GAU (2026-12-04, engineer: "a checkbox next to each card in the check summary so I can keep on the flexural checks and deflection but
     don't need to check things like welds and studs each time"): an "Auto-update" box per module (MODS: one box for the groups a module
     computes together: Flexure and Rating, Shear and Stiffeners, Fatigue and Studs; Deflection is the analysis module). On by default. A
     module turned off is left out of the automatic runs (the left summary's auto-refresh, the Summary tab's run on selection, the output
     tab's own auto-run in index.html): after an input change its results are not current and are shown as OUT OF DATE (no value), with
     "Update now" (one run for this project state: GA.once[k] = the project state key). A run the user asks for (Run all, Re-run all, a
     chip or cell, Update now, the tab's own button) runs it. Nothing else changes: the values of a module that runs are those of the same
     call; with every box on every run is as before. The Report, the Drawings, Auto design and the hand-offs compute their own results from
     the project (report/data.js compute, engine/sheets.js, engine/autodesign.js, ui/handoffs.js), never from this state, so a box off does
     not reach them. State per browser (localStorage key GA_KEY, JSON { modKey: 0 } of the modules off; as the auto-refresh box, sbd2.dashAuto_v1;
     not in the project, the autosave or the export). */
  const GA_KEY = 'sbd2.grpAuto_v1', GA = { off: {}, once: {}, store: null, subs: [] };
  const gaOn = k => !GA.off[k];
  const gaOk = (k, pk) => !GA.off[k] || GA.once[k] === (pk == null ? S.pk : pk);   // runs automatically for this project state
  function gaInit(store) { GA.store = store || null; try { const v = JSON.parse((GA.store && GA.store.getItem(GA_KEY)) || '{}'); GA.off = {}; if (v && typeof v === 'object') SM().MODS.forEach(m => { if (v[m.k] === 0) GA.off[m.k] = true; }); } catch (e) { GA.off = {}; } }
  function gaSet(k, on) {
    if (!SM().MODS.some(m => m.k === k)) return;
    if (on) delete GA.off[k]; else GA.off[k] = true;
    try { if (GA.store) { const o = {}; Object.keys(GA.off).forEach(q => { o[q] = 0; }); if (Object.keys(o).length) GA.store.setItem(GA_KEY, JSON.stringify(o)); else GA.store.removeItem(GA_KEY); } } catch (e) { /* not kept */ }
    draw(); notify(); GA.subs.forEach(f => { try { f(k, on); } catch (e) { /* a listener's error does not stop the others */ } });
  }
  /* gaStale(P): the modules off whose results are not current for this project state (not run for a unit), in run order */
  const gaStale = P => { sync(P); return SM().MODS.filter(m => !gaOk(m.k) && unitsOf(P).some(U => !(S.parts[U.u] && S.parts[U.u][m.k]))); };
  /* gaName(m, P): the groups of a module as the chips name them (Flexure and Rating, …) */
  const gaName = (m, P) => [...new Set(SM().COLS.filter(c => m.cols.includes(c.id)).map(c => SM().grpLabel ? SM().grpLabel(c.grp, P) : c.grp))].join(' and ');
  /* update(P, k): "Update now": module k for this project state, once */
  function update(P, k) { sync(P); GA.once[k] = S.pk; start(P, { mods: [k] }); GA.subs.forEach(f => { try { f(k, null); } catch (e) { /* as above */ } }); }
  const todo = (P, mods, auto) => { const out = []; unitsOf(P).forEach(U => SM().MODS.forEach(m => { if ((!mods || mods.includes(m.k)) && (!auto || gaOk(m.k)) && !(S.parts[U.u] && S.parts[U.u][m.k])) out.push({ gi: U.gi, u: U.u, j: U.j, m }); })); return out; };
  const notify = () => S.subs.forEach(f => { try { f(state()); } catch (e) { /* a listener's error does not stop the run */ } });
  function sync(P) {   // a new project state: the results of the last one are out of date
    const pk = pkOf(P); if (pk === S.pk) return;
    if (S.list.some(G => G && Object.values(G.cells || {}).some(q => q.st !== 'notrun'))) S.prev = S.list;   // DASH: the last results, shown as out of date by the left summary
    S.first = !S.pk; S.pk = pk; S.parts = []; S.list = []; S.ulist = []; S.U = null; S.secs = null; S.run++; S.busy = false; S.more = false; S.prog = ''; clearTimeout(S.timer);
    notify();
  }
  /* recell(P, gi, u): the summary of type gi. SPD (2026-12-04, speed only): with u (the unit whose module has just run) only that unit's
     cells are made again; the other units of the type keep theirs (S.ulist), made from their own parts, which have not changed since (a
     unit's parts change only in its own step, which recells it; a unit whose cells() threw has none and is made again next time, as
     before). Before, every unit of the type was made again after each module of any one of them: the same cells from the same parts
     (tests/engine/sb-speed.test.mjs: cells() twice is the same; tests/smoke/steel-bridge-speed.mjs: the Summary = a fresh computation). */
  function recell(P, gi, u) {
    const L = S.list, lab = (P.girders[gi] || {}).label || `G${gi + 1}`, US = unitsOf(P).filter(U => U.gi === gi);
    try { US.forEach(U => { if (u == null || U.u === u || !S.ulist[U.u]) { delete S.ulist[U.u]; S.ulist[U.u] = SM().cells(U.P, gi, S.parts[U.u] || {}); } }); L[gi] = SM().merge(P, gi, US.map(U => ({ j: U.j, G: S.ulist[U.u] }))); }
    catch (e) { L[gi] = { gi, label: lab, cells: {}, warn: ['Summary error: ' + (e && e.message)], err: {} }; }
  }
  const lnTxt = (G, c) => G && G.lines && G.lines.length > 1 && c && c.ln != null ? ` on G${c.ln + 1}` : '';   // the governing line of a type checked on several lines
  /* start(P, o): run the modules not yet run for this project state (o.mods: only those modules; o.all: every module again; o.delay ms) */
  function start(P, o) {
    o = o || {}; sync(P);
    if (!o.auto) SM().MODS.forEach(m => { if ((!o.mods || o.mods.includes(m.k)) && GA.off[m.k]) GA.once[m.k] = S.pk; });   // GAU: a run asked for runs a module off too, for this project state
    if (o.all) { S.parts = []; S.list = []; S.ulist = []; S.run++; S.busy = false; }
    if (S.busy) { if (!o.auto) S.more = true; return; }   // a run in progress covers every module not yet run of this project state (GAU: a module off asked for during it runs after it)
    const list = todo(P, o.mods, o.auto); P.girders.forEach((g, gi) => { if (!S.list[gi]) recell(P, gi); });
    if (!list.length) { notify(); return; }
    const uLab = q => `${S.list[q.gi].label}${q.j != null && unitsOf(P).filter(U => U.gi === q.gi).length > 1 ? ` on G${q.j + 1}` : ''}`;
    const run = ++S.run; S.busy = true; S.err = ''; S.t0 = Date.now(); S.prog = o.delay ? (S.first ? 'Starting…' : 'Inputs changed — updating…') : `Running ${list[0].m.name}, ${uLab(list[0])} (1/${list.length})…`; draw(); notify();
    const step = k => {
      if (run !== S.run) return;
      if (pkOf(P) !== S.pk) { S.busy = false; return; }
      if (k >= list.length) { S.busy = false; S.prog = ''; S.secs = (Date.now() - S.t0) / 1000; draw(); notify(); if (S.more) { S.more = false; start(P, { auto: true }); } return; }   // GAU: then the modules asked for during the run
      const { gi, u, m } = list[k], UP = unitsOf(P)[u].P;
      S.prog = `Running ${m.name}, ${uLab(list[k])} (${k + 1}/${list.length})…`; draw(); notify();
      // paint the progress, then one module of one girder, then yield
      requestAnimationFrame(() => setTimeout(() => {
        if (run !== S.run) return;
        try { (S.parts[u] = S.parts[u] || {})[m.k] = SM().run(UP, gi, m.k); } catch (e) { (S.parts[u] = S.parts[u] || {})[m.k] = { k: m.k, err: { [m.k]: 'Calculation error: ' + (e && e.message) } }; }
        recell(P, gi, u);   // SPD: that unit's cells only
        { const pf = S.pendFocus, q = pf && pf.gi === gi && S.list[gi].cells[pf.id]; if (q && q.st !== 'notrun') { S.pendFocus = null; focus(q); } }   // DASH: a chip of a module not run: its card once run
        setTimeout(() => step(k + 1), 0);
      }, 0));
    };
    clearTimeout(S.timer); S.timer = setTimeout(() => step(0), o.delay || 0);
  }
  const pending = P => { sync(P); return todo(P, null, true).length > 0; };   // GAU: a module with Auto-update off is not pending   // SBAR (2026-11-24): a module of this project state not run yet (the left check summary's auto-refresh)
  const state = () => ({ off: Object.keys(GA.off), busy: S.busy, prog: S.prog, list: S.list, prev: S.prev || null, secs: S.secs, pk: S.pk, ov: SM().overall(null, S.list.filter(Boolean)) });
  const subscribe = f => { S.subs.push(f); };
  function draw() { if (S.host && S.ctx && S.ctx.open && S.ctx.open() && S.host.isConnected) paint(S.host, S.ctx); }

  /* ---------- links ---------- */
  /* the row of the cell's location on its tab (the tab's own row-selection attribute), from the Report key's scope */
  function rowSel(scope) {
    if (scope === 'sc') return '[data-fa="sc:0"]';   // the studs: one scope (the zones table)
    const mv = /^rtv\.(\d+)@(\d+)$/.exec(scope || ''); if (mv) return `a[data-rtvi="${mv[1]}"][data-rtvrow="${mv[2]}"]`;   // a legal / permit vehicle's governing row (Rating tab, 2026-11-23)
    const m = /^([a-z0-9.]+)@([a-z]*)(\d+)$/i.exec(scope || ''); if (!m) return null;
    const [, s, p, i] = m;
    return { flex: `[data-fx="${i}"]`, 'sh.pan': `[data-sh="pan:${i}"]`, 'sh.st': `[data-sh="loc:${i}"]`, 'sh.ts': `[data-sh="ts:${i}"]`, 'sh.bs': `[data-sh="bs:${i}"]`, fa: `[data-fa="fa:${i}"]`, gs17: `[data-fa="gs:${i}"]`,
      fxc2: `[data-fxc2="${i}"]`, shc2: `[data-shc2="${i}"]`, cn: `[data-cnsel="${i}"]`, cnoh: `[data-ohsel="${i}"]`, spl: `[data-spsel="${i}"]`, wd: `[data-wt="${p}:${i}"]`, rt: `[data-rt="${i}"]` }[s] || null;
  }
  const busyTab = out => { const st = [...out.querySelectorAll('.alert.stale')].some(a => !a.hidden && a.offsetParent !== null); const sp = document.querySelector('#autoMsg .spin');
    return st || !!sp || [...out.querySelectorAll('.alert')].some(a => /Calculating|Building/.test(a.textContent || '') && a.offsetParent !== null); };
  function flash(el) { if (!el) return; el.classList.remove('sum-flash'); void el.offsetWidth; el.classList.add('sum-flash'); setTimeout(() => el.classList.remove('sum-flash'), 2400); }
  /* focus(c): after the tab and girder are selected, wait for the tab to be up to date (#1260 runs it), select the cell's location
     row, open the step that works the value and bring its card into view, flashed */
  let focusN = 0;
  function focus(c) {
    const n = ++focusN, out = document.getElementById('out'), t0 = Date.now();
    const go = () => {
      if (n !== focusN) return;
      const cur = document.querySelector('#tabBar [aria-selected="true"]'); if (c.tab && cur && cur.dataset.otab !== c.tab) return;   // another tab chosen since
      if (busyTab(out) && Date.now() - t0 < 120000) { setTimeout(go, 200); return; }
      const sel = rowSel(c.scope); if (sel) { const r = out.querySelector(sel); if (r && !r.classList.contains('sel')) r.click(); }
      setTimeout(() => {
        if (n !== focusN) return;
        let el = c.step ? window.SharedSteps.reveal(out, c.step) : null;
        if (!el && c.step && /^an\./.test(c.step)) el = window.SharedSteps.reveal(out, c.step.replace(/^an\./, ''));
        const row = sel ? out.querySelector(sel) : null, card = (el || row || out.querySelector('.fx-gov, tr.gov') || out.querySelector('.sec')) ;
        const sec = card && card.closest ? card.closest('.sec') || card : card;
        if (sec) { sec.scrollIntoView({ block: el ? 'nearest' : 'start' }); flash(sec); }
        if (el) { el.scrollIntoView({ block: 'center' }); flash(el); }
        else if (row) { row.scrollIntoView({ block: 'center' }); flash(row); }
      }, 60);
    };
    setTimeout(go, 50);
  }
  /* gotoCell(gi, id, cx): the cell's tab, girder and step (cx: the caller's { P, goto } when the Summary tab has not been drawn: the left
     summary); a module not run yet is run (and its tab, selected, runs itself: #1260) */
  function gotoCell(gi, id, cx, j) {
    if (id === 'deck') { const X0 = cx || S.ctx; if (X0) X0.goto('dk', null); return; }   // DK (2026-11-23): a deck slab check (the bridge's deck): the Deck tab
    if (id === 'hyb') { const X0 = cx || S.ctx; if (X0) X0.goto('sec', null); return; }   // HYB-1 (2026-12-08): the Art. 6.10.1.3 web requirement (the bridge's grades): the Section properties tab, Hybrid girder card
    if (id === 'xc') { const X0 = cx || S.ctx, G0 = S.list[gi], q = G0 ? SM().xcapOf([G0])[0] : null; if (X0) { X0.goto('flex', gi); focus({ tab: 'flex', step: q && q.step }); } return; }   // SBEXC (2026-12-29): the exterior girder capacity card of the Flexure tab
    const X = cx || S.ctx, col = (SM().ALL || SM().COLS).find(q => q.id === id); if (!X || !col) return;
    sync(X.P); const G = S.list[gi], c0 = G && G.cells[id], bl = j != null && G && G.byLine ? G.byLine.find(q => q.j === j) : null, c = bl ? { ...bl.cells[id], ln: j } : c0;
    if (!c || c.st === 'notrun') { S.pendFocus = { gi, id }; start(X.P, { mods: [SM().modOf(id).k] }); } else S.pendFocus = null;
    X.goto(col.tab, gi, c && c.ln != null ? c.ln : (j != null ? j : undefined)); const c2 = (S.list[gi] || {}).cells; if (c2 && c2[id] && c2[id].st !== 'notrun') focus(c2[id]);
  }

  /* ---------- drawing ---------- */
  // QA2 (2026-11-09/10): a ratio that is not finite shows ∞ (infinite: Infinity), −∞ or NaN (a true NaN only), the reason in the cell's tooltip and the
  // cell a link to its tab; still counted REVIEW (report/summary.js, unchanged)
  const nfTxt = r => r === Infinity ? '∞' : r === -Infinity ? '−∞' : 'NaN';
  const NF_WHY = { '∞': 'Ratio ∞: the demand / capacity ratio is infinite (the capacity, or a factor in it such as the 6.10.1.6 flange lateral bending amplification, is zero or has no finite value for this demand). The work is on its tab (click). ',
    '−∞': 'Ratio −∞: the demand / capacity ratio is negative and has no finite value. The work is on its tab (click). ',
    'NaN': 'Ratio NaN: the demand / capacity ratio is not a number (e.g. 0 / 0, or a missing value). The work is on its tab (click). ' };
  let offCols = new Set();   // GAU: the columns of the modules off and not current (paint)
  const vTxt = (c, col) => offCols.has(col.id) ? 'OUT OF DATE' : !c || c.st === 'notrun' ? 'not run' : c.st === 'na' ? 'n/a' : col.rf ? (isFinite(c.rf) ? fmt(c.rf, 2) : '—') : (isFinite(c.r) ? fmt(c.r, 3) : nfTxt(c.r));
  const cellHtml = (G, col, k0) => { const c = G.cells[col.id] || { st: 'notrun' };
    const nn = c.st !== 'na' && c.st !== 'notrun' && !col.rf && c.r != null && !isFinite(c.r) ? NF_WHY[nfTxt(c.r)] + '(Counted as REVIEW.) ' : '';
    const off = offCols.has(col.id);   // GAU: not current for every line
    const tip = c.st === 'na' ? c.why : off ? 'Out of date: Auto-update is off for this check group, so it was not recomputed after the last input change. Click to update it now.' : c.st === 'notrun' ? 'Not run yet: click to run' : `${nn}${G.label}${lnTxt(G, c)}: ${c.check} — ${c.loc}${c.nWarn ? ` (${c.nWarn} warning item(s) on the tab)` : ''}`;
    return `<td class="s-${off ? 'off' : c.st}${k0 ? ' g0' : ''}" title="${esc(String(tip || '').replace(/\$|\{\}|[{}]|\\/g, ''))}"><a href="#" data-sumgo="${G.gi}|${col.id}${G.j != null ? '|' + G.j : ''}">${vTxt(c, col)}</a>${G.j == null && c.ln != null && G.lines && G.lines.length > 1 ? `<span class="sum-sub">G${c.ln + 1}</span>` : ''}</td>`; };
  /* ROLL (2026-11-23): the rolled shapes of a girder type (engine/rolled.js), named in the overview; '' for a plate girder */
  const rlTxt = g => { const RL = window.SBDRolled, nm = RL ? [...new Set((g.segments || []).map(s => RL.label(s)).filter(Boolean))] : []; return nm.length ? `; rolled shape ${nm.map(esc).join(', ')}${(g.segments || []).some(s => !RL.label(s)) ? ' and plate segments' : ''}` : ''; };
  function overview(P, list) {
    const M = window.SBDModel, G = M.GRADES, m = P.materials, d = P.deck, xs = P.xs || {}, U = window.SharedUnits, AN = window.SBDAnalysis;
    const sp = P.spans.lengths, cont = P.spans.continuity !== 'simple' && sp.length > 1, own = (P.ownerRules || {}).owner || 'AASHTO';
    const bays = (xs.bays || []).map(Number), same = bays.length && bays.every(b => b === bays[0]);
    const kv = (k, v) => `<tr><th class="lft">${k}</th><td class="lft">${v}</td></tr>`;
    const US = unitsOf(P), wts = list.map(Gs => { const U = US.find(q => q.gi === Gs.gi), n = Math.max(1, US.filter(q => q.gi === Gs.gi && q.j != null && M.typeLines(P, Gs.gi).includes(q.j)).length);
      return { G: Gs, n, w: U ? SM().weight(((S.parts[U.u] || {}).an || {}).an) : null }; });   // SB-2: a type's steel on each of its n lines
    const wAll = wts.every(q => q.w != null) ? wts.reduce((a, q) => a + q.w * q.n, 0) : null;
    const wk = gi => `<a href="#" class="wk" data-sumwk="${gi}" title="Worked on the Analysis tab (Σw_s ℓ, equilibrium step)">§</a>`;
    const h = `<div class="tscroll"><table class="tbl sum-ov"><tbody>
      ${kv('Spans', `${sp.map(L => U.fmt(+L, 2)).join(' + ')} = ${U.fmt(sp.reduce((a, b) => a + (+b || 0), 0), 2)} ft, ${cont ? 'continuous' : sp.length > 1 ? 'simple spans' : 'simple span'}`)}
      ${kv('Support skews', (xs.skews || []).length ? xs.skews.map(s => U.fmt(+s, 1) + '°').join(', ') : '—')}
      ${kv('Cross-section', `${xs.nb || '—'} girders at ${bays.length ? (same ? U.fmt(bays[0], 2) + ' ft' : bays.map(b => U.fmt(b, 2)).join(', ') + ' ft') : '—'}; overhangs ${U.fmt(+xs.ohL, 2)} / ${U.fmt(+xs.ohR, 2)} ft`)}
      ${kv('Plate girders designed', P.girders.map((g, gi) => { const L = M.typeLines(P, gi); return `${esc(g.label || g.id)} (${L.length > 1 ? `girder type on lines ${L.map(j => 'G' + (j + 1)).join(', ')}` : `${M.posOf(P, g)}${AN ? `, loads of G${AN.lineOf(P, g) + 1}` : ''}`}${rlTxt(g)})`; }).join(', '))}
      ${kv('Steel (A709)', `top ${esc(m.steel.top)}, bottom ${esc(m.steel.bot)}, web ${esc(m.steel.web)} (F<sub>y</sub> ${G[m.steel.top].Fy} / ${G[m.steel.bot].Fy} / ${G[m.steel.web].Fy} ksi)${(w => w && w.capped ? `; web F<sub>yw</sub> used ${U.fmt(w.Fyw, 2)} ksi (Art. 6.10.1.3: 1.20 × ${U.fmt(w.FyfMin, 0)} ksi)` : "")(M.webFyOf(P))}`)}
      ${kv('Deck', `${d.composite === false ? 'noncomposite' : 'composite'}, t<sub>s</sub> ${U.fmt(d.ts, 2)} in (total ${U.fmt(d.tdeck, 2)} in), haunch ${U.fmt(d.haunch, 2)} in, f′<sub>c</sub> ${U.fmt(m.concrete.fc, 2)} ksi`)}
      ${kv('Owner', (() => { const cn = M.clientName ? M.clientName(P) : ''; return cn ? `${esc(cn)}; load rules ${esc(own)}` : `none entered; load rules ${esc(own)}`; })())}
      ${kv('Girder steel (DC1, with detail allowance)', wts.map(q => `${esc(q.G.label)} ${q.w != null ? U.fmt(q.w, 1) + ' kip ' + wk(q.G.gi) + (q.n > 1 ? ` × ${q.n} lines` : '') : 'not run'}`).join('; ') + (wAll != null && (list.length > 1 || wts.some(q => q.n > 1)) ? `; total ${U.fmt(wAll, 1)} kip` : ''))}
    </tbody></table></div><p class="note">Girder steel: Σw<sub>s</sub>ℓ of each plate girder from its analysis (the plates × 490/144 lb/ft per in² × (1 + detail allowance)), as worked in the Analysis tab's DC1 equilibrium step (§). ${list.length > 1 ? 'The total is the sum of the plate girders listed.' : ''}${P.girders.length < (xs.nb || 0) ? ` The project has ${P.girders.length} plate girder(s) for ${xs.nb} girder lines.` : ''}</p>`;
    return h;
  }
  function figure(P, Gs) {
    const GB = window.SBDTabGfxB, GR = window.SBDGraphics, D = window.SharedDxf; if (!GB || !GR || !D || !Gs || !Gs.gov) return '';
    // SBVZB (2026-11-10): the figure in the data-viz style (ui/alonggfx.js summarySvg: static SVG, prints grey / hatched); the old drawing when that file is not loaded
    if (window.SBDAlongGfx && window.SBDVizAlong) { const sv = window.SBDAlongGfx.summarySvg({ gov: Gs.gov }, P, Gs.gi); if (sv) return sv; }
    try { const g = GB.summary({ gov: Gs.gov }, P, { gi: Gs.gi }); return GR.tightSvg ? GR.tightSvg(g.D, { i0: g.i0, i1: g.i1, bg: '#fff', title: g.title, width: '100%' }) : D.toSVG(g.D, { bg: '#fff', width: '100%' }); } catch (e) { return ''; }
  }
  /* GFXS (2026-11-09, engineer: "the Summary output tab must also show the cross-section graphic and the framing plan graphic"): the app's own
     drawing functions, called as they are (no drawing code here): the typical cross-section of the Drawings tab (engine/drawings.js
     model() + section(), as engine/sheets.js draws it on its sheet, previewed with SBDGraphics.tightSvg as the Report's figures) and the
     framing plan of the Bridge layout input tab (ui/framing.js layoutPlan(P), which also links to the Framing & bracing tab). Display only. */
  function xsSvg(P) {
    const DW = window.SBDDrawings, GR = window.SBDGraphics, X = window.SharedDxf; if (!DW || !GR || !X) return '';
    try { const G = DW.model(P); if (G.errors && G.errors.length) return `<div class="alert">${esc(G.errors.join(' '))}</div>`;
      // the drawing's scale for a figure about 10 in wide (the Drawings sheet: 30 in), so that its text reads at the figure's size; the geometry is the sheet's
      const wIn = ((G.ys[G.nb - 1] || 0) + (+G.deck.ohL || 0) + (+G.deck.ohR || 0)) * 12, D = X.drawing({ prefix: 'S-', fmt: X.fmtFtIn16, close: true, dimArrows: true });   // DIM16, LDRA: as the Drawings sheet
      DW.section(G, D, { k: DW.scaleFor(wIn * 1.3, 10) }); return GR.tightSvg(D, { bg: '#fff', width: '100%' }); }
    catch (e) { return `<div class="alert">Cross-section: ${esc(e && e.message)}</div>`; }
  }
  function gfxCard(P) {
    const xs = xsSvg(P), pl = window.SBDFramingUI && window.SBDFramingUI.layoutPlan ? window.SBDFramingUI.layoutPlan(P) : '';
    if (!xs && !pl) return '';
    return `<section class="sec" id="sum-gfx"><div class="secHead">Cross-section and framing plan</div><div class="secBody"><div class="sum-gfx">
      <figure class="sum-g1" id="sum-xs"><figcaption><b>Typical cross-section</b> — edit on the <a href="#" data-sumin="xsec">Cross-section</a> input tab; drawn on the <a href="#" data-sumtab="dwg">Drawings</a> tab (its own sheet), as there.</figcaption><div class="sum-gbox">${xs}</div></figure>
      <figure class="sum-g1" id="sum-plan"><figcaption><b>Framing plan</b> — edit on the <a href="#" data-sumin="framing">Framing &amp; bracing</a> input tab; drawn on the <a href="#" data-sumin="layout">Bridge layout</a> input tab and the <a href="#" data-sumtab="cf">${window.SBDFramingUI && window.SBDFramingUI.isDia(P) ? 'Diaphragms' : 'Cross-frames'}</a> tab, as there.</figcaption><div class="sum-gbox">${pl}</div></figure>
    </div></div></section>`;
  }
  /* SBSF (2026-11-10, engineer: "show the cross section and framing plan in full width, not side by side"): the two figures stacked at every
     width, each as wide as the card; a figure whose height at that width would pass the cap (the cross-section: about square) is drawn
     narrower, centred, its aspect kept (cap: 80 % of the window height, 360 to 760 px). Run after each paint and again on a width change
     (window resize, the splitter's 'sbd2:panelresize', and a ResizeObserver on the card for the left column's collapse; rAF-throttled). Print: full page width (CSS). Display only. */
  const GFX_CAP = () => Math.max(360, Math.min(760, 0.8 * (window.innerHeight || 900)));
  function sizeGfx(el) {
    el.querySelectorAll('.sum-gbox > svg, .sum-gbox .fp-sc > svg').forEach(s => { const vb = (s.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), bx = s.closest('.sum-gbox').clientWidth - 8;   // SKP: the framing plan in its scroll box
      if (!(vb[2] > 0 && vb[3] > 0) || !(bx > 0)) { s.style.width = ''; return; }
      const w = Math.min(bx, GFX_CAP() * vb[2] / vb[3]); s.style.width = w < bx - 1 ? Math.floor(w) + 'px' : ''; });
  }
  let gfxBound = false, gfxRaf = 0, gfxRO = null, gfxW = -1;
  function fitGfx(host) {
    const el = host.querySelector('#sum-gfx'); if (el) sizeGfx(el); gfxW = el ? el.clientWidth : -1;
    const run = () => { gfxRaf = 0; const e = S.host && S.host.isConnected && S.host.querySelector('#sum-gfx'); if (e) { gfxW = e.clientWidth; sizeGfx(e); } };
    const later = () => { if (!gfxRaf) gfxRaf = requestAnimationFrame(run); };
    // also a width change with no window event (the left check summary column collapsed or opened): ResizeObserver on the card
    if (typeof ResizeObserver === 'function') { if (!gfxRO) gfxRO = new ResizeObserver(en => { if (en.some(x => x.target.isConnected && x.target.clientWidth !== gfxW)) later(); }); gfxRO.disconnect(); if (el) gfxRO.observe(el); }
    if (gfxBound) return; gfxBound = true;
    window.addEventListener('resize', later); window.addEventListener('sbd2:panelresize', later);
  }
  function paint(host, ctx) {
    const P = ctx.P, COLS = SM().cols(P).map(c => SM().label(c, P)), LB = c => SM().label(c, P), list = P.girders.map((g, gi) => S.list[gi] || { gi, label: g.label || g.id || `G${gi + 1}`, cells: {}, warn: [], err: {} });
    const ov = SM().overall(P, list), n = ov.n, top = ov.gov, done = !todo(P).length;
    const gs = gaStale(P), gsN = gs.map(m => gaName(m, P));   // GAU: the modules with Auto-update off, not current
    offCols = new Set(gs.flatMap(m => m.cols));
    let AP = null; try { AP = window.SBDAnalysis && window.SBDAnalysis.applicability ? window.SBDAnalysis.applicability(P) : null; } catch (e) { AP = null; }   // SA4 (2026-11-19)
    const apFail = !!(AP && AP.level === 'fail');   // a FAIL of the applicability (skew > 60°, distribution factors outside their range) fails the verdict; WARNING / NOTE never
    const verdict = apFail ? 'FAIL' : !done && !n.fail && !n.review ? (gs.length ? 'NOT UPDATED' : n.pass ? 'INCOMPLETE' : '—') : ov.verdict;   // GAU: a group not current is never shown as passing
    const bcls = verdict === 'FAIL' ? 'fail' : verdict === 'PASS' ? 'pass' : verdict === 'REVIEW' ? 'review' : verdict === 'NOT UPDATED' ? 'off' : 'none';
    const gaBox = `<div class="sum-ga" id="sum-ga"><b>Auto-update after an input change:</b>${SM().MODS.map(m => `<label title="${esc(gaName(m, P))}: computed together (one module)"><input type="checkbox" data-sumga="${m.k}"${gaOn(m.k) ? ' checked' : ''}> ${esc(gaName(m, P))}</label>`).join('')}</div>`;
    const gaOff = gs.length ? `<div class="sum-off" id="sum-off" role="status"><b>Not updated (OUT OF DATE):</b> ${gs.map((m, i) => `${esc(gsN[i])} <button type="button" data-sumupd="${m.k}">Update now</button>`).join('; ')}. Auto-update is off for ${gs.length > 1 ? 'these check groups' : 'this check group'}: ${gs.length > 1 ? 'they were' : 'it was'} not recomputed after the last input change, ${gs.length > 1 ? 'their values are' : 'its values are'} not shown and ${gs.length > 1 ? 'they are' : 'it is'} not counted in the verdict${n.fail ? '' : ' (the verdict reads NOT UPDATED, not PASS)'}.</div>` : '';
    const link = (G, col, c, t) => `<a href="#" data-sumgo="${G.gi}|${col.id}">${t}</a>`;
    const govTxt = top ? `<b>Governing:</b> ${esc(LB(top.c).head)}, ${top.G.deck ? '' : 'girder '}${esc(top.G.label)}${lnTxt(top.G, top.q)}, ${txt(top.q.loc)}: ${txt(top.q.check)} — ${link(top.G, top.c, top.q, `${top.c.rf ? 'RF ' + fmt(top.q.rf, 2) : 'D/C ' + (isFinite(top.q.r) ? fmt(top.q.r, 3) : 'not a number')}`)}` : 'No check has run yet.';
    const nanTxt = ov.nan.length ? `<span class="sum-low"><b>Not evaluated</b> (ratio not finite, REVIEW): ${ov.nan.map(z => `${esc(LB(z.c).head)}, ${esc(z.G.label)} ${link(z.G, z.c, z.q, txt(z.q.loc))}: ${txt(z.q.check)} — <span title="${esc(NF_WHY[nfTxt(z.q.r)])}">ratio ${nfTxt(z.q.r)}</span>`).join('; ')}.</span>` : '';
    const low = ov.low && ov.low !== top ? `<span class="sum-low"><b>Lowest rating factor:</b> ${esc(ov.low.c.head.replace('Rating, ', ''))} ${link(ov.low.G, ov.low.c, ov.low.q, fmt(ov.low.q.rf, 2))} (${esc(ov.low.G.label)}${lnTxt(ov.low.G, ov.low.q)}, ${txt(ov.low.q.loc)}).</span>` : '';
    const AD = window.SBDAutoDesignUI && window.SBDAutoDesignUI.lastWarns ? window.SBDAutoDesignUI.lastWarns(P) : null;
    const cdTxt = (() => { const CD = window.SBDCustomDemands, ks = CD ? ['flex', 'shear', 'cn', 'fat', 'rt', 'spl', 'wt'].filter(k => CD.srcGet(P, k) === 'custom') : [];
      return ks.length ? `Custom (entered) demands where chosen on a tab: ${ks.map(k => esc(CD.SPECS[k].name)).join(', ')}; this project's analysis for the rest.` : "this project's analysis (Analysis tab) for every module."; })();
    const apB = AP && window.SBDAnalysisUI && window.SBDAnalysisUI.apBanner ? window.SBDAnalysisUI.apBanner(AP, id => `<a href="#" data-sumap="${esc(id)}">§</a>`) : '';
    let h = `<section class="sec" id="sum-verdict"><div class="secHead">Summary: overall verdict</div><div class="secBody">${apB}
      <div class="sum-verd"><span class="sum-badge ${bcls}">${verdict}</span><span class="sum-cnt"><span class="c-fail">${n.fail} FAIL</span><span class="c-review">${n.review} REVIEW</span><span class="c-pass">${n.pass} PASS</span>${n.na ? `<span class="c-na">${n.na} n/a</span>` : ''}${n.notrun ? `<span class="c-na">${n.notrun} not run</span>` : ''}</span></div>${ogFlag(P, { tab: 'worked on the <a href="#" data-sumtab="loads">Loads &amp; LLDF tab</a>, edit on the <a href="#" data-sumin="xsec">Cross-section tab</a>' })}
      <p class="sum-gov">${govTxt}${low}${nanTxt}</p>${(() => { const Ua = window.SBDModel.unassigned ? window.SBDModel.unassigned(P) : []; return Ua.length ? `<div class="alert err" id="sum-unassigned"><b>Line${Ua.length > 1 ? 's' : ''} ${Ua.map(j => 'G' + (j + 1)).join(', ')} ${Ua.length > 1 ? 'have' : 'has'} no girder type</b> and ${Ua.length > 1 ? 'are' : 'is'} not checked: the verdict covers the lines of the types only. Assign a type to every line on the <a href="#" data-sumin="gird">Girders &amp; plates</a> or <a href="#" data-sumin="xsec">Cross-section</a> input tab.</div>` : ''; })()}
      <p class="note">Counts: one per girder and column of the table below. FAIL: demand / capacity &gt; 1.0, or a rating factor RF &lt; 1.0. REVIEW: a check whose ratio is not a number, a module item with a Warning status (welds, cross-frames, deflection over the owner's preferred limit), or a live load deflection over the optional criterion of AASHTO LRFD 2.5.2.6.2 where no owner rule mandates a limit (AASHTO, CTDOT: information, not FAIL; RIDOT and MassDOT mandate theirs: FAIL). A ratio cell showing ∞ (or −∞ / NaN): that check's demand / capacity ratio has no finite value (∞: infinite, e.g. a capacity, or a factor in it such as the 6.10.1.6 amplification, that is zero or not finite for the demand; NaN: not a number, e.g. 0 / 0); it is counted as REVIEW, and its tooltip and link give the reason and the work on its tab. Demands: ${cdTxt} A hand-off file or the Example demands chosen on a tab for this page view, and the Flexure tab's "6.10.8 only" choice, are not used here (each tab's own run uses them). Every value is the module's own governing value, worked on its tab; each links there. AASHTO LRFD 10th Ed. (2024); MBE 4th Ed. (2026) for the rating.</p>
      <div class="sum-run">${S.busy ? `<span role="status" aria-live="polite"><span class="spin" aria-hidden="true"></span>${esc(S.prog)}</span>` : `<span role="status" aria-live="polite">${done ? `Up to date${S.secs != null ? ` (last run ${fmt(S.secs, 1)} s)` : ' (shown from the last run of this project state)'}.` : gs.length && !todo(P, null, true).length ? `Up to date except ${esc(gsN.join(', '))} (Auto-update off).` : 'Out of date.'}</span>`}
        <button type="button" id="sum_rerun" title="Run every module of every girder again">Re-run all</button>
        <a href="#" id="sum_rpt" title="The Report tab, every girder: the governing ratios of each girder with the work of each girder's report">Report: every girder</a></div>${gaOff}${gaBox}
      <p class="note" id="sum-ga-note">Auto-update (one box per check group, also beside each card of the left check summary; on by default, kept in this browser): with a box off, an input change does not recompute that group. Its cells and card show OUT OF DATE (no value), its output tab shows its results as out of date with Update now, and the verdict reads NOT UPDATED instead of PASS until it is updated (a FAIL or REVIEW of the groups that are current still shows). Update now, Re-run all, Run all or a click on its cell computes it for the current inputs. Groups computed together share one box: Flexure and Rating, Shear and Stiffeners, Fatigue and Studs. Deflection off does not skip the girder analysis, which every other group needs. The Report, the Drawings, Auto design and the hand-offs always compute every check from the current inputs, whatever these boxes.</p></div></section>`;
    h += waiveCard(P, list);   // OWV (2026-12-10): the owner approvals / waivers needed, right after the verdict
    h += gfxCard(P);   // GFXS: near the top, after the verdict
    if (ov.deck && window.SBDDeckUI && window.SBDDeckUI.summaryCard) h += window.SBDDeckUI.summaryCard(ov.deck, ov.deckIn);   // DK (2026-11-23): the deck slab checks of the bridge (only with the deck design on)
    if (ov.hyb) { const hq = ov.hyb, FW = window.SBDModel.webFyOf(P);   // HYB-1 (2026-12-08): the Art. 6.10.1.3 minimum web yield strength of a hybrid project, in the verdict; the web F_y used where limited
      h += `<section class="sec" id="sum-hyb"><div class="secHead">Hybrid girder: web material (AASHTO LRFD 10th Ed. Art. 6.10.1.3)</div><div class="secBody"><p><span class="sum-badge ${hq.ok ? 'pass' : 'fail'}">${hq.ok ? 'OK' : 'N.G.'}</span> ${esc(hq.check)}: ${esc(hq.loc)} — <a href="#" data-sumgo="0|hyb">Section properties tab, Hybrid girder card</a>.</p><p class="note">A requirement (pass / fail, no ratio) on the grades as specified, counted once for the bridge in the verdict ${ov.hybIn ? '(above)' : '(once a check group has run)'}: N.G. counts as FAIL.${FW && FW.capped ? ` Web yield strength used in every calculation: F<sub>yw</sub> = min(${fmt(FW.FywIn, 0)}, 1.20 × ${fmt(FW.FyfMin, 0)}) = ${fmt(FW.Fyw, 2)} ksi (Art. 6.10.1.3: not more than 120 % of the lower-strength flange where the web is stronger).` : ''}</p></div></section>`; }
    // SBEXC (2026-12-29): the exterior girder's capacity against the interior girder's (Art. 2.5.2.7.1), only where the exterior lines have their own steel
    if (ov.xcap) h += `<section class="sec" id="sum-xcap"><div class="secHead">Exterior girder capacity (AASHTO LRFD 10th Ed. Art. 2.5.2.7.1)</div><div class="secBody">${ov.xcap.map(q => `<p><span class="sum-badge ${q.st}">${q.ok ? 'OK' : 'REVIEW'}</span> ${esc(q.loc)}; smallest exterior / interior resistance <b>${q.value}</b> — <a href="#" data-sumgo="${q.gi}|xc">Flexure tab, Exterior girder capacity card</a>.</p>`).join('')}<p class="note">The exterior girder's steel in the interior girder's place (its deck width, bracing and loads) must have at least the interior girder's moment and shear resistance, unless the bridge will not be widened. Counted once for each exterior girder type in the verdict above: under 1.0 is REVIEW, not FAIL. It is a comparison of resistances, not a demand / capacity ratio.</p></div></section>`;
    // project overview
    const gF = ui => Math.min(Math.max(0, +(ui && ui.g) || 0), P.girders.length - 1), fg = figure(P, list[gF(ctx.ui)]);
    h += `<section class="sec" id="sum-project"><div class="secHead">Project overview</div><div class="secBody">${overview(P, list)}
      ${fg ? `<div class="sum-fig">${fg}</div><p class="note">Girder ${esc(list[gF(ctx.ui)].label)} (the girder selected on the Girders &amp; plates tab): plate segments, supports and the governing check of each group at its location, as the Report's summary figure.</p>` : ''}</div></section>`;
    // per-girder table
    const groups = []; COLS.forEach(c => { const g = groups[groups.length - 1]; if (g && g.grp === c.grp) g.cols.push(c); else groups.push({ grp: c.grp, cols: [c] }); });
    const first = new Set(groups.map(g => g.cols[0].id));
    h += `<section class="sec" id="sum-table"><div class="secHead">Governing D/C of each girder</div><div class="secBody">
      <div class="tscroll"><table class="tbl sum-tbl"><thead><tr><th rowspan="2" class="lft">Girder</th>${groups.map(g => g.cols.length > 1 ? `<th colspan="${g.cols.length}" class="g0">${esc(g.grp)}</th>`
        : `<th rowspan="2" class="g0" title="${esc(g.cols[0].head)}">${esc(g.grp)}${g.cols[0].what ? `<span class="sum-sub">${esc(g.cols[0].what)}</span>` : ''}</th>`).join('')}</tr>
      <tr>${COLS.filter(c => groups.find(g => g.grp === c.grp).cols.length > 1).map(c => `<th class="${first.has(c.id) ? 'g0' : ''}" title="${esc(c.head)}">${esc(c.short)}${c.what ? `<span class="sum-sub">${esc(c.what)}</span>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${list.map(G => `<tr><td class="lft"><b>${esc(G.label)}</b>${G.lines && G.lines.length > 1 ? `<span class="sum-sub">worst of ${G.lines.map(j => 'G' + (j + 1)).join(', ')}</span>` : ''}</td>${COLS.map(c => cellHtml(G, c, first.has(c.id))).join('')}</tr>`
        + (G.byLine ? G.byLine.map(q => `<tr class="sum-line"><td class="lft">&nbsp;&nbsp;on line G${q.j + 1}</td>${COLS.map(c => cellHtml({ gi: G.gi, label: `${G.label} on G${q.j + 1}`, cells: q.cells, j: q.j }, c, first.has(c.id))).join('')}</tr>`).join('') : '')).join('')}</tbody></table></div>
      <p class="note">Ratio = demand / capacity (OK ≤ 1.0); rating factors RF (OK ≥ 1.0). Each cell opens its output tab with that girder selected, at the location and step that work the value. Flexure: the governing check over every location of the Flexure tab, by limit state (Strength I GS5–GS10; Service II GS12, GS13; proportions GS1–GS4); the largest of the three is the Flexure tab's governing ratio. ${esc(window.SBDRating ? window.SBDRating.BASIS.short : '')} ${P.fatigue && P.fatigue.ev && P.fatigue.ev.on === 'yes' ? 'Fatigue includes the remaining fatigue life (FA6, MBE 4th Ed. Section 7: fatigue-prone details only, 2.2(Δf)_tension > f_DL,compression (7.2.3); (Δf)_eff = R_pR_s × the factored Fatigue II range, N_av − N_1 with the first-year and present ADTT_SL), turned on on the Fatigue &amp; studs input tab.' : 'Remaining fatigue life (MBE 4th Ed. Section 7): off (Fatigue &amp; studs input tab).'}</p></div></section>`;
    // the governing check of each column, per girder (the GirderDetail Summary's per-check table)
    h += `<section class="sec" id="sum-checks"><div class="secHead">Governing check of each column</div><div class="secBody">${list.map(G => `<details class="sum-g" data-sumg="${G.gi}"${S.open.has(G.gi) || list.length === 1 ? ' open' : ''}><summary><b>${esc(G.label)}</b></summary>
      <div class="tscroll"><table class="tbl"><thead><tr><th class="lft">Column</th><th class="lft">Check</th><th class="lft">Location</th><th>Ratio / RF</th><th>Status</th></tr></thead><tbody>
      ${COLS.map(c => { const q = G.cells[c.id] || { st: 'notrun' }; return `<tr><td class="lft">${esc(c.head)}</td><td class="lft">${q.check ? txt(q.check) : esc(q.why || (q.st === 'notrun' ? 'Not run yet.' : ''))}</td><td class="lft">${q.loc ? txt(q.loc) : ''}${lnTxt(G, q) ? `<span class="sum-sub">line${lnTxt(G, q).replace(' on', '')}</span>` : ''}</td><td class="s-${q.st}">${link(G, c, q, vTxt(q, c))}</td><td>${LBL[q.st]}</td></tr>`; }).join('')}
      </tbody></table></div></details>`).join('')}</div></section>`;
    // not run / not applicable, warnings
    const nr = []; list.forEach(G => COLS.forEach(c => { const q = G.cells[c.id]; if (q && q.st === 'na') nr.push(`<li>${esc(c.head)}, ${esc(G.label)}: ${txt(q.why || 'not applicable')}</li>`); }));
    const nrun = list.flatMap(G => COLS.filter(c => (!G.cells[c.id] || G.cells[c.id].st === 'notrun') && !offCols.has(c.id)).map(c => c.head + ', ' + G.label));   // GAU: the groups off are named in the verdict card
    const warns = []; list.forEach(G => (G.warn || []).forEach(w => warns.push(`${esc(G.label)}: ${txt(w)}`)));
    if (AD && AD.list.length) warns.push(`Auto design (last run of this page view, not applied${AD.stale ? '; the project changed since' : ''}): ${AD.list.slice(0, 5).map(q => `candidate ${q.i + 1} <b>WARNING</b> ${q.warns.map(w => `${esc(w.label)} ${fmt(w.r, 3)}`).join('; ')}`).join(' · ')}${AD.list.length > 5 ? ' …' : ''} (<a href="#" data-sumtab="ad">Auto design tab</a>).`);
    const lf = window.SBDOwners.loadFactors(P.ownerRules.owner, P.ownerRules.eta, (P.xs || {}).nb), on = [];
    if (lf.o && lf.o !== 'AASHTO') on.push(`Owner load rules ${esc(lf.o)}: η = ${fmt(lf.eta, 3)} on the maximum Strength factors (η<sub>D</sub> ${fmt(lf.eD, 2)}, η<sub>R</sub> ${fmt(lf.eR, 2)}, η<sub>I</sub> ${fmt(lf.eI, 2)}), m = ${fmt(lf.m, 2)} on HL-93 LL+IM${lf.cite.m ? ` (${esc(lf.cite.m)})` : ''}.`);
    else if (lf.eta !== 1) on.push(`Load modifier η = ${fmt(lf.eta, 3)} (η<sub>D</sub> ${fmt(lf.eD, 2)}, η<sub>R</sub> ${fmt(lf.eR, 2)}, η<sub>I</sub> ${fmt(lf.eI, 2)}; AASHTO 1.3.2).`);
    // SKOFF (2026-12-01): the C6.10.1 skew estimate switched off in Settings: a WARNING (not a check, no verdict change) where it would not be 0, else a note; '' with the setting on
    const sko = window.SBDFramingUI && window.SBDFramingUI.skewOffHtml ? window.SBDFramingUI.skewOffHtml(P, { id: 'sum-skoff', tab: 'data-sumtab' }) : '', skW = /^<div class="alert"/.test(sko);
    if (lf.h0) on.push(`Haunch taken as 0 in the composite section properties (${esc(lf.cite.h)}); its weight stays in DC1.`);
    h += `<section class="sec" id="sum-notes"><div class="secHead">Checks not run / not applicable, warnings</div><div class="secBody">
      ${nrun.length ? `<p><b>Not run yet:</b> ${esc(nrun.slice(0, 12).join('; '))}${nrun.length > 12 ? ` and ${nrun.length - 12} more` : ''}.</p>` : ''}
      <p><b>Not applicable or not calculated</b>${nr.length ? '' : ': none.'}</p>${nr.length ? `<ul class="sum-list">${nr.join('')}</ul>` : ''}
      <p class="note">Not in the Summary: Auto design (run from its input tab), the Drawings and the 3D view (no checks), Section properties and Loads &amp; LLDF (inputs to the checks: worked on their tabs).</p>
      <p><b>Warnings</b>${warns.length || skW ? '' : ': none.'}</p>${warns.length ? `<ul class="sum-list">${warns.map(w => `<li>${w}</li>`).join('')}</ul>` : ''}${sko}
      ${(() => { const dg = list.filter(G => G.depth);   // F6 (2026-11-19): informational note, never in the verdict, chips or D/C
        return dg.length ? `<p id="sum-depth"><b>Notes</b> (informational, not in the verdict): span-to-depth guidance, AASHTO LRFD 10th Ed. Art. 2.5.2.6.3, Table 2.5.2.6.3-1 (optional criteria; a structure may be shallower, e.g. where clearance limits the depth). Plates: <a href="#" data-sumin="gird">Girders &amp; plates tab</a>; worked in the Report, Summary section.</p><ul class="sum-list">${dg.map(G => { const q = G.depth, sg = q.seg; return `<li>${q.flagged ? '<b>Note: below optional AASHTO depth guidance.</b> ' : ''}${esc(q.text)} d<sub>s</sub> = D + t<sub>ft</sub> + t<sub>fb</sub> = ${fmt(sg.D, 3)} + ${fmt(sg.topT, 4)} + ${fmt(sg.botT, 4)} = ${fmt(q.ds, 3)} in (shallowest plate segment, x = ${fmt(sg.x0, 2)} to ${fmt(sg.x1, 2)} ft)${q.comp ? `; d<sub>o</sub> = d<sub>s</sub> + h<sub>h</sub> + t<sub>deck</sub> = ${fmt(q.ds, 3)} + ${fmt(q.hh, 3)} + ${fmt(q.td, 3)} = ${fmt(q.dO, 3)} in` : ''}.</li>`; }).join('')}</ul>` : ''; })()}
      ${(() => { let R = null; try { R = window.SBDOwnerGeo ? window.SBDOwnerGeo.check(P) : null; } catch (e) { R = null; }   // OGW (2026-11-30): the owner's geometry warnings, never in the verdict, chips or D/C
        return R ? `<p id="sum-ogw"><b>Owner geometry warnings</b> (${esc(R.edition)}; warnings and advisories only, not in the verdict)${R.items.length ? '' : ': none.'} Worked on the <a href="#" data-sumtab="loads">Loads &amp; LLDF tab</a> (card "Owner geometry warnings"; listed on the <a href="#" data-sumin="xsec">Cross-section tab</a>) and in the Report, Summary section. The strip under the verdict: red (pulsing) where a warning is of a rule the owner's manual states as "shall" (e.g. RIDOT BDM 9.4.1.4, deck overhang not over the least of d, S/2 and 4 ft), yellow (pulsing) for other warnings ("should", e.g. o/d over 0.6), yellow steady for advisories only.</p>${R.items.length ? `<ul class="sum-list">${R.items.map(q => `<li><b>${q.level === 'warning' ? 'Warning' : 'Advisory'}:</b> ${esc(q.text)}</li>`).join('')}</ul>` : ''}` : ''; })()}
      <p><b>Owner rules</b>${on.length ? '' : ': AASHTO, no owner modifier.'}</p>${on.length ? `<ul class="sum-list">${on.map(w => `<li>${w} <a href="#" data-sumtab="loads">Loads &amp; LLDF tab</a></li>`).join('')}</ul>` : ''}
    </div></section>`;
    host.innerHTML = h; fitGfx(host);   // SBSF
  }

  function render(host, ctx) {
    css(); S.host = host; S.ctx = ctx;
    const P = ctx.P; sync(P);
    if (!host.__sum) { host.__sum = true;   // handlers on the host (bound once; the host is the page's #out)
      host.addEventListener('click', e => {
        if (!S.ctx || !S.ctx.open()) return;
        const a = e.target.closest('[data-sumgo]'); if (a) { e.preventDefault(); const [gi, id, j] = a.dataset.sumgo.split('|'); gotoCell(+gi, id, null, j != null && j !== '' ? +j : null); return; }
        const ap = e.target.closest('[data-sumap]'); if (ap) { e.preventDefault(); S.ctx.goto('an', Math.min(+(S.ctx.ui.g || 0), S.ctx.P.girders.length - 1)); focus({ step: ap.dataset.sumap }); return; }   // SA4: the worked card on the Analysis tab
        const w = e.target.closest('[data-sumwk]'); if (w) { e.preventDefault(); S.ctx.goto('an', +w.dataset.sumwk); focus({ step: 'an.eq.DC1steel' }); return; }
        const ig = e.target.closest('[data-sumin], #sum-plan [data-itgo]'); if (ig) { e.preventDefault(); if (S.ctx.inTab) S.ctx.inTab(ig.dataset.sumin || ig.dataset.itgo); return; }   // GFXS: an input tab
        const t = e.target.closest('[data-sumtab]'); if (t) { e.preventDefault(); S.ctx.goto(t.dataset.sumtab, Math.min(+(S.ctx.ui.g || 0), S.ctx.P.girders.length - 1)); return; }
        if (e.target.id === 'sum_rerun') { start(S.ctx.P, { all: true }); return; }
        const up = e.target.closest('[data-sumupd]'); if (up) { e.preventDefault(); update(S.ctx.P, up.dataset.sumupd); return; }   // GAU: Update now
        if (e.target.id === 'sum_rpt') { e.preventDefault(); if (S.ctx.report) S.ctx.report(); return; }
      });
      host.addEventListener('change', e => { const c = e.target.closest && e.target.closest('[data-sumga]'); if (c && S.ctx && S.ctx.open()) gaSet(c.dataset.sumga, c.checked); });   // GAU
      host.addEventListener('toggle', e => { const d = e.target.closest && e.target.closest('[data-sumg]'); if (d) { if (d.open) S.open.add(+d.dataset.sumg); else S.open.delete(+d.dataset.sumg); } }, true);
    }
    paint(host, ctx);
    if (!S.busy && todo(P, null, true).length) start(P, { delay: ctx.now ? 0 : AUTO_MS, auto: true });   // GAU: the modules with Auto-update on
  }

  /* OGF (2026-12-10, engineer: "make that warnings card more visible ... flashing yellow or flashing red if it's a more serious offense"): a strip
     beside the verdict (this tab and the left check summary) when the owner geometry warnings (window.SBDOwnerGeo.check) list anything.
     Red, pulsing: a warning of a rule the owner register (engine/owners.js) marks 'shall-check' (the manual's "shall"), e.g. RIDOT 9.4.1.4 deck
     overhang over min(d, S/2, 4 ft). Yellow, pulsing: any other warning (a "should", e.g. RIDOT o/d > 0.6). Yellow, steady: advisories only.
     The left check summary shows the head and counts only (a.short). Display only: never in the verdict, counts or D/C. The pulse is slow (one cycle per 1.6 s) and off under prefers-reduced-motion. */
  function ogFlag(P, a) {
    let R = null; try { R = window.SBDOwnerGeo ? window.SBDOwnerGeo.check(P) : null; } catch (e) { R = null; }
    if (!R || !R.items || !R.items.length) return '';
    const O = window.SBDOwners, shall = q => q.level === 'warning' && !!(O && O.rule && (O.rule(R.owner, q.rule) || {}).kind === 'shall-check');
    const nS = R.items.filter(shall).length, nW = R.items.filter(q => q.level === 'warning').length - nS, nA = R.items.length - nS - nW;
    const sev = nS ? 'red' : nW ? 'yel' : 'adv', pl = (k, w) => `${k} ${w}${k > 1 ? 's' : ''}`;
    const head = sev === 'red' ? 'Owner requirement exceeded' : sev === 'yel' ? 'Owner geometry warning' : 'Owner geometry advisory';
    const cnt = [nS ? pl(nS, '"shall" requirement') + ' exceeded' : '', nW ? pl(nW, 'warning') : '', nA ? pl(nA, 'advisory').replace('advisorys', 'advisories') : ''].filter(Boolean).join(', ');
    const li = R.items.map(q => `<li class="og-${shall(q) ? 'red' : q.level === 'warning' ? 'yel' : 'adv'}"><b>${shall(q) ? 'Shall' : q.level === 'warning' ? 'Warning' : 'Advisory'}:</b> ${esc(q.text)}</li>`).join('');
    return `<div class="ogFlag og-${sev}" role="alert" data-ogsev="${sev}"><b class="ogHead"><span aria-hidden="true">⚠</span> ${head}</b> (${esc(R.owner)}; ${cnt}; not in the verdict) — ${a.tab}${a.short ? '' : `<ul>${li}</ul>`}</div>`;
  }
  /* OWV (2026-12-10, engineer: "add a feature ... indicating what waivers or approvals we need from the bridge owner ... everything where we
     don't meet the applicable bridge manual"; scope 2026-12-10: the owner geometry warnings and every check failing an owner-manual rule,
     even where AASHTO also fails). waiveRows(P, list): [{ sev ('shall' | 'fail' | 'warn'), what, where, ref, tab, gs: [girder labels] }]:
     the owner geometry warnings (bridge; 'shall' for a 'shall-check' rule, else 'warn') then the girders' items (report/summary.js
     ownerItems, the same item on several girders once, with their labels). Advisories are not listed (recommendations, not requirements). */
  function waiveRows(P, list) {
    const own = ((P.ownerRules || {}).owner) || 'AASHTO'; if (own === 'AASHTO') return null;
    const O = window.SBDOwners, rows = [];
    let R = null; try { R = window.SBDOwnerGeo ? window.SBDOwnerGeo.check(P) : null; } catch (e) { R = null; }
    if (R) R.items.filter(q => q.level === 'warning').forEach(q => { const r = O && O.rule ? O.rule(R.owner, q.rule) : null;
      rows.push({ sev: r && r.kind === 'shall-check' ? 'shall' : 'warn', what: q.text, where: 'Bridge (cross-section)', ref: r && O.cite ? O.cite(r) : R.edition, tab: 'loads', gs: [] }); });
    // OWHPS (2026-12-10, engineer: "the approval list doesn't include the high strength steel"): the owner's HPS rule (engine/owners.js hps,
    // RIDOT BDM 6.2.1: HPS 50W / 70W only with the State Bridge Engineer's written approval), a warning on the Materials tab until now, listed here too
    { const q = window.SBDModel && window.SBDModel.wsMatch ? window.SBDModel.wsMatch(P) : null; if (q) rows.push({ sev: 'warn', what: q.msg, where: 'Bridge (steel grades, coating)', ref: '', tab: 'mat', inTab: true, gs: [] }); }   // WSCHK (2026-12-16)
    { const h = O && O.hps ? O.hps(P) : null; if (h) rows.push({ sev: 'warn', what: `Materials: ${h.rule.text}. This design: ${h.parts.map(([k, g]) => `${g} (${{ top: 'top flange', bot: 'bottom flange', web: 'web' }[k]})`).join(', ')}`, where: 'Bridge (steel grades)', ref: O.cite ? O.cite(h.rule) : '', tab: 'mat', inTab: true, gs: [] }); }
    const by = new Map();
    const byLn = new Map(); list.forEach(G => (G.own || []).forEach(q => { const gl = q.ln != null ? `${G.label} on G${q.ln + 1}` : G.label; if (!byLn.has(gl)) byLn.set(gl, []); byLn.get(gl).push(q); }));
    byLn.forEach((L, gl) => SM().ownerGroup(L).forEach(q => { const k = [q.mod, q.id, q.title, q.where, q.st].join('|'), z = by.get(k);
      if (z) { if (!z.gs.includes(gl)) z.gs.push(gl); return; }
      by.set(k, { sev: q.st === 'fail' ? 'fail' : 'warn', what: `${q.mod}: ${q.id ? q.id + ' ' : ''}${q.title}`, where: q.where, ref: q.ref, tab: q.tab, gs: [gl] }); }));
    rows.push(...by.values()); return { own, rows, any: list.some(G => G.own) };
  }
  function waiveCard(P, list) {
    const V = waiveRows(P, list); if (!V) return '';
    const sevT = { shall: 'Not met ("shall")', fail: 'FAIL', warn: 'Warning' };
    const body = V.rows.length ? `<table class="tbl" id="sum-waive-tbl"><thead><tr><th>Status</th><th>Item (the requirement and this design)</th><th>Where</th><th>Manual</th></tr></thead><tbody>${V.rows.map(r => `<tr class="og-${r.sev === 'warn' ? 'yel' : 'red'}"><td><b>${sevT[r.sev]}</b></td><td>${esc(r.what)} <a href="#" ${r.inTab ? 'data-sumin' : 'data-sumtab'}="${r.tab}">§</a></td><td>${esc(r.where)}${r.gs.length ? `${r.where ? '; ' : ''}${esc(r.gs.join(', '))}` : ''}</td><td>${esc(r.ref)}</td></tr>`).join('')}</tbody></table>`
      : `<p>None${V.any ? '' : ' so far (the girder checks have not run yet: only the cross-section is listed)'}: the design meets every ${esc(V.own)} rule this tool checks.</p>`;
    return `<section class="sec" id="sum-waive"><div class="secHead">Owner approvals / waivers needed (${esc(V.own)})</div><div class="secBody">${body}
      <p class="note">Every place this design does not meet a ${esc(V.own)} manual rule the tool checks: the owner geometry warnings (Cross-section) and every check item that is FAIL or Warning under the owner's rule, even where AASHTO also fails. Each row needs a design change or the owner's waiver / approval; where the manual names who approves (e.g. the State Bridge Engineer), the row quotes it. "Not met (shall)" and FAIL: a mandatory requirement; Warning: a provision the tool reports as a warning (a "should", a preferred limit, or an item to review). The same check at several locations is one row (its first three locations and the count). Advisories are not listed. Display only: not in the verdict or the counts. Each § opens the tab that works the item; the same list per girder is in the Report, Summary section.</p></div></section>`;
  }
  window.SBDSummaryUI = { render, ogFlag, waiveRows, state, start, subscribe, focus, gotoCell, txt, rowSel, sync, pending,
    gaInit, gaSet, gaOn, gaOk: (k, P) => gaOk(k, P ? pkOf(P) : null), gaStale, gaName, update, onGa: f => { GA.subs.push(f); }, GA_KEY };   // GAU
})();
