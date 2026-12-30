/* apps/grs-ibs/engine/handoff.js — what this app takes from the girder apps (window.GRSHandoff). No DOM, no storage.
   Channels bearingLoads (HANDOFF.md §4.17) and superGeometry (§4.14); receiver id 'grsibs' (§4.19).
     loadsOf(p) -> { ok, error, warnings, ab: [{ n, DC1, DC2, DW, PL, LL }×2], fields: [{ path, label, unit, value, how }] }
     geomOf(p)  -> { ok, error, warnings, fields }
     partOf(p)  -> { ok, error, warnings, fields, n }: the bridge inputs a bearingLoads payload can fill (span, type), for a project whose
                   geometry was not sent; n: its girder count, not filled in: without the spacing and the width it cannot fit the bridge
     apart(a, b) -> true when two hand-offs were sent more than a day apart
   The loads are the unfactored girder reactions summed over the girders of each abutment; the larger abutment is used for each load.
   DC1 as sent holds the utilities and future items the sender put there; DW holds the wearing surface; PL is separate. The girder live
   load reactions are returned for comparison only (each has its own distribution factor). A bridge of more than one span is refused. */
(function () {
  'use strict';
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, num = v => typeof v === 'number' && isFinite(v), OWN = { RIDOT: 'ridot', MassDOT: 'massdot', CTDOT: 'ctdot' };
  function loadsOf(p) {
    const ck = window.SharedBearingLoads.check(p); if (ck.error) return { ok: false, error: ck.error, warnings: [], ab: [], fields: [] };
    const warnings = (ck.warnings || []).slice(), at = k => p.lines.filter(l => l.support === `Abut. ${k}`);
    const A = [at(1), at(2)]; if (p.lines.some(l => /^Pier/.test(l.support))) return { ok: false, error: 'this app designs a single-span bridge; the hand-off has piers', warnings, ab: [], fields: [] };
    if (!A[0].length && !A[1].length) return { ok: false, error: 'no "Abut. 1" or "Abut. 2" line in the hand-off', warnings, ab: [], fields: [] };
    const ab = A.map(ls => { if (!ls.length) return null; const g = ls[0].girders, s = f => r2(g.reduce((t, q) => t + (f(q) || 0), 0)); return { n: g.length, DC1: s(q => q.DC1), DC2: s(q => q.DC2), DW: s(q => q.DW), PL: s(q => q.separate && q.separate.PL), LL: g.every(q => q.LL && num(q.LL.maxIM)) ? s(q => q.LL.maxIM) : null }; });
    const on = ab.filter(Boolean); if (on.length < 2) warnings.push('Only one abutment is in the hand-off; its reactions are used for both.');
    const mx = f => r2(Math.max(...on.map(f)));
    const fields = [{ path: 'loads.DC', label: 'Girders, deck, barriers DC', unit: 'kip', value: mx(a => a.DC1 + a.DC2), how: 'Σ(DC1 + DC2), the larger abutment' }, { path: 'loads.DCs', label: 'Part of DC placed before the end diaphragm is cast', unit: 'kip', value: mx(a => a.DC1), how: 'ΣDC1, the larger abutment' },
      { path: 'loads.DW', label: 'Wearing surface and utilities DW', unit: 'kip', value: mx(a => a.DW), how: 'ΣDW, the larger abutment' }, { path: 'loads.PL', label: 'Pedestrian load PL', unit: 'kip', value: mx(a => a.PL), how: 'ΣPL, the larger abutment' }];
    if (fields[3].value > 0) warnings.push('A pedestrian load was sent, so the bridge has a sidewalk. The clear roadway width sent with the geometry runs between the barriers or curbs at the deck edges, sidewalks included, so lanes can be counted on them as well (conservative). To put lanes on the road only, enter the curb-to-curb width on the Bridge tab.');
    return { ok: true, warnings, ab, fields, n: Math.max(...on.map(a => a.n)), span: Array.isArray(p.spans) && num(p.spans[0]) ? r3(p.spans[0]) : null };
  }
  function partOf(p) {
    const r = loadsOf(p); if (!r.ok) return { ok: false, error: r.error, warnings: [], fields: [] };
    const f = [['span', 'Span, bearing to bearing', 'ft', r.span], ['type', 'Girder type', '', /prestress/i.test((p.movement && p.movement.material) || '') ? 'ps' : 'steel']];
    return { ok: true, warnings: [], n: r.n, fields: f.filter(x => x[3] != null).map(x => ({ path: 'bridge.' + x[0], label: x[1], unit: x[2], value: x[3], how: 'from the bearing loads' })) };
  }
  const apart = (a, b) => Math.abs(new Date(a.producedAt) - new Date(b.producedAt)) > 864e5;
  function geomOf(p) {
    const ck = window.SharedHandoffStore.checkGeometry(p); if (!ck.ok) return { ok: false, error: (ck.errors || []).join('; ') || 'not a bridge geometry hand-off', warnings: [], fields: [] };
    if (p.spans.length !== 1) return { ok: false, error: `this app designs a single-span bridge; the hand-off has ${p.spans.length} spans`, warnings: [], fields: [] };
    const warnings = (ck.warnings || []).slice(), g = p.girders, d = p.deck, s = p.section, ps = /prestress/i.test(s.material || ''), sk = p.supports.map(x => x.skew || 0);
    if (Math.abs(sk[0] - sk[1]) > 0.05) warnings.push(`The two abutments have different skews (${sk[0]}° and ${sk[1]}°); the larger is used for both.`);
    const S = Math.max(...g.spacings); if (S - Math.min(...g.spacings) > 0.01) warnings.push(`The girder spacings differ (${g.spacings.map(r3).join(', ')} ft); the largest is used for the end diaphragm.`);
    const W = g.spacings.reduce((t, v) => t + v, 0) + g.ohL + g.ohR, h = d.haunchBrg != null ? d.haunchBrg : d.haunch, dep = Math.max(...(s.atSupports && s.atSupports.length ? s.atSupports : [s.depth]));
    const e = p.edges, eL = e && e.L && num(e.L.width) ? e.L.width : 0, eR = e && e.R && num(e.R.width) ? e.R.width : 0;
    const f = [['span', 'Span, bearing to bearing', 'ft', r3(p.spans[0])], ['width', 'Bridge width, out to out', 'ft', r3(W)], ['road', 'Clear roadway width', 'ft', r3(W - eL - eR)], ['skew', 'Skew', '°', r3(Math.abs(sk[1]) > Math.abs(sk[0]) ? sk[1] : sk[0])], ['nG', 'Number of girders', '', g.count], ['S', 'Girder spacing', 'ft', r3(S)],
      ['ohL', 'Overhang, left', 'ft', r3(g.ohL)], ['ohR', 'Overhang, right', 'ft', r3(g.ohR)], ['type', 'Girder type', '', ps ? 'ps' : 'steel'], ['depth', 'Girder depth at the abutments', 'in', r3(dep)], ['bf', 'Flange width', 'in', r3(s.bf)], ['tf', 'Flange thickness', 'in', num(s.tf) ? r3(s.tf) : null], ['tw', 'Web thickness', 'in', num(s.tw) ? r3(s.tw) : null],
      ['deckT', 'Deck thickness', 'in', r3(d.total != null ? d.total : d.ts)], ['haunch', 'Haunch at the abutments', 'in', num(h) ? r3(h) : null]];
    const fields = f.filter(x => x[3] != null).map(x => ({ path: 'bridge.' + x[0], label: x[1], unit: x[2], value: x[3], how: 'as sent' })), ow = OWN[p.ownerRules && p.ownerRules.owner];
    if (ow) fields.push({ path: 'owner', label: 'Owner\'s rules', unit: '', value: ow, how: 'as sent' });
    return { ok: true, warnings, fields };
  }
  window.GRSHandoff = { RX: 'grsibs', PRODUCERS: ['steelbridge', 'psbridge'], CH: { loads: 'bearingLoads', geom: 'superGeometry' }, SCHEMA: { loads: 'bridge-bearing-loads', geom: 'bridge-super-geometry' }, loadsOf, geomOf, partOf, apart };
})();
