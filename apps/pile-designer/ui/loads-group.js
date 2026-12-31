/* apps/pile-designer/ui/loads-group.js — group plan drawing and the Loads & group input tab. */
/* ============================================================
   LOADS & GROUP INPUT TAB (UI only, 2026-10-10)
   ------------------------------------------------------------
   One rail tab for the design loads. The choice at the top is the existing
   input I.groupEnable ("Apply pile group to the design"): Single pile = off,
   Pile group = on. Nothing new is stored; both sets of data are kept when the
   choice changes (the group data are just not applied in single-pile mode).
   Single pile: the LRFD load-case table (LoadCasesCard, variant "edit").
   Pile group: the Pile Group Workspace content (GroupWorkspaceBody, rail
   layout) with a dimensioned plan and the per-pile table, then the design
   case table with its computed Group rows, as before. The foundation-load
   hand-off buttons sit under the choice (the import dialog itself asks which
   target). Display-only helpers below call the existing computeCapDist with
   the same arguments the case table uses; nothing feeds back into a check.
============================================================ */
function gotoLoadsTab(setRailTab, part) {
  setRailTab("loads");
  setTimeout(() => {
    const el = document.getElementById(part === "group" ? "pd-grpws" : part === "cases" ? "pd-cases-edit" : "pd-loads") || document.getElementById("pd-loads");
    if (!el) return;
    el.scrollIntoView({ block: "start", behavior: "auto" });
    const f = el.querySelector(part === "cases" ? "table input:not([disabled]), table select" : "input:not([disabled]), select"); if (f) f.focus({ preventScroll: true });
  }, 60);
}
/* Plan of the pile group, to scale (SVG): cap outline, stem, piles numbered as in
   the tables, axial per pile for the case given (cd = computeCapDist result),
   design pile ringed, load locations, group centroid, dimension chains (ft). */
/* PDGP (2026-12-24, display only): plan drawing helpers. pdPlanWeb: the direction of an H-pile's web in plan ("x" / "y"): the one entered for the
   group, else the one the check assumes (strong axis: web parallel to the larger shear; weak: across it). null for round piles.
   pdHPts: the H outline (12 points) about 0,0, first axis = plan x; flange and web are drawn at least 12 % of the depth thick to stay visible.
   pdCapOff: the piles whose centre is outside the cap outline (the cap centroid is an input, 0,0 until it is set). */
function pdPlanWeb(I, Vx, Vy) {
  if (I.pileType !== "hpile") return null;
  const w = hpWebDirOf(I); if (w) return w;
  const big = Math.abs(Vy || 0) > Math.abs(Vx || 0) ? "y" : "x";
  return hpAxN(I.hpAxis) === "strong" ? big : big === "x" ? "y" : "x";
}
function pdHPts(d, bf, tf, tw, web) {
  const t = Math.max(tf, 0.12 * d) , w = Math.max(tw, 0.12 * d) / 2, a = d / 2, b = bf / 2, c = a - t;
  const q = [[-a, -b], [-c, -b], [-c, -w], [c, -w], [c, -b], [a, -b], [a, b], [c, b], [c, w], [-c, w], [-c, b], [-a, b]];
  return web === "y" ? q.map(p => [p[1], p[0]]) : q;
}
function pdCapOff(I, piles) {
  if (!(I.capL > 0 && I.capW > 0)) return [];
  const cx = I.capCx || 0, cy = I.capCy || 0;
  return (piles || []).filter(p => Math.abs(p.xg - cx) > I.capL / 2 + 1e-6 || Math.abs(p.yg - cy) > I.capW / 2 + 1e-6);
}
const pdCapOffText = (I, off) => "Pile" + (off.length > 1 ? "s " : " ") + off.slice(0, 6).map(p => "P" + p.id).join(", ") + (off.length > 6 ? ", \u2026" : "") + (off.length > 1 ? " are" : " is") + " outside the cap outline. The cap centroid is entered as (" + fmt(I.capCx || 0, 2) + ", " + fmt(I.capCy || 0, 2) + ") ft; \u201ccenter on group\u201d in the cap inputs sets it to the pile centroid.";
function GroupPlanSvg({ I, cd, print, showAxial = true }) {
  const e = React.createElement;
  if (!cd || !cd.piles || !cd.piles.length) return null;
  const piles = cd.piles, n = piles.length;
  const D = Math.max((pileWidth(I) || 0) / 12, 0.05);
  const capOn = I.capL > 0 && I.capW > 0;
  const ccx = I.capCx || 0, ccy = I.capCy || 0;
  const stemOn = !!(I.stemEnable && I.stemWx > 0 && I.stemWy > 0);
  const lpts = (cd.loads || []).filter(L => !L._capWeight && !L._stemWeight && !L._frame);
  const xs = [], ys = [];
  piles.forEach(p => { xs.push(p.xg - D / 2, p.xg + D / 2); ys.push(p.yg - D / 2, p.yg + D / 2); });
  if (capOn) { xs.push(ccx - I.capL / 2, ccx + I.capL / 2); ys.push(ccy - I.capW / 2, ccy + I.capW / 2); }
  if (stemOn) { xs.push((I.stemX || 0) - I.stemWx / 2, (I.stemX || 0) + I.stemWx / 2); ys.push((I.stemY || 0) - I.stemWy / 2, (I.stemY || 0) + I.stemWy / 2); }
  lpts.forEach(L => { if (isFinite(L.x) && isFinite(L.y)) { xs.push(L.x); ys.push(L.y); } });
  xs.push(cd.cx); ys.push(cd.cy);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.max(x1 - x0, y1 - y0, 2);
  if (x1 - x0 < span * 0.3) { const m = (x0 + x1) / 2; x0 = m - span * 0.15; x1 = m + span * 0.15; }
  if (y1 - y0 < span * 0.3) { const m = (y0 + y1) / 2; y0 = m - span * 0.15; y1 = m + span * 0.15; }
  const mw = 0.05 * span; x0 -= mw; x1 += mw; y0 -= mw; y1 += mw;
  const VW = 440, padL = 60, padR = 16, padT = 30, padB = 60, HMAX = 380;
  let sc = (VW - padL - padR) / (x1 - x0);
  if (padT + padB + (y1 - y0) * sc > HMAX) sc = (HMAX - padT - padB) / (y1 - y0);
  const VH = Math.round(padT + padB + (y1 - y0) * sc);
  const offX = padL + ((VW - padL - padR) - (x1 - x0) * sc) / 2;
  const X = x => offX + (x - x0) * sc, Y = y => padT + (y1 - y) * sc;
  const NAVY = "#16304F", RED = "#B91C1C", ORG = "#c9622e", GREY = "#64748b", FONT = "Arial, Helvetica, sans-serif";
  const els = [];
  let k = 0;
  const T = (x, y, s, o) => els.push(e("text", Object.assign({ key: "t" + (k++), x, y, fontSize: 10, fontFamily: FONT, fill: "#334155" }, o || {}), s));
  const Ln = (xa, ya, xb, yb, o) => els.push(e("line", Object.assign({ key: "l" + (k++), x1: xa, y1: ya, x2: xb, y2: yb, stroke: GREY, strokeWidth: 0.8 }, o || {})));
  // cap and stem
  if (capOn) els.push(e("rect", { key: "cap", x: X(ccx - I.capL / 2), y: Y(ccy + I.capW / 2), width: I.capL * sc, height: I.capW * sc, fill: "rgba(148,163,184,0.12)", stroke: GREY, strokeWidth: 1.2 }));
  if (stemOn) els.push(e("rect", { key: "stem", x: X((I.stemX || 0) - I.stemWx / 2), y: Y((I.stemY || 0) + I.stemWy / 2), width: I.stemWx * sc, height: I.stemWy * sc, fill: "none", stroke: GREY, strokeWidth: 1, strokeDasharray: "5 3" }));
  // dimension chains (ft): pile centre lines, then the overall cap (or outer piles)
  const uniq = arr => { const s = [...arr].sort((a, b) => a - b), out = []; s.forEach(v => { if (!out.length || Math.abs(v - out[out.length - 1]) > 0.005) out.push(v); }); return out; };
  const ux = uniq(piles.map(p => p.xg)), uy = uniq(piles.map(p => p.yg));
  const pBot = Y(Math.min(...piles.map(p => p.yg))) + D / 2 * sc, pLeft = X(Math.min(...piles.map(p => p.xg))) - D / 2 * sc;
  const geoBot = capOn ? Math.max(pBot, Y(ccy - I.capW / 2)) : pBot, geoLeft = capOn ? Math.min(pLeft, X(ccx - I.capL / 2)) : pLeft;
  const tick = (x, y) => Ln(x - 3, y + 3, x + 3, y - 3, { stroke: "#334155", strokeWidth: 1 });
  const dimH = (vals, yp, ext) => {
    if (vals.length < 2) return;
    Ln(X(vals[0]), yp, X(vals[vals.length - 1]), yp, { stroke: "#334155" });
    vals.forEach(v => { tick(X(v), yp); if (ext != null) Ln(X(v), ext + 2, X(v), yp + 3, { strokeDasharray: "2 2", stroke: "#94a3b8" }); });
    for (let i = 1; i < vals.length; i++) { const a = X(vals[i - 1]), b = X(vals[i]); if (b - a >= 24) T((a + b) / 2, yp - 3, fmt(vals[i] - vals[i - 1], 2), { textAnchor: "middle" }); }
  };
  const dimV = (vals, xp, ext) => {
    if (vals.length < 2) return;
    Ln(xp, Y(vals[0]), xp, Y(vals[vals.length - 1]), { stroke: "#334155" });
    vals.forEach(v => { tick(xp, Y(v)); if (ext != null) Ln(ext - 2, Y(v), xp - 3, Y(v), { strokeDasharray: "2 2", stroke: "#94a3b8" }); });
    for (let i = 1; i < vals.length; i++) { const a = Y(vals[i]), b = Y(vals[i - 1]); if (b - a >= 24) { const cx0 = xp - 4, cy0 = (a + b) / 2; T(cx0, cy0, fmt(vals[i] - vals[i - 1], 2), { textAnchor: "middle", transform: "rotate(-90 " + cx0 + " " + cy0 + ")" }); } }
  };
  const yd1 = geoBot + 18, yd2 = geoBot + 38, xd1 = geoLeft - 18, xd2 = geoLeft - 38;
  dimH(ux, yd1, pBot); dimV(uy, xd1, pLeft);
  if (capOn) { dimH([ccx - I.capL / 2, ccx + I.capL / 2], yd2, Y(ccy - I.capW / 2)); dimV([ccy - I.capW / 2, ccy + I.capW / 2], xd2, X(ccx - I.capL / 2)); }
  else { if (ux.length > 2) dimH([ux[0], ux[ux.length - 1]], yd2, null); if (uy.length > 2) dimV([uy[0], uy[uy.length - 1]], xd2, null); }
  // centroid
  const gx = X(cd.cx), gy = Y(cd.cy);
  Ln(gx - 7, gy, gx + 7, gy, { stroke: "#0f766e", strokeWidth: 1.4 }); Ln(gx, gy - 7, gx, gy + 7, { stroke: "#0f766e", strokeWidth: 1.4 });
  T(gx + 5, gy + 12, "CG", { fill: "#0f766e", fontSize: 9 });
  // piles: H outline or circle, to scale; the shade is the compression / the largest compression, red = uplift; green arrow = the pile's shear
  const web = pdPlanWeb(I, cd.Vx, cd.Vy), rr = Math.max(D / 2 * sc, web ? 7 : 4.5), hs = web ? Math.max(sc / 12, 14 / Math.max(I.hpD || 12, I.hpBf || 12)) : 0;
  const pMax = Math.max(...piles.map(p => p.axial), 1e-9), vMx = Math.max(...piles.map(p => p.Vres || 0)), minS = Math.min(...piles.map((p, i) => Math.min(...piles.filter((q, j) => j !== i).map(q => Math.hypot(q.xg - p.xg, q.yg - p.yg)), 1e9)));
  const vLen = Math.min(34, Math.max(16, 0.42 * (minS < 1e8 ? minS * sc : 80))), GRN = "#2f6f3e";
  const shade = f => { const a = [205, 219, 233], b = [22, 48, 79]; return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, f)))).join(",") + ")"; };
  piles.forEach(p => {
    const px = X(p.xg), py = Y(p.yg), up = showAxial && p.axial < -1e-6, des = showAxial && p.id === cd.selId;
    if (des) els.push(e("circle", { key: "d" + p.id, cx: px, cy: py, r: rr * (web ? 1.3 : 1) + 3.5, fill: "none", stroke: ORG, strokeWidth: 2.2 }));
    const at = { key: "p" + p.id, fill: up ? RED : showAxial && cd.enable ? shade(p.axial / pMax) : NAVY, stroke: up ? RED : NAVY, strokeWidth: 1 }, tt = e("title", null, "P" + p.id + (showAxial && cd.enable ? ": axial " + fmt(p.axial, 1) + " kip, shear " + fmt(p.Vres, 2) + " kip" : ""));
    els.push(web ? e("polygon", { ...at, points: pdHPts((I.hpD || 12) * hs, (I.hpBf || 12) * hs, (I.hpTf || 0) * hs, (I.hpTw || 0) * hs, web).map(q => (px + q[0]) + "," + (py + q[1])).join(" ") }, tt) : e("circle", { ...at, cx: px, cy: py, r: rr }, tt));
    if (showAxial && vMx > 1e-6 && p.Vres > 0.02 * vMx) { const L = vLen * p.Vres / vMx, ux = p.Vx / p.Vres, uy = -p.Vy / p.Vres, x2 = px + ux * L, y2 = py + uy * L;
      els.push(e("path", { key: "v" + p.id, d: `M${px},${py} L${x2},${y2} M${x2 - 5 * ux - 3 * uy},${y2 - 5 * uy + 3 * ux} L${x2},${y2} L${x2 - 5 * ux + 3 * uy},${y2 - 5 * uy - 3 * ux}`, fill: "none", stroke: "#fff", strokeWidth: 3.4 }), e("path", { key: "w" + p.id, d: `M${px},${py} L${x2},${y2} M${x2 - 5 * ux - 3 * uy},${y2 - 5 * uy + 3 * ux} L${x2},${y2} L${x2 - 5 * ux + 3 * uy},${y2 - 5 * uy - 3 * ux}`, fill: "none", stroke: GRN, strokeWidth: 1.7 })); }
    const lf = showAxial && vMx > 1e-6 && p.Vx > 0.25 * vMx && p.Vy > -1e-6 ? -1 : 1;   // the number goes on the side away from the shear arrow
    T(px + lf * (rr + 2), py - rr - 1, "P" + p.id, { fontSize: 9.5, fontWeight: 700, fill: NAVY, textAnchor: lf < 0 ? "end" : "start" });
    if (n <= 36 && showAxial && cd.enable) T(px, py + rr + 12, fmt(p.axial, 1), { fontSize: 8.5, textAnchor: "middle", fill: up ? RED : "#475569" });
  });
  // load locations
  lpts.forEach((L, i) => {
    if (!isFinite(L.x) || !isFinite(L.y)) return;
    const lx = X(L.x), ly = Y(L.y);
    els.push(e("path", { key: "L" + i, d: "M" + lx + " " + (ly - 6) + " L" + (lx + 6) + " " + ly + " L" + lx + " " + (ly + 6) + " L" + (lx - 6) + " " + ly + " Z", fill: ORG, stroke: "#fff", strokeWidth: 0.8 }));
    T(lx, ly - 9, L.name || ("Load " + (i + 1)), { fontSize: 9, fill: "#8a4a1a", textAnchor: "middle", stroke: "#fff", strokeWidth: 3, paintOrder: "stroke" });
  });
  // axes
  const ax = 12, ay = 18;
  els.push(e("path", { key: "axx", d: "M" + ax + " " + ay + " L" + (ax + 24) + " " + ay + " M" + (ax + 20) + " " + (ay - 3) + " L" + (ax + 24) + " " + ay + " L" + (ax + 20) + " " + (ay + 3), stroke: "#334155", fill: "none", strokeWidth: 1.2 }));
  els.push(e("path", { key: "axy", d: "M" + ax + " " + ay + " L" + ax + " " + (ay - 14) + " M" + (ax - 3) + " " + (ay - 10) + " L" + ax + " " + (ay - 14) + " L" + (ax + 3) + " " + (ay - 10), stroke: "#334155", fill: "none", strokeWidth: 1.2 }));
  T(ax + 27, ay + 3, "+x", { fontSize: 9 }); T(ax + 4, ay - 10, "+y", { fontSize: 9 });
  return e("svg", { viewBox: "0 0 " + VW + " " + VH, width: "100%", role: "img", "aria-label": "Pile group plan, " + n + " piles, dimensions in ft",
    style: { display: "block", maxWidth: print ? "4.8in" : VW + "px", height: "auto", margin: "0 auto", background: "#fff" } }, els);
}
/* Plan + per-pile table for one group load case. Follows the active case when it
   is a Group row (else the first non-zero group case); the selector here does not
   change the active case. */
function GroupLayoutView({ I, cases, activeIdx }) {
  const e = React.createElement;
  const [sel, setSel] = React.useState(null);
  const pts = deriveLoadPoints(I);
  const gcs = deriveGroupCases(I).filter(gc => !caseIsZero(gc));
  const act = cases && cases[activeIdx];
  const actGc = act && act._fromGroup && act._groupCaseId != null ? gcs.findIndex(gc => gc.id === act._groupCaseId) : -1;
  const si = (sel != null && sel < gcs.length) ? sel : (actGc >= 0 ? actGc : 0);
  const gc = gcs[si] || null;
  const geom = { nRows: I.groupNrows, nCols: I.groupNcols, s_in: groupWsSpacing(I) };
  const cd = computeCapDist(I, geom, caseLoadList(pts, gc || { mags: {} }, stemTopZ(I)));
  const capOn = I.capL > 0 && I.capW > 0;
  return e("div", { className: "pd-grplay mb-3" },
    e("div", { className: "text-[11px] font-mono-tech text-[var(--blueprint)] uppercase tracking-wider mb-1.5" }, "Plan & per-pile forces"),
    e("div", { className: "flex items-center gap-2 mb-1.5 flex-wrap text-[10px]" },
      e("span", { className: "text-slate-500" }, "Case shown:"),
      gcs.length ? e("select", { className: "border border-slate-300 rounded-sm px-1.5 py-0.5 text-[10px] font-mono-tech bg-white", "aria-label": "Group load case shown in the plan and the per-pile table", value: si, onChange: ev => setSel(parseInt(ev.target.value)) },
        gcs.map((c, i) => e("option", { key: c.id, value: i }, c.name + " (" + (c.type || "strength") + ")")))
        : e("span", { className: "text-slate-400" }, "no non-zero cap load case yet (enter them in 2b below)"),
      gcs.length && sel != null ? e("button", { type: "button", onClick: () => setSel(null), className: "underline text-slate-500" }, "follow the active case") : null,
      gcs.length && sel == null ? e("span", { className: "text-slate-400" }, actGc >= 0 ? "(the active case)" : "(the active case is not a Group row)") : null),
    e("div", { className: "pd-grpplan border border-slate-200 rounded-sm p-1.5 bg-white" }, e(GroupPlanSvg, { I, cd, showAxial: !!gc })),
    (() => { const off = pdCapOff(I, cd && cd.piles); return off.length ? e("div", { className: "text-[9.5px] leading-snug mt-1 p-1.5 rounded-sm", role: "note", style: { color: "#7a4d15", background: "rgba(183,121,31,0.10)", border: "1px solid rgba(183,121,31,0.35)" } }, pdCapOffText(I, off)) : null; })(),
    e("div", { className: "text-[8.5px] text-slate-500 mt-1 leading-snug pdNL" }, pdNL("To scale; dimensions in ft (pile centre lines, then the overall cap).", [
      ["Pile numbers", "as in the tables."],
      gc ? ["Number under each pile", "= axial for the case shown (kip, + compression, red = uplift); a darker pile carries more compression."] : null,
      gc ? ["Green arrow", "= the pile’s shear, its length in proportion to the largest pile shear."] : null,
      I.pileType === "hpile" ? ["H-pile outline:", hpWebDirOf(I) ? "web in the " + hpWebDirOf(I) + " direction, as entered." : "web " + (hpAxN(I.hpAxis) === "strong" ? "parallel to" : "across") + " the larger shear, as the " + hpAxN(I.hpAxis) + "-axis check assumes."] : null,
      ["Orange ring", "= design pile (its axial and shear form the case’s Group ▦ row); ◆ = load location; CG = pile-group centroid."],
      capOn ? null : ["Cap plan not defined", "(cap L × W = 0): no cap outline drawn."]])),
    gc && cd && cd.piles && cd.piles.length ? e("div", { className: "mt-2" },
      e("div", { className: "text-[9.5px] text-slate-500 mb-1 font-mono-tech" }, "ΣP = ", fmt(cd.Pv, 1), " kip · design pile P", cd.selId, " @ ", fmt(cd.sel ? cd.sel.axial : null, 1), " kip", cd.anyUplift ? " · uplift present" : ""),
      e("div", { className: "border border-slate-200 rounded-sm overflow-auto", style: { maxHeight: "220px" } },
        e("table", { className: "w-full text-[9.5px] font-mono-tech" },
          e("thead", { className: "sticky top-0 bg-slate-100 text-slate-500" }, e("tr", null,
            ["pile", "x (ft)", "y (ft)", "axial (kip)", "shear (kip)"].map((th, i) => e("td", { key: i, className: "px-2 py-1" + (i >= 3 ? " text-right" : "") }, th)))),
          e("tbody", null, cd.piles.map(p => {
            const isD = p.id === cd.selId, up = p.axial < -1e-6;
            return e("tr", { key: p.id, style: { borderTop: "1px solid #eef2f6", background: isD ? "rgba(201,98,46,0.10)" : "transparent" } },
              e("td", { className: "px-2 py-0.5" }, "P", p.id, isD ? " ◉" : ""),
              e("td", { className: "px-2 py-0.5" }, fmt(p.xg, 2)),
              e("td", { className: "px-2 py-0.5" }, fmt(p.yg, 2)),
              e("td", { className: "px-2 py-0.5 text-right", style: { color: up ? "#b23b3b" : (isD ? "#8a5a1f" : "#14304a"), fontWeight: isD ? 600 : 400 } }, fmt(p.axial, 1)),
              e("td", { className: "px-2 py-0.5 text-right" }, fmt(p.Vres, 1)));
          })))),
      e("div", { className: "text-[8px] text-slate-400 mt-1 leading-snug" }, "◉ = design pile for this case. Axial = P/n + biaxial bending share. " + pdCapNote(I, cd) + " The same values feed the Group ▦ row of this case in the design case table.")) : null);
}
function LoadsGroupPanel({ I, set, setI, r, cases, activeIdx, casesCard }) {
  const e = React.createElement;
  const grp = !!I.groupEnable;
  // same writes as the dialog's "Apply pile group to the design" box (groupEnable; loadFromGroup cleared when off)
  const pick = on => { if (on) set('groupEnable', true); else { set('groupEnable', false); set('loadFromGroup', false); } };
  const opt = (on, title, rest, desc) => e("label", { className: "pd-mode-opt" + (grp === on ? " is-on" : "") },
    e("input", { type: "radio", name: "pdLoadMode", value: on ? "group" : "single", checked: grp === on, onChange: () => pick(on) }),
    e("span", null, e("b", null, title), " — ", rest, e("span", { className: "pd-mode-desc" }, desc)));
  return e("div", { "data-rtab-fixed": "loads", id: "pd-loads", className: "space-y-4" },
    e(Panel, { title: "Single pile or pile group", sub: "how the design loads are entered" },
      e("div", { role: "radiogroup", "aria-label": "Load input", className: "pd-mode" },
        opt(false, "Single pile", "enter loads manually", "Each row of the LRFD load-case table is the factored load on one pile: axial (or uplift), lateral and head moment."),
        opt(true, "Pile group", "cap loads distributed to the piles", "Enter the pile layout and the cap (resultant) loads per case. The rigid-cap distribution gives each pile’s load and adds one “Group ▦” row per case (design pile) to the load-case table; group effects (Module 11) are evaluated.")),
      e("p", { className: "text-[9.5px] text-slate-500 leading-snug mt-2" }, grp
        ? "Your own rows in the load-case table stay in use alongside the Group ▦ rows. Switching to single pile keeps the group layout and cap loads (not applied)."
        : "Any pile-group layout and cap loads already entered are kept, but not applied, while single pile is selected."),
      e("div", { className: "mt-3 pt-2 border-t border-slate-200" },
        e("div", { className: "text-[11.5px] font-medium text-[var(--blueprint)] mb-1" }, "Foundation loads from another tool"),
        // HOC (2026-11-10): Pull from Abutment / SubLoads and Import hand-off (JSON) are in the Project tab's Hand-offs card (PdHandoffsPanel)
        e("div", { className: "text-[9.5px] no-print" }, "Send/receive data: ", e("button", { type: "button", className: "pd-hoLink underline text-[var(--blueprint2)]", "data-go-ho": "1", onClick: () => window.pdGotoHo && window.pdGotoHo() }, "Project tab \u2192 Hand-offs")),
        e("div", { className: "text-[9px] text-slate-400 leading-snug mt-1 pdNL" }, pdNL("From the abutment calculator or Bridge Substructure Loading (hand-off channel foundationLoads).", [
          ["Where the cases go:", "the dialog lists the cases and asks where they go: the pile group workspace (a footing / pile-cap resultant; the default) or the single-pile load-case table."],
          ["From the abutment calculator (pile footing):", "it can also adopt the abutment's pile layout and H-pile section, so each pile's reaction is the abutment's, or import its per-pile governing loads (largest / smallest pile per limit state) as single-pile rows."],
          ["Marked:", "inputs set from the hand-off are marked (amber)."],
          ["Nothing changes", "until you import."]])),
        I.foundationSrc && e("div", {
          id: "pfxSrc",
          className: "text-[9px] text-slate-500 italic leading-snug mt-1"
        }, PileFoundationXfer.sourceLine(I)),
        null)),
    grp && e(Panel, { title: "Pile group workspace", sub: "layout, cap loads and rigid-cap distribution" },
      e("div", { id: "pd-grpws" }, e(GroupWorkspaceBody, { I, set, cap: r.capDist, g: r.group, rail: true, cases, activeIdx }))),
    e(Panel, { title: grp ? "Design load cases (per pile)" : "LRFD load cases (per pile)", sub: grp ? "your rows + one computed Group ▦ row per group case · the active case drives every module" : "the active case drives every module" },
      e("div", { id: "pd-cases-edit" }, casesCard)));
}
