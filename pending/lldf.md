# Pending: LL & DL Distribution

Open items, decisions for the engineer and notes from other chats for `lldf.html`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- MassDOT Case II (3.5.3.11), engineer 2026-12-03: kept shown only (Strength II), worked in the printed report since LLC2. Planned: a cross-tool PR sending g_II to the Steel and PS apps as its own Strength II factor (a new handoff field, §5 review; a Strength II Case II combination in each receiving app, §4).
  - Engineer 2026-12-08: the cross-tool g_II hand-off stays a **future update**.
- PCI Northeast deck beams (type `sdb`, PCINE-SDB 2026-12-10; fixlog/lldf.md), for the engineer:
  - **Closure-joint dead load:** the Dead load tab does not add the joint concrete automatically for type `sdb` (a note says to add it as DC1 line loads). Prestressed Bridge Design computes it per beam (PCINE-SDB-2). Add an automatic DC1 row here too?
  - **Fascia X:** DB 06's figure labels X "distance from centerline of fascia beam to centerline of joint", its text defines the strip from the barrier's inside face to the joint (followed: X = o − r + S_1/2). Confirm.
  - **Edge strip:** AASHTO 4.6.2.1.4b (edge strip ≤ half a strip or 72 in) is not part of DB 06 and is not checked. Add it as a check?

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Done for three examples from the local PDFs (LLVER, fixlog/lldf.md; pinned in tests/engine/lldf-published.test.mjs): (1) FHWA LRFD Design Example for a Prestressed Concrete Girder Superstructure Bridge (Task Order DTFH61-02-T-63032, 2nd Ed. 1998 + interims), Design Step 5.1, pp. 5-1 to 5-9 (also in FHWA-NHI-15-058, Step 5.1, same numbers); (2) FHWA Steel Bridge Design Handbook Design Example 2A, FHWA-IF-12-052 Vol. 21 (5th Ed. 2010), Sec. 5.2, pp. 15-25; (3) FHWA-NHI-15-058 (7th Ed. 2014) steel example, Design Step 3.5, pp. 3-24 to 3-30. Every published factor matched (K_g; interior moment, shear and fatigue; shear skew correction; exterior lever rule, e-factors, rigid section; design values). Explained differences, none a [CALC] item: the app takes N_L = 4 on the PS example's 52-ft roadway (the example uses 3 lanes; the 4th does not govern); the app applies the shear skew factor to the rigid check (not governing); Example 2A writes the shear e-factor as 0.60 + d_e/9.1 (0.820) where Table 4.6.2.2.3b-1 has d_e/10 (0.800, as the app; not governing). Still open: the PCI Bridge Design Manual examples (no copy on disk). The live-load deflection factor (Example 2A, 5.2.1.4: 0.500) is checked through its inputs only (the page's deflDF is not callable in Node; tests/smoke/lldf-defl.mjs drives it).
