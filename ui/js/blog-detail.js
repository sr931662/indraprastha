/* ==========================================================================
   Journal article page.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;

  var root = document.querySelector("[data-blog-detail]");
  if (!root) return;

  var id = U.param("id") || D.blogs[0].id;
  var b = D.byId(D.blogs, id);

  if (!b) {
    root.innerHTML =
      '<section class="section" style="padding-top:calc(var(--nav-h) + 80px)"><div class="container">' +
      '<h1 class="sr-only">Not found</h1>' +
      C.emptyState("Article not found", "That article does not exist or has been unpublished.", null, null, 2) +
      '<div class="text-center mt-8"><a class="btn btn--primary" href="blogs.html">Back to the journal' +
      icon("arrow-right") + "</a></div></div></section>";
    return;
  }

  document.title = b.title + " — Journal — Indraprastha";
  var metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", b.excerpt);

  function initials(name) {
    return name.replace(/^(Ar\.|Er\.)\s*/, "").split(/\s+/).slice(0, 2)
      .map(function (w) { return w.charAt(0); }).join("").toUpperCase();
  }

  var body = b.body.map(function (block, i) {
    if (block.type === "h2") return "<h2>" + C.esc(block.text) + "</h2>";
    if (block.type === "h3") return "<h3>" + C.esc(block.text) + "</h3>";
    var out = "<p>" + C.esc(block.text) + "</p>";
    if (i === 4) {
      out += "<figure>" + C.img(D.IMG.blueprint1, "Technical drawing detail") +
        "<figcaption>Drawing review — Indraprastha studio, Gurugram</figcaption></figure>";
    }
    return out;
  }).join("");

  var related = D.blogs.filter(function (o) {
    return o.id !== b.id && o.category === b.category;
  });
  if (related.length < 3) {
    related = related.concat(D.blogs.filter(function (o) {
      return o.id !== b.id && related.indexOf(o) === -1;
    }));
  }
  related = related.slice(0, 3);

  var order = D.blogs;
  var idx = order.indexOf(b);
  var prev = order[(idx - 1 + order.length) % order.length];
  var next = order[(idx + 1) % order.length];

  root.innerHTML =
    '<article data-read-progress>' +
    '<section class="section" style="padding-top:calc(var(--nav-h) + 48px);padding-bottom:0">' +
    '<div class="container">' +
    '<nav class="breadcrumbs" aria-label="Breadcrumb" style="justify-content:center">' +
    '<a href="index.html">Home</a>' + icon("chevron-right") +
    '<a href="blogs.html">Journal</a>' + icon("chevron-right") +
    '<a href="blogs.html?category=' + encodeURIComponent(b.category) + '">' + C.esc(b.category) + "</a></nav>" +
    '<div class="article-head">' +
    '<span class="eyebrow no-rule" style="justify-content:center">' + C.esc(b.category) + "</span>" +
    "<h1>" + C.esc(b.title) + "</h1>" +
    '<div class="article-meta">' +
    '<span class="article-author"><span class="article-author__avatar">' + initials(b.author) + "</span>" +
    "<span>" + C.esc(b.author) + '<br><span class="small">' + C.esc(b.authorRole) + "</span></span></span>" +
    '<span class="blog-card__meta"><span>' + D.formatDate(b.date) + "</span>" +
    '<span class="dot"></span><span>' + b.readTime + " min read</span></span>" +
    "</div></div>" +
    '<div class="article-hero-media">' + C.img(b.cover, b.title) + "</div>" +
    "</div></section>" +

    '<section class="section"><div class="container">' +
    '<div class="article-body detail-body">' + body +
    '<div class="share-row"><span class="label">Share this article</span>' +
    ["linkedin", "twitter", "facebook", "mail"].map(function (s) {
      return '<button class="icon-btn" type="button" data-share="' + s + '" aria-label="Share on ' + s + '">' +
        icon(s) + "</button>";
    }).join("") +
    "</div></div></div></section>" +
    "</article>" +

    '<section class="section section--tint"><div class="container">' +
    '<div class="section-head section-head--split reveal"><div class="section-head__copy">' +
    '<span class="eyebrow">Keep reading</span><h2>Related articles</h2></div>' +
    '<a class="btn btn--ghost" href="blogs.html">All articles' + icon("arrow-right") + "</a></div>" +
    '<div class="blog-grid">' + related.map(function (r, i) { return C.blogCard(r, i * 60); }).join("") + "</div>" +
    '<div class="next-prev">' +
    '<a href="blog-detail.html?id=' + prev.id + '"><span class="dir">Previous</span>' +
    '<span class="name">' + C.esc(prev.title) + "</span></a>" +
    '<a href="blog-detail.html?id=' + next.id + '"><span class="dir">Next</span>' +
    '<span class="name">' + C.esc(next.title) + "</span></a></div>" +
    "</div></section>" +

    '<section class="section section--flush-bottom"><div class="container">' +
    '<div class="cta-band reveal reveal--scale"><div class="cta-band__inner"><div>' +
    '<span class="eyebrow">Talk to us</span><h2>Have a question about your own project?</h2>' +
    "<p>The people who write these articles are the people who will answer your call.</p></div>" +
    '<div class="cta-band__actions">' +
    '<a class="btn btn--light btn--lg" href="contact.html">Discuss Your Project' + icon("arrow-right") + "</a>" +
    '<a class="btn btn--outline-light btn--lg" href="services.html">Our services</a>' +
    "</div></div></div></div></section>";

  U.guardImages(root);
  U.observeReveals(root);

  /* Reading progress bar needs the article element that now exists */
  (function readProgress() {
    var article = root.querySelector("[data-read-progress]");
    if (!article) return;
    var bar = document.createElement("div");
    bar.className = "read-progress";
    document.body.appendChild(bar);
    var update = function () {
      var rect = article.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var pct = total > 0 ? Math.max(0, Math.min(1, -rect.top / total)) : 0;
      bar.style.width = (pct * 100).toFixed(1) + "%";
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
  })();

  /* Share buttons — copy the link, since there is no backend */
  root.querySelectorAll("[data-share]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var url = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          U.toast("Link copied", "Share it wherever you like.");
        }, function () {
          U.toast("Copy the link", url);
        });
      } else {
        U.toast("Copy the link", url);
      }
    });
  });
})();
