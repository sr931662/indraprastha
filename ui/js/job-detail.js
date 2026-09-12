/* ==========================================================================
   Job detail + application form.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;

  var root = document.querySelector("[data-job-detail]");
  if (!root) return;

  var id = U.param("id") || D.jobs[0].id;
  var j = D.byId(D.jobs, id);

  if (!j) {
    root.innerHTML =
      '<section class="section" style="padding-top:calc(var(--nav-h) + 80px)"><div class="container">' +
      '<h1 class="sr-only">Not found</h1>' +
      C.emptyState("Position not found", "This role may have been filled or withdrawn.", null, null, 2) +
      '<div class="text-center mt-8"><a class="btn btn--primary" href="careers.html">See open positions' +
      icon("arrow-right") + "</a></div></div></section>";
    return;
  }

  document.title = j.title + " — Careers — Indraprastha";
  var metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", j.summary);

  var others = D.jobs.filter(function (o) { return o.id !== j.id; }).slice(0, 3);

  function list(title, items, id_) {
    return "<h2" + (id_ ? ' id="' + id_ + '"' : "") + ">" + title + "</h2><ul>" +
      items.map(function (x) { return "<li>" + C.esc(x) + "</li>"; }).join("") + "</ul>";
  }

  var BENEFITS = [
    "Health cover extending to spouse, children and dependent parents",
    "Funded professional certification and study leave",
    "Annual books, courses and conference budget",
    "Scheduled site exposure written into every studio role",
    "Twice-yearly review against named project responsibility"
  ];

  root.innerHTML =
    '<section class="page-hero">' +
    '<div class="ambient"><span class="ambient__blob ambient__blob--green" ' +
    'style="width:460px;height:460px;top:-220px;right:-140px;opacity:.3"></span></div>' +
    '<div class="container page-hero__inner">' +
    '<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a>' +
    icon("chevron-right") + '<a href="careers.html">Careers</a>' + icon("chevron-right") +
    '<span aria-current="page">' + C.esc(j.title) + "</span></nav>" +
    '<div class="page-hero__copy">' +
    '<div class="chip-row mb-6">' +
    '<span class="tag">' + C.esc(j.department) + "</span>" +
    '<span class="tag tag--plain">' + C.esc(j.location) + "</span>" +
    '<span class="tag tag--plain">' + C.esc(j.type) + "</span>" +
    '<span class="tag tag--plain">' + C.esc(j.experience) + "</span></div>" +
    "<h1>" + C.esc(j.title) + "</h1>" +
    '<p class="lead">' + C.esc(j.summary) + "</p>" +
    '<div class="hero__actions mt-8" style="margin-bottom:0">' +
    '<a class="btn btn--primary btn--lg" href="#apply">Apply for this role' + icon("arrow-right") + "</a>" +
    '<a class="btn btn--ghost btn--lg" href="careers.html">All open roles</a></div>' +
    '<p class="small mt-6">Posted ' + D.relativeDate(j.posted) + " · " + D.formatDate(j.posted) + "</p>" +
    "</div></div></section>" +

    '<section class="section"><div class="container"><div class="detail-layout">' +
    '<div class="detail-body">' +
    "<h2 id=\"about\">About the role</h2><p>" + C.esc(j.about) + "</p>" +
    list("Responsibilities", j.responsibilities, "responsibilities") +
    list("Requirements", j.requirements, "requirements") +
    list("Preferred skills", j.preferred, "preferred") +
    list("Benefits", BENEFITS, "benefits") +
    "</div>" +
    '<aside class="detail-aside">' +
    '<div class="aside-card aside-card--glass"><h3>Role summary</h3><ul class="aside-list">' +
    '<li><span class="k">Department</span><span class="v">' + C.esc(j.department) + "</span></li>" +
    '<li><span class="k">Location</span><span class="v">' + C.esc(j.location) + "</span></li>" +
    '<li><span class="k">Type</span><span class="v">' + C.esc(j.type) + "</span></li>" +
    '<li><span class="k">Experience</span><span class="v">' + C.esc(j.experience) + "</span></li>" +
    '<li><span class="k">Range</span><span class="v">' + C.esc(j.salary) + "</span></li>" +
    '<li><span class="k">Posted</span><span class="v">' + D.formatDate(j.posted) + "</span></li>" +
    "</ul></div>" +
    '<div class="aside-card" style="background:var(--green-tint);border-color:var(--green-line)">' +
    '<h3 style="color:var(--green)">Ready to apply?</h3>' +
    '<p class="small" style="margin-bottom:16px">Portfolio matters more than a covering letter. Send work you actually drew or built.</p>' +
    '<a class="btn btn--primary btn--sm btn--block" href="#apply">Apply now</a></div>' +
    '<div class="aside-card"><h3>Share this role</h3>' +
    '<div class="flex gap-2">' +
    ["linkedin", "twitter", "mail"].map(function (s) {
      return '<button class="icon-btn" type="button" data-share="' + s + '" aria-label="Share on ' + s + '">' +
        icon(s) + "</button>";
    }).join("") + "</div></div>" +
    "</aside></div></div></section>" +

    /* ------------------------------------------------------ apply form -- */
    '<section class="section section--tint" id="apply"><div class="container container--narrow">' +
    '<div class="section-head section-head--center reveal">' +
    '<span class="eyebrow">Application</span><h2>Apply for ' + C.esc(j.title) + "</h2>" +
    '<p class="lead">Five minutes. We read every application ourselves — there is no filtering software between you and the team.</p></div>' +
    '<div class="apply-panel">' +
    '<form class="form" data-validate data-success-title="Application received" ' +
    'data-success-message="We review every application within five working days." novalidate>' +
    '<input type="hidden" name="role" value="' + C.esc(j.title) + '">' +
    '<div class="form-row">' +
    '<div class="field"><label for="apName">Full name <span class="req">*</span></label>' +
    '<input id="apName" name="name" type="text" required placeholder="Your full name" autocomplete="name">' +
    '<span class="field__error">' + icon("alert") + "Please enter your name</span></div>" +
    '<div class="field"><label for="apEmail">Email <span class="req">*</span></label>' +
    '<input id="apEmail" name="email" type="email" required placeholder="you@example.com" autocomplete="email">' +
    '<span class="field__error">' + icon("alert") + "Enter a valid email address</span></div>" +
    "</div>" +
    '<div class="form-row">' +
    '<div class="field"><label for="apPhone">Phone <span class="req">*</span></label>' +
    '<input id="apPhone" name="phone" type="tel" required placeholder="+91 90000 00000" autocomplete="tel">' +
    '<span class="field__error">' + icon("alert") + "Enter a valid phone number</span></div>" +
    '<div class="field"><label for="apExp">Years of experience <span class="req">*</span></label>' +
    '<select id="apExp" name="experience" required>' +
    '<option value="">Select…</option><option>0–2 years</option><option>2–5 years</option>' +
    "<option>5–8 years</option><option>8–12 years</option><option>12+ years</option></select>" +
    '<span class="field__error">' + icon("alert") + "Please choose an option</span></div>" +
    "</div>" +
    '<div class="field"><label for="apResume">Resume / CV <span class="req">*</span></label>' +
    '<label class="file-drop" for="apResume">' +
    '<span class="file-drop__icon">' + icon("upload") + "</span>" +
    '<span><span class="file-drop__text">Drop your CV here or click to browse</span><br>' +
    '<span class="file-drop__hint">PDF or DOCX, up to 5 MB</span></span>' +
    '<input id="apResume" name="resume" type="file" accept=".pdf,.doc,.docx" required></label>' +
    '<span class="field__error">' + icon("alert") + "Please attach your CV</span></div>" +
    '<div class="field"><label for="apPortfolio">Portfolio link</label>' +
    '<input id="apPortfolio" name="portfolio" type="url" placeholder="behance.net/yourwork or a Drive link">' +
    '<span class="field__hint">Optional for engineering roles, expected for design roles.</span>' +
    '<span class="field__error">' + icon("alert") + "Enter a valid link</span></div>" +
    '<div class="field"><label for="apCover">Covering note</label>' +
    '<textarea id="apCover" name="cover" rows="5" data-min-length="0" ' +
    'placeholder="Tell us about one project you owned end to end — what went wrong and what you did about it."></textarea></div>' +
    '<button class="btn btn--primary btn--block btn--lg" type="submit">Submit application' +
    icon("arrow-right") + "</button>" +
    '<p class="small text-center" style="margin:0">Demonstration prototype — nothing is uploaded or transmitted.</p>' +
    "</form>" +
    '<div class="form-success" data-success>' +
    '<span class="form-success__check">' + icon("check") + "</span>" +
    "<h3>Application received</h3>" +
    "<p>Thank you for applying for " + C.esc(j.title) + ". We review every application ourselves and will respond within five working days — including if the answer is no.</p>" +
    '<div class="flex gap-3 flex-wrap flex-center">' +
    '<a class="btn btn--ghost btn--sm" href="careers.html">See other roles</a>' +
    '<a class="btn btn--ghost btn--sm" href="about.html">About the practice</a></div></div>' +
    "</div></div></section>" +

    '<section class="section"><div class="container">' +
    '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
    '<span class="eyebrow">Also hiring</span><h2>Other open roles</h2></div>' +
    '<a class="btn btn--ghost" href="careers.html">All positions' + icon("arrow-right") + "</a></div>" +
    '<div class="job-list">' + others.map(function (o, i) { return C.jobCard(o, i * 60); }).join("") +
    "</div></div></section>";

  U.guardImages(root);
  U.observeReveals(root);

  if (window.FORMS) {
    root.querySelectorAll("form[data-validate]").forEach(function (f) { window.FORMS.bind(f); });
    window.FORMS.initFileDrops(root);
  }

  root.querySelectorAll("[data-share]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var url = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          U.toast("Link copied", "Share this role wherever you like.");
        });
      } else {
        U.toast("Copy the link", url);
      }
    });
  });
})();
