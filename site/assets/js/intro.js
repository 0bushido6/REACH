/* REACH intro: from black, the dot grid powers on and a wireframe globe draws itself (both drawn
   by backdrop.js); the neon rings draw on one stripe at a time, the planet and mountain assemble,
   the wordmark blooms in, then the logo flies to the top bar while the globe glides to its place
   on About and the page fades in around it, so the intro becomes the page.
   6 seconds, silent, once per browser session; Skip, a click, Esc, Space or Enter ends it. Film grain and CRT softness throughout. */
(function () {
  "use strict";

  // ---------- film grain ----------
  function grain(canvas, scale) {
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, img = null, last = 0;
    function size() {
      // size to the canvas's own box (the intro fills the screen; the top bar's grain fills only the bar)
      const r = canvas.getBoundingClientRect();
      w = canvas.width = Math.max(1, Math.ceil((r.width || window.innerWidth) / scale));
      h = canvas.height = Math.max(1, Math.ceil((r.height || window.innerHeight) / scale));
      img = ctx.createImageData(w, h);
    }
    function frame(t) {
      if (t - last > 42 && !canvas.closest("#intro.done")) {
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          const v = (Math.random() * 170) | 0;
          d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        last = t;
      }
      requestAnimationFrame(frame);
    }
    size();
    window.addEventListener("resize", size);
    requestAnimationFrame(frame);
  }

  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const intro = $("#intro"), stage = $("#stage"), app = $("#app"), brand = $("#brand");
  let anims = [], timers = [], running = false;

  function draw(els, start, dur) {
    els.forEach(el => {
      el.style.strokeDasharray = "1";
      anims.push(el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { delay: start, duration: dur, easing: "cubic-bezier(.45,.05,.25,1)", fill: "both" }));
    });
  }
  function fade(els, start, dur, frames) {
    els.forEach(el => anims.push(el.animate(frames || [{ opacity: 0 }, { opacity: 1 }],
      { delay: start, duration: dur, easing: "ease-out", fill: "both" })));
  }

  function finish() {
    anims.forEach(a => a.cancel()); anims = [];
    timers.forEach(clearTimeout); timers = [];
    intro.classList.add("done");
    stage.style.transform = "";
    intro.style.background = "";
    app.classList.add("show");
    app.style.transform = "";
    if (window.REACHBackdrop) window.REACHBackdrop.endIntro();
    brand.classList.remove("hold");
    running = false;
  }

  function flyTransform() {
    const main = $("#iMain").getBoundingClientRect();
    const st = stage.getBoundingClientRect();
    const b = brand.getBoundingClientRect();
    const s = Math.min(b.width / main.width, b.height / main.height);
    const dx = b.left - st.left - (main.left - st.left) * s;
    const dy = b.top + (b.height - main.height * s) / 2 - st.top - (main.top - st.top) * s;
    return `translate(${dx}px, ${dy}px) scale(${s})`;
  }

  function play(force) {
    if (running) return;
    let seen = false;
    try { seen = sessionStorage.getItem("reachIntroSeen") === "1"; } catch (e) { /* storage blocked */ }
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seek = (location.search.match(/[?&]seek=(\d+)/) || [])[1];
    const framed = window.top !== window;   // inside Obsidian or another frame: no intro
    if (((seen && !force) || reduced || framed) && !seek) { finish(); return; }
    try { sessionStorage.setItem("reachIntroSeen", "1"); } catch (e) { /* storage blocked */ }

    running = true;
    intro.classList.remove("done");
    app.classList.remove("show");
    brand.classList.add("hold");
    stage.style.transformOrigin = "0 0";
    const flyTo = flyTransform();
    if (window.REACHBackdrop) window.REACHBackdrop.intro();
    // the black lifts early: the grid and the globe behind are the backdrop's own drawing
    anims.push(intro.animate([{ backgroundColor: "rgba(0,0,0,1)" }, { backgroundColor: "rgba(0,0,0,0)" }], { delay: 150, duration: 1100, easing: "ease-out", fill: "both" }));

    // rings: one stripe at a time
    draw($$(".i-ring.r1"), 400, 700);
    draw($$(".i-ring.r2"), 800, 700);
    draw($$(".i-ring.r3"), 1200, 700);
    draw($$(".i-lens"), 1700, 600);
    draw($$(".i-rim"), 1900, 600);
    // planet and mountain
    fade($$(".i-planet"), 2200, 500);
    fade($$(".i-mountain"), 2400, 700, [{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "translateY(0)" }]);
    fade($$(".i-snow"), 3000, 300);
    // stripes and wordmark
    draw($$(".i-stripe.s1"), 3000, 500);
    draw($$(".i-stripe.s2"), 3100, 500);
    draw($$(".i-stripe.s3"), 3200, 500);
    fade($$(".i-word"), 3300, 700, [{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0.15 }, { opacity: 0.9 }, { opacity: 0.45 }, { opacity: 1 }]);
    fade($$(".i-tagline"), 3900, 500);
    // brightening pulse, then the logo flies to the top bar
    anims.push(stage.animate([
      { offset: 0, transform: "none", filter: "blur(0.35px) brightness(1)" },
      { offset: 0.25, transform: "none", filter: "blur(0.6px) brightness(1.8)" },
      { offset: 0.5, transform: "none", filter: "blur(0.35px) brightness(1)" },
      { offset: 1, transform: flyTo, filter: "blur(0px) brightness(1)" }
    ], { delay: 4400, duration: 1400, easing: "ease-in-out", fill: "both" }));
    fade($$(".i-tag"), 5000, 250, [{ opacity: 1 }, { opacity: 0 }]);
    // hand-off to the interface
    anims.push(app.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { delay: 4900, duration: 1000, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" }));
    fade([$("#introGrain")], 4800, 700, [{ opacity: 0.05 }, { opacity: 0 }]);
    fade([$("#intro .crt"), $("#skip")], 5300, 500, [{ opacity: 1 }, { opacity: 0 }]);
    const last = anims[anims.length - 1];

    if (seek) { anims.forEach(a => { a.currentTime = +seek; a.pause(); }); return; }
    last.finished.then(() => setTimeout(finish, 100)).catch(() => {});
  }

  $("#skip").addEventListener("click", finish);
  intro.addEventListener("click", () => { if (running) finish(); });
  if (/[?&]record\b/.test(location.search)) $("#skip").style.display = "none";
  window.addEventListener("resize", () => {
    if (!running) return;
    if (/seek=/.test(location.search)) { anims.forEach(x => x.cancel()); anims = []; running = false; play(true); }
    else finish();
  });
  document.addEventListener("keydown", e => { if (running && (e.key === "Escape" || e.key === " " || e.key === "Enter")) finish(); });

  grain($("#introGrain"), 2);
  window.REACHIntro = { play };

  const force = /[?&]intro\b/.test(location.search);
  if (/[?&]nointro\b/.test(location.search)) { finish(); return; }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => play(force));
  else play(force);
})();
