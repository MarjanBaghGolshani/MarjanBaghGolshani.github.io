// Light/dark toggle. The choice is remembered per browser; falls back to the system setting.
(function () {
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem("theme");
    if (saved) root.setAttribute("data-theme", saved);
  } catch (e) {}

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.querySelector(".theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var current = root.getAttribute("data-theme") ||
        (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      var next = current === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  });
})();

// Visual extras: scroll reveal, image lightbox, animated network behind the hero.
(function () {
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("DOMContentLoaded", function () {
    // Scroll reveal
    if (!reduce && "IntersectionObserver" in window) {
      var els = document.querySelectorAll("main h2, .card, .project, .shot, .figure, .news li, .timeline .item, .pubs li");
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
        });
      }, { rootMargin: "0px 0px -6% 0px" });
      els.forEach(function (el, i) {
        if (el.getBoundingClientRect().top < innerHeight) return; // already on screen: show at once
        el.classList.add("reveal");
        el.style.transitionDelay = (i % 3) * 70 + "ms";
        io.observe(el);
      });
    }

    // Lightbox for zoomable images
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[data-zoom]");
      if (!a) return;
      ev.preventDefault();
      var img = a.querySelector("img");
      var fig = a.closest("figure");
      var cap = fig && fig.querySelector("figcaption");
      var box = document.createElement("div");
      box.className = "lightbox";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.innerHTML = '<button type="button" aria-label="Close">×</button><div><img alt=""><p></p></div>';
      box.querySelector("img").src = a.href;
      box.querySelector("img").alt = img ? img.alt : "";
      box.querySelector("p").textContent = cap ? cap.textContent : (img ? img.alt : "");
      document.body.appendChild(box);
      document.body.style.overflow = "hidden";
      requestAnimationFrame(function () { box.classList.add("open"); });
      var btn = box.querySelector("button");
      btn.focus();
      function close() {
        box.classList.remove("open");
        document.body.style.overflow = "";
        document.removeEventListener("keydown", onKey);
        setTimeout(function () { box.remove(); a.focus(); }, 220);
      }
      function onKey(e) { if (e.key === "Escape") close(); }
      box.addEventListener("click", close);
      document.addEventListener("keydown", onKey);
    });

    // Animated network (nodes and links) behind the home-page hero
    var hero = document.querySelector(".hero");
    if (!hero || !document.createElement("canvas").getContext) return;
    var c = document.createElement("canvas");
    c.className = "hero-canvas";
    c.setAttribute("aria-hidden", "true");
    hero.prepend(c);
    var ctx = c.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W, H, nodes = [], N = 34, LINK = 110;
    function colors() {
      var cs = getComputedStyle(document.documentElement);
      return [cs.getPropertyValue("--c-safety"), cs.getPropertyValue("--accent"), cs.getPropertyValue("--c-cell"), cs.getPropertyValue("--c-cancer")]
        .map(function (s) { return s.trim(); });
    }
    var pal = colors();
    function size() {
      var r = c.getBoundingClientRect();
      W = r.width; H = r.height;
      c.width = W * dpr; c.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    for (var i = 0; i < N; i++) {
      nodes.push({
        x: W * (0.6 + Math.random() * 0.4), y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
        r: 1.6 + Math.random() * 2.2, k: i % 4
      });
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < N; i++) {
        var a = nodes[i];
        for (var j = i + 1; j < N; j++) {
          var b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < LINK) {
            ctx.globalAlpha = (1 - d / LINK) * 0.55;
            ctx.strokeStyle = pal[a.k];
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 0.9;
      nodes.forEach(function (n) {
        ctx.fillStyle = pal[n.k];
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
      });
    }
    function step() {
      nodes.forEach(function (n) {
        n.x += n.vx; n.y += n.vy;
        if (n.x < W * 0.55 || n.x > W) n.vx *= -1;
        if (n.y < 0 || n.y > H) n.vy *= -1;
      });
      draw();
      if (running) raf = requestAnimationFrame(step);
    }
    var running = !reduce, raf;
    if (running) step(); else draw();
    // Pause when the hero is off screen or the tab is hidden
    if ("IntersectionObserver" in window && !reduce) {
      new IntersectionObserver(function (e) {
        var vis = e[0].isIntersecting;
        if (vis && !running) { running = true; step(); }
        else if (!vis) { running = false; cancelAnimationFrame(raf); }
      }).observe(hero);
    }
    addEventListener("resize", function () { size(); draw(); });
    // Re-read colours when the theme changes
    new MutationObserver(function () { pal = colors(); draw(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  });
})();
