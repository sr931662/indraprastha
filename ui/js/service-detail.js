/* ==========================================================================
   Service detail page.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;

  var root = document.querySelector("[data-service-detail]");
  if (!root) return;

  var id = U.param("id") || D.services[0].id;
  var s = D.byId(D.services, id);

  if (!s) {
    root.innerHTML =
      '<section class="section" style="padding-top:calc(var(--nav-h) + 80px)"><div class="container">' +
      '<h1 class="sr-only">Not found</h1>' +
      C.emptyState("Service not found", "We could not find that service page.", null, null, 2) +
      '<div class="text-center mt-8"><a class="btn btn--primary" href="services.html">All services' +
      icon("arrow-right") + "</a></div></div></section>";
    return;
  }

  document.title = s.name + " — Services — Indraprastha";
  var metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", s.summary);

  var others = D.services.filter(function (o) { return o.id !== s.id; }).slice(0, 3);
  var projects = (s.projects || []).map(function (pid) {
    return D.byId(D.completedProjects, pid);
  }).filter(Boolean);

  root.innerHTML =
    /* ---------------------------------------------------------- hero --- */
    '<section class="page-hero page-hero--split">' +
    '<div class="ambient"><span class="ambient__blob ambient__blob--green" ' +
    'style="width:500px;height:500px;top:-220px;left:-160px;opacity:.35"></span></div>' +
    '<div class="container page-hero__inner"><div>' +
    '<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a>' +
    icon("chevron-right") + '<a href="services.html">Services</a>' + icon("chevron-right") +
    '<span aria-current="page">' + C.esc(s.name) + "</span></nav>" +
    '<span class="service-card__icon mb-6" style="width:62px;height:62px">' + icon(s.icon) + "</span>" +
    '<span class="eyebrow">' + C.esc(s.tagline) + "</span>" +
    "<h1>" + C.esc(s.name) + "</h1>" +
    '<p class="lead">' + C.esc(s.summary) + "</p>" +
    '<div class="hero__actions mt-8" style="margin-bottom:0">' +
    '<a class="btn btn--primary" href="contact.html?enquiry=' + encodeURIComponent(s.name) + '">' +
    "Enquire about " + C.esc(s.name) + icon("arrow-right") + "</a>" +
    '<a class="btn btn--ghost" href="#process">See our process</a>' +
    "</div></div>" +
    '<div class="page-hero__media reveal reveal--right">' + C.img(s.hero, s.name + " — Indraprastha") + "</div>" +
    "</div></section>" +

    /* ------------------------------------------------------ overview --- */
    '<section class="section"><div class="container"><div class="detail-layout">' +
    '<div class="detail-body">' +
    '<h2 id="overview">Overview</h2><p>' + C.esc(s.overview) + "</p>" +
    '<h2 id="solve">What we solve</h2>' +
    "<ul>" + s.solves.map(function (x) { return "<li>" + C.esc(x) + "</li>"; }).join("") + "</ul>" +
    '<h2 id="deliverables">What you receive</h2>' +
    "<ul>" + s.deliverables.map(function (x) { return "<li>" + C.esc(x) + "</li>"; }).join("") + "</ul>" +
    "</div>" +
    '<aside class="detail-aside">' +
    '<div class="aside-card aside-card--glass"><h3>On this page</h3><ul class="toc" data-toc>' +
    [["overview", "Overview"], ["solve", "What we solve"], ["deliverables", "Deliverables"],
     ["process", "Our process"], ["projects", "Selected projects"], ["faq", "FAQ"]]
      .map(function (t) { return '<li><a href="#' + t[0] + '">' + t[1] + "</a></li>"; }).join("") +
    "</ul></div>" +
    '<div class="aside-card"><h3>Scope at a glance</h3><ul class="aside-list">' +
    s.points.map(function (pt) {
      return '<li><span class="k">' + C.esc(pt) + '</span><span class="v">' + icon("check") + "</span></li>";
    }).join("") + "</ul></div>" +
    '<div class="aside-card" style="background:var(--green-tint);border-color:var(--green-line)">' +
    '<h3 style="color:var(--green)">Talk to a specialist</h3>' +
    '<p class="small" style="margin-bottom:16px">Describe the problem rather than the scope — we will tell you what it needs.</p>' +
    '<a class="btn btn--primary btn--sm btn--block" href="contact.html">Start a conversation</a></div>' +
    "</aside></div></div></section>" +

    /* ------------------------------------------------------- process --- */
    '<section class="section section--tint" id="process"><div class="container">' +
    '<div class="section-head reveal"><span class="eyebrow">How it runs</span><h2>Our process</h2>' +
    '<p class="lead">Every engagement follows this sequence. The depth changes with the scope; the order does not.</p></div>' +
    '<div class="process-track" style="grid-template-columns:repeat(' + s.process.length + ',minmax(0,1fr))">' +
    s.process.map(function (st, i) {
      return '<div class="process-step reveal" data-reveal-delay="' + Math.min(i + 1, 6) + '">' +
        '<div class="process-step__num">STEP ' + String(i + 1).padStart(2, "0") + "</div>" +
        "<h3>" + C.esc(st.title) + "</h3><p>" + C.esc(st.desc) + "</p></div>";
    }).join("") +
    "</div></div></section>" +

    /* ------------------------------------------------------ projects --- */
    (projects.length
      ? '<section class="section" id="projects"><div class="container">' +
        '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
        '<span class="eyebrow">Proof</span><h2>Selected projects</h2>' +
        '<p class="lead">Completed work where this service was central to the outcome.</p></div>' +
        '<a class="btn btn--ghost" href="completed-projects.html?service=' + encodeURIComponent(s.name) +
        '">All ' + C.esc(s.name) + " projects" + icon("arrow-right") + "</a></div>" +
        '<div class="project-grid">' +
        projects.map(function (pr, i) { return C.projectCard(pr, i * 60); }).join("") +
        "</div></div></section>"
      : "") +

    /* ----------------------------------------------------------- FAQ --- */
    '<section class="section section--surface" id="faq"><div class="container container--narrow">' +
    '<div class="section-head reveal"><span class="eyebrow">Questions</span><h2>Frequently asked</h2></div>' +
    '<div class="accordion">' +
    s.faqs.map(function (f, i) {
      return '<div class="accordion__item' + (i === 0 ? " is-open" : "") + '">' +
        '<button class="accordion__trigger" type="button" aria-expanded="' + (i === 0) + '">' +
        C.esc(f.q) + '<span class="accordion__icon"></span></button>' +
        '<div class="accordion__panel"' + (i === 0 ? ' style="max-height:400px"' : "") + '>' +
        '<div class="accordion__panel-inner">' + C.esc(f.a) + "</div></div></div>";
    }).join("") +
    "</div></div></section>" +

    /* ------------------------------------------------ other services --- */
    '<section class="section"><div class="container">' +
    '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
    '<span class="eyebrow">Related</span><h2>Other services</h2></div>' +
    '<a class="btn btn--ghost" href="services.html">All services' + icon("arrow-right") + "</a></div>" +
    '<div class="service-grid">' +
    others.map(function (o, i) { return C.serviceCard(o, i * 60); }).join("") +
    "</div></div></section>" +

    /* ----------------------------------------------------------- CTA --- */
    '<section class="section section--flush-bottom"><div class="container">' +
    '<div class="cta-band reveal reveal--scale"><div class="cta-band__inner"><div>' +
    '<span class="eyebrow">Next step</span><h2>Bring us the problem</h2>' +
    "<p>You do not need a finished brief. A site, a constraint or a question is enough to start.</p></div>" +
    '<div class="cta-band__actions">' +
    '<a class="btn btn--light btn--lg" href="contact.html">Discuss Your Project' + icon("arrow-right") + "</a>" +
    '<a class="btn btn--outline-light btn--lg" href="completed-projects.html">See the work</a>' +
    "</div></div></div></div></section>";

  U.guardImages(root);
  U.observeReveals(root);
  U.initAccordions(root);

  (function toc() {
    var links = U.qsa("[data-toc] a");
    var targets = links.map(function (a) { return document.querySelector(a.getAttribute("href")); }).filter(Boolean);
    if (!targets.length) return;
    var onScroll = function () {
      var pos = window.scrollY + 170, active = 0;
      targets.forEach(function (t, i) { if (t.offsetTop <= pos) active = i; });
      links.forEach(function (a, i) { a.classList.toggle("is-active", i === active); });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  })();
})();
