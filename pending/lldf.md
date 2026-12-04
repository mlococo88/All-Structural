# Pending: LL & DL Distribution

Open items, decisions for the engineer and notes from other chats for `lldf.html`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- MassDOT Case II (3.5.3.11), engineer 2026-12-03: kept shown only (Strength II), worked in the printed report since LLC2. Planned: a cross-tool PR sending g_II to the Steel and PS apps as its own Strength II factor (a new handoff field, §5 review; a Strength II Case II combination in each receiving app, §4).

- LLXI trucks on the deck (2026-12-04), question for the engineer: the what-if trucks can stand 4 ft apart, as the lever rule places them (3.6.1.3.1), while the rigid-section design value (shared/lldf.js `rigidMethod`) steps the lanes 12 ft apart (3.6.1.1.1). With packed trucks the what-if rigid g of an exterior beam can exceed the design value (e.g. 0.892 against 0.851). Keep the rigid design value on 12-ft lanes (as now), or also try the trucks packed 4 ft apart within the lanes?

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
