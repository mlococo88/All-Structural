"""Dry-run build_model.py against a stub of the Revit API (no Revit needed):

    python3 tools/revit/mock_revit.py <model.json>

Runs the script three times (check only; build every stage; cleanup) and prints each log. It catches Python errors, wrong API
names and logic slips. It cannot tell whether Revit will accept a solid or a bar: the app's mesh check (SharedRevitExport.modelCheck)
covers the solids, and the real build_log.txt the rest. XYZ deliberately has NO + / - operators, so operator use fails here the same
way it fails in Revit (LESSONS.md). Exit code 1 if a run raised or logged FAILED.
"""
import sys, types, math, os, json

class Any:
    def __init__(s, *a, **k): pass
    def __getattr__(s, n): return Any()
    def __call__(s, *a, **k): return Any()
    def __iter__(s): return iter([])
    def __bool__(s): return True
    def __int__(s): return 1

class XYZ:
    def __init__(s, x=0, y=0, z=0): s.X, s.Y, s.Z = float(x), float(y), float(z)
    def GetLength(s): return math.sqrt(s.X ** 2 + s.Y ** 2 + s.Z ** 2)
    def Normalize(s):
        l = s.GetLength(); assert l > 1e-9, 'zero vector'; return XYZ(s.X / l, s.Y / l, s.Z / l)
    def Subtract(s, o): return XYZ(s.X - o.X, s.Y - o.Y, s.Z - o.Z)
    def Add(s, o): return XYZ(s.X + o.X, s.Y + o.Y, s.Z + o.Z)
    def DistanceTo(s, o): return s.Subtract(o).GetLength()
    def CrossProduct(s, o): return XYZ(s.Y * o.Z - s.Z * o.Y, s.Z * o.X - s.X * o.Z, s.X * o.Y - s.Y * o.X)
XYZ.BasisZ = XYZ(0, 0, 1); XYZ.BasisX = XYZ(1, 0, 0); XYZ.Zero = XYZ(0, 0, 0)

CNT = {}
def bump(k): CNT[k] = CNT.get(k, 0) + 1
COMMENTS = []

class Param:
    IsReadOnly = False; HasValue = True
    def Set(s, v): bump('param set')
    def AsString(s): return ''

class El:
    Name = 'x'; IsActive = True; Elevation = 0.0; Id = 1
    def __init__(s, kind='el'): s.kind = kind; bump(kind)
    def get_Parameter(s, p): return Param()
    def LookupParameter(s, n): return Param()
    def get_BoundingBox(s, v): return type('BB', (), {'Min': XYZ(0, 0, 0)})()
    def GetFamilySymbolIds(s): return [1]
    def Duplicate(s, n): bump('bar type copy'); return El('bt')
    def SetShape(s, l): assert len(l) > 0, 'empty shape'; bump('solids placed') if False else None; CNT['solids'] = CNT.get('solids', 0) + len(l)
    def __getattr__(s, n): return Any()

class Line:
    @staticmethod
    def CreateBound(a, b):
        assert a.DistanceTo(b) > 0.003, 'short line'; return ('L', a, b)

class Arc:
    @staticmethod
    def Create(a, b, m): return ('A', a, b, m)

class TSB:
    def __init__(s): s.f = []
    def OpenConnectedFaceSet(s, b): pass
    def AddFace(s, f): s.f.append(f)
    def CloseConnectedFaceSet(s): assert len(s.f) >= 4, 'fewer than 4 faces'
    def Build(s): pass
    def GetBuildResult(s): return type('R', (), {'GetGeometricalObjects': lambda self: [Solid()], 'Outcome': 'Success'})()

class Solid:
    Volume = 1.0

class Transform:
    @staticmethod
    def CreateTranslation(o):
        t = Transform(); t.Origin = o; return t
    def __setattr__(s, n, v):
        if n.startswith('Basis'): assert isinstance(v, XYZ) and abs(v.GetLength() - 1) < 1e-6, 'basis not unit'
        object.__setattr__(s, n, v)

class SolidUtils:
    @staticmethod
    def CreateTransformed(s, t): assert isinstance(t, Transform); return Solid()

class Coll:
    def __init__(s, d=None): pass
    def OfClass(s, c):
        n = getattr(c, '__name__', '')
        if n == 'RebarBarType': return [type('B', (El,), {'Name': k})('bt') for k in ['#5', '#7', '#8']]
        if n == 'ViewFamilyType': return [type('VFT', (El,), {'ViewFamily': f})('vft') for f in ['FloorPlan', 'StructuralPlan', 'Section']]
        return []
    def OfCategory(s, c):
        return type('CC', (), {'WhereElementIsElementType': lambda self: type('CT', (), {'FirstElement': lambda self: El('title block type')})()})()
    def WhereElementIsNotElementType(s):
        out = []
        for txt in COMMENTS:
            e = El('existing'); e.get_Parameter = (lambda t: lambda p: type('P', (Param,), {'AsString': lambda self: t})())(txt); out.append(e)
        return out

class BBox:
    def __init__(s): s.Transform = None; s.Min = XYZ(); s.Max = XYZ()
class RefArray:
    def __init__(s): s.n = 0
    def Append(s, r): s.n += 1
def _view(kind):
    v = El(kind); v.Name = ''; return v
def _section(d, t, bb):
    assert isinstance(bb.Transform, Transform), 'section box without a transform'
    assert bb.Min.X < bb.Max.X and bb.Min.Y < bb.Max.Y and bb.Min.Z < bb.Max.Z, 'empty section box'
    return _view('section view')
def _note(d, vid, pos, text, tid):
    assert isinstance(pos, XYZ), 'note position'; assert text.strip(), 'empty note'; assert '\n' not in text, 'Revit breaks lines with \\r'; return El('text note')
def _dim(v, line, ra):
    assert ra.n >= 2, 'dimension with fewer than 2 references'; return El('dimension')

db = types.ModuleType('Autodesk.Revit.DB')
db.__getattr__ = lambda n: Any()
for n, v in dict(XYZ=XYZ, Line=Line, Arc=Arc, TessellatedShapeBuilder=TSB, Solid=Solid, FilteredElementCollector=Coll, Transform=Transform, SolidUtils=SolidUtils,
        TessellatedFace=lambda pts, m: list(pts), Level=type('Level', (), {'Create': staticmethod(lambda d, e: El('level'))}),
        Material=type('Material', (), {'Create': staticmethod(lambda d, n: 7)}), Family=type('Family', (), {}),
        FreeFormElement=type('FFE', (), {'Create': staticmethod(lambda d, s: El('freeform'))}),
        DirectShape=type('DS', (), {'CreateElement': staticmethod(lambda d, c: El('directshape')), 'IsValidCategoryId': staticmethod(lambda c, d: True)}),
        View3D=type('View3D', (), {}), Transaction=lambda d, n: Any(), SaveAsOptions=lambda: Any(),
        BooleanOperationsUtils=type('BOU', (), {'ExecuteBooleanOperation': staticmethod(lambda a, b, t: a)}),
        ElementTransformUtils=type('ETU', (), {'CopyElement': staticmethod(lambda d, i, v: bump('bar copy')), 'MoveElement': staticmethod(lambda d, i, v: None)}),
        BuiltInParameter=Any(), BuiltInCategory=Any(), ElementId=lambda *a: 1, Color=lambda *a: 1,
        Element=Any(), GeometryObject=object, Curve=object, Category=Any(), ExternalDefinitionCreationOptions=lambda *a: Any(),
        SpecTypeId=Any(), GroupTypeId=Any(), ParameterType=Any(), BuiltInParameterGroup=Any(),
        ViewFamily=type('VF', (), {'FloorPlan': 'FloorPlan', 'StructuralPlan': 'StructuralPlan', 'Section': 'Section'}), ViewFamilyType=type('ViewFamilyType', (), {}),
        ViewPlan=type('ViewPlan', (), {'Create': staticmethod(lambda d, t, l: _view('plan view'))}), ViewSection=type('ViewSection', (), {'CreateSection': staticmethod(_section)}),
        ViewSheet=type('ViewSheet', (), {'Create': staticmethod(lambda d, t: _view('sheet'))}), ReferencePlane=type('ReferencePlane', (), {}),
        Viewport=type('Viewport', (), {'Create': staticmethod(lambda d, s, v, p: El('viewport')), 'CanAddViewToSheet': staticmethod(lambda d, s, v: True)}),
        Grid=type('Grid', (), {'Create': staticmethod(lambda d, l: El('grid'))}), BoundingBoxXYZ=BBox, ReferenceArray=RefArray, Reference=lambda e: Any(),
        PlanViewPlane=Any(), ViewDetailLevel=Any(), ElementTypeGroup=type('ETG', (), {'TextNoteType': 'TextNoteType'}),
        TextNote=type('TextNote', (), {'Create': staticmethod(_note)})).items():
    setattr(db, n, v)
db.__all__ = [k for k in vars(db) if not k.startswith('_')] + ['StructuralType', 'TessellatedShapeBuilderTarget', 'TessellatedShapeBuilderFallback', 'BooleanOperationsType']
st = types.ModuleType('Autodesk.Revit.DB.Structure'); st.__getattr__ = lambda n: Any()
st.RebarBarType = type('RebarBarType', (), {'Create': staticmethod(lambda d: El('bt'))})
st.Rebar = type('Rebar', (), {'CreateFromCurves': staticmethod(lambda *a: El('rebar'))})
st.RebarHostData = type('RHD', (), {'IsValidHost': staticmethod(lambda e: True)})
st.__all__ = ['RebarBarType', 'Rebar', 'RebarHostData', 'RebarStyle', 'RebarHookOrientation', 'StructuralType', 'StructuralMaterialType']

class Doc:
    ActiveView = None
    def Regenerate(s): pass
    def Delete(s, i): pass
    def GetElement(s, i): return El('sym') if i != 7 else El('material')
    def GetDefaultElementTypeId(s, g): assert g == 'TextNoteType'; return 3
    Create = type('Cr', (), {'NewFamilyInstance': staticmethod(lambda *a: El('family instance')), 'NewReferencePlane': staticmethod(lambda a, b, c, v: El('reference plane')),
        'NewDimension': staticmethod(_dim)})
    ParameterBindings = type('PB', (), {'ForwardIterator': lambda self: type('It', (), {'MoveNext': lambda self: False})(), 'Insert': lambda self, d, b, g: True})()
    Application = type('App', (), {'FamilyTemplatePath': '', 'VersionNumber': '2025', 'SharedParametersFilename': '', 'Create': Any(),
        'OpenSharedParameterFile': staticmethod(lambda: Any()), 'NewFamilyDocument': staticmethod(lambda p: FDoc())})
class FDoc(Doc):
    OwnerFamily = El('family')
    def SaveAs(s, p, o): pass
    def LoadFamily(s, d): return El('loaded family')
    def Close(s, b): pass

rs = types.ModuleType('RevitServices.Persistence'); rs.DocumentManager = type('DM', (), {'Instance': type('I', (), {'CurrentDBDocument': Doc()})})
rt = types.ModuleType('RevitServices.Transactions'); rt.TransactionManager = type('TM', (), {'Instance': Any()})
sg = types.ModuleType('System.Collections.Generic')
class LG:
    def __getitem__(s, t): return type('L', (list,), {'Add': list.append, 'Count': property(len)})
sg.List = LG()
clr = types.ModuleType('clr'); clr.AddReference = lambda x: None
for k, v in {'clr': clr, 'Autodesk': types.ModuleType('Autodesk'), 'Autodesk.Revit': types.ModuleType('Autodesk.Revit'), 'Autodesk.Revit.DB': db,
             'Autodesk.Revit.DB.Structure': st, 'RevitServices': types.ModuleType('RevitServices'), 'RevitServices.Persistence': rs,
             'RevitServices.Transactions': rt, 'System': types.ModuleType('System'), 'System.Collections': types.ModuleType('System.Collections'),
             'System.Collections.Generic': sg}.items():
    sys.modules[k] = v

HERE = os.path.dirname(os.path.abspath(__file__))
path = sys.argv[1]
_D = json.load(open(path, encoding='utf-8-sig')); tag = _D['project']['tag']
HOSTS = sorted(set(b['host'] for b in _D.get('rebar', [])))   # the model already holds the rebar hosts and one old bar
code = open(os.path.join(HERE, 'build_model.py'), encoding='utf-8').read()
logp = os.path.join(os.path.dirname(os.path.abspath(path)), 'build_log.txt'); saved = open(logp, 'rb').read() if os.path.exists(logp) else None
bad = 0
for run, stages in [(False, ['all']), (True, ['all']), (True, ['cleanup'])]:
    CNT.clear(); COMMENTS[:] = ['{} | {} | x'.format(tag, k) for k in ['REBAR'] + HOSTS] if run else []
    g = {'IN': [path, stages, run, 'C:/x/Structural Foundation.rft']}
    try:
        exec(compile(code, 'build_model.py', 'exec'), g)
        out = g['OUT']
    except Exception as ex:
        out = ['RAISED: {}: {}'.format(type(ex).__name__, ex)]
    print('\n'.join(out)); print(json.dumps(CNT, sort_keys=True)); print('---')
    bad += sum(1 for l in out if l.startswith('FAILED') or l.startswith('RAISED'))
if saved is not None: open(logp, 'wb').write(saved)
elif os.path.exists(logp): os.remove(logp)
sys.exit(1 if bad else 0)
