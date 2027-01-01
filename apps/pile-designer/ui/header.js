/* apps/pile-designer/ui/header.js — input error banner, pile type card, notes bar. */
/* PDNB (2026-11-12): the input-error list (banner above the results, and the Summary tab's blocked card). Each entry links to its
   field (the rail tab is shown and the field focused). */
function PdNegBanner({ errs, go }) {
  const e = React.createElement, sty = { background: "rgba(178,59,59,0.10)", color: "#8a2a2a", border: "1px solid rgba(178,59,59,0.35)" };
  return e("div", { id: "pdNegBanner", className: "pd-neg-banner text-[11px] px-2 py-1 mb-1 rounded-sm", style: sty, role: "alert" },
    e("b", null, "\u26a0 " + pdNegHead(errs) + " \u2014 results withheld: "),
    e("ul", { className: "pl-4 my-0.5", style: { listStyle: "disc" } }, errs.map(x => e("li", { key: x.ck },
      go ? e("button", { type: "button", className: "underline text-left", "data-pdneg-go": x.ck, onClick: () => go(x.ck), title: "Show this input" }, pdNegMsg(x)) : pdNegMsg(x)))),
    e("div", { className: "pd-neg-note text-[10px] leading-snug" }, PD_NEG_NOTE));
}
/* PDNB: the output column while inputs are invalid: the pile-type card, the tab strip, this card (Summary tab) and the Report tab
   (which then holds only the input-error list); every other output block is not rendered. With no error the children are as before. */
/* PDLY (2026-12-31, engineer: the Steel Bridge app as the format): the page frame. Display only, no result changes.
   Header = title, code line, project chip, Undo / Redo, Methodology. The status is in one place, the check summary column (PdDashCol).
   From 1024 px wide the inputs and the outputs are two panels that scroll on their own, with a grab bar between them (shared/splitter.js,
   key pd_splitRatio_v1); narrower, the page scrolls as one, as before. */
const PD_TYPES = [["micropile", "Drilled Micropile / CFST"], ["hpile", "Driven Steel H-Pile"], ["iab", "Integral Abutment (MassDOT)"]];
const pdTypeName = I => I.pileType === "iab" ? "Integral abutment pile" : I.pileType === "hpile" ? "Driven steel H-pile" : "Drilled micropile";
const pdCodeLine = I => "AASHTO LRFD 10th Ed. (2024) \u00b7 " + (I.pileType === "iab" ? "MassDOT Bridge Manual Part I \u00a73.10" : I.pileType === "hpile" ? "FHWA-NHI-16-009" : "FHWA NHI-05-039");
/* the panel that scrolls el, or null when the page itself scrolls (narrow screens) */
function pdPanelOf(el) { const p = el && el.closest("aside.input-rail, .main-col"); return p && /auto|scroll/.test(getComputedStyle(p).overflowY) ? p : null; }
function PdTypeCard({ I, set }) {
  const e = React.createElement;
  return e("div", { "data-rtab-fixed": "pile", id: "pdTypeCard" }, e(Panel, { title: "Pile type", collapsible: false },
    e("div", { className: "pd-typeBtns", role: "group", "aria-label": "Pile type" }, PD_TYPES.map(([key, lbl]) =>
      e("button", { key, type: "button", "aria-pressed": I.pileType === key, onClick: () => set('pileType', key) }, lbl))),
    // DSHF (2027-01-01): drilled shafts are their own app (apps/drilled-shaft), on the same p-y solver
    e("div", { className: "text-[10px] text-slate-500 mt-1.5 no-print", id: "pdShaftLink" }, "Drilled shafts have their own app: ", e("a", { href: "../drilled-shaft/index.html", target: "_blank", rel: "noopener", className: "underline" }, "Drilled Shaft Design"), "."),
    I.pileType === "hpile" && e("div", { className: "text-[10px] text-slate-500 mt-1.5 leading-snug pdNL" },
      pdNL("Driven steel H-pile mode.", [["Carried over:", "soil profile, pile group, load cases, and geometry carry over."], ["Checks:", "structural/geotechnical checks use elastic section modulus (Sx) and the resistance factors entered in the Pile Section panel (defaults from AASHTO 6.5.4.2 and Table 10.5.5.2.3-1)."]])),
    // F56 (O21): verification note
    I.pileType === "hpile" && e("div", { className: "pd-verify-chip text-[10px] rounded-sm px-2 py-0.5 mt-1.5", style: { background: "rgba(138,109,59,0.15)", color: "#8a6d3b" } },
      "Resistance factors: defaults from AASHTO LRFD 10th Ed. Art. 6.5.4.2 and Table 10.5.5.2.3-1. Confirm them for your edition and driving conditions."),
    I.pileType === "iab" && e("div", { className: "text-[10px] text-slate-500 mt-1.5 leading-snug pdNL" },
      pdNL("Integral abutment pile mode \u2014 MassDOT Bridge Manual Part I \u00a73.10 Simplified Method.", [["Piles:", "single row of vertical H-piles (HP10\u00d757 or HP12\u00d784, Grade 50), webs parallel to the abutment, bending about the weak axis under thermal movement."], ["Capacity", "is read from MassDOT's pre-computed tables (thermal + skew effects already embedded) \u2014 no p-y analysis required for the non-scour case."]]))));
}
/* what needs attention on the open project, above the panels: input errors in full; the notes on the inputs and the notes from opening the
   project one line each, opened by a click (they were stacked in full and could fill half the screen) */
function PdNotesBar({ negBlk, negErr, goNeg, r, loadNotes, dismiss }) {
  const e = React.createElement, errs = r.inputErrors || [], notes = r.inputNotes || [];
  if (!negBlk && !r.blankInputs && !errs.length && !notes.length && !loadNotes.length) return null;
  const fold = (id, lead, list, btn) => e("div", { key: id, className: "pd-noteRow" },
    e("details", { "data-pdnotes": id, className: list.length > 1 ? "is-list" : undefined },
      e("summary", { title: "Show or hide the full text" }, e("b", null, "\u26a0 " + lead + " "), e("span", { className: "pd-note1" }, list[0])),
      list.length > 1 ? e("ul", null, list.map((m, i) => e("li", { key: i }, m))) : null), btn);
  return e("div", { className: "pd-notes no-print" },
    negBlk && e("div", { className: "pd-negTop" + (pdNegAllBlank(negErr) ? " is-blank" : "") }, e(PdNegBanner, { errs: negErr, go: goNeg })),   // PDBL: a blank is listed in the output panel (wide) or here (narrow)
    r.blankInputs && !negBlk && e("div", { className: "pd-blank-banner pd-noteErr" }, e("b", null, "\u26a0 Enter a value: "), blankInputsMsg(r.blankInputs)),
    errs.map((m, i) => e("div", { key: "e" + i, className: "pd-noteErr" }, e("b", null, "\u26a0 Input error: "), m)),
    notes.length ? fold("inputs", notes.length > 1 ? notes.length + " notes on the inputs:" : "Note:", notes) : null,
    loadNotes.length ? fold("load", loadNotes.length > 1 ? loadNotes.length + " notes from opening this project:" : "From opening this project:", loadNotes,
      e("button", { type: "button", onClick: dismiss, title: "Hide the notes from opening this project" }, "Dismiss")) : null);
}
let PD_LAST_OUT = null;   // PDBL: { pt, rest }: the output of the last complete input of that pile type
function pdNegMain(blk, errs, go, pt, props, outTabs, rptTab, ...rest) {
  const e = React.createElement;
  if (!blk) { PD_LAST_OUT = { pt, rest }; return e("main", props, outTabs, null, rptTab, ...rest); }
  const held = pdNegAllBlank(errs) && !!PD_LAST_OUT && PD_LAST_OUT.pt === pt;
  const card = e("div", Object.assign({ id: "pdNegBlock", key: "neg", className: "bg-white border rounded-md card-sh px-4 py-3", style: { borderColor: "rgba(178,59,59,0.45)" } }, held ? {} : { "data-otab-fixed": "summary" }),
      e("div", { className: "font-mono-tech text-[11px] tracking-wider mb-1", style: { color: "#8a2a2a" } }, "RESULTS WITHHELD \u2014 " + pdNegHead(errs).toUpperCase()),
      e(PdNegBanner, { errs, go }));
  // PDBL: a field that is only blank may be one that is being retyped: the output of the last complete input stays in place, not shown (.is-held),
  // so that the open tab, the open modules and the scroll position are the same when the value is back. Nothing is drawn from the blank value.
  if (held) return e("main", Object.assign({}, props, { className: props.className + " is-held" }), outTabs, card, rptTab, ...PD_LAST_OUT.rest);
  return e("main", props, outTabs, card, rptTab);
}

