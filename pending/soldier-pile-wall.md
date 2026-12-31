# Pending: Soldier Pile Wall Design

Open items, decisions for the engineer and notes from other chats for `apps/soldier-pile-wall/`. The engine is shared with the other excavation wall app (`shared/shoring-*.js`). Rules and format: [README.md](README.md).

## Questions for the engineer

1. **Values not yet checked against the printed specifications.** They are inputs on the Factors tab, or stated in the notes. Please check them in AASHTO LRFD 10th Ed.:
   - passive resistance 0.75; tendon 0.80 (high-strength) and 0.90 (mild steel); flexure of the piles 0.90 (Table 11.5.7-1)
   - bond 1.00 when every anchor is proof tested. California's amendments give 0.65 in sand, 0.70 in clay and 0.50 in rock without tests
   - apparent earth pressure load factor 1.35 (Table 3.4.1-2) and the Extreme Event I factors (EQ 1.0, LS 0.5)
   - least clay pressure: 0.25 of the effective overburden, 0.035 ksf per foot (Art. 3.11.5.6)
   - the diagrams for stiff and soft clay (Art. 3.11.5.7.2)
   - the earthquake increment spread evenly over H (Art. 11.8.6)
   - single piles: passive on 3b, none in the first 1.5b in clay, 9 s_u at most (Art. 3.11.5.6)
2. **Timber lagging:** half of the wall pressure is put on the timber, for arching. It is an input on the Lagging tab. Recommendation: keep 50 %.

## Engineer checks and decisions

- Check one design by hand or against another program before relying on the app. The home page says "in development" until then.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- **Timber thickness from the GEC 4 table:** not in the app yet, so the thickness comes from NDS 2018 only.
- Not designed here (stated in the app): connections, bearing plates and anchor heads, the deadman's concrete, driving, ground settlement, dewatering, and the slope stability analysis itself (its safety factor is entered).
- The wall is worked as statically determinate. A beam on soil springs (p-y) is not offered.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
