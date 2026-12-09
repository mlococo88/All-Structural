# Building an All-Structural model in Revit (Dynamo)

An All-Structural app (first: Steel Bridge) downloads a **model file** (`.json`). This folder turns that file into Revit elements:

- concrete pieces become exact solids, each in its own **Structural Foundation family** with "Can Host Rebar" on;
- steel, bearings, railings and the like become **DirectShapes** (Structural Framing, Structural Connections, Generic Models);
- repeated pieces (studs, bolts) are built once and placed at every point;
- rebar is placed in its concrete host.

There is no plug-in and no live link: you run one Dynamo graph. Every element gets Comments `<TAG> | <id> | <name>`, so each run
replaces what the last run made. The tag comes from the model file.

## What's in the folder

| File | What it is |
|---|---|
| `AllStructural_Build.dyn` | The Dynamo graph. This is the file you open. It embeds a copy of `build_model.py`. The apps offer it for download from `shared/revit-dyn.js`, which `update_dyn.py` writes. |
| `build_model.py` | The script inside the graph, as a plain file (only needed if the graph won't open). |
| `sample-model.json` | A small sample model (one girder under a slab, studs, bearing plates, 2 bars) for a first test run. |
| `FORMAT.md` | The model-file format, for app developers. |
| `LESSONS.md` | What Revit rejected in the trial and why. Read before changing the builder or the geometry. |
| `mock_revit.py`, `update_dyn.py` | Developer tools (below). |

## One-time setup (about 10 minutes)

1. Make a folder `C:\AllStructural` and copy `AllStructural_Build.dyn` into it. Put the model file next to it.
   Both can be downloaded from the app: Steel Bridge, 3D view tab, Export to Revit, "Download Revit model (.json)" and "Download Dynamo graph (.dyn)".
2. Start Revit. For a first test use a new project from the **Structural** template (US imperial), not a real job file. Save it.
3. Manage tab › Visual Programming › **Dynamo**. Open `C:\AllStructural\AllStructural_Build.dyn`.
4. Bottom-left of the Dynamo window: set the run mode to **Manual**.
5. If Dynamo asks about the Python engine, pick **CPython3**.

The graph has six boxes:

| Node | What it does |
|---|---|
| **1 · Model file** | Click **Browse…** and pick the model file. |
| **2 · Stages** | `["all"];` builds everything. Or name stages, e.g. `["steel","studs"];`. The Log lists the stages in the file. |
| **3 · Run** | False = check only. True = build. |
| **4 · Template path** | Leave blank. |
| **Build the model** | The Python script. |
| **Log** | What happened. |

## Check run (builds nothing)

6. Leave **3 · Run** on False and click **Run**.
7. Read the Log. It names the model, its stages, the family template and the bar types.
   If the template says **NOT FOUND**, find `Structural Foundation.rft` in Windows Explorer
   (usually `C:\ProgramData\Autodesk\RVT 20xx\Family Templates\English_I\`), paste its full path into node 4 and Run again.

## Build

8. Switch **3 · Run** to True and click **Run**. Don't click in Revit while it runs; it may flicker as each concrete family is made.
9. Read the Log. Expect `Made <stage>: <count>` lines. Any line starting **FAILED** names the piece and Revit's error: send that text.
10. Switch **3 · Run** back to False right away.

The log is also saved as `build_log.txt` next to the model file.

## Sheets

A model file with a `sheets` block (Steel Bridge: always) has a last stage, **sheets**. It makes grids (G1…, A1, P1…, A2), reference
planes for the dimensions, a framing plan, one elevation per girder and a typical section, with dimension strings, and places them on
sheets `<TAG>-S01`… with the **first title block loaded** in the project (load yours before the run; without one the sheets have none).
Re-running `["sheets"]` deletes and remakes them, so edits you make on those views and sheets are lost: duplicate a view or a sheet
before you annotate it. Any line starting **FAILED** (a view, a dimension, a viewport) names what Revit refused: send the log.

## Look at it

- Default 3D view, Detail Level **Fine**, Visual Style **Shaded**. Type **ZE** to zoom to fit.
- Elevations are real elevations, so in elevation views the model sits at its datum level (named in the Log).
- Parameters: the app's values (mark, plate sizes, grade, weight…) are text instance parameters in the group "All-Structural",
  so schedules can list them.

## Running again

Run again with the same stages: each stage first removes what it made last time. `["cleanup"];` removes everything with the
file's tag (elements and families).

## If something goes wrong

| Symptom | Fix |
|---|---|
| The Python node turns orange or red | Hover over it, read the message, send it. |
| "Family template NOT FOUND" | Paste the full path of `Structural Foundation.rft` into node 4. |
| "Not an All-Structural Revit model file" | The file is not from an app, or from a newer version: download it again from the app. |
| "parameter … could not be added" | The elements are built without that value. Send the line. |
| Nothing happens on Run | Run mode must be Manual and node 3 must be True. |

## For developers

- The browser half is `shared/revit-export.js` (`window.SharedRevitExport`): geometry helpers, the mesh check, the file writer.
  An app must run `modelCheck` and refuse the download while it reports problems.
- After any change to `build_model.py`: `python3 tools/revit/update_dyn.py` (the .dyn embeds the script), then
  `python3 tools/revit/mock_revit.py tools/revit/sample-model.json` (dry run against a stub Revit API; no XYZ operators).
- Tests: `node tests/engine/run.mjs revit-export revit-builder`.
- Exported model files of real projects are never committed to this public repo.
