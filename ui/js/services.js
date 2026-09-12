/* ==========================================================================
   Services listing.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI;

  var grid = U.qs("[data-all-services]");
  if (grid) {
    grid.innerHTML = D.services.map(function (s, i) {
      return C.serviceCard(s, i * 50);
    }).join("");
  }

  var process = U.qs("[data-process]");
  if (process) {
    process.innerHTML = D.processSteps.map(function (s, i) {
      return '<div class="process-step reveal" data-reveal-delay="' + Math.min(i + 1, 6) + '">' +
        '<div class="process-step__num">STEP ' + String(i + 1).padStart(2, "0") + "</div>" +
        "<h3>" + s.title + "</h3><p>" + s.desc + "</p></div>";
    }).join("");
  }

  U.observeReveals();
  U.guardImages();
})();
