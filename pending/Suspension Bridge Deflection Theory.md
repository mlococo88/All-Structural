# Pending: Suspension Bridge Deflection Theory

Open items, decisions for the engineer and notes from other chats for `Suspension Bridge Deflection Theory.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Asked 2026-12-22. Engineer, 2026-12-22: "add the questions to the pending log for each and we will address later". The tool runs as described until answered.

1. **[CALC] Shear, deflection and truss member forces: keep the larger of the linearized and full theory, or use the full theory alone?** On the example the full value is mostly 0 to 4 % larger and at most 0.5 % smaller. Recommended: keep the larger. Details: FVV below.
2. **[CALC] Add the temperature shear to the shear table and the truss end reactions?** It is in the member forces only. Recommended: yes, so that all three use the same shear.
3. **[CALC] Which chord do the floor beams frame into on your bridges, and should the dead floor-beam load be added to verticals without a hanger or a diagonal?** Now the top chord, live load only; on the example the dead load is about 200 kip. No recommendation: it depends on the plans. Details: TMEM below.
4. **[CALC] HS20 rating: a separate impact factor for the hangers?** One value serves the whole bridge now. MBE 4th Ed. 6B.6.4, I = 50/(L + 125) ≤ 30 %: up to 30 % at a hanger, about 2 % for a 2,000 ft main span. Recommended: yes, as a second input. Details: HS20T below.

## To check in past work (engineer)

- 2026-12-22: HS20 hanger loads worked before today used the lane load only. With the truck, the example goes from 63.8 to 67.2 kip at 50 ft hanger spacing and from 44.9 to 56.2 kip at 25 ft. HL-93 is not affected.

## Open items

- 2026-12-17: validate against the design tables of original plans (truss moments, cable pull h, deflections) on two or three bridges with stiffening trusses. Expect a close match (same theory); record the comparison here.
- 2026-12-17: trusses are simply supported in each span. Continuous stiffening trusses (over the towers) are not covered.
- 2026-12-22 (FVV): shear, deflection and truss member forces are now re-solved by the full theory at the governing placements; the value used is the larger of linearized and full (Analysis tab; option "full deflection theory", as moments already do). Which one to keep: question 1 above.
- 2026-12-17: wind (lateral system, chords) is not included; the rating uses Strength I only unless the owner asks (engineer, voice call).
- 2026-12-17: hanger socket bending fatigue (short hangers near midspan) not checked.
- 2026-12-17 (SFC): check the built-in ASTM A586 table (Grade 1, Class A coating throughout, 1/2 to 2 in, taken from a supplier's listing of the table) against the ASTM A586 edition of the bridge; add A603 rope and sizes above 2 in if wanted.
- 2026-12-17 (SFC): required factors of safety (defaults 2.5 main cable, 3.0 hangers) are inputs; confirm the owner's criteria.


- 2026-12-17 (TMEM): no dead-load member forces (truss swung free), the direct floor-beam load is not added to verticals governed by panel shear, no local chord bending, no wind chord forces. Verticals with only a panel-point load (Warren; midspan of a Pratt web) are computed since 2026-12-22 (WVT) for live load, floor beams at the top chord by default; the dead floor-beam load w_d·p is not added where no hanger attaches at the joint. Chord and dead load: question 3 above.
- 2026-12-17 (HGEO): hanger lengths are geometric (no rope stretch, camber or fabrication allowances); hangers placed symmetric about each span's midpoint.
- 2026-12-19 (STG, #2105): the cable-only stage is the cable under its own weight with the saddles where they end up (H equal in all spans, linearized cable-length condition, within about 0.3 % of an exact length balance on the example). Saddle presetting / tower-top offsets, cable-band set-out and staged deck erection (partial dead load) are not modeled; add them if erection checks are wanted.
- 2026-12-19 (THM, #2106): truss end movements assume each simply supported truss is fixed at one end with expansion at the other (input: or split about the span center); bearings set at T_set; the cable and truss at the same uniform temperature; no temperature gradient (AASHTO 3.12.3). Confirm the bearing arrangement per bridge.
- 2026-12-19 (TWR, #2107): tower spring added (engineer: "add a tower spring"; closes the 2026-12-17 tower-restraint and RXN horizontal-force items). Open: stage 1 (cable only) keeps the saddles free; the tower is a single spring per tower top (no saddle friction / sliding limit, no tower P-Δ).
- 2026-12-22 (HS20T): with HS20-44 selected, impact is off until its box is ticked (as before), and applies equally to the truck and the lane loading. MBE 4th Ed. 6B.6.4 adds impact to the live load used for rating, up to 30 % at a hanger's short loaded length (I = 50/(L + 125) ≤ 30 %) against about 2 % for the 2,000 ft main span; one IM value serves both. Separate impact for the hangers: question 4 above.

## Notes from other chats
