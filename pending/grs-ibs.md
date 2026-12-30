# Pending: GRS-IBS Abutment Design

Open items, decisions for the engineer and notes from other chats for `apps/grs-ibs/`. Rules and format: [README.md](README.md).

## Questions for the engineer

1. **[CALC] Sign of the facing's moment (FHWA-HRT-17-080 Eq. 29).** The guide adds the facing's moment as resisting, although the facing stands on the toe side of the middle of the RSF. The app takes it as overturning, which gives the larger eccentricity and pressure. In the guide's Example 1 the foundation pressure is then 8.32 ksf instead of 7.77 ksf. Recommended: keep the app's sign (conservative).
2. **[CALC] AASHTO LRFD Guide Specifications for Accelerated Bridge Construction (2018).** Rhode Island's manual names its Section 4.7 beside the FHWA guide. The text was not at hand, so nothing in the app comes from it. Provide it, or confirm that the FHWA guide alone is enough.

## Engineer checks and decisions

- Check one design by hand or against another program before relying on the app. The home page and the app's footer say "in development" until then.
- Open the DXF in AutoCAD or MicroStation: layers, text sizes and scale.

## Open

- Not designed here (stated in the app's Basis of design): scour, drainage, wing wall stability, the abutment before the bridge is set, and the global stability analysis itself (its safety factor is entered).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
