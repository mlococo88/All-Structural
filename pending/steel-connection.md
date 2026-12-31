# Pending: Steel Connection Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-connection/`. Rules and format: [README.md](README.md).

## Engineer checks and decisions

- Check one connection of each type by hand or against another program before relying on the app. The home page says "in development" until then.
- Compare with the printed 15th Ed. Manual: the limits of the conventional single plate (Table 10-9).
- Compare the yield-line formulas of the extended end plate and the column flange with Design Guides 4 and 16. They match a separate virtual-work calculation, not the printed pages.
- HSS joints: no published example was at hand. Compare one joint of each type with AISC Design Guide 24 or another program.
- HSS joints: compare the equations quoted from AISC 360-10 (Tables K2.2 and K3.2) with the printed pages. They were written from memory and checked by virtual work.
- HSS joints, moment in the plane, deep beam on a wide chord face: a second yield-line pattern, with the side strips twisted, gives less than the printed equation when Hb is more than 1.7 times (B − Bb): 2 % for β = 0.5 with Hb = 2Bb, 20 % for β = 0.75, 28 % for β = 0.85. The app uses the printed equation and states the difference for the joint on the Support or Chord tab. Decide whether to use the lower value.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- Not designed here (stated in the app): beams on both sides that share the same bolts, round HSS, HSS joined to W-shapes or to plates, skewed or sloped beams, weak-axis moment, eight-bolt or stiffened end plates, welded flange plates, the doubler plate's own welds, structural integrity (360-16 Section B3.9), seismic connections, fatigue, and the beam and column as members.
- Later types: braces and gussets, splices of W-shapes, column bases (the Base Plate tool covers these now).
- HSS joints not covered: moments in the branches of K joints, stiffeners or diaphragms in the chord, branches in more than one plane, fatigue.
- No link yet to other tools: the loads are typed or pasted.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
