/* shared/pcine-deckbeams.js — PCI Northeast solid, box and spread box deck beams and their closure joints (window.SharedPcine).
   Classic script, no DOM. Created 2026-12-10 (PCINE-SH, engineer: "the shared library makes most sense"): the beam table and the
   closure-joint geometry were in apps/ps-bridge (engine/sections.js PCINE_SDB, engine/pcine.js joint (PCINE-FD form) / KEY / JOINT / UHPC_WC); moved here,
   value for value, so that lldf.html (LL & DL Distribution, type sdb) and Prestressed Bridge Design use one copy. Loaded by lldf.html and
   apps/ps-bridge/index.html (before engine/sections.js). fixlog/shared-pcine-deckbeams.md.

   Source: PCI Northeast, "Northeast Deck Beam Guide Details", PCINER-25-DB, 1st Ed., issue date 12/15/2025:
     sheet DB 03 "Section properties - solid deck beams": SDB  = [W series, W (in), rows [D (in), A (in²), I (in⁴), y_b (in), weight (plf)]]
       as printed (interior beams; sheet note 7: fascia beams about the same). The printed weight of SDB48-21, 1,051 plf, is not
       A × 150 pcf = 1,017 plf (every other row is, within 0.5 plf): kept as printed in plf only; the apps take the self-weight as A w_c.
     sheet DB 09 "Solid deck beam and box deck beam closure joint connections": KEY = the shear-key recess (in): t = ¾ in deep, from
       top = 3⅛ in below the top to bot = 3¾ in above the bottom; JOINT = the recommended joint widths: conventional concrete (4 ksi,
       hooked #5 bars) 13½ to 18 in, UHPC (straight #5 bars) 7 to 12 in. UHPC_WC = 0.155 kcf, the UHPC unit weight for loads (app's default).

   joint(S, b, h, bn, hn)  one closure joint of a bay of spacing S (ft) between a beam of width b, depth h (in) and its neighbour of width
     bn, depth hn (in; blank = the same as the first beam: DB 02) (PCINE-FD, Prestressed Bridge Design, 2026-12-10: varying widths):
       J   = 12 S − b/2 − b_n/2                    the joint width at the top (in)
       h_j = min(h, h_n)                           the joint as deep as the shallower beam
       h_k = h_j − a_t − a_b − t_k                 the mean height of each shear-key recess trapezoid (in) (¾ × ¾ in chamfers)
       A   = J h_j + 2 t_k h_k                     the joint's area (in²): the full depth plus the two recesses (the beams' other ¾ in
                                                   chamfers ignored, < 1 in² a joint)
       c   = b/2 + J/2                             the joint's centerline from the first beam's centerline (in)
     returns { S, J, b, bn, h, hk, c, A }. With bn, hn blank: J = 12 S − b, A = J h + 2 t_k h_k.
   jointLoads(bays, b, h, wc)  each beam's share of the closure-joint concrete (klf): bays = the N_b − 1 spacings (ft), wc (kcf):
       w_i = (A_left + A_right) / 2 / 144 × w_c     each beam carries half of each joint beside it (a fascia beam half of one)
     returns { joints: [joint per bay], w: [per beam] }.
   beams()  the 16 beams [{ name: 'SDB48-15', wNom: 48, w: 47.5, h, A, I, yb, plf }]; beam(name) one of them (or null).

   PCINE-BOX (2026-12-22): the box deck beams (BDB) and spread box deck beams (SBDB) of the same guide:
     sheet DB 04 "Section properties - box deck beams" (BDB) and DB 05 "... spread box deck beams" (SBDB), the same columns as SDB, as printed.
     sheet DB 01, the shapes: BOXG = { bot 5½ in bottom flange, web 5¾ in (side face to void; 5 in at the BDB's shear-key recess), top 8½ in top
       flange, ch 3 in void chamfers (3 × 3), key ¾ in }; the void is b − 11½ in wide. SBDB: the sides are recessed ¾ in over the top 8½ in.
     TWO DIFFERENCES INSIDE THE GUIDE (checked for all 56 rows by the shoelace formula, tests/engine/shared-pcine-deckbeams.test.mjs):
       (a) DB 01 dimensions the BDB's top flange 6½ in (interior beam), but the A, I and y_b DB 04 prints are those of an 8½ in top flange
           (A and y_b within 0.25 %, I within 0.03 %); with 6½ in, A is 6 to 9 % and I 2 to 5 % lower. TOP_BDB_DB01 = 6.5.
       (b) the printed I of BDB40-24 (40,028) and BDB36-30 (68,774) do not fit that outline (−4.7 %, −1.4 %; every other row within 0.03 %),
           and the printed S_t, S_b follow from them: FIX has the outline's I, 42,016 and 69,773 in⁴; boxes() gives I = the outline's and
           Ip = the printed value for these two (Ip = null for the others). DB 05 agrees with DB 01 in all 28 rows (0.1 %).
   boxes()  the 56 beams [{ name, kind: 'box' | 'spread', wNom, w, h, A, I, Ip, yb, plf }]; box(name) one of them (or null).
   jointSpread(S, b, bn)  one closure joint between two spread box deck beams (sheet DB 09 "Spread box beam connections"): as deep as the 8½ in
     flange, between the faces recessed t = ¾ in:
       J = 12 S − (b/2 − t) − (b_n/2 − t),  A = 8.5 J,  c = b/2 − t + J/2 (its centerline from the first beam's centerline)
     returns { S, J, b, bn, h: 8.5, hk: 0, c, A, spread: true }.
   JOINT_SPREAD  the joint widths of the spread boxes (DB 09): conventional 13½ in or more (hooked #5; no maximum), UHPC 7 to 12 in. */
(function () {
  'use strict';
  const DOC = { name: 'Northeast Deck Beam Guide Details', id: 'PCINER-25-DB', ed: '1st Ed.', issued: '12/15/2025', by: 'PCI Northeast' };
  const KEY = { top: 3.125, bot: 3.75, t: 0.75 };
  const JOINT = { conv: { min: 13.5, max: 18, name: 'conventional concrete (4 ksi), hooked bars' }, uhpc: { min: 7, max: 12, name: 'UHPC, straight bars' } };
  const UHPC_WC = 0.155;
  const SDB = [['48', 47.5, [[12, 562, 6823, 5.99, 585], [15, 700, 13292, 7.49, 729], [18, 839, 22912, 8.99, 874], [21, 976, 36309, 10.49, 1051]]],
    ['44', 43.5, [[12, 514, 6247, 5.99, 535], [15, 640, 12167, 7.49, 667], [18, 766, 20970, 8.99, 798], [21, 892, 33222, 10.49, 929]]],
    ['40', 39.5, [[12, 466, 5671, 5.99, 485], [15, 580, 11042, 7.49, 604], [18, 694, 19026, 8.99, 723], [21, 808, 30135, 10.49, 842]]],
    ['36', 35.5, [[12, 418, 5095, 5.99, 435], [15, 520, 9917, 7.49, 542], [18, 622, 17082, 8.99, 648], [21, 724, 27048, 10.49, 754]]]];
  const LIST = [];
  SDB.forEach(([s, w, rows]) => rows.forEach(([h, A, I, yb, plf]) => LIST.push(Object.freeze({ name: `SDB${s}-${h}`, wNom: +s, w, h, A, I, yb, plf }))));
  const beams = () => LIST.slice();
  const beam = name => LIST.find(b => b.name === name) || null;
  /* PCINE-BOX: sheets DB 04 (BDB) and DB 05 (SBDB) as printed: [W series, W, [[D, A, I, y_b, weight (plf)], ...]] */
  const BDB = [['48', 47.5, [[24, 771, 50282, 12.65, 803], [27, 802, 69295, 14.33, 835], [30, 832, 91863, 15.99, 867], [33, 862, 118136, 17.64, 898], [36, 892, 148252, 19.28, 929], [39, 922, 182351, 20.92, 960], [42, 952, 220570, 22.54, 992]]],
    ['44', 43.5, [[24, 716, 46160, 12.62, 746], [27, 746, 63673, 14.29, 777], [30, 776, 84505, 15.94, 808], [33, 806, 108798, 17.58, 840], [36, 836, 136690, 19.21, 871], [39, 866, 168318, 20.83, 902], [42, 896, 203821, 22.45, 933]]],
    ['40', 39.5, [[24, 660, 40028, 12.58, 688], [27, 690, 58047, 14.24, 719], [30, 720, 77143, 15.88, 750], [33, 750, 99454, 17.51, 781], [36, 780, 125117, 19.13, 813], [39, 810, 154272, 20.74, 844], [42, 840, 187054, 22.34, 875]]],
    ['36', 35.5, [[24, 604, 37893, 12.54, 629], [27, 634, 52418, 14.18, 660], [30, 664, 68774, 15.81, 692], [33, 694, 90100, 17.43, 723], [36, 724, 113533, 19.03, 754], [39, 754, 140210, 20.63, 785], [42, 784, 170267, 22.23, 817]]]];
  const SBDB = [['48', 47.5, [[24, 785, 50102, 12.54, 818], [27, 820, 69206, 14.19, 854], [30, 854, 91962, 15.83, 890], [33, 888, 118529, 17.46, 925], [36, 923, 149065, 19.08, 961], [39, 957, 183728, 20.69, 997], [42, 992, 222676, 22.29, 1033]]],
    ['44', 43.5, [[24, 729, 45964, 12.50, 759], [27, 763, 63574, 14.14, 795], [30, 798, 84589, 15.77, 831], [33, 832, 109170, 17.39, 867], [36, 867, 137474, 19.00, 903], [39, 901, 169658, 20.60, 939], [42, 936, 205881, 22.19, 975]]],
    ['40', 39.5, [[24, 673, 41823, 12.45, 701], [27, 707, 57936, 14.08, 736], [30, 742, 77209, 15.70, 773], [33, 776, 99801, 17.30, 808], [36, 811, 125869, 18.90, 845], [39, 845, 155571, 20.49, 880], [42, 880, 189063, 22.08, 917]]],
    ['36', 35.5, [[24, 617, 37679, 12.39, 643], [27, 651, 52293, 14.01, 678], [30, 686, 69820, 15.61, 715], [33, 720, 90420, 17.21, 750], [36, 755, 114248, 18.79, 786], [39, 789, 141463, 20.37, 822], [42, 824, 172219, 21.95, 858]]]];
  const FIX = { 'BDB40-24': 42016, 'BDB36-30': 69773 };
  const BOXG = Object.freeze({ bot: 5.5, web: 5.75, top: 8.5, ch: 3, key: 0.75 }), TOP_BDB_DB01 = 6.5;
  const JOINT_SPREAD = { conv: { min: 13.5, max: null, name: 'conventional concrete (4 ksi), hooked bars (straight bars in a wide joint)' }, uhpc: JOINT.uhpc };
  const BOXES = [];
  [['BDB', 'box', BDB], ['SBDB', 'spread', SBDB]].forEach(([pre, kind, T]) => T.forEach(([s, w, rows]) => rows.forEach(([h, A, Ip, yb, plf]) => { const name = `${pre}${s}-${h}`, fx = FIX[name];
    BOXES.push(Object.freeze({ name, kind, wNom: +s, w, h, A, I: fx || Ip, Ip: fx ? Ip : null, yb, plf })); })));
  const boxes = () => BOXES.slice();
  const box = name => BOXES.find(b => b.name === name) || null;
  function jointSpread(S, b, bn) {
    bn = bn > 0 ? bn : b; const t = BOXG.key, J = 12 * S - (b / 2 - t) - (bn / 2 - t);
    return { S, J, b, bn, h: BOXG.top, hk: 0, c: b / 2 - t + J / 2, A: BOXG.top * J, spread: true };
  }
  function joint(S, b, h, bn, hn) {
    bn = bn > 0 ? bn : b; hn = hn > 0 ? hn : h;
    const J = 12 * S - b / 2 - bn / 2, hj = Math.min(h, hn), hk = hj - KEY.top - KEY.bot - KEY.t;
    return { S, J, b, bn, h: hj, hk, c: b / 2 + J / 2, A: J * hj + 2 * KEY.t * hk };
  }
  function jointLoads(bays, b, h, wc) {
    const J = (bays || []).map(S => joint(+S, b, h)), n = J.length + 1;
    const w = Array.from({ length: n }, (_, i) => ((i > 0 ? J[i - 1].A : 0) + (i < n - 1 ? J[i].A : 0)) / 2 / 144 * wc);
    return { joints: J, w };
  }
  window.SharedPcine = Object.freeze({ DOC, KEY, JOINT, UHPC_WC, SDB, beams, beam, joint, jointLoads, BDB, SBDB, FIX, BOXG, TOP_BDB_DB01, JOINT_SPREAD, boxes, box, jointSpread });
})();
