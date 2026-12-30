# Pending: GRS-IBS Abutment Design

Open items, decisions for the engineer and notes from other chats for `apps/grs-ibs/`. Rules and format: [README.md](README.md).

## Engineer checks and decisions

- Check one design by hand or against another program before relying on the app. The home page and the app's footer say "in development" until then.
- **Decisions taken in GRSF, to confirm when convenient** (each is stated in the app): load factor 1.50 on the push of the approach where the owner gives none; full passive coefficient 6.13 (limit of MassDOT's curve; the charts of AASHTO LRFD 10th Ed. Art. 3.11.5.4 can give more); tan δ = 0.31 behind the diaphragm; construction surcharge = traffic surcharge outside Rhode Island.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- Not designed here (stated in the app's Basis of design): scour, drainage, wing wall stability, and the global stability analysis itself (its safety factor is entered).
- **Compression in the girders from the push of the approach** (End diaphragm tab, `tp.N`): shown, not checked. The girder apps do not take it in, and the connection from the diaphragm to the girder end is not designed.
- **Display, finished abutment that would overturn** (External stability, `ex.sig`, `ex.s3`): when the resultant falls outside the base the check fails, as it should, but its ratio shows as a dash and the note on the guide's sign shows a negative pressure. The tab Before the beams says it in words; do the same here.
- **RIDOT inspection space, question for the engineer or RIDOT:** §11.3.5 (2026) wants inspection clearance between the superstructure and the berm in front of the footing. Read as the top of the wall, 3 ft (§2.2.1.3) needs a taller strip than 2 ft. The app lists it for review; it does not fail on it.
- **[CALC] AASHTO LRFD Guide Specifications for Accelerated Bridge Construction (2018), Section 4.7.** RIDOT's manual (2026, §16.8) names it beside the FHWA guide. Engineer, 2026-12-30: does not have it. The app follows the FHWA guide and says, for a RIDOT bridge, that this document was not used. NCHRP Web-Only Document 242 (2018, free from the National Academies Press) is the draft it came from: compare its GRS-IBS provisions when it can be read.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
