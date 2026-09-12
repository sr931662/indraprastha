/* ==========================================================================
   Careers — benefits, departments, job filtering.
   ========================================================================== */
(function () {
  "use strict";

  var D = window.DATA, C = window.CARDS, U = window.UI, icon = window.icon;
  var qs = U.qs, qsa = U.qsa;

  qsa("[data-icon]").forEach(function (el) { el.innerHTML = icon(el.dataset.icon); });

  /* --------------------------------------------------------- benefits ---- */
  var BENEFITS = [
    { icon: "trending", title: "Progression tied to responsibility", desc: "Named ownership of work fronts and projects, reviewed twice a year against what you actually ran." },
    { icon: "book", title: "Funded certification", desc: "PMP, NEBOSH, RICS pathway, IGBC accreditation — fees and study leave covered." },
    { icon: "helmet", title: "Site exposure by design", desc: "Studio staff spend scheduled time on live sites. It is written into the role, not left to chance." },
    { icon: "shield-check", title: "Health cover for family", desc: "Comprehensive medical cover extending to spouse, children and dependent parents." },
    { icon: "clock", title: "Predictable hours", desc: "We plan resourcing against the programme. Sustained overtime is treated as a planning failure." },
    { icon: "users", title: "Friday technical sessions", desc: "Two hours every week where someone presents a detail, a failure or a new method to the whole practice." }
  ];

  var benefits = qs("[data-benefits]");
  if (benefits) {
    benefits.innerHTML = BENEFITS.map(function (b, i) {
      return '<article class="benefit-card reveal" data-reveal-delay="' + Math.min(i + 1, 6) + '">' +
        '<span class="benefit-card__icon">' + icon(b.icon) + "</span>" +
        "<h3>" + b.title + "</h3><p>" + b.desc + "</p></article>";
    }).join("");
  }

  /* ------------------------------------------------------ departments ---- */
  var depts = qs("[data-departments]");
  if (depts) {
    var counts = {};
    D.jobs.forEach(function (j) { counts[j.department] = (counts[j.department] || 0) + 1; });
    var allDepts = ["Architecture", "Engineering", "Construction", "Project Management",
      "Interior Design", "Restoration", "Business Development", "Operations"];
    depts.innerHTML = allDepts.map(function (d) {
      var n = counts[d] || 0;
      return '<article class="dept-card reveal"><h3>' + d + "</h3>" +
        '<span class="count">' + (n ? n + (n === 1 ? " open role" : " open roles") : "No open roles") +
        "</span></article>";
    }).join("");
  }

  /* -------------------------------------------------------- job filter --- */
  var list = qs("[data-job-list]");
  if (!list) return;

  var all = D.jobs;
  var state = { q: "", department: "", location: "", type: "" };

  function fill(sel, values) {
    if (!sel) return;
    values.forEach(function (v) {
      var o = document.createElement("option");
      o.value = v; o.textContent = v;
      sel.appendChild(o);
    });
  }

  fill(qs('[data-filter="department"]'), D.unique(all, "department"));
  fill(qs('[data-filter="location"]'), D.unique(all, "location"));
  fill(qs('[data-filter="type"]'), D.unique(all, "type"));

  function matches(j) {
    if (state.department && j.department !== state.department) return false;
    if (state.location && j.location !== state.location) return false;
    if (state.type && j.type !== state.type) return false;
    if (state.q) {
      var hay = [j.title, j.department, j.location, j.type, j.summary, j.experience]
        .join(" ").toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) return false;
    }
    return true;
  }

  var LABELS = { department: "Department", location: "Location", type: "Type" };

  function renderChips() {
    var box = qs("[data-applied-chips]");
    if (!box) return;
    var active = Object.keys(LABELS).filter(function (k) { return state[k]; });
    box.innerHTML = active.length
      ? active.map(function (k) {
          return '<span class="chip chip--applied">' + LABELS[k] + ": " + C.esc(state[k]) +
            '<button type="button" data-remove="' + k + '" aria-label="Remove filter">' +
            icon("close") + "</button></span>";
        }).join("") + '<button class="chip chip--clear" type="button" data-clear-all>Clear all</button>'
      : "";
  }

  function render() {
    var results = all.filter(matches).sort(function (a, b) {
      return a.posted > b.posted ? -1 : 1;
    });

    var countEl = qs("[data-count]");
    if (countEl) {
      countEl.innerHTML = results.length
        ? "<strong>" + results.length + "</strong> open " + (results.length === 1 ? "position" : "positions")
        : "No positions match those filters";
    }

    list.innerHTML = results.length
      ? results.map(function (j, i) { return C.jobCard(j, i * 55); }).join("")
      : C.emptyState(
          "No matching roles",
          "Nothing open matches that combination right now. Clear the filters, or send your portfolio to careers@indraprastha.design and we will keep it on file.",
          "Clear all filters",
          "data-clear-all"
        );

    renderChips();
  }

  var searchInput = qs("[data-search]");
  if (searchInput) {
    searchInput.addEventListener("input", U.debounce(function () {
      state.q = searchInput.value.trim();
      render();
    }, 200));
  }

  qsa("[data-filter]").forEach(function (sel) {
    sel.addEventListener("change", function () {
      state[sel.dataset.filter] = sel.value;
      render();
    });
  });

  document.addEventListener("click", function (e) {
    var rm = e.target.closest("[data-remove]");
    if (rm) {
      var k = rm.dataset.remove;
      state[k] = "";
      var sel = qs('[data-filter="' + k + '"]');
      if (sel) sel.value = "";
      render();
      return;
    }
    if (e.target.closest("[data-clear-all]")) {
      state.q = ""; state.department = ""; state.location = ""; state.type = "";
      if (searchInput) searchInput.value = "";
      qsa("[data-filter]").forEach(function (s) { s.value = ""; });
      render();
    }
  });

  var dep = U.param("department");
  if (dep) {
    state.department = dep;
    var sel = qs('[data-filter="department"]');
    if (sel) sel.value = dep;
  }

  render();
  U.observeReveals();
  U.guardImages();
})();
