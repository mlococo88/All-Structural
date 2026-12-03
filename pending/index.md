# Pending: MIDAS MCT generator (index)

Open items, decisions for the engineer and notes from other chats for `index.html`. Rules and format: [README.md](README.md).

## Open

- **index (MCT):** old saved zones from rolled shapes read as welded until "Rolled shape" is ticked; Cb ≤ 3.0 cap applied only with Rm; §6 worked Fnc/Mnc still shown as a label.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the ps-bridge chat: engineer decisions PSLINK-Q1 and PSLINK-Q2 (fixlog/index.md PSLINK): remove the MCT features that only fed the old PS-Beam app (the "MIDAS demands → PS-Beam" hand-off with its lock / auto-send, the PS-Beam demands JSON export and its HL-93 warning, the "PS/ST Load Combos" passthrough, the capacity zone fed by PS-Beam) and the composite-section auto-fill that reads psSection (button, status line, shape source "From Prestressed Bridge Design"). Nothing publishes or reads these since NOMCT (2026-11-25) and PSX (2026-12-01). Leave any saved keys and data in storage as they are (CLAUDE.md §5); the manual section entry stays.
