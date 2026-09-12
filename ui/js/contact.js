/* ==========================================================================
   Contact page — office tabs, icon slots, enquiry deep-link, socials.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  /* Icon slots */
  qsa("[data-icon]").forEach(function (el) { el.innerHTML = icon(el.dataset.icon); });

  /* Error messages get the alert glyph prepended so validation matches the
     markup that forms.js expects elsewhere. */
  qsa(".field__error[data-error]").forEach(function (el) {
    el.insertAdjacentHTML("afterbegin", icon("alert"));
  });

  /* ------------------------------------------------------- office tabs --- */
  var tabs = qs("[data-tabs]");
  var panels = qs("[data-office-panels]");

  if (tabs && panels) {
    tabs.innerHTML = D.offices.map(function (o, i) {
      return '<button class="tab' + (i === 0 ? " is-active" : "") + '" type="button" role="tab" ' +
        'aria-selected="' + (i === 0) + '" data-tab="' + o.id + '">' + o.city +
        (o.label === "Head Office" ? " · HQ" : "") + "</button>";
    }).join("");

    panels.innerHTML = D.offices.map(function (o, i) {
      return '<div class="tab-panel' + (i === 0 ? " is-active" : "") + '" data-tab-panel="' + o.id + '">' +
        '<div class="contact-panel mt-6">' +
        '<div class="flex items-center gap-3 mb-6">' +
        '<span class="badge badge--neutral">' + o.label + "</span>" +
        '<span class="mono-label">' + o.city + "</span></div>" +
        '<div class="contact-info">' +
        '<div class="contact-info__row"><span class="contact-info__icon">' + icon("map-pin") + "</span>" +
        "<div><h3>Address</h3><p>" + C.esc(o.address) + "</p></div></div>" +
        '<div class="contact-info__row"><span class="contact-info__icon">' + icon("phone") + "</span>" +
        '<div><h3>Phone</h3><a href="tel:' + o.phone.replace(/\s/g, "") + '">' + o.phone + "</a></div></div>" +
        '<div class="contact-info__row"><span class="contact-info__icon">' + icon("mail") + "</span>" +
        '<div><h3>Email</h3><a href="mailto:' + o.email + '">' + o.email + "</a></div></div>" +
        '<div class="contact-info__row"><span class="contact-info__icon">' + icon("clock") + "</span>" +
        "<div style=\"flex:1\"><h3>Working hours</h3>" +
        '<div class="hours-list mt-4">' +
        o.hours.map(function (h) {
          return '<div class="hours-list__row' + (h.closed ? " is-closed" : "") + '">' +
            '<span class="day">' + h.day + '</span><span class="time">' + h.time + "</span></div>";
        }).join("") +
        "</div></div></div>" +
        "</div></div></div>";
    }).join("");

    U.initTabs();
  }

  /* ---------------------------------------------------------- socials ---- */
  var socials = qs("[data-socials]");
  if (socials) {
    socials.innerHTML = [
      ["linkedin", "LinkedIn"], ["instagram", "Instagram"],
      ["facebook", "Facebook"], ["youtube", "YouTube"]
    ].map(function (s) {
      return '<a href="#" aria-label="' + s[1] + '" rel="noopener" ' +
        'style="border-color:var(--border-strong);color:var(--text-2)">' + icon(s[0]) + "</a>";
    }).join("");
  }

  /* ------------------------------------------- deep-link the enquiry type -- */
  var enquiry = U.param("enquiry");
  if (enquiry) {
    var sel = qs("#cEnquiry");
    if (sel) {
      var match = Array.prototype.slice.call(sel.options).filter(function (o) {
        return o.value.toLowerCase() === enquiry.toLowerCase();
      })[0];
      if (match) sel.value = match.value;
      else {
        var msg = qs("#cMessage");
        if (msg) msg.value = "I would like to discuss " + enquiry + ".\n\n";
      }
    }
  }

  var project = U.param("project");
  if (project) {
    var msgEl = qs("#cMessage");
    var typeSel = qs("#cEnquiry");
    if (typeSel) typeSel.value = "Property Enquiry";
    if (msgEl) msgEl.value = "I am interested in " + project + ".\n\n";
  }

  U.observeReveals();
  U.guardImages();
})();
