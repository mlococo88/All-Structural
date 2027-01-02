/* apps/concrete-column/ui/view3d.js — the 3D view of the Concrete Column app (window.CCView3d), as apps/drilled-shaft/ui/view3d.js: three.js r128 and OrbitControls (the
   pinned files apps/steel-bridge/index.html uses, CLAUDE.md §2), loaded from the CDN when the tab is first opened. Two views: the column with its bars and ties at their true size and shape (engine/rebar.js; ft),
   and the surface of its design strength with the loads. Display only. Created 2027-01-01. */
(function () {
  'use strict';
  const A = window.CCApp, URLS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'], D2R = Math.PI / 180;
  let el = null, V = null, last = null, loading = null, mode = 'col', note = () => {}; const show = { conc: true, cage: true };
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src.split('/').pop())); document.head.appendChild(s); });
  const load = () => (window.THREE && window.THREE.OrbitControls ? Promise.resolve() : loading || (loading = add(URLS[0]).then(() => add(URLS[1])).catch(e => { loading = null; throw e; }))), msg = t => { el.querySelector('#v3Host').innerHTML = `<p class="note" style="padding:10px">${A.esc(t)}</p>`; };
  function init() {
    const T = window.THREE, h = el.querySelector('#v3Host'); h.innerHTML = ''; const rn = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); rn.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rn.setClearColor(0xf1f5f9); h.appendChild(rn.domElement);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(35, 2, 0.1, 2000), g = new T.Group(); sc.add(new T.HemisphereLight(0xffffff, 0x94a3b8, 0.85)); const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(-60, 110, 120); sc.add(sun); sc.add(g);
    const ct = new T.OrbitControls(cam, rn.domElement); ct.screenSpacePanning = true; V = { T, rn, sc, cam, g, ct, h }; ct.addEventListener('change', paint); if (window.ResizeObserver) new ResizeObserver(size).observe(h); size();
  }
  function size() { if (!V) return; const w = V.h.clientWidth, h = V.h.clientHeight; if (!w || !h) return; V.rn.setSize(w, h); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); paint(); }
  const paint = () => V && V.rn.render(V.sc, V.cam);
  const mat = (col, o) => new V.T.MeshLambertMaterial({ color: col, side: V.T.DoubleSide, transparent: o < 1, opacity: o == null ? 1 : o, depthWrite: !(o < 1) });
  function mesh(ge, col, o, edge) { const { T, g } = V; g.add(new T.Mesh(ge, mat(col, o))); if (edge !== false) g.add(new T.LineSegments(new T.EdgesGeometry(ge, 30), new T.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35 }))); }
  function label(t, x, y, z, hgt) { const { T, g } = V, c = document.createElement('canvas'), k = c.getContext('2d'), F = '600 44px Arial, sans-serif'; k.font = F; c.width = Math.ceil(k.measureText(t).width) + 16; c.height = 60; k.font = F; k.fillStyle = '#1f2937'; k.textBaseline = 'middle'; k.fillText(t, 8, 30); const tex = new T.CanvasTexture(c); tex.minFilter = T.LinearFilter; const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); s.scale.set(hgt * c.width / c.height, hgt, 1); s.center.set(0, 0.5); s.renderOrder = 10; s.position.set(x, y, z); g.add(s); }
  function clear() { const { g } = V; while (g.children.length) { const o = g.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } } }
  const cyl = (r, y0, y1, x, z, col, o) => { const ge = new V.T.CylinderGeometry(r, r, y1 - y0, 48); ge.translate(x, (y0 + y1) / 2, z); mesh(ge, col, o); }, box = (x0, x1, y0, y1, z0, z1, col, o) => { const ge = new V.T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); ge.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); mesh(ge, col, o); };
  const wire = (p, col, o) => { const { T, g } = V; g.add(new T.Line(new T.BufferGeometry().setFromPoints(p.map(q => new T.Vector3(...q))), new T.LineBasicMaterial({ color: col, transparent: true, opacity: o || 1 }))); };
  function build(r) { clear(); (mode === 'surf' ? surface : column)(r); }
  /* ---------- steel: the paths of engine/rebar.js as round bars, at their true size ---------- */
  /* the surface of a deformed bar: one rib and its valley, around the bar (u) and along it (v); light = high. Also its relief (bumpMap) */
  function ribs() {
    const { T } = V, N = 64, c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = N; const im = k.createImageData(N, N), near = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, v = (j + 0.5) / N, h = (u * 2) % 1, w = u < 0.5 ? h : 1 - h, lug = Math.max(0, 1 - near(v, w) / 0.17), run = Math.max(0, 1 - Math.min(near(u, 0), near(u, 0.5)) / 0.035), t = Math.round(150 + 105 * Math.min(1, 1.6 * Math.max(lug, run))), q = 4 * (j * N + i); im.data[q] = im.data[q + 1] = im.data[q + 2] = t; im.data[q + 3] = 255; }
    k.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = V.rn.capabilities.getMaxAnisotropy(); return t;
  }
  const steel = (col, d, plain) => { const o = { color: col, specular: 0x555555, shininess: 28 }; if (!plain) { const t = ribs(); Object.assign(o, { map: t, bumpMap: t, bumpScale: 0.06 * d / 12 }); } return new V.T.MeshPhongMaterial(o); };
  /* the bars of diameter d (in) along paths, as one shape with n sides; a rib at every 0.7 d. Units in to ft; the section's y is -z here */
  function tubes(paths, d, n) {
    const { T } = V, P = [], N = [], U = [], I = [], r = d / 24, v3 = o => new T.Vector3(o.x / 12, o.z / 12, -o.y / 12), put = (p, m, u, v) => { P.push(p.x, p.y, p.z); N.push(m.x, m.y, m.z); U.push(u, v); return P.length / 3 - 1; };
    paths.forEach(path => {
      const p = path.map(v3).filter((q, i, a) => !i || q.distanceTo(a[i - 1]) > 1e-5), t = p.map((q, i) => { const a = new T.Vector3(); if (i) a.add(q.clone().sub(p[i - 1]).normalize()); if (i < p.length - 1) a.add(p[i + 1].clone().sub(q).normalize()); return a.normalize(); }); let m = new T.Vector3(Math.abs(t[0].x) < 0.9 ? 1 : 0, Math.abs(t[0].x) < 0.9 ? 0 : 1, 0), L = 0, last = null; const q = new T.Quaternion();
      p.forEach((c, i) => {
        if (i) { m.applyQuaternion(q.setFromUnitVectors(t[i - 1], t[i])); L += c.distanceTo(p[i - 1]); } m.addScaledVector(t[i], -m.dot(t[i])).normalize(); const b = new T.Vector3().crossVectors(t[i], m), row = [], dir = k => m.clone().multiplyScalar(Math.cos(2 * Math.PI * k / n)).addScaledVector(b, Math.sin(2 * Math.PI * k / n));
        for (let k = 0; k <= n; k++) { const e = dir(k); row.push(put(c.clone().addScaledVector(e, r), e, k / n, L / (0.7 * d / 12))); } if (last) for (let k = 0; k < n; k++) I.push(last[k], last[k + 1], row[k], row[k], last[k + 1], row[k + 1]); last = row;
        if (i === 0 || i === p.length - 1) { const e = t[i].clone().multiplyScalar(i ? 1 : -1), o = put(c, e, 0, 0); let a = null; for (let k = 0; k <= n; k++) { const z = put(c.clone().addScaledVector(dir(k), r), e, 0, 0); if (a != null) I.push(o, i ? a : z, i ? z : a); a = z; } }
      });
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  /* one shape at several heights (ft) */
  function stack(ge, m, ys) { const { T, g } = V, o = new T.InstancedMesh(ge, m, ys.length), q = new T.Matrix4(); ys.forEach((y, i) => o.setMatrixAt(i, q.makeTranslation(0, y, 0))); o.frustumCulled = false; g.add(o); }
  /* the column: x along b, y up, z = -y of the section */
  const BAR = 0x92817a, TIE = 0x8d939b, EPOXY = 0x4f9a6b;
  function column(r) {
    const { T, g } = V, K = window.CCRebar, P = r.P, S = r.S, H = K.height(P) / 12, b = S.b / 24, h = S.h / 24, E = K.stub(r), ex = E.x / 12, ey = E.y / 12, lab = Math.max(0.35, H * 0.035), L = Math.max(ex, ey) + 0.7, y0 = H + E.t / 12;
    if (show.conc) { const o = show.cage ? 0.2 : 1; if (S.round) cyl(b, 0, H, 0, 0, 0xbfc6cf, o); else box(-b, b, 0, H, -h, h, 0xbfc6cf, o); box(-ex, ex, -E.b / 12, 0, -ey, ey, 0xa9b2bd, o); box(-ex, ex, H, y0, -ey, ey, 0xa9b2bd, o); }
    if (show.cage) {
      const B = K.bars(r), Q = K.set(r), Y = K.outer(r).concat(K.levels(r)).sort((u, v) => u - v), m = steel(TIE, S.dt), at = f => Y.filter((y, i) => f(i)).map(y => y / 12), up = (p, z) => p.map(o => ({ x: o.x, y: o.y, z: o.z + z }));
      g.add(new T.Mesh(tubes(B.list.map(q => q.p), S.db, 14), steel(P.join.coat ? EPOXY : BAR, S.db))); if (B.sleeves.length) g.add(new T.Mesh(tubes(B.sleeves.map(q => [-1, 1].map(k => ({ x: q.x, y: q.y, z: q.z + k * q.L / 2 }))), B.sleeves[0].d, 20), steel(0x6b7280, 1, true)));
      if (S.spiral) { g.add(new T.Mesh(tubes([K.helix(r)], S.dt, 8), m)); const O = K.outer(r); if (O.length) stack(tubes([Q.ring], S.dt, 8), m, O.map(y => y / 12)); }
      else { [0, 1, 2, 3].forEach(k => { const ys = at(i => i % 4 === k); if (ys.length) stack(tubes([Q.hoop(k)], S.dt, 8), m, ys); }); if (Q.cross.length) [0, 1].forEach(k => { const ys = at(i => i % 2 === k); if (ys.length) stack(tubes(Q.cross.map(c => up(c.path((k + c.j) % 2), c.z)), S.dt, 8), m, ys); }); }
    }
    wire([[0, y0, 0], [L, y0, 0]], 0x334155); wire([[0, y0, 0], [0, y0, -L]], 0x334155); label('x', L, y0, 0, lab); label('y', 0, y0, -L, lab); const c = new T.ConeGeometry(0.14, 0.4, 16); c.rotateZ(Math.PI); c.translate(0, y0 + 0.2, 0); mesh(c, 0xf47230, 1, false); const q = new T.CylinderGeometry(0.05, 0.05, 0.9, 10); q.translate(0, y0 + 0.85, 0); mesh(q, 0xf47230, 1, false); label('P', 0.2, y0 + 1.1, 0, lab);
    V.box = new T.Box3(new T.Vector3(-L, -E.b / 12, -L), new T.Vector3(L, y0 + 1.4, L));
  }
  /* the surface of the design strength: M_x and M_y across, P up, each to its own scale; the loads as points */
  function surface(r) {
    const { T } = V, S = r.S, SE = window.CCSection, g = r.B.g, aa = r.P.code === 'aashto', px = aa && g.l.ls === 'ext' ? r.P.crit.aashto.fx : 0, N = 9, cap = (px || S.fcc) * S.Pmax, Q = [], flat = L => { const j = L.findIndex(p => p[2] <= cap), a = L[j - 1], b = L[j], t = (a[2] - cap) / (a[2] - b[2]), e = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], m = L.length - j, o = [[0, 0, cap], [e[0], e[1], cap]].concat(L.slice(j)); while (o.length < 50 || o.length < m) o.push(L[L.length - 1]); return o; }; for (let i = 0; i <= N; i++) { const be = 90 * i / N, C = SE.curve(S, S.round ? 0 : be, 0, 40), u = be * Math.PI / 180; Q.push(flat(C.map(p => { const f = px || p.phi; return S.round ? [f * p.Mn * Math.cos(u) / 12, f * p.Mn * Math.sin(u) / 12, f * p.Pn] : [f * p.Mx / 12, f * p.My / 12, f * p.Pn]; }))); }
    const mm = Math.max(...Q.flat().map(p => Math.hypot(p[0], p[1]))), lo = -(px || S.ft) * S.Tn, U = r.B.rows.filter(q => isFinite(q.best.cs.Mx) && isFinite(q.best.cs.My) && (!aa || (q.l.ls === 'ext') === (px > 0))), k = 5 / mm, kp = 10 / (cap - lo), at = (x, y, p) => [x * k, (p - lo) * kp, -y * k];
    const ring = []; [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]].forEach(([sx, sy, rev]) => { const L = rev ? Q.slice().reverse() : Q; L.slice(0, N).forEach(c => ring.push(c.map(p => at(sx * p[0], sy * p[1], p[2])))); }); const n = Q[0].length, pos = [], ix = [], R = ring.length; ring.forEach(c => c.forEach(p => pos.push(...p))); for (let i = 0; i < R; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = ((i + 1) % R) * n + j; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setIndex(ix); ge.computeVertexNormals(); mesh(ge, 0x257de0, 0.3, false); ring.filter((c, i) => i % 3 === 0).forEach(c => wire(c, 0x1d4ed8, 0.45)); [0.25, 0.5, 0.75].forEach(t => { const pc = lo + t * (cap - lo), lp = []; ring.forEach(c => { const y = (pc - lo) * kp; for (let j = 1; j < c.length; j++) { const a = c[j - 1], b = c[j]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) { const f = (a[1] - y) / (a[1] - b[1]); lp.push([a[0] + f * (b[0] - a[0]), y, a[2] + f * (b[2] - a[2])]); break; } } }); if (lp.length) wire(lp.concat([lp[0]]), 0x1d4ed8, 0.45); });
    const y0 = at(0, 0, 0)[1], A = 6.2, k0 = v => Math.round(v).toLocaleString('en-US'); wire([[-A, y0, 0], [A, y0, 0]], 0x334155); wire([[0, y0, A], [0, y0, -A]], 0x334155); wire([[0, -0.4, 0], [0, 10.9, 0]], 0x334155); label('Mx', A, y0, 0, 0.55); label('My', 0, y0, -A, 0.55); label(`P, ${k0(cap)} kip`, 0.2, 10.9, 0, 0.55); label(`${k0(lo)} kip`, 0.2, -0.3, 0, 0.5); V.mm = k0(mm);
    U.forEach(q => { const b = q.best, s = new T.SphereGeometry(q === g ? 0.2 : 0.14, 20, 14), p = at(b.cs.Mx, b.cs.My, q.l.P); s.translate(...p); mesh(s, b.ratio > 1 ? 0xb91c1c : 0xf47230, 1, false); wire([[0, p[1], 0], p], b.ratio > 1 ? 0xb91c1c : 0xf47230, 0.8); if (q === g) label(`${q.l.name}: ${b.ratio.toFixed(2)}`, p[0] + 0.25, p[1] + 0.25, p[2], 0.45); });
    V.box = new T.Box3(new T.Vector3(-A, -0.5, -A), new T.Vector3(A, 11.2, A));
  }
  /* the view that holds the whole model, seen from above one corner */
  function home() { const { T, cam, ct } = V, b = V.box, c = b.getCenter(new T.Vector3()), dir = (mode === 'surf' ? new T.Vector3(0.75, 0.32, 0.62) : new T.Vector3(0.55, 0.3, 0.8)).normalize(), f = Math.tan(cam.fov * D2R / 2), q = new T.Vector3(); let k = 0; cam.position.copy(c).add(dir); cam.lookAt(c); cam.updateMatrixWorld(); const iv = new T.Quaternion().copy(cam.quaternion).invert();
    for (let i = 0; i < 8; i++) { q.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c).applyQuaternion(iv); k = Math.max(k, Math.abs(q.y) / f + q.z, Math.abs(q.x) / (f * cam.aspect) + q.z); } cam.position.copy(c).addScaledVector(dir, k * 1.04); ct.target.copy(c); ct.update(); paint(); }
  function draw() {
    const r = A.res; if (!r || r.issues.length) { msg(r ? 'Nothing is drawn until the inputs are right: ' + r.issues[0] : 'The design could not be worked: ' + A.resErr); if (V) { V.rn.dispose(); V = null; } last = null; return; }
    load().then(() => { if (!V) { try { init(); } catch (e) { V = null; msg('The 3D view could not start in this browser: ' + e.message); return; } build(A.res); last = A.res; note(); size(); home(); return; } if (r !== last) { last = r; build(r); note(); } size(); }, e => msg('The 3D view needs the internet the first time: ' + e.message + '.'));
  }
  const tab = () => A.outTab({ id: 'v3d', label: '3D view', show: draw, build: p => {
    el = p; p.innerHTML = `<div class="sec"><div class="secHead" style="cursor:default"><span>3D view</span></div><div class="secBody"><div class="v3bar"><label for="v3M">Show</label><select id="v3M"><option value="col">The column</option><option value="surf">The strength surface</option></select><button type="button" data-v="home">Reset the view</button><span id="v3S">${[['conc', 'Concrete'], ['cage', 'Bars and ties']].map(([k, t]) => `<label><input type="checkbox" data-s="${k}" checked> ${t}</label>`).join(' ')}</span></div><div id="v3Host"><p class="note" style="padding:10px">Loading the 3D view…</p></div><p class="note" id="v3N"></p></div></div>`;
    note = () => { p.querySelector('#v3S').hidden = mode === 'surf'; p.querySelector('#v3N').innerHTML = 'Drag to turn, scroll to zoom, right-drag to move. ' + (mode === 'surf' ? 'Blue: the design strength, with the strength factors. Inside it a load is safe. Orange: the factored loads with their design moments. Red: loads outside. P and the moments have different scales.' + (V && V.mm ? ` The widest part of the surface is at ${V.mm} kip-ft.` : '') : 'The bars and ties have their true diameters, bends and hooks' + (A.res && A.res.P.join.coat ? ', and the epoxy-coated bars are green' : '') + '. The blocks at the ends stand for the members above and below, only as large as the ends of the bars need. <a href="#" data-go="out|dwg">How the bars are drawn</a>.'); }; note();
    p.addEventListener('click', e => { if (e.target.closest('[data-v]') && V) home(); }); p.addEventListener('change', e => { if (e.target.id === 'v3M') { mode = e.target.value; if (V) { build(A.res); home(); } note(); return; } const k = e.target.dataset.s; if (!k) return; show[k] = e.target.checked; if (V) { build(A.res); paint(); } });
  } });
  window.CCView3d = { tab, get V() { return V; } };
})();
