/* apps/grs-ibs/ui/view3d.js — the 3D view: three.js r128 and OrbitControls (the pinned files apps/steel-bridge/index.html uses, CLAUDE.md
   §2), loaded from the CDN when the tab is first opened. Both abutments, the strip, the girders, the deck, the wing walls, the
   reinforcement layers, the approach and the cut, from the worked design. x along the bridge, y up, z across. Units ft. Display only. */
(function () {
  'use strict';
  const A = window.GRSApp, URLS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'];
  let el = null, V = null, last = null, loading = null; const show = { fill: true, geo: true, deck: true, rsf: true };
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src.split('/').pop())); document.head.appendChild(s); });
  const load = () => (window.THREE && window.THREE.OrbitControls ? Promise.resolve() : loading || (loading = add(URLS[0]).then(() => add(URLS[1])).catch(e => { loading = null; throw e; })));
  const msg = t => { el.querySelector('#v3Host').innerHTML = `<p class="note" style="padding:10px">${A.esc(t)}</p>`; };
  function init() {
    const T = window.THREE, h = el.querySelector('#v3Host'); h.innerHTML = ''; const rn = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); rn.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rn.setClearColor(0xf1f5f9); h.appendChild(rn.domElement);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(40, 2, 0.5, 5000), g = new T.Group(); sc.add(new T.HemisphereLight(0xffffff, 0x94a3b8, 0.85)); const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(-60, 120, 90); sc.add(sun); sc.add(g);
    const ct = new T.OrbitControls(cam, rn.domElement); ct.screenSpacePanning = true; V = { T, rn, sc, cam, g, ct, h }; ct.addEventListener('change', paint); if (window.ResizeObserver) new ResizeObserver(size).observe(h); size();
  }
  function size() { if (!V) return; const w = V.h.clientWidth, h = V.h.clientHeight; if (!w || !h) return; V.rn.setSize(w, h); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); paint(); }
  const paint = () => V && V.rn.render(V.sc, V.cam);
  /* a prism: the profile [[x, y]…] in the plane of the bridge, from z0 to z1, sheared by the skew */
  function prism(pts, z0, z1, col, o) {
    const { T, g } = V, s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), ge = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }); ge.translate(0, 0, z0); const k = V.tan, q = ge.attributes.position; if (k) { for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + q.getZ(i) * k); ge.computeVertexNormals(); }
    const m = new T.Mesh(ge, new T.MeshLambertMaterial({ color: col, side: T.DoubleSide, transparent: !!(o && o < 1), opacity: o || 1, depthWrite: !(o && o < 1) })); g.add(m); const e = new T.LineSegments(new T.EdgesGeometry(ge, 25), new T.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: o && o < 1 ? 0.25 : 0.55 })); g.add(e); return m;
  }
  const box = (x0, x1, y0, y1, z0, z1, c, o) => prism([[Math.min(x0, x1), y0], [Math.max(x0, x1), y0], [Math.max(x0, x1), y1], [Math.min(x0, x1), y1]], z0, z1, c, o);
  function build(r) {
    const { g } = V, P = r.P, b = P.bridge, d = P.dia, cs = Math.cos(b.skew * Math.PI / 180); V.tan = Math.tan(b.skew * Math.PI / 180); while (g.children.length) { const o = g.children.pop(); o.geometry.dispose(); o.material.dispose(); }
    const W = b.width, y0 = P.abut[0].elev, tops = [];
    [0, 1].forEach(i => {
      const B = r.ab[i], R = B.R, a = R.a, q = R.g, s = i ? 1 : -1, xc = i ? b.span : 0, v0 = -R.st.xg, fx = v0 - q.ab - q.bb - q.set, X = v => xc + s * v / cs, e = a.elev - y0, ex = (a.ext || 0) * cs, z0 = -W / 2 - ex, z1 = W / 2 + ex, bat = (a.batter || 0) / 12;
      if (show.rsf) box(X(fx - q.x), X(fx + q.Bt), e - q.D, e, z0 - q.x, z1 + q.x, 0xd97706, 0.35);
      for (let c = 0; c < q.N; c++) box(X(fx + c * bat), X(fx + c * bat + q.bb), e + c * q.hb, e + (c + 1) * q.hb, z0, z1, c % 2 ? 0xcbd5e1 : 0xb6c2d1);
      const top = e + q.H, deck = top + R.Hrb, cx = y => X(fx + q.Bt + a.cut * y); tops.push(deck);
      if (show.fill) { prism([[X(fx + q.bb + q.set), e], [X(fx + q.Bt), e], [cx(q.H), top], [X(fx + q.bb + q.set), top]], z0, z1, 0xc8a97e, 0.28); prism([[X(v0 + d.b), top], [cx(q.H), top], [cx(q.H + R.Hrb), deck], [X(v0 + d.off + d.w), deck], [X(v0 + d.off + d.w), top + d.tf / 12], [X(v0 + d.b), top + d.tf / 12]], z0, z1, 0xa8a29e, 0.3); }
      const g0 = z0 + (a.wingR > 0 ? q.bb : 0), g1 = z1 - (a.wingL > 0 ? q.bb : 0);   // the layers stop inside the wing walls
      if (show.geo) { B.sch.layers.forEach(l => box(X(fx), X(fx + q.bb + l.L), e + l.y - 0.02, e + l.y + 0.02, g0, g1, 0x15803d)); B.sch.bed.forEach(l => box(X(fx + q.bb), X(fx + q.bb + l.L), e + l.y - 0.02, e + l.y + 0.02, g0, g1, 0x2563eb)); B.sch.app.forEach(l => box(X(v0 + d.b), X(v0 + d.b + l.L), e + l.y - 0.02, e + l.y + 0.02, g0, g1, 0xa21caf)); }
      box(X(v0), X(v0 + d.b), top, top + d.tf / 12, -W / 2, W / 2, 0x94a3b8); box(X(v0 + d.off), X(v0 + d.off + d.w), top + d.tf / 12, top + d.tf / 12 + R.st.hd, -W / 2, W / 2, 0xa8b3c2);
      const t = V.tan; V.tan = 0; [[z0, a.wingR, 0], [z1 - q.bb, a.wingL, 1]].forEach(([z, L]) => { if (!(L > 0)) return; const x = X(fx) + (z + q.bb / 2) * t; box(x, x + s * L, e, deck, z, z + q.bb, 0xb6c2d1, 0.9); }); V.tan = t;
    });
    const T0 = r.ab[0], T1 = r.ab[1], e1 = T1.R.a.elev - y0 + T1.R.g.H - T0.R.g.H, yb = T0.R.g.H + (d.tf + d.pad) / 12, dp = b.depth / 12;   // the girders follow the two seats
    const slab = (z0, z1, lo, hi, col, o) => prism([[0, lo], [b.span, lo + e1], [b.span, hi + e1], [0, hi]], z0, z1, col, o);
    for (let k = 0; k < b.nG; k++) { const z = -W / 2 + b.ohL + k * b.S, w = b.bf / 24, tw = b.tw / 24, tf = b.tf / 12, c = b.type === 'steel' ? 0x7c4a2d : 0x9ca3af; slab(z - w, z + w, yb, yb + tf, c); slab(z - tw, z + tw, yb + tf, yb + dp - tf, c); slab(z - w, z + w, yb + dp - tf, yb + dp, c); }
    if (show.deck) { const s = yb + dp + b.haunch / 12; slab(-W / 2, W / 2, s, s + b.deckT / 12, 0xd6dbe1, 0.75); }
  }
  function home(k) { const b = A.P.bridge, H = A.res.ab[0].R.g.H; V.ct.target.set(k === 'ab' ? -2 : b.span / 2, H * 0.45, 0); k === 'ab' ? V.cam.position.set(H * 1.6, H * 1.3, b.width * 1.25) : V.cam.position.set(b.span * 0.12, H * 2 + b.span * 0.3, (b.span * 0.95 + H * 2.5 + b.width) * Math.max(1, 1.45 / V.cam.aspect)); V.ct.update(); paint(); }
  function draw() {
    const r = A.res; if (!r) { msg('The design could not be worked: ' + A.resErr); V = null; last = null; return; }
    load().then(() => { if (!V) { try { init(); } catch (e) { V = null; msg('The 3D view could not start in this browser: ' + e.message); return; } build(A.res); last = A.res; size(); home(''); return; } if (r !== last) { last = r; build(r); } size(); }, e => msg('The 3D view needs the internet the first time: ' + e.message + '.'));
  }
  A.outTab({ id: 'v3d', label: '3D view', show: draw, build: p => {
    el = p; p.innerHTML = `<div class="sec"><div class="secHead"><span>3D view</span></div><div class="secBody"><div class="v3bar"><button type="button" data-v="">Whole bridge</button><button type="button" data-v="ab">Abutment 1</button>${[['fill', 'Fill'], ['geo', 'Reinforcement'], ['deck', 'Deck'], ['rsf', 'RSF']].map(([k, l]) => `<label><input type="checkbox" data-s="${k}" checked> ${l}</label>`).join('')}</div><div id="v3Host"><p class="note" style="padding:10px">Loading the 3D view…</p></div><p class="note">Drag to turn, scroll to zoom, right-drag to move. Green: primary layers. Blue: bearing bed. Purple: integrated approach.</p></div></div>`;
    p.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && V) home(b.dataset.v); }); p.addEventListener('change', e => { const k = e.target.dataset.s; if (k && V) { show[k] = e.target.checked; build(A.res); paint(); } });
  } });
})();
