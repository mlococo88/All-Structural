# PENDING.md — open items, decisions to verify, parked work

Since 2026-12-03 each tool has its own pending log in `pending/` (one file per tool, named like its fix log). Rules and format: [pending/README.md](pending/README.md). This file keeps only what belongs to no single tool. Details and check cases are in `ENGINEER_CHECKS.md` (item IDs) and the fix logs.

Last updated: 2026-12-13 (§2 updated for the local MassDOT Part II; the 2026-12-08 overnight judgment calls moved here).

## Per-tool pending logs

- [abutment_calculator](pending/abutment_calculator.md)
- [ACI Rebar Development Length](pending/ACI%20Rebar%20Development%20Length.md)
- [BasePlateAnchorDesigner](pending/BasePlateAnchorDesigner.md)
- [Bridge Substructure Loading](pending/Bridge%20Substructure%20Loading.md)
- [elastomeric_design_module](pending/elastomeric_design_module.md)
- [Gusset Plate Rating](pending/Gusset%20Plate%20Rating.md)
- [index](pending/index.md)
- [lldf](pending/lldf.md)
- [Pile Designer](pending/Pile%20Designer.md)
- [ps-bridge](pending/ps-bridge.md)
- [Retaining Wall Designer](pending/Retaining%20Wall%20Designer.md)
- [Spread Footing](pending/Spread%20Footing.md)
- [steel-bridge](pending/steel-bridge.md)
- [Stone Masonry Arch Load Rating](pending/Stone%20Masonry%20Arch%20Load%20Rating.md)

## Cross-tool: output pop-out windows (engineer, 2026-12-10)

- Steel Bridge is the trial (OPOP, `apps/steel-bridge/index.html`, `fixlog/steel-bridge.md` OPOP): an arrow beside each output tab name opens that tab in a results-only window (`?popout=<tab>`) that reads the main window's autosave, never writes, and follows input changes by storage events. Engineer: "if that works out well … we'll make that standard across all my apps". Engineer, 2026-12-10: once it is tested, send it to every other tool: a note is in each tool's pending log (one PR per tool, or shared code in `shared/` per CLAUDE.md §3).

## AASHTO LRFD 10th Ed. gaps (inventory 2026-10-19)

All inventory items were fixed and merged on 2026-10-19 (engineer approved; PRs #324–#349). Each tool now states AASHTO LRFD 10th Ed. (2024), with the owner manual's edition noted where the tool has an owner setting. Details and check cases are in each tool's fix log. Remaining open questions:
The remaining per-tool questions are in each tool's pending log. Full per-tool inventory: session scratchpad aashto-ed/inventory.md.

## 2. Blocked — reference documents not available

Items marked "pending reference" in the owner rules panel. Add the documents to `Structural_References` to unblock.

Updated 2026-12-13: **MassDOT Bridge Manual Part II** (Conventional Bridge Standard Details) is now among the local references and is no longer blocked; PS Bridge already uses Part II Dwg 7.2.1 (MDTAB). Turning Part II details into owner defaults is per-tool work, tracked in each tool's pending log (Steel Bridge and PS Bridge in their own logs; the Abutment approach-slab and geometry minimums would be a [CALC] item for the engineer). The CTDOT Bridge and Roadway Structures Design Manual is also local, but it is the manual, not the CTDOT standard sheets. Still missing:

- **RIDOT Bridge Standard Details**: cross-frame stagger pattern and details.
- **CTDOT standard details/sheets**: cross-frame and diaphragm details; **standard sheets 6.4.1–6.4.3** (approach slab details), needed to turn the abutment's approach-slab inputs into CTDOT owner defaults.

## Cross-tool: judgment calls from the 2026-12-08 overnight run (awaiting engineer)

Moved here from `pending/OVERNIGHT-2026-12-08.md` (closed 2026-12-13). All are display only and already merged; any one can be reverted. Proposed: confirm all as built.

- **Section fills:** Color by default, chosen per browser, not saved with the project. Each tool has its own key:
  - `sfd_dwgFill_v1`, `bpad_dwgFill_v1`, `abutcalc_dwgFill_v1`;
  - `retaincalcpro.dwgFill.v1`, `spc_dwgFill_v1`, `rcbeam_dwgFill_v1`;
  - `bridgeGeomEngine.dwgFill.v1`, `lpp_dwgFill_v1`.
- **Sheet selection** is kept in memory only. A selected-sheets DXF keeps each sheet's "n OF N" number from the full set.
- **Print report** is kept next to the new Save PDF button in every tool. Steel Bridge and PS Bridge replaced it instead.
- **Dimension format:**
  - Base Plate and Section Property: inches.
  - Crane Pick: decimal feet, to match its tables.
  - Concrete Beam Capacity: dimensions in feet-inches to 1/16 in, callouts still to 1/8 in.
  - Bridge Substructure Loading: always feet-inches, through a local formatter.
- **Characters in the PDFs:** characters the PDF fonts lack are swapped in the PDF copy only, never on screen. Examples: ☑ becomes [x], subscript letters become plain letters, ⇒ becomes →.

## 3. Parked features (agreed, not started)

- **D11** — calculation-sheet report (Gusset / ST-Girder format, with links to derivations per CLAUDE.md §6), one tool per PR, display only. Status 2026-10-18: done for Base Plate (#269/#270), Elastomeric (#273), Abutment (#274), Concrete Beam Capacity (#275, rebar tab synced #289), Shear & Moment (#276), Light Pole (#277), Stone Arch (#278), lldf (#279), psbeam (#280), Retaining Wall (#281), Pile (#282), index (#283), Spread Footing (#284), Timber (#285), Concrete Beam ASD (#286), Steel Beam (#287), ACI Rebar (#288), Section Property Calculator (#290), SubLoads (#291), Moving Load Generator (#292), ASCE7-16 Load Generator (#294). **D11 complete.** Engineer decisions raised in each PR's "Open items" section. Scope per tool decided 2026-10-18 (full / slim / refresh / none) — see AUDIT.md D11.
- **Low-priority owner items** from the manual reviews (mostly information-only notes; Steel Bridge: §1a).
- **Steel Bridge Design switch-over: done 2026-11-19.** The old single-file app is archived as `archive/Steel Bridge Design (archived 2026-11-19).html` (not maintained); `Steel Bridge Design.html` redirects to `apps/steel-bridge/index.html`, the only Steel Bridge Design. The item below describes the archived app.
- **Steel Bridge Design merge (GirderDetail + ST-Girder): done 2026-10-22** (#410 embed, #411 live link and Update banner, #412 one title block and report, #414 one project file and refactor, cut-over SBD6: stgirder.html removed, tools.html one card). Nothing open: the merged app is archived since the 2026-11-19 switch-over (one engine in apps/steel-bridge; its open items: §1a). CLAUDE.md updated for the cut-over (#423).

## 5. How changes are run (to keep simple fixes fast)

- Verification tiers (docs/AGENT_BRIEF.md): Tier 0 wording/citations, Tier 1 display only, Tier 2 one owner or module, Tier 3 shared code only.
- Small fixes (a few lines, one place) are made directly, not through a sub-agent, and use Tier 0–1: typically 10–30 minutes.
- `tests/compare.mjs` answers "did anything else move?" in one command.
