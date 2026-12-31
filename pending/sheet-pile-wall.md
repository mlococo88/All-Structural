# Pending: Sheet Pile Wall Design

Open items, decisions for the engineer and notes from other chats for `apps/sheet-pile-wall/`. The engine is shared with the other excavation wall app (`shared/shoring-*.js`). Rules and format: [README.md](README.md).

## Questions for the engineer

1. **Values not yet checked against the printed specifications.** They are inputs on the Factors tab, or stated in the notes. Please check them in AASHTO LRFD 10th Ed.:
   - passive resistance 0.75; tendon 0.80 (high-strength) and 0.90 (mild steel); flexure of the piles 0.90 (Table 11.5.7-1)
   - bond 1.00 when every anchor is proof tested. California's amendments give 0.65 in sand, 0.70 in clay and 0.50 in rock without tests
   - the Extreme Event I factors (EQ 1.0, LS 0.5). The Strength I factors 1.5, 1.35 and 1.75 agree with Caltrans' example of AASHTO LRFD 8th Ed.
   - least clay pressure: 0.25 of the effective overburden, 0.035 ksf per foot (Art. 3.11.5.6)
   - the diagrams for stiff and soft clay (Art. 3.11.5.7.2)
   - the earthquake increment spread evenly over H (Art. 11.8.6)
   - the 1.2 on the embedment of a cantilever wall (Art. 11.8.4.1). A wall with supports gets no such increase; the Basis tab has an input for one

## Engineer checks and decisions

- Check one design by hand or against another program before relying on the app. The home page says "in development" until then.
- Railroad limits: they are taken from the Caltrans manual's summary of the BNSF/UPRR guidelines (December 2021). Check them against the railroad's current edition before a submittal.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.
- Deflection on soil springs: compare one wall with measurements or another program (p-y) before relying on it next to a track or a building.

## Open

- **Sheet pile sizes:** PZC and PZ 35 / PZ 40 only. Other makers' shapes are entered by hand (Wall tab).
- Not designed here (stated in the app): anchor heads and wedges, bolts, splices, the separators between the channels of a wale, bending of a flange under a bracket, an anchor through a wale of one shape or straight on a soldier pile, the deadman's concrete, driving, ground settlement, dewatering, and the slope stability analysis itself (its safety factor is entered).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
