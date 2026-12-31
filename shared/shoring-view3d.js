/* shared/shoring-view3d.js — the 3D view of the Sheet Pile Wall and Soldier Pile Wall apps (window.SharedShoringView3d), as
   apps/grs-ibs/ui/view3d.js: three.js r128 and OrbitControls (the pinned files apps/steel-bridge/index.html uses, CLAUDE.md §2), loaded from the
   CDN when the tab is first opened. Load it before shoring-outputs.js, which calls tab(). x into the soil, y up (0 = top of the wall), z along the
   wall. Units ft. Display only. Created 2026-12-31. */
(function () {
  'use strict';
  const A = window.SharedShoringApp, G = window.SharedShoringDesign, URLS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'], D2R = Math.PI / 180;
  let el = null, V = null, last = null, loading = null, stage = -1; const show = { soil: true, lag: true };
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
  /* a profile [[x, y]…] pulled along z; plan: a profile [[x, z]…] pulled up from y0 to y1 */
  function prism(p, z0, z1, col, o) { const { T } = V, ge = new T.ExtrudeGeometry(new T.Shape(p.map(q => new T.Vector2(q[0], q[1]))), { depth: z1 - z0, bevelEnabled: false }); ge.translate(0, 0, z0); mesh(ge, col, o); }
  function plan(p, y0, y1, col, o) { const { T } = V, ge = new T.ExtrudeGeometry(new T.Shape(p.map(q => new T.Vector2(q[0], q[1]))), { depth: y1 - y0, bevelEnabled: false }); ge.rotateX(Math.PI / 2); ge.translate(0, y1, 0); mesh(ge, col, o); }
  const box = (x0, x1, y0, y1, z0, z1, c, o) => prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, c, o);
  function rod(a, b, r, col, o) { const { T } = V, p = new T.Vector3(...a), q = new T.Vector3(...b), ge = new T.CylinderGeometry(r, r, p.distanceTo(q), 14); ge.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()))); ge.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); mesh(ge, col, o); }
  const shapeOf = s => ({ d: (s.d || s.Ht || 12) / 12, b: (s.bf || s.B || 12) / 12 });
  const len = r => { const P = r.P, s = r.sheet ? (r.lv && r.lv[0] ? r.lv[0].sx : 8) : P.pile.s; return Math.min(P.geom.L, Math.max(5 * s, 30)); };
  function build(r) {
    const { g } = V, P = r.P, L = len(r), st = r.stages[stage < 0 || stage >= r.stages.length ? r.fin.i : stage], H = st.H, De = P.geom.H + P.De, tb = Math.tan(P.geom.beta * D2R); while (g.children.length) { const o = g.children.pop(); o.geometry.dispose(); o.material.dispose(); }
    const s0 = !r.sheet && r.sec && r.sec.s0, d = (r.sheet ? P.sheet.h : s0 ? s0.d : 14) / 12, back = Math.max(P.geom.H, ...r.sup.map(x => (x.type === 'tieback' ? (x.Lu + x.Lb) * Math.cos(x.ang * D2R) + 3 : x.type === 'deadman' ? x.x + 5 : 0))), bot = Math.max(De, ...r.sup.map(x => (x.type === 'tieback' ? x.z + (x.Lu + x.Lb) * Math.sin(x.ang * D2R) : 0))) + 3, front = -Math.max(P.geom.H, ...r.sup.map(x => (x.type === 'raker' ? Math.min(P.geom.H, x.len) * 1.1 : 0)));
    const C = [0xc8a97e, 0xb08d63, 0x9c8a74, 0x8f9a7a, 0xa39e93];
    if (show.soil) { r.fin.m.T.forEach((q, i) => { const a = Math.min(q.a, bot), b = Math.min(q.b, bot); if (b - a < 0.01) return; prism([[d, -b], [back, -b], [back, i ? -a : (back - d) * tb], [d, -a]], 0, L, C[i % C.length], 0.22); const c = Math.max(a, H); if (b - c > 0.01) prism([[front, -b], [0, -b], [0, -c], [front, -c]], 0, L, C[i % C.length], 0.5); }); const w = P.water; if (w.on) box(d, back, -w.zr - 0.04, -w.zr + 0.04, 0, L, 0x3b82f6, 0.35); }
    if (r.sheet) { const q = P.sheet, B = q.B / 12, t = Math.max(q.tf, 0.4) / 12, o = [], i2 = []; for (let i = 0; i * B < L - 0.01; i++) { const z = i * B, s = i % 2, x0 = s ? d : 0, x1 = s ? 0 : d; o.push([x0, z], [x0, z + B * 0.25], [x1, z + B * 0.5], [x1, z + B]); } o.forEach(p => i2.unshift([p[0] + (p[0] > d / 2 ? -t : t), p[1]])); plan(o.concat(i2), -De, 0, 0x64748b); }
    else { const p = P.pile, bf = s0 ? s0.bf / 12 : 1.2, tf = s0 ? Math.max(s0.tf / 12, 0.05) : 0.05, tw = tf / 2, zs = []; for (let z = p.s / 2; z < L; z += p.s) zs.push(z); zs.forEach(z => { plan([[0, z - bf / 2], [0, z + bf / 2], [tf, z + bf / 2], [tf, z + tw], [d - tf, z + tw], [d - tf, z + bf / 2], [d, z + bf / 2], [d, z - bf / 2], [d - tf, z - bf / 2], [d - tf, z - tw], [tf, z - tw], [tf, z - bf / 2]], -De, 0, 0x475569); if (p.drilled) rod([d / 2, -P.geom.H, z], [d / 2, -De, z], p.hole / 24, 0xcbd5e1, 0.4); });
      if (show.lag) { const G0 = P.lag, tm = /timber|cip/.test(G0.type), t = (tm ? G0.t : G0.type === 'plate' ? Math.max(G0.tp || 0.5, 1) : G0.h) / 12, dy = tm ? 1 : 4, col = tm ? 0xb7793f : G0.type === 'plate' ? 0x7c8a9c : 0xc5ccd4, e = [0].concat(zs.flatMap(z => [z - 0.08, z + 0.08]), [L]); for (let i = 0; i < e.length; i += 2) for (let y = 0; y < H - 0.01; y += dy) if (e[i + 1] - e[i] > 0.1) box(tf, tf + t, -Math.min(H, y + dy - 0.04), -y, e[i], e[i + 1], col); if (G0.type === 'cip' && st.fin) box(-G0.h / 12, 0, -H, 0, 0, L, 0xd6dbe1, 0.55); } }
    (st.br || []).forEach(b => box(front, 0, -b.z - 0.5, -b.z + 0.5, 0, L, 0xaab4c0, 0.85));
    r.sup.slice(0, st.n).forEach((x, i) => {
      const wl = r.sheet || x.wale, w = wl ? G.shape(x.ws.type, x.ws.name) : null, y = -x.z, q = w ? shapeOf(w) : { d: 0, b: 0 }, two = x.ws.type === '2C', xw = w ? -q.d : 0, gp = (x.ws.gap == null ? 8 : x.ws.gap) / 24, sx = r.lv && r.lv[i] ? r.lv[i].sx : x.sx; if (w) { if (two) [-1, 1].forEach(k => box(-q.d, 0, y + k * gp, y + k * (gp + q.b), 0, L, 0x2563eb)); else box(-q.d, 0, y - q.b / 2, y + q.b / 2, 0, L, 0x2563eb); }
      for (let z = sx / 2; z < L; z += sx) {
        if (x.type === 'tieback') { const c = Math.cos(x.ang * D2R), s = Math.sin(x.ang * D2R), a = t => [xw + t * c, y - xw / 2 * s / c - t * s, z], hp = w && two ? gp + 0.25 : 0.5; rod(a(-0.8), a(x.Lu), 0.09, 0xb91c1c); rod(a(x.Lu), a(x.Lu + x.Lb), Math.max(x.dia / 24, 0.2), 0x15803d); box(xw - 0.2, xw, y - hp, y + hp, z - 0.5, z + 0.5, 0xb91c1c); }
        else if (x.type === 'deadman') { rod([xw - 0.6, y, z], [x.x + 0.5, y, z], Math.max(x.rod.d / 24, 0.09), 0xb91c1c); box(x.x, x.x + 2, -x.h2, -x.h1, z - Math.min(x.dL, sx) / 2, z + Math.min(x.dL, sx) / 2, 0xaab4c0); }
        else { const m = G.shape(x.sec.type, x.sec.name), k = m ? shapeOf(m).d / 2 : 0.5, R = x.type === 'raker', c = R ? Math.cos(x.rang * D2R) : 1, s = R ? Math.sin(x.rang * D2R) : 0, l = R ? Math.min(x.len, (P.geom.H - x.z) / s) : -front, e = [xw - l * c, y - l * s, z]; rod([xw, y, z], e, k * 0.8, 0xd97706); if (R) box(e[0] - 2, e[0] + 1, e[1] - 2, e[1] + 0.5, z - 1.5, z + 1.5, 0xaab4c0); }
      } });
  }
  /* the view that holds the whole model, seen from the excavation side */
  function home() { const { T, cam, ct } = V, b = new T.Box3().setFromObject(V.g), c = b.getCenter(new T.Vector3()), dir = new T.Vector3(-0.62, 0.42, 0.66).normalize(), f = Math.tan(cam.fov * D2R / 2), q = new T.Vector3(); let k = 0; cam.position.copy(c).add(dir); cam.lookAt(c); cam.updateMatrixWorld(); const iv = new T.Quaternion().copy(cam.quaternion).invert();
    for (let i = 0; i < 8; i++) { q.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c).applyQuaternion(iv); k = Math.max(k, Math.abs(q.y) / f + q.z, Math.abs(q.x) / (f * cam.aspect) + q.z); } cam.position.copy(c).addScaledVector(dir, k * 1.04); ct.target.copy(c); ct.update(); paint(); }
  function stages(r) { const s = el.querySelector('#v3St'), h = r.stages.map((q, i) => `<option value="${i}">${A.esc(q.name)}</option>`).join(''); if (s.innerHTML !== h) { s.innerHTML = h; stage = -1; } s.value = String(stage < 0 ? r.fin.i : stage); }
  function draw() {
    const r = A.res; if (!r) { msg('The design could not be worked: ' + A.resErr); V = null; last = null; return; } stages(r);
    load().then(() => { if (!V) { try { init(); } catch (e) { V = null; msg('The 3D view could not start in this browser: ' + e.message); return; } build(A.res); last = A.res; size(); home(); return; } if (r !== last) { last = r; build(r); } size(); }, e => msg('The 3D view needs the internet the first time: ' + e.message + '.'));
  }
  const tab = () => A.outTab({ id: 'v3d', label: '3D view', show: draw, build: p => {
    el = p; p.innerHTML = `<div class="sec"><div class="secHead" style="cursor:default"><span>3D view</span></div><div class="secBody"><div class="v3bar"><label>Stage <select id="v3St"></select></label><button type="button" data-v="home">Reset the view</button><label><input type="checkbox" data-s="soil" checked> Soil</label>${A.kind === 'sheet' ? '' : '<label><input type="checkbox" data-s="lag" checked> Lagging</label>'}</div><div id="v3Host"><p class="note" style="padding:10px">Loading the 3D view…</p></div><p class="note">Drag to turn, scroll to zoom, right-drag to move. A typical length of the wall. Blue: wales. Red: tendons and rods. Green: bond length. Orange: struts and rakers.</p></div></div>`;
    p.addEventListener('click', e => { if (e.target.closest('[data-v]') && V) home(); }); p.addEventListener('change', e => { const k = e.target.dataset.s; if (e.target.id === 'v3St') stage = +e.target.value; else if (k) show[k] = e.target.checked; else return; if (V) { build(A.res); paint(); } });
  } });
  window.SharedShoringView3d = { tab, get V() { return V; } };
})();
