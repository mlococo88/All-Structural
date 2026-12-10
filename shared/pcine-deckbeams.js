/* shared/pcine-deckbeams.js — PCI Northeast solid deck beams and their closure joints (window.SharedPcine).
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
   beams()  the 16 beams [{ name: 'SDB48-15', wNom: 48, w: 47.5, h, A, I, yb, plf }]; beam(name) one of them (or null). */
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
  window.SharedPcine = Object.freeze({ DOC, KEY, JOINT, UHPC_WC, SDB, beams, beam, joint, jointLoads });
})();
