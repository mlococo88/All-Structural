# Pending: LL & DL Distribution

Open items, decisions for the engineer and notes from other chats for `lldf.html`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- MassDOT Case II (3.5.3.11), engineer 2026-12-03: kept shown only (Strength II), worked in the printed report since LLC2. Planned: a cross-tool PR sending g_II to the Steel and PS apps as its own Strength II factor (a new handoff field, §5 review; a Strength II Case II combination in each receiving app, §4).
  - Engineer 2026-12-08: the cross-tool g_II hand-off stays a **future update**.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-22, from the ps-bridge chat (PCINE-BOX): `shared/pcine-deckbeams.js` now also has the PCI Northeast box deck beams (BDB, sheet DB 04) and spread box deck beams (SBDB, sheet DB 05): `SharedPcine.boxes()` / `box(name)`, and `jointSpread(S, b, bn)` for the 8½ in deep closure joint of the spread boxes. Type sdb could offer the BDB in its beam list (sheet DB 06 and the full-depth joint `joint()` cover solid and box deck beams alike); the SBDB are cross-section type (b) / (c). The two differences inside the guide (the 6½ in top flange, two misprinted I) are in the file's header.
