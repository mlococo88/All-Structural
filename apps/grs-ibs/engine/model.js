/* apps/grs-ibs/engine/model.js — the GRS-IBS project: defaults, normalize, file format, storage keys (window.GRSModel). No DOM.
   Saved data (CLAUDE.md §5): localStorage keys grsibs.* only.
     grsibs.project.current    the open project (autosave)
     grsibs.project.unreadable an autosave that could not be read (kept, never overwritten by a good one)
     grsibs.projects.v1        the saved-project list { name: project } (shared/projects.js mapStore)
     grsibs.ui, grsibs.open    the open tabs; the open project's name
   Units of the stored inputs are written beside each field below. Soil unit weights are in pcf and geosynthetic strengths in lb/ft (as the
   FHWA guide gives them); the engines convert to kip and ft. */
(function () {
  'use strict';
  const SCHEMA = 'grsibs.project', VERSION = 1;
  const KEYS = { current: 'grsibs.project.current', unreadable: 'grsibs.project.unreadable', list: 'grsibs.projects.v1', ui: 'grsibs.ui', open: 'grsibs.open' };

  /* facing units: actual sizes (in) and weight (lb) of FHWA-HRT-17-080 §3.4 and Appendix C; "custom" keeps what is entered */
  const FACING = {
    cmuSolid: { label: 'CMU, solid (7 5/8 × 7 5/8 × 15 5/8 in, 82 lb)', h: 7.625, w: 7.625, L: 15.625, W: 82 },
    cmuHollow: { label: 'CMU, hollow (7 5/8 × 7 5/8 × 15 5/8 in, 42 lb)', h: 7.625, w: 7.625, L: 15.625, W: 42 },
    srw: { label: 'Segmental unit (8 × 12 × 16 in, 80 lb)', h: 8, w: 12, L: 16, W: 80 },
    custom: { label: 'Other unit (enter its size)' }
  };

  const abutment = () => ({
    elev: 100,              // elevation of the bottom of the facing = top of the RSF (ft)
    courses: 18,            // number of facing courses
    de: 8,                  // clear space, top of facing to bottom of the strip (in)
    ab: 8,                  // setback, back of facing to the strip (in)
    B: 8,                   // base reinforcement length, without the facing (ft)
    D: 2.5,                 // depth of the RSF (ft)
    x: 2.5,                 // RSF projection in front of the facing (ft)
    Df: 2.5,                // embedment of the RSF base below the lowest grade in front (ft)
    batter: 0,              // facing setback per course (in)
    cut: 1,                 // cut slope behind the abutment, horizontal per 1 vertical
    wingL: 20, wingR: 20,   // wing wall lengths, from the face of the abutment (ft)
    ext: 4,                 // abutment face beyond each end of the strip (ft)
    face: { type: 'cmuSolid', h: 7.625, w: 7.625, L: 15.625, W: 82 },
    soil: {
      gr: 110, phir: 42, dmax: 0.75,        // reinforced fill: pcf, degrees, in
      gb: 120, phib: 34,                    // retained soil
      grb: 140,                             // road base of the integrated approach
      gRSF: 110,                            // RSF fill (use the effective weight below water)
      gf: 65, phif: 34, cf: 0,              // foundation soil: effective unit weight (pcf), φ' (degrees), c' (psf)
      muMode: 'auto', mu: 0.6,              // friction at the base of the GRS: 2/3 tan φr, or a tested value
      muRMode: 'auto', muR: 0.6             // friction at the base of the RSF
    },
    reinf: {
      Tf: 4800, T2: 1370,                   // ultimate and 2 % strain wide-width strength across the wall (lb/ft)
      bedN: 5,                              // bearing bed: courses with an extra layer at half spacing
      nz: 4, zones: null,                   // zones of the schedule; zones: [{ n: courses, L: ft }] entered by the engineer
      clr: 1,                               // space kept between the reinforcement and the cut slope (ft)
      sa: 12, Ta: 4800,                     // integrated approach: spacing of the wrapped layers (in), strength (lb/ft)
      roll: 12                              // roll width (ft)
    },
    cap: { mode: 'analytical', qn: 26, eps: 0.3 },   // composite: 'analytical' or 'test' (q_n in ksf and the strain at q_DL in %)
    settle: { layers: [{ name: 'Sand and gravel', t: 10, g: 65, kind: 'hough', C: 190, Cc: 0.2, Cr: 0.03, e0: 0.7, sp: 4 }, { name: 'Dense sand', t: 25, g: 65, kind: 'hough', C: 250, Cc: 0.2, Cr: 0.03, e0: 0.7, sp: 4 }], relief: 0 },
    global: { fs: null, method: '' }        // from slope stability software
  });

  function defaults() {
    return {
      schema: SCHEMA, v: VERSION,
      title: { name: '', number: '', location: '', client: '', by: '', checker: '', date: '', rev: '' }, notes: '',
      owner: 'none',                        // 'none' | 'ridot' | 'ctdot' | 'massdot'
      site: { water: false, flood: false, utilities: false, liq: false, interstate: false, As: 0.1, zone: 1,
        cross: '',                          // what the bridge crosses: '' (not answered) | 'road' | 'rail' | 'water' | 'other'; water: water too
        vc: null, vcReq: null, hc: null, hcReq: null,   // clearances below, provided and needed (ft): hc from the road's edge or the track's centerline to the wall
        barrier: false, shelf: null },      // MASH barrier in front of the walls; level shelf in front of the walls (ft)
      bridge: { span: 80, width: 34, road: 30.67, skew: 0, nG: 5, S: 7.25, ohL: 2.5, ohR: 2.5, type: 'steel', depth: 40, bf: 16, tf: 1, tw: 0.5, deckT: 8, haunch: 2, grade: 0, superelev: 0 },
      loads: { DC: 175, DCs: 118, DW: 20, PL: 0, llMode: 'auto', LL: 0, lanes: 0, IM: 33, heqMode: 'auto', heq: 2, brLanes: 0, src: null },   // brLanes: lanes braking together, 0 = all design lanes
      dia: { b: 4, tf: 18, w: 3, off: 0.5, top: 0, gc: 150, fc: 4, fy: 60, cover: 3, cheek: 0, embL: 0, Ag: 0, pad: 1,
        botN: 7, botS: 6, ftN: 7, ftS: 6, topN: 6, topS: 6, stS: 5, stSp: 12, stLegs: 4,   // N bars, size: footing bottom, footing top, diaphragm top; stirrups
        trS: 5, trSp: 12, sfS: 5, sfSp: 9 },   // transverse bars of the footing; side face bars of the diaphragm (each face)
      approach: { mode: 'auto', H: 4 },
      therm: { tmax: 120, tmin: -30, alpha: 6.5,
        kMode: 'auto', Kp: null, gEP: null },   // push of the approach as the bridge expands: 'auto' | 'move' | 'full' | 'rest'; full passive coefficient and load factor, null = worked
      stage: { q: null,                     // before the beams are set: construction surcharge (psf), null = RIDOT 600, others the traffic surcharge
        crane: false, Pc: null, pb: 5, pl: 5, xc: 3 },   // crane: outrigger load (kip), pad along the bridge and along the abutment (ft), back of the facing to the pad (ft)
      crit: { epsV: 1, epsL: 2, diff: 0.005, qs: 4, setl: 1, post: null },   // post: share of the settlement after construction (%), RIDOT
      same: true,                           // Abutment 2 uses Abutment 1's inputs
      abut: [abutment(), abutment()]
    };
  }

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  /* merge(d, s): the default's shape with the stored values of the same kind; unknown stored fields are kept (a newer version's file) */
  function merge(d, s) {
    if (Array.isArray(d)) return Array.isArray(s) ? s : d;
    if (isObj(d)) {
      const o = {};
      Object.keys(d).forEach(k => { o[k] = isObj(s) && s[k] !== undefined ? merge(d[k], s[k]) : d[k]; });
      if (isObj(s)) Object.keys(s).forEach(k => { if (!(k in o)) o[k] = s[k]; });
      return o;
    }
    if (d === null) return s === undefined ? null : s;
    if (typeof d === 'number') return typeof s === 'number' && isFinite(s) ? s : s === null ? null : d;
    return typeof s === typeof d ? s : d;
  }
  function normalize(p) {
    if (!isObj(p)) throw new Error('not a GRS-IBS project');
    if (p.schema && p.schema !== SCHEMA) throw new Error(`not a GRS-IBS project (${p.schema})`);
    if (p.v > VERSION) throw new Error(`saved by a newer version of this app (format ${p.v})`);
    const o = merge(defaults(), p);
    const ab = Array.isArray(p.abut) ? p.abut : [];
    o.abut = [0, 1].map(i => { const a = merge(abutment(), ab[i] || ab[0] || {}); a.settle.layers = (a.settle.layers || []).map(L => merge(abutment().settle.layers[0], L)); return a; });
    if (o.site.water && !(isObj(p.site) && p.site.cross !== undefined)) o.site.cross = 'water';   // saved before the crossing was asked
    o.schema = SCHEMA; o.v = VERSION;
    return o;
  }
  const newProject = () => defaults();
  /* the abutment inputs that are designed: Abutment 2 follows Abutment 1 (except its elevation) while "same" is on */
  function abutOf(P, i) { if (i === 1 && P.same) { const a = JSON.parse(JSON.stringify(P.abut[0])); a.elev = P.abut[1].elev; return a; } return P.abut[i]; }

  const toFile = p => ({ format: 'grs-ibs.project', version: VERSION, project: p });
  function fromFile(f) {
    if (isObj(f) && f.format === 'grs-ibs.project') return { project: normalize(f.project) };
    if (isObj(f) && f.schema === SCHEMA) return { project: normalize(f) };
    throw new Error('not a GRS-IBS project file');
  }
  function load(st) {
    let raw = null; try { raw = st && st.getItem(KEYS.current); } catch (e) { raw = null; }
    if (!raw) return { project: defaults(), source: 'default' };
    try { return { project: normalize(JSON.parse(raw)), source: 'saved' }; }
    catch (e) { try { st.setItem(KEYS.unreadable, raw); } catch (x) { /* full */ } return { project: defaults(), source: 'default', unreadable: true, error: e.message }; }
  }
  function save(st, p) { try { st.setItem(KEYS.current, JSON.stringify(p)); return true; } catch (e) { return false; } }
  const inputsText = p => JSON.stringify(p);

  window.GRSModel = { SCHEMA, VERSION, KEYS, FACING, defaults, abutment, normalize, newProject, abutOf, toFile, fromFile, load, save, inputsText, get: (P, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), P),
    set: (P, path, v) => { const ks = path.split('.'), last = ks.pop(), o = ks.reduce((a, k) => a[k], P); o[last] = v; } };
})();
