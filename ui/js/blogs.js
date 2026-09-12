/* ==========================================================================
   Journal listing — featured post, category chips, search, sort.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  var grid = qs("[data-blog-grid]");
  if (!grid) return;

  var all = D.blogs;
  var state = { q: "", category: "", sort: "newest" };

  /* ------------------------------------------------------ featured post -- */
  var featured = all.filter(function (b) { return b.featured; })[0] || all[0];
  var featWrap = qs("[data-featured-post]");
  if (featWrap) {
    featWrap.innerHTML =
      '<article class="featured-post reveal">' +
      '<a class="featured-post__media" href="blog-detail.html?id=' + featured.id + '" tabindex="-1" aria-hidden="true">' +
      C.img(featured.cover, featured.title) + "</a>" +
      '<div class="featured-post__body">' +
      '<div class="flex items-center gap-3 flex-wrap">' +
      '<span class="badge badge--neutral">Featured</span>' +
      '<span class="tag">' + C.esc(featured.category) + "</span></div>" +
      '<h2><a href="blog-detail.html?id=' + featured.id + '">' + C.esc(featured.title) + "</a></h2>" +
      '<p class="lead">' + C.esc(featured.excerpt) + "</p>" +
      '<div class="blog-card__meta mt-6">' +
      '<span class="article-author"><span class="article-author__avatar">' +
      initials(featured.author) + "</span>" + C.esc(featured.author) + "</span>" +
      '<span class="dot"></span><span>' + D.formatDate(featured.date) + "</span>" +
      '<span class="dot"></span><span>' + featured.readTime + " min read</span></div>" +
      '<a class="btn btn--primary mt-8" href="blog-detail.html?id=' + featured.id + '">Read article' +
      icon("arrow-right") + "</a></div></article>";
  }

  function initials(name) {
    return name.replace(/^(Ar\.|Er\.)\s*/, "").split(/\s+/).slice(0, 2)
      .map(function (w) { return w.charAt(0); }).join("").toUpperCase();
  }

  /* --------------------------------------------------- category chips ---- */
  var chipBox = qs("[data-category-chips]");

  function usedCategories() {
    return D.BLOG_CATEGORIES.filter(function (c) {
      return all.some(function (b) { return b.category === c; });
    });
  }

  function renderChips() {
    if (!chipBox) return;
    chipBox.innerHTML =
      '<button class="chip' + (state.category ? "" : " is-active") +
      '" type="button" data-cat="" aria-pressed="' + (!state.category) + '">All' +
      '<span class="chip__count">' + all.length + "</span></button>" +
      usedCategories().map(function (c) {
        var n = all.filter(function (b) { return b.category === c; }).length;
        var on = state.category === c;
        return '<button class="chip' + (on ? " is-active" : "") + '" type="button" data-cat="' + C.esc(c) +
          '" aria-pressed="' + on + '">' + c + '<span class="chip__count">' + n + "</span></button>";
      }).join("");
  }

  /* ------------------------------------------------------------ render --- */
  function matches(b) {
    if (state.category && b.category !== state.category) return false;
    if (state.q) {
      var hay = [b.title, b.excerpt, b.category, b.author].join(" ").toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) return false;
    }
    return true;
  }

  function sortList(list) {
    var out = list.slice();
    if (state.sort === "oldest") out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    else if (state.sort === "shortest") out.sort(function (a, b) { return a.readTime - b.readTime; });
    else out.sort(function (a, b) { return a.date > b.date ? -1 : 1; });
    return out;
  }

  function render() {
    var list = sortList(all.filter(matches));

    var countEl = qs("[data-count]");
    if (countEl) {
      countEl.innerHTML = list.length
        ? "Showing <strong>" + list.length + "</strong> of " + all.length + " articles"
        : "No articles match your search";
    }

    grid.innerHTML = list.length
      ? list.map(function (b, i) { return C.blogCard(b, i * 55); }).join("")
      : C.emptyState(
          "Nothing found",
          "No article matches that search or category. Try a broader term.",
          "Clear filters",
          "data-clear-all"
        );

    renderChips();
    U.guardImages(grid);
  }

  /* ------------------------------------------------------------ events --- */
  var searchInput = qs("[data-search]");
  if (searchInput) {
    searchInput.addEventListener("input", U.debounce(function () {
      state.q = searchInput.value.trim();
      render();
    }, 200));
  }

  var sortSel = qs("[data-sort]");
  if (sortSel) sortSel.addEventListener("change", function () {
    state.sort = sortSel.value;
    render();
  });

  if (chipBox) {
    chipBox.addEventListener("click", function (e) {
      var chip = e.target.closest("[data-cat]");
      if (!chip) return;
      var val = chip.dataset.cat;
      state.category = state.category === val ? "" : val;
      render();
    });
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-clear-all]")) {
      state.q = ""; state.category = "";
      if (searchInput) searchInput.value = "";
      render();
    }
  });

  var catParam = U.param("category");
  if (catParam) state.category = catParam;
  var qParam = U.param("q");
  if (qParam) {
    state.q = qParam;
    if (searchInput) searchInput.value = qParam;
  }

  render();
  U.observeReveals();
  U.guardImages();
})();
