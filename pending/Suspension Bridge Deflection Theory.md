# Pending: Suspension Bridge Deflection Theory

Open items, decisions for the engineer and notes from other chats for `Suspension Bridge Deflection Theory.html`. Rules and format: [README.md](README.md).

## Open items

- 2026-12-17: validate against the design tables of original plans (truss moments, cable pull h, deflections) on two or three bridges with stiffening trusses. Expect a close match (same theory); record the comparison here.
- 2026-12-17: trusses are simply supported in each span. Continuous stiffening trusses (over the towers) are not covered.
- 2026-12-22 (FVV): shear, deflection and truss member forces are now re-solved by the full theory at the governing placements; the value used is the larger of linearized and full (Analysis tab; option "full deflection theory", as moments already do). Engineer: keep the larger, or use the full value for these too? On the example the full value is mostly 0 to 4 % larger, at most 0.5 % smaller.
- 2026-12-22 (FVV) [CALC]: temperature shear is added to the member forces but not to the shear envelope table or the truss end reactions (as before). Add it there?
- 2026-12-17: wind (lateral system, chords) is not included; the rating uses Strength I only unless the owner asks (engineer, voice call).
- 2026-12-17: hanger socket bending fatigue (short hangers near midspan) not checked.
- 2026-12-17 (SFC): check the built-in ASTM A586 table (Grade 1, Class A coating throughout, 1/2 to 2 in, taken from a supplier's listing of the table) against the ASTM A586 edition of the bridge; add A603 rope and sizes above 2 in if wanted.
- 2026-12-17 (SFC): required factors of safety (defaults 2.5 main cable, 3.0 hangers) are inputs; confirm the owner's criteria.


- 2026-12-17 (TMEM): no dead-load member forces (truss swung free), no floor-beam load on verticals, no local chord bending, no wind chord forces. Warren verticals not computed.
- 2026-12-17 (HGEO): hanger lengths are geometric (no rope stretch, camber or fabrication allowances); hangers placed symmetric about each span's midpoint.
- 2026-12-19 (STG, #2105): the cable-only stage is the cable under its own weight with the saddles where they end up (H equal in all spans, linearized cable-length condition, within about 0.3 % of an exact length balance on the example). Saddle presetting / tower-top offsets, cable-band set-out and staged deck erection (partial dead load) are not modeled; add them if erection checks are wanted.
- 2026-12-19 (THM, #2106): truss end movements assume each simply supported truss is fixed at one end with expansion at the other (input: or split about the span center); bearings set at T_set; the cable and truss at the same uniform temperature; no temperature gradient (AASHTO 3.12.3). Confirm the bearing arrangement per bridge.
- 2026-12-19 (TWR, #2107): tower spring added (engineer: "add a tower spring"; closes the 2026-12-17 tower-restraint and RXN horizontal-force items). Open: the linearized influence lines use one H (H_w + the lane h of the main span) in every span to choose the placements (each placement is re-solved by the full theory with each span's own H); stage 1 (cable only) keeps the saddles free; the elevation drawing does not show the tower-top movement; the tower is a single spring per tower top (no saddle friction / sliding limit, no tower P-Δ).

## Notes from other chats
