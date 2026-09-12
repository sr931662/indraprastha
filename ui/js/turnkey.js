/* ==========================================================================
   Turn-key discovery — status chips, filter drawer, sort, view toggle.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  var grid = qs("[data-turnkey-grid]");
  if (!grid) return;

  var all = D.turnkeyProjects;

  var state = {
    q: "",
    status: [],
    propertyType: [],
    city: [],
    configuration: [],
    amenities: [],
    possession: [],
    stage: [],
    maxPrice: 7,
    minArea: 0,
    sort: "status",
    view: "grid"
  };

  var MAX_PRICE = 7;

  /* ------------------------------------------------------- facet values -- */
  function facet(key) {
    var seen = {}, out = [];
    all.forEach(function (p) {
      var v = p[key];
      (Array.isArray(v) ? v : [v]).forEach(function (x) {
        if (x && !seen[x]) { seen[x] = 1; out.push(x); }
      });
    });
    return out.sort();
  }

  var STAGE_BUCKETS = [
    { id: "early", label: "Planning & design", test: function (p) { return p.progress < 25; } },
    { id: "mid", label: "Construction underway", test: function (p) { return p.progress >= 25 && p.progress < 90; } },
    { id: "done", label: "Completed", test: function (p) { return p.progress >= 90; } }
  ];

  var POSSESSION_BUCKETS = [
    { id: "ready", label: "Ready to move", test: function (p) { return p.possession === "Ready to move"; } },
    { id: "2y", label: "Within 2 years", test: function (p) { return p.possessionYear <= 2028; } },
    { id: "later", label: "2029 and beyond", test: function (p) { return p.possessionYear >= 2029; } }
  ];

  /* ---------------------------------------------------------- matching --- */
  function matches(p) {
    if (state.status.length && state.status.indexOf(p.status) === -1) return false;
    if (state.propertyType.length && state.propertyType.indexOf(p.propertyType) === -1) return false;
    if (state.city.length && state.city.indexOf(p.city) === -1) return false;

    if (state.configuration.length) {
      var hit = p.configurations.some(function (c) { return state.configuration.indexOf(c) > -1; });
      if (!hit) return false;
    }
    if (state.amenities.length) {
      var all_ = state.amenities.every(function (a) { return p.amenities.indexOf(a) > -1; });
      if (!all_) return false;
    }
    if (state.possession.length) {
      var okP = state.possession.some(function (id) {
        var b = POSSESSION_BUCKETS.filter(function (x) { return x.id === id; })[0];
        return b && b.test(p);
      });
      if (!okP) return false;
    }
    if (state.stage.length) {
      var okS = state.stage.some(function (id) {
        var b = STAGE_BUCKETS.filter(function (x) { return x.id === id; })[0];
        return b && b.test(p);
      });
      if (!okS) return false;
    }
    if (state.maxPrice < MAX_PRICE && p.priceValue > state.maxPrice) return false;
    if (state.minArea && p.areaMin < state.minArea) return false;

    if (state.q) {
      var hay = [p.name, p.location, p.city, p.propertyType, p.excerpt,
        p.configurations.join(" "), p.amenities.join(" "), D.STATUS_META[p.status].label]
        .join(" ").toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) return false;
    }
    return true;
  }

  function sortList(list) {
    var out = list.slice();
    switch (state.sort) {
      case "price-asc": out.sort(function (a, b) { return a.priceValue - b.priceValue; }); break;
      case "price-desc": out.sort(function (a, b) { return b.priceValue - a.priceValue; }); break;
      case "possession": out.sort(function (a, b) { return a.possessionYear - b.possessionYear; }); break;
      case "az": out.sort(function (a, b) { return a.name.localeCompare(b.name); }); break;
      default:
        out.sort(function (a, b) {
          return D.STATUS_META[a.status].order - D.STATUS_META[b.status].order ||
            a.possessionYear - b.possessionYear;
        });
    }
    return out;
  }

  /* ------------------------------------------------------ status chips --- */
  var statusChips = qs("[data-status-chips]");
  function renderStatusChips() {
    if (!statusChips) return;
    var keys = Object.keys(D.STATUS_META).sort(function (a, b) {
      return D.STATUS_META[a].order - D.STATUS_META[b].order;
    });
    statusChips.innerHTML =
      '<button class="chip' + (state.status.length ? "" : " is-active") +
      '" type="button" data-status="" aria-pressed="' + (!state.status.length) + '">All projects' +
      '<span class="chip__count">' + all.length + "</span></button>" +
      keys.map(function (k) {
        var n = all.filter(function (p) { return p.status === k; }).length;
        var on = state.status.indexOf(k) > -1;
        return '<button class="chip' + (on ? " is-active" : "") + '" type="button" data-status="' + k +
          '" aria-pressed="' + on + '">' + D.STATUS_META[k].label +
          '<span class="chip__count">' + n + "</span></button>";
      }).join("");
  }

  /* ----------------------------------------------------------- drawer ---- */
  function checkGroup(title, key, options) {
    return (
      '<div class="filter-group"><div class="filter-group__title">' + title + "</div>" +
      '<div class="filter-options" style="flex-direction:column">' +
      options.map(function (o) {
        var value = o.value !== undefined ? o.value : o;
        var label = o.label !== undefined ? o.label : o;
        var count = o.count !== undefined ? o.count : null;
        var checked = state[key].indexOf(value) > -1;
        return '<label class="filter-check"><input type="checkbox" data-group="' + key +
          '" value="' + C.esc(value) + '"' + (checked ? " checked" : "") + ">" +
          '<span class="filter-check__box">' + icon("check") + "</span>" +
          "<span>" + C.esc(label) + "</span>" +
          (count !== null ? '<span class="filter-check__count">' + count + "</span>" : "") +
          "</label>";
      }).join("") +
      "</div></div>"
    );
  }

  function countBy(key, value) {
    return all.filter(function (p) {
      var v = p[key];
      return Array.isArray(v) ? v.indexOf(value) > -1 : v === value;
    }).length;
  }

  function renderDrawer() {
    var body = qs("[data-drawer-body]");
    if (!body) return;

    body.innerHTML =
      checkGroup("Status", "status", Object.keys(D.STATUS_META).map(function (k) {
        return { value: k, label: D.STATUS_META[k].label, count: countBy("status", k) };
      })) +
      checkGroup("Property type", "propertyType", facet("propertyType").map(function (v) {
        return { value: v, label: v, count: countBy("propertyType", v) };
      })) +
      checkGroup("Location", "city", facet("city").map(function (v) {
        return { value: v, label: v, count: countBy("city", v) };
      })) +
      '<div class="filter-group"><div class="filter-group__title">Budget</div>' +
      '<div class="range-field">' +
      '<label class="sr-only" for="priceRange">Maximum budget in crore</label>' +
      '<input id="priceRange" type="range" min="0.5" max="' + MAX_PRICE + '" step="0.25" value="' + state.maxPrice + '" data-price>' +
      '<div class="range-field__value" data-price-label></div></div></div>' +
      checkGroup("Configuration", "configuration", facet("configurations").map(function (v) {
        return { value: v, label: v, count: countBy("configurations", v) };
      })) +
      '<div class="filter-group"><div class="filter-group__title">Minimum area</div>' +
      '<div class="range-field">' +
      '<label class="sr-only" for="areaRange">Minimum area in square feet</label>' +
      '<input id="areaRange" type="range" min="0" max="3400" step="100" value="' + state.minArea + '" data-area>' +
      '<div class="range-field__value" data-area-label></div></div></div>' +
      checkGroup("Possession", "possession", POSSESSION_BUCKETS.map(function (b) {
        return { value: b.id, label: b.label, count: all.filter(b.test).length };
      })) +
      checkGroup("Amenities", "amenities", facet("amenities").map(function (v) {
        return { value: v, label: v, count: countBy("amenities", v) };
      })) +
      checkGroup("Development stage", "stage", STAGE_BUCKETS.map(function (b) {
        return { value: b.id, label: b.label, count: all.filter(b.test).length };
      }));

    updateRangeLabels();
  }

  function updateRangeLabels() {
    var pl = qs("[data-price-label]");
    if (pl) {
      pl.textContent = state.maxPrice >= MAX_PRICE
        ? "Any budget"
        : "Up to ₹" + state.maxPrice.toFixed(2) + " Cr";
    }
    var al = qs("[data-area-label]");
    if (al) {
      al.textContent = state.minArea ? state.minArea.toLocaleString("en-IN") + " sq.ft. and above" : "Any size";
    }
  }

  function activeFilterCount() {
    var n = state.status.length + state.propertyType.length + state.city.length +
      state.configuration.length + state.amenities.length + state.possession.length + state.stage.length;
    if (state.maxPrice < MAX_PRICE) n++;
    if (state.minArea > 0) n++;
    if (state.q) n++;
    return n;
  }

  /* ---------------------------------------------------- applied chips ---- */
  var GROUP_LABEL = {
    status: "Status", propertyType: "Type", city: "Location",
    configuration: "Config", amenities: "Amenity", possession: "Possession", stage: "Stage"
  };

  function labelFor(group, value) {
    if (group === "status") return D.STATUS_META[value].label;
    if (group === "possession") {
      var b = POSSESSION_BUCKETS.filter(function (x) { return x.id === value; })[0];
      return b ? b.label : value;
    }
    if (group === "stage") {
      var s = STAGE_BUCKETS.filter(function (x) { return x.id === value; })[0];
      return s ? s.label : value;
    }
    return value;
  }

  function renderAppliedChips() {
    var box = qs("[data-applied-chips]");
    if (!box) return;
    var chips = [];

    Object.keys(GROUP_LABEL).forEach(function (g) {
      state[g].forEach(function (v) {
        chips.push('<span class="chip chip--applied">' + GROUP_LABEL[g] + ": " + C.esc(labelFor(g, v)) +
          '<button type="button" data-remove-group="' + g + '" data-remove-value="' + C.esc(v) +
          '" aria-label="Remove filter">' + icon("close") + "</button></span>");
      });
    });

    if (state.q) {
      chips.push('<span class="chip chip--applied">Search: ' + C.esc(state.q) +
        '<button type="button" data-remove-q aria-label="Clear search">' + icon("close") + "</button></span>");
    }
    if (state.maxPrice < MAX_PRICE) {
      chips.push('<span class="chip chip--applied">Up to ₹' + state.maxPrice.toFixed(2) + " Cr" +
        '<button type="button" data-remove-price aria-label="Clear budget filter">' + icon("close") + "</button></span>");
    }
    if (state.minArea > 0) {
      chips.push('<span class="chip chip--applied">' + state.minArea.toLocaleString("en-IN") + "+ sq.ft." +
        '<button type="button" data-remove-area aria-label="Clear area filter">' + icon("close") + "</button></span>");
    }

    box.innerHTML = chips.length
      ? chips.join("") + '<button class="chip chip--clear" type="button" data-clear-all>Clear all</button>'
      : "";
  }

  /* ------------------------------------------------------------ render --- */
  function render() {
    var list = sortList(all.filter(matches));

    grid.classList.toggle("is-list", state.view === "list");

    var countEl = qs("[data-count]");
    if (countEl) {
      countEl.innerHTML = list.length
        ? "Showing <strong>" + list.length + "</strong> of " + all.length + " turn-key developments"
        : "No developments match the current filters";
    }

    var drawerCount = qs("[data-drawer-count]");
    if (drawerCount) drawerCount.textContent = list.length;

    var fc = qs("[data-filter-count]");
    if (fc) {
      var n = activeFilterCount();
      fc.textContent = n ? "(" + n + ")" : "";
    }

    grid.innerHTML = list.length
      ? list.map(function (p, i) { return C.propertyCard(p, i * 55); }).join("")
      : C.emptyState(
          "No matching developments",
          "Nothing currently matches that combination. Widen the budget, clear a filter, or tell us what you are looking for and we will let you know when it launches.",
          "Clear all filters",
          "data-clear-all"
        );

    renderStatusChips();
    renderAppliedChips();
    U.guardImages(grid);
  }

  /* ------------------------------------------------------------ stats ---- */
  var statsEl = qs("[data-turnkey-stats]");
  if (statsEl) {
    var available = all.filter(function (p) { return p.status === "ready-to-sell"; }).length;
    var totalUnits = all.reduce(function (s, p) { return s + p.units; }, 0);
    statsEl.innerHTML = [
      { value: all.length, suffix: "", label: "Live developments" },
      { value: available, suffix: "", label: "Ready to move in" },
      { value: totalUnits, suffix: "", label: "Homes & units delivered or planned" },
      { value: D.unique(all, "city").length, suffix: "", label: "Cities" }
    ].map(function (s) {
      return '<div class="stat"><span class="stat__value" data-count="' + s.value +
        '" data-suffix="' + s.suffix + '">0</span><span class="stat__label">' + s.label + "</span></div>";
    }).join("");
    U.initCounters(statsEl);
  }

  /* ------------------------------------------------------------ events --- */
  var searchInput = qs("[data-search]");
  if (searchInput) {
    searchInput.addEventListener("input", U.debounce(function () {
      state.q = searchInput.value.trim();
      render();
    }, 220));
  }

  var sortSel = qs("[data-sort]");
  if (sortSel) sortSel.addEventListener("change", function () {
    state.sort = sortSel.value;
    render();
  });

  qsa("[data-view]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.view = btn.dataset.view;
      qsa("[data-view]").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      render();
    });
  });

  if (statusChips) {
    statusChips.addEventListener("click", function (e) {
      var chip = e.target.closest("[data-status]");
      if (!chip) return;
      var val = chip.dataset.status;
      if (!val) state.status = [];
      else {
        var i = state.status.indexOf(val);
        if (i > -1) state.status.splice(i, 1); else state.status.push(val);
      }
      renderDrawer();
      render();
    });
  }

  /* Drawer open/close */
  var drawer = qs("[data-drawer]"), backdrop = qs("[data-drawer-backdrop]");

  function setDrawer(open) {
    if (!drawer) return;
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    if (backdrop) backdrop.classList.toggle("is-open", open);
    document.body.classList.toggle("no-scroll", open);
    if (open) {
      var first = drawer.querySelector("input, button");
      if (first) setTimeout(function () { first.focus(); }, 200);
    }
  }

  qsa("[data-open-drawer]").forEach(function (b) {
    b.addEventListener("click", function () { setDrawer(true); });
  });
  qsa("[data-close-drawer]").forEach(function (b) {
    b.addEventListener("click", function () { setDrawer(false); });
  });
  if (backdrop) backdrop.addEventListener("click", function () { setDrawer(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && drawer && drawer.classList.contains("is-open")) setDrawer(false);
  });

  /* Drawer inputs */
  document.addEventListener("change", function (e) {
    var box = e.target.closest("[data-group]");
    if (box) {
      var group = box.dataset.group, value = box.value;
      var i = state[group].indexOf(value);
      if (box.checked && i === -1) state[group].push(value);
      if (!box.checked && i > -1) state[group].splice(i, 1);
      render();
      return;
    }
    if (e.target.matches("[data-price]")) {
      state.maxPrice = parseFloat(e.target.value);
      updateRangeLabels();
      render();
    }
    if (e.target.matches("[data-area]")) {
      state.minArea = parseInt(e.target.value, 10);
      updateRangeLabels();
      render();
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target.matches("[data-price]")) {
      state.maxPrice = parseFloat(e.target.value);
      updateRangeLabels();
    }
    if (e.target.matches("[data-area]")) {
      state.minArea = parseInt(e.target.value, 10);
      updateRangeLabels();
    }
  });

  /* Chip removal / clear */
  function clearAll() {
    state.q = "";
    ["status", "propertyType", "city", "configuration", "amenities", "possession", "stage"]
      .forEach(function (k) { state[k] = []; });
    state.maxPrice = MAX_PRICE;
    state.minArea = 0;
    if (searchInput) searchInput.value = "";
    renderDrawer();
    render();
  }

  document.addEventListener("click", function (e) {
    var rg = e.target.closest("[data-remove-group]");
    if (rg) {
      var g = rg.dataset.removeGroup, v = rg.dataset.removeValue;
      var i = state[g].indexOf(v);
      if (i > -1) state[g].splice(i, 1);
      renderDrawer();
      render();
      return;
    }
    if (e.target.closest("[data-remove-q]")) {
      state.q = "";
      if (searchInput) searchInput.value = "";
      render();
      return;
    }
    if (e.target.closest("[data-remove-price]")) {
      state.maxPrice = MAX_PRICE;
      renderDrawer();
      render();
      return;
    }
    if (e.target.closest("[data-remove-area]")) {
      state.minArea = 0;
      renderDrawer();
      render();
      return;
    }
    if (e.target.closest("[data-clear-all]")) clearAll();
  });

  /* Deep links: ?status=ready-to-sell&city=Gurugram */
  ["status", "city", "propertyType"].forEach(function (k) {
    var v = U.param(k);
    if (v) state[k] = [v];
  });
  var qp = U.param("q");
  if (qp) {
    state.q = qp;
    if (searchInput) searchInput.value = qp;
  }

  renderDrawer();
  render();
})();
