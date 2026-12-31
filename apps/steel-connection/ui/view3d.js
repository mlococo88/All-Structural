/* apps/steel-connection/ui/view3d.js — the 3D view of the open connection: three.js r128 and OrbitControls (the pinned files
   apps/steel-bridge/index.html uses, CLAUDE.md §2), loaded from the CDN when the tab is first opened. The pieces are those of the drawings
   (engine/parts.js): x along the beam, y up, z across. Inches. Display only. */
(function () {
  'use strict';
  const A = window.SCApp, URLS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'];
  const COL = { beam: 0x9fb4cc, sup: 0xb8bec8, plate: 0xe0a458, stiff: 0x7fae8c, dbl: 0x5f9ea0, bolt: 0x374151, weld: 0xc2410c };
  let el = null, V = null, last = null, loading = null, box = null; const show = { beam: true, sup: true, weld: true, bolt: true };
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src.split('/').pop())); document.head.appendChild(s); });
  const load = () => (window.THREE && window.THREE.OrbitControls ? Promise.resolve() : loading || (loading = add(URLS[0]).then(() => add(URLS[1])).catch(e => { loading = null; throw e; })));
  const msg = t => { el.querySelector('#v3Host').innerHTML = `<p class="note" style="padding:10px">${A.esc(t)}</p>`; };
  function init() {
    const T = window.THREE, h = el.querySelector('#v3Host'); h.innerHTML = ''; const rn = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); rn.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rn.setClearColor(0xf1f5f9); h.appendChild(rn.domElement);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(35, 2, 1, 5000), g = new T.Group(); sc.add(new T.HemisphereLight(0xffffff, 0x94a3b8, 0.8)); [[60, 90, 120, 0.5], [-80, 40, -90, 0.25]].forEach(([x, y, z, i]) => { const l = new T.DirectionalLight(0xffffff, i); l.position.set(x, y, z); sc.add(l); }); sc.add(g);
    const ct = new T.OrbitControls(cam, rn.domElement); ct.screenSpacePanning = true; V = { T, rn, sc, cam, g, ct, h }; ct.addEventListener('change', paint); if (window.ResizeObserver) new ResizeObserver(size).observe(h); size();
  }
  function size() { if (!V) return; const w = V.h.clientWidth, h = V.h.clientHeight; if (!w || !h) return; V.rn.setSize(w, h); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); paint(); }
  const paint = () => V && V.rn.render(V.sc, V.cam);
  function mesh(ge, col, o) { const { T, g } = V; g.add(new T.Mesh(ge, new T.MeshLambertMaterial({ color: col, side: T.DoubleSide, transparent: o < 1, opacity: o, depthWrite: !(o < 1) }))); if (col === COL.weld) return; g.add(new T.LineSegments(new T.EdgesGeometry(ge, 25), new T.LineBasicMaterial({ color: 0x1f2937, transparent: true, opacity: o < 1 ? 0.3 : 0.6 }))); }
  const prism = (p, z0, z1, col, o) => { const { T } = V, ge = new T.ExtrudeGeometry(new T.Shape(p.map(q => new T.Vector2(q[0], q[1]))), { depth: z1 - z0, bevelEnabled: false }); ge.translate(0, 0, z0); mesh(ge, col, o); };
  /* a bolt: its shank and a head and a nut at the ends of the grip */
  function bolt(b) { const { T } = V, [x, y, z] = b.at, c = (r, a, e, n) => { const ge = new T.CylinderGeometry(r, r, e - a, n), m = (a + e) / 2; if (b.ax === 'x') { ge.rotateZ(Math.PI / 2); ge.translate(m, y, z); } else if (b.ax === 'z') { ge.rotateX(Math.PI / 2); ge.translate(x, y, m); } else ge.translate(x, m, z); mesh(ge, COL.bolt, 1); }; c(b.d / 2, b.a0 - 1.2 * b.d, b.a1 + 0.2 * b.d, 16); c(0.9 * b.d, b.a0 - 0.95 * b.d, b.a0, 6); c(0.9 * b.d, b.a1, b.a1 + 0.62 * b.d, 6); }
  /* a fillet weld: a triangle from p to q */
  function fillet(w) { const { T } = V, P = (o, u) => [0, 1, 2].map(i => o[i] + (u ? u[i] * w.w : 0)), v = [P(w.p), P(w.p, w.u), P(w.p, w.v), P(w.q), P(w.q, w.u), P(w.q, w.v)], f = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0], a = []; f.forEach(i => a.push(...v[i])); const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(a, 3)); ge.computeVertexNormals(); mesh(ge, COL.weld, 1); }
  function build(d) {
    const { g } = V; while (g.children.length) { const o = g.children.pop(); o.geometry.dispose(); o.material.dispose(); } if (d.err) { box = null; return; } const Q = window.SCParts.parts(d); box = { x0: Infinity, x1: -Infinity, y0: Q.dn, y1: Q.up };
    Q.solids.forEach(s => { s.poly.forEach(p => { box.x0 = Math.min(box.x0, p[0]); box.x1 = Math.max(box.x1, p[0]); }); if (s.k === 'beam' || s.k === 'sup') prism(s.poly, s.z0, s.z1, COL[s.k], show[s.k] ? 1 : 0.15); else prism(s.poly, s.z0, s.z1, COL[s.k], 1); });
    if (show.bolt) Q.bolts.forEach(bolt); if (show.weld) Q.welds.forEach(w => (w.k === 'cjp' ? prism(w.poly, w.z0, w.z1, COL.weld, 1) : fillet(w)));
  }
  function home(k) { if (!box) return; const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2, r = Math.hypot(box.x1 - box.x0, box.y1 - box.y0) * 1.75 * Math.max(1, 1.2 / V.cam.aspect), n = { side: [0, 0, 1], front: [1, 0, 0.001], top: [0, 1, 0.001] }[k] || [0.62, 0.38, 0.72], l = Math.hypot(...n); V.ct.target.set(cx, cy, 0); V.cam.position.set(cx + n[0] / l * r, cy + n[1] / l * r, n[2] / l * r); V.ct.update(); paint(); }
  function draw() {
    const d = A.d; el.querySelector('#v3No').textContent = d.err || ''; const k = d.c.kind, T = k === 'ht' || k === 'hk', nm = { beam: T ? 'Branches' : k === 'hs' ? 'Right member' : 'Beam', sup: T ? 'Chord' : k === 'hs' ? 'Left member' : 'Support', bolt: 'Bolts' }; el.querySelectorAll('[data-s]').forEach(i => { const q = i.dataset.s; if (nm[q]) i.nextSibling.textContent = ' ' + nm[q]; if (q === 'bolt') i.parentElement.hidden = window.SCReport.hss(d.c); }); el.querySelector('[data-v="front"]').textContent = window.SCReport.hss(d.c) && k !== 'hb' ? 'From the end' : 'From the beam';
    load().then(() => { if (!V) { try { init(); } catch (e) { V = null; msg('The 3D view could not start in this browser: ' + e.message); return; } } const q = A.d; if (q !== last) { const other = !last || last.c.id !== q.c.id || last.c.kind !== q.c.kind || !box; last = q; build(q); size(); if (other) home(''); } else size(); }, e => msg('The 3D view needs the internet the first time: ' + e.message + '.'));
  }
  A.outTab({ id: 'v3d', label: '3D view', show: draw, build: p => {
    el = p; p.innerHTML = `<div class="sec"><div class="secHead"><span>3D view</span></div><div class="secBody"><div class="v3bar">${[['', 'Corner'], ['side', 'Side'], ['front', 'From the beam'], ['top', 'From above']].map(([k, l]) => `<button type="button" data-v="${k}">${l}</button>`).join('')}${[['beam', 'Beam'], ['sup', 'Support'], ['bolt', 'Bolts'], ['weld', 'Welds']].map(([k, l]) => `<label><input type="checkbox" data-s="${k}" checked> ${l}</label>`).join('')}</div><p class="note" id="v3No"></p><div id="v3Host"><p class="note" style="padding:10px">Loading the 3D view…</p></div><p class="note">Drag to turn, scroll to zoom, right-drag to move. Orange: plates and angles. Red: welds. Green: stiffeners. A box that is not checked makes the beam or the support clear.</p></div></div>`;
    p.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && V) home(b.dataset.v); }); p.addEventListener('change', e => { const k = e.target.dataset.s; if (k && V) { show[k] = e.target.checked; build(A.d); paint(); } });
  } });
})();
