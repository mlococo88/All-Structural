# Pending: Steel Connection Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-connection/`. Rules and format: [README.md](README.md).

## Questions for the engineer

1. **[CALC] Double angles welded to the support: which weld strength?** The app uses the elastic strength (279 kip LRFD, 186 kip ASD for Design Example A-2A). The v16.0 example uses the instantaneous center method (318 and 212 kip). Recommendation: keep the elastic value. It is the lower one, and I expect it is what the 15th Ed. Table 10-2 (Weld B) gives, but I had no printed table to check. Please compare one value.

## Engineer checks and decisions

- Check one connection of each type by hand or against another program before relying on the app. The home page says "in development" until then.
- Compare with the printed 15th Ed. Manual: the limits of the conventional single plate (Table 10-9) and the welds of Table 10-2.
- Compare the yield-line formulas of the extended end plate and the column flange with Design Guides 4 and 16. They match a separate virtual-work calculation, not the printed pages.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- Not designed here (stated in the app): beams on both sides that share the same bolts, HSS, skewed or sloped beams, weak-axis moment, eight-bolt or stiffened end plates, welded flange plates, the doubler plate's own welds, structural integrity (360-16 Section B3.9), seismic connections, fatigue, and the beam and column as members.
- Later types: braces and gussets, splices, column bases (the Base Plate tool covers these now).
- No link yet to other tools: the loads are typed or pasted.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
