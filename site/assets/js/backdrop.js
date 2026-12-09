/* REACH backdrop: one quiet moving picture behind the interface, drawn in the 3D map's colors.
   About (the main page): a wireframe Earth turning slowly, with three satellites on their orbits.
   Every other page: a fine dot grid with coordinate lines, a slow ripple and a thin scan line.
   The 3D map draws its own space, so the backdrop stops there. It also stops in a hidden tab,
   and anyone whose computer asks for reduced motion gets one still frame. */
(function () {
  "use strict";
  const cv = document.getElementById("backdrop");
  if (!cv) return;
  const cx = cv.getContext("2d");
  const ICE = "143,211,255", STEEL = "79,134,198", AMB = "255,179,71";
  const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, mode = "", last = 0, t0 = performance.now(), raf = 0;

  function size() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    cx.setTransform(d, 0, 0, d, 0, 0);
    paint(performance.now());
  }

  // ---------- About: the globe ----------
  // where the globe sits on About (the intro ends here)
  function spot() {
    const R = Math.max(170, Math.min(330, Math.min(W, H) * .34));
    return { ox: Math.min(W * .74, W / 2 + 400), oy: 64 + R + 30 - (window.scrollY || 0) * .5, R };
  }
  // fx: frac = how much of each line is drawn (the intro draws it on), alpha = overall strength, sat = satellites
  function globe(t, o = spot(), fx = { frac: 1, alpha: 1, sat: 1 }) {
    const { ox, oy, R } = o, A = fx.alpha;
    if (oy + R * 1.4 < 0 || A <= 0) return;
    const rot = t * .00005, tilt = .38, ct = Math.cos(tilt), st = Math.sin(tilt);
    const P = (la, lo) => {
      const x = Math.cos(la) * Math.sin(lo + rot), y = Math.sin(la), z = Math.cos(la) * Math.cos(lo + rot);
      return [ox + x * R, oy - (y * ct - z * st) * R, y * st + z * ct];
    };
    const g = cx.createRadialGradient(ox - R * .3, oy - R * .3, R * .1, ox, oy, R);
    g.addColorStop(0, `rgba(30,50,72,${.5 * A * fx.frac})`); g.addColorStop(1, `rgba(8,14,21,${.15 * A * fx.frac})`);
    cx.fillStyle = g; cx.beginPath(); cx.arc(ox, oy, R, 0, 7); cx.fill();
    cx.lineWidth = 1;
    let li = 0;
    const line = pts => {
      const n = fx.frac >= 1 ? pts.length : Math.floor(pts.length * Math.max(0, Math.min(1, fx.frac * 1.6 - (li++ / 24) * .6)));
      for (let i = 1; i < n; i++) {
        const a = pts[i - 1], b = pts[i];
        cx.strokeStyle = a[2] + b[2] > 0 ? `rgba(${ICE},${.28 * A})` : `rgba(${STEEL},${.07 * A})`;
        cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke();
      }
    };
    const D = Math.PI / 180;
    for (let la = -75; la <= 75; la += 15) { const p = []; for (let lo = 0; lo <= 360; lo += 5) p.push(P(la * D, lo * D)); line(p); }
    for (let lo = 0; lo < 360; lo += 15) { const p = []; for (let la = -90; la <= 90; la += 5) p.push(P(la * D, lo * D)); line(p); }
    for (let i = 0; i < 900; i++) {   // evenly spread surface points
      const q = P(Math.asin(2 * ((i * .618034) % 1) - 1), i * 2.39996);
      if (q[2] > 0) { cx.fillStyle = `rgba(${ICE},${(.1 + q[2] * .32) * A * fx.frac})`; cx.fillRect(q[0], q[1], 1.4, 1.4); }
    }
    cx.strokeStyle = `rgba(${ICE},${.45 * A})`; cx.beginPath(); cx.arc(ox, oy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, fx.frac)); cx.stroke();
    if (fx.sat <= 0) return;
    // three orbits; each satellite glides continuously (about one orbit a minute), never snapping to points
    const orbit = (th, k, inc) => {
      const x = Math.cos(th) * k, z = Math.sin(th) * k, y = z * Math.sin(inc), z1 = z * Math.cos(inc);
      return [ox + x * R, oy - (y * ct - z1 * st) * R, y * st + z1 * ct];
    };
    const behind = p => p[2] < 0 && Math.hypot(p[0] - ox, p[1] - oy) < R;
    [[1.18, .9, 0, 60000, AMB], [1.32, -.5, 2.2, 70000, STEEL], [1.12, .2, 4.4, 80000, ICE]].forEach(([k, inc, ph, period, col]) => {
      let prev = orbit(0, k, inc);
      for (let a = 3; a <= 360; a += 3) {
        const q = orbit(a * D, k, inc);
        cx.strokeStyle = `rgba(${col},${(behind(q) ? .05 : .34) * A * fx.sat})`;
        cx.beginPath(); cx.moveTo(prev[0], prev[1]); cx.lineTo(q[0], q[1]); cx.stroke(); prev = q;
      }
      const s = orbit(ph + t / period * Math.PI * 2, k, inc);
      if (!behind(s)) {
        cx.fillStyle = `rgba(${col},${.18 * A * fx.sat})`; cx.beginPath(); cx.arc(s[0], s[1], 6, 0, 7); cx.fill();
        cx.fillStyle = `rgba(${col},${A * fx.sat})`; cx.beginPath(); cx.arc(s[0], s[1], 2.6, 0, 7); cx.fill();
      }
    });
  }

  // ---------- every other page: the dot grid ----------
  function grid(t, A = 1) {
    if (A <= 0) return;
    const s = 28, mx = W * .5, my = H * .3, rad = Math.max(W, H) * .7;
    for (let y = s / 2; y < H; y += s) for (let x = s / 2; x < W; x += s) {
      const d = Math.hypot(x - mx, (y - my) * 1.3) / rad;
      if (d > 1) continue;
      const w = Math.sin(d * 14 - t * .0011) * .5 + .5;
      cx.fillStyle = `rgba(${ICE},${(1 - d * .85) * (.12 + w * .3) * A})`;
      cx.fillRect(x - 1, y - 1, 2, 2);
    }
    cx.strokeStyle = `rgba(${ICE},${.05 * A})`; cx.lineWidth = 1;
    for (let x = s / 2; x < W; x += s * 6) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, H); cx.stroke(); }
    for (let y = s / 2; y < H; y += s * 6) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }
    cx.font = "600 11px Rajdhani, sans-serif"; cx.fillStyle = `rgba(${ICE},${.28 * A})`;
    for (let i = 0, x = s / 2; x < W; x += s * 6, i++) cx.fillText((i * 15 - 90) + "°", x + 4, H - 8);
    for (let i = 0, y = s / 2; y < H; y += s * 6, i++) if (y > 80) cx.fillText((90 - i * 15) + "°", 4, y - 4);
    const gx = (t * .025) % (W + 200) - 100;
    cx.fillStyle = `rgba(${AMB},${.35 * A})`; cx.fillRect(gx, 0, 1, H);
  }

  let intro = 0;   // start time of the intro, 0 when none is playing
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  function paintIntro(t, k) {
    const end = spot(), toGlobe = mode === "globe";
    const R0 = Math.min(W, H) * .36, mv = ease((k - 4500) / 1400);
    const o = { ox: W / 2 + (end.ox - W / 2) * (toGlobe ? mv : 0), oy: H / 2 + (end.oy - H / 2) * (toGlobe ? mv : 0), R: R0 + (end.R - R0) * (toGlobe ? mv : 0) };
    grid(t, ease(k / 1000) * (mode === "grid" ? 1 : 1 - ease((k - 4600) / 1200)));
    globe(t, o, { frac: ease((k - 900) / 2100), alpha: toGlobe ? 1 : 1 - ease((k - 4600) / 1200), sat: ease((k - 3000) / 900) });
  }
  function paint(now) {
    cx.clearRect(0, 0, W, H);
    const t = now - t0 + 30000;
    if (intro) { const k = now - intro; if (k < 6200) return paintIntro(t, k); intro = 0; }
    if (mode === "globe") globe(t); else if (mode === "grid") grid(t);
  }
  function loop(now) {
    raf = 0;
    if ((!mode && !intro) || document.hidden || still) return;
    paint(now); last = now;   // every frame, so the satellites move smoothly
    raf = requestAnimationFrame(loop);
  }
  function start() { paint(performance.now()); if (!raf && !still) raf = requestAnimationFrame(loop); }

  function pick() {
    const h = location.hash.replace(/^#\/?/, "");
    const m = /^(map|brief|present)\b/.test(h) ? "" : (!h || /^about\b/.test(h)) ? "globe" : "grid";
    if (m !== mode) { mode = m; document.body.dataset.backdrop = m || "none"; }
    start();
  }
  window.addEventListener("resize", size);
  window.addEventListener("hashchange", pick);
  window.addEventListener("scroll", () => { if (mode === "globe" && still) paint(performance.now()); }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  size(); pick();
  window.REACHBackdrop = {
    pick,
    intro() { if (still) return; intro = performance.now(); start(); },   // called by intro.js as it starts
    endIntro() { intro = 0; start(); }                                     // skipped: straight to the page
  };
})();
