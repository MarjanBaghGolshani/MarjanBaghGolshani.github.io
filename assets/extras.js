// Extras: optional features layered on top of site.js.
// Turn any feature off by setting its switch to false.
// To remove everything, delete the extras.css <link> and extras.js <script> from the pages.
var EXTRAS = {
  progressBar: true,   // thin bar at the top showing how far you have scrolled
  backToTop: true,     // round button, bottom right, after scrolling down
  cardGlow: true,      // soft glow that follows the mouse on cards
  researchMap: true,   // interactive map of research threads and projects (Research page)
  resultsChart: true,  // animated bar chart from the GRN-GEARS results table (Research page)
  citeButtons: true    // "Cite" button with BibTeX on papers (Publications page)
};

(function () {
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SVGNS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function onVisible(node, fn) {
    if (!("IntersectionObserver" in window)) return fn();
    var io = new IntersectionObserver(function (e) {
      if (e[0].isIntersecting) { io.disconnect(); fn(); }
    }, { threshold: 0.3 });
    io.observe(node);
  }

  document.addEventListener("DOMContentLoaded", function () {

    // ---------- Reading progress bar ----------
    if (EXTRAS.progressBar) {
      var bar = document.createElement("div");
      bar.className = "x-progress";
      document.body.appendChild(bar);
    }

    // ---------- Back to top ----------
    if (EXTRAS.backToTop) {
      var top = document.createElement("button");
      top.className = "x-top";
      top.type = "button";
      top.setAttribute("aria-label", "Back to top");
      top.textContent = "↑";
      top.addEventListener("click", function () { scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
      document.body.appendChild(top);
    }

    if (EXTRAS.progressBar || EXTRAS.backToTop) {
      var ticking = false;
      var update = function () {
        var h = document.documentElement.scrollHeight - innerHeight;
        var p = h > 0 ? scrollY / h : 0;
        if (bar) bar.style.transform = "scaleX(" + p + ")";
        if (top) top.classList.toggle("show", scrollY > 600);
        ticking = false;
      };
      addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
      update();
    }

    // ---------- Mouse-follow glow ----------
    if (EXTRAS.cardGlow && !reduce) {
      document.querySelectorAll(".card, .project").forEach(function (c) {
        c.classList.add("x-glow");
        c.addEventListener("mousemove", function (e) {
          var r = c.getBoundingClientRect();
          c.style.setProperty("--mx", (e.clientX - r.left) + "px");
          c.style.setProperty("--my", (e.clientY - r.top) + "px");
        });
      });
    }

    // ---------- Research map (built from the page's own headings) ----------
    var threads = ["llm-safety", "cancer", "virtual-cell"]
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);
    if (EXTRAS.researchMap && threads.length) {
      var cs = getComputedStyle(document.documentElement);
      var colorVar = { "llm-safety": "--c-safety", "cancer": "--c-cancer", "virtual-cell": "--c-cell" };
      var data = threads.map(function (h2) {
        var projects = [];
        for (var n = h2.nextElementSibling; n && n.tagName !== "H2"; n = n.nextElementSibling) {
          if (n.classList.contains("project")) projects.push(n);
        }
        return { h2: h2, label: h2.textContent.replace(/^[^A-Za-z]+/, "").trim(), projects: projects, cvar: colorVar[h2.id] };
      });
      var total = data.reduce(function (s, t) { return s + t.projects.length; }, 0);
      var ROW = 62, PAD = 36, W = 900, H = Math.max(240, total * ROW + PAD * 2 - ROW + 20);
      var HUB = { x: 110, y: H / 2 }, TX = 340, PX = 590;

      var box = document.createElement("div");
      box.className = "x-map";
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Map of research threads and projects" }, box);
      var edges = el("g", {}, svg), nodes = el("g", {}, svg);
      var hint = document.createElement("div");
      hint.className = "x-map-hint";
      hint.textContent = "Click a node to jump to it";
      box.appendChild(hint);

      function curve(a, b) {
        var mx = (a.x + b.x) / 2;
        return "M" + a.x + "," + a.y + " C" + mx + "," + a.y + " " + mx + "," + b.y + " " + b.x + "," + b.y;
      }
      function jump(target) {
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        if (target.classList.contains("project") && target.animate && !reduce) {
          target.animate([{ boxShadow: "0 0 0 0 transparent" }, { boxShadow: "0 0 0 6px color-mix(in srgb, var(--c) 35%, transparent)" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 1200, delay: 400 });
        }
      }
      function node(x, y, r, color, target, title, delay) {
        var g = el("g", { class: "node", tabindex: "0", role: "link", "aria-label": title }, nodes);
        g.style.setProperty("--c", color);
        var inner = el("g", { class: "float" }, g);
        inner.style.animationDelay = (delay || 0) + "s";
        el("circle", { cx: x, cy: y, r: r, fill: color }, inner);
        el("title", {}, g).textContent = title;
        g.addEventListener("click", function () { jump(target); });
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jump(target); } });
        return { g: g, inner: inner };
      }
      function text(parent, x, y, str, cls, anchor) {
        var t = el("text", { x: x, y: y, class: cls, "text-anchor": anchor || "start", "paint-order": "stroke" }, parent);
        t.style.stroke = "var(--surface)"; t.style.strokeWidth = "4px"; t.style.strokeLinejoin = "round";
        t.textContent = str;
        return t;
      }

      var accent = cs.getPropertyValue("--accent").trim();
      var row = 0, threadEdges = [];
      data.forEach(function (t, ti) {
        var color = "var(" + t.cvar + ")";
        var ys = t.projects.map(function () { return PAD + 10 + (row++) * ROW; });
        var ty = ys.length ? (ys[0] + ys[ys.length - 1]) / 2 : H / 2;
        var tp = { x: TX, y: ty };
        var e1 = el("path", { d: curve(HUB, tp), class: "edge", fill: "none" }, edges);
        e1.style.setProperty("--c", color);
        var tn = node(TX, ty, 15, color, t.h2, t.label, ti * 0.7);
        text(tn.inner, TX, ty - 24, t.label, "label", "middle");
        var mine = [e1];
        t.projects.forEach(function (p, pi) {
          var py = ys[pi];
          var e2 = el("path", { d: curve(tp, { x: PX, y: py }), class: "edge", fill: "none" }, edges);
          e2.style.setProperty("--c", color);
          mine.push(e2);
          var h3 = p.querySelector("h3");
          var full = h3 ? h3.textContent.trim() : "Project";
          var short = full.length > 46 ? full.slice(0, 44).replace(/[\s:,–-]+\S*$/, "") + "…" : full;
          var pn = node(PX, py, 9, color, p, full, ti * 0.7 + pi * 0.4 + 0.3);
          text(pn.inner, PX + 18, py + 4, short, "label small");
          pn.g.addEventListener("mouseenter", function () { e2.classList.add("hot"); e1.classList.add("hot"); });
          pn.g.addEventListener("mouseleave", function () { e2.classList.remove("hot"); e1.classList.remove("hot"); });
        });
        tn.g.addEventListener("mouseenter", function () { mine.forEach(function (e) { e.classList.add("hot"); }); });
        tn.g.addEventListener("mouseleave", function () { mine.forEach(function (e) { e.classList.remove("hot"); }); });
      });
      // hub
      var h1 = document.querySelector("main h1");
      var hub = el("g", { class: "float" }, nodes);
      el("circle", { cx: HUB.x, cy: HUB.y, r: 44, fill: "url(#x-hub-grad)" }, hub);
      var defs = el("defs", {}, svg);
      var lg = el("linearGradient", { id: "x-hub-grad", x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
      el("stop", { offset: "0", "stop-color": cs.getPropertyValue("--c-safety").trim() }, lg);
      el("stop", { offset: ".5", "stop-color": accent }, lg);
      el("stop", { offset: "1", "stop-color": cs.getPropertyValue("--c-cell").trim() }, lg);
      var ht = el("text", { x: HUB.x, y: HUB.y + 5, class: "hub-label", "text-anchor": "middle" }, hub);
      ht.textContent = h1 ? h1.textContent.trim() : "Research";

      // place after the intro paragraph
      var intro = h1 && h1.nextElementSibling;
      (intro || threads[0]).insertAdjacentElement(intro ? "afterend" : "beforebegin", box);
    }

    // ---------- Results chart (built from the results table) ----------
    if (EXTRAS.resultsChart) {
      document.querySelectorAll(".project table").forEach(function (table) {
        var heads = Array.prototype.map.call(table.querySelectorAll("thead th"), function (th) { return th.textContent.trim(); });
        var rows = Array.prototype.map.call(table.querySelectorAll("tbody tr"), function (tr) {
          return Array.prototype.map.call(tr.children, function (td) { return td.textContent.trim(); });
        });
        if (rows.length < 2) return;
        var base = rows[0], ours = rows[rows.length - 1];
        var chart = document.createElement("div");
        chart.className = "x-chart";
        var fills = [];
        heads.forEach(function (h, i) {
          var a = parseFloat(base[i]), b = parseFloat(ours[i]);
          if (i === 0 || isNaN(a) || isNaN(b)) return;
          var lowerBetter = h.indexOf("↓") !== -1;
          var change = Math.round(Math.abs(a - b) / a * 100);
          var better = lowerBetter ? b < a : b > a;
          var m = document.createElement("div");
          m.className = "x-metric";
          m.innerHTML = "<h4><span></span><b></b></h4>";
          m.querySelector("span").textContent = h;
          m.querySelector("b").textContent = better ? change + "% " + (lowerBetter ? "lower" : "higher") : "";
          var max = Math.max(a, b);
          [[base[0], a, false], [ours[0], b, true]].forEach(function (r) {
            var line = document.createElement("div");
            line.className = "x-bar" + (r[2] ? " ours" : "");
            line.innerHTML = '<span class="name"></span><span class="track"><span class="fill"></span></span><span class="val"></span>';
            line.querySelector(".name").textContent = r[0];
            line.querySelector(".val").textContent = r[1];
            var f = line.querySelector(".fill");
            fills.push([f, (r[1] / max * 100) + "%"]);
            m.appendChild(line);
          });
          chart.appendChild(m);
        });
        if (!chart.children.length) return;
        var wrap = table.closest(".table-scroll") || table;
        wrap.insertAdjacentElement("afterend", chart);
        var grow = function () { fills.forEach(function (f) { f[0].style.width = f[1]; }); };
        if (reduce) grow(); else onVisible(chart, function () { setTimeout(grow, 150); });
      });
    }

    // ---------- Cite buttons ----------
    if (EXTRAS.citeButtons) {
      var BIB = {
        "GRN-GEARS": "@inproceedings{baghgolshani2026grngears,\n  title     = {GRN-GEARS: Interpretable Gene Regulatory Modelling for Single-Cell Perturbation Response Prediction in Precision Oncology},\n  author    = {BaghGolshani, M. and Beheshti, A. and Newton, M. A. H. and Alinejad-Rokny, H.},\n  booktitle = {2026 IEEE International Conference on Digital Health (ICDH)},\n  pages     = {294--304},\n  year      = {2026}\n}",
        "Harmonised benchmarking": "@article{chen2026harmonised,\n  title   = {Harmonised benchmarking of foundation models for single-cell and spatial transcriptomics reveals context-dependent generalisation},\n  author  = {Chen, S. and Zahedi, R. and Chhuo, L. and Nguyen, R. and BaghGolshani, M. and Beheshti, A. and others},\n  journal = {arXiv preprint arXiv:2607.17227},\n  year    = {2026}\n}"
      };
      document.querySelectorAll(".pubs li").forEach(function (li) {
        var title = li.querySelector(".title"), links = li.querySelector(".links");
        if (!title || !links) return;
        var key = Object.keys(BIB).filter(function (k) { return title.textContent.indexOf(k) === 0; })[0];
        if (!key) return;
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "x-cite-btn"; btn.textContent = "Cite";
        btn.setAttribute("aria-expanded", "false");
        links.appendChild(btn);
        var panel = null;
        btn.addEventListener("click", function () {
          if (panel) { panel.remove(); panel = null; btn.setAttribute("aria-expanded", "false"); return; }
          panel = document.createElement("div");
          panel.className = "x-cite";
          panel.innerHTML = '<pre></pre><button type="button" class="copy">Copy</button>';
          panel.querySelector("pre").textContent = BIB[key];
          var copy = panel.querySelector(".copy");
          copy.addEventListener("click", function () {
            var done = function () { copy.textContent = "Copied ✓"; setTimeout(function () { copy.textContent = "Copy"; }, 1600); };
            if (navigator.clipboard) navigator.clipboard.writeText(BIB[key]).then(done, function () {});
          });
          links.insertAdjacentElement("afterend", panel);
          btn.setAttribute("aria-expanded", "true");
        });
      });
    }
  });
})();
