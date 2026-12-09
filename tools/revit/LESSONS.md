# Lessons learned: Revit models via Dynamo

From the trial (Dec 2026): a single-span, 30° skew DOT sample bridge built end to end in Revit 2025 from its plans: 17 concrete
pieces, girders, bearings, rail, and 428 footing bars, with 0 failures. Read this before changing `build_model.py` or an app's
geometry, so the same mistakes are not repeated.

## Workflow that works
- The app writes one model file (`.json`); the Dynamo graph (`AllStructural_Build.dyn`) embeds the Python builder and reads it.
- Inputs: the file path, the stages, a Run toggle and an optional template path. The Watch node shows the log; the log is also saved
  as `build_log.txt` next to the file.
- Each stage replaces what it made last time, so there is no separate cleanup run. `["cleanup"]` deletes everything the script made.
- Everything the script makes is tagged: Comments `<TAG> | <id> | <name>`, families named `<TAG> <id>`.
- Before sending a builder change, dry-run it against the mock Revit API. The mock must NOT define XYZ operators.
- Keep a preview built from the same geometry, so the engineer can check the shapes before going to Revit.

## Modelling approach (no simplifications)
- Concrete: one loadable Structural Foundation family per piece.
  - Template: `C:\ProgramData\Autodesk\RVT 20xx\Family Templates\English-Imperial\Structural Foundation.rft`.
  - Geometry: FreeFormElement built from TessellatedShapeBuilder solids.
  - Settings: Can Host Rebar on; structural material Concrete.
  - Save to temp, load into the project, place it, then shift it so its bounding box lines up.
- Steel, bearings and rail: DirectShape elements (Structural Framing, Structural Connections and Generic Model categories).
- Rebar: `Rebar.CreateFromCurves` on the concrete family instance. Set Schedule Mark and Partition.
- A datum level is created.

## Revit / Dynamo Python mistakes
1. **No XYZ operators.** `a - b` fails under pythonnet. Use `a.Subtract(b)` and `a.Add(b)`.
2. **Names.** `element.Name` can throw "instance property must be accessed through a class instance".
   Read names through a fallback chain: Name, then Element.Name getter, then the SYMBOL_NAME_PARAM, ALL_MODEL_TYPE_NAME and DATUM_TEXT parameters.
3. **Don't delete while iterating** a FilteredElementCollector. Wrap it in `list(...)` first.
4. **Encoding.** Open the JSON with `io.open(..., encoding='utf-8-sig')` and write it ASCII-only. Windows cp1252 breaks otherwise.
5. A project may have **no structural template**. Find bar types by name, then by diameter, and create them if missing.
6. Show only the first line of each error. Revit messages are long.

## Rebar
- Revit refuses bars with arcs unless the arc matches the bar type's standard bend.
  Create a dedicated bar type, e.g. `<TAG> #5 bend R8.04in`, with inside bend diameter = 2R − db.
- If the arc is still refused, fall back to sharp corners and let Revit apply that bend.
- Revit randomly refuses some bars that are identical to their neighbours ("internal error").
  Fix: make one bar per shape (try other bars in the group if the first fails), then `ElementTransformUtils.CopyElement` it to the
  other positions. 428 bars came from 21 created bars. The same idea is used for repeated pieces (studs, bolts): build one solid,
  place transformed copies.
- Logs should name the mark and the bar number.

## Tessellated solids: what made Revit reject them
Check every mesh before sending it (`SharedRevitExport.meshCheck` / `modelCheck`; an app refuses the download while it reports problems):
- closed (each edge used twice, in opposite directions);
- no sliver triangles (concrete);
- no self-crossing (concrete);
- warp only at rounding level;
- no edge shorter than about 1/32 in (Revit's short-curve tolerance is about 0.0026 ft).

Causes found, and their fixes:
- **Self-crossing outlines.** At acute skew corners, an inside offset corner overshoots its miter.
  Trim the loop (`untangle`): find the crossing edges, drop the short loop and insert the crossing point. Then run the 3D
  self-intersection test.
- **Sliver triangles** from triangulating caps that have near-collinear points.
  - Use best-ear clipping (`earclip`), which always cuts the best-shaped ear.
  - For long wall strips, triangulate caps "ladder" style (`ladder`), between front and back points.
- **Near-collinear vertices** (0.08° turn). Drop points within 1/8 in of the line through their neighbours (`simplify`), but only
  on flat-topped prisms. Not where the top surface varies along the outline: it removes real crown and seat break points.
- **Rounding warp.** Writing to 1e-4 ft warped flat quads by about 5e-5. Write to 1e-6 ft.
- Planarity tolerance for keeping a polygon face: 1e-6 ft. Faces outside that get triangulated. Warped quads keep their original
  diagonal so volumes don't change.
- In Revit, retry each solid three ways: as given, all triangles, then Salvage. Log the outcome per piece.

## Quantity checks
Compare the model's quantities with the plans or the app (steel weight, concrete volume, rebar weight per mark) before trusting it.
In the trial: rebar weight matched the schedule; steel −1 %; footing concrete −2 %.
