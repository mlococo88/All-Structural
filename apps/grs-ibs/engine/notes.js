/* apps/grs-ibs/engine/notes.js — the assumptions of the design, by section (window.GRSNotes): shown on the tab they belong to and printed in
   the matching section of the Report (CLAUDE.md §6). of(P, ab) -> { basis, loads, dia, external, internal, settle, layout, drawings } of strings. */
(function () {
  'use strict';
  function of(P) {
    const src = P.loads.src, steel = P.bridge.type === 'steel';
    return {
      basis: [
        'The method is FHWA-HRT-17-080 (June 2018), Design and Construction Guidelines for Geosynthetic Reinforced Soil Abutments and Integrated Bridge Systems, Chapter 4 (LRFD).',
        'AASHTO LRFD 10th Ed. (2024) has no article for a GRS-IBS. The nearest is Art. 11.10.11, bridge footings on MSE walls, which has the same 4 ksf service limit. Its longer reinforcement (commentary: 0.6(H + d) + 6.5 ft), pullout and connection checks are not applied: FHWA-HRT-17-080 §1.2 treats layers 12 in apart or less as a composite. The load factors, live load, concrete design and settlement are from AASHTO LRFD 10th Ed.',
        'One simple span on two GRS abutments. Forces are per foot of abutment, at right angles to the face, except where a total is given.',
        'Not designed here: scour, drainage, the wing walls\' own stability, the girder seat pads, the barrier and its connection, the abutment before the bridge is set, when nothing braces its top, the push of the approach on the end diaphragm as the bridge expands, and the twisting in plan of a skewed bridge.'
      ].concat(P.owner === 'ridot' ? ['RIDOT\'s Bridge Design Manual (2026) §16.8 also names Section 4.7 of the AASHTO Guide Specifications for Accelerated Bridge Construction (2018). That document was not used here: check it separately.'] : []),
      loads: [
        'The live load is the HL-93 reaction of the simple span with all design lanes loaded, spread over the whole strip (FHWA-HRT-17-080 §4.3.5.3.2). The girder apps\' own live load reactions are shown for comparison only.',
        'The dead load of the superstructure is the sum of the girder reactions at one abutment. The larger abutment is used for both.' + (src ? ' Received by hand-off; the values stay editable.' : ''),
        'The design lanes come from the clear roadway width (AASHTO LRFD Art. 3.6.1.1.1). A width received by hand-off runs between the barriers or curbs at the deck edges, so it includes any sidewalk. The pedestrian load is added to the lanes only when one is entered or received.',
        steel ? 'The girders\' DC from the Steel Bridge app can already hold the weight of its steel end cross-frames. The concrete end diaphragm is added to it here in full.' : 'The concrete end diaphragm is added to the girders\' DC here in full. Leave it out of the girder app.',
        'The strip is stiff enough to spread its load uniformly. Where its resultant is off the middle of the footing, the pressure acts on b − 2e.',
        'Braking, wind and temperature forces on the strip are not included, as in the guide: the approach fill behind the strip and friction on the bed carry them.'
      ],
      dia: [
        'The strip bends along the abutment as an inverted beam under a uniform bed pressure. The larger of two bounds is used: girders as rigid supports, and equal girder loads in equilibrium with the pressure.',
        'Stage 1: the footing alone carries the girders, deck forms and wet deck, before the end diaphragm is cast. Stage 2: the footing and the diaphragm act together under all loads. The joint between them is roughened to 1/4 in and crossed by the stirrups.',
        'The embedded girder ends, the deck above and the cheek walls are not counted in the strength of the strip.',
        'Bearing of the girder ends on the footing (pads or shims) is checked with the girder design or in the Elastomeric Bearing module.'
      ],
      external: [
        'Active pressure of the retained soil and of the surcharges acts over the full height, horizontal, without wall friction (Rankine). Cohesion of the retained soil and water pressure behind the abutment are not counted: the fill drains freely.',
        'The reinforced soil is a block of the base length B over the full height. The longer layers above are not counted (conservative).',
        'The bridge must not slide on its beds under braking and the push of an approach (AASHTO LRFD 10th Ed. Arts. 11.10.11, 11.6.3.6). The girders are cast into both end diaphragms, so the bridge and its two strips slide as one body. The moment of the braking force changes the bed pressure very little and is not counted. Forces from temperature are not counted: the approach moves with the bridge (FHWA-HRT-17-080 §6.3).',
        'Live loads are not counted as resistance. The road base\'s vertical load takes the EV load factor, as in the guide\'s examples.',
        'Difference from the guide: the weight of the facing is taken as adding to the eccentricity and the bearing pressure, because the facing stands on the toe side of the middle of the RSF. FHWA-HRT-17-080 Eq. 29 and its examples count its moment as resisting. The app\'s pressure is the larger (conservative): about 8.3 ksf against 7.8 ksf in the guide\'s Example 1.',
        'Eccentricity is not a design check of a GRS abutment (FHWA-HRT-17-080 §4.1.1). The conventional limit is shown for information.',
        'Global and compound stability need slope stability software. The safety factor found there is entered here and must be at least 1.5, which corresponds to a resistance factor of 0.65.'
      ],
      internal: [
        'The bearing resistance uses the primary spacing under the strip too: the extra layers of the bearing bed are not counted (conservative, as in the guide\'s examples).',
        'The lateral pressure of the bridge is taken under the middle of the strip, where it is largest, and the road base and traffic surcharges are taken over the whole width, with the bridge as the pressure above them (FHWA-HRT-17-080 §4.3.7.3.1).',
        'No pullout or connection check is made: with layers 12 in apart or less the guide requires none.',
        'The reduction factor of 2.25 on the ultimate strength covers creep, durability and installation damage.'
      ],
      settle: [
        'Movements are for service loads. The GRS compresses under the dead load as the bridge is built; its lateral movement follows from no change of volume.',
        'The foundation soil is loaded by the full service load on the RSF, a long strip of width B_RSF − 2e. The weight of the facing adds to e, unlike in the guide\'s Eq. 29 (conservative; see External stability). The compression of layers deeper than those entered is not counted.',
        'Settlement in time (consolidation rate, secondary compression) is not computed.' + (P.owner === 'ridot' ? ' RIDOT limits the settlement after construction (BDM 2026 §10.3.1), so its share of the total is entered.' : '')
      ],
      layout: [
        'The lengths of the reinforcement zones follow the cut slope less the clear distance, at most 0.7H below the top zone and 1.0H in the top zone, rounded down to 6 in and never shorter than the base (FHWA-HRT-17-080 §4.3.4).',
        'The quantities are for one abutment, to neat lines. The guide adds 10 % to every material for the estimate.',
        'Clearances over a road or railroad are compared as entered. This app does not hold the values of AREMA or of any railroad (AASHTO LRFD 10th Ed. Arts. 2.3.3.2 to 2.3.3.4).'
      ].concat(P.site.cross === 'rail' ? ['Lifting over the railroad, support of excavation beside the track and the railroad\'s right of way are not checked here.' + (P.owner === 'ridot' ? ' RIDOT asks for a load factor of 1.50 on lifting equipment over railroads unless the railroad sets another.' : '')] : [], P.owner === 'ridot' ? [
        'RIDOT\'s Bridge Design Manual (2026) is applied to GRS-IBS as follows. The 4 ft frost depth and the 2 ft footing thickness of §10.4.1 are written for spread footings: the depth is taken at the base of the RSF, the thickness at the concrete strip.',
        'RIDOT average height (§11.3.5): the facing height over the abutment, and the full height to the road over the wing walls, weighted by length.',
        'RIDOT inspection space (§2.2.1.3): the 3 ft clearance is measured from the grade in front of the wall, and the stem height for the shelf is the height of the facing. §11.3.5 also asks for inspection clearance above the berm in front of the footing, here the top of the wall, without a number: that is listed for review against 3 ft.'
      ] : []),
      drawings: [
        'The drawings are design layouts for a drafter to finish, not contract drawings. They are to scale from the same values as the calculations.'
      ]
    };
  }
  window.GRSNotes = { of };
})();
