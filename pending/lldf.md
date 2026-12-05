# Pending: LL & DL Distribution

Open items, decisions for the engineer and notes from other chats for `lldf.html`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- MassDOT Case II (3.5.3.11), engineer 2026-12-03: kept shown only (Strength II), worked in the printed report since LLC2. Planned: a cross-tool PR sending g_II to the Steel and PS apps as its own Strength II factor (a new handoff field, §5 review; a Strength II Case II combination in each receiving app, §4).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-05, from the steel-bridge chat: **[CALC] Engineer 2026-12-05: revert LLDF-SAVG; spacing is per girder.** The engineer reviewed the spacing basis and decided that each girder uses its own spacing: an interior girder uses the average of the two bays on either side of it, an exterior girder uses its one adjacent bay (the `SharedLLDF` default, the way the Steel Bridge app works). lldf.html sets `spacingBasis:"avg"` (anchor `spacingBasis:"avg",spacingFlagPct:spVarLim()`) since LLDF-SAVG (2026-12-03), so every S-based equation uses S_avg = ΣS/(N_b − 1) for every girder: this is to be changed back to the per-girder spacing. Keep the "bay differs from S_avg by more than 25 %" warning (engineer). Changes results for unequal bays and the DF hand-off to the Steel / PS apps: §4 callout with a check case. Update the on-screen and report notes that say the equations use S_avg.
