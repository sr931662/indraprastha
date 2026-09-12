/* ==========================================================================
   Home page — hero slider and every dynamic section.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  /* ------------------------------------------------------ icon slots ----- */
  qsa("[data-icon]").forEach(function (el) {
    el.innerHTML = icon(el.dataset.icon);
  });

  /* ----------------------------------------------------- hero slider ----- */
  (function heroSlider() {
    var stage = qs("[data-hero-photo]");
    if (!stage) return;
    var slides = qsa("img", stage);
    var current = qs("[data-slide-current]");
    var total = qs("[data-slide-total]");
    var idx = 0, timer = null;

    if (total) total.textContent = String(slides.length).padStart(2, "0");

    function show(next) {
      idx = (next + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle("is-active", i === idx); });
      if (current) current.textContent = String(idx + 1).padStart(2, "0");
    }

    function autoplay() {
      if (U.reduceMotion) return;
      clearInterval(timer);
      timer = setInterval(function () { show(idx + 1); }, 6500);
    }

    var prev = qs("[data-slide-prev]"), next = qs("[data-slide-next]");
    if (prev) prev.addEventListener("click", function () { show(idx - 1); autoplay(); });
    if (next) next.addEventListener("click", function () { show(idx + 1); autoplay(); });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) clearInterval(timer); else autoplay();
    });

    show(0);
    autoplay();
  })();

  /* ----------------------------------------------------------- stats ----- */
  function statsMarkup(items) {
    return items.map(function (s) {
      return '<div class="stat"><span class="stat__value" data-count="' + s.value +
        '" data-suffix="' + s.suffix + '">0' + s.suffix + "</span>" +
        '<span class="stat__label">' + s.label + "</span></div>";
    }).join("");
  }

  var heroStats = qs("[data-hero-stats]");
  if (heroStats) heroStats.innerHTML = statsMarkup(D.stats);

  var whyStats = qs("[data-why-stats]");
  if (whyStats) whyStats.innerHTML = statsMarkup(D.stats);

  /* ------------------------------------------------------ logo strip ----- */
  var strip = qs("[data-logo-strip]");
  if (strip) {
    strip.innerHTML = [
      ["award", "IGBC Member"],
      ["shield-check", "ISO 9001:2015"],
      ["helmet", "Council of Architecture"],
      ["building", "RERA Registered"],
      ["users", "IIA Affiliated"],
      ["recycle", "GRIHA Accredited"]
    ].map(function (l) {
      return '<span class="logo-strip__item">' + icon(l[0]) + l[1] + "</span>";
    }).join("");
  }

  /* --------------------------------------------- split-card highlights --- */
  var LISTS = {
    completed: [
      "Case studies with measured outcomes",
      "Filter by type, city, year and service",
      "Not for sale — these belong to our clients"
    ],
    turnkey: [
      "Live status on every development",
      "Configurations, pricing and possession dates",
      "Enquire, register interest or book a visit"
    ]
  };

  qsa("[data-list]").forEach(function (ul) {
    ul.innerHTML = (LISTS[ul.dataset.list] || []).map(function (t) {
      return "<li>" + icon("check-circle") + "<span>" + t + "</span></li>";
    }).join("");
  });

  /* --------------------------------------------- featured case studies --- */
  var featured = qs("[data-featured-projects]");
  if (featured) {
    var picks = D.completedProjects.filter(function (p) { return p.featured; }).slice(0, 6);
    if (picks.length < 6) {
      picks = picks.concat(
        D.completedProjects.filter(function (p) { return !p.featured; })
      ).slice(0, 6);
    }
    featured.innerHTML = picks.map(function (p, i) { return C.projectCard(p, i * 60); }).join("");
  }

  /* ------------------------------------------------- status legend ------- */
  var legend = qs("[data-status-legend]");
  if (legend) {
    legend.innerHTML = Object.keys(D.STATUS_META)
      .sort(function (a, b) { return D.STATUS_META[a].order - D.STATUS_META[b].order; })
      .map(function (key) {
        var m = D.STATUS_META[key];
        return '<span class="turnkey-legend__item">' +
          '<span class="turnkey-legend__dot" style="background:' + m.color + '"></span>' +
          m.label + "</span>";
      }).join("");
  }

  /* ------------------------------------------------ featured turn-key ---- */
  var tkWrap = qs("[data-featured-turnkey]");
  if (tkWrap) {
    var tk = D.turnkeyProjects.slice().sort(function (a, b) {
      return D.STATUS_META[a.status].order - D.STATUS_META[b.status].order;
    }).slice(0, 3);
    tkWrap.innerHTML = tk.map(function (p, i) { return C.propertyCard(p, i * 60); }).join("");
  }

  /* -------------------------------------------------------- services ----- */
  var svcWrap = qs("[data-home-services]");
  if (svcWrap) {
    var homeServices = ["architecture", "civil-engineering", "construction",
      "turnkey-development", "project-management", "consultancy"];
    svcWrap.innerHTML = homeServices.map(function (id, i) {
      var s = D.byId(D.services, id);
      return s ? C.serviceCard(s, i * 55) : "";
    }).join("");
  }

  /* --------------------------------------------------------- process ----- */
  var process = qs("[data-process]");
  if (process) {
    process.innerHTML = D.processSteps.map(function (s, i) {
      return '<div class="process-step reveal" data-reveal-delay="' + Math.min(i + 1, 6) + '">' +
        '<div class="process-step__num">STEP ' + String(i + 1).padStart(2, "0") + "</div>" +
        "<h3>" + s.title + "</h3><p>" + s.desc + "</p></div>";
    }).join("");
  }

  /* --------------------------------------------------------- journal ----- */
  var journal = qs("[data-journal-preview]");
  if (journal) {
    var posts = D.blogs.slice(0, 4);
    var lead = posts[0];
    var rest = posts.slice(1, 4);

    journal.innerHTML =
      '<article class="blog-card journal-feature reveal reveal--left">' +
      '<a class="blog-card__media" href="blog-detail.html?id=' + lead.id + '" tabindex="-1" aria-hidden="true">' +
      C.img(lead.cover, lead.title) +
      '<span class="blog-card__cat badge badge--glass">' + lead.category + "</span></a>" +
      '<div><div class="blog-card__meta mb-4"><span>' + D.formatDate(lead.date) + "</span>" +
      '<span class="dot"></span><span>' + lead.readTime + " min read</span></div>" +
      '<h3 class="blog-card__title"><a href="blog-detail.html?id=' + lead.id + '">' + C.esc(lead.title) + "</a></h3>" +
      '<p class="blog-card__excerpt mt-4">' + C.esc(lead.excerpt) + "</p></div></article>" +
      '<div class="journal-list reveal reveal--right">' +
      rest.map(function (b) {
        return '<article class="journal-item">' +
          '<a class="journal-item__media" href="blog-detail.html?id=' + b.id + '" tabindex="-1" aria-hidden="true">' +
          C.img(b.cover, b.title) + "</a>" +
          '<div><span class="mono-label">' + b.category + "</span>" +
          '<h3><a href="blog-detail.html?id=' + b.id + '">' + C.esc(b.title) + "</a></h3>" +
          '<div class="blog-card__meta"><span>' + D.formatDate(b.date) + "</span>" +
          '<span class="dot"></span><span>' + b.readTime + " min read</span></div></div></article>";
      }).join("") + "</div>";
  }

  /* --------------------------------------------------------- careers ----- */
  var careers = qs("[data-careers-preview]");
  if (careers) {
    careers.innerHTML = D.jobs.slice(0, 3).map(function (j, i) {
      return C.jobCard(j, i * 60);
    }).join("");
  }

  /* Re-scan for newly injected content */
  U.guardImages();
  U.observeReveals();
  U.initCounters();
})();
