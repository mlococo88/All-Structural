# Pending: Concrete Column Design

Open items, decisions for the engineer and notes from other chats for `apps/concrete-column/`. Rules and format: [README.md](README.md).

## Questions for the engineer

1. **AASHTO Extreme Event, resistance factor.** The app uses 0.9 for axial load and bending under every Extreme Event load. AASHTO gives 0.9 for columns in an earthquake in Seismic Zones 2 to 4 (Art. 5.11.4.1.2) and 1.0 for other extreme events. Recommendation: keep 0.9, and enter 1.0 on the Factors tab for collision, ice or the check flood if the owner allows it. The same question is open for Drilled Shaft Design.
2. **AASHTO confinement in Seismic Zones 3 and 4.** Art. 5.11.4.1.4 asks for one of two equations for rectangular ties. The app uses the larger result. Recommendation: keep the larger.
3. **ACI buckling stiffness.** The app takes the larger of Eqs. 6.6.4.4.4(a) and (b), as the code allows. spColumn uses (b) alone. For lightly reinforced columns (a) is larger, so the app magnifies less: in StructurePoint's sway example 162 against 173 kip-ft, and one combination that spColumn fails on the limit 1.4 passes (1.34 against 1.47). Recommendation: keep the larger, and add a choice on the Slenderness tab if you want results that match spColumn.
4. **Lap splices and development.** Not worked. Recommendation: the next addition, for both codes, with the lap zone on the drawings.

## Engineer checks and decisions

- Check one design by hand or against spColumn before relying on the app. The home page says "in development" until then.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.
- The factors start at the values of each code. The values for your owner go on the Factors tab.

## Open

- **Not covered (stated in the app):** lap splices, dowels and anchorage of the bars, plastic hinging and the shears from it, strong column and weak beam, torsion, bundled bars, prestress, hollow or irregular sections, walls, creep and shrinkage, fire, loads along the height of the column.
- **Commercial programs also have** irregular sections, moment-curvature, and a batch of several columns. Not in this app.
- **Load combinations:** the ACI factor 1.2 on fluid, earth and self-straining loads is not worked. The AASHTO set leaves out Strength II, Extreme Event III and IV, fatigue, water, ice, earth pressure and settlement. They can be entered as factored loads.
- **Loads from other tools:** those of Bridge Substructure Loading are not read, and the base reactions are not sent to Spread Footing (HANDOFF.md).
- **Sidesway:** one column at a time. The sums over the frame are entered as multiples of this column.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
