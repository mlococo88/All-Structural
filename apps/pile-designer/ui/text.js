/* apps/pile-designer/ui/text.js — React names; symbols with subscripts in the page text; equations (KaTeX). */
const {
  useState,
  useEffect,
  useRef,
  useMemo,
  createElement
} = React;
/* PDSB (2026-12-24, display only): a symbol written with an underscore in any text of the page ("M_u", "φP_n", "L_{b,eff}") is set with a real subscript.
   One place: every element is made with React.createElement, so the strings of the text tags below are split here (shared/symbols.js, used for the
   Report, changes text nodes in the page, which React owns). Only a one-letter symbol (with a
   Greek prefix, or EI, KL, EA) is taken, so file and case names keep their underscores. pdTx reads an element back with the underscores (the Report
   tab takes some tables and captions from the printed report). */
const PD_SUB_RE = /(^|[^A-Za-z0-9_\u0370-\u03ff])((?:EI|KL|EA|[\u0391-\u03c9]?[A-Za-z\u0391-\u03c9\u2113])[\u2032']?)_(\{[^}]*\}|[A-Za-z0-9\u03b1-\u03c9\u1d62]+(?:,[A-Za-z0-9\u03b1-\u03c9]+)*(?![A-Za-z0-9_]|\.[A-Za-z0-9]))/g;
/* Subscripts typed with Unicode modifier letters ("M\u2098\u2090\u2093", "F\u1d67A", "L\u1da0"): many fonts lack them or draw them raised; pdUni writes them "M_{max}", "F_{y}A", "L_{f}". */
const PD_UNI = "\u2090a\u2091e\u2095h\u2097l\u2098m\u2099n\u2092o\u209ap\u209bs\u209ct\u2093x\u1d62i\u1d63r\u1d64u\u1d65v\u1d67y\u1d47b\u1d48d\u1da0f\u1d00A\u0299B\u1d04C\u1d1bT\u0280R";
/* Symbols typed without an underscore ("φc", "φMn", "Fy", "bf"): only this list, as whole words */
const PD_SYM = /(^|[^A-Za-z0-9_\u0370-\u03ff'\u2032])(?:(\u03c6)(cc|cu|c|f|v|t|y|u|TC|TU|CC|CU|stat|up|geo|da|dyn|b)|(\u03c6?)([MVRT][nru]|P[nrueo]|F(?:y|u|cr)|fy|t[wf]|bf|A[gb]|[IrZS][xy]|L[uf]))(?![A-Za-z0-9_'\u2032])/g;
const pdSym = t => t.replace(PD_SYM, (q, p, a, b, c, d) => a ? p + a + "_" + b : p + c + d[0] + "_" + d.slice(1));
/* names the user types (project, initials, load cases, loads) are shown as typed: "Lu" can be a person */
// 0.01208 -> "1.208\\times10^{-2}" for an equation (before: "1.208e-2", typeset as e minus 2)
const pdSciTex = (v, d) => v.toExponential(d).replace(/e\+?(-?\d+)$/, "\\times10^{$1}");
let PD_RAW = new Set();
const pdRaw = I => { PD_RAW = new Set([I.projName, I.projNum, I.projSubject, I.projBy, I.projChk, ...(I.loadCases || []), ...(I.groupCases || []), ...(I.loadPoints || [])].map(x => String(x && typeof x === "object" ? x.name : x == null ? "" : x).trim())); };
const pdUni = t => PD_RAW.has(t.trim()) ? t : pdSym(t).replace(/([A-Za-z\u0391-\u03c9])([\u2090-\u209c\u1d62-\u1d67\u1d47\u1d48\u1da0\u1d00\u0299\u1d04\u1d1b\u0280]+)([a-z]{1,2}(?![A-Za-z]))?/g, (q, a, b, z) => a + "_{" + ([...b].map(c => PD_UNI[PD_UNI.indexOf(c) + 1] || c).join("") + (z || "")).replace("vv", "w").replace(/^C[Rr]$/, "cr").replace(/^C$/, a === "\u03c6" ? "c" : "C") + "}");
const PD_SUB_TAGS = { div: 1, span: 1, p: 1, b: 1, strong: 1, i: 1, em: 1, li: 1, td: 1, th: 1, h1: 1, h2: 1, h3: 1, h4: 1, label: 1, dt: 1, dd: 1, button: 1, a: 1, summary: 1, small: 1 };
if (typeof React.createElement === "function" && !React.createElement.pdSub) {
  const ce = React.createElement;
  const split = (t, key) => { t = pdUni(t); PD_SUB_RE.lastIndex = 0; const out = []; let m, last = 0;
    while ((m = PD_SUB_RE.exec(t))) { const at = m.index + m[1].length + m[2].length; out.push(t.slice(last, at), ce("sub", { key: "s" + at, "data-u": m[3] }, m[3].charAt(0) === "{" ? m[3].slice(1, -1) : m[3])); last = PD_SUB_RE.lastIndex; }
    if (!out.length) return t; if (last < t.length) out.push(t.slice(last)); return ce(React.Fragment, key == null ? null : { key }, ...out); };
  const has = x => typeof x === "string" && (x.indexOf("_") > 0 || (PD_SYM.lastIndex = 0, PD_SYM.test(x)) || /[\u2090-\u209c\u1d62-\u1d67\u1d47\u1d48\u1da0\u1d00\u0299\u1d04\u1d1b\u0280]/.test(x));
  const sub = function (type, props, ...kids) {
    if ((PD_SUB_TAGS[type] === 1 || type === React.Fragment) && kids.length) for (let k = 0; k < kids.length; k++) { const c = kids[k];
      if (has(c)) kids[k] = split(c); else if (Array.isArray(c) && c.some(has)) kids[k] = c.map((x, q) => has(x) ? split(x, "t" + q) : x); }
    return ce(type, props, ...kids);
  };
  sub.pdSub = true;
  React.createElement = sub;
}
function pdTx(el) {
  if (!el) return "";
  if (!el.querySelector("sub[data-u]")) return el.textContent;
  const c = el.cloneNode(true); c.querySelectorAll("sub[data-u]").forEach(q => { q.textContent = "_" + q.getAttribute("data-u"); }); return c.textContent;
}

/* ============================================================
   KaTeX helper
============================================================ */
/* KaTeX is loaded with `defer`, so it can arrive AFTER the first React effects
   run. The old Tex/RTex effects rendered only if window.katex already existed and
   never retried -- equations in anything mounted at page load (the initially
   open module, and the always-mounted print report) could stay blank until their
   tex string happened to change. Fix: retry until KaTeX is available. */
function renderKatexWhenReady(el, tex, displayMode) {
  let tries = 0, cancelled = false;
  const go = () => {
    if (cancelled || !el) return;
    if (!window.katex) { if (tries++ < 200) setTimeout(go, 50); else el.textContent = tex; return; }
    try { window.katex.render(tex, el, { displayMode, throwOnError: false, strict: false }); }
    catch (e) { el.textContent = tex; }
  };
  go();
  return () => { cancelled = true; };
}
function Tex({
  tex,
  display = false,
  className = ""
}) {
  const ref = useRef(null);
  useEffect(() => renderKatexWhenReady(ref.current, tex, display), [tex, display]);
  return /*#__PURE__*/React.createElement("span", {
    ref: ref,
    className: className
  });
}

/* ============================================================
   Plotly wrapper — live-updating engineering figures
============================================================ */
const PLOT_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';   // matches the UI sans (IBM Plex Mono was never loaded)
