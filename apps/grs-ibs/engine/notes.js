/* apps/grs-ibs/engine/notes.js — the assumptions of the design, by section (window.GRSNotes): shown on the tab they belong to and printed in
   the matching section of the Report (CLAUDE.md §6). of(P, ab) -> { basis, loads, dia, external, internal, settle, stage, layout, drawings } of strings. */
(function () {
  'use strict';
  function of(P) {
    const src = P.loads.src, steel = P.bridge.type === 'steel', ri = P.owner === 'ridot', pm = window.GRSThermal.modeOf(P);
    return {
      basis: [
        'The method is FHWA-HRT-17-080 (June 2018), Design and Construction Guidelines for Geosynthetic Reinforced Soil Abutments and Integrated Bridge Systems, Chapter 4 (LRFD).',
        'AASHTO LRFD 10th Ed. (2024) has no article for a GRS-IBS. The nearest is Art. 11.10.11, bridge footings on MSE walls, which has the same 4 ksf service limit. Its longer reinforcement (commentary: 0.6(H + d) + 6.5 ft), pullout and connection checks are not applied: FHWA-HRT-17-080 §1.2 treats layers 12 in apart or less as a composite. They are set beside this design on the Reinforced soil tab, for comparison only. The load factors, live load, concrete design and settlement are from AASHTO LRFD 10th Ed.',
        'One simple span on two GRS abutments. Forces are per foot of abutment, at right angles to the face, except where a total is given.',
        'Not designed here: scour, drainage, the wing walls\' own stability, the girder seat pads, the barrier and its connection, and the connection that carries the push of the approach from the end diaphragm into the girder ends.'
      ].concat(P.owner === 'ridot' ? ['RIDOT\'s Bridge Design Manual (2026) §16.8 also names Section 4.7 of the AASHTO Guide Specifications for Accelerated Bridge Construction (2018). That document was not used here: check it separately.'] : []),
      loads: [
        'The live load is the HL-93 reaction of the simple span with all design lanes loaded, spread over the whole strip (FHWA-HRT-17-080 §4.3.5.3.2). The girder apps\' own live load reactions are shown for comparison only.',
        'The dead load of the superstructure is the sum of the girder reactions at one abutment. The larger abutment is used for both.' + (src ? ' Received by hand-off; the values stay editable.' : ''),
        'The design lanes come from the clear roadway width (AASHTO LRFD Art. 3.6.1.1.1). A width received by hand-off runs between the barriers or curbs at the deck edges, so it includes any sidewalk. The pedestrian load is added to the lanes only when one is entered or received.',
        steel ? 'The girders\' DC from the Steel Bridge app can already hold the weight of its steel end cross-frames. The concrete end diaphragm is added to it here in full.' : 'The concrete end diaphragm is added to the girders\' DC here in full. Leave it out of the girder app.',
        'The strip is stiff enough to spread its load uniformly. Where its resultant is off the middle of the footing, the pressure acts on b − 2e.',
        'Braking, wind and temperature forces do not change the pressure on the bed here, as in the guide: the approach fill behind the strip and friction on the bed carry them. Braking is checked under External stability, and the push of the approach as the bridge expands under End diaphragm.'
      ],
      dia: [
        'The strip bends along the abutment as an inverted beam under a uniform bed pressure. The larger of two bounds is used: girders as rigid supports, and equal girder loads in equilibrium with the pressure.',
        'Stage 1: the footing alone carries the girders, deck forms and wet deck, before the end diaphragm is cast. Stage 2: the footing and the diaphragm act together under all loads. The joint between them is roughened to 1/4 in and crossed by the stirrups.',
        'The embedded girder ends, the deck above and the cheek walls are not counted in the strength of the strip.',
        'Bearing of the girder ends on the footing (pads or shims) is checked with the girder design or in the Elastomeric Bearing module.',
        'As the bridge expands, its end diaphragm is pushed into the approach. FHWA-HRT-17-080 has no check for this: it reports that instrumented bridges moved almost freely (§6.3) and takes the pressure of the wrapped approach as negligible (§2.1). The check here is a conservative addition.' ,
        pm === 'full' ? `The push is ${ri ? 'the full passive pressure, as RIDOT asks for semi-integral backwalls (BDM 2026 §11.3.3)' : 'the full passive pressure, as chosen'}, whatever the movement. ${P.therm.Kp > 0 ? 'Its coefficient is as entered.' : 'Its coefficient, 6.13, is the limit of MassDOT\'s curve for compacted gravel (LRFD Bridge Manual §3.10.8). With a very dense fill and wall friction, the charts of AASHTO LRFD Art. 3.11.5.4 can give more: enter that value to use it.'}`
          : pm === 'rest' ? 'The push is taken at rest. RIDOT\'s manual (BDM 2026 §11.3.2) allows this at integral abutments where the factored expansion is less than 0.5 in.' : 'The push follows the movement by MassDOT\'s curve for compacted gravel (LRFD Bridge Manual §3.10.8), between at rest and full passive. The fill is taken as loose behind the strip. The wrapped layers push less.',
        `The load factor on this push is ${window.GRSThermal.gammaOf(P).toFixed(2)}. AASHTO LRFD 10th Ed. lists none for passive pressure in Table 3.4.1-2; Table 3.4.1-6 gives 1.00 for forces from temperature.`,
        'The diaphragm bends between the girders as a horizontal beam, at 80 % of the simple span moment (MassDOT LRFD Bridge Manual §3.10.8). Every foot of its height is checked for the pressure at the bottom of the strip. Its side face bars run past the girders, through holes in the webs, on both faces.'
      ],
      external: [
        'Active pressure of the retained soil and of the surcharges acts over the full height, horizontal, without wall friction (Rankine). Cohesion of the retained soil and water pressure behind the abutment are not counted: the fill drains freely.',
        'The reinforced soil is a block of the base length B over the full height. The longer layers above are not counted (conservative).',
        'The bridge must not slide on its beds under braking and the push of an approach (AASHTO LRFD 10th Ed. Arts. 11.10.11, 11.6.3.6). The girders are cast into both end diaphragms, so the bridge and its two strips slide as one body. The moment of the braking force changes the bed pressure very little and is not counted. Forces from temperature are not counted in this sliding check: the pushes at the two ends balance along the bridge.'
      ].concat(P.bridge.skew ? ['On a skewed bridge the pushes of the two approaches are not in line, so they turn the bridge in plan. Neither FHWA-HRT-17-080 nor AASHTO gives a check. The one here is statics: the pushes of the expanding bridge (End diaphragm tab), held by friction on the backs of the diaphragms and on the two beds. Wing walls and cheek walls are not counted as holding it.'] : [], [
        'Live loads are not counted as resistance. The road base\'s vertical load takes the EV load factor, as in the guide\'s examples.',
        'Difference from the guide: the weight of the facing is taken as adding to the eccentricity and the bearing pressure, because the facing stands on the toe side of the middle of the RSF. FHWA-HRT-17-080 Eq. 29 and its examples count its moment as resisting. The app\'s pressure is the larger (conservative): about 8.3 ksf against 7.8 ksf in the guide\'s Example 1.',
        'Eccentricity is not a design check of a GRS abutment (FHWA-HRT-17-080 §4.1.1). The conventional limit is shown for information.',
        'Global and compound stability need slope stability software. The safety factor found there is entered here and must be at least 1.5, which corresponds to a resistance factor of 0.65.'
      ]),
      internal: [
        'The bearing resistance uses the primary spacing under the strip too: the extra layers of the bearing bed are not counted (conservative, as in the guide\'s examples).',
        'The lateral pressure of the bridge is taken under the middle of the strip, where it is largest, and the road base and traffic surcharges are taken over the whole width, with the bridge as the pressure above them (FHWA-HRT-17-080 §4.3.7.3.1).',
        'No pullout or connection check is made: with layers 12 in apart or less the guide requires none.',
        'The reduction factor of 2.25 on the ultimate strength covers creep, durability and installation damage.',
        'The comparison with AASHTO\'s MSE abutment rules changes no result and no status in this app. In it, the height d of the approach is taken from the bottom of the strip to the road (Art. C11.10.11 does not define d), and pullout uses the default factors for a geotextile.'
      ],
      settle: [
        'Movements are for service loads. The GRS compresses under the dead load as the bridge is built; its lateral movement follows from no change of volume.',
        'The foundation soil is loaded by the full service load on the RSF, a long strip of width B_RSF − 2e. The weight of the facing adds to e, unlike in the guide\'s Eq. 29 (conservative; see External stability). The compression of layers deeper than those entered is not counted.',
        'Settlement in time (consolidation rate, secondary compression) is not computed.' + (P.owner === 'ridot' ? ' RIDOT limits the settlement after construction (BDM 2026 §10.3.1), so its share of the total is entered.' : '')
      ],
      stage: [
        'This stage is the abutment built up to the bearing bed, with the soil behind it at the same level. There is no strip, bridge or approach on it. FHWA-HRT-17-080 checks the finished abutment only, and leaves this stage to the engineer (§4.1.1).',
        'Loads of the construction take a load factor of 1.50 (AASHTO LRFD 10th Ed. Art. 3.4.2.1). ' + (P.stage.q != null ? 'The surcharge is as entered.' : ri ? 'The surcharge is 600 psf, the least RIDOT asks for (BDM 2026 §3.2.2). Enter more if the equipment is heavier.' : 'The surcharge is taken as the traffic surcharge behind the finished abutment. No code value is given for it.'),
        'The crane takes the place of the surcharge, not added to it. One outrigger pad is checked, with its whole load at the place entered. Its thrust and its weight are spread 2 vertical to 1 horizontal (AASHTO LRFD 10th Ed. Art. 3.11.6.3).',
        'The crane itself, its mats and its own stability are the contractor\'s design. Loads close beside each other, such as the two tracks of a crawler, add up in the ground: enter their total load on their total area.',
        'Not checked here: global stability of this stage, wind, a beam launch, and one approach filled before the other. Fill both approaches evenly' + (ri ? ', and say so on the drawings (BDM 2026 §11.3.3).' : '.')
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
