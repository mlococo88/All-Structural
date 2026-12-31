/* apps/mse-wall/ui/view3d.js — the 3D view of the MSE Wall app (window.MSEView3d), as shared/shoring-view3d.js: three.js r128 and OrbitControls (the
   pinned files apps/steel-bridge/index.html uses, CLAUDE.md §2), loaded from the CDN when the tab is first opened. x into the soil, y up (0 = top of
   the wall), z along the wall. Units ft. Display only. Created 2026-12-31. */
(function () {
  'use strict';
  const A = window.MSEApp, URLS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'], D2R = Math.PI / 180;
  let el = null, V = null, last = null, loading = null; const show = { soil: true, face: true, fail: true };
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src.split('/').pop())); document.head.appendChild(s); });
  const load = () => (window.THREE && window.THREE.OrbitControls ? Promise.resolve() : loading || (loading = add(URLS[0]).then(() => add(URLS[1])).catch(e => { loading = null; throw e; }))), msg = t => { el.querySelector('#v3Host').innerHTML = `<p class="note" style="padding:10px">${A.esc(t)}</p>`; };
  function init() {
    const T = window.THREE, h = el.querySelector('#v3Host'); h.innerHTML = ''; const rn = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); rn.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rn.setClearColor(0xf1f5f9); h.appendChild(rn.domElement);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(40, 2, 0.5, 5000), g = new T.Group(); sc.add(new T.HemisphereLight(0xffffff, 0x94a3b8, 0.85)); const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(-80, 110, 60); sc.add(sun); sc.add(g);
    const ct = new T.OrbitControls(cam, rn.domElement); ct.screenSpacePanning = true; V = { T, rn, sc, cam, g, ct, h }; ct.addEventListener('change', paint); if (window.ResizeObserver) new ResizeObserver(size).observe(h); size();
  }
  function size() { if (!V) return; const w = V.h.clientWidth, h = V.h.clientHeight; if (!w || !h) return; V.rn.setSize(w, h); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); paint(); }
  const paint = () => V && V.rn.render(V.sc, V.cam);
  function mesh(ge, col, o) { const { T, g } = V, s = o && o < 1; g.add(new T.Mesh(ge, new T.MeshLambertMaterial({ color: col, side: T.DoubleSide, transparent: !!s, opacity: s ? o : 1, depthWrite: !s }))); g.add(new T.LineSegments(new T.EdgesGeometry(ge, 25), new T.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: s ? 0.2 : 0.5 }))); }
  /* a profile [[x, y]…] pulled along z */
  function prism(p, z0, z1, col, o) { const { T } = V, ge = new T.ExtrudeGeometry(new T.Shape(p.map(q => new T.Vector2(q[0], q[1]))), { depth: z1 - z0, bevelEnabled: false }); ge.translate(0, 0, z0); mesh(ge, col, o); }
  const box = (x0, x1, y0, y1, z0, z1, c, o) => prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, c, o), SLOPE = { level: 0, s3: 1 / 3, s2: 0.5, s15: 1 / 1.5 };
  function build(r) {
    const { g } = V, P = r.P, R = r.R, I = r.I, F = P.face, H = R.H, L = R.L, w = F.wp, n = Math.max(1, Math.min(Math.round(P.geom.len / w), Math.max(4, Math.ceil(24 / w)))), W = n * w; while (g.children.length) { const o = g.children.pop(); o.geometry.dispose(); o.material.dispose(); }
    const t = (F.type === 'panel' ? F.t : F.type === 'wire' ? 0.6 : F.Wu) / 12, xe = L + 0.55 * H, yg = -(H - P.geom.emb), front = -Math.max(0.6 * H, 8), top = [[t, R.hs(t)]].concat(R.kind === 'broken' && R.Xs > t && R.Xs < xe ? [[R.Xs, R.Sc]] : [], [[xe, R.hs(xe)]]), m = SLOPE[P.geom.front], bot = -H - 3;
    if (show.soil) {
      const lt = top.filter(q => q[0] < L).concat([[L, R.hs(L)]]), rt = [[L, R.hs(L)]].concat(top.filter(q => q[0] > L)); prism([[t, -H]].concat(lt, [[L, -H]]), 0, W, 0xc8a97e, 0.28); prism([[L, -H]].concat(rt, [[xe, -H]]), 0, W, 0x9c8a74, 0.35); box(-0.01, xe, bot, -H, 0, W, 0x8f8a7a, 0.55);
      prism(m ? [[0, bot], [0, yg], [-4, yg], [front, Math.max(bot, yg + (front + 4) * m)], [front, bot]] : [[0, bot], [0, yg], [front, yg], [front, bot]], 0, W, 0x8f9a7a, 0.55);
    }
    box(t / 2 - Math.max(0.5, t / 2 + 0.25), t / 2 + Math.max(0.5, t / 2 + 0.25), -H - 0.5, -H, 0, W, 0xaab4c0);
    if (show.face) {
      if (F.type === 'panel') for (let i = 0; i < n; i++) { let y = -H; const first = i % 2 && F.hp < H ? F.hp / 2 : F.hp; for (let k = 0; y < -0.01; k++) { const y1 = Math.min(0, y + (k ? F.hp : first)); box(0, t, y + 0.03, y1 - 0.03, i * w + 0.03, (i + 1) * w - 0.03, 0xd6dbe1); y = y1; } }
      else if (F.type === 'wire') { let a = 0; I.layers.concat([{ z: H }]).forEach(l => { box(0, t, -l.z + 0.02, -a, 0, W, 0x94a3b8, 0.45); a = l.z; }); } else { const hu = F.hu / 12; for (let y = -H; y < -0.01; y += hu) box(0, t, y + 0.015, Math.min(0, y + hu) - 0.015, 0, W, 0xcbbfae); }
    }
    I.layers.forEach(l => { const b = Math.min(l.t.b / 12, w), full = l.Rc > 0.97, th = I.ext ? 0.04 : 0.06; if (full) box(t * 0.4, L, -l.z - th, -l.z + th, 0, W, 0xb91c1c, 0.75); else for (let i = 0; i < n; i++) for (let j = 0; j < l.n; j++) { const z = (i + (j + 0.5) / l.n) * w; box(t * 0.4, L, -l.z - th, -l.z + th, z - Math.max(b, 0.16) / 2, z + Math.max(b, 0.16) / 2, 0xb91c1c); } });
    if (show.fail) { const Z = [], N = 24; for (let i = 0; i <= N; i++) { const z = H * (1 - i / N); Z.push([Math.max(t, I.La(z)), -z]); } const x1 = Math.max(t, I.La(0)), o = Z.concat(R.hs(x1) > 0 && !I.ext ? [[x1, R.hs(x1)]] : []), bk = o.slice().reverse().map(q => [q[0] + 0.06, q[1]]); prism(o.concat(bk), 0, W, 0x16a34a, 0.4); }
    if (R.q > 0) { const x0 = Math.max(t, R.xq); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = x0 + (xe - x0) * (i + 0.5) / 4, y = R.hs(x), z = W * (j + 0.5) / 3, c = new V.T.ConeGeometry(0.35, 1, 10); c.rotateX(Math.PI); c.translate(x, y + 0.5, z); mesh(c, 0xf47230); box(x - 0.08, x + 0.08, y + 0.9, y + 2.4, z - 0.08, z + 0.08, 0xf47230); } }
  }
  /* the view that holds the whole model, seen from the front of the wall */
  function home() { const { T, cam, ct } = V, b = new T.Box3().setFromObject(V.g), c = b.getCenter(new T.Vector3()), dir = new T.Vector3(-0.66, 0.4, 0.64).normalize(), f = Math.tan(cam.fov * D2R / 2), q = new T.Vector3(); let k = 0; cam.position.copy(c).add(dir); cam.lookAt(c); cam.updateMatrixWorld(); const iv = new T.Quaternion().copy(cam.quaternion).invert();
    for (let i = 0; i < 8; i++) { q.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c).applyQuaternion(iv); k = Math.max(k, Math.abs(q.y) / f + q.z, Math.abs(q.x) / (f * cam.aspect) + q.z); } cam.position.copy(c).addScaledVector(dir, k * 1.04); ct.target.copy(c); ct.update(); paint(); }
  function draw() {
    const r = A.res; if (!r || r.issues.length) { msg(r ? 'Nothing is drawn until the inputs are right: ' + r.issues[0] : 'The design could not be worked: ' + A.resErr); if (V) { V.rn.dispose(); V = null; } last = null; return; }
    load().then(() => { if (!V) { try { init(); } catch (e) { V = null; msg('The 3D view could not start in this browser: ' + e.message); return; } build(A.res); last = A.res; size(); home(); return; } if (r !== last) { last = r; build(r); } size(); }, e => msg('The 3D view needs the internet the first time: ' + e.message + '.'));
  }
  const tab = () => A.outTab({ id: 'v3d', label: '3D view', show: draw, build: p => {
    el = p; p.innerHTML = `<div class="sec"><div class="secHead" style="cursor:default"><span>3D view</span></div><div class="secBody"><div class="v3bar"><button type="button" data-v="home">Reset the view</button><label><input type="checkbox" data-s="soil" checked> Soil</label><label><input type="checkbox" data-s="face" checked> Facing</label><label><input type="checkbox" data-s="fail" checked> Failure surface</label></div><div id="v3Host"><p class="note" style="padding:10px">Loading the 3D view…</p></div><p class="note">Drag to turn, scroll to zoom, right-drag to move. A typical length of the wall. Red: reinforcement. Green: failure surface. Orange: live surcharge.</p></div></div>`;
    p.addEventListener('click', e => { if (e.target.closest('[data-v]') && V) home(); }); p.addEventListener('change', e => { const k = e.target.dataset.s; if (!k) return; show[k] = e.target.checked; if (V) { build(A.res); paint(); } });
  } });
  window.MSEView3d = { tab, get V() { return V; } };
})();
