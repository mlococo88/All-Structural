#!/usr/bin/env node
// Base Plate & Anchor Designer: the 3-D view (GFX-H, 2026-12-24). Display only: what is drawn must be the calculated results.
//   1. over a sweep of projects: one label per anchor with the T and V of the anchor table; the drawn bearing pressure integrates to the C of the
//      force solution, at its location; the shear body is as deep and as wide at the edge as the case used; the tension body starts at the heads;
//      every body stays inside the concrete; no NaN in any geometry.
//   2. worked by hand: P = -60 kip on 18 x 18 in, no moment: uniform 60/324 = 0.1852 ksi over four corners, C = 60 kip.
//   3. the Show and View buttons, the layer switches, their saved values, and a project saved before GFX-H.
//   node tests/smoke/bpad-3d.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'), { vw: 1500, vh: 1000 });
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar') && document.getElementById('tabBar').children.length > 0);

const r = await p.evaluate(() => {
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, u = (a, b) => a + (b - a) * rnd();
  const out = { n: 0, bear: 0, shear: 0, tens: 0, bad: [] }, host = document.createElement('div'); host.style.cssText = 'width:300px'; document.body.appendChild(host);
  const R = LIB.hss.filter(z => z.kind === 'HSSround'), verts = (g, f) => g.traverse(o => { const a = o.geometry && o.geometry.attributes.position; if (!a || o.isSprite) return; o.updateMatrixWorld(true); const v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); f([v.x, -v.z, v.y], o); } });
  for (let i = 0; i < 40; i++) {
    const s = defaultState(), k = i % 8; s.plate.B = Math.round(u(16, 26)); s.plate.N = Math.round(u(16, 26)); s.conc.Bx = s.plate.B + u(4, 30); s.conc.By = s.plate.N + u(4, 30); s.conc.H = u(14, 60);
    s.conc.plate_off_x = u(-1.5, 1.5); s.conc.plate_off_y = u(-1.5, 1.5); if (k === 5) { s.anchor.nx = 3; s.anchor.ny = 2; }
    if (k === 6) { s.conc.shape = 'circle'; s.conc.D = 48; s.conc.plate_off_x = s.conc.plate_off_y = 0; s.plate.B = s.plate.N = 20; }
    if (k === 7) { s.anchor.pattern = 'circle'; s.anchor.nCircle = 8; s.anchor.BC = 20; s.plate.shape = 'circle'; s.plate.D = 26; s.plate.B = s.plate.N = 26; s.standoff.type = 'clamp'; s.col.shapeType = 'HSS'; s.col.shape = R[R.length - 1].name; }
    const ax = i % 5; s.combos = [{ name: 'C1', P: i % 9 === 0 ? u(5, 40) : -u(10, 200), Vx: ax === 1 ? 0 : u(-12, 12), Vy: ax === 2 ? 0 : u(-12, 12), Mx: ax === 3 || ax === 0 ? 0 : u(-500, 500), My: ax === 4 || ax === 0 ? 0 : u(-500, 500), T: i % 4 === 0 ? u(-80, 80) : 0 }];
    if (i % 13 === 5) Object.assign(s.combos[0], { P: -60, Mx: 0, My: 0 });
    S = mergeState(s); CC = computeAll(); const c = CC.combos[governingComboIndex()], tag = i + ':' + k; out.n++; const bad = m => out.bad.push(tag + ' ' + m);
    build3D(host); if (!three3D) { bad('nothing drawn'); continue; } const G = three3D.groups; three3D.scene.updateMatrixWorld(true);
    Object.entries(G).forEach(([n, g]) => { let nan = false; verts(g, v => { if (!v.every(isFinite)) nan = true; }); if (nan) bad('NaN in ' + n); });
    const tx = G.forces.children.filter(o => o.isSprite).map(o => o.userData.text);
    c.perAnchor.forEach(q => { const t = tx.find(z => z.startsWith(q.n + ':')); const wT = Math.abs(q.t) > 1e-6 ? (q.t > 0 ? 'T = ' : 'C = ') + fmt(Math.abs(q.t), 2) : 'T = 0', wV = q.V > 1e-9 ? 'V = ' + fmt(q.V, 2) : '';
      if (!t || !t.includes(wT) || !t.includes(wV) || (!wV && /V =/.test(t))) bad(`anchor ${q.n}: "${t}" for T ${q.t}, V ${q.V}`); });
    const f = bpBearField(c); if (f) { out.bear++; let C = 0, X = 0, Y = 0; f.faces.forEach(e => { for (let j = 1; j + 1 < e.length; j++) { const [a, b, d] = [e[0], e[j], e[j + 1]].map(z => f.nodes[z]), A = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) / 2, m = (a[2] + b[2] + d[2]) / 3;
        C += A * m; X += A * (m * (a[0] + b[0] + d[0]) / 4 + (a[0] * a[2] + b[0] * b[2] + d[0] * d[2]) / 12); Y += A * (m * (a[1] + b[1] + d[1]) / 4 + (a[1] * a[2] + b[1] * b[2] + d[1] * d[2]) / 12); } });
      const na = bpBiaxBearing(c) || c.na, w = na.C; if (Math.abs(C / w - 1) > 0.01) bad(`bearing ${C} vs C ${w}`); if (c.na && c.na.C && Math.hypot(X / C - c.na.xc, Y / C - c.na.yc) > 0.1) bad(`bearing at ${X / C}, ${Y / C} vs ${c.na.xc}, ${c.na.yc}`);
      if (Math.abs(Math.max(...f.nodes.map(z => z[2])) / f.max - 1) > 1e-6) bad('peak pressure'); }
    else if (c.na && c.na.C > 1e-6 && k !== 7) bad('bearing not drawn');
    const H = S.conc.H, ins = (g, n) => { let o = 0; verts(g, v => { const x = S.conc.shape === 'circle' ? Math.hypot(v[0], v[1]) - S.conc.D / 2 : Math.max(Math.abs(v[0]) - S.conc.Bx / 2, Math.abs(v[1]) - S.conc.By / 2); o = Math.max(o, x, v[2] - H, -v[2]); }); if (o > 0.02) bad(`${n} ${o} in outside the concrete`); };
    ins(G.breakout, 'tension body'); ins(G.breakoutV, 'shear body');
    const ten = c.perAnchor.filter(q => q.t > 1e-9); if (ten.length) { out.tens++; let z = Infinity; verts(G.breakout, v => { z = Math.min(z, v[2]); }); if (Math.abs(z - (H - S.anchor.hef)) > 1e-4) bad(`tension body from ${z}, heads at ${H - S.anchor.hef}`); } else if (G.breakout.children.length) bad('tension body without tension');
    const vc = shearCases(c, conditionA('shear', CC)); if (vc.applicable) { out.shear++; const V = bpShearCaseGeom(vc.used, vc); let z = Infinity, t0 = Infinity, t1 = -Infinity;
      verts(G.breakoutV, v => { z = Math.min(z, v[2]); if (!V.R && Math.abs(v[0] * V.n[0] + v[1] * V.n[1] - V.uE) < 1e-3) { const t = v[0] * V.t[0] + v[1] * V.t[1]; t0 = Math.min(t0, t); t1 = Math.max(t1, t); } });
      if (Math.abs(H - z - Math.min(vc.used.sb.depth, H)) > (V.R ? 0.6 : 1e-3)) bad(`shear body depth ${H - z} vs ${vc.used.sb.depth}`); if (!V.R && Math.abs(t1 - t0 - vc.used.sb.width) > 1e-3) bad(`shear body width ${t1 - t0} vs ${vc.used.sb.width}`); }
  }
  /* by hand */
  const s = defaultState(); s.combos = [{ name: 'a', P: -60, Vx: 0, Vy: 0, Mx: 0, My: 0, T: 0 }]; S = mergeState(s); CC = computeAll(); const f = bpBearField(CC.combos[0]); out.hand = [f.max, f.nodes.length, f.text];
  host.remove(); return out;
});
console.log(`sweep: ${r.n} projects, ${r.bear} with bearing, ${r.shear} with a shear body, ${r.tens} with a tension body`);
ok(!r.bad.length, 'anchor forces, bearing pressure and breakout bodies are the calculated ones' + (r.bad.length ? '\n     ' + r.bad.slice(0, 15).join('\n     ') : ''));
ok(r.bear > 15 && r.shear > 25 && r.tens > 15, 'the sweep covers all three');
ok(Math.abs(r.hand[0] - 60 / 324) < 1e-9 && r.hand[1] === 4 && r.hand[2] === 'uniform bearing, C = 60.00 kip', 'by hand: 60 kip on 18 x 18 in, 0.1852 ksi: ' + r.hand.join(' | '));

// the tab
await p.evaluate(() => { const s = defaultState(); s.combos = [{ name: 'C1', P: -60, Vx: 8, Vy: 3, Mx: 180, My: 480, T: 60 }]; S = mergeState(s); delete S._vis3; bpad3dView = null; S.ui.tab = [...document.querySelectorAll('#tabBar button')].map(e => e.dataset.bppop || '').find(k => /3d|vis/i.test(k)) || S.ui.tab; refreshAll(); });
await p.evaluate(() => [...document.querySelectorAll('#tabBar *')].filter(e => e.textContent.trim() === '3-D & Visuals').pop().click()); await p.waitForSelector('[data-v3="forces"]'); await p.waitForTimeout(700);
const st = () => p.evaluate(() => ({ box: Object.fromEntries([...document.querySelectorAll('input[data-layer]')].map(e => [e.dataset.layer, e.checked])), vis: Object.fromEntries(Object.entries(three3D.groups).map(([k, g]) => [k, g.visible])), op: S._vis3.op.concrete, conc: three3D.materials.concrete.opacity,
  dir: (() => { const d = new THREE.Vector3(); three3D.cam.getWorldDirection(d); return [d.x, -d.z, d.y].map(v => Math.round(v * 100) / 100 + 0); })(), saved: JSON.parse(localStorage.getItem(LS_AUTO)).ui.layers3d }));
const same = s => Object.keys(s.box).every(k => s.box[k] === s.vis[k]);
let s = await st(); ok(same(s) && s.box.loads && s.box.dims && !s.box.forces && !s.box.breakout && !s.box.breakoutV, 'a new project opens on the model with loads and dimensions');
for (const [k, on, off] of [['forces', ['forces'], ['loads', 'dims', 'breakout', 'breakoutV']], ['tb', ['breakout'], ['forces', 'breakoutV', 'dims']], ['vb', ['breakoutV', 'loads'], ['forces', 'breakout', 'dims']], ['model', ['loads', 'dims'], ['forces', 'breakout', 'breakoutV']]]) {
  await p.click(`[data-v3="${k}"]`); await p.waitForTimeout(700); s = await st(); ok(same(s) && on.every(x => s.box[x]) && off.every(x => !s.box[x]) && s.box.concrete && s.box.vRebar && Math.abs(s.op - s.conc) < 1e-9 && s.saved.forces === s.box.forces && s.saved.breakoutV === s.box.breakoutV, `Show ${k}: layers, opacity ${s.op} and the saved switches`); }
for (const [k, d] of [['plan', [0, 0, -1]], ['front', [0, 1, 0]], ['side', [-1, 0, 0]], ['iso', [-0.61, 0.61, -0.5]]]) { await p.click(`[data-v3="${k}"]`); await p.waitForTimeout(250); s = await st(); ok(s.dir.every((v, i) => Math.abs(v - d[i]) < 0.02), `View ${k}: looking along ${s.dir}`); }
const old = await p.evaluate(() => { const f = l => { const s = JSON.parse(JSON.stringify(defaultState())); s.ui.layers3d = l; return mergeState(s).ui.layers3d; }; return [f({ tRebar: true, vRebar: true, ped: true, breakout: false }), f({ tRebar: false, vRebar: true, ped: true, breakout: true })]; });
ok(!old[0].breakout && !old[0].breakoutV && old[1].breakout && old[1].breakoutV && !old[1].tRebar && !old[1].forces, 'a project saved before: both bodies keep the one switch they had, the other layers are unchanged');
ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close();
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
