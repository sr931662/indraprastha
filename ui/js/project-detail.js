/* ==========================================================================
   Completed project detail — editorial case study rendered from ?id=
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;

  var root = document.querySelector("[data-project-detail]");
  if (!root) return;

  var id = U.param("id") || D.completedProjects[0].id;
  var p = D.byId(D.completedProjects, id);

  if (!p) {
    root.innerHTML =
      '<section class="section" style="padding-top:calc(var(--nav-h) + 80px)"><div class="container">' +
      '<h1 class="sr-only">Not found</h1>' +
      C.emptyState("Project not found",
        "We could not find that case study. It may have been renamed or removed.", null, null, 2) +
      '<div class="text-center mt-8"><a class="btn btn--primary" href="completed-projects.html">' +
      "Back to completed projects" + icon("arrow-right") + "</a></div></div></section>";
    U.guardImages(root);
    return;
  }

  document.title = p.name + " — Completed Project — Indraprastha";
  var metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", p.excerpt);

  /* ------------------------------------------------------- neighbours ---- */
  var order = D.completedProjects;
  var idx = order.indexOf(p);
  var prev = order[(idx - 1 + order.length) % order.length];
  var next = order[(idx + 1) % order.length];

  var related = D.completedProjects.filter(function (o) {
    return o.id !== p.id && (o.type === p.type || o.city === p.city);
  });
  if (related.length < 3) {
    related = related.concat(D.completedProjects.filter(function (o) {
      return o.id !== p.id && related.indexOf(o) === -1;
    }));
  }
  related = related.slice(0, 3);

  /* ------------------------------------------------------------ blocks --- */
  function metaStrip() {
    var items = [
      ["Location", p.location],
      ["Project type", p.type],
      ["Completion", String(p.year)],
      ["Built area", p.area],
      ["Duration", p.duration],
      ["Client", p.client]
    ];
    return '<dl class="meta-strip">' + items.map(function (it) {
      return "<div><dt>" + it[0] + "</dt><dd>" + C.esc(it[1]) + "</dd></div>";
    }).join("") + "</dl>";
  }

  var SECTIONS = [
    { id: "overview", title: "Overview", key: "overview" },
    { id: "challenge", title: "The challenge", key: "challenge" },
    { id: "approach", title: "Our approach", key: "approach" },
    { id: "architecture", title: "Architecture", key: "architecture" },
    { id: "engineering", title: "Engineering", key: "engineering" },
    { id: "execution", title: "Execution", key: "execution" }
  ];

  function bodyMarkup() {
    var out = "";
    SECTIONS.forEach(function (s, i) {
      out += '<h2 id="' + s.id + '">' + s.title + "</h2><p>" + C.esc(p[s.key]) + "</p>";
      if (i === 1 && p.quote) {
        out += '<blockquote class="pull-quote">' + icon("quote") +
          "<span>" + C.esc(p.quote.text) + "</span>" +
          "<cite>" + C.esc(p.quote.cite) + "</cite></blockquote>";
      }
      if (i === 2 && p.gallery[1]) {
        out += "<figure>" + C.img(p.gallery[1], p.name + " — interior view") +
          "<figcaption>" + C.esc(p.name) + " — " + C.esc(p.location) + "</figcaption></figure>";
      }
      if (i === 4 && p.gallery[2]) {
        out += "<figure>" + C.img(p.gallery[2], p.name + " — detail view") +
          "<figcaption>Construction and material detail</figcaption></figure>";
      }
    });
    return out;
  }

  function asideMarkup() {
    return (
      '<div class="aside-card aside-card--glass">' +
      "<h3>On this page</h3>" +
      '<ul class="toc" data-toc>' +
      SECTIONS.map(function (s) {
        return '<li><a href="#' + s.id + '">' + s.title + "</a></li>";
      }).join("") +
      '<li><a href="#highlights">Project highlights</a></li>' +
      '<li><a href="#gallery">Gallery</a></li>' +
      "</ul></div>" +
      '<div class="aside-card">' +
      "<h3>Project facts</h3>" +
      '<ul class="aside-list">' +
      '<li><span class="k">Client</span><span class="v">' + C.esc(p.client) + "</span></li>" +
      '<li><span class="k">Location</span><span class="v">' + C.esc(p.location) + "</span></li>" +
      '<li><span class="k">Type</span><span class="v">' + C.esc(p.type) + "</span></li>" +
      '<li><span class="k">Area</span><span class="v">' + C.esc(p.area) + "</span></li>" +
      '<li><span class="k">Duration</span><span class="v">' + C.esc(p.duration) + "</span></li>" +
      '<li><span class="k">Completed</span><span class="v">' + p.year + "</span></li>" +
      "</ul>" +
      '<h3 class="mt-8">Services provided</h3>' +
      '<div class="chip-row">' + p.servicesUsed.map(function (s) {
        var svc = D.services.filter(function (x) { return x.name === s; })[0];
        return svc
          ? '<a class="tag" href="service-detail.html?id=' + svc.id + '">' + C.esc(s) + "</a>"
          : '<span class="tag">' + C.esc(s) + "</span>";
      }).join("") + "</div></div>" +
      '<div class="aside-card" style="background:var(--green-tint);border-color:var(--green-line)">' +
      '<h3 style="color:var(--green)">Planning something similar?</h3>' +
      '<p class="small" style="margin-bottom:16px">We will tell you honestly whether your brief, site and budget fit together.</p>' +
      '<a class="btn btn--primary btn--sm btn--block" href="contact.html">Start Your Project' +
      icon("arrow-right") + "</a></div>"
    );
  }

  function highlightsMarkup() {
    return (
      '<section class="section section--tint" id="highlights" aria-labelledby="highlightsTitle">' +
      '<div class="container">' +
      '<div class="section-head reveal"><span class="eyebrow">Measured outcome</span>' +
      '<h2 id="highlightsTitle">Project highlights</h2></div>' +
      '<div class="highlight-grid">' +
      p.highlights.map(function (h, i) {
        return '<div class="highlight reveal" data-reveal-delay="' + (i + 1) + '">' +
          '<div class="highlight__value">' + C.esc(h.value) + "</div>" +
          '<div class="highlight__label">' + C.esc(h.label) + "</div></div>";
      }).join("") +
      "</div></div></section>"
    );
  }

  function galleryMarkup() {
    var mods = ["gallery-item--wide", "", "", "gallery-item--tall", "", "gallery-item--wide"];
    return (
      '<section class="section" id="gallery" aria-labelledby="galleryTitle">' +
      '<div class="container">' +
      '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
      '<span class="eyebrow">Gallery</span><h2 id="galleryTitle">The finished building</h2></div>' +
      '<p class="small">Click any image to enlarge</p></div>' +
      '<div class="gallery-grid" data-lightbox-group>' +
      p.gallery.map(function (src, i) {
        return '<button class="gallery-item ' + (mods[i] || "") +
          '" type="button" data-lightbox-item aria-label="Enlarge image ' + (i + 1) + '">' +
          C.img(src, p.name + " — view " + (i + 1)) + "</button>";
      }).join("") +
      "</div></div></section>"
    );
  }

  function relatedMarkup() {
    return (
      '<section class="section related-strip" aria-labelledby="relatedTitle">' +
      '<div class="container">' +
      '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
      '<span class="eyebrow">Keep exploring</span><h2 id="relatedTitle">Related projects</h2></div>' +
      '<a class="btn btn--ghost" href="completed-projects.html">All projects' + icon("arrow-right") + "</a></div>" +
      '<div class="project-grid">' +
      related.map(function (r, i) { return C.projectCard(r, i * 60); }).join("") +
      "</div>" +
      '<div class="next-prev">' +
      '<a href="completed-project-detail.html?id=' + prev.id + '">' +
      '<span class="dir">Previous project</span><span class="name">' + C.esc(prev.name) + "</span></a>" +
      '<a href="completed-project-detail.html?id=' + next.id + '">' +
      '<span class="dir">Next project</span><span class="name">' + C.esc(next.name) + "</span></a>" +
      "</div></div></section>"
    );
  }

  /* ------------------------------------------------------------ render --- */
  root.innerHTML =
    '<section class="detail-hero">' +
    '<div class="container container--wide">' +
    '<nav class="breadcrumbs" aria-label="Breadcrumb">' +
    '<a href="index.html">Home</a>' + icon("chevron-right") +
    '<a href="completed-projects.html">Completed Projects</a>' + icon("chevron-right") +
    '<span aria-current="page">' + C.esc(p.name) + "</span></nav>" +
    '<div class="detail-hero__media">' + C.img(p.cover, p.name + " — completed project in " + p.city) +
    '<div class="detail-hero__overlay">' +
    '<div class="detail-hero__tags">' +
    '<span class="badge badge--glass">' + C.esc(p.type) + "</span>" +
    '<span class="badge badge--glass">Completed ' + p.year + "</span>" +
    '<span class="badge badge--glass">' + C.esc(p.area) + "</span></div>" +
    "<h1>" + C.esc(p.name) + "</h1>" +
    '<p class="detail-hero__loc">' + icon("map-pin") + C.esc(p.location) + "</p>" +
    "</div></div>" +
    metaStrip() +
    "</div></section>" +

    '<section class="section">' +
    '<div class="container"><div class="detail-layout">' +
    '<div class="detail-body">' + bodyMarkup() + "</div>" +
    '<aside class="detail-aside">' + asideMarkup() + "</aside>" +
    "</div></div></section>" +

    highlightsMarkup() +
    galleryMarkup() +
    relatedMarkup() +

    '<section class="section section--flush-bottom"><div class="container">' +
    '<div class="cta-band reveal reveal--scale"><div class="cta-band__inner"><div>' +
    '<span class="eyebrow">Next steps</span><h2>Start your project</h2>' +
    "<p>Every case study on this site began with a first conversation that cost nothing. " +
    "Tell us what you are trying to build.</p></div>" +
    '<div class="cta-band__actions">' +
    '<a class="btn btn--light btn--lg" href="contact.html">Start Your Project' + icon("arrow-right") + "</a>" +
    '<a class="btn btn--outline-light btn--lg" href="services.html">See our services</a>' +
    "</div></div></div></div></section>";

  U.guardImages(root);
  U.observeReveals(root);
  U.initLightboxGroups(root);

  /* TOC scroll-spy needs re-init after injection */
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
