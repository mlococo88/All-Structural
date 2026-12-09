# Model-file format: `all-structural-revit-model`, version 1

Written by `shared/revit-export.js` (`write`), read by `tools/revit/build_model.py`. One JSON object, ASCII only (other characters
as `\uXXXX`), coordinates rounded to 1e-6 ft. Units: feet. Coordinates: the app's local frame (stated in `project.coords`), Z = elevation.
A new field that older builders can ignore keeps the version; a change an older builder would misread raises it.

```
{
  "format": "all-structural-revit-model",
  "version": 1,
  "project": {
    "tag": "SB1",                 1-16 letters, digits, - or _ ; prefixes every Comment and family name
    "name": "…", "units": "feet", "coords": "X along …, Y …, Z = elevation",
    "level": { "name": "SB1 Datum EL 100.00", "elev": 100 },
    "frame": { … },               optional: how the local frame sits in State Plane (app-defined, informational)
    "source": "…"                 optional: the app and version that wrote it
  },
  "materials": { "<key>": { "name", "cls", "rgb": [r, g, b], "prefer": ["text to match an existing material"] } },   optional overrides
  "components": [ {
    "id": "G1",                   unique in the file (1-40 letters, digits, ., - or _)
    "name": "Girder 1",
    "kind": "family" | "directshape",      family = Structural Foundation family (concrete; can host rebar)
    "category": "OST_StructuralFraming",   a Revit BuiltInCategory name (families: OST_StructuralFoundation)
    "material": "concrete" | "steel" | "elastomer" | <a materials key>,
    "stage": "steel",             the builder's stage this piece belongs to
    "info": "…",
    "params": { "Mark": "G1", "Grade": "A709 50W" },   text values; "Mark" goes to the built-in Mark, others to text
                                                       instance parameters in the shared-parameter group "All-Structural"
    "polys": [ { "v": [[x, y, z], …], "f": [[i, j, k, …], …] } ]   closed, outward-wound solids; faces planar to 1e-6 ft
                                                                   and convex (others written as triangles)
  } ],
  "instances": [ {                one piece placed at many points (studs, bolts)
    "id", "name", "category", "material", "stage", "info", "params",
    "merge": true | false,        true: all placements in one DirectShape; false: one DirectShape per placement ("<name> #n")
    "poly": { "v", "f" },         the piece in its own frame
    "at": [ { "o": [x, y, z], "x": [..], "z": [..], "params": { … } } ]   origin and unit axes (y = z × x); per-placement params
  } ],
  "rebar": [ {
    "mark": "S1", "size": "#5",       "#3" … "#18", or a strand "0.5 in strand" / "0.6 in strand" / "0.7 in strand" (2026-12-09)
    "host": "<component id of a family>", "partition": "DECK", "where": "…",
    "segs": [ { "t": "L", "a": [x, y, z], "b": [x, y, z] } | { "t": "A", "a", "b", "m": a point on the arc } ]
  } ]
}
```

Optional `sheets` block (REVX-4, 2026-12-09; older builders ignore it): drawn by the builder's last stage, `sheets`.

```
"sheets": {
  "grids":  [ { "name": "G1", "a": [x, y, z], "b": [x, y, z] } ],       plan lines (z ignored); the name goes on the grid bubble
  "planes": [ { "name": "A1 G1", "a": [x, y, z], "b": [x, y, z] } ],    vertical reference planes through the line a-b ("<TAG> name" in Revit)
  "views":  [ { "id": "PLAN", "kind": "plan", "name": "Framing plan", "xy": [[x0, y0], [x1, y1]] (crop), "z": [z0, z1] (what to show),
                "hide": [component ids], "dims": [dim] },
              { "id": "E_G1", "kind": "section", "name": "…", "o": [x, y, z] (a point on the cut plane), "x": [..] (to the right on screen),
                "up": [0, 0, 1], "w": [w0, w1] (along x from o), "h": [h0, h1] (along up from o), "depth": d (ft beyond the cut), "dims": [dim] } ],
                the section looks toward -(x cross up)
  "sheets": [ { "name": "Girder elevations", "views": [view ids] } ]   stacked top to bottom at one scale; continued on another sheet when full
}
views may also carry "notes": [note] (2026-12-09; older builders ignore them): text placed in the view after its scale is chosen
note = { "name", "text" (lines split by \n), "at": a point in the view's plane, "away": the offset direction, "rows": offset in rows of 3/8 in
         on paper, "w": text width on paper (in, optional) }
dim = { "name", "refs": [grid or plane names, in order], "at": a point on the base line (in the view's plane), "dir": the line direction,
        "away": the offset direction, "rows": offset in rows of 3/8 in on paper (0 = through "at") }
```

The builder names views `<TAG> name`, numbers sheets `<TAG>-S01`…, uses the first title block loaded (34 x 22 in paper without one) and
the largest standard scale (1:12 to 1:2400) that fits about 80 % of the sheet; a new run of the stage deletes and remakes all of them.

Stages: the builder lists the stages found in the file (in file order, `rebar` last); `["all"]` builds every one.
