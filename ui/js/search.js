/* ==========================================================================
   Global search across all demo content.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  var resultsEl = qs("[data-results]");
  if (!resultsEl) return;

  /* ------------------------------------------------------------- index --- */
  var INDEX = [];

  D.completedProjects.forEach(function (p) {
    INDEX.push({
      kind: "project",
      title: p.name,
      excerpt: p.excerpt,
      image: p.cover,
      href: "completed-project-detail.html?id=" + p.id,
      terms: [p.name, p.city, p.location, p.type, p.excerpt, p.client, String(p.year),
        p.servicesUsed.join(" "), p.overview].join(" ").toLowerCase()
    });
  });

  D.turnkeyProjects.forEach(function (p) {
    INDEX.push({
      kind: "turnkey",
      title: p.name,
      excerpt: p.location + " · " + p.propertyType + " · " + D.STATUS_META[p.status].label +
        " · from " + p.priceLabel,
      image: p.cover,
      href: "turnkey-project-detail.html?id=" + p.id,
      terms: [p.name, p.city, p.location, p.propertyType, p.excerpt, p.overview,
        p.configurations.join(" "), p.amenities.join(" "),
        D.STATUS_META[p.status].label, p.possession].join(" ").toLowerCase()
    });
  });

  D.services.forEach(function (s) {
    INDEX.push({
      kind: "service",
      title: s.name,
      excerpt: s.summary,
      image: s.hero,
      href: "service-detail.html?id=" + s.id,
      terms: [s.name, s.tagline, s.summary, s.overview, s.points.join(" "),
        s.deliverables.join(" ")].join(" ").toLowerCase()
    });
  });

  D.blogs.forEach(function (b) {
    INDEX.push({
      kind: "blog",
      title: b.title,
      excerpt: b.excerpt,
      image: b.cover,
      href: "blog-detail.html?id=" + b.id,
      terms: [b.title, b.category, b.excerpt, b.author,
        b.body.map(function (x) { return x.text; }).join(" ")].join(" ").toLowerCase()
    });
  });

  var state = { q: "", kind: "", sort: "relevance" };

  /* ------------------------------------------------------------ scoring -- */
  function score(item, terms) {
    var s = 0;
    terms.forEach(function (t) {
      if (!t) return;
      var title = item.title.toLowerCase();
      if (title.indexOf(t) > -1) s += 12;
      if (title.indexOf(t) === 0) s += 6;
      if (item.excerpt.toLowerCase().indexOf(t) > -1) s += 5;
      var count = item.terms.split(t).length - 1;
      s += Math.min(count, 6);
    });
    return s;
  }

  function search() {
    var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    var list = INDEX.slice();

    if (terms.length) {
      list = list
        .map(function (item) { return { item: item, s: score(item, terms) }; })
        .filter(function (r) { return r.s > 0; })
        .sort(function (a, b) { return b.s - a.s; })
        .map(function (r) { return r.item; });
    }

    if (state.kind) {
      list = list.filter(function (i) { return i.kind === state.kind; });
    }

    if (state.sort === "az") list.sort(function (a, b) { return a.title.localeCompare(b.title); });
    if (state.sort === "type") {
      var order = { project: 0, turnkey: 1, service: 2, blog: 3 };
      list.sort(function (a, b) { return order[a.kind] - order[b.kind] || a.title.localeCompare(b.title); });
    }

    return list;
  }

  /* ------------------------------------------------------------- chips --- */
  function renderChips(matched) {
    var box = qs("[data-type-chips]");
    if (!box) return;
    var counts = { project: 0, turnkey: 0, service: 0, blog: 0 };
    matched.forEach(function (m) { counts[m.kind]++; });

    box.innerHTML =
      '<button class="chip' + (state.kind ? "" : " is-active") + '" type="button" data-kind="" ' +
      'aria-pressed="' + (!state.kind) + '">All results<span class="chip__count">' +
      matched.length + "</span></button>" +
      Object.keys(C.TYPE_LABEL).map(function (k) {
        var on = state.kind === k;
        return '<button class="chip' + (on ? " is-active" : "") + '" type="button" data-kind="' + k +
          '" aria-pressed="' + on + '">' + C.TYPE_LABEL[k] +
          '<span class="chip__count">' + counts[k] + "</span></button>";
      }).join("");
  }

  /* ------------------------------------------------------------ render --- */
  function render() {
    /* Count chips against the query only, so type counts stay meaningful. */
    var kindHold = state.kind;
    state.kind = "";
    var matchedAll = search();
    state.kind = kindHold;

    var list = search();

    var countEl = qs("[data-count]");
    if (countEl) {
      if (!state.q) {
        countEl.innerHTML = "Showing <strong>" + list.length + "</strong> items — type above to narrow the results";
      } else {
        countEl.innerHTML = list.length
          ? "<strong>" + list.length + "</strong> " + (list.length === 1 ? "result" : "results") +
            " for “" + C.esc(state.q) + "”"
          : "No results for “" + C.esc(state.q) + "”";
      }
    }

    resultsEl.innerHTML = list.length
      ? list.map(function (r) { return C.resultItem(r, state.q); }).join("")
      : C.emptyState(
          "Nothing matched that search",
          "Check the spelling, try a broader term, or browse our projects and services directly.",
          "Clear search",
          "data-clear-search"
        );

    renderChips(matchedAll);
    U.guardImages(resultsEl);
  }

  /* ------------------------------------------------------- suggestions --- */
  var sugg = qs("[data-suggestions]");
  if (sugg) {
    ["Courtyard", "Gurugram", "Turn-key", "Soil report", "Restoration", "Ready to move"]
      .forEach(function (t) {
        var b = document.createElement("button");
        b.className = "chip";
        b.type = "button";
        b.textContent = t;
        b.addEventListener("click", function () {
          state.q = t;
          var input = qs("#globalSearch");
          if (input) input.value = t;
          render();
        });
        sugg.appendChild(b);
      });
  }

  /* ------------------------------------------------------------ events --- */
  var input = qs("#globalSearch");
  if (input) {
    input.addEventListener("input", U.debounce(function () {
      state.q = input.value.trim();
      render();
    }, 200));
  }

  var form = qs("[data-search-form]");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      state.q = input ? input.value.trim() : "";
      render();
    });
  }

  var sortSel = qs("[data-sort]");
  if (sortSel) sortSel.addEventListener("change", function () {
    state.sort = sortSel.value;
    render();
  });

  document.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-kind]");
    if (chip) {
      state.kind = chip.dataset.kind;
      render();
      return;
    }
    if (e.target.closest("[data-clear-search]")) {
      state.q = ""; state.kind = "";
      if (input) { input.value = ""; input.focus(); }
      render();
    }
  });

  var qParam = U.param("q");
  if (qParam) {
    state.q = qParam;
    if (input) input.value = qParam;
  }

  render();
})();
