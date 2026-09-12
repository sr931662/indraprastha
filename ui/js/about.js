/* ==========================================================================
   About page — stats, timeline, values, team.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  qsa("[data-icon]").forEach(function (el) { el.innerHTML = icon(el.dataset.icon); });

  var stats = qs("[data-about-stats]");
  if (stats) {
    stats.innerHTML = D.stats.map(function (s) {
      return '<div class="stat"><span class="stat__value" data-count="' + s.value +
        '" data-suffix="' + s.suffix + '">0</span><span class="stat__label">' + s.label + "</span></div>";
    }).join("");
    U.initCounters(stats);
  }

  var timeline = qs("[data-timeline]");
  if (timeline) {
    timeline.innerHTML = D.timeline.map(function (t, i) {
      return '<div class="timeline__item reveal" data-reveal-delay="' + Math.min(i + 1, 6) + '">' +
        '<div class="timeline__year">' + t.year + "</div>" +
        "<div><h3>" + C.esc(t.title) + "</h3><p>" + C.esc(t.desc) + "</p></div></div>";
    }).join("");
  }

  var values = qs("[data-values]");
  if (values) {
    values.innerHTML = D.values.map(function (v, i) {
      return '<article class="value-card reveal" data-reveal-delay="' + Math.min(i + 1, 4) + '">' +
        '<div class="value-card__num">' + String(i + 1).padStart(2, "0") + "</div>" +
        "<h3>" + C.esc(v.title) + "</h3><p>" + C.esc(v.desc) + "</p></article>";
    }).join("");
  }

  var team = qs("[data-team]");
  if (team) {
    team.innerHTML = D.team.map(function (m, i) {
      return '<article class="team-card reveal" data-reveal-delay="' + Math.min(i + 1, 6) + '">' +
        '<div class="team-card__media">' + C.img(m.img, m.name + " — " + m.role) + "</div>" +
        "<div><h3>" + C.esc(m.name) + '</h3><span class="role">' + C.esc(m.role) + "</span></div></article>";
    }).join("");
  }

  U.guardImages();
  U.observeReveals();
})();
