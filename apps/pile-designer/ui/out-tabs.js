/* apps/pile-designer/ui/out-tabs.js — the output tabs, Nomenclature tab, pop-out windows, folding of long notes. */
/* ============================================================
   OUTPUT TABS (UI only, 2026-10-10)
   ------------------------------------------------------------
   The output column is split into tabs. Every module stays rendered (the
   tab dots, the report badges and the scroll targets read them); the
   blocks of the other tabs are hidden with CSS, as the input rail does.
   Anything that jumps to a module (check summary, summary rows, "apply
   to Module 02") selects its tab first (showOutTabOf). The active tab is
   remembered per browser in micropile_lrfd_outTab_v1 (not project data).
============================================================ */
const OUT_TAB_KEY = "micropile_lrfd_outTab_v1";
const OUT_TABS = [["summary", "Summary"], ["geom", "Geometry & limits"], ["geo", "Geotechnical"], ["simp", "Simplified Method"], ["tier2", "Tier 2"], ["lat", "Lateral (p-y)"], ["latgfx", "Lateral graphs"], ["struct", "Structural"], ["cap", "Cap & connection"], ["test", "Load test"], ["group", "Group"], ["report", "Report"], ["nomen", "Nomenclature"]];   // PDRP: Report output tab
function outTabFor(el, pileType) {
  const fx = el.getAttribute("data-otab-fixed"); if (fx) return fx;
  const idx = el.getAttribute("data-module"); if (!idx) return null; // pile-type card, footer: always shown
  if (idx === "G") return "geom";
  if (pileType === "iab") return idx === "12" ? "tier2" : idx === "13" ? "geo" : "simp";   // PDA-IAB: Module 13 on the Geotechnical tab
  if (idx === "01") return "geo";
  if (idx === "09") return pileType === "hpile" ? "struct" : "geo";
  if (idx === "02") return "lat";
  if (idx === "06") return "cap";
  if (idx === "07") return pileType === "hpile" ? "struct" : "cap";
  if (idx === "08") return "test";
  if (idx === "11") return "group";
  return "struct"; // 03, 04, 05, 05b, 10
}
function readOutTab() { try { return window.localStorage.getItem(OUT_TAB_KEY) || "summary"; } catch (e) { return "summary"; } }
/* PDSB: a jump to a module or a figure card: the view of its tab changes when the present one hides it */
function pdSubReveal(sec, t) {
  const v = PDSUB.want[t], card = sec.classList.contains("pd-gfx-card"), need = card ? "gfx" : "steps";
  if (v !== "all" && v !== need && (PDSUB.tab !== t || sec.closest(".main-col").querySelector('[data-otab="' + t + '"].pd-gfx-card, [data-otab="' + t + '"].pd-res-card, [data-otab="' + t + '"][data-gfxm], [data-otab="' + t + '"][data-resm]'))) pdSubSet(t, need);   // PDNM: from another tab, the results card of tab t is not on the page yet
}
function showOutTabOf(sec) {
  const t = sec && sec.getAttribute("data-otab"), main = sec && sec.closest(".main-col");
  if (!t || !main) return;
  pdSubReveal(sec, t);   // PDSB
  if (window.__pdSetOutTab) window.__pdSetOutTab(t);
  if (main.getAttribute("data-otab-active") !== t) main.setAttribute("data-otab-active", t);
}
/* PDNM (2026-12-31, as the Nomenclature tab of Steel Bridge Design; shared/nomen.js): the symbols of the Report's worked steps, by module, and
   the inputs that enter them. The values are the steps' own and the entered inputs: nothing is calculated here. */
const pdPhiIn = (I, r, k) => r.phiUsed && r.phiUsed[k] != null ? r.phiUsed[k] : I[k];   // the factor in use (1.00 or 0.80 for an Extreme Event case)
function pdNomInputs(I, r) {
  const G = (tab, rows) => [{ id: "in-" + tab, title: "Entered on the " + tab + " tab", go: null, rows: rows.filter(x => x[2] != null && x[2] !== "" && !(typeof x[2] === "number" && isNaN(x[2]))).map(([sym, label, value, unit, d]) => ({ sym, uses: [{ label, value, unit: unit || "", d: d == null ? 2 : d, ref: "", where: "" }] })) }];
  const ph = (sym, label, k) => [sym, "Resistance factor: " + label, pdPhiIn(I, r, k)];
  const load = [["STL", "Axial load per pile, active load case (strength)", I.STL, "kip", 1], ["SVL", "Axial load per pile (service)", I.SVL, "kip", 1], ["P_{lat}", "Lateral load at the pile head, active load case", I.Plat, "kip", 1], ["T_{u}", "Factored uplift demand per pile", r.tension ? r.tension.Tu : I.Tu, "kip", 1]];
  if (I.pileType === "iab") return G("Abutment", [["DL", "Dead load per pile", I.iabDL, "kip", 1], ["LL", "Live load per pile", I.iabLL, "kip", 1], ["DW", "Wearing surface and utilities per pile", I.iabDW, "kip", 1],
    ["\\gamma_{DC}", "Load factor, dead load", I.iabGammaDC], ["\\gamma_{DW}", "Load factor, wearing surface and utilities", I.iabGammaDW], ["\\gamma_{LL}", "Load factor, live load", I.iabGammaLL], ["\\eta", "Load modifier (1.3.2)", I.iabEta],
    ["L", "Total bridge length", I.iabBridgeLength, "ft", 1], ...(I.iabTier2 ? [["\\Delta T", "Uniform temperature range", I.iabTempRange, "\u00b0F", 0]] : [])]);
  if (I.pileType === "hpile") { const w = I.hpCorrOn ? " (before section loss)" : "";
    return G("Loads & group", load).concat(G("Pile", [["d", "H-pile depth" + w, I.hpD, "in", 3], ["b_{f}", "Flange width" + w, I.hpBf, "in", 3], ["t_{f}", "Flange thickness" + w, I.hpTf, "in", 3], ["t_{w}", "Web thickness" + w, I.hpTw, "in", 3],
      ["F_{y}", "Steel yield strength", I.hpFy, "ksi", 0], ["F_{u}", "Steel tensile strength", I.hpFu, "ksi", 0], ["E", "Modulus of elasticity of steel", I.E, "ksi", 0], ...(I.hpDR > 0 ? [["DR", "Drag load per pile", r.hpile && r.hpile.DR != null ? r.hpile.DR : I.hpDR, "kip", 1]] : []),
      ph("\\phi_{c}", "axial compression", "hpPhiC"), ph("\\phi_{c,comb}", "axial term of combined axial load and flexure", "hpPhiCcomb"), ph("\\phi_{f}", "flexure", "hpPhiF"), ph("\\phi_{v}", "shear", "hpPhiV"), ph("\\phi_{ty}", "tension, yield", "hpPhiTy"), ph("\\phi_{tu}", "tension, fracture", "hpPhiTu"),
      ph("\\phi_{up}", "uplift, side resistance", "hpPhiUp")])); }
  return G("Loads & group", load).concat(G("Pile", [["OD", "Casing outside diameter", I.OD, "in", 3], ["t", "Casing wall thickness", I.tc, "in", 3], ["A_{b}", "Reinforcing bar area", I.Ab, "in^{2}", 2], ["f_{yb}", "Bar yield strength", I.fyb, "ksi", 0], ["f_{yc}", "Casing yield strength", I.fyc, "ksi", 0],
    ["f^{\\prime}_{c,grout}", "Grout compressive strength", I.fcGrout, "psi", 0], ["f^{\\prime}_{c,cap}", "Cap concrete compressive strength", I.fc, "psi", 0], ["E", "Modulus of elasticity of steel", I.E, "ksi", 0]]),
    G("\u03c6", [ph("\\phi_{geo}", "grout-to-ground bond", "phiGeo"), ph("\\phi_{cc}", "compression, cased length", "phiCC"), ph("\\phi_{cu}", "compression, uncased length", "phiCU"), ph("\\phi_{f}", "flexure of the casing", "phiF"), ph("\\phi_{c}", "axial compression of the casing (combined, buckling)", "phiC"),
      ph("\\phi_{b}", "bearing on the cap concrete", "phiB"), ph("\\phi_{v}", "punching shear of the cap", "phiVpunch"), ph("\\phi_{t}", "tension", "phiT"), ph("\\phi_{up}", "uplift, grout-to-ground bond", "phiUp")]));
}
function PdNomenTab({ I, r, pyRes, pcr }) {
  const e = React.createElement, tab = React.useSyncExternalStore(pdSubSub, () => PDSUB.tab), host = React.useRef(null);
  React.useEffect(() => {
    if (tab !== "nomen" || !host.current) return;
    if (!window.SharedNomen || !window.SharedSteps) { host.current.textContent = "shared/nomen.js or shared/steps.js is not loaded: keep the shared folder next to this file."; return; }
    let M; try { M = pdrSym(pdrModel(I, r, pyRes, pcr, {}).model); } catch (x) { console.error(x); host.current.textContent = "The list could not be built: " + (x && x.message); return; }
    const group = (sc, sub) => {   // the module named in the subsection's title, when it is on the page; else the output tab
      const m = /\(Module (\d+)([a-z]?)[A-Z]?\)/.exec(sub.title) || [], id = m[1] && [m[1] + m[2], m[1], m[1] + "a"].find(x => document.getElementById("module-" + x));
      const g = /\(Module G\)/.test(sub.title) ? "G" : id;
      return { id: sub.title, title: sub.title.replace(/ \(Modules? [^)]*\)/, m[1] || g ? "" : "$&"), go: g ? { mod: "module-" + g } : { tab: sc.grp }, goText: g ? "Module " + g : (OUT_TABS.find(x => x[0] === sc.grp) || [0, sc.title])[1] + " tab" }; };
    const groups = pdNomInputs(I, r).concat(SharedNomen.collect(M, { group, keep: ["KL/r", "KL_{c}/r", "D/t"] })).filter(g => g.rows.length);
    SharedNomen.render(host.current, { groups, goto: g => { if (g.mod) pdGotoModule(g.mod); else if (window.__pdSetOutTab) window.__pdSetOutTab(g.tab); },
      note: "The symbols of this pile's calculation, by module: what each one means there, its value for the " + (I.pileType === "iab" ? "project" : "active load case") + ", its unit and the article the step cites. The same letter can mean another quantity in another module. A comparison or a demand / capacity ratio is a check, not a symbol, and is not listed." });
  }, [tab, I, r, pyRes, pcr]);
  return e("div", { id: "pd-nomen", "data-otab-fixed": "nomen", style: { order: 999 }, className: "module-card no-print bg-white border border-slate-200 rounded-md" },
    e("div", { className: "pd-gfx-head" }, e("div", { className: "flex-1 min-w-0" }, e("div", { className: "pd-gfx-title" }, "Nomenclature"))), e("div", { ref: host, className: "pd-gfx-body" }));
}
/* PDPOP (2026-12-31, engineer 2026-12-10: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens
   it in a results-only window (?popout=<tab>), which writes nothing to storage and reloads when the main window saves a changed input. */
let PD_POP_ON = false;
function pdPopInit(bar) {
  if (PD_POP_ON || !bar || !window.SharedPopout || !SharedPopout.tabs) return; PD_POP_ON = true;
  SharedPopout.tabs({ bar, tab: "button.out-tab", key: t => t.id.replace(/^otab-/, "") });
  SharedPopout.init({ tool: "Pile Designer", keys: [STORAGE_KEY, LPILE_STORAGE_KEY, PYD_KEY, PD_REVIEW_KEY], hide: ".pd-hdr, aside.input-rail, #pdDashCol, .pd-split, .pd-notes, .pd-foot",
    banner: { before: document.querySelector(".pdsp-grid") }, scroll: ".main-col" });
}
/* PDPOP: the critical buckling load P_cr and "Run all cases" are run with a button and are not saved, so a pop-out window cannot read them:
   the main window gives them to its pop-out windows (BroadcastChannel, this browser only), and a window takes them only for its own inputs. */
function usePdPopRuns(I, pcr, caseRes, setPcr, setCaseRes) {
  const ch = React.useRef(null), hear = React.useRef(null), late = React.useRef(0), SP = window.SharedPopout, on = !!(SP && SP.init && window.BroadcastChannel);
  const key = React.useMemo(() => on ? JSON.stringify(Object.keys(I).sort().map(k => [k, I[k]])) : "", [I]);
  const done = x => x && !x.busy ? x : null;
  const give = () => { if (ch.current) try { ch.current.postMessage({ key, pcr: done(pcr), caseRes: done(caseRes) }); } catch (e) { /* a value that cannot be sent: the window shows its own Run button */ } };
  hear.current = d => {
    if (!d) return;
    if (!SP.active) { if (d.ask) give(); return; }
    if (d.ask || d.key !== key) return;
    setPcr(d.pcr); clearTimeout(late.current); late.current = setTimeout(() => setCaseRes(d.caseRes), 60);   // after the effect that clears the case table when P_cr changes
  };
  React.useEffect(() => {
    if (!on) return; const c = new BroadcastChannel("pileDesigner.popRuns.v1"); ch.current = c; c.onmessage = e => hear.current(e.data);
    if (SP.active) c.postMessage({ ask: true }); return () => { ch.current = null; c.close(); };
  }, []);
  React.useEffect(() => { if (on && !SP.active) give(); }, [key, pcr, caseRes]);
}
function OutTabs({ pileType, I, r }) {
  const [tab, setTab] = React.useState(readOutTab);
  const [present, setPresent] = React.useState([]);
  const [ng, setNg] = React.useState({});
  const [subs, setSubs] = React.useState("");   // PDSB: "views offered|view shown" of the tab shown
  React.useSyncExternalStore(pdSubSub, () => PDSUB.want);
  const ref = React.useRef(null), refS = React.useRef(null);
  const choose = React.useCallback(t => {
    const main = ref.current && ref.current.parentElement, sc = pdPanelOf(main);
    if (sc && main.getAttribute("data-otab-active") !== t) sc.scrollTop = 0;   // PDLY: another tab opens at its top
    setTab(t); try { window.localStorage.setItem(OUT_TAB_KEY, t); } catch (e) {} }, []);
  React.useEffect(() => { window.__pdSetOutTab = choose; return () => { if (window.__pdSetOutTab === choose) window.__pdSetOutTab = null; }; }, [choose]);
  React.useLayoutEffect(() => {
    const strip = ref.current, main = strip && strip.parentElement; if (!main) return;
    const has = {}, bad = {};
    [...main.children].forEach(c => {
      if (c === strip) return;
      const t = outTabFor(c, pileType);
      if (t) { if (c.getAttribute("data-otab") !== t) c.setAttribute("data-otab", t); has[t] = true; if (c.getAttribute("data-status") === "ng") bad[t] = true; }
      else if (c.hasAttribute("data-otab")) c.removeAttribute("data-otab");
    });
    const ids = OUT_TABS.map(x => x[0]).filter(id => has[id]);
    const now = ids.indexOf(tab) >= 0 ? tab : (ids[0] || "summary");
    if (main.getAttribute("data-otab-active") !== now) main.setAttribute("data-otab-active", now);
    const k1 = ids.join("|"), k2 = JSON.stringify(bad);
    setPresent(p => p.join("|") === k1 ? p : ids);
    setNg(p => JSON.stringify(p) === k2 ? p : bad);
    // PDSB: the parts of the tab shown, and the view
    const on = [...main.children].filter(c => c.getAttribute("data-otab") === now), mods = {}, avail = [];
    const stat = on.filter(c => c.hasAttribute("data-module") && /^(ok|ng)$/.test(c.getAttribute("data-status") || "")).map(c => ({ m: c.getAttribute("data-module"), ok: c.getAttribute("data-status") === "ok", title: c.getAttribute("data-title") || "", code: (c.getAttribute("data-code") || "").split(" \u00b7 ")[0] }));
    [...main.children].forEach(c => { const m = c.getAttribute("data-module"); if (m) mods[m] = c.getAttribute("data-otab"); });
    if (now !== "summary" && now !== "latgfx" && now !== "report" && now !== "nomen") {
      if (on.some(c => c.hasAttribute("data-resm")) || (on.some(c => c.hasAttribute("data-module")) && pdResRows(I, r, now, stat).length)) avail.push("res");
      if (on.some(c => c.classList.contains("pd-gfx-card") || c.hasAttribute("data-gfxm"))) avail.push("gfx");
      if (on.some(c => c.hasAttribute("data-module"))) avail.push("steps");
    }
    const want = PDSUB.want[now], view = avail.length < 2 ? "" : want === "all" || avail.indexOf(want) >= 0 ? want : avail[0];
    if ((main.getAttribute("data-sub-active") || "") !== view) main.setAttribute("data-sub-active", view);
    const key = JSON.stringify([now, view, mods, stat]);
    if (PDSUB.key !== key) {
      const moved = PDSUB.tab !== now || PDSUB.view !== view;
      PDSUB.tab = now; PDSUB.view = view; PDSUB.mods = mods; PDSUB.stat = stat; PDSUB.key = key; pdSubCall();
      if (moved && PDSUB.raf) cancelAnimationFrame(PDSUB.raf); if (moved) PDSUB.raf = requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));   // a chart drawn while hidden takes its width now
    }
    const k3 = (avail.length < 2 ? "" : avail.join(",")) + "|" + view; setSubs(p => p === k3 ? p : k3);
  });
  /* PDPOP: the arrow beside each tab, or (in a pop-out window) this window's own tab; once, when the tabs are known */
  const nTabs = present.length;
  React.useEffect(() => { if (nTabs) pdPopInit(ref.current); }, [nTabs > 0]);
  const [offered, view] = [subs.split("|")[0], subs.split("|")[1] || ""];
  /* a view chosen: the panel at its top; Worked steps with every module closed opens the first one */
  const pickSub = v => {
    const main = ref.current && ref.current.parentElement; pdSubSet(tab, v); const sc = pdPanelOf(main); if (sc) sc.scrollTop = 0;
    if (v === "steps" && main) setTimeout(() => { const t = [...main.querySelectorAll('section[data-module][data-otab="' + PDSUB.tab + '"] > .module-toggle')]; if (t.length && !t.some(b => b.getAttribute("aria-expanded") === "true")) t[0].click(); }, 40);
  };
  React.useEffect(() => { window.__pdSetOutSub = v => pdSubSet(PDSUB.tab, v); return () => { window.__pdSetOutSub = null; }; }, []);   // tests and the figure links
  React.useEffect(() => {
    const el = ref.current; if (!el) return;
    const root = document.documentElement.style, bar = refS.current;   // PDSB: --ot-t the tabs, --ot-h the tabs and the row of views under them
    const apply = () => { const h = Math.ceil(el.getBoundingClientRect().height), b = bar ? Math.ceil(bar.getBoundingClientRect().height) : 0; root.setProperty("--ot-t", h + "px"); root.setProperty("--ot-h", (h + b) + "px"); };
    apply();
    if (!("ResizeObserver" in window)) return;
    const ro = new ResizeObserver(apply); ro.observe(el); if (bar) ro.observe(bar); return () => ro.disconnect();
  }, []);
  const cur = present.indexOf(tab) >= 0 ? tab : (present[0] || "summary");
  const pick = (id, focus) => {
    choose(id);
    const main = ref.current && ref.current.parentElement;
    // narrow screens (the page scrolls): if it is scrolled past the top of the tabs, bring the new tab's top into view
    if (main && !pdPanelOf(main)) { const y = main.getBoundingClientRect().top + window.scrollY; if (window.scrollY > y) window.scrollTo({ top: y, behavior: "auto" }); }
    if (focus) setTimeout(() => { const b = document.getElementById("otab-" + id); if (b) b.focus(); }, 0);
  };
  const onKey = (e, i) => {
    let j = null;
    if (e.key === "ArrowRight") j = (i + 1) % present.length;
    else if (e.key === "ArrowLeft") j = (i - 1 + present.length) % present.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = present.length - 1;
    if (j == null) return;
    e.preventDefault(); pick(present[j], true);
  };
  const label = id => (OUT_TABS.find(x => x[0] === id) || [id, id])[1];
  const tools = cur === "summary" || cur === "report" || cur === "latgfx" || cur === "nomen" ? null : React.createElement("span", { className: "out-tools" },
    React.createElement("button", { type: "button", onClick: () => pdSetAllModules(true), title: "Open every module on this tab" }, "Expand all"),
    React.createElement("button", { type: "button", onClick: () => pdSetAllModules(false), title: "Close every module on this tab" }, "Collapse all"));
  return React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", { ref: ref, className: "out-tabs no-print", role: "tablist", "aria-label": "Output sections" },
    present.map((id, i) => /*#__PURE__*/React.createElement("button", {
      key: id, id: "otab-" + id, type: "button", role: "tab", className: "out-tab",
      "aria-selected": cur === id ? "true" : "false", tabIndex: cur === id ? 0 : -1,
      title: ng[id] ? "A check on this tab is not satisfied" : undefined,
      onClick: () => pick(id), onKeyDown: e => onKey(e, i)
    }, label(id), ng[id] ? /*#__PURE__*/React.createElement("span", { className: "out-tab-dot", "aria-label": "(not satisfied)" }) : null))),
    // PDSB: the views of the tab shown
    React.createElement("div", { ref: refS, className: "out-subs no-print" + (offered || tools ? "" : " is-none"), role: "group", "aria-label": "Parts of this tab" },
      offered ? PD_SUBS.filter(x => x[0] === "all" || offered.split(",").indexOf(x[0]) >= 0).map(([v, lb]) => React.createElement("button", { key: v, type: "button", className: "out-sub", "aria-pressed": view === v ? "true" : "false", onClick: () => pickSub(v) }, lb)) : null,
      !offered || view === "steps" || view === "all" ? tools : null));
}
/* PDSB: the checks of the output tab shown, in one table: the rows of the Report's Summary of results that are worked on this tab, then the
   checks of the tab with no row there that are not satisfied. Each links to its worked steps. Nothing is calculated here. */
function pdResRows(I, r, tab, stat) {
  const tabOf = m => outTabFor({ getAttribute: a => a === "data-module" ? m : null }, I.pileType), ord = m => MODULE_ORDER[m] != null ? MODULE_ORDER[m] : 500;
  const short = n => n.replace(/^Code limit \u2014 /, "").replace(/^./, c => c.toUpperCase()), val = (v, u, d) => fmt(v, d) + (u ? " " + u : "");
  const rows = pdSumRows(I, r).map(w => ({ w, m: checkNoFor(w[0], I.pileType) })).filter(x => tabOf(x.m) === tab).map(({ w, m }) => {
    const [name, cap, unit, dem, pass, ref] = w, dc = name.includes("D/C"), no = /eligibility|stability|geometry consistency/i.test(name);
    return { m, name: short(name), dem: no ? "\u2014" : val(dem, unit, dc ? 3 : 2), cap: no ? "\u2014" : val(cap, unit, dc ? 2 : 1), res: rptResText(w, I, r).replace(/^D\/C = /, ""), pass, ref };
  });
  const ngMods = new Set(rows.filter(x => !x.pass).map(x => x.m));
  pdOtherNG(r, I, []).forEach(x => { const m = x.to ? x.to.replace("module-", "") : ""; if (m && tabOf(m) === tab && !ngMods.has(m)) rows.push({ m, name: x.label, dem: "\u2014", cap: "\u2014", res: x.txt, pass: false, ref: x.code || "\u2014" }); });
  const has = new Set(rows.map(x => x.m));   // a module with a status and no row of its own (H-pile detailing, load tests): its title and status
  (stat || []).forEach(x => { if (!has.has(x.m) && !(x.m === "11" && !r.group.enable)) rows.push({ m: x.m, name: x.title, dem: "\u2014", cap: "\u2014", res: x.m === "05b" && !r.cfst.qualifies ? "does not qualify" : "\u2014", pass: x.ok, ref: x.code || "\u2014" }); });
  return rows.sort((a, b) => ord(a.m) - ord(b.m));
}
function PdResCard({ I, r }) {
  const e = React.createElement, key = React.useSyncExternalStore(pdSubSub, () => PDSUB.key), tab = PDSUB.tab;
  if (!key || !tab || tab === "summary" || tab === "latgfx" || tab === "report" || tab === "nomen") return null;
  const rows = pdResRows(I, r, tab, PDSUB.stat); if (!rows.length) return null;
  const nNG = rows.filter(x => !x.pass).length;
  return e("div", { className: "module-card pd-res-card bg-white border border-slate-200 rounded-md overflow-hidden", "data-otab-fixed": tab, "data-otab": tab, style: { order: 1 } },
    e("div", { className: "pd-gfx-head" }, e("div", { className: "flex-1 min-w-0" }, e("div", { className: "pd-gfx-title" }, "Results \u2014 " + ((OUT_TABS.find(x => x[0] === tab) || ["", ""])[1])),
      e("div", { className: "pd-gfx-sub" }, nNG ? (rows.length === 1 ? "The check is not satisfied" : nNG + " of " + rows.length + " checks not satisfied") : rows.length === 1 ? "The check is satisfied" : rows.length + " checks, all satisfied", I.pileType === "iab" ? "" : " \u00b7 active load case"))),
    e("div", { className: "pd-gfx-body" }, e("table", { className: "pd-resT" },
      e("thead", null, e("tr", null, ["Check", "Demand", "Capacity", "D/C or result", "Status", "Basis", "Worked in"].map((h, i) => e("th", { key: i, className: i >= 1 && i <= 3 ? "n" : undefined }, h)))),
      e("tbody", null, rows.map((x, i) => e("tr", { key: i, className: x.pass ? undefined : "is-ng" }, e("td", null, gfxSub(x.name)), e("td", { className: "n" }, x.dem), e("td", { className: "n" }, x.cap), e("td", { className: x.res.length > 12 ? "n is-txt" : "n" }, e("b", null, x.res)),
        e("td", null, e("span", { className: "pd-pill text-[11px] font-bold px-2 py-0.5 " + (x.pass ? "is-ok" : "is-ng") }, x.pass ? "PASS" : "FAIL")), e("td", null, x.ref),
        e("td", null, e("button", { type: "button", className: "pd-wkA", title: "Show the worked steps", onClick: () => pdGotoModule("module-" + x.m) }, "Module " + x.m)))))) ));
}
/* Expand / Collapse all act on the modules of the open output tab (on a tab with no modules, on every module). */
function pdSetAllModules(wantOpen) {
  const main = document.querySelector(".app-shell .main-col"), act = main && main.getAttribute("data-otab-active");
  const secs = [...document.querySelectorAll(".app-shell section[data-module]")], onTab = secs.filter(s => s.getAttribute("data-otab") === act);
  (onTab.length ? onTab : secs).forEach(s => { const t = s.querySelector(".module-toggle"); if (t && (t.getAttribute("aria-expanded") === "true") !== wantOpen) t.click(); });
}

/* PDRX (2026-11-02): the print-section chooser (PrintChooser) is retired; its selection (micropile_lrfd_printSel_v1) is the Report bar's section chips. */

/* PDLY (2026-12-31): the strip with the module chips under the header (CheckIndex) is retired: its status, active case and counts are in the
   check summary column, Expand / Collapse all in the output tabs' row, Save .json in the Project tab, Report and Print in the Report tab.
   What it did besides stays here. */
function PdProseFold() {
  // UI: long background prose inside modules ("basis" paragraphs, > 420 chars)
  // is shown as a 3-line preview that expands on click / Enter. Attributes only
  // (no DOM insertion), so React's tree is untouched; full text always prints.
  // Warnings (text containing the warning sign) are never clamped.
  React.useEffect(() => {
    document.querySelectorAll('.app-shell section[data-module] [id^="module-body-"] p:not([data-clamp])').forEach(p => {
      const t = p.textContent || "";
      if (t.length > 420 && t.indexOf("\u26a0") < 0) {
        p.setAttribute("data-clamp", "1");
        p.setAttribute("tabindex", "0");
        p.setAttribute("aria-expanded", "false");
      } else {
        p.setAttribute("data-clamp", "0");
      }
    });
  });
  React.useEffect(() => {
    const flip = (p) => p.setAttribute("aria-expanded", p.getAttribute("aria-expanded") === "true" ? "false" : "true");
    const onClick = (e) => {
      const p = e.target.closest && e.target.closest('p[data-clamp="1"]');
      if (!p) return;
      if (p.getAttribute("aria-expanded") === "true" && window.getSelection && String(window.getSelection()).length) return; // let people select text
      flip(p);
    };
    const onKey = (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const p = e.target.closest && e.target.closest('p[data-clamp="1"]');
      if (!p) return; e.preventDefault(); flip(p);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); };
  }, []);
  return null;
}
