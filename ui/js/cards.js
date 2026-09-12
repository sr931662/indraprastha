/* ==========================================================================
   Card renderers shared across listing pages, home and search.
   Every card is a string template so a page can build a grid in one pass.
   ========================================================================== */
(function (global) {
  "use strict";

  var D = global.DATA;
  var icon = global.icon;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function img(src, alt, cls) {
    return '<img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async"' +
      (cls ? ' class="' + cls + '"' : "") + ">";
  }

  function statusBadge(status) {
    var meta = D.STATUS_META[status];
    if (!meta) return "";
    return '<span class="badge badge--' + status + '">' + meta.label + "</span>";
  }

  /* ------------------------------------------------------- project card -- */
  function projectCard(p, delay) {
    var href = "completed-project-detail.html?id=" + p.id;
    return (
      '<article class="project-card card-enter"' + (delay ? ' style="animation-delay:' + delay + 'ms"' : "") + ">" +
      '<div class="project-card__media">' +
      img(p.cover, p.name + " — " + p.type + " project in " + p.city) +
      '<span class="project-card__cat badge badge--glass">' + esc(p.type) + "</span>" +
      '<div class="project-card__overlay">' +
      '<a class="project-card__view" href="' + href + '" tabindex="-1" aria-hidden="true">View Project' + icon("arrow-right") + "</a>" +
      "</div></div>" +
      '<div class="project-card__body">' +
      '<div class="project-card__meta"><span>' + esc(p.city) + "</span><span>" + p.year + "</span></div>" +
      '<h3 class="project-card__title"><a href="' + href + '">' + esc(p.name) + "</a></h3>" +
      '<p class="small" style="margin:0">' + esc(p.excerpt) + "</p>" +
      '<div class="project-card__foot"><span>' + esc(p.area) + "</span>" +
      '<span class="link-arrow">View Project' + icon("arrow-right") + "</span></div>" +
      "</div></article>"
    );
  }

  /* ------------------------------------------------------ property card -- */
  var AMENITY_ICONS = {
    Clubhouse: "clubhouse",
    "Swimming Pool": "pool",
    Gymnasium: "gym",
    "Landscaped Park": "park",
    "24×7 Security": "security",
    "Solar Power": "solar",
    "EV Charging": "parking",
    "Rainwater Harvesting": "water",
    "Covered Parking": "parking",
    "High-Speed Lifts": "elevator",
    Cafeteria: "clubhouse"
  };

  function amenityIcon(name) {
    return AMENITY_ICONS[name] || "check";
  }

  function propertyCard(p, delay) {
    var href = "turnkey-project-detail.html?id=" + p.id;
    var cta = D.CTA_BY_STATUS[p.status];
    var amenities = p.amenities.slice(0, 3).map(function (a) {
      return '<span class="amenity-pill">' + icon(amenityIcon(a)) + esc(a) + "</span>";
    }).join("");
    var extra = p.amenities.length > 3
      ? '<span class="amenity-pill">+' + (p.amenities.length - 3) + " more</span>" : "";

    return (
      '<article class="property-card card-enter"' + (delay ? ' style="animation-delay:' + delay + 'ms"' : "") + ">" +
      '<div class="property-card__media">' +
      img(p.cover, p.name + " — " + p.propertyType + " in " + p.location) +
      '<div class="property-card__badges">' + statusBadge(p.status) +
      '<span class="property-card__stage">' + esc(p.possession) + "</span></div>" +
      "</div>" +
      '<div class="property-card__body">' +
      '<div class="property-card__head">' +
      '<h3 class="property-card__title"><a href="' + href + '">' + esc(p.name) + "</a></h3>" +
      '<span class="property-card__loc">' + icon("map-pin") + esc(p.location) + "</span>" +
      "</div>" +
      '<dl class="property-specs">' +
      "<div><dt>Type</dt><dd>" + esc(p.propertyType) + "</dd></div>" +
      "<div><dt>Configuration</dt><dd>" + esc(p.configurations.join(" · ")) + "</dd></div>" +
      "<div><dt>Area</dt><dd>" + esc(p.areaRange) + "</dd></div>" +
      "<div><dt>Possession</dt><dd>" + esc(p.possession) + "</dd></div>" +
      "</dl>" +
      '<div class="property-card__amenities">' + amenities + extra + "</div>" +
      '<div class="property-card__price">' +
      (p.status === "sold-out"
        ? '<span class="amount" style="color:var(--text-muted)">Sold out</span>'
        : '<span class="from">Starting</span><span class="amount">' + esc(p.priceLabel) + "</span>") +
      "</div>" +
      '<div class="property-card__actions">' +
      '<a class="btn btn--primary btn--sm" href="' + href + '">View Project</a>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-enquire="' + esc(p.id) + '">' +
      esc(cta ? cta.label : "Enquire") + "</button>" +
      "</div></div></article>"
    );
  }

  /* ---------------------------------------------------------- blog card -- */
  function blogCard(b, delay) {
    var href = "blog-detail.html?id=" + b.id;
    return (
      '<article class="blog-card card-enter"' + (delay ? ' style="animation-delay:' + delay + 'ms"' : "") + ">" +
      '<a class="blog-card__media" href="' + href + '" tabindex="-1" aria-hidden="true">' +
      img(b.cover, b.title) +
      '<span class="blog-card__cat badge badge--glass">' + esc(b.category) + "</span></a>" +
      '<h3 class="blog-card__title"><a href="' + href + '">' + esc(b.title) + "</a></h3>" +
      '<p class="blog-card__excerpt">' + esc(b.excerpt) + "</p>" +
      '<div class="blog-card__meta"><span>' + D.formatDate(b.date) + "</span>" +
      '<span class="dot"></span><span>' + b.readTime + " min read</span></div>" +
      "</article>"
    );
  }

  /* ------------------------------------------------------- service card -- */
  function serviceCard(s, delay) {
    var href = "service-detail.html?id=" + s.id;
    return (
      '<article class="service-card card-enter"' + (delay ? ' style="animation-delay:' + delay + 'ms"' : "") + ">" +
      '<span class="service-card__icon">' + icon(s.icon) + "</span>" +
      "<h3><a href=\"" + href + '">' + esc(s.name) + "</a></h3>" +
      "<p>" + esc(s.summary) + "</p>" +
      '<ul class="service-card__list">' +
      s.points.map(function (pt) { return "<li>" + esc(pt) + "</li>"; }).join("") +
      "</ul>" +
      '<div class="service-card__foot"><a class="link-arrow" href="' + href + '">Explore service' +
      icon("arrow-right") + "</a></div></article>"
    );
  }

  /* ----------------------------------------------------------- job card -- */
  function jobCard(j, delay) {
    var href = "job-detail.html?id=" + j.id;
    return (
      '<article class="job-card card-enter"' + (delay ? ' style="animation-delay:' + delay + 'ms"' : "") + ">" +
      '<div class="job-card__main">' +
      '<h3 class="job-card__title"><a href="' + href + '">' + esc(j.title) + "</a></h3>" +
      '<div class="job-card__meta">' +
      "<span>" + icon("briefcase") + esc(j.department) + "</span>" +
      "<span>" + icon("map-pin") + esc(j.location) + "</span>" +
      "<span>" + icon("clock") + esc(j.type) + "</span>" +
      "<span>" + icon("award") + esc(j.experience) + "</span>" +
      "</div></div>" +
      '<div class="job-card__side">' +
      '<span class="job-card__posted">' + D.relativeDate(j.posted) + "</span>" +
      '<a class="btn btn--ghost btn--sm" href="' + href + '">View Role' + icon("arrow-right") + "</a>" +
      "</div></article>"
    );
  }

  /* ------------------------------------------------------- plan card ---- */
  function stars(rating) {
    return '<span class="plan-rating">' + icon("star") + rating.toFixed(1) + "</span>";
  }

  function planCard(p, delay) {
    var href = "floor-plan-detail.html?id=" + p.id;
    var owned = D.isOwned(p.id);
    var svg = window.FLOORPLAN
      ? window.FLOORPLAN.render(p, { locked: !owned, mode: "thumb" })
      : "";

    return (
      '<article class="plan-card card-enter"' + (delay ? ' style="animation-delay:' + delay + 'ms"' : "") + ">" +
      '<div class="plan-card__canvas fp-sheet' + (owned ? "" : " fp-protected") + '">' +
      (owned ? svg : '<div class="fp-blur--soft">' + svg + "</div>") +
      (owned ? "" : '<div class="fp-watermark" data-mark="' + esc(p.code) + " PREVIEW " + '"></div>') +
      '<span class="fp-lock-badge' + (owned ? " fp-lock-badge--owned" : "") + '">' +
      icon(owned ? "check-circle" : "security") + (owned ? "Licensed" : "Preview") + "</span>" +
      '<span class="plan-card__code">' + esc(p.code) + "</span>" +
      "</div>" +

      '<div class="plan-card__body">' +
      '<div class="flex-between" style="align-items:flex-start">' +
      '<h3 class="plan-card__title"><a href="' + href + '">' + esc(p.name) + "</a></h3>" +
      stars(p.rating) +
      "</div>" +
      '<span class="plan-card__type">' + icon("building") + esc(p.infrastructure) + " · " + esc(p.style) + "</span>" +

      '<dl class="plan-specs">' +
      "<div><dt>Surface area</dt><dd>" + p.builtUpArea.toLocaleString("en-IN") + " sq.ft.</dd></div>" +
      "<div><dt>Dimensions</dt><dd>" + p.dim.w + " × " + p.dim.d + " ft</dd></div>" +
      "<div><dt>Flooring</dt><dd>" + esc(p.flooring[0]) +
      (p.flooring.length > 1 ? " +" + (p.flooring.length - 1) : "") + "</dd></div>" +
      "<div><dt>Configuration</dt><dd>" +
      (p.bedrooms ? p.bedrooms + " BHK · " : "") + p.floors + (p.floors > 1 ? " levels" : " level") +
      "</dd></div>" +
      "</dl>" +

      '<div class="plan-card__formats">' +
      p.formats.map(function (f) { return '<span class="format-chip">' + f + "</span>"; }).join("") +
      "</div>" +

      '<div class="plan-card__foot">' +
      '<span class="plan-price">' +
      (owned
        ? '<span class="amount">Licensed</span><span class="note">Full set available</span>'
        : '<span class="amount">' + D.formatINR(p.price) + '</span>' +
          '<span class="note"><span class="mrp">' + D.formatINR(p.mrp) + "</span> · " + p.sales + " sold</span>") +
      "</span>" +
      '<a class="btn btn--primary btn--sm" href="' + href + '">' +
      (owned ? "Open plan" : "View &amp; unlock") + "</a>" +
      "</div></div></article>"
    );
  }

  /* ------------------------------------------------------- search result -- */
  var TYPE_LABEL = {
    project: "Completed Project",
    turnkey: "Turn-Key Project",
    blog: "Journal",
    service: "Service"
  };

  function highlight(text, term) {
    if (!term) return esc(text);
    var safe = esc(text);
    try {
      var re = new RegExp("(" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      return safe.replace(re, "<mark>$1</mark>");
    } catch (e) {
      return safe;
    }
  }

  function resultItem(r, term) {
    return (
      '<article class="result-item card-enter">' +
      '<div class="result-item__media">' + img(r.image, r.title) + "</div>" +
      '<div class="result-item__body">' +
      '<span class="mono-label">' + esc(TYPE_LABEL[r.kind] || r.kind) + "</span>" +
      '<h3><a href="' + esc(r.href) + '">' + highlight(r.title, term) + "</a></h3>" +
      "<p>" + highlight(r.excerpt, term) + "</p>" +
      "</div>" +
      '<div class="result-item__type"><a class="btn btn--ghost btn--sm" href="' + esc(r.href) + '">Open' +
      icon("arrow-right") + "</a></div></article>"
    );
  }

  /* ------------------------------------------------------- empty state --- */
  function emptyState(title, message, actionLabel, actionAttr, level) {
    var h = "h" + (level || 3);
    return (
      '<div class="empty-state">' +
      '<span class="empty-state__icon">' + icon("search") + "</span>" +
      "<" + h + ">" + esc(title) + "</" + h + "><p>" + esc(message) + "</p>" +
      (actionLabel
        ? '<button class="btn btn--ghost btn--sm mt-4" type="button" ' + (actionAttr || "") + ">" +
          esc(actionLabel) + "</button>"
        : "") +
      "</div>"
    );
  }

  global.CARDS = {
    esc: esc,
    img: img,
    statusBadge: statusBadge,
    amenityIcon: amenityIcon,
    projectCard: projectCard,
    planCard: planCard,
    propertyCard: propertyCard,
    blogCard: blogCard,
    serviceCard: serviceCard,
    jobCard: jobCard,
    resultItem: resultItem,
    emptyState: emptyState,
    TYPE_LABEL: TYPE_LABEL
  };
})(window);
