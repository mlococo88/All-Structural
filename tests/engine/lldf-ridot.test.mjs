// LLR6 (2026-12-01): lldf.html's RIDOT 60 / 40 dead-load distribution (RIDOT Bridge Design Manual, April 2026, 3.3.1) gives the same
// per-girder DC2 and DW as the Steel Bridge app (engine/loads.js dead, method 'ridot') and so Prestressed Bridge Design (engine/bridge-dl.js,
// a verbatim copy of it, tests/engine/psbridge-dl.test.mjs) for the same bridge and line loads. lldf.html's distribute() lives in the page's MD module; this test runs that
// module's r64 rule as extracted from the page (the code between its two anchors), so a change of either copy fails here.
// SB64 (2026-12-30, engineer): the Steel Bridge app now gives the barrier, railing, curb and fence on a sidewalk's side to all the girders under the
// sidewalk too (tests/engine/sb-r64-sidewalk.test.mjs). lldf.html and Prestressed Bridge Design still give them to the fascia girder alone
// (pending/lldf.md, pending/ps-bridge.md): the left railing is therefore compared with the page's own hand check, not with the steel app.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const S = loadShared('steps.js', path.join(ROOT, 'apps/steel-bridge/engine/loads.js')).SBDLoads;
const html = fs.readFileSync(path.join(ROOT, 'lldf.html'), 'utf8');
const src = html.slice(html.indexOf('    const inR=(x,L)=>x>=L.x0-0.02&&x<=L.x1+0.02;'), html.indexOf('    const applyDist=(P,x,d,L)=>'));
const lldfR64 = (ub, Wd) => new Function('ub', 'N', 'Wd', src + '\nreturn r64;')(ub, ub.length, Wd);
const close = (a, b, w) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${w} B${i + 1}: ${v} vs ${b[i]}`));

// Bridge: 6 girders at 8 ft, overhangs 3 ft (W = 46 ft); left sidewalk 12 ft x 8 in (carried by G1 at 3 ft and G2 at 11 ft) with a
// 0.05 klf railing 0.75 ft from the edge; right 18 x 12 in curb (0.225 klf at 0.75 ft) and a 0.50 klf railing 1.0 ft from the edge;
// wearing surface 35 psf between the faces (12 ft and 45 ft from the left edge). w_c 0.150 kcf.
const ub = [3, 11, 19, 27, 35, 43], Wd = 46;
const loads = [
  { id: 'swL', cat: 'DC2', x: 6, plf: 12 * 8 / 12 * 0.150, x0: 0, x1: 12 },
  { id: 'railL', cat: 'DC2', x: 0.75, plf: 0.05 },
  { id: 'curbR', cat: 'DC2', x: 45.25, plf: 1.5 * 1.0 * 0.150, x0: 44.5, x1: 46 },
  { id: 'railR', cat: 'DC2', x: 45, plf: 0.50 },
  { id: 'med', cat: 'DC2', x: 23, plf: 0.4, x0: 21, x1: 25 } ];
test('LLR6: lldf.html r64 = Steel Bridge Design / Prestressed Bridge Design ridot 60 / 40 (RIDOT BDM 3.3.1), per girder', () => {
  const r64 = lldfR64(ub, Wd);
  const a = { uwc: 0.150, uwcA: 0.150, method: 'ridot', swL: 12, swThkL: 8, swR: 0, edges: [{ id: 'railL', side: 'L', desc: 'L rail', cat: 'DC2', x: 0.75, plf: 0.05 },
    { id: 'curbR', side: 'R', desc: 'R curb', cat: 'DC2', x: 0.75, plf: 0.225, x0: 44.5, x1: 46 }, { id: 'railR', side: 'R', desc: 'R rail', cat: 'DC2', x: 1.0, plf: 0.50 }],
    medW: 4, medThk: 8, fws: 35, ovl: [], extra: [], fenceL: 0, fenceR: 0, ped: 0, hh: 0, sip: 0, bf: 0 };
  const geo = { pos: ub.map(x => x - 3), Wdeck: Wd };
  const R = S.dead({ Nb: 6, OL: 3, ts: 8, fL: 12, fR: 1.0 }, geo, a);
  // steel: per load
  const byId = Object.fromEntries(R.per.map(L => [L.id, L]));
  const lld = Object.fromEntries(loads.map(L => [L.id, r64(L.plf, L.x, L)]));
  assert.equal(byId.swL.dist, 'r64'); close(lld.swL, byId.swL.r, 'sidewalk');
  // left railing P = 0.05: the page 0.6(0.05) = 0.03 to G1, 0.4(0.05)/4 = 0.005 to G2-G5; the steel app (SB64) 0.015 to G1 and G2, 0.4(0.05)/3 to G3-G5
  close(lld.railL, [0.03, 0.005, 0.005, 0.005, 0.005, 0], 'left railing, lldf.html'); close(byId.railL.r, [0.015, 0.015, 0.02 / 3, 0.02 / 3, 0.02 / 3, 0], 'left railing, steel');
  close(lld.railR, byId.railR.r, 'right railing');
  // the steel curb edge has no footprint here: its x0 / x1 do not reach a girder in either app (G6 at 43 ft), so the fascia beam carries it
  close(lld.curbR, byId.curbR.r, 'right curb');
  const medS = R.per.find(L => L.id === 'med'); close(r64(medS.plf, medS.x, { id: 'median', x0: medS.x0, x1: medS.x1 }), medS.r, 'median');
  // hand check, left sidewalk P = 1.2 klf: G1, G2 carry it: 0.6(1.2)/2 = 0.36 each; the other interior girders G3-G5: 0.4(1.2)/3 = 0.16; G6 0
  close(lld.swL, [0.36, 0.36, 0.16, 0.16, 0.16, 0], 'hand check');
  // right railing P = 0.50: G6 0.6(0.5) = 0.30; G2-G5 0.4(0.5)/4 = 0.05; G1 0
  close(lld.railR, [0, 0.05, 0.05, 0.05, 0.05, 0.30], 'hand check railing');
  // DW: wearing surface equally in both (35 psf x 33 ft = 1.155 klf / 6 = 0.1925)
  close(R.dw, Array(6).fill(0.035 * 33 / 6), 'steel DW');
});
