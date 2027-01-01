# Pending: Drilled Shaft Design

Open items, decisions for the engineer and notes from other chats for `apps/drilled-shaft/`. Rules and format: [README.md](README.md).

## Questions for the engineer

1. **Extreme Event, resistance factor of the concrete.** The app uses 0.9 for axial load and bending under every Extreme Event load. AASHTO gives 0.9 for columns in an earthquake in Seismic Zones 2 to 4 (Art. 5.11.4.1.2) and 1.0 for other extreme events. Recommendation: keep 0.9, and enter 1.0 for ice, collision or the check flood if you want it.
2. **Weight of the shaft in compression.** Not added to the factored loads, as in the examples of GEC 10. Adding it takes 1.25 times the effective weight (162 kip on the 818 kip of the starting project). Recommendation: keep it off unless the owner asks for it; the switch is on the Loads tab.
3. **Shear, legs of a hoop.** The app counts both legs (A_v = 2A_b). The GEC 10 example counts one. Recommendation: keep both.

## Engineer checks and decisions

- Check one design by hand or against LPILE and SHAFT before relying on the app. The home page says "in development" until then.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.
- GEC 10 (2018) follows an edition before the 10th. Its resistance factors were compared with Table 10.5.5.2.4-1; the values for your owner are on the Factors tab.

## Open

- **Not covered (stated in the app):** belled and battered shafts, torsion, confinement steel (Art. 5.6.4.6) and seismic detailing (Art. 5.11), anchorage of the bars in the cap, the permanent casing as part of the strength, drag load of liquefaction, lateral spreading, swelling soil, karst.
- **Group settlement** is not worked. An equivalent footing would cover it.
- **Load combinations:** the loads are typed in, one row each. The foundation loads that the Abutment and Substructure apps send (HANDOFF.md, `foundationLoads`) are not read yet.
- **Soil from the Pile Designer** is not copied across. Its layers hold fewer properties than this app needs.
- **Side shear and base shear** of short, wide shafts are not counted in the lateral analysis.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
