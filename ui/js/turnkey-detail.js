/* ==========================================================================
   Turn-key project detail — gallery, specs, configurations, floor plans,
   progress, FAQ and a status-driven enquiry flow.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;

  var root = document.querySelector("[data-turnkey-detail]");
  if (!root) return;

  var id = U.param("id") || D.turnkeyProjects[0].id;
  var p = D.byId(D.turnkeyProjects, id);

  if (!p) {
    root.innerHTML =
      '<section class="section" style="padding-top:calc(var(--nav-h) + 80px)"><div class="container">' +
      '<h1 class="sr-only">Not found</h1>' +
      C.emptyState("Development not found", "We could not find that project. It may have completed and been archived.", null, null, 2) +
      '<div class="text-center mt-8"><a class="btn btn--primary" href="turnkey-projects.html">' +
      "Back to turn-key projects" + icon("arrow-right") + "</a></div></div></section>";
    return;
  }

  document.title = p.name + " — " + p.location + " — Indraprastha";
  var metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", p.excerpt);

  var cta = D.CTA_BY_STATUS[p.status];
  var statusMeta = D.STATUS_META[p.status];

  /* --------------------------------------------------- floor plan SVG --- */
  function floorPlan(config) {
    var beds = parseInt(config, 10);
    if (isNaN(beds)) beds = 3;
    beds = Math.max(2, Math.min(5, beds));

    var W = 560, H = 400, m = 26;
    var g = [];

    function room(x, y, w, h, label, sub) {
      g.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
        '" fill="rgba(46,90,50,.04)" stroke="#2e5a32" stroke-opacity=".45" stroke-width="1.4"/>');
      g.push('<text x="' + (x + w / 2) + '" y="' + (y + h / 2 - 2) +
        '" text-anchor="middle" font-size="11" font-weight="600" fill="#33413a">' + label + "</text>");
      if (sub) {
        g.push('<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 13) +
          '" text-anchor="middle" font-size="9" fill="#6b7a70">' + sub + "</text>");
      }
    }

    var innerW = W - m * 2, innerH = H - m * 2;
    var leftW = Math.round(innerW * 0.46);
    var rightW = innerW - leftW;

    /* Living / dining block */
    room(m, m, leftW, Math.round(innerH * 0.54), "Living / Dining", "5.8 × 4.2 m");
    room(m, m + Math.round(innerH * 0.54), Math.round(leftW * 0.55), Math.round(innerH * 0.46), "Kitchen", "3.2 × 2.8 m");
    room(m + Math.round(leftW * 0.55), m + Math.round(innerH * 0.54), leftW - Math.round(leftW * 0.55), Math.round(innerH * 0.46), "Utility", "");

    /* Bedrooms stacked on the right */
    var bedH = Math.round(innerH / beds);
    for (var i = 0; i < beds; i++) {
      var label = i === 0 ? "Master Bedroom" : "Bedroom " + (i + 1);
      var sub = i === 0 ? "4.2 × 3.6 m" : "3.6 × 3.2 m";
      room(m + leftW, m + i * bedH, rightW, i === beds - 1 ? innerH - bedH * (beds - 1) : bedH, label, sub);
    }

    /* Envelope + dimension line */
    g.push('<rect x="' + m + '" y="' + m + '" width="' + innerW + '" height="' + innerH +
      '" fill="none" stroke="#2e5a32" stroke-width="3"/>');
    g.push('<line x1="' + m + '" y1="' + (H - 10) + '" x2="' + (W - m) + '" y2="' + (H - 10) +
      '" stroke="#6b7a70" stroke-width="1" stroke-dasharray="3 3"/>');
    g.push('<text x="' + W / 2 + '" y="' + (H - 14) +
      '" text-anchor="middle" font-size="9.5" fill="#6b7a70">Indicative plan — not to scale</text>');

    return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Indicative floor plan for ' +
      C.esc(config) + '" xmlns="http://www.w3.org/2000/svg" font-family="Inter, sans-serif">' +
      g.join("") + "</svg>";
  }

  /* ------------------------------------------------------------ blocks --- */
  function heroGallery() {
    var g = p.gallery;
    return (
      '<div class="tk-hero" data-lightbox-group>' +
      '<button class="tk-hero__main" type="button" data-lightbox-item aria-label="Enlarge main image">' +
      C.img(g[0], p.name + " — main view") + "</button>" +
      '<div class="tk-hero__side">' +
      '<button class="tk-hero__thumb" type="button" data-lightbox-item aria-label="Enlarge image 2">' +
      C.img(g[1], p.name + " — view 2") + "</button>" +
      '<button class="tk-hero__thumb" type="button" data-lightbox-item aria-label="View all images">' +
      C.img(g[2], p.name + " — view 3") +
      '<span class="tk-hero__more">+' + (g.length - 3) + " more</span></button>" +
      "</div>" +
      g.slice(3).map(function (src, i) {
        return '<button class="hidden" type="button" data-lightbox-item aria-hidden="true" tabindex="-1" ' +
          'aria-label="Additional gallery image">' +
          C.img(src, p.name + " — view " + (i + 4)) + "</button>";
      }).join("") +
      "</div>"
    );
  }

  function summaryBar() {
    var secondary = p.status === "sold-out"
      ? '<a class="btn btn--ghost" href="turnkey-projects.html">Browse all projects</a>'
      : '<a class="btn btn--ghost" href="#enquiry">Send an enquiry</a>';

    return (
      '<div class="tk-summary">' +
      "<div>" +
      '<div class="detail-hero__tags mb-4">' + C.statusBadge(p.status) +
      '<span class="tag tag--plain">' + C.esc(p.propertyType) + "</span>" +
      '<span class="tag tag--plain">' + C.esc(p.stage) + "</span></div>" +
      '<h1 style="margin-bottom:8px;font-size:clamp(1.9rem,3.4vw,2.8rem)">' + C.esc(p.name) + "</h1>" +
      '<p class="property-card__loc" style="font-size:.95rem">' + icon("map-pin") + C.esc(p.location) + "</p>" +
      "</div>" +
      '<div class="tk-summary__price">' +
      (p.status === "sold-out"
        ? '<div class="amount" style="color:var(--text-muted)">Fully sold</div>' +
          '<div class="note">Completed and handed over</div>'
        : '<div class="note">Starting from</div><div class="amount">' + C.esc(p.priceLabel) + "</div>" +
          '<div class="note">' + C.esc(p.areaRange) + " · " + C.esc(p.possession) + "</div>") +
      '<div class="tk-summary__actions">' +
      '<button class="btn btn--primary" type="button" data-enquire="' + p.id + '">' +
      C.esc(cta.label) + icon("arrow-right") + "</button>" + secondary +
      "</div></div></div>"
    );
  }

  function overviewSection() {
    return (
      '<section class="section" id="overview"><div class="container">' +
      '<div class="detail-layout"><div class="detail-body">' +
      "<h2>Overview</h2><p>" + C.esc(p.overview) + "</p>" +
      '<h2 id="architecture">Architecture</h2><p>' + C.esc(p.architecture) + "</p>" +
      "<figure>" + C.img(p.gallery[3] || p.gallery[0], p.name + " — architectural view") +
      "<figcaption>" + C.esc(p.name) + " — " + C.esc(p.location) + "</figcaption></figure>" +
      '<h2 id="specifications">Specifications</h2>' +
      '<div class="table-wrap"><table class="data-table">' +
      "<caption class=\"sr-only\">Construction specifications</caption>" +
      "<tbody>" + p.specifications.map(function (s) {
        return "<tr><td style=\"width:34%\"><strong>" + C.esc(s.k) + "</strong></td><td>" + C.esc(s.v) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      "</div>" +
      '<aside class="detail-aside">' +
      '<div class="aside-card aside-card--glass"><h3>On this page</h3>' +
      '<ul class="toc" data-toc>' +
      [["overview", "Overview"], ["architecture", "Architecture"], ["specifications", "Specifications"],
       ["configurations", "Configurations & pricing"], ["amenities", "Amenities"],
       ["location", "Location advantages"], ["floorplans", "Floor plans"],
       ["progress", "Development progress"], ["faq", "FAQ"], ["enquiry", "Enquiry"]]
        .map(function (t) { return '<li><a href="#' + t[0] + '">' + t[1] + "</a></li>"; }).join("") +
      "</ul></div>" +
      '<div class="aside-card"><h3>At a glance</h3><ul class="aside-list">' +
      '<li><span class="k">Status</span><span class="v">' + statusMeta.label + "</span></li>" +
      '<li><span class="k">Type</span><span class="v">' + C.esc(p.propertyType) + "</span></li>" +
      '<li><span class="k">Configurations</span><span class="v">' + C.esc(p.configurations.join(", ")) + "</span></li>" +
      '<li><span class="k">Area</span><span class="v">' + C.esc(p.areaRange) + "</span></li>" +
      '<li><span class="k">Total units</span><span class="v">' + p.units + "</span></li>" +
      '<li><span class="k">Available</span><span class="v">' + (p.unitsAvailable || "None") + "</span></li>" +
      '<li><span class="k">Possession</span><span class="v">' + C.esc(p.possession) + "</span></li>" +
      "</ul></div>" +
      '<div class="aside-card" style="background:var(--green-tint);border-color:var(--green-line)">' +
      '<h3 style="color:var(--green)">' + C.esc(cta.label) + "</h3>" +
      '<p class="small" style="margin-bottom:16px">Speak to the team that designed and built this development — not a call centre.</p>' +
      '<button class="btn btn--primary btn--sm btn--block" type="button" data-enquire="' + p.id + '">' +
      C.esc(cta.label) + "</button></div>" +
      "</aside></div></div></section>"
    );
  }

  function configSection() {
    return (
      '<section class="section section--tint" id="configurations"><div class="container">' +
      '<div class="section-head reveal"><span class="eyebrow">Availability</span>' +
      "<h2>Configurations &amp; pricing</h2>" +
      '<p class="lead">All prices are base prices exclusive of registration, stamp duty and statutory charges.</p></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      "<th>Configuration</th><th>Carpet / built-up area</th><th>Plot</th><th>Price</th><th>Availability</th>" +
      "</tr></thead><tbody>" +
      p.configTable.map(function (c) {
        return "<tr><td><strong>" + C.esc(c.config) + "</strong></td><td>" + C.esc(c.area) + "</td>" +
          "<td>" + C.esc(c.plot) + "</td><td><strong>" + C.esc(c.price) + "</strong></td>" +
          "<td>" + (/sold/i.test(c.availability)
            ? '<span class="badge badge--sold-out">' + C.esc(c.availability) + "</span>"
            : '<span class="tag">' + C.esc(c.availability) + "</span>") + "</td></tr>";
      }).join("") +
      "</tbody></table></div>" +
      '<p class="small mt-6">' + icon("info") +
      " Prices shown are indicative for this prototype and are reviewed quarterly.</p>" +
      "</div></section>"
    );
  }

  function amenitySection() {
    return (
      '<section class="section" id="amenities"><div class="container">' +
      '<div class="section-head reveal"><span class="eyebrow">What is included</span><h2>Amenities</h2></div>' +
      '<div class="amenity-grid">' +
      p.amenities.map(function (a) {
        return '<div class="amenity-item">' + icon(C.amenityIcon(a)) + C.esc(a) + "</div>";
      }).join("") +
      "</div></div></section>"
    );
  }

  function locationSection() {
    return (
      '<section class="section section--surface" id="location"><div class="container">' +
      '<div class="intro-grid">' +
      '<div class="reveal reveal--left">' +
      '<span class="eyebrow">Connectivity</span><h2>Location advantages</h2>' +
      '<p class="lead mb-8">Distances are measured by road from the site entrance.</p>' +
      '<div class="loc-list">' +
      p.locationAdvantages.map(function (l) {
        return '<div class="loc-item"><span class="name">' + icon("map-pin") + C.esc(l.name) + "</span>" +
          '<span class="dist">' + C.esc(l.dist) + "</span></div>";
      }).join("") +
      "</div></div>" +
      '<div class="map-placeholder reveal reveal--right">' +
      '<span class="map-placeholder__grid"></span>' +
      '<span class="map-placeholder__road" style="left:0;right:0;top:38%;height:12px"></span>' +
      '<span class="map-placeholder__road" style="top:0;bottom:0;left:62%;width:9px"></span>' +
      '<span class="map-placeholder__pin">' +
      '<span class="map-placeholder__dot">' + icon("map-pin") + "</span>" +
      '<span class="map-placeholder__label">' + C.esc(p.name) + " · " + C.esc(p.city) + "</span>" +
      "</span></div>" +
      "</div></div></section>"
    );
  }

  function floorPlanSection() {
    var configs = p.configTable.map(function (c) { return c; });
    return (
      '<section class="section section--tint" id="floorplans"><div class="container">' +
      '<div class="section-head reveal"><span class="eyebrow">Layouts</span><h2>Floor plans</h2>' +
      '<p class="lead">Indicative layouts for each configuration. Detailed dimensioned plans are shared on enquiry.</p></div>' +
      '<div class="floorplan-viewer">' +
      '<div class="floorplan-tabs" role="tablist" aria-label="Floor plan configurations">' +
      configs.map(function (c, i) {
        return '<button class="floorplan-tab' + (i === 0 ? " is-active" : "") +
          '" type="button" role="tab" aria-selected="' + (i === 0) + '" data-plan="' + i + '">' +
          "<strong>" + C.esc(c.config) + "</strong><span>" + C.esc(c.area) + "</span></button>";
      }).join("") +
      "</div>" +
      '<div class="floorplan-stage" data-plan-stage>' + floorPlan(configs[0].config) + "</div>" +
      "</div></div></section>"
    );
  }

  function progressSection() {
    return (
      '<section class="section" id="progress"><div class="container">' +
      '<div class="why-grid">' +
      '<div class="reveal reveal--left">' +
      '<span class="eyebrow">Transparency</span><h2>Development progress</h2>' +
      '<p class="lead">Updated at the end of every month from the site engineer\'s report — not from the marketing team.</p>' +
      '<div class="mt-8" style="display:flex;gap:12px;flex-wrap:wrap">' +
      C.statusBadge(p.status) + '<span class="tag tag--plain">' + C.esc(p.stage) + "</span>" +
      '<span class="tag tag--plain">Possession: ' + C.esc(p.possession) + "</span></div>" +
      (p.status === "under-development"
        ? '<p class="small mt-6">' + icon("info") + " Site visits run every Saturday with safety equipment provided.</p>"
        : "") +
      "</div>" +
      '<div class="progress-list reveal reveal--right">' +
      p.progressItems.map(function (it) {
        return '<div class="progress-row"><div class="progress-row__head">' +
          '<span class="label">' + C.esc(it.label) + '</span><span class="value">' + it.value + "%</span></div>" +
          '<div class="progress-track"><span class="progress-fill" data-value="' + it.value + '"></span></div></div>';
      }).join("") +
      "</div></div></div></section>"
    );
  }

  function gallerySection() {
    var mods = ["gallery-item--wide", "", "", "gallery-item--tall", "", "gallery-item--wide"];
    return (
      '<section class="section section--surface" id="gallery"><div class="container">' +
      '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
      '<span class="eyebrow">Gallery</span><h2>Images</h2></div>' +
      '<p class="small">Click any image to enlarge</p></div>' +
      '<div class="gallery-grid" data-lightbox-group>' +
      p.gallery.map(function (src, i) {
        return '<button class="gallery-item ' + (mods[i] || "") + '" type="button" data-lightbox-item ' +
          'aria-label="Enlarge image ' + (i + 1) + '">' + C.img(src, p.name + " — image " + (i + 1)) + "</button>";
      }).join("") +
      "</div></div></section>"
    );
  }

  function faqSection() {
    return (
      '<section class="section" id="faq"><div class="container container--narrow">' +
      '<div class="section-head reveal"><span class="eyebrow">Questions</span><h2>Frequently asked</h2></div>' +
      '<div class="accordion">' +
      p.faqs.map(function (f, i) {
        return '<div class="accordion__item' + (i === 0 ? " is-open" : "") + '">' +
          '<button class="accordion__trigger" type="button" aria-expanded="' + (i === 0) + '">' +
          C.esc(f.q) + '<span class="accordion__icon"></span></button>' +
          '<div class="accordion__panel"' + (i === 0 ? ' style="max-height:400px"' : "") + '>' +
          '<div class="accordion__panel-inner">' + C.esc(f.a) + "</div></div></div>";
      }).join("") +
      "</div></div></section>"
    );
  }

  function enquirySection() {
    var similar = D.turnkeyProjects.filter(function (o) {
      return o.id !== p.id && o.status !== "sold-out";
    }).slice(0, 3);

    if (p.status === "sold-out") {
      return (
        '<section class="section section--tint" id="enquiry"><div class="container">' +
        '<div class="section-head section-head--center reveal">' +
        '<span class="eyebrow">This development is sold out</span>' +
        "<h2>Explore similar projects</h2>" +
        '<p class="lead">' + C.esc(p.name) + " is complete and fully sold. These developments are closest in type, location and price.</p></div>" +
        '<div class="property-grid">' +
        similar.map(function (s, i) { return C.propertyCard(s, i * 60); }).join("") +
        "</div></div></section>"
      );
    }

    return (
      '<section class="section section--tint" id="enquiry"><div class="container">' +
      '<div class="contact-layout">' +
      '<div class="reveal reveal--left">' +
      '<span class="eyebrow">Next step</span><h2>' + C.esc(cta.label) + "</h2>" +
      '<p class="lead">Fill this in and a member of the development team — not a call centre — will get back to you within one working day.</p>' +
      '<div class="contact-info mt-10">' +
      '<div class="contact-info__row"><span class="contact-info__icon">' + icon("phone") + "</span>" +
      '<div><h3>Sales desk</h3><a href="tel:+911244567890">+91 124 456 7890</a></div></div>' +
      '<div class="contact-info__row"><span class="contact-info__icon">' + icon("mail") + "</span>" +
      '<div><h3>Email</h3><a href="mailto:sales@indraprastha.design">sales@indraprastha.design</a></div></div>' +
      '<div class="contact-info__row"><span class="contact-info__icon">' + icon("map-pin") + "</span>" +
      "<div><h3>Site office</h3><p>" + C.esc(p.location) + "</p></div></div>" +
      "</div></div>" +
      '<div class="contact-panel reveal reveal--right">' +
      '<form class="form" data-validate data-success-title="Enquiry received" ' +
      'data-success-message="Our development team will call you within one working day." novalidate>' +
      '<input type="hidden" name="project" value="' + C.esc(p.name) + '">' +
      '<div class="form-row">' +
      '<div class="field"><label for="tkName">Full name <span class="req">*</span></label>' +
      '<input id="tkName" name="name" type="text" required placeholder="Your name" autocomplete="name">' +
      '<span class="field__error">' + icon("alert") + "This field is required</span></div>" +
      '<div class="field"><label for="tkPhone">Phone <span class="req">*</span></label>' +
      '<input id="tkPhone" name="phone" type="tel" required placeholder="+91 90000 00000" autocomplete="tel">' +
      '<span class="field__error">' + icon("alert") + "Enter a valid phone number</span></div>" +
      "</div>" +
      '<div class="field"><label for="tkEmail">Email <span class="req">*</span></label>' +
      '<input id="tkEmail" name="email" type="email" required placeholder="you@example.com" autocomplete="email">' +
      '<span class="field__error">' + icon("alert") + "Enter a valid email address</span></div>" +
      '<div class="field"><label for="tkConfig">Configuration of interest</label>' +
      '<select id="tkConfig" name="configuration"><option value="">No preference</option>' +
      p.configTable.map(function (c) {
        return '<option value="' + C.esc(c.config) + '">' + C.esc(c.config) + " · " + C.esc(c.area) + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label>How would you like to proceed?</label>' +
      '<div class="radio-pills">' +
      ["Call me back", "Email me details", "Schedule a site visit"].map(function (o, i) {
        return '<label class="radio-pill"><input type="radio" name="preference" value="' + C.esc(o) + '"' +
          (i === 0 ? " checked" : "") + "><span>" + o + "</span></label>";
      }).join("") + "</div></div>" +
      '<div class="field"><label for="tkMsg">Message</label>' +
      '<textarea id="tkMsg" name="message" rows="4" placeholder="Anything specific you would like to know"></textarea></div>' +
      '<button class="btn btn--primary btn--block btn--lg" type="submit">' + C.esc(cta.label) +
      icon("arrow-right") + "</button>" +
      '<p class="small text-center" style="margin:0">This is a demonstration prototype — no data is transmitted.</p>' +
      "</form>" +
      '<div class="form-success" data-success>' +
      '<span class="form-success__check">' + icon("check") + "</span>" +
      "<h3>Thank you — enquiry received</h3>" +
      "<p>Our development team will be in touch within one working day. For anything urgent, call +91 124 456 7890.</p>" +
      '<a class="btn btn--ghost btn--sm" href="turnkey-projects.html">Browse other developments</a></div>' +
      "</div></div></div></section>"
    );
  }

  /* ------------------------------------------------------------ render --- */
  root.innerHTML =
    '<section class="detail-hero" style="padding-bottom:0">' +
    '<div class="container container--wide">' +
    '<nav class="breadcrumbs" aria-label="Breadcrumb">' +
    '<a href="index.html">Home</a>' + icon("chevron-right") +
    '<a href="turnkey-projects.html">Turn-Key Projects</a>' + icon("chevron-right") +
    '<span aria-current="page">' + C.esc(p.name) + "</span></nav>" +
    heroGallery() +
    summaryBar() +
    "</div></section>" +
    overviewSection() +
    configSection() +
    amenitySection() +
    locationSection() +
    floorPlanSection() +
    progressSection() +
    gallerySection() +
    faqSection() +
    enquirySection();

  /* ------------------------------------------------------------- bind ---- */
  U.guardImages(root);
  U.observeReveals(root);
  U.initLightboxGroups(root);
  U.initAccordions(root);
  U.initProgressBars(root);
  if (window.FORMS) {
    root.querySelectorAll("form[data-validate]").forEach(function (f) { window.FORMS.bind(f); });
  }

  /* Floor plan tabs */
  var planStage = root.querySelector("[data-plan-stage]");
  root.querySelectorAll("[data-plan]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      root.querySelectorAll("[data-plan]").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", String(on));
      });
      var cfg = p.configTable[+btn.dataset.plan];
      planStage.innerHTML = floorPlan(cfg.config);
    });
  });

  /* TOC scroll-spy */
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
