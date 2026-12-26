(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // Edison, NJ time, whatever time zone the visitor is in
  var clock = document.getElementById("clock");
  if (clock) {
    var fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false
    });
    var tick = function () {
      var now = new Date();
      clock.textContent = fmt.format(now);
      clock.setAttribute("datetime", now.toISOString());
    };
    tick();
    setInterval(tick, 15000);
  }

  // The work queue: one row in front at a time. Keys 1-4 open a row directly.
  var jobs = Array.prototype.slice.call(document.querySelectorAll(".job"));
  var reading = false;
  jobs.forEach(function (job) {
    job.addEventListener("toggle", function () {
      if (job.open) jobs.forEach(function (other) { if (other !== job) other.open = false; });
      reading = jobs.some(function (j) { return j.open; });
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var job = document.querySelector('.job[data-key="' + e.key + '"]');
    if (!job) return;
    // close the others first, or their collapse moves the page after the scroll
    jobs.forEach(function (other) { other.open = other === job; });
    var summary = job.querySelector("summary");
    summary.focus({ preventScroll: true });
    job.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  });

  // Highlight the nav link for the section in view
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav a[data-nav]"));
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (l) {
          l.classList.toggle("active", l.getAttribute("data-nav") === entry.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(function (l) {
      var s = document.getElementById(l.getAttribute("data-nav"));
      if (s) spy.observe(s);
    });
  }

  // The point field: three ribbons of dust at different depths. Rear layers drift
  // fastest, each step forward drifts at half the rate, and the text never moves.
  var canvas = document.getElementById("field");
  var ctx = canvas && canvas.getContext && canvas.getContext("2d");
  if (!ctx) return;

  var LAYERS = [
    { depth: 3.4, speed: 0.36, color: "#47474a", size: 1, y: -0.35, amp: 0.42, freq: 1.1, phase: 0.0, share: 0.42 },
    { depth: 2.3, speed: 0.18, color: "#5e5e62", size: 1.5, y: 0.25, amp: 0.34, freq: 1.4, phase: 2.1, share: 0.34 },
    { depth: 1.55, speed: 0.09, color: "#8c8c90", size: 2, y: 0.62, amp: 0.26, freq: 1.8, phase: 4.2, share: 0.24 }
  ];

  var W = 0, H = 0, dpr = 1, pts = [];
  var mx = 0, my = 0, cmx = 0, cmy = 0, scrollY = 0, speedMul = 1;

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    var total = Math.round(Math.min(3200, Math.max(1100, W * H / 420)));
    pts = LAYERS.map(function (L) {
      var n = Math.round(total * L.share);
      var a = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) {
        a[i * 3] = Math.random() * 6 - 3;                       // x along the ribbon
        var v = (Math.random() + Math.random() + Math.random()) / 1.5 - 1; // across, denser in the middle
        a[i * 3 + 1] = v;
        a[i * 3 + 2] = Math.random() * Math.PI * 2;             // own small wobble
      }
      return a;
    });
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var f = Math.min(W, H * 1.4) * 0.62;
    var cx = W * 0.5, cy = H * 0.5;
    var camX = cmx * 0.35;
    var camY = cmy * 0.22 - scrollY * 0.00035;

    for (var l = 0; l < LAYERS.length; l++) {
      var L = LAYERS[l], a = pts[l], s = L.size;
      ctx.fillStyle = L.color;
      var tt = t * L.speed;
      for (var i = 0; i < a.length; i += 3) {
        var x = a[i], v = a[i + 1], w = a[i + 2];
        var twist = Math.sin(x * 0.7 + L.phase + tt * 0.6);
        var X = x - tt * 0.25;
        X = ((X + 3) % 6 + 6) % 6 - 3;                          // wrap so the ribbon keeps arriving
        var Y = L.y + Math.sin(X * L.freq + L.phase + tt) * L.amp + v * 0.16 * twist + Math.sin(w + t * 0.4) * 0.012;
        var Z = L.depth + v * 0.35 * Math.cos(X * 0.9 + L.phase);
        var sx = cx + (X - camX) / Z * f;
        var sy = cy + (Y - camY) / Z * f;
        if (sx < -2 || sx > W + 2 || sy < -2 || sy > H + 2) continue;
        ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
      }
    }
  }

  build();

  if (reduced) {
    draw(12);
    window.addEventListener("resize", function () { build(); draw(12); });
    return;
  }

  window.addEventListener("resize", build);
  window.addEventListener("pointermove", function (e) {
    mx = e.clientX / W - 0.5;
    my = e.clientY / H - 0.5;
  }, { passive: true });
  window.addEventListener("scroll", function () { scrollY = window.scrollY; }, { passive: true });

  var running = true, clockT = 0, last = performance.now();
  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    speedMul += ((reading ? 0.5 : 1) - speedMul) * 0.05;     // hold still-ish while a project is open
    clockT += dt * speedMul;
    cmx += (mx - cmx) * 0.04;
    cmy += (my - cmy) * 0.04;
    draw(clockT);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  document.addEventListener("visibilitychange", function () {
    running = !document.hidden;
    if (running) { last = performance.now(); requestAnimationFrame(frame); }
  });
})();
