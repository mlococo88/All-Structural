/* shared/revit-export.js — the browser half of the Revit export toolkit (window.SharedRevitExport). Classic script, no state.
   Created 2026-12-09 (engineer 2026-12-08: "export to Revit with true 3D geometry"; the toolkit lives in this repo, CLAUDE.md §3).
   Tested in Node (tests/engine/revit-export.test.mjs). The Revit half (the Dynamo graph and its Python builder) is tools/revit/;
   the model-file format is tools/revit/FORMAT.md; what Revit rejected in the trial, and why, is tools/revit/LESSONS.md.

   There is no plug-in and no live link (work PCs block both): an app builds a model with these helpers, checks every solid
   (meshCheck), and downloads one model file (.json); the engineer opens tools/revit/AllStructural_Build.dyn in Dynamo, points it
   at the file and runs it. The builder makes concrete pieces as Structural Foundation families and everything else as DirectShapes.

   Geometry only: no engineering value is computed here. Units: feet. Coordinates: the app's own local frame (stated in the file),
   X, Y in plan, Z = elevation.

   API
     2D outlines (points [x, y], optional 3rd item a tag such as 'F' / 'B' for ladder caps):
       area2(P)                     signed area (counter-clockwise > 0)
       untangle(P)                  removes the small loops an inside offset corner makes where its miter overshoots (always wrap
                                    offset outlines in it: Revit rejects self-crossing outlines)
       simplify(P, tol = 0.01)      drops points within tol (ft; 0.01 ≈ 1/8 in) of the line through their neighbours. Only for
                                    flat-topped prisms: on a varying top it removes real break points
       ladder(P)                    cap triangles for a front/back strip (points tagged 'F' then 'B'): no slivers
       earclip(P)                   triangles [i, j, k] with the outline's orientation; always cuts the best-shaped ear
       rect(cx, cy, ax, ay), circle(cx, cy, r, n = 12)
     Polyhedra { v: [[x, y, z]…], f: [[i, j, k…]…] }: closed, outward-wound, planar faces:
       prism(P, zb(p), zt(p), caps?)  a plan outline with bottom and top elevations per point; caps = index lists (default the outline)
       loft(sections)                 joins equal-length 3D sections (first and last become caps)
       box(o, ax, ay, az, size)       a rectangular box: corner o, unit axes ax, ay, az, size [a, b, c]
       addFace(poly, ids)             one face if planar (1e-6 ft), else triangulated (warped quads keep their original diagonal order)
       finish(poly)                   flips every face if the volume is negative
       volume(poly), exportFaces(poly) (convex planar faces kept, the others triangulated)
       transform(poly, frame)         poly in a frame { o, x, y, z } (unit axes) -> world
     Checks:
       meshCheck(poly, { strict })    { closed, openEdges, minAngle, warp, minEdge, selfHits, problems: [string] }; strict (concrete)
                                      adds the sliver (2°) and the self-intersection tests
       modelCheck(M)                  [{ id, piece, problems }] for every component and instance solid; [] = ready to send
     The model file:
       model({ tag, name, coords, level: { name, elev }, frame?, materials? })   -> M, a builder:
         M.comp({ id, name, kind?: 'family' | 'directshape', category?, material, stage, info?, params?, polys })
         M.inst({ id, name, category?, material, stage, info?, params?, poly, at: [{ o, x, z, params? }], merge? })
         M.bar({ mark, size, host, partition, where?, segs: [{ t: 'L', a, b } | { t: 'A', a, b, m }] })
         M.setSheets({ grids, planes, views, sheets })   REVX-4 (2026-12-09): the optional sheets block (FORMAT.md), checked: names unique, references and views exist
       write(M)                       the model file text: ASCII only, coordinates rounded to 1e-6 ft (LESSONS.md)
       read(text)                     parse + format check (throws on a wrong format / version)
       download(text, fileName)       browser only: saves the file
     FORMAT ('all-structural-revit-model'), VERSION (1), TAG_RE, CAT (category keys -> Revit BuiltInCategory names) */
(function () {
  'use strict';
  const FORMAT = 'all-structural-revit-model', VERSION = 1, TAG_RE = /^[A-Za-z0-9_-]{1,16}$/, ID_RE = /^[A-Za-z0-9_.-]{1,40}$/;
  const CAT = { foundation: 'OST_StructuralFoundation', framing: 'OST_StructuralFraming', connection: 'OST_StructConnections', column: 'OST_StructuralColumns',
    floor: 'OST_Floors', generic: 'OST_GenericModel', railing: 'OST_GenericModel', bearing: 'OST_StructConnections' };

  /* ---------------- 2D ---------------- */
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const area2 = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  function untangle(poly) {
    let p = poly.slice(), guard = 0; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    outer: while (guard++ < 50) { const n = p.length;
      for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue;
        const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n];
        if (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) { const t = cr(c, d, a) / (cr(c, d, a) - cr(c, d, b));
          const X = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 'B'];
          p = j - i <= n - (j - i) ? [...p.slice(0, i + 1), X, ...p.slice(j + 1)] : [X, ...p.slice(i + 1, j + 1)];
          continue outer; } }
      break; }
    return p;
  }
  function ladder(poly) {
    const a = poly.filter(q => q[2] === 'F').length, b = poly.length - a, Bi = j => a + (b - 1 - j), T = []; let i = 0, j = 0;
    const d = (u, v) => Math.hypot(poly[u][0] - poly[v][0], poly[u][1] - poly[v][1]);
    while (i < a - 1 || j < b - 1) { if (j >= b - 1 || (i < a - 1 && d(i + 1, Bi(j)) <= d(i, Bi(j + 1)))) { T.push([i, i + 1, Bi(j)]); i++; } else { T.push([i, Bi(j + 1), Bi(j)]); j++; } }
    return T;
  }
  function simplify(poly, tol) {
    const tl = tol > 0 ? tol : 0.01; let p = poly.filter((q, i) => dist(q, poly[(i + 1) % poly.length]) > 1e-3), ch = true;
    while (ch && p.length > 3) { ch = false;
      for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
        const L = dist(a, c), off = L < 1e-9 ? 0 : Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L;
        if (off < tl || dist(a, b) < tl) { p.splice(i, 1); ch = true; break; } } }
    return p;
  }
  function earclip(pts2) {
    const n = pts2.length, idx = [...Array(n).keys()], ccw = area2(pts2) > 0, tris = [];
    const cr = (a, b, c) => (pts2[b][0] - pts2[a][0]) * (pts2[c][1] - pts2[a][1]) - (pts2[b][1] - pts2[a][1]) * (pts2[c][0] - pts2[a][0]);
    const inside = (p, a, b, c) => { const s = ccw ? 1 : -1; return s * cr(a, b, p) >= -1e-12 && s * cr(b, c, p) >= -1e-12 && s * cr(c, a, p) >= -1e-12; };
    const ang = (a, b, c) => { const u = [pts2[a][0] - pts2[b][0], pts2[a][1] - pts2[b][1]], w = [pts2[c][0] - pts2[b][0], pts2[c][1] - pts2[b][1]];
      return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w) || 1)))); };
    const q = (a, b, c) => Math.min(ang(c, a, b), ang(a, b, c), ang(b, c, a));
    let guard = 0;
    while (idx.length > 3 && guard++ < 5000) { let best = -1, bq = -1;
      for (let i = 0; i < idx.length; i++) { const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
        if ((ccw ? 1 : -1) * cr(a, b, c) <= 1e-12) continue;
        if (idx.some(j => j !== a && j !== b && j !== c && inside(j, a, b, c))) continue;
        const qq = q(a, b, c); if (qq > bq) { bq = qq; best = i; } if (n === 4) break; }   // a quad keeps its first valid diagonal (a warped quad's volume unchanged)
      if (best < 0) best = 1; const a = idx[(best + idx.length - 1) % idx.length], b = idx[best], c = idx[(best + 1) % idx.length];
      tris.push([a, b, c]); idx.splice(best, 1); }
    if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
    return tris;
  }
  const rect = (cx, cy, ax, ay) => [[cx - ax / 2, cy - ay / 2], [cx + ax / 2, cy - ay / 2], [cx + ax / 2, cy + ay / 2], [cx - ax / 2, cy + ay / 2]];
  const circle = (cx, cy, r, n) => { const k = n > 2 ? n : 12; return [...Array(k).keys()].map(i => [cx + r * Math.cos(2 * Math.PI * i / k), cy + r * Math.sin(2 * Math.PI * i / k)]); };

  /* ---------------- polyhedra ---------------- */
  function newell(P) { const n = [0, 0, 0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } return n; }
  const axes = n => { const ax = [0, 1, 2].reduce((m, i) => Math.abs(n[i]) > Math.abs(n[m]) ? i : m, 0); return [0, 1, 2].filter(i => i !== ax); };
  /* the 2D projection keeps the face's winding as seen from outside (the projection along a negative normal component flips it) */
  const proj = (P, n) => { const k = axes(n), ax = 3 - k[0] - k[1], s = n[ax] < 0 ? -1 : 1; return P.map(p => [p[k[0]] * s, p[k[1]]]); };
  function addFace(poly, ids) {
    const P = ids.map(i => poly.v[i]), n = newell(P), l = Math.hypot(...n); if (l < 1e-12) return;
    const nn = n.map(x => x / l), d0 = nn[0] * P[0][0] + nn[1] * P[0][1] + nn[2] * P[0][2];
    if (P.length === 3 || P.every(p => Math.abs(nn[0] * p[0] + nn[1] * p[1] + nn[2] * p[2] - d0) < 1e-6)) { poly.f.push(ids); return; }
    earclip(proj(P, nn)).forEach(t => poly.f.push(t.map(j => ids[j])));
  }
  function volume(poly) { let v = 0; for (const f of poly.f) for (let i = 1; i + 1 < f.length; i++) { const a = poly.v[f[0]], b = poly.v[f[i]], c = poly.v[f[i + 1]];
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6; }
  function finish(poly) { if (volume(poly) < 0) poly.f = poly.f.map(f => [...f].reverse()); return poly; }
  function prism(poly2, zb, zt, caps) {
    let p = poly2.map(q => [q[0], q[1]]), cp = caps || [[...p.keys()]];
    if (area2(p) < 0) { const n = p.length; p = p.reverse(); cp = cp.map(c => c.map(i => n - 1 - i).reverse()); }
    const n = p.length, P = { v: [...p.map(q => [q[0], q[1], zb(q)]), ...p.map(q => [q[0], q[1], zt(q)])], f: [] };
    for (const c of cp) { addFace(P, [...c].reverse()); addFace(P, c.map(i => i + n)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; addFace(P, [i, j, j + n, i + n]); }
    return finish(P);
  }
  function loft(secs) {
    const m = secs[0].length, P = { v: secs.flat().map(p => [...p]), f: [] };
    addFace(P, [...Array(m).keys()].reverse()); addFace(P, [...Array(m).keys()].map(i => i + (secs.length - 1) * m));
    for (let s = 0; s + 1 < secs.length; s++) for (let i = 0; i < m; i++) { const j = (i + 1) % m; addFace(P, [s * m + i, s * m + j, (s + 1) * m + j, (s + 1) * m + i]); }
    return finish(P);
  }
  const at = (o, ax, ay, az, a, b, c) => [0, 1, 2].map(k => o[k] + ax[k] * a + ay[k] * b + az[k] * c);
  function box(o, ax, ay, az, s) {
    const sec = h => [[0, 0], [s[0], 0], [s[0], s[1]], [0, s[1]]].map(q => at(o, ax, ay, az, q[0], q[1], h));
    return loft([sec(0), sec(s[2])]);
  }
  function transform(poly, F) { return { v: poly.v.map(p => at(F.o, F.x, F.y, F.z, p[0], p[1], p[2])), f: poly.f.map(f => [...f]) }; }
  function isConvex(P2) { let sg = 0; for (let i = 0; i < P2.length; i++) { const a = P2[i], b = P2[(i + 1) % P2.length], c = P2[(i + 2) % P2.length];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(cr) < 1e-12) continue; if (sg === 0) sg = Math.sign(cr); else if (Math.sign(cr) !== sg) return false; } return true; }
  function exportFaces(poly) {
    const out = [];
    for (const f of poly.f) { if (f.length === 3) { out.push(f); continue; }
      const P = f.map(i => poly.v[i]), n = newell(P), Q = proj(P, n);
      if (isConvex(Q)) out.push(f); else earclip(Q).forEach(t => out.push(t.map(j => f[j]))); }
    return out;
  }

  /* ---------------- checks (tools/revit/LESSONS.md: each is a reason Revit's TessellatedShapeBuilder rejected a piece) ---------------- */
  const MIN_TRI_DEG = 2.0, MAX_WARP = 1e-5, MIN_EDGE = 0.003;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]);
  function segHitsTri(p, q, a, b, c) {
    const n = cross(sub(b, a), sub(c, a)), sc = len(n), dp = dot3(sub(p, a), n), dq = dot3(sub(q, a), n);
    if (!(dp * dq < 0 && Math.abs(dp) > 1e-7 * sc && Math.abs(dq) > 1e-7 * sc)) return false;
    const t = dp / (dp - dq), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    return [[a, b], [b, c], [c, a]].every(([u, v]) => dot3(cross(sub(v, u), sub(x, u)), n) >= 1e-7 * sc * sc);
  }
  function meshCheck(poly, o) {
    const strict = !!(o && o.strict), V = poly.v, E = new Map(); let minAngle = 180, warp = 0, minEdge = Infinity;
    for (const f of poly.f) { const Q = f.map(i => V[i]), n = f.length;
      for (let i = 0; i < n; i++) { const k = f[i] + ',' + f[(i + 1) % n]; E.set(k, (E.get(k) || 0) + 1); minEdge = Math.min(minEdge, len(sub(Q[i], Q[(i + n - 1) % n]))); }
      if (n === 3) { for (let i = 0; i < 3; i++) { const u = sub(Q[(i + 2) % 3], Q[i]), w = sub(Q[(i + 1) % 3], Q[i]), l = len(u) * len(w);
          minAngle = Math.min(minAngle, l > 0 ? Math.acos(Math.max(-1, Math.min(1, dot3(u, w) / l))) * 180 / Math.PI : 0); } }
      else { const nn = newell(Q), l = len(nn); if (l > 0) { const d = Q.map(p => dot3(p, nn) / l); warp = Math.max(warp, Math.max(...d) - Math.min(...d)); } } }
    let openEdges = 0; E.forEach((c, k) => { const [i, j] = k.split(','); if (c !== 1 || E.get(j + ',' + i) !== 1) openEdges++; });
    let selfHits = 0;
    if (strict) { const T = []; poly.f.forEach(f => { for (let k = 1; k + 1 < f.length; k++) T.push([f[0], f[k], f[k + 1]]); });
      /* DKG (2026-12-09): only the pairs whose bounding boxes overlap are tested (an edge can only cross a triangle inside both boxes),
         by a sweep along x; each such pair both ways, as the full double loop did, so selfHits is the same count */
      const B = T.map(t => { const P = t.map(i => V[i]); return [0, 1, 2].map(k => [Math.min(P[0][k], P[1][k], P[2][k]), Math.max(P[0][k], P[1][k], P[2][k])]); });
      const ord = T.map((_, i) => i).sort((a, b) => B[a][0][0] - B[b][0][0]), hit = (i, j) => { let n = 0;
        for (const [e0, e1] of [[0, 1], [1, 2], [2, 0]]) if (segHitsTri(V[T[i][e0]], V[T[i][e1]], V[T[j][0]], V[T[j][1]], V[T[j][2]])) n++; return n; };
      for (let a = 0; a < ord.length; a++) { const i = ord[a], bi = B[i];
        for (let b = a + 1; b < ord.length && B[ord[b]][0][0] <= bi[0][1]; b++) { const j = ord[b], bj = B[j];
          if (bj[1][0] > bi[1][1] || bj[1][1] < bi[1][0] || bj[2][0] > bi[2][1] || bj[2][1] < bi[2][0] || T[i].some(x => T[j].includes(x))) continue;
          selfHits += hit(i, j) + hit(j, i); } } }
    const problems = [];
    if (openEdges) problems.push(`${openEdges} open or duplicate edges`);
    if (warp > MAX_WARP) problems.push(`warped face ${warp.toExponential(1)} ft`);
    if (minEdge < MIN_EDGE) problems.push(`edge ${minEdge.toFixed(4)} ft`);
    if (strict && minAngle < MIN_TRI_DEG) problems.push(`sliver triangle ${minAngle.toFixed(2)}°`);
    if (selfHits) problems.push(`${selfHits} self-intersections`);
    if (!(volume(poly) > 1e-9)) problems.push('no volume (or inward faces)');
    return { closed: openEdges === 0, openEdges, minAngle, warp, minEdge, selfHits, problems };
  }

  /* ---------------- the model file ---------------- */
  const r6 = x => Math.round(x * 1e6) / 1e6;
  const r6p = p => p.map(r6);
  function model(h) {
    const errs = [];
    if (!h || !TAG_RE.test(h.tag || '')) errs.push('the tag must be 1 to 16 letters, digits, - or _');
    if (!h || !h.level || !(isFinite(h.level.elev))) errs.push('the level elevation must be a number');
    if (errs.length) throw new Error('Revit model: ' + errs.join('; '));
    const M = { format: FORMAT, version: VERSION, project: { tag: h.tag, name: h.name || h.tag, units: 'feet', coords: h.coords || '', level: { name: h.level.name || `${h.tag} Datum`, elev: +h.level.elev },
      ...(h.frame ? { frame: h.frame } : {}), source: h.source || '' }, materials: h.materials || {}, components: [], instances: [], rebar: [] };
    const ids = new Set(), uniq = id => { if (!ID_RE.test(id || '')) throw new Error(`Revit model: the id "${id}" must be 1 to 40 letters, digits, ., - or _`);
      if (ids.has(id)) throw new Error(`Revit model: the id "${id}" is used twice`); ids.add(id); };
    const strP = p => { const o = {}; Object.keys(p || {}).forEach(k => { const v = p[k]; if (v !== null && v !== undefined && v !== '') o[k] = String(v); }); return o; };
    M.comp = c => { uniq(c.id); const kind = c.kind || (c.material === 'concrete' ? 'family' : 'directshape');
      M.components.push({ id: c.id, name: c.name || c.id, kind, category: kind === 'family' ? CAT.foundation : (CAT[c.category] || c.category || CAT.generic), material: c.material || 'steel',
        stage: c.stage || (kind === 'family' ? 'concrete' : 'steel'), info: c.info || '', params: strP(c.params), polys: c.polys }); return M; };
    M.inst = c => { uniq(c.id);
      M.instances.push({ id: c.id, name: c.name || c.id, category: CAT[c.category] || c.category || CAT.generic, material: c.material || 'steel', stage: c.stage || 'steel', info: c.info || '',
        params: strP(c.params), merge: !!c.merge, poly: c.poly, at: (c.at || []).map(F => ({ o: F.o, x: F.x, z: F.z, ...(F.params ? { params: strP(F.params) } : {}) })) }); return M; };
    M.bar = b => { M.rebar.push({ mark: b.mark, size: b.size, host: b.host, partition: b.partition || '', where: b.where || '', segs: b.segs }); return M; };
    /* REVX-4 (2026-12-09): the optional sheets block (FORMAT.md "sheets"): grids, reference planes, views with dimension strings, sheets.
       Checked here: unique grid / plane / view names and ids, every dimension's references and every sheet's views exist. */
    M.setSheets = S => { const nm = new Set(), ids = new Set(), bad = [];
      (S.grids || []).concat(S.planes || []).forEach(q => { if (!q.name || nm.has(q.name)) bad.push(`grid or plane name "${q.name}" missing or used twice`); nm.add(q.name); });
      (S.views || []).forEach(v => { if (!v.id || ids.has(v.id)) bad.push(`view id "${v.id}" missing or used twice`); ids.add(v.id); if (!/^(plan|section)$/.test(v.kind)) bad.push(`view ${v.id}: kind must be plan or section`);
        (v.dims || []).forEach(d => d.refs.forEach(r => { if (!nm.has(r)) bad.push(`view ${v.id}: dimension reference "${r}" is not a grid or plane`); }));
        (v.notes || []).forEach(n => { if (!String(n.text || '').trim()) bad.push(`view ${v.id}: a note without text`); }); });
      (S.sheets || []).forEach(sh => sh.views.forEach(v => { if (!ids.has(v)) bad.push(`sheet "${sh.name}": no view "${v}"`); }));
      if (bad.length) throw new Error('Revit model sheets: ' + bad.join('; ')); M.sheets = S; return M; };
    return M;
  }
  function plain(M) {
    const P = p => ({ v: p.v.map(r6p), f: exportFaces(p) });
    return { format: M.format, version: M.version, project: M.project, materials: M.materials,
      components: M.components.map(c => ({ ...c, polys: c.polys.map(P) })),
      instances: M.instances.map(c => ({ ...c, poly: P(c.poly), at: c.at.map(F => ({ ...F, o: r6p(F.o), x: r6p(F.x), z: r6p(F.z) })) })),
      rebar: M.rebar.map(b => ({ ...b, segs: b.segs.map(s => s.t === 'A' ? { t: 'A', a: r6p(s.a), b: r6p(s.b), m: r6p(s.m) } : { t: 'L', a: r6p(s.a), b: r6p(s.b) }) })),
      ...(M.sheets ? { sheets: M.sheets } : {}) };   // REVX-4 (2026-12-09): the optional sheets block (FORMAT.md), as the app gave it
  }
  /* ASCII only (\uXXXX escapes): Windows code pages break on the degree and foot marks otherwise (LESSONS.md) */
  const write = M => JSON.stringify(plain(M)).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  function read(text) {
    const D = JSON.parse(text);
    if (!D || D.format !== FORMAT) throw new Error(`not an All-Structural Revit model file (format "${D && D.format}")`);
    if (D.version !== VERSION) throw new Error(`model file version ${D.version}: this toolkit reads version ${VERSION}`);
    return D;
  }
  function modelCheck(M) {
    const out = [];
    M.components.forEach(c => c.polys.forEach((p, i) => { const r = meshCheck(p, { strict: c.kind === 'family' }); if (r.problems.length) out.push({ id: c.id, piece: i + 1, problems: r.problems }); }));
    M.instances.forEach(c => { const r = meshCheck(c.poly, {}); if (r.problems.length) out.push({ id: c.id, piece: 1, problems: r.problems });
      c.at.forEach((F, i) => { const ok = [F.x, F.z].every(v => Math.abs(len(v) - 1) < 1e-6) && Math.abs(dot3(F.x, F.z)) < 1e-6;
        if (!ok) out.push({ id: c.id, piece: i + 1, problems: ['placement axes x and z must be unit vectors at right angles'] }); }); });
    return out;
  }
  function download(text, fileName) {
    if (typeof document === 'undefined') throw new Error('download() needs a browser');
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.SharedRevitExport = { FORMAT, VERSION, TAG_RE, CAT, area2, untangle, simplify, ladder, earclip, rect, circle,
    newell, addFace, finish, volume, prism, loft, box, transform, exportFaces, meshCheck, modelCheck, model, write, read, download };
})();
