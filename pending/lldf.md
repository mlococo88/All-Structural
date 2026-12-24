# Pending: LL & DL Distribution

Open items, decisions for the engineer and notes from other chats for `lldf.html`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- MassDOT Case II (3.5.3.11), engineer 2026-12-03: kept shown only (Strength II), worked in the printed report since LLC2. Planned: a cross-tool PR sending g_II to the Steel and PS apps as its own Strength II factor (a new handoff field, §5 review; a Strength II Case II combination in each receiving app, §4).
  - Engineer 2026-12-08: the cross-tool g_II hand-off stays a **future update**.
- 2026-12-24 (found with PCIBX): the beam self-weight shown for reference (not in DC1) uses the A of the hidden K_g section, not the beam's own, for a PCI Northeast **solid** deck beam (type sdb): e.g. SDB48-15 should show 700 / 144 × 0.150 = 0.729 klf. The box deck beams already use their own A. **Ask the engineer** before changing it (§4). No effect on DC1 or the live-load factors.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
