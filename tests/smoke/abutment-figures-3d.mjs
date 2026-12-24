// abutment (AB3G / ABFG, 2026-12-23): the 2D figures and the 3D view. Display only.
// usage: node tests/smoke/abutment-figures-3d.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
const { b, p, errs } = await openPage(path.join(REPO, 'abutment_calculator.html'), { vw: 1500, vh: 1000 });
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
try {
  await p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
  const set = js => p.evaluate(js => { S = defaultState(); seedExampleReactions(); migrate(); (new Function('S', js))(S); migrate(); buildInputs(); recalcAll(); }, js);
  await set('');
  const m = await p.evaluate(() => { let e = document.getElementById('arr'); const first = e; while (e && e !== document.body) { if (e.tagName !== 'marker' && e.tagName !== 'defs' && getComputedStyle(e).display === 'none') return false; e = e.parentElement; } return !!first; });
  ok(m, 'the arrowhead marker (first #arr) is in a rendered element');
  // figure texts inside their own frame
  for (const [tab, sel] of [['tab-stab', '#fbdSvg'], ['tab-loads', 'svg'], ['tab-struct', 'svg'], ['tab-vm', 'svg']]) {
    await p.evaluate(t => activateTab(t), tab); await p.waitForTimeout(250);
    const r = await p.evaluate(([tab, sel]) => { let n = 0; const out = []; document.getElementById(tab).querySelectorAll(sel).forEach(v => { const f = v.getBoundingClientRect(); if (f.width < 100) return;
      v.querySelectorAll('text').forEach(t => { const q = t.getBoundingClientRect(); if (!q.width) return; n++; if (q.left < f.left - 1 || q.right > f.right + 1 || q.top < f.top - 1 || q.bottom > f.bottom + 1) out.push(t.textContent); }); }); return { n, out }; }, [tab, sel]);
    ok(r.n > 0 && !r.out.length, `${tab}: ${r.n} figure texts, none cut off by the frame ${JSON.stringify(r.out.slice(0, 5))}`);
  }
  // 3D: every view frames the solids
  await p.evaluate(() => document.querySelector('.tab[data-tab="tab-3d"]').click()); await p.waitForTimeout(500);
  const fit = () => p.evaluate(() => Object.keys(D3VIEWS).map(k => { setD3View(k); D3.camera.updateMatrixWorld(true); const x = new THREE.Box3(); D3.group.traverse(o => { if (o.isMesh && !o.isInstancedMesh) x.expandByObject(o); });
    let mx = 0; [0, 1].forEach(i => [0, 1].forEach(j => [0, 1].forEach(l => { const v = new THREE.Vector3(i ? x.max.x : x.min.x, j ? x.max.y : x.min.y, l ? x.max.z : x.min.z).project(D3.camera); mx = Math.max(mx, Math.abs(v.x), Math.abs(v.y)); }))); return [k, +mx.toFixed(3)]; }));
  for (const [n, js] of [['spread', ''], ['pile', "S.fnd.branch='pile';S.piles.enabled=true;S.apSlab.on=true;S.geom.skew=20;"], ['integral', "S.iab.type='integral';"], ['semi-integral', "S.iab.type='semi';"]]) {
    await set(js); await p.waitForTimeout(200); const f = await fit();
    ok(f.every(([, v]) => v > 0.6 && v < 1), `${n}: each view fills the frame without cutting the model ${JSON.stringify(f)}`);
  }
  // reinforcement layer
  await set(''); 
  const rb = await p.evaluate(() => { const s0 = JSON.stringify(S), r0 = JSON.stringify(LAST_R), cnt = () => { const o = {}; D3.group.children.forEach(c => { if (c.isInstancedMesh) o[c.userData.rebar] = c.count; }); return o; };
    build3D(LAST_R); const off = cnt(); const cb = document.querySelector('input[data-d3tog="rebar"]'); cb.checked = true; cb.dispatchEvent(new Event('change')); const on = cnt();
    const G = abdwGeo(LAST_R), B = abdwBars(G, LAST_R), rf = S.reinf, runs = (L, cov, sp) => Math.floor((L - 2 * cov) / sp + 1e-9) + 1, exp = [runs(G.Lab, +S.mat.coverT, +rf.stem.sp) * B.dowel.length, runs(G.Lftg, +S.mat.coverF, +rf.toe.sp), runs(G.Lftg, +S.mat.coverF, +rf.heel.sp)];
    const lg = document.getElementById('d3wrap').textContent.includes('Bars drawn at 2 × their diameter');
    return { off, on, exp, key: localStorage.getItem('abutcalc_d3Rebar_v1'), same: s0 === JSON.stringify(S) && r0 === JSON.stringify(LAST_R), tog: JSON.stringify(S.ui.d3Tog).includes('rebar'), lg }; });
  const cn = k => { const e = Object.entries(rb.on).find(([t]) => t.startsWith(k)); return e ? e[1] : 0; };
  ok(!Object.keys(rb.off).length, 'reinforcement off by default');
  ok(cn('A1') === rb.exp[0] && cn('C1') === rb.exp[1] && cn('D1') === rb.exp[2], `reinforcement on: bar counts A1 ${cn('A1')}, C1 ${cn('C1')}, D1 ${cn('D1')} (from lengths, covers and spacings: ${rb.exp})`);
  ok(rb.key === '1' && rb.same && !rb.tog && rb.lg, 'its state is a per-browser key; the project and the results are unchanged; the legend states the drawn diameter');
  // H-piles: the true outline and its orientation
  const hp = await p.evaluate(() => { d3RebarSet(false); const out = {}; ['weak', 'strong'].forEach(o => { S = defaultState(); seedExampleReactions(); migrate(); S.fnd.branch = 'pile'; S.piles.enabled = true; S.piles.orient = o; migrate(); recalcAll(); build3D(LAST_R); const g = D3.piles[0].mesh.geometry; g.computeBoundingBox(); const q = g.boundingBox; out[o] = [(q.max.x - q.min.x) * 12, (q.max.z - q.min.z) * 12].map(v => +v.toFixed(2)); }); const k = iabSect(hpAuto(S.piles)); return { out, d: k.d, bf: k.bf }; });
  const near = (a, c) => Math.abs(a - c) < 0.02;
  ok(near(hp.out.weak[0], hp.bf) && near(hp.out.weak[1], hp.d) && near(hp.out.strong[0], hp.d) && near(hp.out.strong[1], hp.bf), `H-piles drawn b_f × d by their orientation ${JSON.stringify(hp)}`);
  ok(!errs.length, 'no console errors ' + JSON.stringify(errs.slice(0, 3)));
} finally { await b.close(); }
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
