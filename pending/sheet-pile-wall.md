# Pending: Sheet Pile Wall Design

Open items, decisions for the engineer and notes from other chats for `apps/sheet-pile-wall/`. The engine is shared with the other excavation wall app (`shared/shoring-*.js`). Rules and format: [README.md](README.md).

## Questions for the engineer

1. **Values not yet checked against the printed specifications.** They are inputs on the Factors tab, or stated in the notes. Please check them in AASHTO LRFD 10th Ed.:
   - passive resistance 0.75; tendon 0.80 (high-strength) and 0.90 (mild steel); flexure of the piles 0.90 (Table 11.5.7-1)
   - bond 1.00 when every anchor is proof tested. California's amendments give 0.65 in sand, 0.70 in clay and 0.50 in rock without tests
   - apparent earth pressure load factor 1.35 (Table 3.4.1-2) and the Extreme Event I factors (EQ 1.0, LS 0.5)
   - least clay pressure: 0.25 of the effective overburden, 0.035 ksf per foot (Art. 3.11.5.6)
   - the diagrams for stiff and soft clay (Art. 3.11.5.7.2)
   - the earthquake increment spread evenly over H (Art. 11.8.6)
   - the 1.2 on the embedment of a cantilever wall (Art. 11.8.4.1). A wall with supports gets no such increase; the Factors tab has an input for one
2. **Tie rod on a deadman:** the app wants the rod within a sixth of the block's height of the middle of the pressure on it. This is the app's own rule. Recommendation: keep it.

## Engineer checks and decisions

- Check one design by hand or against another program before relying on the app. The home page says "in development" until then.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- **Sheet pile sizes:** no maker's table yet. Enter the properties per foot of wall from the maker's table (Wall tab).
- Not designed here (stated in the app): connections, bearing plates and anchor heads, the deadman's concrete, driving, ground settlement, dewatering, and the slope stability analysis itself (its safety factor is entered).
- The wall is worked as statically determinate. A beam on soil springs (p-y) is not offered.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
