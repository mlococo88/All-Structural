/* apps/cc-wind/ui/view3d.js — the 3D view of the Components and Cladding Wind app (window.CWView3d), as apps/concrete-column/ui/view3d.js: three.js r128 and OrbitControls
   (the pinned files apps/steel-bridge/index.html uses, CLAUDE.md §2), loaded from the CDN when the tab is first opened. The building (ft) with the zones of its walls and roof in colour,
   the fins at their angle, and a panel for each wall component. Display only. Created 2027-01-02. */
(function () {
  'use strict';
  const A = window.CWApp, URLS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'], D2R = Math.PI / 180;
  let el = null, V = null, last = null, loading = null; const show = { zone: true, comp: true, lab: true };
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src.split('/').pop())); document.head.appendChild(s); });
  const load = () => (window.THREE && window.THREE.OrbitControls ? Promise.resolve() : loading || (loading = add(URLS[0]).then(() => add(URLS[1])).catch(e => { loading = null; throw e; }))), msg = t => { el.querySelector('#v3Host').innerHTML = `<p class="note" style="padding:10px">${A.esc(t)}</p>`; };
  function init() {
    const T = window.THREE, h = el.querySelector('#v3Host'); h.innerHTML = ''; const rn = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); rn.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rn.setClearColor(0xf1f5f9); h.appendChild(rn.domElement);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(35, 2, 1, 20000), g = new T.Group(); sc.add(new T.HemisphereLight(0xffffff, 0xcbd5e1, 0.72)); const sun = new T.DirectionalLight(0xffffff, 0.3); sun.position.set(-60, 110, 120); sc.add(sun); sc.add(g);
    const ct = new T.OrbitControls(cam, rn.domElement); ct.screenSpacePanning = true; V = { T, rn, sc, cam, g, ct, h }; ct.addEventListener('change', paint); if (window.ResizeObserver) new ResizeObserver(size).observe(h); size();
  }
  function size() { if (!V) return; const w = V.h.clientWidth, h = V.h.clientHeight; if (!w || !h) return; V.rn.setSize(w, h); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); paint(); }
  const paint = () => V && V.rn.render(V.sc, V.cam);
  const mat = (col, o) => new V.T.MeshLambertMaterial({ color: col, side: V.T.DoubleSide, transparent: o < 1, opacity: o == null ? 1 : o, depthWrite: !(o < 1) });
  function mesh(ge, col, o, edge) { const { T, g } = V; g.add(new T.Mesh(ge, mat(col, o))); if (edge !== false) g.add(new T.LineSegments(new T.EdgesGeometry(ge, 30), new T.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35 }))); }
  /* many copies of one shape: at = [[x, y, z]…] */
  function many(ge, col, at) { const { T, g } = V, m = new T.InstancedMesh(ge, mat(col, 1), at.length), q = new T.Matrix4(); at.forEach((p, i) => { q.makeTranslation(p[0], p[1], p[2]); m.setMatrixAt(i, q); }); g.add(m); }
  function label(t, x, y, z, hgt) { const { T, g } = V, c = document.createElement('canvas'), k = c.getContext('2d'), F = '600 44px Arial, sans-serif'; k.font = F; c.width = Math.ceil(k.measureText(t).width) + 16; c.height = 60; k.font = F; k.fillStyle = '#1f2937'; k.textBaseline = 'middle'; k.fillText(t, 8, 30); const tex = new T.CanvasTexture(c); tex.minFilter = T.LinearFilter; const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); s.scale.set(hgt * c.width / c.height, hgt, 1); s.center.set(0, 0.5); s.renderOrder = 10; s.position.set(x, y, z); g.add(s); }
  function clear() { const { g } = V; while (g.children.length) { const o = g.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } } }
  const cyl = (r, y0, y1, x, z, col, o) => { const ge = new V.T.CylinderGeometry(r, r, y1 - y0, 48); ge.translate(x, (y0 + y1) / 2, z); mesh(ge, col, o); }, box = (x0, x1, y0, y1, z0, z1, col, o) => { const ge = new V.T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); ge.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); mesh(ge, col, o); };
  const wire = (p, col, o) => { const { T, g } = V; g.add(new T.Line(new T.BufferGeometry().setFromPoints(p.map(q => new T.Vector3(...q))), new T.LineBasicMaterial({ color: col, transparent: true, opacity: o || 1 }))); };
  const COL = z => parseInt(window.CWDraw.COL[z].slice(1), 16), FC = [0x475569, 0x7c3aed, 0x0f766e, 0xb45309];
  /* the four walls by their turn about the vertical axis: points as [u along the wall from its middle, height, distance out from the wall] */
  const WALL = (b, i) => [{ r: 0, w: b.B, d: b.L / 2 }, { r: Math.PI / 2, w: b.L, d: b.B / 2 }, { r: Math.PI, w: b.B, d: b.L / 2 }, { r: -Math.PI / 2, w: b.L, d: b.B / 2 }][i % 4];
  function onWall(W, pts, col, o, edge) { const { T } = V, g = new T.BufferGeometry(), c = Math.cos(W.r), s = Math.sin(W.r), p = pts.map(([u, y, n]) => [u * c + (W.d + n) * s, y, -u * s + (W.d + n) * c]); g.setAttribute('position', new T.Float32BufferAttribute([p[0], p[1], p[2], p[0], p[2], p[3]].flat(), 3)); g.computeVertexNormals(); mesh(g, col, o, false); if (edge) wire(p.concat([p[0]]), edge); return p; }
  function build(r) {
    clear(); const { T } = V, P = r.P, b = P.bldg, a = r.D.a, X = b.B / 2, Z = b.L / 2, top = Math.max(b.h, b.hp), big = Math.max(b.B, b.L, top), lab = big * 0.035, L = (t, x, y, z) => show.lab && label(t, x, y, z, lab);
    for (let i = 0; i < 4; i++) { const W = WALL(b, i), e = Math.min(a, W.w / 2), q = (u0, u1, z) => onWall(W, [[u0, 0, 0], [u1, 0, 0], [u1, b.h, 0], [u0, b.h, 0]], show.zone ? COL(z) : 0xcbd5e1, 1, 0x64748b); q(-W.w / 2, -W.w / 2 + e, 5); if (W.w / 2 > e) q(-W.w / 2 + e, W.w / 2 - e, 4); q(W.w / 2 - e, W.w / 2, 5); if (b.hp > b.h) onWall(W, [[-W.w / 2, b.h, 0], [W.w / 2, b.h, 0], [W.w / 2, b.hp, 0], [-W.w / 2, b.hp, 0]], 0xcbd5e1, 1, 0x64748b); }
    const RZ = window.CWDraw.roofZones(r), flat = (q, y, col) => { const g = new T.PlaneGeometry(q[2] - q[0], q[3] - q[1]); g.rotateX(-Math.PI / 2); g.translate((q[0] + q[2]) / 2, y, (q[1] + q[3]) / 2); mesh(g, col, 1, false); }; flat([-X, -Z, X, Z], b.h, 0xe2e8f0); if (RZ && show.zone) RZ.forEach((z, i) => z.rects.forEach(q => flat(q, b.h + (i + 1) * big * 0.0008, COL(z.z))));
    const gr = new T.PlaneGeometry(b.B + big, b.L + big); gr.rotateX(-Math.PI / 2); gr.translate(0, -big * 0.002, 0); mesh(gr, 0xe7ebe4, 1, false);
    let nf = 0, nw = 0; const out = [];
    if (show.comp) r.C.forEach(q => {
      const c = q.c; if (c.kind === 'fin') {
        const W = WALL(b, nf), col = FC[nf % 4], t = c.ang * D2R, zt = c.z, n = [Math.cos(t) * c.b, Math.sin(t) * c.b]; nf++; let p = null;
        if (c.at === 'v') { const m = Math.min(150, Math.floor(W.w / c.s)), y0 = Math.max(0, zt - c.len); for (let i = 0; i <= m; i++) { const u = (i - m / 2) * c.s; p = onWall(W, [[u, y0, 0], [u + n[0], y0, n[1]], [u + n[0], zt, n[1]], [u, zt, 0]], col, 1, 0x1f2937); } }
        else { const hw = Math.min(c.len, W.w) / 2; for (let i = 0; i < 100 && zt - i * c.s > 0; i++) { const y = zt - i * c.s, g = onWall(W, [[-hw, y, 0], [hw, y, 0], [hw, y - n[0], n[1]], [-hw, y - n[0], n[1]]], col, 1, 0x1f2937); if (!p) p = g; } }
        if (p) { const lo = c.at === 'v' ? zt - c.len : zt - (Math.min(100, Math.ceil(zt / c.s)) - 1) * c.s, d = W.d + n[1] + 0.03 * big; L(`${window.CWDraw.nameOf(q)}${q.err ? '' : `: ±${q.pos.pos.toFixed(1)} psf`}`, d * Math.sin(W.r), Math.max(lab, lo - 1.2 * lab), d * Math.cos(W.r)); out.push(c.b); }   // under the middle of the wall
      } else if (c.kind === 'wall' && c.am === 'span') { const W = WALL(b, 1), u = -W.w / 2 + W.w * (0.3 + 0.35 * (nw % 2)), y1 = Math.min(c.z, b.h), hgt = Math.min(Math.max(c.L, c.w), y1), wd = Math.min(c.L, c.w); nw++; const p = onWall(W, [[u, y1 - hgt, 0.01 * big], [u + wd, y1 - hgt, 0.01 * big], [u + wd, y1, 0.01 * big], [u, y1, 0.01 * big]], 0x2563eb, 0.55, 0x1d4ed8); L(window.CWDraw.nameOf(q), p[2][0] + 0.02 * big, y1, p[2][2]); }
    });
    /* the wind: an arrow toward the corner that faces the view */
    const e = 0.14 * big, y = 0.55 * b.h, from = new T.Vector3(-X - 1.7 * e, y, Z + 1.3 * e), to = new T.Vector3(-X - 0.3 * e, y, Z + 0.25 * e), d = to.clone().sub(from).normalize(), co = new T.ConeGeometry(0.16 * e, 0.45 * e, 18); wire([from.toArray(), to.toArray()], 0xf47230); co.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d))); co.translate(to.x, to.y, to.z); mesh(co, 0xf47230, 1, false); L('Wind, any direction', from.x, y + lab, from.z);
    const pr = Math.max(0, ...out); V.box = new T.Box3(new T.Vector3(-X - 1.7 * e, 0, -Z - pr), new T.Vector3(X + Math.max(pr, 0.4 * e), top, Z + Math.max(pr, 1.3 * e)));
  }
  /* the view that holds the whole model, seen from above one corner */
  function home() { const { T, cam, ct } = V, b = V.box, c = b.getCenter(new T.Vector3()), dir = new T.Vector3(0.5, 0.42, 0.85).normalize(), f = Math.tan(cam.fov * D2R / 2), q = new T.Vector3(); let k = 0; cam.position.copy(c).add(dir); cam.lookAt(c); cam.updateMatrixWorld(); const iv = new T.Quaternion().copy(cam.quaternion).invert();
    for (let i = 0; i < 8; i++) { q.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c).applyQuaternion(iv); k = Math.max(k, Math.abs(q.y) / f + q.z, Math.abs(q.x) / (f * cam.aspect) + q.z); } cam.position.copy(c).addScaledVector(dir, k * 1.04); ct.target.copy(c); ct.update(); paint(); }
  function draw() {
    const r = A.res; if (!r || r.issues.length) { msg(r ? 'Nothing is drawn until the inputs are right: ' + r.issues[0] : 'The pressures could not be worked: ' + A.resErr); if (V) { V.rn.dispose(); V = null; } last = null; return; }
    load().then(() => { if (!V) { try { init(); } catch (e) { V = null; msg('The 3D view could not start in this browser: ' + e.message); return; } build(A.res); last = A.res; size(); home(); return; } if (r !== last) { last = r; build(r); } size(); }, e => msg('The 3D view needs the internet the first time: ' + e.message + '.'));
  }
  const tab = () => A.outTab({ id: 'v3d', label: '3D view', show: draw, build: p => {
    el = p; const sw = k => `<span style="display:inline-block;width:11px;height:11px;border:1px solid #94a3b8;background:${window.CWDraw.COL[k]}"></span> ${k}`; p.innerHTML = `<div class="sec"><div class="secHead" style="cursor:default"><span>3D view</span></div><div class="secBody"><div class="v3bar"><button type="button" data-v="home">Reset the view</button>${[['zone', 'Zones'], ['comp', 'Components'], ['lab', 'Labels']].map(([k, t]) => `<label><input type="checkbox" data-s="${k}" checked> ${t}</label>`).join(' ')}<span>Walls: ${['4', '5'].map(sw).join(' ')}</span><span>Roof: ${['1′', '1', '2', '3'].map(sw).join(' ')}</span></div><div id="v3Host"><p class="note" style="padding:10px">Loading the 3D view…</p></div><p class="note">Drag to turn, scroll to zoom, right-drag to move. The roof is drawn flat. Each kind of fin is on its own wall, at the spacing entered.</p></div></div>`;
    p.addEventListener('click', e => { if (e.target.closest('[data-v]') && V) home(); }); p.addEventListener('change', e => { const k = e.target.dataset.s; if (!k) return; show[k] = e.target.checked; if (V) { build(A.res); paint(); } });
  } });
  window.CWView3d = { tab, get V() { return V; } };
})();
