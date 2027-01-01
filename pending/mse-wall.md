# Pending: MSE Wall Design

Open items, decisions for the engineer and notes from other chats for `apps/mse-wall/`. Rules and format: [README.md](README.md).

## Questions for the engineer

1. **Values not yet checked against the printed specifications.** The app follows FHWA GEC 11 (August 2023), which is based on AASHTO LRFD 9th Ed. Please check these in the 10th Ed. Most are inputs on the Factors tab:
   - tension 0.75 (strips), 0.65 (bar mats on a rigid facing), 0.80 (geogrid, geotextile), 0.55 (geostrips); pullout 0.90 (steel), 0.70 (geosynthetics) (Table 11.5.7-1). They agree with the table as reprinted in Caltrans' amendments to the 10th Ed.
   - the Simplified Method for geosynthetics: 0.90 for tension and pullout (GEC 11 Table 22). The 10th Ed. table no longer lists it. Recommendation: use the Stiffness Method, which is the app's default
   - bearing 0.90 with the earthquake (Art. 11.5.8). GEC 11 uses 1.0
   - site factors F_pga and F_v (Tables 3.10.3.2-1 and -3): the 10th Ed. may give the seismic hazard in a different form. k_h can be entered
   - eccentricity limit L/3 on soil and 0.45L on rock (Art. 11.6.3.3). GEC 11 prints L/4 and 3L/8
   - scale factor α for geosynthetics, 0.8 for geogrid (Table 11.10.6.3.2-1). GEC 11 takes 1.0
2. **Coherent Gravity Method, load factor on the vertical part of the earth pressure.** GEC 11 Eq. 71 uses 1.50. Its worked examples use 1.35 for rupture. The app uses 1.50, which gives slightly more tension. Recommendation: keep 1.50.
3. **Stiffness Method with a slope behind.** The app uses the average height of the slope over 0.7H, as GEC 11 Eq. 94. The GEC 11 example uses the height at the back, which gives more tension (0.38 against 0.25 kip/ft in its top layer). Recommendation: keep the equation, and check it in Art. 11.10.6.2.1e.
4. **Earthquake combinations.** The app works both combinations of Art. 11.6.5.1. GEC 11 works only the first. Recommendation: keep both.

5. **Simplified Method, load factor on the live load above the wall.** FHWA (2009 and 2023) puts the factor of the soil, 1.35, on it in the tension of a layer. Caltrans' example (Bridge Design Practice 11.2.5.3) puts 1.75 on it. The app uses 1.35. In that example 1.75 gives 0.63 against 0.53 kip/ft in the top layer (19 percent more) and 2 percent more in the bottom layer. The Coherent Gravity and Stiffness Methods use 1.75 already. Recommendation: check it in the 10th Ed., Art. 11.10.6.2.1, and use 1.75 if the owner is Caltrans (it needs a new input).

## Engineer checks and decisions

- Check one design by hand or against another program before relying on the app. The home page says "in development" until then.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.
- The reinforcement types in a new project are examples. Enter the certified values of the product.

## Open

- **Not covered (stated in the app):** bridge footings on the reinforced soil, tiered walls, walls back to back, two-stage facings, a batter of 10° or more, closely spaced reinforcement worked as a composite, water in the fill and rapid drawdown, the limit equilibrium method, seismic displacement.
- **Entered, not worked:** global and compound stability (safety factors) and settlement.
- **Block facings:** the shear between courses and the toppling of the top courses are not checked.
- **Reinforcement:** one length for every layer. Uneven lengths (GEC 11 Section 5) are not offered.
- **Corrosion rates:** only the rates of GEC 11 Table 10 (standard and higher-quality fill). Caltrans uses 10 years of zinc, then 1.1 mils a year (Bridge Design Practice 11.2.5.3). An input for the rates would cover it.
- **Pullout of grids:** F* uses the transverse wire as entered, with no corrosion, as FHWA does. Caltrans takes the corroded wire. F* can be entered.
- **Barrier impact:** the barrier and its moment slab are not designed.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2027-01-01, from the Drilled Shaft Design chat: labels with a subscript on the Reinforcement types cards (T_ult, C_i) can break over two lines, because `g()` in `apps/mse-wall/ui/inputs.js` puts the text and its `<sub>` straight into a column flex label. Display only. Suggested fix: wrap the label text in a `<span>`, as `g()` in `apps/drilled-shaft/ui/inputs.js` does.
