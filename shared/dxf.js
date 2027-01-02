/* shared/dxf.js — one DXF R12 (AC1009) writer for the repo (window.SharedDxf). Classic script, no build step, works from file://.
   Plan: docs/REBUILD_PLAN.md §3 ("dxf.js: one DXF R12 writer"). Log: fixlog/shared-dxf.md.

   Sources (2026-10-30):
     - the file format and its tables: BasePlateAnchorDesigner.html bpDxfWriter (DX-1, #436; itself adapted from
       Gusset Plate Rating.html GPDXF.write): ASCII R12, CRLF line ends, group codes right-aligned in 3 columns, LTYPE / LAYER /
       STYLE tables, LINE, POLYLINE (VERTEX ... SEQEND), CIRCLE, TEXT, non-ASCII text as \U+XXXX;
     - text justification and rotation, scaled linetypes, linear DIMENSION entities with their anonymous geometry blocks and a
       dimension style per scale, chained dimensions and the entity list placed by groups: GirderDetail's writer class DxfW
       ("Steel Bridge Design.html", anchor `class DxfW {`), with its text clean-up dxfStr and feet-inch format dxfFI.
   Base Plate and Gusset keep their own copies for now (future users, fixlog/shared-dxf.md).

   A drawing is a display list: drawing() records entities; toDXF() writes them as a DXF file; toSVG() draws the same list as an
   SVG string (a preview that is the file). No DOM access except download().

   Units: whatever the caller draws in (the Steel Bridge app draws full size in inches). Angles in degrees, counterclockwise from +x.

   API
     SharedDxf.drawing({ prefix }) -> D
       D.h, D.k                text height and drawing scale factor used by the next text / dimension / linetype (set them per view)
       D.layer(name, color, lt, w) -> the layer name (prefix + name, upper case); color = AutoCAD color index (1 red, 2 yellow, 3 green,
                               4 cyan, 5 blue, 6 magenta, 7 white/black, 8, 9 grays, 30 orange); w (2027-01-02, opt-in, default 1): the width of the layer's
                               lines in the preview and the prints, as a part of the usual width (not in the DXF: R12 has no line weights; not with opt.pen)
       D.ltype(base)           -> a linetype name for base 'CENTER' | 'HIDDEN' | 'DASHED' | 'PHANTOM' scaled to D.k ('CENTER_96')
       D.line(l, x1, y1, x2, y2, lt), D.pline(l, pts, closed, lt), D.rect(l, x1, y1, x2, y2, lt), D.circle(l, x, y, r),
       D.arc(l, x, y, r, a0, a1)  (counterclockwise from a0 to a1, degrees)
       D.solid(l, pts)         a filled triangle or quadrilateral (3 or 4 corners in polygon order), in the layer's colour: DXF SOLID (added 2026-10-31,
                               Steel Bridge stiffener tab: ratio colours as solid fills instead of hatching); the SVG preview draws every solid
                               behind the other entities, translucent (opt.fill, default 0.4 opacity), so lines and text on top stay readable
       D.solid(l, pts, { opaque: true })  (LDRA, 2026-12-02) an arrowhead: the same SOLID in the DXF; the preview draws it opaque, in order.
                               With poly or noPreview (2027-01-02, as for the background entities below): a filled shape of several SOLIDs, drawn as one polygon
       background entities (SFIL, 2026-12-02; opt-in, Steel Bridge section fills): o = { bg: true, opacity, color, poly, noPreview } as the last
                               argument of D.solid(l, pts, o), D.pline(l, pts, closed, lt, o), D.circle(l, x, y, r, o): the DXF entity is the same
                               (the caller puts it before the entities it is to be behind); the preview draws every bg entity first, in its order,
                               behind every other entity: a bg SOLID at fill-opacity o.opacity (default opt.fill) in o.color (default the layer's colour),
                               o.poly (a polygon) drawn in its place, nothing for o.noPreview (the other parts of a triangulated polygon); a bg circle
                               filled (a dot). Without bg (every other tool): nothing changes (no entity carries the flag)
       D.text(l, x, y, hh, s, j, rot)  j: 0 left, 1 center, 2 right (at the baseline); rot degrees
       D.dim(l, p1, p2, b, ang, txt)   linear dimension between p1 and p2, dimension line through b, direction ang (deg);
                               txt may contain <> for the measured value (formatted by D.fmt, default feet-inches)
       D.dimH(l, x1, x2, y, yref, txt), D.dimV(l, y1, y2, x, xref, txt), D.chainH(l, xs, y, yref), D.chainV(l, ys, x, xref)
       D.mark(), D.bbox(i0, i1), D.move(i0, dx, dy)
       D.toDXF(opt) -> the DXF text (opt.ltscale: $LTSCALE, default 1)
     SharedDxf.toSVG(D, opt) -> '<svg ...>' of entities opt.i0..opt.i1 (default all); opt: { width, pad, bg, cls, title, frame }
                             (frame [x0, y0, x1, y1]: the viewBox is exactly that rectangle instead of the entities' extents plus pad); a text's \U+XXXX escapes (str) are drawn as their characters
     toSVG opt.pen = { k, lw(layer, colour) }  (MDSTY, 2026-12-10; opt-in) black lines and text, each line pen width (paper in; lw, else
                             SharedDxf.PEN_LW by colour) x k (plot scale) wide; a whole-word CL in a text drawn as the centerline symbol
     drawing({ font })      (MDSTY; opt-in) the font file of the DXF's STANDARD text style ('romans'; default 'txt')
     SharedDxf.viewer(host, svg, opt) (browser) the SVG in host with pan and zoom by its viewBox: wheel about the cursor, drag, pinch,
                             double-click / double-tap to fit, on-canvas + / - / Fit; returns { level, set, zoom, fit }
                             opt.nav = { list, cur, go(id) } (SHNAV): previous / next sheet arrows after Fit; list = the sheets
                             ({ id, title, n? }) in order, cur = the one shown, go = shows the sheet of that id
     SharedDxf.sheetSVG(D, s, opt)  one sheet as an SVG whose viewBox is exactly its sheet border: s = { i0, i1, ox, W, H, title } (a sheet
                             drawn at x offset ox, its outer border from (ox, 0) to (ox + W, H)); for printing at the plot scale (2026-11-03)
     SharedDxf.printSheets(items, opt) (browser) prints sheets through the browser's print dialog, one vector page per sheet, each SVG
                             filling the page (default 17 x 11 in, landscape, no margins: a B-size sheet drawn at its plot scale prints at
                             that scale); items = [svg string | { svg, title }]; opt: { paper: [w, h] in inches }. A temporary print box and
                             a named @page exist only while it prints (after it, Ctrl+P and the browser's Print print the Report as before).
                             Returns { pages, warn }
     SharedDxf.SHEET_INSET   0.25: the sheet's outer border (trim line) is drawn this many paper inches inside the paper edge (2026-11-03,
                             engineer: printers do not clip it); SharedDxf.sheetBorder(D, l, ox, W, H, k) draws it: rect from
                             (ox + 0.25 k, 0.25 k) to (ox + W - 0.25 k, H - 0.25 k) for a W x H sheet (model units) at plot scale k
     SharedDxf.PRINT_NOTE    the note for the tools' UI next to the Print buttons (paper, orientation, margins and scale to choose)
     SharedDxf.str(s)        text as DXF R12 accepts it (degree %%d, diameter %%c, x for ×, CL for ℄, HTML tags removed)
     SharedDxf.frac(v, den), fmtIn(inch), fmtFtIn(inch)   9/16 (nearest 1/16 by default), 1 1/8", 12'-4 1/2" (nearest 1/8 in)
     SharedDxf.fmtFtIn16(inch)  12'-4 9/16" (nearest 1/16 in; DIM16, 2026-11-30: the Steel Bridge and PS Bridge drawings)
     SharedDxf.runText(n, d, fmt, o) -> { t, note }  a repeated dimension "n@d", with " = <n x shown d>" and a note giving the total
                             and the exact space where the shown dimensions do not add up to the total (DIM16)
     drawing({ prefix, fmt, close })  fmt: the measured-value format (default fmtFtIn); close (DIM16): chainH / chainV write each run as
                             runText (the total and a 0.7 h note on the side away from the text where the shown dimensions do not add
                             up); chainH(l, xs, y, yref, o) / chainV(..., o): o.name(a, b, n) the note's name of a run's total (default TOTAL)
     drawing({ dimArrows: true })  (LDRA, 2026-12-02; opt-in, default off) every dimension with filled arrowheads (0.75 h long, 0.3 h
                             each side, opaque in the preview) in place of the 45° ticks: DIMSTYLE SDA<k> with DIMASZ 0.75 h/k and DIMTSZ 0, and the
                             arrowheads (SOLID) in the dimension's block; the extents (bbox, $EXTMIN/$EXTMAX) as with the ticks. Steel Bridge only.
     SharedDxf.parse(text)   -> { pairs, sections, tables, blocks, entities } (tests; any DXF this writer makes)
     SharedDxf.validate(text) -> { ok, errors, counts, layers }: structure checks (SECTION/ENDSEC pairs, HEADER $ACADVER, ENTITIES,
                               EOF, numeric group codes, POLYLINE ... SEQEND, every layer, linetype, dimension style and block used
                               is defined)
     SharedDxf.download(text, filename)  saves the file (Blob + a[download]; works from file:// in Chrome, Edge, Firefox) */
(function () {
  'use strict';
  const BASE_LT = { CONTINUOUS: [], DASHED: [0.5, -0.25], HIDDEN: [0.25, -0.125], CENTER: [1.25, -0.25, 0.25, -0.25], PHANTOM: [1.25, -0.25, 0.25, -0.25, 0.25, -0.25] };
  const LT_DESC = { CONTINUOUS: 'Solid line', DASHED: '__ __ __ __', HIDDEN: '_ _ _ _ _', CENTER: '____ _ ____ _', PHANTOM: '_____ _ _ _____' };

  /* numbers: up to 6 decimals, trailing zeros removed, never "-0" (bpDxfWriter f8) */
  function num(x) { let s = (Math.abs(x) < 5e-9 ? 0 : +x).toFixed(6); if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; }
  /* text clean-up (GirderDetail dxfStr, then bpDxfWriter enc for anything else that is not ASCII) */
  function str(s) {
    return String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[°º]/g, '%%d').replace(/[⌀Ø]/g, '%%c').replace(/×/g, 'x')
      .replace(/[−–—]/g, '-').replace(/℄/g, 'CL').replace(/[′’]/g, "'").replace(/[″”“]/g, '"').replace(/±/g, '%%p').replace(/[\r\n\t]+/g, ' ')
      .replace(/[^\x20-\x7e]/g, c => '\\U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).slice(0, 250);
  }
  /* fractions of an inch: v to the nearest 1/den (default 1/16, as GirderDetail's frac for plate sizes), "1 1/8", "9/16" (den a power of 2) */
  function frac(v, den) {
    den = den || 16; const sg = v < 0 ? '-' : ''; let n = Math.round(Math.abs(v) * den), w = Math.floor(n / den), r = n - w * den, d = den;
    while (r && r % 2 === 0) { r /= 2; d /= 2; }
    return sg + (r ? (w ? `${w} ${r}/${d}` : `${r}/${d}`) : String(w));
  }
  /* inches to the nearest 1/8 (GirderDetail dxfIn), 7/8" */
  const fmtIn = inch => `${frac(inch, 8)}"`;
  /* feet-inches (GirderDetail dxfFI): under 12 in as inches, else 12'-4 1/2" */
  /* FTIN0 (2026-12-23): the inches after the feet, with the zero written when there is only a fraction: 10'-0 3/4" (was 10'-3/4") */
  const inOfFt = (r, den) => (r > 1e-9 && r < 1 - 1e-9 ? '0 ' : '') + frac(r, den);
  function fmtFtIn(inch) {
    const s = inch < 0 ? '-' : ''; const a = Math.round(Math.abs(inch) * 8) / 8; if (a < 12 - 1e-9) return `${s}${frac(a, 8)}"`;
    let ft = Math.floor(a / 12 + 1e-9), r = a - ft * 12; if (r >= 12 - 1e-9) { ft++; r = 0; } return `${s}${ft}'-${inOfFt(r, 8)}"`;
  }
  /* DIM16 (2026-11-30, engineer): feet-inches to the nearest 1/16 in, for the dimensions of the Steel Bridge and PS Bridge drawings
     (drawing({ fmt: fmtFtIn16 })). As fmtFtIn (under 12 in as inches, 4'-7 3/16"; 11 31/32" carries to 1'-0", 23.97" to 2'-0"), except
     the 1/16 in and a value that rounds to zero reads 0" (never -0"). fmtFtIn (1/8 in) is unchanged for the other tools. */
  function fmtFtIn16(inch) {
    const a = Math.round(Math.abs(inch) * 16) / 16, s = inch < 0 && a > 0 ? '-' : ''; if (a < 12 - 1e-9) return `${s}${frac(a, 16)}"`;
    let ft = Math.floor(a / 12 + 1e-9), r = a - ft * 12; if (r >= 12 - 1e-9) { ft++; r = 0; } return `${s}${ft}'-${inOfFt(r, 16)}"`;
  }
  /* DIM16: the text of a repeated dimension, n equal spaces making up total (inches; default n d): "n@<d>" with d as fmt shows it (default
     fmtFtIn16, o.den the fraction it rounds to, default 16). Where n times the shown d does not read as the total (rounding), the text also
     gives that sum and note flags the difference with the total and the exact space: "10@4'-7 3/16" = 45'-11 7/8"",
     "(TOTAL 46'-0": SPACING EXACT 4.600 FT)" (o.name in place of TOTAL; the exact space in ft to 3 decimals, under 12 in in inches).
     Returns { t, note } (note '' where the shown dimensions add up to the total). */
  function runText(n, d, fmt, o) {
    o = o || {}; fmt = fmt || fmtFtIn16; const den = o.den || 16, tot = o.total != null ? o.total : n * d, ex = tot / n, t = `${n}@${fmt(d)}`;
    const sum = fmt(n * Math.round(Math.abs(d) * den) / den * Math.sign(d)), T = fmt(tot);
    if (sum === T) return { t, note: '' };
    return { t: `${t} = ${sum}`, note: `(${o.name || 'TOTAL'} ${T}: SPACING EXACT ${Math.abs(ex) >= 12 ? `${(ex / 12).toFixed(3)} FT` : `${ex.toFixed(3)} IN`})` };
  }

  /* the geometry of a linear dimension (GirderDetail DxfW._dimGeo): extension lines, dimension line, 45° ticks and the text, in world
     coordinates. e = { pts: [p1, p2, d1, d2], ang, k, hh, s (text) } */
  function dimGeo(e) {
    const [p1, p2, d1, d2] = e.pts, k = e.k, a = e.ang * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], nv = [-u[1], u[0]], g = [];
    const ext = (p, d) => { const v = [d[0] - p[0], d[1] - p[1]], L = Math.hypot(v[0], v[1]); if (L < 1e-9) return; const w = [v[0] / L, v[1] / L];
      g.push({ t: 'LINE', pts: [[p[0] + w[0] * 0.06 * k, p[1] + w[1] * 0.06 * k], [d[0] + w[0] * 0.12 * k, d[1] + w[1] * 0.12 * k]] }); };
    ext(p1, d1); ext(p2, d2); g.push({ t: 'LINE', pts: [d1.slice(), d2.slice()] });
    const tk = 0.07 * k, ticks = [d1, d2].map(d => ({ t: 'LINE', pts: [[d[0] - (u[0] + nv[0]) * tk, d[1] - (u[1] + nv[1]) * tk], [d[0] + (u[0] + nv[0]) * tk, d[1] + (u[1] + nv[1]) * tk]] }));
    /* LDRA (2026-12-02, opt-in drawing({ dimArrows: true }), e.ar): filled arrowheads (opaque SOLID triangles) at both ends of the dimension
       line, inside, pointing outward to the extension lines: 0.75 hh long (at most half the dimension line), 0.3 hh wide each side, as the
       Steel Bridge leader arrowheads; in place of the ticks. The ticks' points are still returned as x (extent only), so bbox, $EXTMIN/$EXTMAX
       and every layout that measures a drawing are unchanged. Without e.ar: the ticks, as before. */
    let x = null;
    if (e.ar) { const L = Math.hypot(d2[0] - d1[0], d2[1] - d1[1]), len = Math.min(0.75 * e.hh, L / 2), w = 0.3 * e.hh * len / (0.75 * e.hh), dv = L > 1e-9 ? [(d2[0] - d1[0]) / L, (d2[1] - d1[1]) / L] : u;
      [[d1, 1], [d2, -1]].forEach(([d, s]) => { const b = [d[0] + s * dv[0] * len, d[1] + s * dv[1] * len]; g.push({ t: 'SOLID', op: 1, pts: [[d[0], d[1]], [b[0] - dv[1] * w, b[1] + dv[0] * w], [b[0] + dv[1] * w, b[1] - dv[0] * w]] }); });
      x = ticks.flatMap(q => q.pts); }
    else g.push(...ticks);
    let rot = e.ang; if (rot > 90.001 && rot <= 270) rot -= 180;
    const m = [(d1[0] + d2[0]) / 2 + nv[0] * 0.05 * k, (d1[1] + d2[1]) / 2 + nv[1] * 0.05 * k], ra = rot * Math.PI / 180, off = [-Math.sin(ra), Math.cos(ra)];
    g.push({ t: 'TEXT', hh: e.hh, s: e.s, j: 1, rot, pts: [[m[0] + off[0] * 0.02 * k, m[1] + off[1] * 0.02 * k]] });
    return x ? { g, m, x } : { g, m };
  }

  /* SFIL (2026-12-02): the background flags of an entity (o.bg; see the API). Without o.bg the entity is returned as it was */
  function bgOf(e, o) {
    if (!o || !o.bg) return e; e.bg = 1;
    if (o.opacity != null) e.fo = o.opacity; if (o.color) e.sc = o.color; if (o.poly) e.pp = o.poly.map(p => [p[0], p[1]]); if (o.noPreview) e.np = 1;
    return e;
  }
  function drawing(opt) {
    opt = opt || {};
    const D = { E: [], L: {}, lt: {}, ds: {}, px: opt.prefix || '', h: 1, k: 1, fmt: opt.fmt || fmtFtIn, close: !!opt.close };
    if (opt.dimArrows) D.dimArrows = true;
    if (opt.font) D.font = String(opt.font);   // MDSTY (2026-12-10): the STANDARD text style's font file (opt-in, e.g. 'romans'; default 'txt' as before)   // LDRA (2026-12-02): filled arrowheads on the dimensions instead of ticks (opt-in; default off: ticks as before)
    D.layer = (n, color, lt, w) => { const nm = (D.px + n).toUpperCase(); if (!D.L[nm]) { D.L[nm] = { color: color == null ? 7 : color, lt: lt || 'CONTINUOUS' }; if (w > 0) D.L[nm].w = w; } return nm; };
    D.ltype = base => { const b = String(base || 'CONTINUOUS').toUpperCase(); if (!BASE_LT[b] || b === 'CONTINUOUS') return 'CONTINUOUS';
      const nm = `${b}_${num(D.k).replace('.', 'P')}`; if (!D.lt[nm]) D.lt[nm] = BASE_LT[b].map(v => v * D.k * 0.4); return nm; };
    const dstyle = () => { const nm = `SD${D.dimArrows ? 'A' : ''}${num(D.k).replace('.', 'P')}`; if (!D.ds[nm]) D.ds[nm] = D.dimArrows ? { k: D.k, t: D.h / D.k, a: 0.75 * D.h / D.k } : { k: D.k, t: D.h / D.k }; return nm; };
    D.mark = () => D.E.length;
    D.line = (l, x1, y1, x2, y2, lt) => { D.E.push({ t: 'LINE', l, lt, pts: [[x1, y1], [x2, y2]] }); };
    D.pline = (l, pts, closed, lt, o) => { D.E.push(bgOf({ t: 'PL', l, lt, closed: !!closed, pts: pts.map(p => [p[0], p[1]]) }, o)); };
    D.rect = (l, x1, y1, x2, y2, lt) => D.pline(l, [[x1, y1], [x2, y1], [x2, y2], [x1, y2]], true, lt);
    D.circle = (l, x, y, r, o) => { D.E.push(bgOf({ t: 'CIRCLE', l, r, pts: [[x, y]] }, o)); };
    D.arc = (l, x, y, r, a0, a1) => { D.E.push({ t: 'ARC', l, r, a0, a1, pts: [[x, y]] }); };
    D.solid = (l, pts, o) => { if (pts.length < 3 || pts.length > 4) throw new Error('SharedDxf solid: 3 or 4 corners'); const e = { t: 'SOLID', l, pts: pts.map(p => [p[0], p[1]]) }; if (o && o.opaque) { e.op = 1; if (!o.bg) { if (o.poly) e.pp = o.poly.map(p => [p[0], p[1]]); if (o.noPreview) e.np = 1; } } D.E.push(bgOf(e, o)); };   // LDRA: o.opaque (an arrowhead): the preview draws it opaque, in the entity order
    D.text = (l, x, y, hh, s, j, rot) => { D.E.push({ t: 'TEXT', l, hh, s: str(s), j: j || 0, rot: rot || 0, pts: [[x, y]] }); };
    D.dim = (l, p1, p2, b, ang, txt) => {
      ang = ang || 0; const u = [Math.cos(ang * Math.PI / 180), Math.sin(ang * Math.PI / 180)], pr = p => { const d = (p[0] - b[0]) * u[0] + (p[1] - b[1]) * u[1]; return [b[0] + u[0] * d, b[1] + u[1] * d]; };
      const d1 = pr(p1), d2 = pr(p2), meas = Math.hypot(d2[0] - d1[0], d2[1] - d1[1]); if (meas < 1e-6) return;
      const e = { t: 'DIM', l, ang, meas, s: str((txt || '<>').replace('<>', D.fmt(meas))), ds: dstyle(), k: D.k, hh: D.h, pts: [[p1[0], p1[1]], [p2[0], p2[1]], d1, d2] }; if (D.dimArrows) e.ar = 1; D.E.push(e);
    };
    D.dimH = (l, x1, x2, y, yref, txt) => D.dim(l, [x1, yref != null ? yref : y], [x2, yref != null ? yref : y], [x1, y], 0, txt);
    D.dimV = (l, y1, y2, x, xref, txt) => D.dim(l, [xref != null ? xref : x, y1], [xref != null ? xref : x, y2], [x, y1], 90, txt);
    /* runs of equal spacing become one dimension "n@s" (GirderDetail DxfW._runs) */
    const runs = v => { const s = [...new Set(v.map(q => +q.toFixed(4)))].sort((a, b) => a - b), out = []; let i = 0;
      while (i < s.length - 1) { const d = s[i + 1] - s[i]; let j = i + 1; while (j < s.length - 1 && Math.abs((s[j + 1] - s[j]) - d) < 1e-3) j++; out.push([s[i], s[j], j - i, d]); i = j; } return out; };
    D.chainH = (l, xs, y, yref, o) => runs(xs).forEach(([a, b, n, d]) => { if (!(D.close && n > 1)) { D.dimH(l, a, b, y, yref, n > 1 ? `${n}@${D.fmt(d)}` : ''); return; }
      const r = runText(n, d, D.fmt, { total: b - a, name: o && o.name ? o.name(a, b, n) : '' }); D.dimH(l, a, b, y, yref, r.t);
      if (r.note) D.text(l, (a + b) / 2, y - 1.1 * D.h, 0.7 * D.h, r.note, 1); });   // DIM16: the note under the dimension line
    D.chainV = (l, ys, x, xref, o) => runs(ys).forEach(([a, b, n, d]) => { if (!(D.close && n > 1)) { D.dimV(l, a, b, x, xref, n > 1 ? `${n}@${D.fmt(d)}` : ''); return; }
      const r = runText(n, d, D.fmt, { total: b - a, name: o && o.name ? o.name(a, b, n) : '' }); D.dimV(l, a, b, x, xref, r.t);
      if (r.note) D.text(l, x + 1.1 * D.h, (a + b) / 2, 0.7 * D.h, r.note, 1, 90); });   // DIM16: the note right of the dimension line
    D.bbox = (i0, i1) => bbox(D.E, i0 || 0, i1 == null ? D.E.length : i1);
    D.move = (i0, dx, dy) => { for (let i = i0 || 0; i < D.E.length; i++) { const e = D.E[i]; e.pts.forEach(p => { p[0] += dx; p[1] += dy; }); if (e.pp) e.pp.forEach(p => { p[0] += dx; p[1] += dy; }); } };   // SFIL: a bg SOLID's preview polygon (pp) moves with it
    D.toDXF = o => write(D, o || {});
    return D;
  }

  /* extents of entities i0..i1 (text by an estimated width of one height per character) */
  function bbox(E, i0, i1) {
    const b = [Infinity, Infinity, -Infinity, -Infinity], a = (x, y) => { if (!isFinite(x) || !isFinite(y)) return; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; };
    const txt = e => { const w = e.s.length * e.hh * 0.9, r = (e.rot || 0) * Math.PI / 180, sh = e.j === 2 ? -w : e.j === 1 ? -w / 2 : 0, c = Math.cos(r), s = Math.sin(r), x0 = e.pts[0][0] + sh * c, y0 = e.pts[0][1] + sh * s;
      a(x0, y0); a(x0 + w * c, y0 + w * s); a(x0 - e.hh * s, y0 + e.hh * c); a(x0 + w * c - e.hh * s, y0 + w * s + e.hh * c); };
    for (let i = i0; i < i1; i++) { const e = E[i];
      if (e.t === 'TEXT') { txt(e); continue; }
      if (e.t === 'CIRCLE' || e.t === 'ARC') { const [x, y] = e.pts[0]; a(x - e.r, y - e.r); a(x + e.r, y + e.r); continue; }
      if (e.t === 'DIM') { const G = dimGeo(e); G.g.forEach(q => (q.t === 'TEXT' ? txt(q) : q.pts.forEach(p => a(p[0], p[1])))); if (G.x) G.x.forEach(p => a(p[0], p[1])); continue; }
      e.pts.forEach(p => a(p[0], p[1])); }
    return b;
  }

  /* ---------- DXF text ---------- */
  function write(D, o) {
    const out = [], g = (c, v) => out.push(String(c).padStart(3), String(v));
    const ent = (e, lay) => { const L = lay || e.l;
      if (e.t === 'LINE') { g(0, 'LINE'); g(8, L); if (e.lt) g(6, e.lt); g(10, num(e.pts[0][0])); g(20, num(e.pts[0][1])); g(30, 0); g(11, num(e.pts[1][0])); g(21, num(e.pts[1][1])); g(31, 0); return; }
      if (e.t === 'SOLID') { const q = e.pts.length === 4 ? [e.pts[0], e.pts[1], e.pts[3], e.pts[2]] : [e.pts[0], e.pts[1], e.pts[2], e.pts[2]];   // DXF corner order: 1, 2, 4, 3 of the polygon
        g(0, 'SOLID'); g(8, L); q.forEach((p, k) => { g(10 + k, num(p[0])); g(20 + k, num(p[1])); g(30 + k, 0); }); return; }
      if (e.t === 'CIRCLE') { g(0, 'CIRCLE'); g(8, L); g(10, num(e.pts[0][0])); g(20, num(e.pts[0][1])); g(30, 0); g(40, num(e.r)); return; }
      if (e.t === 'ARC') { g(0, 'ARC'); g(8, L); g(10, num(e.pts[0][0])); g(20, num(e.pts[0][1])); g(30, 0); g(40, num(e.r)); g(50, num(e.a0)); g(51, num(e.a1)); return; }
      if (e.t === 'PL') { g(0, 'POLYLINE'); g(8, L); if (e.lt) g(6, e.lt); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, e.closed ? 1 : 0);
        e.pts.forEach(p => { g(0, 'VERTEX'); g(8, L); g(10, num(p[0])); g(20, num(p[1])); g(30, 0); }); g(0, 'SEQEND'); g(8, L); return; }
      if (e.t === 'TEXT') { const [x, y] = e.pts[0]; g(0, 'TEXT'); g(8, L); g(10, num(x)); g(20, num(y)); g(30, 0); g(40, num(e.hh)); g(1, e.s);
        if (e.rot) g(50, num(e.rot)); if (e.j) { g(72, e.j); g(11, num(x)); g(21, num(y)); g(31, 0); } }
    };
    const used = D.E;
    // linetypes and dimension styles actually used
    const ltUsed = new Set(['CONTINUOUS']); used.forEach(e => e.lt && ltUsed.add(e.lt)); Object.values(D.L).forEach(q => ltUsed.add(q.lt));
    const lts = [...ltUsed].map(nm => [nm, nm === 'CONTINUOUS' ? [] : (D.lt[nm] || BASE_LT[nm] || [])]);
    const dsUsed = [...new Set(used.filter(e => e.t === 'DIM').map(e => e.ds))];
    const b = bbox(used, 0, used.length), ok = isFinite(b[0]);
    // HEADER
    g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSBASE'); g(10, 0); g(20, 0); g(30, 0);
    g(9, '$EXTMIN'); g(10, num(ok ? b[0] : 0)); g(20, num(ok ? b[1] : 0)); g(30, 0); g(9, '$EXTMAX'); g(10, num(ok ? b[2] : 0)); g(20, num(ok ? b[3] : 0)); g(30, 0);
    g(9, '$LUNITS'); g(70, o.lunits || 4); g(9, '$LUPREC'); g(70, 3); g(9, '$LTSCALE'); g(40, num(o.ltscale || 1)); g(9, '$TEXTSTYLE'); g(7, 'STANDARD');
    g(9, '$DIMSTYLE'); g(2, 'STANDARD'); g(9, '$INSUNITS'); g(70, o.insunits || 1); g(0, 'ENDSEC');
    // TABLES
    g(0, 'SECTION'); g(2, 'TABLES');
    g(0, 'TABLE'); g(2, 'LTYPE'); g(70, lts.length);
    lts.forEach(([nm, p]) => { const base = nm.split('_')[0]; g(0, 'LTYPE'); g(2, nm); g(70, 0); g(3, LT_DESC[base] || nm); g(72, 65); g(73, p.length); g(40, num(p.reduce((a, v) => a + Math.abs(v), 0))); p.forEach(v => g(49, num(v))); });
    g(0, 'ENDTAB');
    const lays = [['0', { color: 7, lt: 'CONTINUOUS' }], ...Object.entries(D.L).filter(([nm]) => nm !== '0')];
    g(0, 'TABLE'); g(2, 'LAYER'); g(70, lays.length); lays.forEach(([nm, q]) => { g(0, 'LAYER'); g(2, nm); g(70, 0); g(62, q.color); g(6, q.lt); }); g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1); g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, 0); g(41, 1); g(50, 0); g(71, 0); g(42, 0.2); g(3, D.font || 'txt'); g(4, ''); g(0, 'ENDTAB');
    const dss = [['STANDARD', { k: 1, t: 0.18 }], ...dsUsed.map(nm => [nm, D.ds[nm]])];
    g(0, 'TABLE'); g(2, 'DIMSTYLE'); g(70, dss.length);
    dss.forEach(([nm, q]) => { g(0, 'DIMSTYLE'); g(2, nm); g(70, 0); g(3, ''); g(4, ''); g(5, ''); g(6, ''); g(7, ''); g(40, num(q.k)); g(41, q.a ? num(q.a) : 0.07); g(42, 0.06); g(43, 0.38); g(44, 0.12);
      g(45, 0); g(46, 0); g(47, 0); g(48, 0); g(140, num(q.t)); g(141, 0.09); g(142, q.a ? 0 : 0.07);   // LDRA: with arrows (q.a: DIMASZ), DIMTSZ 0 = arrowheads (DIMBLK '' = closed filled)
      g(143, 25.4); g(144, 1); g(145, 0); g(146, 1); g(147, 0.05);
      [71, 72, 73, 74, 75, 76].forEach(c => g(c, 0)); g(77, 1); g(78, 3); g(170, 0); g(171, 2); g(172, 1); [173, 174, 175, 176, 177, 178].forEach(c => g(c, 0)); });
    g(0, 'ENDTAB'); g(0, 'ENDSEC');
    // BLOCKS: one anonymous block per dimension (its geometry)
    g(0, 'SECTION'); g(2, 'BLOCKS'); let di = 0; const dimBlk = new Map();
    used.forEach(e => { if (e.t !== 'DIM') return; const G = dimGeo(e), nm = `*D${++di}`; dimBlk.set(e, { nm, G });
      g(0, 'BLOCK'); g(8, '0'); g(2, nm); g(70, 1); g(10, 0); g(20, 0); g(30, 0); g(3, nm); G.g.forEach(q => ent(q, '0')); g(0, 'ENDBLK'); g(8, '0'); });
    g(0, 'ENDSEC');
    // ENTITIES
    g(0, 'SECTION'); g(2, 'ENTITIES');
    used.forEach(e => { if (e.t !== 'DIM') { ent(e); return; } const { nm, G } = dimBlk.get(e);
      g(0, 'DIMENSION'); g(8, e.l); g(2, nm); g(3, e.ds); g(10, num(e.pts[3][0])); g(20, num(e.pts[3][1])); g(30, 0); g(11, num(G.m[0])); g(21, num(G.m[1])); g(31, 0); g(70, 0); g(1, e.s);
      g(13, num(e.pts[0][0])); g(23, num(e.pts[0][1])); g(33, 0); g(14, num(e.pts[1][0])); g(24, num(e.pts[1][1])); g(34, 0); g(50, num(e.ang)); });
    g(0, 'ENDSEC'); g(0, 'EOF');
    return out.join('\r\n') + '\r\n';
  }

  /* ---------- SVG preview of the same entities ---------- */
  const ACI = { 1: '#d22', 2: '#a07800', 3: '#1a8a3a', 4: '#08808a', 5: '#1f4fc4', 6: '#a3229a', 7: '#17212b', 8: '#6b7280', 9: '#9ca3af', 30: '#c96a10' };
  /* MDSTY (2026-12-10): pen widths in paper inches by AutoCAD colour for opt.pen (from the MassDOT standard lineweights, 0.00197 to 0.0315 in):
     5 blue (main members) 0.0197, 3 green, 4 cyan, 30 orange 0.0138, 1 red, 2 yellow, 6 magenta 0.0098, 7 (text, dimensions) 0.0071, 8, 9 grays 0.0051 */
  const PEN_LW = { 1: 0.0098, 2: 0.0098, 3: 0.0138, 4: 0.0138, 5: 0.0197, 6: 0.0098, 7: 0.0071, 8: 0.0051, 9: 0.0051, 30: 0.0138 };
  function toSVG(D, opt) {
    opt = opt || {}; const i0 = opt.i0 || 0, i1 = opt.i1 == null ? D.E.length : opt.i1, b = bbox(D.E, i0, i1);
    if (!isFinite(b[0])) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>';
    const pad = opt.pad != null ? opt.pad : 0.02 * Math.max(b[2] - b[0], b[3] - b[1]), F = opt.frame;
    const x0 = F ? F[0] : b[0] - pad, y1 = F ? F[3] : b[3] + pad, W = F ? F[2] - F[0] : b[2] - b[0] + 2 * pad, H = F ? F[3] - F[1] : b[3] - b[1] + 2 * pad;
    const X = x => +(x - x0).toFixed(3), Y = y => +(y1 - y).toFixed(3), sw = Math.max(W, H) / 1500;
    /* MDSTY (2026-12-10, engineer: drawings to the MassDOT drafting style; opt-in, opt.pen): black lines and text, each line as wide as its
       layer's pen in paper inches times the plot scale pen.k (pen.lw(layer name, colour) -> in, else PEN_LW by colour; a monochrome plot by
       colour, as a CAD plot style table does), and a whole-word CL in a text drawn as the centerline symbol. Fills and hatching (bg entities and translucent SOLIDs) keep their layer
       colours (engineer 2026-12-10: keep the coloured fills and hatch option); opaque SOLIDs (arrowheads) are black.
       Without opt.pen: as before (layer colours, one width). */
    const PN = opt.pen, lwOf = l => { const c = (D.L[l] || {}).color, v = PN.lw && PN.lw(l, c); return (v != null ? v : PEN_LW[c] != null ? PEN_LW[c] : 0.007) * (PN.k || 1); };
    const colF = l => ACI[(D.L[l] || {}).color] || ACI[7], col = l => PN ? '#000' : colF(l), esc0 = s => String(s).replace(/\\U\+([0-9A-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/%%d/g, '°').replace(/%%c/g, 'Ø').replace(/%%p/g, '±').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const esc = PN ? s => esc0(s).replace(/(^|[^A-Za-z0-9])CL(?![A-Za-z0-9])/g, '$1\u2104') : esc0;
    const swOf = l => PN ? lwOf(l) : sw * ((D.L[l] || {}).w || 1);
    const dash = lt => { if (!lt || lt === 'CONTINUOUS') return ''; const p = D.lt[lt] || BASE_LT[lt.split('_')[0]] || []; return p.length ? ` stroke-dasharray="${p.map(v => +Math.max(Math.abs(v), sw).toFixed(3)).join(' ')}"` : ''; };
    const anc = j => j === 1 ? ' text-anchor="middle"' : j === 2 ? ' text-anchor="end"' : '';
    const txt = (e, c) => `<text x="${X(e.pts[0][0])}" y="${Y(e.pts[0][1])}" font-size="${+e.hh.toFixed(3)}" fill="${c}"${anc(e.j)}${e.rot ? ` transform="rotate(${+(-e.rot).toFixed(3)} ${X(e.pts[0][0])} ${Y(e.pts[0][1])})"` : ''}>${esc(e.s)}</text>`;
    const parts = [], fills = [], fo = opt.fill != null ? opt.fill : 0.4;
    const pts = q => q.map(p => `${X(p[0])},${Y(p[1])}`).join(' ');
    for (let i = i0; i < i1; i++) { const e = D.E[i], fl = e.bg || (e.t === 'SOLID' && !e.op), c = e.bg && e.sc ? e.sc : fl ? colF(e.l) : col(e.l), st = `stroke="${c}" stroke-width="${+swOf(e.l).toFixed(4)}" fill="none"${dash(e.lt)}`;
      if (e.bg) { if (e.np) continue;   // SFIL: a background entity (behind everything, in order): a fill at its own opacity, a hatch line (thin: 0.35 of a line), a dot
        const st = `stroke="${c}" stroke-width="${+(0.35 * sw).toFixed(4)}" fill="none"`;
        if (e.t === 'SOLID') fills.push(`<polygon points="${pts(e.pp || e.pts)}" fill="${c}" fill-opacity="${e.fo != null ? e.fo : fo}" stroke="none"/>`);
        else if (e.t === 'CIRCLE') fills.push(`<circle cx="${X(e.pts[0][0])}" cy="${Y(e.pts[0][1])}" r="${+e.r.toFixed(3)}" fill="${c}" stroke="none"/>`);
        else if (e.t === 'PL') fills.push(`<${e.closed ? 'polygon' : 'polyline'} points="${pts(e.pts)}" ${st}/>`);
        else if (e.t === 'LINE') fills.push(`<line x1="${X(e.pts[0][0])}" y1="${Y(e.pts[0][1])}" x2="${X(e.pts[1][0])}" y2="${Y(e.pts[1][1])}" ${st}/>`);
        continue; }
      if (e.t === 'SOLID' && e.op) { if (!e.np) parts.push(`<polygon points="${pts(e.pp || e.pts)}" fill="${c}" stroke="none"/>`); }   // LDRA: an arrowhead, opaque, in order
      else if (e.t === 'SOLID') fills.push(`<polygon points="${e.pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')}" fill="${c}" fill-opacity="${fo}" stroke="none"/>`);   // behind everything
      else if (e.t === 'LINE') parts.push(`<line x1="${X(e.pts[0][0])}" y1="${Y(e.pts[0][1])}" x2="${X(e.pts[1][0])}" y2="${Y(e.pts[1][1])}" ${st}/>`);
      else if (e.t === 'PL') parts.push(`<${e.closed ? 'polygon' : 'polyline'} points="${e.pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')}" ${st}/>`);
      else if (e.t === 'CIRCLE') parts.push(`<circle cx="${X(e.pts[0][0])}" cy="${Y(e.pts[0][1])}" r="${+e.r.toFixed(3)}" ${st}/>`);
      else if (e.t === 'ARC') { const [cx, cy] = e.pts[0], r = e.r, a0 = e.a0 * Math.PI / 180, a1 = e.a1 * Math.PI / 180, sweep = ((e.a1 - e.a0) % 360 + 360) % 360;
        parts.push(`<path d="M${X(cx + r * Math.cos(a0))} ${Y(cy + r * Math.sin(a0))}A${+r.toFixed(3)} ${+r.toFixed(3)} 0 ${sweep > 180 ? 1 : 0} 0 ${X(cx + r * Math.cos(a1))} ${Y(cy + r * Math.sin(a1))}" ${st}/>`); }
      else if (e.t === 'TEXT') parts.push(txt(e, c));
      else if (e.t === 'DIM') dimGeo(e).g.forEach(q => parts.push(q.t === 'TEXT' ? txt(q, c) : q.t === 'SOLID' ? `<polygon points="${q.pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')}" fill="${c}" stroke="none"/>` : `<line x1="${X(q.pts[0][0])}" y1="${Y(q.pts[0][1])}" x2="${X(q.pts[1][0])}" y2="${Y(q.pts[1][1])}" stroke="${c}" stroke-width="${+swOf(e.l).toFixed(4)}"/>`)); }
    const w = opt.width ? ` width="${opt.width}"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${+W.toFixed(3)} ${+H.toFixed(3)}"${w}${opt.cls ? ` class="${opt.cls}"` : ''} font-family="Arial, Helvetica, sans-serif" preserveAspectRatio="xMidYMid meet">${opt.title ? `<title>${esc(opt.title)}</title>` : ''}${opt.bg ? `<rect width="100%" height="100%" fill="${opt.bg}"/>` : ''}${fills.join('')}${parts.join('')}</svg>`;
  }

  /* ---------- interactive preview (browser): pan and zoom of a toSVG() drawing ---------- */
  /* viewer(host, svg, opt) puts the SVG string svg in host with navigation by its viewBox (text stays vector at any zoom):
     wheel zooms about the cursor (the page does not scroll while the wheel is over the drawing; at fit the wheel zooms in), drag pans
     (left or middle button; one finger), two-finger pinch zooms and pans, double-click / double-tap fits; on-canvas +, − and Fit buttons.
     opt: { height (CSS, default '70vh'), level (initial zoom, 1 = fit), max (default 64), onchange(level) }.
     Returns { level(), set(level) (about the center), zoom(f, clientX, clientY), fit(), el (the svg), box }. */
  function viewer(host, svg, opt) {
    opt = opt || {}; const MAX = opt.max || 64, MIN = 0.5;
    host.innerHTML = `<div class="sdx-view" style="position:relative;overflow:hidden;height:${opt.height || '70vh'};touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;background:#fff">${svg}`
      + '<div class="sdx-btns" style="position:absolute;right:6px;top:6px;display:flex;gap:4px">'
      + ['+', '−', 'Fit'].map((t, i) => `<button type="button" data-sdx="${['in', 'out', 'fit'][i]}" aria-label="${['Zoom in', 'Zoom out', 'Zoom to fit'][i]}" style="min-width:30px;height:28px;padding:0 6px;font:600 13px system-ui,sans-serif;background:rgba(255,255,255,.92);border:1px solid #9aa4b2;border-radius:4px;cursor:pointer">${t}</button>`).join('') + '</div></div>';
    const box = host.firstElementChild, el = box.querySelector('svg');
    const v0 = (el.getAttribute('viewBox') || '0 0 10 10').split(/[\s,]+/).map(Number), v = v0.slice();
    el.setAttribute('preserveAspectRatio', 'xMidYMid meet'); el.style.width = '100%'; el.style.height = '100%'; el.style.display = 'block';
    const apply = () => { el.setAttribute('viewBox', v.map(q => +q.toFixed(4)).join(' ')); if (opt.onchange) opt.onchange(level()); };
    const level = () => v0[2] / v[2];
    /* drawing units per screen pixel, and the drawing point under client (x, y) (xMidYMid meet) */
    const geo = () => { const r = el.getBoundingClientRect(), k = Math.max(v[2] / (r.width || 1), v[3] / (r.height || 1)); return { r, k, ox: v[0] - (r.width * k - v[2]) / 2, oy: v[1] - (r.height * k - v[3]) / 2 }; };
    const at = (cx, cy) => { const g = geo(); return [g.ox + (cx - g.r.left) * g.k, g.oy + (cy - g.r.top) * g.k]; };
    function zoom(f, cx, cy) {
      const L = level(), f2 = Math.max(MIN / L, Math.min(MAX / L, f)); if (Math.abs(f2 - 1) < 1e-9) return;
      const p = cx == null ? [v[0] + v[2] / 2, v[1] + v[3] / 2] : at(cx, cy);
      v[0] = p[0] - (p[0] - v[0]) / f2; v[1] = p[1] - (p[1] - v[1]) / f2; v[2] /= f2; v[3] /= f2; apply();
    }
    const fit = () => { for (let i = 0; i < 4; i++) v[i] = v0[i]; apply(); };
    const set = L => { if (!(L > 0)) return; if (Math.abs(L - 1) < 1e-9) { fit(); return; } zoom(L / level()); };
    const pan = (dx, dy) => { const k = geo().k; v[0] -= dx * k; v[1] -= dy * k; apply(); };
    el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-Math.max(-300, Math.min(300, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY)) * 0.0015), e.clientX, e.clientY); }, { passive: false });
    box.addEventListener('wheel', e => e.preventDefault(), { passive: false });
    const P = new Map(); let last = null, tap = 0;
    el.addEventListener('pointerdown', e => { if (e.button !== 0 && e.button !== 1) return; e.preventDefault(); el.setPointerCapture && el.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); last = null; box.style.cursor = 'grabbing';
      if (e.pointerType === 'touch' && P.size === 1) { const t = Date.now(); if (t - tap < 300) { fit(); tap = 0; } else tap = t; } });
    el.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; const q = P.get(e.pointerId), dx = e.clientX - q[0], dy = e.clientY - q[1];
      if (P.size === 1) { P.set(e.pointerId, [e.clientX, e.clientY]); pan(dx, dy); return; }
      P.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...P.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (last) { pan(m[0] - last.m[0], m[1] - last.m[1]); if (last.d > 0 && d > 0) zoom(d / last.d, m[0], m[1]); } last = { m, d }; });
    const up = e => { P.delete(e.pointerId); last = null; if (!P.size) box.style.cursor = 'grab'; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
    el.addEventListener('dblclick', e => { e.preventDefault(); fit(); });
    box.querySelectorAll('[data-sdx]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.sdx; if (k === 'fit') fit(); else zoom(k === 'in' ? 1.5 : 1 / 1.5); }));
    /* SHNAV (2026-12-25; the Steel Bridge app's DWNAV of 2026-12-14, engineer: "add those to all the other apps that have the drawings"): ▲ previous and
       ▼ next sheet after the Fit button, disabled at the first / last sheet; with a single sheet, none. A click shows the sheet as the tool's Sheet list
       does; pressed from the keyboard, the arrow of the new preview takes the focus, so that Enter goes on */
    const nv = opt.nav, ns = (nv && nv.list) || [];
    if (ns.length > 1) { const btns = box.querySelector('.sdx-btns'), sp = document.createElement('span'); sp.style.width = '6px'; btns.append(sp);
      [['▲', -1, 'Previous sheet'], ['▼', 1, 'Next sheet']].forEach(([t, d, lb]) => { const b = btns.querySelector('button').cloneNode(false), i = ns.indexOf(nv.cur) + d, to = ns[i];
        b.removeAttribute('data-sdx'); b.dataset.dnav = String(d); b.textContent = t; b.setAttribute('aria-label', lb); b.title = to ? `${lb}: ${to.n || i + 1}. ${to.title}` : `${lb}: none (${d < 0 ? 'first' : 'last'} sheet)`;
        if (to) b.addEventListener('click', e => { nv.go(to.id); if (e.detail === 0) { const q = document.querySelector(`.sdx-btns [data-dnav="${d}"]:not(:disabled)`); if (q) q.focus(); } });
        else { b.disabled = true; b.style.opacity = '0.4'; b.style.cursor = 'default'; } btns.append(b); }); }
    if (opt.level && opt.level !== 1) requestAnimationFrame(() => set(opt.level));
    return { level, set, zoom, fit, el, box };
  }

  /* ---------- printing the sheets (browser; 2026-11-03, engineer's request) ---------- */
  /* sheetSVG(D, s, opt): sheet s as an SVG whose viewBox is its outer border, so the SVG scaled to the paper is the sheet at its plot scale */
  function sheetSVG(D, s, opt) { return toSVG(D, Object.assign({ i0: s.i0, i1: s.i1, bg: '#fff', title: s.title, frame: [s.ox || 0, 0, (s.ox || 0) + s.W, s.H] }, opt || {})); }
  /* the outer border of a sheet, SHEET_INSET paper inches inside the paper edge (the sheet itself stays W x H: sheetSVG prints the whole
     paper, so the scale is unchanged and the border lands 0.25 in inside the page edge) */
  const SHEET_INSET = 0.25;
  function sheetBorder(D, l, ox, W, H, k) { const e = SHEET_INSET * k; return D.rect(l, ox + e, e, ox + W - e, H - e); }
  const PRINT_NOTE = 'Print sheet / Print all sheets: one 11 × 17 in (B-size) landscape page per sheet, each at its plot scale, through the browser\'s print dialog (choose Save as PDF there). '
    + 'If the dialog does not pick it up, choose paper Tabloid / 11 × 17 (Ledger), Landscape, Margins None and Scale 100 % (Actual size / Default).';
  const PR = { done: null };
  const MBOX = ['top-left-corner', 'top-left', 'top-center', 'top-right', 'top-right-corner', 'right-top', 'right-middle', 'right-bottom', 'bottom-right-corner',
    'bottom-right', 'bottom-center', 'bottom-left', 'bottom-left-corner', 'left-bottom', 'left-middle', 'left-top'];
  /* printSheets(items, opt): a print box with one page per sheet (#sdx-print, a direct child of body) and a style that, only while printing,
     shows that box alone on named pages "sdxsheet" (size w × h in, margin 0, no margin boxes; !important and moved last in the head at
     beforeprint, so the tools' unnamed @page rules, e.g. the Report's letter pages, running header and page numbers, do not apply to
     them: Chromium lets a later unnamed @page override an earlier named one), and the selectors outrank the Report's print rules
     (shared/report.js body.rp-printing), so a tool's own beforeprint handler (which prepares its Report) cannot take the pages over. The box,
     the style and the body class are removed after printing (afterprint). Without printSheets nothing of this is in the page: Ctrl+P and
     the browser's Print print the Report as before. */
  function printSheets(items, opt) {
    opt = opt || {}; const pw = (opt.paper || [17, 11])[0], ph = (opt.paper || [17, 11])[1], warn = [];
    if (typeof document === 'undefined' || !items || !items.length) return { pages: 0, warn: ['nothing to print'] };
    if (PR.done) PR.done();
    const B = 'html body.sdx-printing', css = document.createElement('style'); css.id = 'sdx-print-css';
    css.textContent = `@page sdxsheet{size:${pw}in ${ph}in!important;margin:0!important;${MBOX.map(m => `@${m}{content:none!important;}`).join('')}}
#sdx-print{display:none;}
@media print{
  ${B}>*:not(#sdx-print):not(#sdx-print){display:none!important;}
  html:has(body.sdx-printing),${B}{height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;margin:0!important;padding:0!important;border:0!important;background:#fff!important;zoom:1!important;transform:none!important;}
  ${B}>div#sdx-print#sdx-print{display:block!important;visibility:visible!important;position:static!important;margin:0!important;padding:0!important;zoom:1!important;transform:none!important;}
  ${B}>div#sdx-print#sdx-print>.sdx-sheet{page:sdxsheet;display:block!important;visibility:visible!important;width:${pw}in;height:${ph}in;margin:0;padding:0;overflow:hidden;break-inside:avoid;break-before:auto;break-after:page;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  ${B}>div#sdx-print#sdx-print>.sdx-sheet:last-child{break-after:auto;}
  ${B}>div#sdx-print#sdx-print>.sdx-sheet>svg{display:block!important;visibility:visible!important;width:${pw}in!important;height:${ph}in!important;max-width:none!important;}
}`;
    const box = document.createElement('div'); box.id = 'sdx-print'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = items.map(it => `<div class="sdx-sheet">${typeof it === 'string' ? it : it.svg}</div>`).join('');
    box.querySelectorAll('.sdx-sheet>svg').forEach((el, i) => {
      el.setAttribute('width', pw + 'in'); el.setAttribute('height', ph + 'in'); el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      const v = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
      if (v.length === 4 && v[2] > 0 && v[3] > 0 && Math.abs(v[2] / v[3] - pw / ph) > 0.002 * pw / ph) warn.push(`sheet ${i + 1}: its proportions (${+(v[2] / v[3]).toFixed(4)}) are not the paper's (${+(pw / ph).toFixed(4)}); printed to fit, not at its plot scale`);
    });
    document.head.appendChild(css); document.body.appendChild(box); document.body.classList.add('sdx-printing');
    let late = null;
    function done() {
      PR.done = null; window.removeEventListener('afterprint', after); window.removeEventListener('beforeprint', before);
      if (late) { ['pointerdown', 'keydown', 'focus'].forEach(t => window.removeEventListener(t, late, true)); late = null; }
      document.body.classList.remove('sdx-printing'); box.remove(); css.remove();
    }
    function after() { setTimeout(() => { if (PR.done === done) done(); }, 0); }
    /* last in the head when printing starts, after any style a tool's beforeprint handler adds (its @page rules) */
    function before() { if (css.isConnected) document.head.appendChild(css); }
    PR.done = done; window.addEventListener('afterprint', after); window.addEventListener('beforeprint', before);
    if (warn.length && window.console) console.warn('SharedDxf.printSheets: ' + warn.join('; '));
    try { (opt.print || window.print).call(window); }
    finally {
      /* print() returns when the dialog closes in Chrome, Edge and Firefox (afterprint restores the page); where it returns at once, the
         page is also restored on the next click, key or focus after the dialog */
      setTimeout(() => { if (PR.done !== done) return; late = () => setTimeout(() => { if (PR.done === done) done(); }, 0); ['pointerdown', 'keydown', 'focus'].forEach(t => window.addEventListener(t, late, true)); }, 500);
    }
    return { pages: items.length, warn };
  }

  /* ---------- reading back (tests, self-checks) ---------- */
  function parse(text) {
    const ln = String(text).split(/\r?\n/); if (ln[ln.length - 1] === '') ln.pop();
    const errors = [], pairs = [];
    if (ln.length % 2) errors.push(`odd number of lines (${ln.length}): group codes and values must come in pairs`);
    for (let i = 0; i + 1 < ln.length; i += 2) { const c = ln[i].trim(); if (!/^-?\d+$/.test(c)) errors.push(`line ${i + 1}: group code "${ln[i]}" is not an integer`); pairs.push([parseInt(c, 10), ln[i + 1]]); }
    const sections = {}, order = []; let i = 0;
    while (i < pairs.length) { const [c, v] = pairs[i];
      if (c === 0 && v === 'EOF') break;
      if (c === 0 && v === 'SECTION') { const nm = pairs[i + 1] && pairs[i + 1][0] === 2 ? pairs[i + 1][1] : '?', body = []; i += 2;
        while (i < pairs.length && !(pairs[i][0] === 0 && (pairs[i][1] === 'ENDSEC' || pairs[i][1] === 'EOF' || pairs[i][1] === 'SECTION'))) body.push(pairs[i++]);
        if (!pairs[i] || pairs[i][1] !== 'ENDSEC') errors.push(`section ${nm} has no ENDSEC`); else i++;
        sections[nm] = body; order.push(nm); continue; }
      errors.push(`pair ${i}: (${c}, ${v}) outside a section`); i++; }
    // split a list of pairs into records starting at group 0
    const recs = body => { const out = []; (body || []).forEach(p => { if (p[0] === 0) out.push({ type: p[1], codes: [] }); else if (out.length) out[out.length - 1].codes.push(p); }); return out; };
    const get = (r, c) => { const p = r.codes.find(q => q[0] === c); return p ? p[1] : undefined; };
    const all = (r, c) => r.codes.filter(q => q[0] === c).map(q => q[1]);
    // tables
    const tables = {}; let cur = null; recs(sections.TABLES).forEach(r => { if (r.type === 'TABLE') { cur = get(r, 2); tables[cur] = []; } else if (r.type === 'ENDTAB') cur = null; else if (cur) tables[cur].push(r); });
    // blocks
    const blocks = {}; let bk = null; recs(sections.BLOCKS).forEach(r => { if (r.type === 'BLOCK') { bk = { name: get(r, 2), ents: [] }; blocks[bk.name] = bk; } else if (r.type === 'ENDBLK') bk = null; else if (bk) bk.ents.push(r); });
    // entities, with POLYLINE vertices folded in
    const entities = []; let pl = null;
    recs(sections.ENTITIES).forEach(r => { if (r.type === 'VERTEX' && pl) { pl.verts.push([+get(r, 10), +get(r, 20)]); return; } if (r.type === 'SEQEND') { if (!pl) errors.push('SEQEND without POLYLINE'); pl = null; return; }
      if (pl) { errors.push('POLYLINE without SEQEND'); pl = null; }
      const e = { type: r.type, layer: get(r, 8), lt: get(r, 6), codes: r.codes, get: c => get(r, c), all: c => all(r, c) }; if (r.type === 'POLYLINE') { e.verts = []; e.closed = (+get(r, 70) & 1) === 1; pl = e; } entities.push(e); });
    if (pl) errors.push('POLYLINE without SEQEND at the end of ENTITIES');
    const eof = pairs.length && pairs[pairs.length - 1][0] === 0 && pairs[pairs.length - 1][1] === 'EOF';
    return { pairs, sections, order, tables, blocks, entities, eof, errors };
  }
  function validate(text) {
    const R = parse(text), errors = R.errors.slice(), H = R.sections.HEADER || [];
    if (!R.eof) errors.push('the file does not end with 0 EOF');
    if (R.order[0] !== 'HEADER') errors.push('the first section is not HEADER');
    const iv = H.findIndex(p => p[0] === 9 && p[1] === '$ACADVER'); if (iv < 0 || !H[iv + 1] || H[iv + 1][1] !== 'AC1009') errors.push('$ACADVER is not AC1009 (R12)');
    if (!R.sections.ENTITIES) errors.push('no ENTITIES section');
    const names = t => new Set((R.tables[t] || []).map(r => (r.codes.find(q => q[0] === 2) || [])[1]));
    const lay = names('LAYER'), lts = names('LTYPE'), dss = names('DIMSTYLE');
    (R.tables.LAYER || []).forEach(r => { const lt = (r.codes.find(q => q[0] === 6) || [])[1]; if (lt && !lts.has(lt)) errors.push(`layer ${(r.codes.find(q => q[0] === 2) || [])[1]}: linetype ${lt} not defined`); });
    const counts = {};
    R.entities.forEach(e => { counts[e.type] = (counts[e.type] || 0) + 1;
      if (e.layer == null) errors.push(`${e.type} without a layer`); else if (!lay.has(e.layer)) errors.push(`${e.type} on undefined layer ${e.layer}`);
      if (e.lt && !lts.has(e.lt)) errors.push(`${e.type} with undefined linetype ${e.lt}`);
      if (e.type === 'DIMENSION') { const bn = e.get(2), ds = e.get(3); if (!R.blocks[bn]) errors.push(`DIMENSION block ${bn} not defined`); if (ds && !dss.has(ds)) errors.push(`DIMENSION style ${ds} not defined`); }
      if (e.type === 'POLYLINE' && e.verts.length < 2) errors.push('POLYLINE with fewer than 2 vertices');
      [10, 20, 11, 21, 40, 50, 51].forEach(c => { const v = e.get(c); if (v !== undefined && !isFinite(+v)) errors.push(`${e.type}: group ${c} = "${v}" is not a number`); }); });
    return { ok: !errors.length, errors, counts, layers: [...lay] };
  }

  /* ---------- saving (browser) ---------- */
  function download(text, filename) {
    const name = String(filename || 'drawing.dxf').replace(/[^\w.\- ]+/g, '_'), blob = new Blob([text], { type: 'application/dxf' });
    if (typeof navigator !== 'undefined' && navigator.msSaveOrOpenBlob) { navigator.msSaveOrOpenBlob(blob, name); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = /\.dxf$/i.test(name) ? name : name + '.dxf';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  window.SharedDxf = { drawing, toSVG, sheetSVG, sheetBorder, SHEET_INSET, printSheets, PRINT_NOTE, viewer, str, frac, fmtIn, fmtFtIn, fmtFtIn16, runText, num, dimGeo, bbox, parse, validate, download, ACI, PEN_LW };
})();
