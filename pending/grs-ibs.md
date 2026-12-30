# Pending: GRS-IBS Abutment Design

Open items, decisions for the engineer and notes from other chats for `apps/grs-ibs/`. Rules and format: [README.md](README.md).

## Engineer checks and decisions

- Check one design by hand or against another program before relying on the app. The home page and the app's footer say "in development" until then.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- Not designed here (stated in the app's Basis of design): scour, drainage, wing wall stability, and the global stability analysis itself (its safety factor is entered).
- **[CALC] Push of the approach on the end diaphragm as the bridge expands.** RIDOT's manual (2026, §11.3.3) designs semi-integral backwalls for the full passive pressure. The app takes only the active pressure. Decide the pressure for a wrapped approach first (FHWA-HRT-17-080 §6.3 reports that instrumented bridges behaved almost unrestrained).
- **[CALC] Twisting in plan of a skewed bridge** from the earth pressure on the two end diaphragms.
- **[CALC] The abutment before the bridge is set:** nothing braces its top, and a crane or beam launch may load it.
- **[CALC] AASHTO LRFD 10th Ed. Art. 11.10.11 side by side:** a table of what the MSE abutment rules would ask for (length, pullout, connection), for information.
- **RIDOT inspection space, question for the engineer or RIDOT:** §11.3.5 (2026) wants inspection clearance between the superstructure and the berm in front of the footing. Read as the top of the wall, 3 ft (§2.2.1.3) needs a taller strip than 2 ft. The app lists it for review; it does not fail on it.
- **[CALC] AASHTO LRFD Guide Specifications for Accelerated Bridge Construction (2018), Section 4.7.** RIDOT's manual (2026, §16.8) names it beside the FHWA guide. Engineer, 2026-12-30: does not have it. The app follows the FHWA guide and says, for a RIDOT bridge, that this document was not used. NCHRP Web-Only Document 242 (2018, free from the National Academies Press) is the draft it came from: compare its GRS-IBS provisions when it can be read.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
