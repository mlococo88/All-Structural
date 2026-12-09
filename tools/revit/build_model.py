# All-Structural Revit builder (model-file format "all-structural-revit-model", version 1; tools/revit/FORMAT.md)
# Dynamo Python Script node, CPython3 engine (Dynamo 2.13+ / Revit 2022 and later). Embedded in AllStructural_Build.dyn:
# run tools/revit/update_dyn.py after every change to this file, or Revit runs the old code.
#
# IN[0]  path to the model file (.json) an All-Structural app downloaded
# IN[1]  stages: "all", or any of the stage names in the file (e.g. "concrete", "steel", "deck", "studs", "rebar", "sheets") - or "cleanup" alone
# IN[2]  True = build.  False = only check the file, the family template and the bar types
# IN[3]  (optional) full path of a Structural Foundation family template (.rft) if the script can't find one
#
# Concrete pieces (kind "family") become Structural Foundation families built from exact solids, with "Can Host Rebar" on.
# Everything else becomes DirectShapes (Structural Framing / Structural Connections / Generic Models ...).
# Repeated pieces (instances: studs, bolts) are built once and placed by transform at every point.
# Every element gets Comments = "<TAG> | <id> | <name>"; families are named "<TAG> <id>". The tag comes from the file.
# The rules this script follows (no XYZ operators, nm(), list() before deleting, utf-8-sig, first error line only) are in
# tools/revit/LESSONS.md. Dry-run it with tools/revit/mock_revit.py before sending.

import clr, io, json, math, os, re, tempfile
clr.AddReference('RevitAPI')
clr.AddReference('RevitServices')
from Autodesk.Revit.DB import *
from Autodesk.Revit.DB.Structure import *
from RevitServices.Persistence import DocumentManager
from RevitServices.Transactions import TransactionManager
from System.Collections.Generic import List

doc = DocumentManager.Instance.CurrentDBDocument
app = doc.Application
TM = TransactionManager.Instance
LOG = []
FORMAT, VERSION = 'all-structural-revit-model', 1


def log(m):
    LOG.append(m)


def first_line(ex):
    s = str(ex)
    return s.splitlines()[0][:160] if s else repr(ex)


def nm(e):
    """Element name that works for element types under CPython3 (where e.Name can fail)."""
    getters = (lambda: e.Name,
               lambda: Element.Name.__get__(e),
               lambda: e.get_Parameter(BuiltInParameter.SYMBOL_NAME_PARAM).AsString(),
               lambda: e.get_Parameter(BuiltInParameter.ALL_MODEL_TYPE_NAME).AsString(),
               lambda: e.get_Parameter(BuiltInParameter.DATUM_TEXT).AsString())
    for g in getters:
        try:
            v = g()
            if v:
                return str(v)
        except Exception:
            pass
    return ''


def set_comment(el, key, name):
    p = el.get_Parameter(BuiltInParameter.ALL_MODEL_INSTANCE_COMMENTS)
    if p is not None and not p.IsReadOnly:
        p.Set('{} | {} | {}'.format(TAG, key, name))


def comment(el):
    try:
        p = el.get_Parameter(BuiltInParameter.ALL_MODEL_INSTANCE_COMMENTS)
        return (p.AsString() or '') if p is not None else ''
    except Exception:
        return ''


def xyz(p, o=(0.0, 0.0, 0.0)):
    return XYZ(p[0] - o[0], p[1] - o[1], p[2] - o[2])


def list_of(T, items):
    L = List[T]()
    for i in items:
        L.Add(i)
    return L


# ------------------------------------------------------------ project lookups
def get_level(name, elev):
    for lv in FilteredElementCollector(doc).OfClass(Level):
        if nm(lv) == name:
            return lv
    lv = Level.Create(doc, elev)
    try:
        lv.Name = name
    except Exception:
        pass
    return lv


DEFAULT_MATS = {
    'concrete': {'name': 'Concrete', 'cls': 'Concrete', 'rgb': [170, 168, 160], 'prefer': ['concrete, cast-in-place', 'concrete - cast-in-place']},
    'steel': {'name': 'Steel A709', 'cls': 'Metal', 'rgb': [123, 74, 45], 'prefer': []},
    'elastomer': {'name': 'Elastomer', 'cls': 'Generic', 'rgb': [40, 40, 40], 'prefer': []},
}


def get_material(doc_, name, cls, rgb, prefer=None):
    mats = list(FilteredElementCollector(doc_).OfClass(Material))
    for key in (prefer or []):
        for m in mats:
            if key in nm(m).lower():
                return m
    for m in mats:
        if nm(m) == name:
            return m
    m = doc_.GetElement(Material.Create(doc_, name))
    try:
        m.MaterialClass = cls
        m.Color = Color(rgb[0], rgb[1], rgb[2])
    except Exception:
        pass
    return m


def mat_spec(key):
    s = dict(DEFAULT_MATS.get(key, {'name': key, 'cls': 'Generic', 'rgb': [128, 128, 128], 'prefer': []}))
    s.update(D.get('materials', {}).get(key, {}))
    return s


MATS = {}


def material(key, doc_=None):
    s = mat_spec(key)
    name = '{} {}'.format(TAG, s['name'])
    if doc_ is not None:
        return get_material(doc_, name, s['cls'], s['rgb'])
    if key not in MATS:
        MATS[key] = get_material(doc, name, s['cls'], s['rgb'], s.get('prefer'))
    return MATS[key]


def find_template():
    if len(IN) > 3 and IN[3]:
        return str(IN[3])
    roots = []
    try:
        if app.FamilyTemplatePath:
            roots.append(app.FamilyTemplatePath)
    except Exception:
        pass
    roots.append(r'C:\ProgramData\Autodesk\RVT {}\Family Templates'.format(app.VersionNumber))
    found = []
    for root in roots:
        if not os.path.isdir(root):
            continue
        for dp, dn, fns in os.walk(root):
            for fn in fns:
                if fn.lower().endswith('.rft') and 'structural foundation' in fn.lower():
                    found.append(os.path.join(dp, fn))
    if not found:
        return None
    found.sort(key=lambda f: (0 if 'english_i' in f.lower() else 1, 'metric' in f.lower(), len(f)))
    return found[0]


# ------------------------------------------------------------ parameters (so Revit can schedule)
PARAM_OK = {}


def ensure_params(names, cats):
    """Text instance parameters for every name the file uses that the project lacks: a shared-parameter group 'All-Structural'
    bound to the categories used. Any failure is logged and the values are skipped (the elements are still built)."""
    missing = sorted(n for n in names if n not in ('Mark', 'Comments'))
    if not missing:
        return
    try:
        old = app.SharedParametersFilename
        spf = os.path.join(tempfile.gettempdir(), '{}_shared_params.txt'.format(TAG))
        if not os.path.exists(spf):
            io.open(spf, 'w', encoding='utf-8').close()
        app.SharedParametersFilename = spf
        defs = app.OpenSharedParameterFile()
        grp = defs.Groups.get_Item('All-Structural') or defs.Groups.Create('All-Structural')
        cs = app.Create.NewCategorySet()
        for c in cats:
            try:
                cs.Insert(Category.GetCategory(doc, getattr(BuiltInCategory, c)))
            except Exception:
                pass
        bound = set()
        it = doc.ParameterBindings.ForwardIterator()
        while it.MoveNext():
            bound.add(it.Key.Name)
        for n in missing:
            if n in bound:
                PARAM_OK[n] = True
                continue
            try:
                d = grp.Definitions.get_Item(n)
                if d is None:
                    try:
                        opt = ExternalDefinitionCreationOptions(n, SpecTypeId.String.Text)
                    except Exception:
                        opt = ExternalDefinitionCreationOptions(n, ParameterType.Text)
                    d = grp.Definitions.Create(opt)
                b = app.Create.NewInstanceBinding(cs)
                try:
                    ok = doc.ParameterBindings.Insert(d, b, GroupTypeId.IdentityData)
                except Exception:
                    ok = doc.ParameterBindings.Insert(d, b, BuiltInParameterGroup.PG_IDENTITY_DATA)
                PARAM_OK[n] = True
                if not ok:
                    log('  parameter "{}": binding not added (it may exist with another type)'.format(n))
            except Exception as ex:
                log('  parameter "{}" could not be added: {}'.format(n, first_line(ex)))
        if old:
            app.SharedParametersFilename = old
        log('Parameters: {} added or found ({})'.format(len(PARAM_OK), ', '.join(sorted(PARAM_OK))))
    except Exception as ex:
        log('Parameters could not be added ({}); the values are skipped'.format(first_line(ex)))


def set_params(el, params):
    for k in sorted(params or {}):
        v = params[k]
        try:
            if k == 'Mark':
                p = el.get_Parameter(BuiltInParameter.ALL_MODEL_MARK)
            else:
                p = el.LookupParameter(k)
            if p is not None and not p.IsReadOnly:
                p.Set(str(v))
        except Exception:
            pass


# ------------------------------------------------------------ geometry
def _tess(V, faces, mat_id, fallback):
    b = TessellatedShapeBuilder()
    b.OpenConnectedFaceSet(True)
    for f in faces:
        b.AddFace(TessellatedFace(list_of(XYZ, [V[i] for i in f]), mat_id))
    b.CloseConnectedFaceSet()
    b.Target = TessellatedShapeBuilderTarget.Solid
    b.Fallback = fallback
    b.Build()
    r = b.GetBuildResult()
    return [g for g in r.GetGeometricalObjects() if isinstance(g, Solid) and g.Volume > 1e-9], str(r.Outcome)


def _fan(faces):
    out = []
    for f in faces:
        for k in range(1, len(f) - 1):
            out.append([f[0], f[k], f[k + 1]])
    return out


def make_solids(polys, mat_id, origin=(0.0, 0.0, 0.0), label=''):
    # tries: 1) faces as given  2) every face split into triangles  3) Revit's "salvage" repair
    solids, failed = [], 0
    for n, p in enumerate(polys):
        V = [xyz(v, origin) for v in p['v']]
        got, why = [], []
        for faces, fb in ((p['f'], TessellatedShapeBuilderFallback.Abort),
                          (_fan(p['f']), TessellatedShapeBuilderFallback.Abort),
                          (_fan(p['f']), TessellatedShapeBuilderFallback.Salvage)):
            try:
                got, outcome = _tess(V, faces, mat_id, fb)
                if got:
                    break
                why.append('no solid (' + outcome + ')')
            except Exception as ex:
                why.append(first_line(ex)[:80])
        if got:
            solids.extend(got)
            if why:
                log('  {} piece {}: built on retry {}'.format(label, n + 1, len(why) + 1))
        else:
            failed += 1
            log('  {} piece {}: could not build - {}'.format(label, n + 1, ' / '.join(why)))
    return solids, failed


def union_all(solids):
    if len(solids) < 2:
        return solids
    out = solids[0]
    rest = []
    for s in solids[1:]:
        try:
            out = BooleanOperationsUtils.ExecuteBooleanOperation(out, s, BooleanOperationsType.Union)
        except Exception:
            rest.append(s)
    return [out] + rest


def poly_min(polys):
    xs = [v for p in polys for v in p['v']]
    return (min(v[0] for v in xs), min(v[1] for v in xs), min(v[2] for v in xs))


def frame(F):
    """Transform of a placement {o, x, z}: x and z unit vectors at right angles (checked by the app), y = z cross x."""
    X, Z = XYZ(*F['x']), XYZ(*F['z'])
    T = Transform.CreateTranslation(XYZ(*F['o']))
    T.BasisX = X
    T.BasisY = Z.CrossProduct(X)
    T.BasisZ = Z
    return T


# ------------------------------------------------------------ sheets (optional "sheets" block, FORMAT.md)
# Grids (plan lines, named), vertical reference planes (named, for dimensions), views (a plan, sections), dimension strings between
# grids and planes, and sheets with the views placed on the first title block loaded. Everything is named with the tag (views
# "<TAG> name", sheets "<TAG>-S01", planes "<TAG> name"; grids carry the Comments tag), so a new run replaces the last one.
SCALES = [12, 16, 24, 32, 48, 64, 96, 120, 192, 240, 360, 480, 600, 720, 960, 1200, 2400]
ROW = 0.375 / 12.0          # paper distance between dimension rows: 3/8 in (ft)
DEF_SHEET = (34.0 / 12, 22.0 / 12)   # paper size used when the sheet has no title block (ANSI D, ft)


def num(v, d=0.0):
    try:
        return float(v)
    except Exception:
        return d


def P3(a):
    return XYZ(float(a[0]), float(a[1]), float(a[2]) if len(a) > 2 else 0.0)


def mul(v, k):
    return XYZ(v.X * k, v.Y * k, v.Z * k)


def unit(v):
    l = v.GetLength()
    return mul(v, 1.0 / l) if l > 1e-12 else v


def view_type(kind):
    fams = {'plan': ['StructuralPlan', 'FloorPlan'], 'section': ['Section']}[kind]
    types_ = list(FilteredElementCollector(doc).OfClass(ViewFamilyType))
    for f in fams:
        for t in types_:
            try:
                if t.ViewFamily == getattr(ViewFamily, f):
                    return t
            except Exception:
                pass
    raise Exception('no {} view type in this project'.format(kind))


def clear_sheets():
    ids = List[ElementId]()
    for v in list(FilteredElementCollector(doc).OfClass(ViewSheet)):
        if str(num_str(lambda: v.SheetNumber)).startswith(TAG + '-S'):
            ids.Add(v.Id)
    for cls in (ViewPlan, ViewSection):
        for v in list(FilteredElementCollector(doc).OfClass(cls)):
            if nm(v).startswith(TAG + ' '):
                ids.Add(v.Id)
    for r in list(FilteredElementCollector(doc).OfClass(ReferencePlane)):
        if nm(r).startswith(TAG + ' '):
            ids.Add(r.Id)
    if ids.Count:
        doc.Delete(ids)
        doc.Regenerate()
    return ids.Count


def num_str(f):
    try:
        return f() or ''
    except Exception:
        return ''


def make_grid(g):
    a, b = P3(g['a']), P3(g['b'])
    gr = Grid.Create(doc, Line.CreateBound(XYZ(a.X, a.Y, 0.0), XYZ(b.X, b.Y, 0.0)))
    for n in (g['name'], TAG + '-' + g['name']):
        try:
            gr.Name = n
            break
        except Exception:
            pass
    set_comment(gr, 'SHEETS', g['name'])
    return gr


def make_plane(q, view):
    a, b = P3(q['a']), P3(q['b'])
    rp = doc.Create.NewReferencePlane(a, b, XYZ(0, 0, 1), view)
    try:
        rp.Name = TAG + ' ' + q['name']
    except Exception:
        pass
    return rp


def tagged_ids(keys):
    ids = List[ElementId]()
    for el in list(FilteredElementCollector(doc).WhereElementIsNotElementType()):
        parts = comment(el).split(' | ')
        if len(parts) > 1 and parts[0] == TAG and parts[1] in keys:
            ids.Add(el.Id)
    return ids


def make_view(v, lvl):
    if v['kind'] == 'plan':
        vw = ViewPlan.Create(doc, view_type('plan').Id, lvl.Id)
        z0, z1 = v['z']
        L = num(lvl.Elevation, PRJ['level']['elev'])
        try:
            r = vw.GetViewRange()
            for pl, off in ((PlanViewPlane.TopClipPlane, z1 - L + 10), (PlanViewPlane.CutPlane, z1 - L + 5),
                            (PlanViewPlane.BottomClipPlane, z0 - L - 2), (PlanViewPlane.ViewDepthPlane, z0 - L - 5)):
                r.SetLevelId(pl, lvl.Id)
                r.SetOffset(pl, off)
            vw.SetViewRange(r)
        except Exception as ex:
            log('  {}: view range not set ({})'.format(v['name'], first_line(ex)))
        (x0, y0), (x1, y1) = v['xy']
        bb = BoundingBoxXYZ()
        bb.Min = XYZ(x0, y0, z0 - 10)
        bb.Max = XYZ(x1, y1, z1 + 10)
        vw.CropBox = bb
        ext = (x1 - x0, y1 - y0)
    else:
        O, X, Y = P3(v['o']), unit(P3(v['x'])), unit(P3(v['up']))
        T = Transform.CreateTranslation(O)
        T.BasisX = X
        T.BasisY = Y
        T.BasisZ = X.CrossProduct(Y)
        bb = BoundingBoxXYZ()
        bb.Transform = T
        bb.Min = XYZ(v['w'][0], v['h'][0], -float(v['depth']))
        bb.Max = XYZ(v['w'][1], v['h'][1], 0.0)
        vw = ViewSection.CreateSection(doc, view_type('section').Id, bb)
        ext = (v['w'][1] - v['w'][0], v['h'][1] - v['h'][0])
    try:
        vw.Name = TAG + ' ' + v['name']
    except Exception as ex:
        log('  view name {}: {}'.format(v['name'], first_line(ex)))
    for k, val in (('CropBoxActive', True), ('CropBoxVisible', False)):
        try:
            setattr(vw, k, val)
        except Exception:
            pass
    try:
        vw.DetailLevel = ViewDetailLevel.Fine
    except Exception:
        pass
    if v.get('hide'):
        ids = tagged_ids(set(v['hide']))
        if ids.Count:
            try:
                vw.HideElements(ids)
            except Exception as ex:
                log('  {}: elements not hidden ({})'.format(v['name'], first_line(ex)))
    return vw, ext


def make_dim(vw, d, refs, scale):
    """d = {refs: [names], at: a point on the base line, dir: the line direction, away: the offset direction, rows: offset in rows}"""
    ra = ReferenceArray()
    n = 0
    for k in d['refs']:
        r = refs.get(k)
        if r is None:
            raise Exception('no grid or plane named ' + k)
        ra.Append(r)
        n += 1
    if n < 2:
        raise Exception('fewer than 2 references')
    off = float(d.get('rows', 1)) * ROW * scale
    A = P3(d['at']).Add(mul(unit(P3(d['away'])), off))
    B = A.Add(unit(P3(d['dir'])))
    return doc.Create.NewDimension(vw, Line.CreateBound(A, B), ra)


def make_note(vw, n, scale):
    """n = {text (lines split by \\n), at: a point in the view's plane, away: the offset direction, rows: offset in rows, w: width (paper in)}"""
    pos = P3(n['at']).Add(mul(unit(P3(n['away'])), float(n.get('rows', 1)) * ROW * scale))
    tn = TextNote.Create(doc, vw.Id, pos, n['text'].replace('\n', '\r'), doc.GetDefaultElementTypeId(ElementTypeGroup.TextNoteType))
    if n.get('w'):
        try:
            tn.Width = float(n['w']) / 12.0
        except Exception:
            pass
    return tn


def view_rows(v):
    """the paper rows a view needs below it: its dimension rows, and its notes (about two text lines a row)"""
    r = float(max([d.get('rows', 1) for d in v.get('dims', [])] or [0]))
    for n in v.get('notes', []):
        r = max(r, float(n.get('rows', 1)) + 0.5 * len(n['text'].split('\n')))
    return r + 1.0


def pick_scale(ext, room):
    for k in SCALES:
        if ext[0] / k <= room[0] and ext[1] / k <= room[1]:
            return k
    return SCALES[-1]


def build_sheets(S, made, lvl):
    n0 = clear_sheets()
    if n0:
        log('Sheets: removed {} views, sheets and planes from the last run'.format(n0))
    # title block: the first one loaded
    tb = None
    try:
        tb = FilteredElementCollector(doc).OfCategory(BuiltInCategory.OST_TitleBlocks).WhereElementIsElementType().FirstElement()
    except Exception:
        tb = None
    log('Sheets: title block {}'.format('"{}"'.format(nm(tb)) if tb is not None else 'none loaded (sheets without one; paper 34 x 22 in assumed)'))
    refs = {}
    for g in S.get('grids', []):
        gr = attempt_s(made, 'grids', g['name'], lambda g=g: make_grid(g))
        if gr is not None:
            refs[g['name']] = Reference(gr)
    views = {}
    for v in S.get('views', []):
        r = attempt_s(made, 'views', v['name'], lambda v=v: make_view(v, lvl))
        if r is not None:
            views[v['id']] = r
    pv = next((views[v['id']][0] for v in S.get('views', []) if v['kind'] == 'plan' and v['id'] in views), None)
    for q in S.get('planes', []):
        rp = attempt_s(made, 'reference planes', q['name'], lambda q=q: make_plane(q, pv))
        if rp is not None:
            refs[q['name']] = rp.GetReference()
    doc.Regenerate()
    # the paper: the first sheet's outline (its title block), else 34 x 22 in
    sheets = []
    def new_sheet(num_, name):
        sh = ViewSheet.Create(doc, tb.Id if tb is not None else ElementId.InvalidElementId)
        sh.SheetNumber = '{}-S{:02d}'.format(TAG, num_)
        sh.Name = name
        sheets.append(sh)
        return sh
    count = [0]
    def next_no():
        count[0] += 1
        return count[0]
    paper = None
    plans = []
    for sd in S.get('sheets', []):
        vs = [v for v in S.get('views', []) if v['id'] in sd['views'] and v['id'] in views]
        if not vs:
            continue
        sh = attempt_s(made, 'sheets', sd['name'], lambda sd=sd: new_sheet(next_no(), sd['name']))
        if sh is None:
            continue
        if paper is None:
            doc.Regenerate()
            try:
                o = sh.Outline
                paper = (num(o.Min.U), num(o.Min.V), num(o.Max.U) - num(o.Min.U), num(o.Max.V) - num(o.Min.V))
            except Exception:
                paper = None
            if not paper or paper[2] < 0.5 or paper[3] < 0.5:
                paper = (0.0, 0.0) + DEF_SHEET
            log('Sheets: paper {:.1f} x {:.1f} in'.format(paper[2] * 12, paper[3] * 12))
        plans.append((sh, sd, vs))
    if paper is None:
        return
    u0, v0, W, H = paper
    room = (W * 0.80, H * 0.76)          # left of a title strip on the right, above one at the bottom
    cu, top = u0 + W * 0.04 + room[0] / 2, v0 + H * 0.92
    gap = 0.1                            # paper ft between stacked views (titles)
    for sh, sd, vs in plans:
        # one scale for the views of a sheet; stacked from the top; a view that does not fit goes to a continuation sheet
        rows_ = [view_rows(v) for v in vs]   # 2026-12-09: notes too
        k = max(pick_scale(views[v['id']][1], (room[0], room[1] - (r * ROW + gap))) for v, r in zip(vs, rows_))
        cur, y, part = sh, top, 1
        for v, r in zip(vs, rows_):
            vw, ext = views[v['id']]
            try:
                vw.Scale = k
            except Exception as ex:
                log('  {}: scale not set ({})'.format(v['name'], first_line(ex)))
            for d in v.get('dims', []):
                attempt_s(made, 'dimensions', '{} {}'.format(v['name'], d.get('name', '')), lambda vw=vw, d=d: make_dim(vw, d, refs, k))
            for n in v.get('notes', []):   # 2026-12-09 (PS Bridge REVX-4): text notes below the view
                attempt_s(made, 'text notes', '{} {}'.format(v['name'], n.get('name', '')), lambda vw=vw, n=n: make_note(vw, n, k))
            h = ext[1] / k + r * ROW + gap
            if y - h < v0 + H * 0.12 and y < top - 1e-9:
                part += 1
                cur = attempt_s(made, 'sheets', sd['name'], lambda: new_sheet(next_no(), '{} ({})'.format(sd['name'], part)))
                if cur is None:
                    break
                y = top
            c = XYZ(cu, y - h / 2, 0.0)
            ok = True
            try:
                ok = Viewport.CanAddViewToSheet(doc, cur.Id, vw.Id)
            except Exception:
                ok = True
            if ok is False:
                log('FAILED viewports {}: Revit will not place it on {}'.format(v['name'], sd['name']))
                continue
            attempt_s(made, 'viewports', v['name'], lambda cur=cur, vw=vw, c=c: Viewport.Create(doc, cur.Id, vw.Id, c))
            y -= h
        log('  {}: 1" = {}\' ({}){}'.format(sd['name'], k / 12.0 if k % 12 else k // 12, '1:{}'.format(k), '' if part == 1 else ', on {} sheets'.format(part)))


def attempt_s(made, kind, label, fn):
    try:
        r = fn()
        made[kind] = made.get(kind, 0) + 1
        return r
    except Exception as ex:
        log('FAILED {} {}: {}'.format(kind, label, first_line(ex)))
        return None


# ------------------------------------------------------------ builders
def make_concrete_family(c):
    fam_name = '{} {}'.format(TAG, c['id'])
    old = [f.Id for f in list(FilteredElementCollector(doc).OfClass(Family)) if nm(f) == fam_name]
    for fid in old:
        doc.Delete(fid)
    if old:
        doc.Regenerate()
    O = poly_min(c['polys'])
    TM.ForceCloseTransaction()
    fdoc = app.NewFamilyDocument(TEMPLATE)
    try:
        family = build_family_doc(fdoc, c, O, fam_name)
    finally:
        try:
            fdoc.Close(False)
        except Exception:
            pass
    TM.EnsureInTransaction(doc)
    return place_family(family, c, O)


def build_family_doc(fdoc, c, O, fam_name):
    t = Transaction(fdoc, '{} geometry'.format(TAG))
    t.Start()
    fmat = material(c.get('material', 'concrete'), fdoc)
    solids, failed = make_solids(c['polys'], fmat.Id, O, c['id'])
    if failed:
        log('  {}: {} of {} solids failed to build'.format(c['id'], failed, len(c['polys'])))
    for s in union_all(solids):
        ff = FreeFormElement.Create(fdoc, s)
        p = ff.get_Parameter(BuiltInParameter.MATERIAL_ID_PARAM)
        if p is not None and not p.IsReadOnly:
            p.Set(fmat.Id)
    fam = fdoc.OwnerFamily
    p = None
    bip = getattr(BuiltInParameter, 'FAMILY_CAN_HOST_REBAR', None)
    if bip is not None:
        p = fam.get_Parameter(bip)
    if p is None:
        p = fam.LookupParameter('Can Host Rebar')
    if p is not None and not p.IsReadOnly:
        p.Set(1)
    else:
        log('  {}: could not switch on "Can Host Rebar" in the family'.format(c['id']))
    try:
        p = fam.get_Parameter(BuiltInParameter.FAMILY_STRUCT_MATERIAL_TYPE)
        if p is not None and not p.IsReadOnly:
            p.Set(int(StructuralMaterialType.Concrete))
    except Exception:
        pass
    t.Commit()
    path = os.path.join(tempfile.gettempdir(), fam_name + '.rfa')
    opt = SaveAsOptions()
    opt.OverwriteExistingFile = True
    fdoc.SaveAs(path, opt)
    return fdoc.LoadFamily(doc)


def place_family(family, c, O):
    sym = doc.GetElement(list(family.GetFamilySymbolIds())[0])
    if not sym.IsActive:
        sym.Activate()
        doc.Regenerate()
    p = sym.get_Parameter(BuiltInParameter.STRUCTURAL_MATERIAL_PARAM)
    if p is not None and not p.IsReadOnly:
        p.Set(material(c.get('material', 'concrete')).Id)
    inst = doc.Create.NewFamilyInstance(XYZ(O[0], O[1], O[2]), sym, LVL, StructuralType.Footing)
    doc.Regenerate()
    bb = inst.get_BoundingBox(None)
    if bb is not None:
        d = XYZ(O[0] - bb.Min.X, O[1] - bb.Min.Y, O[2] - bb.Min.Z)
        if d.GetLength() > 1e-4:
            ElementTransformUtils.MoveElement(doc, inst.Id, d)
    set_comment(inst, c['id'], c['name'])
    set_params(inst, c.get('params'))
    return inst


def category_id(name):
    cat = ElementId(getattr(BuiltInCategory, name, BuiltInCategory.OST_GenericModel))
    if not DirectShape.IsValidCategoryId(cat, doc):
        cat = ElementId(BuiltInCategory.OST_GenericModel)
    return cat


def new_directshape(c, solids, key, name, params):
    ds = DirectShape.CreateElement(doc, category_id(c['category']))
    ds.ApplicationId = TAG
    ds.ApplicationDataId = key
    ds.SetShape(list_of(GeometryObject, solids))
    try:
        ds.Name = name
    except Exception:
        pass
    set_comment(ds, key, name)
    set_params(ds, params)
    return ds


def make_directshape(c):
    solids, failed = make_solids(c['polys'], material(c['material']).Id, label=c['id'])
    if failed:
        log('  {}: {} of {} solids failed to build'.format(c['id'], failed, len(c['polys'])))
    if not solids:
        raise Exception('no solid could be built')
    return new_directshape(c, solids, c['id'], c['name'], c.get('params'))


def make_instances(c):
    """One solid built once (the piece in its own frame), then placed by transform at every point: one DirectShape per
    placement, or all of them in one DirectShape when c['merge'] (studs: thousands of identical pieces)."""
    solids, failed = make_solids([c['poly']], material(c['material']).Id, label=c['id'])
    if not solids:
        raise Exception('the piece could not be built')
    if c.get('merge'):
        out = []
        for F in c['at']:
            T = frame(F)
            out.extend(SolidUtils.CreateTransformed(s, T) for s in solids)
        new_directshape(c, out, c['id'], c['name'], c.get('params'))
        return len(c['at'])
    n = 0
    for i, F in enumerate(c['at']):
        try:
            T = frame(F)
            P = dict(c.get('params') or {})
            P.update(F.get('params') or {})
            new_directshape(c, [SolidUtils.CreateTransformed(s, T) for s in solids], c['id'], '{} #{}'.format(c['name'], i + 1), P)
            n += 1
        except Exception as ex:
            log('FAILED {} #{}: {}'.format(c['id'], i + 1, first_line(ex)))
    return n


BAR_DIA = {'#3': 0.375, '#4': 0.5, '#5': 0.625, '#6': 0.75, '#7': 0.875, '#8': 1.0, '#9': 1.128, '#10': 1.27, '#11': 1.41, '#14': 1.693, '#18': 2.257}   # in
# prestressing strands (PS Bridge, 2026-12-09): a bar type of this name; never matched to a reinforcing bar type by diameter (a 0.6 in strand is not a #5)
BAR_DIA.update({'0.5 in strand': 0.5, '0.6 in strand': 0.6, '0.7 in strand': 0.7})


def bar_dia_ft(bt):
    for attr in ('BarNominalDiameter', 'BarModelDiameter', 'BarDiameter'):
        try:
            v = getattr(bt, attr)
            if v:
                return float(v)
        except Exception:
            pass
    return None


def bar_type(size, create=False):
    """Find the bar type by name (#5, 5, No. 5 ...), then by diameter; optionally create it."""
    num = size.replace('#', '')
    pat = re.compile(r'^(#|no\.?\s*)?\s*' + re.escape(num) + r'(\b|\D)', re.I)
    types = list(FilteredElementCollector(doc).OfClass(RebarBarType))
    for bt in types:
        if pat.match(nm(bt).strip()):
            return bt
    want = BAR_DIA.get(size, 0.0) / 12.0
    for bt in ([] if 'strand' in size else types):
        d = bar_dia_ft(bt)
        if want > 0 and d is not None and abs(d - want) < 0.03 / 12.0:
            return bt
    if not create or want <= 0:
        return None
    bt = RebarBarType.Create(doc)
    try:
        bt.Name = size
    except Exception:
        pass
    for attr in ('BarNominalDiameter', 'BarModelDiameter', 'BarDiameter'):
        try:
            setattr(bt, attr, want)
        except Exception:
            pass
    for attr, mult in (('StandardBendDiameter', 6), ('StandardHookBendDiameter', 6), ('StirrupTieBendDiameter', 4)):
        try:
            setattr(bt, attr, want * mult)
        except Exception:
            pass
    log('  Created rebar bar type {} ({}" diameter)'.format(size, BAR_DIA[size]))
    return bt


def arc_radius(s):
    A, B, M = XYZ(*s['a']), XYZ(*s['b']), XYZ(*s['m'])
    a, b, c = B.DistanceTo(M), A.DistanceTo(M), A.DistanceTo(B)
    area = M.Subtract(A).CrossProduct(B.Subtract(A)).GetLength() / 2.0
    return a * b * c / (4.0 * area)


def bend_type(base, size, R):
    """A copy of the bar type whose standard bend matches the drawn bend radius R (ft, to bar centreline)."""
    name = '{} {} bend R{:.2f}in'.format(TAG, size, R * 12.0)
    for bt in FilteredElementCollector(doc).OfClass(RebarBarType):
        if nm(bt) == name:
            return bt
    bt = doc.GetElement(base.Duplicate(name).Id)
    db = bar_dia_ft(base) or BAR_DIA.get(size, 0.0) / 12.0
    try:
        bt.StandardBendDiameter = 2.0 * R - db
    except Exception as ex:
        log('  could not set the bend on {}: {}'.format(name, first_line(ex)))
    log('  Created bar type "{}" (bend diameter {:.2f}in)'.format(name, (2.0 * R - db) * 12.0))
    return bt


def find_tagged(key):
    for el in FilteredElementCollector(doc).WhereElementIsNotElementType():
        if comment(el).startswith('{} | {} |'.format(TAG, key)):
            return el
    return None


def bar_curves(segs, sharp=False):
    crv = List[Curve]()
    if not sharp:
        for s in segs:
            a, b = XYZ(*s['a']), XYZ(*s['b'])
            crv.Add(Line.CreateBound(a, b) if s['t'] == 'L' else Arc.Create(a, b, XYZ(*s['m'])))
        return crv
    pts = [XYZ(*segs[0]['a'])]
    for s in segs:
        a, b = XYZ(*s['a']), XYZ(*s['b'])
        if s['t'] == 'A':
            pts.append(XYZ(a.X, a.Y, b.Z))
        pts.append(b)
    clean = [pts[0]]
    for i in range(1, len(pts) - 1):
        d1 = pts[i].Subtract(clean[-1]).Normalize()
        d2 = pts[i + 1].Subtract(pts[i]).Normalize()
        if d1.CrossProduct(d2).GetLength() > 1e-6:
            clean.append(pts[i])
    clean.append(pts[-1])
    for i in range(len(clean) - 1):
        crv.Add(Line.CreateBound(clean[i], clean[i + 1]))
    return crv


def make_bar(b, host, bt, view):
    segs = b['segs']
    a0, b0 = XYZ(*segs[0]['a']), XYZ(*segs[0]['b'])
    d0 = b0.Subtract(a0).Normalize()
    # the bar's plane: the first segment and the first later one not parallel to it (a U-shaped stirrup's last leg is parallel to its
    # first: their cross product is zero; 2026-12-09)
    norm = None
    for s in segs[1:]:
        d1 = XYZ(*s['b']).Subtract(XYZ(*s['a'])).Normalize()
        c = d0.CrossProduct(d1)
        if c.GetLength() > 1e-6:
            norm = c.Normalize()
            break
    if norm is None:
        norm = d0.CrossProduct(XYZ.BasisZ if abs(d0.Z) < 0.9 else XYZ.BasisX).Normalize()
    rb, errs = None, []
    tries = ((False, True, 'as drawn'), (True, True, "sharp corners, Revit's standard bend"),
             (True, False, 'sharp corners, new shape'), (False, False, 'as drawn, new shape'))
    for sharp, use_existing, what in tries:
        try:
            rb = Rebar.CreateFromCurves(doc, RebarStyle.Standard, bt, None, None, host, norm, bar_curves(segs, sharp),
                                        RebarHookOrientation.Right, RebarHookOrientation.Right, use_existing, True)
            if errs:
                log('  {} bar {}: made on try {} ({})'.format(b['mark'], b.get('n', '?'), len(errs) + 1, what))
            break
        except Exception as ex:
            errs.append(first_line(ex)[:60])
    if rb is None:
        raise Exception('bar {} - '.format(b.get('n', '?')) + ' / '.join(errs))
    set_comment(rb, 'REBAR', b['mark'])
    for pname, val in (('Partition', b.get('partition', '')), ('Schedule Mark', b['mark'])):
        p = rb.LookupParameter(pname)
        if val and p is not None and not p.IsReadOnly:
            p.Set(val)
    if view is not None:
        try:
            rb.SetUnobscuredInView(view, True)
        except Exception:
            pass
    return rb


def build_rebar(bars, made):
    doc.Regenerate()
    hosts = {}

    def host_of(key):
        if key not in hosts:
            hosts[key] = find_tagged(key)
            if hosts[key] is None:
                log('Rebar for {} skipped: build its stage first ({} not found)'.format(key, key))
        return hosts[key]

    view = doc.ActiveView if isinstance(doc.ActiveView, View3D) else None
    types, counter, groups, order = {}, {}, {}, []
    for b in bars:
        counter[b['mark']] = counter.get(b['mark'], 0) + 1
        b['n'] = counter[b['mark']]
        p0 = b['segs'][0]['a']
        sig = (b['host'], b['mark'], tuple(tuple(round(v[i] - p0[i], 4) for i in range(3))
                                           for x in b['segs'] for v in (x['a'], x['b'], x.get('m', p0))))
        if sig not in groups:
            groups[sig] = []
            order.append(sig)
        groups[sig].append(b)
    for sig in order:
        grp = groups[sig]
        b0 = grp[0]
        host = host_of(b0['host'])
        if host is None:
            continue
        bt = types.get(b0['size'])
        if bt is None:
            bt = types[b0['size']] = bar_type(b0['size'], create=True)
        arcs = [x for x in b0['segs'] if x['t'] == 'A']
        if bt is not None and arcs:
            key = (b0['size'], round(arc_radius(arcs[0]), 3))
            if key not in types:
                types[key] = bend_type(bt, b0['size'], key[1])
            bt = types[key]
        if bt is None:
            log('FAILED rebar {}: no bar type {}'.format(b0['mark'], b0['size']))
            continue
        # Revit sometimes refuses one bar and takes its identical neighbour: make the first bar that works, copy it to the others
        tmpl, tpos, errs = None, None, []
        for b in grp:
            try:
                tmpl = make_bar(b, host, bt, view)
                tpos = b['segs'][0]['a']
                break
            except Exception as ex:
                errs.append(first_line(ex)[:120])
                if len(errs) >= 6:
                    break
        if tmpl is None:
            log('FAILED rebar {}: none of {} bars could be made - {}'.format(b0['mark'], len(grp), errs[0] if errs else ''))
            continue
        k = 'rebar ' + b0['mark']
        made[k] = made.get(k, 0) + 1
        for b in grp:
            p = b['segs'][0]['a']
            if p is tpos:
                continue
            try:
                ElementTransformUtils.CopyElement(doc, tmpl.Id, XYZ(p[0] - tpos[0], p[1] - tpos[1], p[2] - tpos[2]))
                made[k] += 1
            except Exception as ex:
                log('FAILED rebar {} bar {} (copy): {}'.format(b0['mark'], b['n'], first_line(ex)))


# ------------------------------------------------------------ main
with io.open(str(IN[0]), 'r', encoding='utf-8-sig') as fh:
    D = json.load(fh)
if D.get('format') != FORMAT or D.get('version') != VERSION:
    raise Exception('Not an All-Structural Revit model file version {} (format "{}", version {})'.format(VERSION, D.get('format'), D.get('version')))
PRJ = D['project']
TAG = PRJ['tag']
COMPS = D.get('components', [])
INSTS = D.get('instances', [])
BARS = D.get('rebar', [])
STAGES = []
for c in COMPS + INSTS:
    if c['stage'] not in STAGES:
        STAGES.append(c['stage'])
if BARS:
    STAGES.append('rebar')
SHEETS = D.get('sheets')
if SHEETS:
    STAGES.append('sheets')   # views, dimensions and sheets: last, they show the elements built before
stages = [str(s).lower() for s in (IN[1] if isinstance(IN[1], list) else [IN[1]])]
if 'all' in stages:
    stages = list(STAGES)
run = bool(IN[2])
log('{} ({}): {} pieces, {} repeated pieces at {} places, {} bars'.format(PRJ.get('name', TAG), TAG, len(COMPS), len(INSTS),
    sum(len(c['at']) for c in INSTS), len(BARS)))
log('Stages in the file: {}'.format(', '.join(STAGES) or 'none'))
unknown = [s for s in stages if s not in STAGES and s != 'cleanup']
if unknown:
    log('Not in the file (ignored): {}'.format(', '.join(unknown)))
NEED_TEMPLATE = any(c['kind'] == 'family' and c['stage'] in stages for c in COMPS)
TEMPLATE = find_template() if (NEED_TEMPLATE or not run) else None
log('Family template: {}'.format(TEMPLATE or ('NOT FOUND - put the full path of "Structural Foundation.rft" into IN[3]' if NEED_TEMPLATE else 'not needed')))
for size in sorted(set(b['size'] for b in BARS)):
    bt = bar_type(size)
    log('Rebar bar type {}: {}'.format(size, 'found "{}"'.format(nm(bt)) if bt else 'not in this project - the script will create it'))

if not run:
    log('Set the Run toggle to True to build: ' + ', '.join(stages))
else:
    TM.EnsureInTransaction(doc)
    if 'cleanup' in stages:
        ids = List[ElementId]()
        for el in list(FilteredElementCollector(doc).WhereElementIsNotElementType()):
            if comment(el).startswith(TAG + ' |'):
                ids.Add(el.Id)
        for f in list(FilteredElementCollector(doc).OfClass(Family)):
            if nm(f).startswith(TAG + ' '):
                ids.Add(f.Id)
        doc.Delete(ids)
        log('Cleanup: deleted {} elements and families'.format(ids.Count))
        n = clear_sheets()
        if n:
            log('Cleanup: deleted {} views, sheets and reference planes'.format(n))
        stages = []
    LVL = get_level(PRJ['level']['name'], PRJ['level']['elev'])
    made = {}

    def attempt(kind, label, fn):
        try:
            r = fn()
            made[kind] = made.get(kind, 0) + (r if isinstance(r, int) and not isinstance(r, bool) else 1)
            return r
        except Exception as ex:
            log('FAILED {} {}: {}'.format(kind, label, first_line(ex)))
            try:
                TM.EnsureInTransaction(doc)
            except Exception:
                pass
            return None

    # re-running a stage replaces what that stage made last time (no separate cleanup run needed)
    keys = set(c['id'] for c in COMPS + INSTS if c['stage'] in stages)
    if any(c['kind'] == 'family' and c['stage'] in stages for c in COMPS) or 'rebar' in stages:
        keys.add('REBAR')   # bars live in the concrete, so they go when it is rebuilt
    if 'sheets' in stages:
        keys.add('SHEETS')   # the grids of the sheets stage (its views, sheets and planes go by name in build_sheets)
    if keys:
        ids = List[ElementId]()
        for el in list(FilteredElementCollector(doc).WhereElementIsNotElementType()):
            parts = comment(el).split(' | ')
            if len(parts) > 1 and parts[0] == TAG and parts[1] in keys:
                ids.Add(el.Id)
        if ids.Count:
            doc.Delete(ids)
            doc.Regenerate()
            log('Replaced: removed {} elements from the last run'.format(ids.Count))
    names, cats = set(), set()
    for c in COMPS + INSTS:
        if c['stage'] in stages:
            names.update((c.get('params') or {}).keys())
            for F in c.get('at', []):
                names.update((F.get('params') or {}).keys())
            cats.add(c['category'])
    ensure_params(names, cats)
    for st in [s for s in STAGES if s in stages and s != 'rebar']:
        for c in [c for c in COMPS if c['stage'] == st]:
            if c['kind'] == 'family':
                if TEMPLATE is None:
                    log('{} skipped: no family template'.format(c['id']))
                    continue
                inst = attempt(st, c['id'], lambda c=c: make_concrete_family(c))
                if inst is not None and any(b['host'] == c['id'] for b in BARS):
                    log('  {} can host rebar: {}'.format(c['id'], RebarHostData.IsValidHost(inst)))
            else:
                attempt(st, c['id'], lambda c=c: make_directshape(c))
        for c in [c for c in INSTS if c['stage'] == st]:
            attempt(st + ' (placed)', c['id'], lambda c=c: make_instances(c))
    if 'rebar' in stages:
        build_rebar(BARS, made)
    if 'sheets' in stages:
        try:
            build_sheets(SHEETS, made, LVL)
        except Exception as ex:
            log('FAILED sheets: {}'.format(first_line(ex)))
    TM.TransactionTaskDone()
    for k in sorted(made):
        log('Made {}: {}'.format(k, made[k]))
try:
    _lp = os.path.join(os.path.dirname(str(IN[0])), 'build_log.txt')
    with io.open(_lp, 'w', encoding='utf-8') as fh:
        fh.write(u'\n'.join(LOG))
    LOG.append('Log also saved to ' + _lp)
except Exception:
    pass
OUT = LOG
