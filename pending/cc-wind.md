# Pending: Components and Cladding Wind

Open items, decisions for the engineer and notes from other chats for `apps/cc-wind/`. Rules and format: [README.md](README.md).

## Questions for the engineer

1. **Pressure on fins and sunshades.** ASCE 7 has no coefficient for them. The app puts the positive wall coefficient on one face and the negative wall coefficient on the other, as load case B of a parapet: net 2.4 near the corners and 2.1 elsewhere for small areas (h up to 60 ft), 2.7 and 1.8 above 60 ft. Recommendation: keep it, and enter a net coefficient from a wind tunnel test or the maker where there is one.
2. **Fins near the corners.** "All zones" is the starting choice, so every fin takes the corner pressure. Recommendation: keep it where one bracket detail is used for the whole building.
3. **Edition.** The app starts with ASCE 7-16. Recommendation: keep it until your building codes move to ASCE 7-22.

## Engineer checks and decisions

- **Compare the Coefficients tab with Figs. 30.3-1, 30.3-2A and 30.5-1 (ASCE 7-22: 30.4-1) in your copy before you rely on the app.** The figures could not be read here. Two values were not found in print: roof zone 1′ above 100 ft² (−0.9 to −0.4 at 1,000 ft²), and roof zone 3 as zone 2 behind a 3 ft parapet on a building above 60 ft. The fix log has the source of the others.
- The home page says "in development" until one building is checked by hand.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- **Entered by hand for now (kind "Other"):** gable, hip and monoslope roofs above 7° (above 10° for h over 60 ft), roof overhangs, attached canopies, open buildings, rooftop equipment, solar panels, signs. Roofs above 7° and overhangs are the next ones to build in: their curves need the figures of your copy, in both editions. ASCE 7-22 changed them.
- **Vibration and fatigue of fins** are not worked. The app says so. A check of the natural frequency could be added.
- **Not covered (stated in the app):** tornado loads of ASCE 7-22 Chapter 32, wind-borne debris, the coefficients that may be used between 60 ft and 90 ft in place of those of tall buildings.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
