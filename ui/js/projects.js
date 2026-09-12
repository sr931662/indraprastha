/* ==========================================================================
   Completed projects — search, filter, sort, applied chips, empty state.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  var grid = qs("[data-project-grid]");
  if (!grid) return;

  var all = D.completedProjects;

  var state = { q: "", type: "", city: "", year: "", service: "", sort: "newest" };

  /* --------------------------------------------------- populate filters -- */
  function fill(select, values) {
    if (!select) return;
    values.forEach(function (v) {
      var opt = document.createElement("option");
      opt.value = String(v);
      opt.textContent = String(v);
      select.appendChild(opt);
    });
  }

  var allServices = (function () {
    var seen = {}, out = [];
    all.forEach(function (p) {
      p.servicesUsed.forEach(function (s) { if (!seen[s]) { seen[s] = 1; out.push(s); } });
    });
    return out.sort();
  })();

  fill(qs('[data-filter="type"]'), D.unique(all, "type"));
  fill(qs('[data-filter="city"]'), D.unique(all, "city"));
  fill(qs('[data-filter="year"]'), D.unique(all, "year").sort(function (a, b) { return b - a; }));
  fill(qs('[data-filter="service"]'), allServices);

  /* ---------------------------------------------------- portfolio stats -- */
  var statsEl = qs("[data-portfolio-stats]");
  if (statsEl) {
    var totalArea = all.reduce(function (sum, p) {
      return sum + parseInt(String(p.area).replace(/[^\d]/g, ""), 10) / 1000;
    }, 0);
    statsEl.innerHTML = [
      { value: 200, suffix: "+", label: "Projects completed" },
      { value: D.unique(all, "city").length, suffix: "", label: "Cities delivered in" },
      { value: Math.round(totalArea), suffix: "k+", label: "Sq.ft. shown here" },
      { value: 15, suffix: "+", label: "Years in practice" }
    ].map(function (s) {
      return '<div class="stat"><span class="stat__value" data-count="' + s.value +
        '" data-suffix="' + s.suffix + '">0</span><span class="stat__label">' + s.label + "</span></div>";
    }).join("");
    U.initCounters(statsEl);
  }

  /* ---------------------------------------------------------- filtering -- */
  function matches(p) {
    if (state.type && p.type !== state.type) return false;
    if (state.city && p.city !== state.city) return false;
    if (state.year && String(p.year) !== state.year) return false;
    if (state.service && p.servicesUsed.indexOf(state.service) === -1) return false;
    if (state.q) {
      var hay = [p.name, p.city, p.location, p.type, p.excerpt, p.client,
        p.servicesUsed.join(" "), String(p.year)].join(" ").toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) return false;
    }
    return true;
  }

  function sortList(list) {
    var out = list.slice();
    switch (state.sort) {
      case "oldest": out.sort(function (a, b) { return a.year - b.year; }); break;
      case "featured":
        out.sort(function (a, b) {
          return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.year - a.year;
        });
        break;
      case "az": out.sort(function (a, b) { return a.name.localeCompare(b.name); }); break;
      default: out.sort(function (a, b) { return b.year - a.year; });
    }
    return out;
  }

  /* ------------------------------------------------------ applied chips -- */
  var CHIP_LABELS = { type: "Type", city: "Location", year: "Year", service: "Service", q: "Search" };

  function renderChips() {
    var box = qs("[data-applied-chips]");
    if (!box) return;
    var active = Object.keys(CHIP_LABELS).filter(function (k) { return state[k]; });
    if (!active.length) { box.innerHTML = ""; return; }
    box.innerHTML = active.map(function (k) {
      return '<span class="chip chip--applied">' + CHIP_LABELS[k] + ": " + C.esc(state[k]) +
        '<button type="button" data-remove="' + k + '" aria-label="Remove ' + CHIP_LABELS[k] + ' filter">' +
        icon("close") + "</button></span>";
    }).join("") +
      '<button class="chip chip--clear" type="button" data-clear-all>Clear all</button>';
  }

  /* ------------------------------------------------------------- render -- */
  function render() {
    var list = sortList(all.filter(matches));

    var countEl = qs("[data-count]");
    if (countEl) {
      countEl.innerHTML = list.length
        ? "Showing <strong>" + list.length + "</strong> of " + all.length + " completed projects"
        : "No projects match the current filters";
    }

    grid.innerHTML = list.length
      ? list.map(function (p, i) { return C.projectCard(p, i * 55); }).join("")
      : C.emptyState(
          "No projects found",
          "Nothing in the portfolio matches that combination. Try removing a filter or searching a different term.",
          "Clear all filters",
          "data-clear-all"
        );

    renderChips();
    U.guardImages(grid);
  }

  /* ------------------------------------------------------------- events -- */
  var searchInput = qs("[data-search]");
  if (searchInput) {
    searchInput.addEventListener("input", U.debounce(function () {
      state.q = searchInput.value.trim();
      render();
    }, 220));
  }

  qsa("[data-filter]").forEach(function (sel) {
    sel.addEventListener("change", function () {
      state[sel.dataset.filter] = sel.value;
      render();
    });
  });

  var sortSel = qs("[data-sort]");
  if (sortSel) sortSel.addEventListener("change", function () {
    state.sort = sortSel.value;
    render();
  });

  function clearAll() {
    state.q = ""; state.type = ""; state.city = ""; state.year = ""; state.service = "";
    if (searchInput) searchInput.value = "";
    qsa("[data-filter]").forEach(function (s) { s.value = ""; });
    render();
  }

  document.addEventListener("click", function (e) {
    var remove = e.target.closest("[data-remove]");
    if (remove) {
      var key = remove.dataset.remove;
      state[key] = "";
      if (key === "q" && searchInput) searchInput.value = "";
      var sel = qs('[data-filter="' + key + '"]');
      if (sel) sel.value = "";
      render();
      return;
    }
    if (e.target.closest("[data-clear-all]")) clearAll();
  });

  /* Deep link: completed-projects.html?type=Residential */
  ["type", "city", "year", "service"].forEach(function (k) {
    var v = U.param(k);
    if (!v) return;
    state[k] = v;
    var sel = qs('[data-filter="' + k + '"]');
    if (sel) sel.value = v;
  });
  var qParam = U.param("q");
  if (qParam) {
    state.q = qParam;
    if (searchInput) searchInput.value = qParam;
  }

  render();
})();
