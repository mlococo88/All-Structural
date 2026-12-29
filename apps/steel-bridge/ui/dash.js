/* apps/steel-bridge/ui/dash.js — the left check summary column (window.SBDDashUI). Classic script. Created 2026-11-09 (engineer: "Maybe
   it's a left-justified summary panel with links to the sections each card is summarizing"), as the other apps' left summary columns
   (Retaining Wall, Spread Footing, Light Pole #984/#988/#991, GirderDetail #1196). Display only: the same data as the Summary tab
   (ui/summary.js state(): report/summary.js, each module's own governing values); nothing is calculated here.

   Screens 1200 px and wider: a column at the far left of the page (left of the input panel), 240 px wide up to 1499 px, 280 px from
   1500 px; « shrinks it to a 42 px strip (the state in the per-browser UI key sbd2.dashCollapsed_v1: '1' shrunk; not in the project,
   the autosave or the export). Below 1200 px it is not shown, and nothing else changes. Not printed.
   Header: the overall verdict (n FAIL, the largest D/C) and the governing check (a link). One chip per module group (Flexure, Shear,
   Stiffeners, Fatigue, Studs, Constructibility, Cross-frames, Field splices, Welds, Deflection, Rating): its governing D/C (or RF) and
   girder, PASS / FAIL / REVIEW; ▸ opens the value of each girder (and of each column of the group). A chip opens its output tab with
   that girder selected and scrolls to and flashes the card that works the value (ui/summary.js gotoCell / focus). A module not run yet
   shows "not run"; its chip runs it (the Summary's run, through the shared analysis cache) and opens its tab, which runs itself (#1260).
   After an input change the last values stay, marked out of date, until the modules run again (the Summary tab, "Run all", a chip).
   SBAR (2026-11-24, engineer: the cards did not update after the beam depth was edited): while the column shows values out of date it
   runs them again by itself, AUTO_MS after the last input change and the last key or click on the page (so it does not start while the
   user types: the girder analysis, the first module, cannot yield inside and holds the page for its run, about 6 s on the built-in
   project, as Run all does) ("Inputs changed — updating…"): the same call as "Run all"
   (SBDSummaryUI.start(P), so the values are those of Run all), one module of one girder per timer tick as before. A new change restarts
   the wait; a run in progress stops at the next module (ui/summary.js sync: S.run). It waits while the open output tab runs itself
   (o.tabBusy(); the tab goes first, at most TAB_WAIT ms) and while a blocking input error exists. Only where the column is shown
   (1200 px and wider). The "Auto-refresh" box turns it off (per-browser UI key sbd2.dashAuto_v1: '0' off; not in the project, the
   autosave or the export); Run all stays. Auto design and the Report stay manual.

   GAU (2026-12-04, engineer's request): under each chip an "Auto-update" box (ui/summary.js GAU: one box per module; the chips a module
   computes together share it: Flexure and Rating, Shear and Stiffeners, Fatigue and Studs). Off: the auto-refresh leaves that module out;
   after an input change its chip shows OUT OF DATE (no value, not the last values) with Update now, the verdict reads NOT UPDATED instead
   of PASS (a FAIL or REVIEW of the current groups still shows) and the status line names the groups not updated. Run all runs them too.

   init(o): o = { el (the column), store (localStorage or null), getP(), ui(), goto(tab, gi), fix(i) and errUi() (SBINV: the input error links),
   tabBusy() (SBAR: the open output tab is running or about to) }; refresh() after the page draws. */
(function () {
  'use strict';
  const lnT = (G, q) => G && G.lines && G.lines.length > 1 && q && q.ln != null ? ` on G${q.ln + 1}` : '';   // SB-2 PR 2: the governing line of a girder type on several lines
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KEY = 'sbd2.dashCollapsed_v1', AKEY = 'sbd2.dashAuto_v1', AUTO_MS = 1000, TAB_WAIT = 60000;   // SBAR
  const D = { o: null, open: new Set(), coll: false, auto: true, at: null, atPk: null, act: 0 };   // act: the last key / click / input on the page (SBAR)
  const SM = () => window.SBDSummary, SU = () => window.SBDSummaryUI, fmt = (x, d) => window.SharedUnits.fmt(x, d);
  const LBL = { pass: 'PASS', fail: 'FAIL', review: 'REVIEW', na: 'n/a', notrun: 'not run' };
  const vOf = (q, c) => !q ? '—' : q.st === 'notrun' ? 'not run' : q.st === 'na' ? 'n/a' : c.rf ? (isFinite(q.rf) ? 'RF ' + fmt(q.rf, 2) : '—') : (isFinite(q.r) ? fmt(q.r, 3) : q.r === Infinity ? '∞' : q.r === -Infinity ? '−∞' : 'NaN');   // QA2: as the Summary table (∞ added; NaN only for a true NaN)
  const rd = k => { try { return D.o.store ? D.o.store.getItem(k) : null; } catch (e) { return null; } };
  const wr = (k, v) => { try { if (D.o.store) D.o.store.setItem(k, v); } catch (e) { /* not kept */ } };

  /* SBAR: the auto-refresh. kick(P, st, old): called by each draw; (re)starts the wait only for a new project state (another draw of the
     same state, e.g. a run's progress, leaves it running); go(): after the wait, the open tab first, then the same call as "Run all" */
  function kick(P, st, old) {
    if (D.atPk === st.pk && (D.at || st.busy)) return;
    clearTimeout(D.at); D.at = null; D.atPk = st.pk;
    if (!D.auto || st.busy || !old || !D.o.el.getClientRects().length || !SU().pending || !SU().pending(P)) return;
    const t0 = Date.now(), pk = st.pk;
    const go = () => {
      D.at = null; const Q = D.o.getP(); if (!D.auto || !Q || SU().state().pk !== pk) return;
      const q = AUTO_MS - (Date.now() - D.act); if (q > 0) { D.at = setTimeout(go, q); return; }   // a key or click since: the quiet starts again
      if (D.o.tabBusy && D.o.tabBusy() && Date.now() - t0 < TAB_WAIT) { D.at = setTimeout(go, 250); return; }   // the open tab's own run first
      if (window.SBDInputCheck && window.SBDInputCheck.blocked(Q)) { draw(); return; }
      SU().start(Q, { auto: true });   // as "Run all", the modules with Auto-update on (GAU)
    };
    D.at = setTimeout(go, AUTO_MS);
  }
  function setAuto(v) { D.auto = !!v; wr(AKEY, D.auto ? '1' : '0'); if (!D.auto) { clearTimeout(D.at); D.at = null; } D.atPk = null; draw(); }
  function setColl(v) { D.coll = !!v; document.body.classList.toggle('sbDashColl', D.coll); wr(KEY, D.coll ? '1' : '0'); draw(); }

  /* the list to show: this project state's results; a girder or module not run yet takes the last results, marked out of date */
  function view(P) {
    const st = SU().state(), prev = st.prev || [], COLS = SM().cols ? SM().cols(P) : SM().COLS;
    const gs = SU().gaStale ? SU().gaStale(P) : [], off = new Set(gs.flatMap(m => m.cols));   // GAU: the columns of the modules off and not current: no value, never the last values
    const list = P.girders.map((g, gi) => { const G = st.list[gi], O = prev[gi], lab = g.label || g.id || `G${gi + 1}`, cells = {}, old = {};
      COLS.forEach(c => { const q = G && G.cells[c.id]; if (off.has(c.id)) cells[c.id] = { st: 'notrun', tab: c.tab, off: true }; else if (q && q.st !== 'notrun') cells[c.id] = q; else if (O && O.cells[c.id] && O.cells[c.id].st !== 'notrun' && O.label === lab) { cells[c.id] = O.cells[c.id]; old[c.id] = true; } else cells[c.id] = { st: 'notrun', tab: c.tab }; });
      const xc = off.has('flexStr') ? null : old.flexStr ? O.xcap : G && G.xcap;   // SBEXC (2026-12-29): the exterior girder capacity goes with the Flexure group (last values while out of date; none with its Auto-update off)
      return { gi, label: lab, cells, old, lines: G ? G.lines : null, ...(xc ? { xcap: xc } : {}) }; });   // lines: SB-2 PR 2 (the governing line shown)
    return { st, list, gs };
  }
  function draw() {
    const o = D.o; if (!o || !o.el) return;
    const P = o.getP(); if (!P || !SU() || !SM()) return;
    // SBINV (2026-11-10): while a blocking input error exists (engine/inputcheck.js) the column shows the errors (links to the fields), no verdict or value
    const IE = window.SBDInputCheck && window.SBDInputCheckUI && o.errUi ? window.SBDInputCheck.collect(P).errors : [];
    if (IE.length) { o.el.innerHTML = `<div id="sbDashHead"><button type="button" id="sbDashTgl" aria-expanded="${!D.coll}" title="${D.coll ? 'Show the check summary' : 'Shrink the check summary to a strip'}">${D.coll ? '»' : '«'}</button><h2 id="sbDashTtl">Check summary</h2><span class="sdC"><span class="sdF">${IE.length} to fix</span></span></div>`
      + (D.coll ? '' : window.SBDInputCheckUI.dash(IE, o.errUi())); return; }
    SU().sync(P);
    const { st, list, gs } = view(P), ov = SM().overall(P, list), n = ov.n, anyOld = list.some(G => Object.keys(G.old).length), top = ov.top;
    kick(P, st, anyOld);   // SBAR
    const nRun = list.reduce((a, G) => a + Object.values(G.cells).filter(q => q.st !== 'notrun').length, 0);
    const cnt = `<span class="sdC">${n.fail ? `<span class="sdF">${n.fail} FAIL</span>` : ''}${n.review ? `<span class="sdW">${n.review} REVIEW</span>` : ''}${n.pass ? `<span class="sdP">${n.pass} PASS</span>` : ''}${!nRun ? '<span class="sdN">not run</span>' : ''}</span>`;
    const head = `<div id="sbDashHead"><button type="button" id="sbDashTgl" aria-expanded="${!D.coll}" title="${D.coll ? 'Show the check summary' : 'Shrink the check summary to a strip'}">${D.coll ? '»' : '«'}</button><h2 id="sbDashTtl">Check summary</h2>${cnt}</div>`;
    if (D.coll) { o.el.innerHTML = head; return; }
    const govLink = top ? `<a href="#" data-sdgo="${top.G.gi}|${top.c.id}">${esc(SM().label(top.c, P).head)}, ${esc(top.G.label)}${lnT(top.G, top.q)}: D/C ${isFinite(top.q.r) ? fmt(top.q.r, 3) : 'NaN'}</a>` : '';
    const status = st.busy ? `<div class="sdRun"><span class="spin" aria-hidden="true"></span>${esc(st.prog)}</div>`
      : D.at ? `<div class="sdRun"><span class="spin" aria-hidden="true"></span>Inputs changed — updating… <a href="#" id="sbDashRun">Run all</a></div>`   // SBAR: waiting for quiet (or for the open tab)
      : gs.length && !anyOld && !SU().pending(P) ? `<div class="sdRun" id="sbDashOff">Not updated (Auto-update off): ${gs.map(m => `${esc(SU().gaName(m, P))} <button type="button" class="sdUpd" data-sdupd="${m.k}">Update now</button>`).join(', ')}</div>`   // GAU
      : anyOld || (nRun && nRun < list.length * (SM().cols ? SM().cols(P) : SM().COLS).length) || !nRun ? `<div class="sdRun">${anyOld ? 'Inputs changed: values out of date. ' : !nRun ? 'Nothing run yet. ' : 'Some modules not run. '}<a href="#" id="sbDashRun">Run all</a></div>` : '';
    const vd = n.fail ? 'FAIL' : n.review ? 'REVIEW' : gs.length ? 'NOT UPDATED' : n.pass ? 'PASS' : '—';   // GAU: a group not updated is never shown as passing
    const verdict = `<div class="sdVerd"><b class="sd-${n.fail ? 'fail' : n.review ? 'review' : gs.length ? 'off' : n.pass ? 'pass' : 'notrun'}">${vd}</b>${top ? ` · max D/C ${isFinite(top.q.r) ? fmt(top.q.r, 3) : 'NaN'}` : ''}${anyOld ? ' <span class="sdOld">(out of date)</span>' : ''}${gs.length && (n.fail || n.review) ? ` <span class="sdOld">(${gs.length} not updated)</span>` : ''}</div>
      ${govLink ? `<div class="sdGov">Governing: ${govLink}</div>` : ''}${SU().ogFlag ? SU().ogFlag(P, { short: true, tab: 'listed on the <a href="#" data-sdtab="sum">Summary tab</a>, worked on the <a href="#" data-sdtab="loads">Loads &amp; LLDF tab</a>' }) : ''}${status}`;   // OGF (2026-12-10): the owner geometry strip (ui/summary.js ogFlag)
    const chips = SM().GROUPS.map(gp => {
      const S = SM().grpStat(list, gp), g = S.gov, rf = S.cols.every(c => c.rf), op = D.open.has(gp), old = S.all.some(z => list[z.G.gi].old[z.c.id]);
      const m = SM().modOf(S.cols[0].id), offC = gs.includes(m), on = SU().gaOn(m.k), mates = SU().gaName(m, P);   // GAU: this chip's module and its Auto-update box
      const v = offC ? 'OUT OF DATE' : g ? `${vOf(g.q, g.c)} · ${esc(g.G.label)}${lnT(g.G, g.q)}` : S.st === 'na' ? 'n/a' : 'not run';
      const go = g ? `${g.G.gi}|${g.c.id}` : `${Math.min(+(D.o.ui().g || 0), list.length - 1)}|${S.cols[0].id}`;
      const rows = S.all.map(z => `<li><a href="#" data-sdgo="${z.G.gi}|${z.c.id}" class="sd-${z.q.st}${list[z.G.gi].old[z.c.id] ? ' sdOldV' : ''}">${S.cols.length > 1 ? esc(z.c.short) + ', ' : ''}${esc(z.G.label)}${lnT(z.G, z.q)}: ${vOf(z.q, z.c)}</a></li>`).join('');
      const gaRow = `<div class="sdGaRow"><label class="sdGa" title="Recompute ${esc(mates)} after each input change${mates.includes(' and ') ? ' (computed together: one box)' : ''}"><input type="checkbox" data-sdga="${m.k}"${on ? ' checked' : ''}> Auto-update</label>${offC ? `<button type="button" class="sdUpd" data-sdupd="${m.k}">Update now</button>` : ''}</div>`;
      return `<div class="sdChip sd-${offC ? 'off' : S.st}${old ? ' sdOldC' : ''}${offC ? ' sdOffC' : ''}" data-sdgrp="${esc(gp)}"><button type="button" class="sdX" data-sdx="${esc(gp)}" aria-expanded="${op}" title="${op ? 'Hide' : 'Show'} each girder">${op ? '▾' : '▸'}</button><a href="#" class="sdMain" data-sdgo="${go}" title="${esc(offC ? `Out of date: Auto-update is off for ${mates}; click to update it and open its tab` : g ? `${SM().label(g.c, P).head}, ${g.G.label}: ${String(g.q.check || '').replace(/\$|\{\}|[{}]|\\/g, '')} (${String(g.q.loc || '').replace(/\$|[{}]/g, '')})` : S.st === 'na' ? 'Not applicable' : 'Not run yet: click to run it and open its tab')}">
        <span class="sdName">${esc(SM().grpLabel ? SM().grpLabel(gp, P) : gp)}</span><span class="sdVal">${v}</span><span class="sdSt">${offC || S.st === 'notrun' ? '' : LBL[S.st]}${rf && g ? '' : ''}</span></a>${op && !offC ? `<ul class="sdList">${rows}</ul>` : ''}${gaRow}</div>`;
    }).join('')
      // DK (2026-11-23): the deck slab checks of the bridge, a chip only where the project has the deck design on (report/summary.js deckOf)
      + (ov.deck ? (() => { const d = ov.deck, g = d.gov; return `<div class="sdChip sd-${d.st}" data-sdgrp="Deck"><span class="sdX"></span><a href="#" class="sdMain" data-sdgo="0|deck" title="${esc(`${g.check} (${g.loc})`)}">
        <span class="sdName">Deck slab</span><span class="sdVal">${g.r != null && isFinite(g.r) ? fmt(g.r, 3) : '—'} · bridge</span><span class="sdSt">${LBL[d.st] || ''}</span></a></div>`; })() : '')
      // HYB-1 (2026-12-08): the Art. 6.10.1.3 minimum web yield strength of a hybrid project (report/summary.js hybCell), a chip only for such a project
      + (ov.hyb ? (() => { const h = ov.hyb; return `<div class="sdChip sd-${h.st}" data-sdgrp="Hybrid"><span class="sdX"></span><a href="#" class="sdMain" data-sdgo="0|hyb" title="${esc(`${h.check} (${h.loc})`)}">
        <span class="sdName">Hybrid web (6.10.1.3)</span><span class="sdVal">${h.ok ? 'OK' : 'N.G.'} · bridge</span><span class="sdSt">${LBL[h.st] || ''}</span></a></div>`; })() : '')
      // SBEXC (2026-12-29): the exterior girder capacity, Art. 2.5.2.7.1 (report/summary.js xcapOf), a chip only where the exterior lines have their own steel
      + (ov.xcap || []).map(q => `<div class="sdChip sd-${q.st}${list[q.gi].old.flexStr ? ' sdOldC' : ''}" data-sdgrp="Exterior"><span class="sdX"></span><a href="#" class="sdMain" data-sdgo="${q.gi}|xc" title="${esc(`${q.check} (${q.loc})`)}">
        <span class="sdName">Ext. ≥ int. capacity</span><span class="sdVal">${q.value}${isFinite(+q.value) ? (+q.value < 1 ? ' < 1.0' : ' ≥ 1.0') : ''} · ${esc(q.label)}</span><span class="sdSt">${LBL[q.st] || ''}</span></a></div>`).join('');
    o.el.innerHTML = head + verdict + `<div id="sbDash">${chips}</div><p class="sdNote">Each chip: the governing value over every girder (ratio = demand / capacity, OK ≤ 1.0; RF OK ≥ 1.0), as on the <a href="#" data-sdtab="sum">Summary tab</a>. Click: its tab, girder and the card that works it.${window.SBDRating && window.SBDRating.BASIS ? ' ' + esc(window.SBDRating.BASIS.short) : ''}${P.fatigue && P.fatigue.ev && P.fatigue.ev.on === 'yes' ? ' Fatigue includes the remaining fatigue life (FA6, MBE 4th Ed. Section 7; fatigue-prone details only, 7.2.3).' : ''}</p>`
      + `<label class="sdAuto"><input type="checkbox" id="sbDashAuto"${D.auto ? ' checked' : ''}> Auto-refresh after an input change</label>`   // SBAR
      + `<p class="sdNote" id="sbDashGaNote">Auto-update (each card, on by default, kept in this browser): off, an input change does not recompute that check group; its card and tab show OUT OF DATE with Update now and the verdict reads NOT UPDATED, not PASS. Run all also updates it. The Report, Drawings, Auto design and hand-offs always compute every check fresh. Deflection off does not skip the girder analysis, which the other checks need. <a href="#" data-sdtab="sum">Summary tab</a>.</p>`;   // GAU
  }
  function init(o) {
    D.o = o; if (SU().gaInit) SU().gaInit(o.store);   // GAU: the Auto-update boxes (per browser)
    const el = o.el; if (!el) return;
    D.coll = rd(KEY) === '1'; document.body.classList.toggle('sbDashColl', D.coll); D.auto = rd(AKEY) !== '0';   // SBAR: on unless turned off
    el.addEventListener('click', e => {
      const t = e.target.closest('button, a'); if (!t) return;
      if (t.id === 'sbDashTgl') { setColl(!D.coll); return; }
      e.preventDefault();
      if (t.dataset.icgo != null) { if (o.fix) o.fix(+t.dataset.icgo); return; }   // SBINV: an input error's link
      if (t.dataset.sdx) { const k = t.dataset.sdx; if (D.open.has(k)) D.open.delete(k); else D.open.add(k); draw(); return; }
      if (t.dataset.sdupd) { SU().update(o.getP(), t.dataset.sdupd); return; }   // GAU: Update now (this module, this project state)
      if (t.id === 'sbDashRun') { clearTimeout(D.at); D.at = null; SU().start(o.getP()); return; }   // SBAR: a wait for the auto-refresh is replaced by this run
      if (t.dataset.sdtab) { o.goto(t.dataset.sdtab, null); return; }
      if (t.dataset.sdgo) { const [gi, id] = t.dataset.sdgo.split('|'); SU().gotoCell(+gi, id, { P: o.getP(), goto: o.goto }); }
    });
    el.addEventListener('change', e => { if (e.target.id === 'sbDashAuto') setAuto(e.target.checked); else if (e.target.dataset && e.target.dataset.sdga) { D.atPk = null; SU().gaSet(e.target.dataset.sdga, e.target.checked); } });   // SBAR; GAU (a box on again: its module runs with the auto-refresh)
    ['keydown', 'input', 'pointerdown'].forEach(t => document.addEventListener(t, () => { D.act = Date.now(); }, { capture: true, passive: true }));   // SBAR: the quiet before an auto-refresh
    SU().subscribe(() => draw());
    draw();
  }
  window.SBDDashUI = { init, refresh: draw, KEY, AKEY, AUTO_MS };
})();
