# Pending: Components and Cladding Wind

Open items, decisions for the engineer and notes from other chats for `apps/cc-wind/`. Rules and format: [README.md](README.md).

## Questions for the engineer

1. **Pressure on fins and sunshades.** ASCE 7 has no coefficient for them. The app puts the positive wall coefficient on one face and the negative wall coefficient on the other, as load case B of a parapet: net 2.4 near the corners and 2.1 elsewhere for small areas (h up to 60 ft), 2.7 and 1.8 above 60 ft. Recommendation: keep it, and enter a net coefficient from a wind tunnel test or the maker where there is one.
2. **Fins near the corners.** "All zones" is the starting choice, so every fin takes the corner pressure. Recommendation: keep it where one bracket detail is used for the whole building.
3. **Internal pressure on overhangs.** The app adds it to the upward pressure, as the equation is written, though an open overhang has none. That adds 0.18 q_h. Recommendation: keep it, unless your office leaves it out.
4. **Edition.** The app starts with ASCE 7-16. Recommendation: keep it until your building codes move to ASCE 7-22.

## Engineer checks and decisions

- **Check the coefficients against the standard itself.** It takes Chapters 26 and 30 of ASCE 7-16 and ASCE 7-22, with their commentary. With them the figures under "Open" can be built in too.
- **Compare the Coefficients tab with the figures of your copy before you rely on the app.** The fix log has the source of each set. Weakest: roof zone 3 as zone 2 behind a 3 ft parapet on a building above 60 ft (from memory); roofs of buildings above 60 ft; canopies (read from the curves to about 0.02); what ASCE 7-22 is taken to keep from ASCE 7-16.
- The home page says "in development" until one building is checked by hand.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- **Figures this app does not have yet** (it names them, and takes coefficients entered by hand): overhangs of ASCE 7-16 hip roofs, Figs. 30.3-2F and 30.3-2I; single-slope roofs above 10°, Fig. 30.3-5B, and their overhangs; canopies on buildings above 60 ft, ASCE 7-22 Figs. 30.9-2A and 30.9-2B.
- **Zones of a single-slope roof** are not drawn. The pressures are worked for all of them.
- **Other kinds still entered by hand:** open buildings, stepped, multispan, sawtooth and domed roofs, rooftop equipment, solar panels, signs.
- **Vibration and fatigue of fins** are not worked. The app says so. A check of the natural frequency could be added.
- **Not covered (stated in the app):** tornado loads of ASCE 7-22 Chapter 32, wind-borne debris, the coefficients that may be used between 60 ft and 90 ft in place of those of tall buildings.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
