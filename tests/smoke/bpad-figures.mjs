#!/usr/bin/env node
// Base Plate & Anchor Designer: figures of the plate bending and shear breakout checks (GFX-E, 2026-12-24). Display only: what is drawn must
// give the calculated results back.
//   1. plate bending: the drawn pressure, integrated over the drawn cantilever, is the printed moment, and t = sqrt(4M/(phi Fy [b_eff])) is the
//      required thickness of plateBending(), over a sweep of projects (W, rectangular and round HSS, column eccentricity, uplift, circular plate).
//   2. shear cases: the drawn c_a1, width and depth are those of the check; the drawn body meets the edge over that width; on a rectangular pedestal.
//   3. worked by hand, default project, P = -60, Mx = 300 kip-in: DG1 q = 60/(18 x 8) = 0.41667 ksi, m = (18 - 0.95 x 9.73)/2 = 4.378 in,
//      M = q m^2/2 = 3.994, t = sqrt(4(3.994)/(0.9 x 36)) = 0.702 in; Vy = -6 kip: Case 2, c_a1 = 9 + 12 = 21 in, A_Vc = 30 x 31.5 = 945 in^2.
//   4. the tabs and the calculation report hold the figures; the anchor key names the row that carries the shear.
//   5. (GFX-I) the plan and the elevations: the moment arrow lifts the side whose anchors are in tension (+M_y the -x side), V_x, V_y and T of the
//      governing combination drawn with their sign, the ledges with the plate offset, a deep pedestal drawn broken with its real height; no raw
//      subscript ("c_a") and no NaN in any drawing over 40 projects, a combination name with an underscore as typed.
//   node tests/smoke/bpad-figures.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'));
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar') && document.getElementById('tabBar').children.length > 0);

const sweep = await p.evaluate(() => {
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, u = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
  const out = { n: 0, modes: {}, bad: [], shear: 0, kinds: {}, badV: [] }, host = document.createElement('div'), rel = (a, b) => Math.abs(a - b) / Math.max(1e-9, Math.abs(b));
  const W = ['W10X33', 'W12X65', 'W14X90'].filter(n => LIB.wshapes.some(z => z.name === n)), R = LIB.hss.filter(z => z.kind === 'HSSround'), Q = LIB.hss.filter(z => z.kind !== 'HSSround');
  for (let i = 0; i < 160; i++) {
    const s = defaultState(), k = i % 8; s.plate.B = Math.round(u(16, 26)); s.plate.N = Math.round(u(16, 26));
    if (k === 1) { s.col.shapeType = 'HSS'; s.col.shape = pick(R).name; } else if (k === 2) { s.col.shapeType = 'HSS'; s.col.shape = pick(Q).name; } else s.col.shape = pick(W);
    if (k === 3) { s.plate.exc_x = u(-2, 2); s.plate.exc_y = u(-2, 2); }
    s.conc.Bx = s.plate.B + u(4, 30); s.conc.By = s.plate.N + u(4, 30); s.conc.H = u(14, 60); if (k !== 4) { s.conc.plate_off_x = u(-1.5, 1.5); s.conc.plate_off_y = u(-1.5, 1.5); }
    if (k === 5) { s.anchor.nx = 3; s.anchor.ny = pick([2, 3]); }
    if (k === 6) { s.conc.shape = 'circle'; s.conc.D = 48; s.conc.plate_off_x = s.conc.plate_off_y = 0; s.plate.B = s.plate.N = 20; const m = pick(['exact', 'exact', 'chord', 'inscribed']); if (m !== 'exact') s.conc.circModel = m; }
    if (k === 7) { s.anchor.pattern = 'circle'; s.anchor.nCircle = 8; s.anchor.BC = 20; s.plate.shape = 'circle'; s.plate.D = 26; s.plate.B = s.plate.N = 26; s.standoff.type = 'clamp'; s.col.shapeType = 'HSS'; s.col.shape = R[R.length - 1].name; }
    const ax = i % 5, up = i % 11 === 0, pan = i % 32 === 0;   /* pan: a plate hardly larger than the column, lambda n' governs */
    if (pan) { s.plate.B = s.plate.N = 11; s.col.shape = 'W10X112'; s.anchor.edx = s.anchor.edy = 1.5; }
    s.combos = [{ name: 'C1', P: up ? u(5, 40) : -u(10, 200), Vx: ax === 1 ? 0 : u(-12, 12), Vy: ax === 2 ? 0 : u(-12, 12), Mx: ax === 3 || ax === 0 ? 0 : u(-500, 500), My: ax === 4 || ax === 0 ? 0 : u(-500, 500), T: 0 }];
    if (pan) Object.assign(s.combos[0], { P: -300, Mx: 0, My: 0 });
    S = mergeState(s); CC = computeAll(); const c = CC.combos[0], pb = plateBending(c, CC), G = bpPlateGov(c, pb), tag = i + ':' + k; out.n++; out.modes[G.mode + (G.src ? ' ' + G.src : '')] = (out.modes[G.mode + (G.src ? ' ' + G.src : '')] || 0) + 1;
    host.innerHTML = ''; drawPlateBending(host, c, pb); if (/NaN|undefined|Infinity/.test(host.innerHTML)) out.bad.push(tag + ' NaN in the figure');
    if (G.mode === 'none') { if (pb.tReq > 1e-9) out.bad.push(tag + ' none'); }
    else {
      const t = Math.sqrt(4 * G.M / (pb.phi * pb.Fy * (G.mode === 'rod' ? G.beff : 1))); if (rel(t, pb.tReq) > 1e-6 || rel(G.t, pb.tReq) > 1e-6) out.bad.push(`${tag} ${G.mode} ${G.src} t ${t} vs ${pb.tReq}`);
      if (G.mode === 'rod' && G.n === null) out.bad.push(tag + ' governing anchor not found');
      if (G.mode !== 'rod') { const N = 100000, h = G.ell / N; let m = 0; for (let j = 0; j < N; j++) { const q = (j + .5) * h; m += G.p(q) * q * h; } if (rel(m, G.M) > 1e-3) out.bad.push(`${tag} ${G.src} integral ${m} vs M ${G.M}`); }
    }
    const r = shearCases(c, conditionA('shear', CC)); if (!r.applicable) continue;
    r.cases.forEach(q => { const sb = q.sb, V = bpShearCaseGeom(q, r), tg = `${tag} case ${q.id} ${V.name}`; out.shear++; const kd = (V.R ? 'circle' : bpCircPattern() ? 'bolt circle' : 'grid') + (V.parallel ? ' parallel' : '') + (sb.narrow ? ' narrow' : ''); out.kinds[kd] = (out.kinds[kd] || 0) + 1;
      if (rel(V.width, sb.width) > 1e-9) out.badV.push(`${tg} width ${V.width} vs ${sb.width}`);
      if (Math.min(V.width * V.depth, sb.AVco * q.nRes) - sb.AVc > 1e-6 * sb.AVc) out.badV.push(`${tg} area ${V.width * V.depth} vs ${sb.AVc}`);
      const f = V.poly.filter(z => Math.abs(z[0] * V.n[0] + z[1] * V.n[1] - V.uE) < 1e-6).map(z => z[0] * V.t[0] + z[1] * V.t[1]);
      if (!V.R && rel(Math.max(...f) - Math.min(...f), sb.width) > 1e-6) out.badV.push(`${tg} edge length ${Math.max(...f) - Math.min(...f)} vs ${sb.width}`);
      /* the critical row is where the figure measures c_a1 from */
      const row = V.R ? [V.crit] : V.rowPts.map(z => [z.x, z.y]); if (!V.parallel || V.R) { const d = Math.min(...row.map(z => Math.abs(V.uE - (z[0] * V.n[0] + z[1] * V.n[1]) - V.cRaw))); if (d > 1e-6) out.badV.push(`${tg} c_a1 off by ${d}`); }
      host.innerHTML = ''; drawShearCase(bpFigRow(host), r, q, 'C1'); if (/NaN|undefined|Infinity/.test(host.innerHTML)) out.badV.push(tg + ' NaN in the figure'); });
  }
  return out;
});
console.log('sweep:', JSON.stringify(sweep.modes), sweep.shear, 'shear cases', JSON.stringify(sweep.kinds));
ok(sweep.bad.length === 0, `plate bending, ${sweep.n} projects: the drawn condition gives t_req back` + (sweep.bad.length ? '\n     ' + sweep.bad.slice(0, 12).join('\n     ') : ''));
ok(sweep.badV.length === 0, `shear cases, ${sweep.shear}: the drawn width, depth and c_a1 are the check's` + (sweep.badV.length ? '\n     ' + sweep.badV.slice(0, 12).join('\n     ') : ''));
ok(['strip biax', 'strip DG1', 'rod', 'panel'].every(k => sweep.modes[k] > 3) && sweep.kinds.circle > 5, 'the sweep covers biaxial strips, DG1 strips, governing anchors, lambda n-prime and circular piers');

const hand = await p.evaluate(() => {
  const go = (cb, f) => { const s = defaultState(); s.combos = [Object.assign({ name: 'C1', P: -60, Vx: 0, Vy: 0, Mx: 0, My: 0, T: 0 }, cb)]; if (f) f(s); S = mergeState(s); CC = computeAll(); return CC.combos[0]; };
  const c = go({ Vy: -6, Mx: 300 }), pb = plateBending(c, CC), G = bpPlateGov(c, pb), r = shearCases(c, conditionA('shear', CC)), g = r.cases.map(q => { const V = bpShearCaseGeom(q, r); return [q.id, V.cRaw, V.width, V.depth, V.name, q === r.gov]; });
  const key = (cb, f) => bpShearRowTxt(go(cb, f));
  return { G: { side: G.side, q: G.q, ell: G.ell, M: G.M, t: G.t }, g, keys: [key({ Vy: -6 }), key({ Vy: -6 }, s => { s.shear.weldedPlate = false; s.conc.By = 60; }), key({ Vy: -6, T: 40 }), key({ Vy: -6 }, s => { s.shear.hiltiDist = true; })] };
});
near(hand.G.q, 60 / (18 * 8), 1e-9, 'DG1 example: q = P/(BY) = 0.41667 ksi'); near(hand.G.ell, (18 - 0.95 * 9.73) / 2, 1e-9, 'DG1 example: m'); near(hand.G.M, 3.994, 5e-4, 'DG1 example: M = q m^2/2'); near(hand.G.t, 0.702, 5e-4, 'DG1 example: t');
ok(hand.G.side === '-y', 'DG1 example: +Mx bears on the -y side');
ok(JSON.stringify(hand.g) === JSON.stringify([['1', 9, 30, 13.5, '-y', false], ['2', 21, 30, 31.5, '-y', true]]), 'shear example: Case 1 (c_a1 9, 30 x 13.5) and Case 2 (c_a1 21, 30 x 31.5, governs): ' + JSON.stringify(hand.g));
ok(hand.keys.join('|') === 'carries shear (rear row, Case 2)|carries shear (front row, Case 3)|carries shear (V/n and torsion)|carries shear (equal share V/n)', 'anchor key: ' + hand.keys.join(' | '));

const page = await p.evaluate(() => {
  const s = defaultState(); s.combos = [{ name: 'C1', P: -60, Vx: 8, Vy: 3, Mx: 180, My: 480, T: 0 }]; S = mergeState(s); refreshAll();
  const tab = id => { S.ui.tab = id; buildTabs(); const n = document.getElementById('page_' + id); return n; };
  const T = n => [...n.querySelectorAll('svg text')].map(t => t.textContent);
  const pl = T(tab('tabPlate').querySelector('#pbBend')), vc = T(tab('tabVCase').querySelector('#vcCases')), sub = document.querySelectorAll('#vcCases tspan').length, an = T(tab('tabAnchor').querySelector('#anKey'));
  const d = document.createElement('div'); document.body.appendChild(d); buildPrintReport(d); const caps = [...d.querySelectorAll('.cr-cap')].map(q => q.textContent), capSub = [...d.querySelectorAll('.cr-cap')].map(q => q.innerHTML).find(q => /TENSION BREAKOUT/.test(q)); d.remove();
  return { pl, vc, an, sub, caps, capSub };
});
const has = (L, re) => L.some(t => re.test(t));
ok(has(page.pl, /BASE PLATE BENDING/) && has(page.pl, /governing strip, side \+x/) && has(page.pl, /M = 19\.215 kip-in/) && has(page.pl, /= 1\.540 in/), 'Base Plate tab: figure with M = 19.215 kip-in per in and t = 1.540 in');
ok(has(page.vc, /^CASE 1/) && has(page.vc, /^CASE 2.*governs/) && has(page.vc, /945\/1985/), 'Shear Distribution tab: Case 1 and Case 2 drawn, Case 2 governs');
ok(page.sub > 10 && !has(page.vc.concat(page.pl), /_\{/), 'subscripts are drawn as subscripts (' + page.sub + ')');
ok(has(page.an, /carries shear \(rear row, Case 2\)/) && !has(page.an, /leading row/) && !has(page.an, /^compression$/), 'Anchor Bolts tab: the key names the rear row (Case 2)');
ok(has(page.caps, /BASE PLATE BENDING/) && has(page.caps, /SECTION/) && has(page.caps, /CASE 1/) && has(page.caps, /CASE 2/), 'calculation report: the figures are printed with captions');
const dr = await p.evaluate(() => {
  const host = document.createElement('div'); host.style.width = '900px'; document.body.appendChild(host);
  const set = (cb, f) => { const s = defaultState(); s.combos = [Object.assign({ name: 'C1', P: -10, Vx: 0, Vy: 0, Mx: 0, My: 0, T: 0 }, cb)]; if (f) f(s); S = mergeState(s); CC = computeAll(); return CC.combos[0]; };
  const draw = fn => { host.innerHTML = ''; fn(host); return { T: [...host.querySelectorAll('text')].map(t => t.textContent), raw: host.innerHTML }; };
  const arc = () => { const m = [...host.querySelectorAll('path')].find(q => /arrMom/.test(q.getAttribute('marker-end') || '')).getAttribute('d').match(/^M ([-\d.]+) ([-\d.]+) A .* ([-\d.]+) ([-\d.]+)$/).slice(1).map(Number), sw = +host.querySelector('path[marker-end*="arrMom"]').getAttribute('d').split(' ')[8]; return { m, sw }; };
  /* over the top of the column: sweep 1 = clockwise = lifts the left side */
  const lift = [['Mx', 480, 'x', 'y'], ['Mx', -480, 'x', 'y'], ['My', 480, 'y', 'x'], ['My', -480, 'y', 'x']].map(([k, v, view, ax]) => { const c = set({ [k]: v }), side = Math.sign(c.perAnchor.filter(q => q.t > 1e-6).reduce((a, q) => a + q[ax], 0)); draw(h => drawElevation(h, view)); const a = arc(); return [k + ' ' + v, side, a.sw ? -1 : 1, a.m[0] < a.m[2] ? -1 : 1]; });
  const vec = () => [...host.querySelectorAll('line')].filter(q => /arrShear/.test(q.getAttribute('marker-end') || '')).map(q => ['x', 'y'].map(k => Math.sign(Math.round(+q.getAttribute(k + '2') - +q.getAttribute(k + '1')))).join());
  set({ Vx: 8, Vy: -3, T: 60 }); const p1 = draw(drawPlan), v1 = vec(), t1 = arc().sw; set({ Vx: -8, Vy: 3, T: -60 }); draw(drawPlan); const v2 = vec(), t2 = arc().sw;
  set({ My: 480 }, s => { s.conc.plate_off_x = 1.5; s.conc.Bx = 36; s.conc.H = 180; }); const e1 = draw(h => drawElevation(h, 'y')), e2 = draw(h => drawElevation(h, 'x')); set({ name: 'DL_1 c_a' }); const nm = draw(h => drawElevation(h, 'x'));
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, u = (a, b) => a + (b - a) * rnd(), bad = [], RD = LIB.hss.filter(z => z.kind === 'HSSround');
  for (let i = 0; i < 40; i++) { const k = i % 5, c = set({ P: u(-90, 30), Vx: u(-9, 9), Vy: u(-9, 9), Mx: u(-400, 400), My: u(-400, 400), T: i % 3 ? u(-90, 90) : 0 }, s => { s.conc.H = u(20, 160); s.plate.B = Math.round(u(16, 26)); s.conc.Bx = s.plate.B + u(-1, 30); s.conc.plate_off_x = u(-1, 1);
      if (k === 1) { s.anchor.nx = 3; } if (k === 2) { s.conc.shape = 'circle'; s.conc.D = s.conc.Bx = s.conc.By = 48; s.conc.plate_off_x = 0; s.plate.B = s.plate.N = 20; } if (k === 3) { s.tRebar.present = true; s.vRebar.present = true; }
      if (k === 4) { s.anchor.pattern = 'circle'; s.anchor.nCircle = 8; s.anchor.BC = 20; s.plate.shape = 'circle'; s.plate.D = s.plate.B = s.plate.N = 26; s.standoff.type = 'clamp'; s.conc.Bx = s.conc.By = 44; s.conc.plate_off_x = 0; s.col.shapeType = 'HSS'; s.col.shape = RD[RD.length - 1].name; } });
    for (const [n, f] of [['plan', drawPlan], ['elevation x', h => drawElevation(h, 'x')], ['elevation y', h => drawElevation(h, 'y')], ['key', h => drawAnchorPlan(h, c)], ['force map', h => drawForceMap(h, c)], ['tension rebar', h => S.tRebar.present && drawRebarPlan(h)], ['hairpin', h => S.vRebar.present && drawHairpinPlan(h, c)]]) {
      const d = draw(f), r = d.T.filter(t => /(^|[^\w])[A-Za-zσℓ]{1,2}_[A-Za-z0-9]/.test(t)); if (r.length) bad.push(i + ' ' + n + ' raw: ' + r[0]); if (/NaN|undefined|Infinity/.test(d.raw)) bad.push(i + ' ' + n + ' NaN'); } }
  host.remove(); return { lift, p1: p1.T, v1, v2, t1, t2, e1: e1.T, e2: e2.T, nm: nm.T, bad };
});
ok(dr.lift.every(q => q[1] === q[2] && q[2] === q[3]) && dr.lift[2][1] === -1, 'elevations: the moment arrow lifts the tension side (side of the tension anchors, side lifted): ' + dr.lift.map(q => `${q[0]}: ${q[1]}, ${q[2]}`).join('; '));
ok(has(dr.p1, /^Vx = 8\.00 kip$/) && has(dr.p1, /^Vy = -3\.00 kip$/) && has(dr.p1, /^T = 60 kip-in$/) && has(dr.p1, /governing combination C1/), 'plan: V_x, V_y, T of the governing combination');
ok(dr.v1.join('|') === '1,0|0,1' && dr.v2.join('|') === '-1,0|0,-1' && dr.t1 === 0 && dr.t2 === 1, 'plan: the arrows follow the signs (+x right, +y up, +T counter-clockwise): ' + dr.v1.join(' ') + ' / ' + dr.v2.join(' '));
ok(has(dr.e1, /^(ledge )?10\.50"$/) && has(dr.e1, /^(ledge )?7\.50"$/) && has(dr.e2, /^(ledge )?6\.00"$/), 'elevation: ledges 10.50 and 7.50 in with B_x = 36, B = 18 and an offset of +1.5 in');
ok(has(dr.e1, /^H = 180\.00"$/) && has(dr.e1, /drawn broken: its height is H = 180\.00"/), 'elevation: a 180 in pedestal is drawn broken with its real height');
ok(has(dr.nm, /governing combo DL_1 ca/) && has(dr.nm, /^hef = 12\.00"$/), 'subscripts: h_ef set, a combination name "DL_1" as typed');
ok(dr.bad.length === 0, '40 projects, 5 to 7 drawings each: no raw subscript, no NaN' + (dr.bad.length ? ': ' + dr.bad.slice(0, 6).join(' | ') : ''));
ok(has(page.caps, /^Figure 1 — PLAN with the shear and torsion of the governing combination/) && /A<sub>Nc<\/sub>$/.test(page.capSub), 'calculation report: the plan has its caption, a subscript stays one in a caption: ' + page.capSub);
ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
