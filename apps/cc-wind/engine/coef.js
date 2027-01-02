/* apps/cc-wind/engine/coef.js — the external pressure coefficients GC_p of ASCE 7 Chapter 30 (window.CWCoef). No DOM. Created 2027-01-02.
   A curve is a list of points [A (ft2), GC_p]: straight lines against log10 of the effective wind area A, constant before the first and after the last point, as the figures are drawn.
     FIG[ed][k] = { fig, name }   the figure of the edition for the set k; SETS[k] = { wall | roof zones: curve }
     at(pts, A) -> { v, a, b }   the coefficient, and the two points it lies between (null: a flat part); eq(pts) the line of each part, GC_p = c + m log A
     zones(k) the zones of a set, in order, with their names */
(function () {
  'use strict';
  /* walls and roofs for h <= 60 ft ('low') and above ('high'); pos, and neg by zone */
  const SETS = {
    wallLow: { pos: { 4: [[10, 1], [500, 0.7]], 5: [[10, 1], [500, 0.7]] }, neg: { 4: [[10, -1.1], [500, -0.8]], 5: [[10, -1.4], [500, -0.8]] } },
    wallHigh: { pos: { 4: [[20, 0.9], [500, 0.6]], 5: [[20, 0.9], [500, 0.6]] }, neg: { 4: [[20, -0.9], [500, -0.7]], 5: [[20, -1.8], [500, -1]] } },
    roofLow: { pos: { '1′': [[10, 0.3], [100, 0.2]], 1: [[10, 0.3], [100, 0.2]], 2: [[10, 0.3], [100, 0.2]], 3: [[10, 0.3], [100, 0.2]] }, neg: { '1′': [[100, -0.9], [1000, -0.4]], 1: [[10, -1.7], [500, -1]], 2: [[10, -2.3], [500, -1.4]], 3: [[10, -3.2], [500, -1.4]] } },
    roofHigh: { pos: {}, neg: { 1: [[10, -1.4], [500, -0.9]], 2: [[10, -2.3], [500, -1.6]], 3: [[10, -3.2], [500, -2.3]] } }
  };
  const FIG = {
    '7-16': { wallLow: 'Fig. 30.3-1', wallHigh: 'Fig. 30.5-1', roofLow: 'Fig. 30.3-2A', roofHigh: 'Fig. 30.5-1' },
    '7-22': { wallLow: 'Fig. 30.3-1', wallHigh: 'Fig. 30.4-1', roofLow: 'Fig. 30.3-2A', roofHigh: 'Fig. 30.4-1' }
  };
  const NAMES = { 4: 'Zone 4, away from the corners', 5: 'Zone 5, at the corners', '1′': 'Zone 1′, middle of the roof', 1: 'Zone 1, field of the roof', 2: 'Zone 2, edge', 3: 'Zone 3, corner' };
  const TITLE = { wallLow: 'Walls, h of 60 ft or less', wallHigh: 'Walls, h above 60 ft', roofLow: 'Roof with a slope of 7° or less, h of 60 ft or less', roofHigh: 'Roof with a slope of 10° or less, h above 60 ft' };
  const lg = Math.log10;
  function at(pts, A) {
    const n = pts.length; if (A <= pts[0][0]) return { v: pts[0][1], a: null, b: null }; if (A >= pts[n - 1][0]) return { v: pts[n - 1][1], a: null, b: null };
    let i = 1; while (A > pts[i][0]) i++; const a = pts[i - 1], b = pts[i]; return { v: a[1] + (b[1] - a[1]) * lg(A / a[0]) / lg(b[0] / a[0]), a, b };
  }
  /* each sloping part: [A1, A2, c, m] with GC_p = c + m log10 A */
  const eq = pts => pts.slice(1).map((b, i) => { const a = pts[i], m = (b[1] - a[1]) / lg(b[0] / a[0]); return [a[0], b[0], a[1] - m * lg(a[0]), m]; });
  const zones = k => Object.keys(SETS[k].neg).sort((a, b) => (a === '1′' ? -1 : b === '1′' ? 1 : a - b));
  window.CWCoef = { SETS, FIG, NAMES, TITLE, at, eq, zones };
})();
