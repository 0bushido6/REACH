/* REACH 3D graph. One engine for the site's map and the Obsidian plugin: a plain script that defines createGraph3D.
   Needs REACH_THREE (assets/vendor/three/three.iife.js). Offline; it only draws what it is given.
   createGraph3D(THREE, host, { onPick(id, event), onOpen(id), reduced }) */

function createGraph3D(T, host, cb) {
  "use strict";
  const STATUS = { verified: "#7fc8a0", draft: "#d9a441", disputed: "#e0735b" };
  const KEY = "reach.g3";
  const O = { frame: true, glow: true, size: true, flow: true, hover: true, labels: true, stars: false, spin: false, still: false, arrange: "free" };
  try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* defaults */ }
  const mq = matchMedia("(prefers-reduced-motion: reduce)"), still = () => O.still || mq.matches;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) { /* not kept */ } };
  const doc = host.ownerDocument, win = doc.defaultView;
  const el = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

  if (!doc.getElementById("g3-css")) {
    const st = el("style"); st.id = "g3-css"; st.textContent = `
.g3 { position: relative; overflow: hidden; background: radial-gradient(ellipse 70% 75% at 50% 46%, #0f1a27 0, #080e15 52%, #040609 100%); touch-action: none; outline: none; }
.g3::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, .55) 100%); }
.g3 canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; } .g3 canvas.g3-lab { pointer-events: none; z-index: 1; }
.g3-bar { position: absolute; left: 14px; bottom: 14px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; max-width: calc(100% - 28px); z-index: 2; font: 600 14px Rajdhani, "Segoe UI", sans-serif; color: #cfe3f2; }
.g3-bar button, .g3-bar select { background: rgba(9, 15, 22, .72); color: #cfe3f2; border: 1px solid rgba(143, 211, 255, .2); border-radius: 2px; padding: 5px 11px; font: inherit; letter-spacing: inherit; text-transform: inherit; height: auto; box-shadow: none; cursor: pointer; backdrop-filter: blur(4px); }
.g3-bar button:hover, .g3-bar select:hover { border-color: rgba(255, 179, 71, .6); color: #fff; } .g3-bar button.on { border-color: #ffb347; color: #ffb347; }
.g3-menu { position: absolute; left: 0; bottom: calc(100% + 8px); background: rgba(9, 15, 22, .94); border: 1px solid rgba(143, 211, 255, .2); padding: 10px 14px; display: grid; gap: 7px; width: 280px; font-size: 14px; } .g3-menu[hidden], .g3-time[hidden], .g3-cap[hidden] { display: none; } .g3-menu label { display: flex; gap: 8px; align-items: center; }
.g3-time { display: flex; gap: 8px; align-items: center; background: rgba(9, 15, 22, .8); border: 1px solid rgba(143, 211, 255, .2); padding: 4px 10px; } .g3-time input { width: 220px; }
.g3-cap { position: absolute; top: 46px; left: 50%; transform: translateX(-50%); max-width: 70%; background: rgba(6, 10, 15, .82); border: 1px solid rgba(255, 179, 71, .35); padding: 7px 18px; color: #ffe2b8; font: 600 16px Rajdhani, "Segoe UI", sans-serif; text-align: center; z-index: 2; pointer-events: none; }`;
    doc.head.appendChild(st);
  }
  host.classList.add("g3"); host.tabIndex = 0;
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });   // throws without WebGL: the caller says so
  const lab = el("canvas", "g3-lab"), cx = lab.getContext("2d"), cap = el("div", "g3-cap"); cap.hidden = true;
  host.append(R.domElement, lab, cap);
  const hex = c => new T.Color(c).convertLinearToSRGB();   // our shaders write display colors directly
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(52, 1, 1, 20000);

  // ---------------------------------------------------------------- data
  let N = [], E = [], idx = new Map(), adj = [], alpha = 0, W = 1, H = 1, dpr = 1, dead = false;
  const pos = new Map();
  let focus = null, focusE = null, sel = new Set(), lock = false, hover = -1, route = null, until = null, tour = null, lapse = null, dates = [], layers = [];
  const V = () => new T.Vector3();

  const PV = `attribute vec3 color; attribute float size; attribute float alpha; attribute vec3 halo; attribute float pulse; uniform float px; uniform float time; uniform vec2 fade; varying vec3 vC; varying vec3 vH; varying float vA; varying float vP;
    void main() { vC = color; vH = halo; vP = pulse * (0.5 + 0.5 * sin(time * 4.0)); vec4 m = modelViewMatrix * vec4(position, 1.0); vA = alpha * mix(1.0, 0.28, clamp((-m.z - fade.x) / max(1.0, fade.y - fade.x), 0.0, 1.0)); gl_Position = projectionMatrix * m; gl_PointSize = clamp(size * px * (SCALE + vP * 0.6) / -m.z, 1.0, 400.0); }`;
  const mk = (fs, scale, add) => new T.ShaderMaterial({ uniforms: { px: { value: 1 }, time: { value: 0 }, fade: { value: [0, 1] } }, vertexShader: PV.replace("SCALE", scale), fragmentShader: fs, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const coreM = mk(`varying vec3 vC; varying float vA; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); if (r > 1.0 || vA < 0.02) discard; float hot = exp(-r * r * 7.0); vec3 c = mix(vC, vec3(1.0), hot * 0.6); gl_FragColor = vec4(c, vA * smoothstep(1.0, 0.7, r) * (0.35 + 0.5 * hot)); }`, "1.0", true);
  const haloM = mk(`varying vec3 vH; varying float vA; varying float vP; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); if (r > 1.0 || vA < 0.02) discard; float g = exp(-r * r * 7.0) * 0.2; float ring = smoothstep(0.03, 0.0, abs(r - 0.46)) * 0.32; gl_FragColor = vec4(vH, vA * (g + ring) * (1.0 + vP)); }`, "2.7", true);
  const FV = `uniform vec2 fade; float depthFade(vec4 m) { return mix(1.0, 0.22, clamp((-m.z - fade.x) / max(1.0, fade.y - fade.x), 0.0, 1.0)); }`;
  const lineM = new T.ShaderMaterial({ uniforms: { fade: { value: [0, 1] } }, vertexShader: FV + ` attribute vec3 color; attribute float alpha; varying vec3 vC; varying float vA; void main() { vC = color; vec4 m = modelViewMatrix * vec4(position, 1.0); vA = alpha * depthFade(m); gl_Position = projectionMatrix * m; }`, fragmentShader: `varying vec3 vC; varying float vA; void main() { if (vA < 0.004) discard; gl_FragColor = vec4(vC, vA); }`, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const flowM = new T.ShaderMaterial({ uniforms: { px: { value: 1 }, fade: { value: [0, 1] }, dot: { value: 3.0 } }, vertexShader: FV + ` attribute vec3 color; attribute float alpha; uniform float px; uniform float dot; varying vec3 vC; varying float vA; void main() { vC = color; vec4 m = modelViewMatrix * vec4(position, 1.0); vA = alpha * depthFade(m); gl_Position = projectionMatrix * m; gl_PointSize = clamp(dot * px / -m.z, 1.0, 10.0); }`, fragmentShader: `varying vec3 vC; varying float vA; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); if (r > 1.0 || vA < 0.01) discard; gl_FragColor = vec4(vC, vA * exp(-r * r * 4.0)); }`, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const glowM = new T.ShaderMaterial({ uniforms: { px: { value: 1 }, size: { value: 100 }, tint: { value: [1, .7, .28] }, a: { value: .22 } }, vertexShader: `uniform float px; uniform float size; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = min(size * px / -m.z, 2048.0); }`, fragmentShader: `uniform vec3 tint; uniform float a; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); if (r > 1.0) discard; gl_FragColor = vec4(tint, a * exp(-r * r * 5.0)); }`, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  let gN = null, gE = null, gF = null, core, halo, lines, flow, flowE = [], tubes = [], stars = null;
  const attr = (g, name, n, k) => { const a = new T.BufferAttribute(new Float32Array(n * k), k); a.usage = 35048; g.setAttribute(name, a); return a; };

  function clearScene() { [core, halo, lines, flow].forEach(o => o && scene.remove(o)); [gN, gE, gF].forEach(g => g && g.dispose()); clearRoute(); }
  function clearRoute() { tubes.forEach(t => { scene.remove(t); t.geometry.dispose(); t.material.dispose(); }); tubes = []; }

  function data(nodes, edges) {
    clearScene();
    idx = new Map(nodes.map((n, i) => [n.id, i]));
    E = edges.map((e, i) => ({ ...e, i, a: idx.get(e.s), b: idx.get(e.t) })).filter(e => e.a != null && e.b != null && e.a !== e.b);
    const had = pos.size;
    let fresh = 0;
    N = nodes.map((n, i) => {
      let p = pos.get(n.id);
      if (!p) { fresh++; const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = 180 * Math.cbrt(Math.random()), s = Math.sqrt(1 - u * u); p = { x: r * s * Math.cos(a), y: r * u, z: r * s * Math.sin(a), vx: 0, vy: 0, vz: 0 }; pos.set(n.id, p); }
      return { ...n, i, p, deg: 0, c: hex(n.color || "#8fd3ff"), h: hex(STATUS[n.status] || "#4f86c6") };
    });
    adj = N.map(() => []);
    E.forEach(e => { N[e.a].deg++; N[e.b].deg++; adj[e.a].push({ to: e.b, e }); adj[e.b].push({ to: e.a, e }); e.c = hex(e.color || "#5b7a99").lerp(hex(e.typed ? "#8fd3ff" : "#4f86c6"), e.typed ? .35 : .6); });
    dates = [...new Set(N.map(n => n.date).filter(Boolean))].sort();
    slider.max = Math.max(0, dates.length - 1);
    gN = new T.BufferGeometry(); [["position", 3], ["color", 3], ["halo", 3], ["size", 1], ["alpha", 1], ["pulse", 1]].forEach(([k, n]) => attr(gN, k, N.length, n));
    core = new T.Points(gN, coreM); halo = new T.Points(gN, haloM);
    gE = new T.BufferGeometry(); [["position", 3], ["color", 3], ["alpha", 1]].forEach(([k, n]) => attr(gE, k, E.length * 2, n)); lines = new T.LineSegments(gE, lineM);
    flowE = []; const typed = E.filter(e => e.typed), per = typed.length > 1500 ? 1 : 2; typed.forEach(e => { for (let k = 0; k < per; k++) flowE.push({ e, o: Math.random() }); });
    gF = new T.BufferGeometry(); [["position", 3], ["color", 3], ["alpha", 1]].forEach(([k, n]) => attr(gF, k, flowE.length, n)); flow = new T.Points(gF, flowM);
    [core, halo, lines, flow].forEach(o => { o.frustumCulled = false; scene.add(o); }); halo.renderOrder = 1; lines.renderOrder = -1;
    focus = focusE = route = null; sel = new Set(); hover = -1;
    layersFor(); paint();
    if (fresh > N.length / 2 || !had) { for (let s = 0; s < (N.length > 900 ? 40 : 90); s++) step(1 - s / 160); alpha = .5; fit(); snap(); } else alpha = fresh ? .5 : .15;
  }

  // ---------------------------------------------------------------- layout
  function layersFor() {
    layers = [];
    if (O.arrange === "free") return;
    const of = n => O.arrange === "course" ? (n.courses && n.courses[0]) || "No course" : O.arrange === "status" ? n.status || "none" : n.typeName || n.type || "page";
    const names = [...new Set(N.map(of))].sort(), gap = Math.max(70, Math.min(140, 560 / Math.max(1, names.length - 1)));
    layers = names.map((name, k) => ({ name, y: ((names.length - 1) / 2 - k) * gap }));
    const y = new Map(layers.map(l => [l.name, l.y])); N.forEach(n => { n.ly = y.get(of(n)); });
  }
  function step(a) {
    const n = N.length, F = new Float32Array(n * 3), flat = O.arrange !== "free", BOUND = 34 * Math.cbrt(Math.max(1, n)) + 70;
    for (let i = 0; i < n; i++) {
      const p = N[i].p;
      for (let j = i + 1; j < n; j++) {
        const q = N[j].p; let dx = p.x - q.x, dy = flat ? (p.y - q.y) * .3 : p.y - q.y, dz = p.z - q.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 48000) continue; if (d2 < 1) { dx = Math.random() - .5; dz = Math.random() - .5; d2 = 1; }
        const f = (flat ? 1100 : 800) / (d2 * Math.sqrt(d2));
        F[i * 3] += dx * f; F[i * 3 + 1] += dy * f; F[i * 3 + 2] += dz * f; F[j * 3] -= dx * f; F[j * 3 + 1] -= dy * f; F[j * 3 + 2] -= dz * f;
      }
    }
    for (const e of E) {
      const p = N[e.a].p, q = N[e.b].p, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const f = (d - (e.typed ? 42 : 80)) * (e.typed ? .045 : .012) / d, g = flat ? 0 : 1;
      F[e.a * 3] += dx * f; F[e.a * 3 + 1] += dy * f * g; F[e.a * 3 + 2] += dz * f; F[e.b * 3] -= dx * f; F[e.b * 3 + 1] -= dy * f * g; F[e.b * 3 + 2] -= dz * f;
    }
    for (let i = 0; i < n; i++) {
      const p = N[i].p; F[i * 3] -= p.x * .012; F[i * 3 + 2] -= p.z * .012; F[i * 3 + 1] += flat ? (N[i].ly - p.y) * .22 : -p.y * .015;
      if (!flat) { const d = Math.hypot(p.x, p.y, p.z); if (d > BOUND) { const k = (d - BOUND) / d * .08; F[i * 3] -= p.x * k; F[i * 3 + 1] -= p.y * k; F[i * 3 + 2] -= p.z * k; } }
      p.vx = (p.vx + F[i * 3] * a) * .6; p.vy = (p.vy + F[i * 3 + 1] * a) * .6; p.vz = (p.vz + F[i * 3 + 2] * a) * .6;
      const v = Math.hypot(p.vx, p.vy, p.vz), k = v > 14 ? 14 / v : 1; p.x += p.vx * k; p.y += p.vy * k; p.z += p.vz * k;
    }
  }

  // ---------------------------------------------------------------- what shows, and how brightly
  const hidden = n => until && n.date && n.date > until;
  const rad = n => O.size ? 2.2 + Math.sqrt(n.deg) * 1.05 : 3.4;
  function paint() {
    if (!gN) return;
    const near = hover >= 0 && O.hover ? new Set([hover, ...adj[hover].map(x => x.to)]) : null;
    const A = gN.attributes, foc = route ? new Set(route.nodes) : focus;
    N.forEach((n, i) => {
      const on = foc ? foc.has(n.id) : true, lit = near ? near.has(i) : true, newest = until && n.date === until;
      let a = hidden(n) ? 0 : on ? 1 : lock ? 0 : .12; if (near && !lit) a *= .3; if (near && lit && !hidden(n)) a = Math.max(a, .9);
      n.a = a;
      A.color.setXYZ(i, n.c.r, n.c.g, n.c.b);
      const h = sel.has(n.id) || newest ? new T.Color("#ffffff") : n.h, k = O.glow || sel.has(n.id) || newest ? 1 : 0; A.halo.setXYZ(i, h.r * k, h.g * k, h.b * k);
      A.size.setX(i, rad(n) * (sel.has(n.id) ? 1.35 : 1) * (newest ? 1.5 : 1)); A.alpha.setX(i, a); A.pulse.setX(i, !still() && (n.status === "disputed" && O.glow || sel.has(n.id)) ? 1 : 0);
    });
    const L = gE.attributes;
    E.forEach((e, k) => {
      let a = hidden(N[e.a]) || hidden(N[e.b]) ? 0 : e.typed ? .26 : .06;
      const inRoute = route && route.edges.has(e.i), on = route ? inRoute : focusE ? focusE.has(e.i) : true;
      if (a) { if (!on) a *= lock ? 0 : .12; else if (route || focusE) a = .9; if (near) a = e.a === hover || e.b === hover ? .95 : a * .3; }
      e.al = a; for (const j of [k * 2, k * 2 + 1]) { L.color.setXYZ(j, e.c.r, e.c.g, e.c.b); L.alpha.setX(j, a); }
    });
    const C = gF.attributes; flowE.forEach((f, k) => { const b = f.e.c; C.color.setXYZ(k, b.r * .4 + .6, b.g * .4 + .55, b.b * .4 + .45); C.alpha.setX(k, O.flow && !still() ? Math.min(1, f.e.al * 2.2) : 0); });
    ["color", "halo", "size", "alpha", "pulse"].forEach(k => { A[k].needsUpdate = true; }); ["color", "alpha"].forEach(k => { L[k].needsUpdate = true; C[k].needsUpdate = true; });
  }
  function place() {
    const P = gN.attributes.position.array, L = gE.attributes.position.array;
    N.forEach((n, i) => { P[i * 3] = n.p.x; P[i * 3 + 1] = n.p.y; P[i * 3 + 2] = n.p.z; });
    E.forEach((e, k) => { const p = N[e.a].p, q = N[e.b].p; L[k * 6] = p.x; L[k * 6 + 1] = p.y; L[k * 6 + 2] = p.z; L[k * 6 + 3] = q.x; L[k * 6 + 4] = q.y; L[k * 6 + 5] = q.z; });
    gN.attributes.position.needsUpdate = gE.attributes.position.needsUpdate = true;
  }
  function drawFlow(t) {
    if (!O.flow || still() || !flowE.length) { flow.visible = false; return; } flow.visible = true;
    const P = gF.attributes.position.array;
    flowE.forEach((f, k) => { const p = N[f.e.a].p, q = N[f.e.b].p, u = (t * .22 + f.o) % 1; P[k * 3] = p.x + (q.x - p.x) * u; P[k * 3 + 1] = p.y + (q.y - p.y) * u; P[k * 3 + 2] = p.z + (q.z - p.z) * u; });
    gF.attributes.position.needsUpdate = true;
  }
  function drawRoute() {
    clearRoute(); if (!route) return;
    E.filter(e => route.edges.has(e.i)).forEach(e => {
      const p = N[e.a].p, q = N[e.b].p; if (Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < .01) return;
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(p.x, p.y, p.z), new T.Vector3(q.x, q.y, q.z)]), 1, 1.3, 8), new T.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false }));
      tubes.push(m); scene.add(m);
    });
  }

  // ---------------------------------------------------------------- the globe around the graph (drawn at radius 1, then scaled)
  const ICE = hex("#8fd3ff"), AMB = hex("#ffb347"), STEEL = hex("#4f86c6");
  function lineSet(add) {
    const pos = [], col = [], al = [], seg = (a, b, c, x) => { pos.push(...a, ...b); col.push(c.r, c.g, c.b, c.r, c.g, c.b); al.push(x, x); };
    add(seg); const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3)); g.setAttribute("alpha", new T.BufferAttribute(new Float32Array(al), 1));
    const o = new T.LineSegments(g, lineM); o.frustumCulled = false; return o;
  }
  const circle = (seg, f, c, x, from = 0, to = 360, n = 160) => { let last = null; for (let k = 0; k <= n; k++) { const t = (from + (to - from) * k / n) * Math.PI / 180, q = f(Math.cos(t), Math.sin(t)); if (last) seg(last, q, c, x); last = q; } };
  const globe = lineSet(seg => {
    circle(seg, (c, s) => [c, 0, s], AMB, .5);                                           // equator
    for (let d = 0; d < 360; d += 5) { const t = d * Math.PI / 180, l = d % 30 ? 1.035 : 1.08; seg([Math.cos(t), 0, Math.sin(t)], [Math.cos(t) * l, 0, Math.sin(t) * l], AMB, d % 30 ? .3 : .6); }
    [-60, -30, 30, 60].forEach(lat => { const y = Math.sin(lat * Math.PI / 180), r = Math.cos(lat * Math.PI / 180); circle(seg, (c, s) => [c * r, y, s * r], STEEL, .09); });
    for (let m = 0; m < 180; m += 30) { const t = m * Math.PI / 180; circle(seg, (c, s) => [c * Math.cos(t), s, c * Math.sin(t)], STEEL, m ? .07 : .14); }
    circle(seg, (c, s) => [c * .32, 0, s * .32], AMB, .22);
  });
  const orbits = lineSet(seg => {
    circle(seg, (c, s) => [c * 1.16, s * 1.16 * Math.sin(.42), s * 1.16 * Math.cos(.42)], ICE, .3);
    circle(seg, (c, s) => [c * 1.26 * Math.cos(-.62), c * 1.26 * Math.sin(-.62), s * 1.26], AMB, .22);
    circle(seg, (c, s) => [c * 1.26 * Math.cos(-.62), c * 1.26 * Math.sin(-.62), s * 1.26], AMB, .5, 0, 50, 30);
  });
  const scan = lineSet(seg => { circle(seg, (c, s) => [c * 1.005, 0, s * 1.005], hex("#ffe2b8"), .95, 0, 28, 30); for (let k = 0; k < 6; k++) circle(seg, (c, s) => [c * (1.005 + k * .006), 0, s * (1.005 + k * .006)], AMB, .5 - k * .07, 0, 28 - k * 3, 20); });
  const dust = (() => { const n = 700, g = new T.BufferGeometry(), p = attr(g, "position", n, 3), c = attr(g, "color", n, 3), a = attr(g, "alpha", n, 1);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, s = Math.sqrt(1 - u * u), r = Math.cbrt(Math.random()) * 1.15; p.setXYZ(i, r * s * Math.cos(t), r * u, r * s * Math.sin(t)); const k = Math.random() < .55 ? AMB : ICE; c.setXYZ(i, k.r, k.g, k.b); a.setX(i, .12 + Math.random() * .3); }
    const o = new T.Points(g, flowM); o.frustumCulled = false; return o; })();
  const coreGlow = (() => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3)); const o = new T.Points(g, glowM); o.frustumCulled = false; return o; })();
  const FRAME = [globe, orbits, scan, dust, coreGlow];
  FRAME.forEach(o => { o.renderOrder = -2; scene.add(o); });
  let G = 200;   // the globe's radius, following the graph
  function frameStep(t) {
    const on = O.frame && O.arrange === "free" && N.length > 0; FRAME.forEach(o => { o.visible = on; }); if (!on) return;
    const d = N.filter(n => n.a > .02).map(n => Math.hypot(n.p.x, n.p.y, n.p.z)).sort((a, b) => a - b), want = d.length ? Math.max(80, d[Math.floor((d.length - 1) * .96)] * 1.06) : 200;
    G += (want - G) * .05; [globe, orbits, scan, dust].forEach(o => o.scale.setScalar(G)); glowM.uniforms.size.value = G * 1.3;
    if (still()) return;
    globe.rotation.y = t * .03; orbits.rotation.y = -t * .05; orbits.rotation.x = Math.sin(t * .1) * .08; scan.rotation.y = -t * .6; dust.rotation.y = t * .015;
  }

  // ---------------------------------------------------------------- camera
  const C = { th: .6, ph: 1.2, r: 700, t: V(), TH: .6, PH: 1.2, R: 700, TT: V(), follow: null };
  function snap() { C.th = C.TH; C.ph = C.PH; C.r = C.R; C.t.copy(C.TT); }
  function moveCam() {
    if (C.follow != null && N[C.follow]) { const p = N[C.follow].p; C.TT.set(p.x, p.y, p.z); }
    if (still()) snap();
    const k = .12; C.th += (C.TH - C.th) * k; C.ph += (C.PH - C.ph) * k; C.r += (C.R - C.r) * k; C.t.lerp(C.TT, k);
    const s = Math.sin(C.ph); cam.position.set(C.t.x + C.r * s * Math.sin(C.th), C.t.y + C.r * Math.cos(C.ph), C.t.z + C.r * s * Math.cos(C.th)); cam.lookAt(C.t); cam.updateMatrixWorld();
  }
  function fit(ids) {
    const L = (ids ? ids.map(i => N[idx.get(i)]).filter(Boolean) : N.filter(n => !hidden(n))); if (!L.length) return;
    const m = V(); L.forEach(n => m.add(new T.Vector3(n.p.x, n.p.y, n.p.z))); m.divideScalar(L.length);
    const d = L.map(n => Math.hypot(n.p.x - m.x, n.p.y - m.y, n.p.z - m.z)).sort((a, b) => a - b), r = Math.max(50, ids ? d[d.length - 1] : d[Math.floor((d.length - 1) * .97)]);
    const r2 = !ids && O.frame && O.arrange === "free" ? Math.max(r, G * 1.3) : r;
    C.follow = null; C.TT.copy(ids ? m : O.frame && O.arrange === "free" ? V() : m); C.R = r2 / Math.sin(cam.fov * Math.PI / 360) / Math.min(1, W / H) * 1.02;
  }
  function fly(id) { const i = idx.get(id); if (i == null) return; C.follow = i; C.R = Math.max(110, Math.min(C.R, 190)); }

  // ---------------------------------------------------------------- pointer and keys
  const v3 = V();
  const proj = n => { v3.set(n.p.x, n.p.y, n.p.z); const d = v3.distanceTo(cam.position); v3.project(cam); return v3.z > 1 ? null : { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, d, r: rad(n) * px() / d / 2 }; };
  const px = () => H / (2 * Math.tan(cam.fov * Math.PI / 360)) * 2;
  function at(x, y) { let best = -1, bd = 1e9; N.forEach((n, i) => { if (n.a < .05) return; const q = proj(n); if (!q) return; const d = Math.hypot(q.x - x, q.y - y); if (d < Math.max(7, q.r + 3) && q.d < bd) { bd = q.d; best = i; } }); return best; }
  const pt = e => { const b = R.domElement.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let drag = null, moved = false, last = 0, lastId = null;
  const touch = () => { stopTour(); };
  const ev = {
    pointerdown(e) { if (e.target !== R.domElement) return; host.focus({ preventScroll: true }); drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.ctrlKey }; moved = false; R.domElement.setPointerCapture(e.pointerId); },
    pointermove(e) {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return; moved = true; touch();
        drag.x = e.clientX; drag.y = e.clientY;
        if (drag.pan) { C.follow = null; const k = C.r / H * 1.1, rt = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); C.TT.addScaledVector(rt, -dx * k).addScaledVector(up, dy * k); }
        else { C.TH -= dx * .006; C.PH = Math.max(.08, Math.min(3.06, C.PH - dy * .006)); } return;
      }
      if (e.target !== R.domElement) return;
      const h = at(...pt(e)); R.domElement.style.cursor = h >= 0 ? "pointer" : "grab"; if (h !== hover) { hover = h; paint(); }
    },
    pointerup(e) {
      if (!drag) return; drag = null; if (moved) return;
      const i = at(...pt(e)), id = i >= 0 ? N[i].id : null, now = Date.now(); touch();
      if (id && id === lastId && now - last < 350) { cb.onOpen && cb.onOpen(id); return; } last = now; lastId = id;
      cb.onPick && cb.onPick(id, e);
    },
    pointercancel() { drag = null; },
    pointerleave() { if (hover >= 0) { hover = -1; paint(); } },
    contextmenu(e) { if (e.target === R.domElement) e.preventDefault(); },
    keydown(e) {
      if (e.target !== host) return;
      const k = { ArrowLeft: () => C.TH -= .15, ArrowRight: () => C.TH += .15, ArrowUp: () => C.PH = Math.max(.08, C.PH - .12), ArrowDown: () => C.PH = Math.min(3.06, C.PH + .12), "+": () => C.R *= .85, "=": () => C.R *= .85, "-": () => C.R *= 1.18, f: () => fit() }[e.key];
      if (k) { touch(); k(); e.preventDefault(); e.stopPropagation(); }
    }
  };
  Object.entries(ev).forEach(([k, f]) => host.addEventListener(k, f));
  const wheel = e => { if (e.target !== R.domElement) return; e.preventDefault(); touch(); C.R = Math.max(40, Math.min(6000, C.R * Math.exp(e.deltaY * .001))); };
  host.addEventListener("wheel", wheel, { passive: false });

  // ---------------------------------------------------------------- control bar
  const bar = el("div", "g3-bar"), menu = el("div", "g3-menu"); menu.hidden = true;
  const btn = (t, title, f) => { const b = el("button"); b.type = "button"; b.textContent = t; b.title = title; b.addEventListener("click", f); bar.append(b); return b; };
  btn("Fit", "Fit the whole graph in view (F)", () => { touch(); fit(); });
  const arr = el("select"); arr.title = "Arrange the graph in layers"; arr.innerHTML = [["free", "Free layout"], ["type", "Layers by type"], ["course", "Layers by course"], ["status", "Layers by status"]].map(x => `<option value="${x[0]}">${x[1]}</option>`).join(""); arr.value = O.arrange;
  arr.addEventListener("change", () => { O.arrange = arr.value; save(); layersFor(); alpha = 1; refit = 120; }); bar.append(arr);
  const bL = btn("Time-lapse", "Watch the wiki grow by the date each page was created", () => lapse || until ? endLapse() : startLapse());
  const bT = btn("Tour", "Fly to the most connected pages, one by one", () => tour ? stopTour() : startTour());
  const bV = btn("Visuals", "What the graph shows", () => { menu.hidden = !menu.hidden; bV.classList.toggle("on", !menu.hidden); });
  [["frame", "Globe, orbits and dust"], ["glow", "Status rings (disputed pulses)"], ["size", "Size by connections"], ["flow", "Particles along relationships"], ["hover", "Light up neighbors"], ["labels", "Labels"], ["stars", "Star field"], ["spin", "Turn slowly"], ["still", "Reduce motion"]].forEach(([k, t]) => {
    const l = el("label"), c = el("input"); c.type = "checkbox"; c.checked = O[k]; l.append(c, doc.createTextNode(t)); menu.append(l);
    c.addEventListener("change", () => { O[k] = c.checked; save(); if (k === "stars") starField(); paint(); });
  });
  bar.append(menu);
  const tbox = el("div", "g3-time"), slider = el("input"), tl = el("span"); slider.type = "range"; slider.min = 0; slider.setAttribute("aria-label", "Date"); tbox.append(slider, tl); tbox.hidden = true; bar.append(tbox);
  slider.addEventListener("input", () => { clearInterval(lapse); lapse = null; goDate(+slider.value); });
  host.append(bar);
  let refit = 0;
  function goDate(k) { until = dates[k] || null; slider.value = k; tl.textContent = until ? `${until} · ${N.filter(n => !hidden(n)).length} pages` : ""; paint(); }
  function startLapse() { if (dates.length < 2) return; stopTour(); cb.onPick && cb.onPick(null); C.follow = null; fit(); tbox.hidden = false; bL.classList.add("on"); let k = 0; goDate(0); const ms = Math.max(120, Math.min(900, 18000 / dates.length)); lapse = setInterval(() => { if (++k >= dates.length) { clearInterval(lapse); lapse = null; return; } goDate(k); }, ms); }
  function endLapse() { clearInterval(lapse); lapse = null; until = null; tbox.hidden = true; bL.classList.remove("on"); paint(); }
  function startTour() {
    const top = N.filter(n => !hidden(n)).sort((a, b) => b.deg - a.deg).slice(0, 10); if (!top.length) return; endLapse(); cb.onPick && cb.onPick(null); bT.classList.add("on"); let k = 0;
    const go = () => { if (k >= top.length) { stopTour(); fit(); return; } const n = top[k++]; cap.hidden = false; cap.textContent = `${k} of ${top.length}: ${n.title} · ${n.deg} connections`; hover = n.i; paint(); fly(n.id); C.TH += still() ? 0 : .7; };
    tour = setInterval(go, 4200); go();
  }
  function stopTour() { if (!tour) return; clearInterval(tour); tour = null; cap.hidden = true; hover = -1; C.follow = null; bT.classList.remove("on"); paint(); }
  function starField() {
    if (stars) { scene.remove(stars); stars.geometry.dispose(); stars = null; } if (!O.stars) return;
    const n = 1500, g = new T.BufferGeometry(), p = attr(g, "position", n, 3), c = attr(g, "color", n, 3), a = attr(g, "alpha", n, 1);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, s = Math.sqrt(1 - u * u), r = 2500 + Math.random() * 3000; p.setXYZ(i, r * s * Math.cos(t), r * u, r * s * Math.sin(t)); c.setXYZ(i, .75, .86, 1); a.setX(i, .15 + Math.random() * .5); }
    stars = new T.Points(g, flowM); stars.renderOrder = -3; stars.frustumCulled = false; scene.add(stars);
  }

  // ---------------------------------------------------------------- drawing
  function size() { const b = host.getBoundingClientRect(); W = Math.max(1, b.width); H = Math.max(1, b.height); dpr = Math.min(2, win.devicePixelRatio || 1); R.setPixelRatio(dpr); R.setSize(W, H, false); lab.width = W * dpr; lab.height = H * dpr; cam.aspect = W / H; cam.updateProjectionMatrix(); coreM.uniforms.px.value = haloM.uniforms.px.value = flowM.uniforms.px.value = glowM.uniforms.px.value = px() * dpr; }
  const ro = new win.ResizeObserver(size); ro.observe(host);
  function labels() {
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); cx.textAlign = "center"; cx.lineWidth = 3; cx.lineJoin = "round";
    if (layers.length) { cx.font = "700 15px Rajdhani, sans-serif"; cx.textAlign = "left"; layers.forEach(l => { v3.set(0, l.y, 0).project(cam); if (v3.z < 1) { const y = (1 - v3.y) / 2 * H; cx.fillStyle = "rgba(217,164,65,.95)"; cx.strokeStyle = "rgba(6,9,13,.9)"; cx.strokeText(l.name, 18, y); cx.fillText(l.name, 18, y); } }); cx.textAlign = "center"; }
    if (!O.labels) return;
    const strong = new Set(sel); if (route) route.nodes.forEach(x => strong.add(x)); if (hover >= 0) { strong.add(N[hover].id); }
    const nb = hover >= 0 && O.hover ? new Set(adj[hover].map(x => x.to)) : null, foc = !route && focus;
    const list = N.map(n => { if (n.a < .3) return null; const s = strong.has(n.id), near = nb && nb.has(n.i) || foc && foc.has(n.id); if (!s && !near && n.deg < (C.r > 500 ? 9 : 6) && C.r > 330) return null; const q = proj(n); return q && q.x > -50 && q.x < W + 50 && q.y > 0 && q.y < H ? { n, q, w: (s ? 1e6 : near ? 1e4 : 0) + q.r * 10 + n.deg } : null; }).filter(Boolean).sort((a, b) => b.w - a.w);
    const used = []; let k = 0; if ("letterSpacing" in cx) cx.letterSpacing = "0px"; cx.textAlign = "left";
    for (const { n, q, w } of list) {
      if (k > (focus || route || hover >= 0 ? 40 : C.r > 500 ? 14 : 28)) break; const big = w >= 1e6, t = (n.title.length > 30 ? n.title.slice(0, 29) + "…" : n.title); cx.font = `${big ? 700 : 600} ${big ? 14 : 12.5}px Rajdhani, sans-serif`;
      const tw = cx.measureText(t).width, x = q.x + q.r + 9, y = q.y - q.r - 5; if (!big && used.some(u => x < u.x + u.w + 6 && u.x < x + tw + 6 && Math.abs(u.y - y) < 13)) continue;
      used.push({ x, y, w: tw }); k++;
      cx.strokeStyle = big ? "rgba(255,179,71,.75)" : "rgba(143,211,255,.35)"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(q.x + q.r * .7, q.y - q.r * .7); cx.lineTo(x - 2, y + 3); cx.lineTo(x + tw, y + 3); cx.stroke();
      cx.fillStyle = big ? "#ffe9c9" : "rgba(207,227,242,.78)"; cx.fillText(t, x, y);
    }
    if ("letterSpacing" in cx) cx.letterSpacing = "0px";
  }
  let t0 = performance.now(), raf = 0;
  function frame(now) {
    if (dead) return; raf = win.requestAnimationFrame(frame);
    if (!host.isConnected || !host.offsetWidth || doc.hidden || !gN) return;
    const dt = Math.min(.05, (now - t0) / 1000); t0 = now;
    if (alpha > .012) { const s0 = performance.now(); do { step(alpha); alpha *= .985; } while (performance.now() - s0 < 5 && alpha > .012); if (route) drawRoute(); if (refit-- > 0 && refit % 20 === 0) fit(); }
    if (O.spin && !still() && !drag) C.TH += dt * .12;
    place(); frameStep(now / 1000); moveCam(); drawFlow(now / 1000);
    const fd = [Math.max(1, C.r - G), C.r + G]; [coreM, haloM, lineM, flowM].forEach(m => { m.uniforms.fade.value = fd; });
    haloM.uniforms.time.value = coreM.uniforms.time.value = still() ? 0 : now / 1000;
    tubes.forEach(m => { m.material.opacity = still() ? .9 : .65 + .3 * Math.sin(now / 260); });
    R.render(scene, cam); labels();
  }
  size(); starField(); raf = win.requestAnimationFrame(frame);

  // shortest chain between two pages, through what is drawn
  function between(a, b) {
    const s = idx.get(a), g = idx.get(b); if (s == null || g == null) return null;
    const prev = new Map([[s, null]]), q = [s];
    for (let h = 0; h < q.length && !prev.has(g); h++) for (const { to, e } of adj[q[h]]) if (!prev.has(to)) { prev.set(to, { from: q[h], e }); q.push(to); }
    if (!prev.has(g)) return null;
    const nodes = [N[g].id], edges = []; let c = g; while (prev.get(c)) { const p = prev.get(c); edges.unshift(p.e.i); nodes.unshift(N[p.from].id); c = p.from; }
    return { nodes, edges };
  }
  return {
    screen: id => { const i = idx.get(id); return i == null ? null : proj(N[i]); },
    data, fit, fly, between, state: () => ({ nodes: N.length, edges: E.length, alpha, until, tour: !!tour, r: C.r, drawn: R.info.render.calls, flow: flowE.length, layers: layers.length }),
    neighbors: id => { const i = idx.get(id); return i == null ? [] : adj[i].map(x => ({ node: N[x.to], edge: x.e, out: x.e.a === i })); },
    // ids: pages to keep bright (null for all); edges: indexes of the edges as given to data()
    focus(ids, edges, selected, locked) { route = null; clearRoute(); focus = ids && ids.size ? ids : null; focusE = focus ? edges : null; sel = new Set(selected || []); lock = !!locked; paint(); },
    path(nodes, edges, locked) { route = nodes ? { nodes, edges: new Set(edges) } : null; lock = !!locked; sel = new Set(nodes ? [nodes[0], nodes[nodes.length - 1]] : []); drawRoute(); paint(); if (nodes) fit(nodes); },
    relayout() { pos.forEach(p => { p.x = (Math.random() - .5) * 360; p.y = (Math.random() - .5) * 360; p.z = (Math.random() - .5) * 360; }); alpha = 1; refit = 160; },
    dispose() { dead = true; win.cancelAnimationFrame(raf); clearInterval(tour); clearInterval(lapse); ro.disconnect(); Object.entries(ev).forEach(([k, f]) => host.removeEventListener(k, f)); host.removeEventListener("wheel", wheel); clearScene(); if (stars) stars.geometry.dispose(); [coreM, haloM, lineM, flowM, glowM].forEach(m => m.dispose()); FRAME.forEach(o => o.geometry.dispose()); R.dispose(); if (R.forceContextLoss) R.forceContextLoss(); host.replaceChildren(); }
  };
}
if (typeof window !== "undefined") window.createGraph3D = createGraph3D;
if (typeof module !== "undefined" && module.exports) module.exports = createGraph3D;
