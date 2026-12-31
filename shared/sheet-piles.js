/* shared/sheet-piles.js — window.SharedSheetPiles: hot-rolled steel Z sheet piles, as data, with a lookup by name. Classic script, no DOM.
   Created 2026-12-31 for the Sheet Pile Wall app (fixlog/shared-sheet-piles.md).

   Source: Gerdau "PZC Sheet Piling Properties" (2019, sheet-piling.com) for the PZC shapes, and the Gerdau sheet piling catalogue (pilepro.com, file
   Gerdau_Sheet_Pile) for PZ 35 and PZ 40. PZ 22 and PZ 27 are not here: that catalogue gives no values for them (it says to use PZC 13 and
   PZC 18). Nominal dimensions; the makers' other shapes are entered by hand in the app.

   Units: S in3/ft, I in4/ft, A in2/ft and w psf per foot of wall; h depth of the wall, B width of one pile, tf flange, tw web, in inches.
     names() -> [name…] in the order of S; get(name) -> { name, S, I, A, w, h, B, tf, tw } or null;
     pick(name, S) -> the lightest shape with at least S, other than `name`; null when none has it. */
(function () {
  'use strict';
  const COLS = ['name', 'B', 'h', 'tw', 'tf', 'A', 'w', 'I', 'S'], ROWS = [
    ['PZC 12', 27.88, 12.52, 0.335, 0.335, 5.87, 20.0, 139.7, 22.3],
    ['PZC 13', 27.88, 12.56, 0.375, 0.375, 6.38, 21.7, 152.0, 24.2],
    ['PZC 14', 27.88, 12.60, 0.420, 0.420, 6.95, 23.7, 164.3, 26.0],
    ['PZC 17', 25.00, 15.21, 0.335, 0.335, 6.55, 22.3, 236.1, 31.0],
    ['PZC 18', 25.00, 15.25, 0.375, 0.375, 7.12, 24.2, 255.5, 33.5],
    ['PZC 19', 25.00, 15.30, 0.420, 0.420, 7.75, 26.4, 276.6, 36.1],
    ['PZC 25', 27.88, 17.66, 0.485, 0.560, 8.78, 29.9, 404.1, 45.7],
    ['PZC 26', 27.88, 17.70, 0.525, 0.600, 9.35, 31.8, 428.1, 48.4],
    ['PZ 35', 22.64, 15.10, 0.500, 0.605, 10.28, 35.0, 369.5, 48.9],
    ['PZC 28', 27.88, 17.75, 0.570, 0.645, 10.00, 34.0, 455.1, 51.3],
    ['PZ 40', 19.69, 16.40, 0.500, 0.600, 11.75, 40.0, 502.7, 61.3]
  ];
  const T = ROWS.map(r => COLS.reduce((o, k, i) => { o[k] = r[i]; return o; }, {})), copy = s => (s ? Object.assign({}, s) : null);
  window.SharedSheetPiles = { COLS, ROWS, names: () => T.map(s => s.name), get: nm => copy(T.find(s => s.name === nm)), pick: (nm, S) => copy(T.filter(s => s.name !== nm && s.S >= S - 1e-9).sort((a, b) => a.w - b.w)[0]) };
})();
