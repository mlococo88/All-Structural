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
    "mark": "S1", "size": "#5", "host": "<component id of a family>", "partition": "DECK", "where": "…",
    "segs": [ { "t": "L", "a": [x, y, z], "b": [x, y, z] } | { "t": "A", "a", "b", "m": a point on the arc } ]
  } ]
}
```

Stages: the builder lists the stages found in the file (in file order, `rebar` last); `["all"]` builds every one.
