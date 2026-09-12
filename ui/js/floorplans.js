/* ==========================================================================
   Floor plan marketplace — filtering by area, dimensions, flooring,
   infrastructure type, configuration, budget and format.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  var grid = qs("[data-plan-grid]");
  if (!grid) return;

  var all = D.floorPlans;

  var MAX_PRICE = 50000;
  var MAX_AREA = 24000;

  var state = {
    q: "",
    category: "",
    infrastructure: [],
    flooring: [],
    formats: [],
    style: [],
    bedrooms: [],
    floors: [],
    owned: false,
    maxPrice: MAX_PRICE,
    minArea: 0,
    maxArea: MAX_AREA,
    sort: "popular",
    view: "grid"
  };

  /* ------------------------------------------------------------- facets -- */
  function facet(key) {
    var seen = {}, out = [];
    all.forEach(function (p) {
      var v = p[key];
      (Array.isArray(v) ? v : [v]).forEach(function (x) {
        if (x !== undefined && x !== null && x !== "" && !seen[x]) { seen[x] = 1; out.push(x); }
      });
    });
    return out.sort();
  }

  function countBy(key, value) {
    return all.filter(function (p) {
      var v = p[key];
      return Array.isArray(v) ? v.indexOf(value) > -1 : String(v) === String(value);
    }).length;
  }

  /* ----------------------------------------------------------- matching -- */
  function inList(list, value) {
    return !list.length || list.indexOf(String(value)) > -1;
  }

  function matches(p) {
    if (state.category && p.category !== state.category) return false;
    if (!inList(state.infrastructure, p.infrastructure)) return false;
    if (!inList(state.style, p.style)) return false;
    if (!inList(state.bedrooms, p.bedrooms)) return false;
    if (!inList(state.floors, p.floors)) return false;

    if (state.flooring.length) {
      var hasFloor = p.flooring.some(function (f) { return state.flooring.indexOf(f) > -1; });
      if (!hasFloor) return false;
    }
    if (state.formats.length) {
      var hasFmt = state.formats.every(function (f) { return p.formats.indexOf(f) > -1; });
      if (!hasFmt) return false;
    }
    if (state.owned && !D.isOwned(p.id)) return false;

    if (p.price > state.maxPrice) return false;
    if (p.builtUpArea < state.minArea) return false;
    if (state.maxArea < MAX_AREA && p.builtUpArea > state.maxArea) return false;

    if (state.q) {
      var hay = [p.name, p.code, p.category, p.infrastructure, p.style, p.excerpt,
        p.author, p.flooring.join(" "), p.formats.join(" "), p.facing,
        p.dim.w + "x" + p.dim.d].join(" ").toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) return false;
    }
    return true;
  }

  function sortList(list) {
    var out = list.slice();
    switch (state.sort) {
      case "newest": out.sort(function (a, b) { return a.released > b.released ? -1 : 1; }); break;
      case "price-asc": out.sort(function (a, b) { return a.price - b.price; }); break;
      case "price-desc": out.sort(function (a, b) { return b.price - a.price; }); break;
      case "area-asc": out.sort(function (a, b) { return a.builtUpArea - b.builtUpArea; }); break;
      case "area-desc": out.sort(function (a, b) { return b.builtUpArea - a.builtUpArea; }); break;
      case "rating": out.sort(function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; }); break;
      default: out.sort(function (a, b) { return b.sales - a.sales; });
    }
    return out;
  }

  /* ------------------------------------------------------ category chips -- */
  var chipBox = qs("[data-category-chips]");

  function renderCategoryChips() {
    if (!chipBox) return;
    var cats = facet("category");
    chipBox.innerHTML =
      '<button class="chip' + (state.category ? "" : " is-active") + '" type="button" data-cat="" ' +
      'aria-pressed="' + (!state.category) + '">All plans<span class="chip__count">' +
      all.length + "</span></button>" +
      cats.map(function (c) {
        var on = state.category === c;
        return '<button class="chip' + (on ? " is-active" : "") + '" type="button" data-cat="' + C.esc(c) +
          '" aria-pressed="' + on + '">' + C.esc(c) +
          '<span class="chip__count">' + countBy("category", c) + "</span></button>";
      }).join("");
  }

  /* ------------------------------------------------------------ drawer --- */
  function checkGroup(title, key, options) {
    return (
      '<div class="filter-group"><div class="filter-group__title">' + title + "</div>" +
      '<div class="filter-options" style="flex-direction:column">' +
      options.map(function (o) {
        var value = o.value !== undefined ? o.value : o;
        var label = o.label !== undefined ? o.label : o;
        var checked = state[key].indexOf(String(value)) > -1;
        return '<label class="filter-check"><input type="checkbox" data-group="' + key +
          '" value="' + C.esc(value) + '"' + (checked ? " checked" : "") + ">" +
          '<span class="filter-check__box">' + icon("check") + "</span>" +
          "<span>" + C.esc(label) + "</span>" +
          (o.count !== undefined ? '<span class="filter-check__count">' + o.count + "</span>" : "") +
          "</label>";
      }).join("") +
      "</div></div>"
    );
  }

  function renderDrawer() {
    var body = qs("[data-drawer-body]");
    if (!body) return;

    body.innerHTML =
      checkGroup("Type of infrastructure", "infrastructure", facet("infrastructure").map(function (v) {
        return { value: v, label: v, count: countBy("infrastructure", v) };
      })) +

      '<div class="filter-group"><div class="filter-group__title">Total surface area</div>' +
      '<div class="range-field">' +
      '<label class="sr-only" for="areaMin">Minimum built-up area</label>' +
      '<input id="areaMin" type="range" min="0" max="' + MAX_AREA + '" step="200" value="' + state.minArea + '" data-area-min>' +
      '<label class="sr-only" for="areaMax">Maximum built-up area</label>' +
      '<input id="areaMax" type="range" min="0" max="' + MAX_AREA + '" step="200" value="' + state.maxArea + '" data-area-max>' +
      '<div class="range-field__value" data-area-label></div></div></div>' +

      '<div class="filter-group"><div class="filter-group__title">Budget</div>' +
      '<div class="range-field">' +
      '<label class="sr-only" for="planPrice">Maximum licence price</label>' +
      '<input id="planPrice" type="range" min="4000" max="' + MAX_PRICE + '" step="1000" value="' + state.maxPrice + '" data-price>' +
      '<div class="range-field__value" data-price-label></div></div></div>' +

      checkGroup("Flooring", "flooring", D.FLOORING_TYPES.filter(function (f) {
        return countBy("flooring", f) > 0;
      }).map(function (v) {
        return { value: v, label: v, count: countBy("flooring", v) };
      })) +

      checkGroup("Configuration", "bedrooms", facet("bedrooms").filter(function (b) { return b > 0; })
        .map(function (v) {
          return { value: v, label: v + " bedroom" + (v > 1 ? "s" : ""), count: countBy("bedrooms", v) };
        })) +

      checkGroup("Levels", "floors", facet("floors").map(function (v) {
        return { value: v, label: v === 1 ? "Single storey" : v + " storeys", count: countBy("floors", v) };
      })) +

      checkGroup("Design style", "style", facet("style").map(function (v) {
        return { value: v, label: v, count: countBy("style", v) };
      })) +

      checkGroup("File format", "formats", ["DWG", "DXF", "PDF", "RVT"].map(function (v) {
        return { value: v, label: v, count: countBy("formats", v) };
      })) +

      '<div class="filter-group"><div class="filter-group__title">Library</div>' +
      '<label class="filter-check"><input type="checkbox" data-owned' + (state.owned ? " checked" : "") + ">" +
      '<span class="filter-check__box">' + icon("check") + "</span>" +
      "<span>Only plans I have licensed</span>" +
      '<span class="filter-check__count">' + Object.keys(D.ownedPlans()).length + "</span></label></div>";

    updateRangeLabels();
  }

  function updateRangeLabels() {
    var al = qs("[data-area-label]");
    if (al) {
      var lo = state.minArea, hi = state.maxArea;
      al.textContent = (lo === 0 && hi >= MAX_AREA)
        ? "Any surface area"
        : lo.toLocaleString("en-IN") + " – " + hi.toLocaleString("en-IN") + " sq.ft.";
    }
    var pl = qs("[data-price-label]");
    if (pl) {
      pl.textContent = state.maxPrice >= MAX_PRICE
        ? "Any budget"
        : "Up to " + D.formatINR(state.maxPrice);
    }
  }

  function activeCount() {
    var n = state.infrastructure.length + state.flooring.length + state.formats.length +
      state.style.length + state.bedrooms.length + state.floors.length;
    if (state.category) n++;
    if (state.q) n++;
    if (state.owned) n++;
    if (state.maxPrice < MAX_PRICE) n++;
    if (state.minArea > 0 || state.maxArea < MAX_AREA) n++;
    return n;
  }

  /* ------------------------------------------------------ applied chips -- */
  var GROUP_LABEL = {
    infrastructure: "Type",
    flooring: "Flooring",
    formats: "Format",
    style: "Style",
    bedrooms: "Bedrooms",
    floors: "Levels"
  };

  function renderAppliedChips() {
    var box = qs("[data-applied-chips]");
    if (!box) return;
    var chips = [];

    if (state.category) {
      chips.push('<span class="chip chip--applied">Category: ' + C.esc(state.category) +
        '<button type="button" data-remove-cat aria-label="Remove category filter">' + icon("close") + "</button></span>");
    }

    Object.keys(GROUP_LABEL).forEach(function (g) {
      state[g].forEach(function (v) {
        chips.push('<span class="chip chip--applied">' + GROUP_LABEL[g] + ": " + C.esc(v) +
          '<button type="button" data-remove-group="' + g + '" data-remove-value="' + C.esc(v) +
          '" aria-label="Remove filter">' + icon("close") + "</button></span>");
      });
    });

    if (state.q) {
      chips.push('<span class="chip chip--applied">Search: ' + C.esc(state.q) +
        '<button type="button" data-remove-q aria-label="Clear search">' + icon("close") + "</button></span>");
    }
    if (state.minArea > 0 || state.maxArea < MAX_AREA) {
      chips.push('<span class="chip chip--applied">' + state.minArea.toLocaleString("en-IN") + "–" +
        state.maxArea.toLocaleString("en-IN") + " sq.ft." +
        '<button type="button" data-remove-area aria-label="Clear area filter">' + icon("close") + "</button></span>");
    }
    if (state.maxPrice < MAX_PRICE) {
      chips.push('<span class="chip chip--applied">Under ' + D.formatINR(state.maxPrice) +
        '<button type="button" data-remove-price aria-label="Clear budget filter">' + icon("close") + "</button></span>");
    }
    if (state.owned) {
      chips.push('<span class="chip chip--applied">My licences' +
        '<button type="button" data-remove-owned aria-label="Clear library filter">' + icon("close") + "</button></span>");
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
        ? "Showing <strong>" + list.length + "</strong> of " + all.length + " licensed plan sets"
        : "No plans match the current filters";
    }

    var dc = qs("[data-drawer-count]");
    if (dc) dc.textContent = list.length;

    var fc = qs("[data-filter-count]");
    if (fc) {
      var n = activeCount();
      fc.textContent = n ? "(" + n + ")" : "";
    }

    grid.innerHTML = list.length
      ? list.map(function (p, i) { return C.planCard(p, i * 50); }).join("")
      : C.emptyState(
          "No plans match those filters",
          "Nothing in the library fits that combination. Widen the area or budget range, or ask us to adapt a nearby plan to your plot.",
          "Clear all filters",
          "data-clear-all"
        );

    renderCategoryChips();
    renderAppliedChips();
  }

  /* ------------------------------------------------------------- stats --- */
  var statsEl = qs("[data-plan-stats]");
  if (statsEl) {
    var totalSales = all.reduce(function (s, p) { return s + p.sales; }, 0);
    var avgRating = all.reduce(function (s, p) { return s + p.rating; }, 0) / all.length;
    statsEl.innerHTML = [
      { value: all.length, suffix: "", label: "Plan sets available" },
      { value: totalSales, suffix: "+", label: "Licences issued" },
      { value: Math.round(avgRating * 10) / 10, suffix: "", label: "Average rating", raw: true },
      { value: 4, suffix: "", label: "File formats included" }
    ].map(function (s) {
      return '<div class="stat"><span class="stat__value"' +
        (s.raw ? ">" + s.value : ' data-count="' + s.value + '" data-suffix="' + s.suffix + '">0') +
        '</span><span class="stat__label">' + s.label + "</span></div>";
    }).join("");
    U.initCounters(statsEl);
  }

  /* -------------------------------------------------------- how it works -- */
  var steps = qs("[data-mk-steps]");
  if (steps) {
    steps.innerHTML = [
      { icon: "search", t: "Filter and preview", d: "Browse by surface area, plot dimensions, flooring and infrastructure type. Every preview shows the massing and one fully drawn sample room." },
      { icon: "shield-check", t: "Choose a licence", d: "Personal for your own build, Commercial for a client project, Extended for unlimited builds with modification rights." },
      { icon: "download", t: "Download instantly", d: "The full drawing set unlocks immediately — DWG, DXF, PDF and Revit where available, plus the stamped title block." },
      { icon: "drafting", t: "Adapt if needed", d: "Our team can re-proportion any plan to your setbacks, orientation and local bylaws for a fixed fee." }
    ].map(function (s, i) {
      return '<article class="mk-step reveal" data-reveal-delay="' + (i + 1) + '">' +
        '<span class="mk-step__icon">' + icon(s.icon) + "</span>" +
        "<h3>" + s.t + "</h3><p>" + s.d + "</p></article>";
    }).join("");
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

  if (chipBox) {
    chipBox.addEventListener("click", function (e) {
      var chip = e.target.closest("[data-cat]");
      if (!chip) return;
      state.category = state.category === chip.dataset.cat ? "" : chip.dataset.cat;
      render();
    });
  }

  /* Drawer */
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

  document.addEventListener("change", function (e) {
    var box = e.target.closest("[data-group]");
    if (box) {
      var group = box.dataset.group, value = String(box.value);
      var i = state[group].indexOf(value);
      if (box.checked && i === -1) state[group].push(value);
      if (!box.checked && i > -1) state[group].splice(i, 1);
      render();
      return;
    }
    if (e.target.matches("[data-owned]")) {
      state.owned = e.target.checked;
      render();
      return;
    }
    if (e.target.matches("[data-price]")) { state.maxPrice = +e.target.value; updateRangeLabels(); render(); }
    if (e.target.matches("[data-area-min]")) {
      state.minArea = Math.min(+e.target.value, state.maxArea);
      e.target.value = state.minArea;
      updateRangeLabels();
      render();
    }
    if (e.target.matches("[data-area-max]")) {
      state.maxArea = Math.max(+e.target.value, state.minArea);
      e.target.value = state.maxArea;
      updateRangeLabels();
      render();
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target.matches("[data-price]")) { state.maxPrice = +e.target.value; updateRangeLabels(); }
    if (e.target.matches("[data-area-min]")) { state.minArea = Math.min(+e.target.value, state.maxArea); updateRangeLabels(); }
    if (e.target.matches("[data-area-max]")) { state.maxArea = Math.max(+e.target.value, state.minArea); updateRangeLabels(); }
  });

  function clearAll() {
    state.q = "";
    state.category = "";
    ["infrastructure", "flooring", "formats", "style", "bedrooms", "floors"]
      .forEach(function (k) { state[k] = []; });
    state.owned = false;
    state.maxPrice = MAX_PRICE;
    state.minArea = 0;
    state.maxArea = MAX_AREA;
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
    if (e.target.closest("[data-remove-cat]")) { state.category = ""; render(); return; }
    if (e.target.closest("[data-remove-q]")) {
      state.q = "";
      if (searchInput) searchInput.value = "";
      render();
      return;
    }
    if (e.target.closest("[data-remove-price]")) { state.maxPrice = MAX_PRICE; renderDrawer(); render(); return; }
    if (e.target.closest("[data-remove-area]")) {
      state.minArea = 0; state.maxArea = MAX_AREA;
      renderDrawer(); render();
      return;
    }
    if (e.target.closest("[data-remove-owned]")) { state.owned = false; renderDrawer(); render(); return; }
    if (e.target.closest("[data-clear-all]")) clearAll();
  });

  /* Deep links: floor-plans.html?category=Residential&infrastructure=Duplex */
  var catParam = U.param("category");
  if (catParam) state.category = catParam;
  ["infrastructure", "flooring", "style"].forEach(function (k) {
    var v = U.param(k);
    if (v) state[k] = [v];
  });
  var qParam = U.param("q");
  if (qParam) {
    state.q = qParam;
    if (searchInput) searchInput.value = qParam;
  }

  renderDrawer();
  render();
  U.observeReveals();
})();
