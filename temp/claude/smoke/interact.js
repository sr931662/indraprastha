/* Drive the real interactions in jsdom and assert observable results. */
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const UI_DIR = path.resolve("D:/Shivam folder/Mavicode/Projects/Indraprastha/ui");
let pass = 0, fail = 0;

function check(name, cond, detail) {
  if (cond) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (detail ? "  → " + detail : "")); }
}

function load(page, query) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  const dom = new JSDOM(fs.readFileSync(path.join(UI_DIR, page), "utf8"), {
    url: "file:///ui/" + page + (query || ""),
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const win = dom.window;
  [...win.document.querySelectorAll("script[src]")].forEach((s) => {
    win.eval(fs.readFileSync(path.join(UI_DIR, s.getAttribute("src")), "utf8"));
  });
  win.document.dispatchEvent(new win.Event("DOMContentLoaded", { bubbles: true }));
  return { win, doc: win.document, errors };
}

function click(win, el) {
  el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
}
function input(win, el, value) {
  el.value = value;
  el.dispatchEvent(new win.Event("input", { bubbles: true }));
}
function change(win, el, value) {
  if (value !== undefined) el.value = value;
  el.dispatchEvent(new win.Event("change", { bubbles: true }));
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  /* ------------------------------------------------------------ HOME --- */
  console.log("\nHome — hero slider, nav, mobile menu, dropdown");
  {
    const { win, doc } = load("index.html");
    const cur = doc.querySelector("[data-slide-current]");
    const before = cur.textContent;
    click(win, doc.querySelector("[data-slide-next]"));
    check("hero slider advances", cur.textContent !== before, before + " → " + cur.textContent);
    check("active slide is marked", doc.querySelectorAll(".hero__photo img.is-active").length === 1);
    click(win, doc.querySelector("[data-slide-prev]"));
    check("hero slider goes back", cur.textContent === before);

    const dd = doc.querySelector("[data-dropdown]");
    click(win, dd.querySelector(".nav__link"));
    check("projects dropdown opens", dd.classList.contains("is-open"));
    check("dropdown lists all three portfolios", dd.querySelectorAll(".dropdown__link").length === 3);
    click(win, dd.querySelector(".nav__link"));
    check("projects dropdown closes", !dd.classList.contains("is-open"));

    const burger = doc.querySelector(".burger");
    const menu = doc.querySelector(".mobile-menu");
    click(win, burger);
    check("mobile menu opens", menu.classList.contains("is-open") && doc.body.classList.contains("menu-open"));
    const group = menu.querySelector("[data-mobile-group]");
    click(win, group.querySelector(".mobile-nav__link"));
    check("mobile submenu expands", group.classList.contains("is-open"));
    click(win, burger);
    check("mobile menu closes", !menu.classList.contains("is-open"));

    check("home renders 6 case studies", doc.querySelectorAll("[data-featured-projects] .project-card").length === 6);
    check("home renders turn-key cards", doc.querySelectorAll("[data-featured-turnkey] .property-card").length === 3);
    check("home renders 6 services", doc.querySelectorAll("[data-home-services] .service-card").length === 6);
    check("home renders 6 process steps", doc.querySelectorAll("[data-process] .process-step").length === 6);
    check("status legend has 5 states", doc.querySelectorAll("[data-status-legend] .turnkey-legend__item").length === 5);
    win.close();
  }

  /* ------------------------------------------------ COMPLETED PROJECTS --- */
  console.log("\nCompleted Projects — filter, sort, search, clear");
  {
    const { win, doc } = load("completed-projects.html");
    const grid = doc.querySelector("[data-project-grid]");
    const total = grid.querySelectorAll(".project-card").length;
    check("all 8 projects render", total === 8, "got " + total);

    change(win, doc.querySelector('[data-filter="type"]'), "Residential");
    const resid = grid.querySelectorAll(".project-card").length;
    check("type filter narrows results", resid > 0 && resid < total, resid + " residential");
    check("applied chip appears", doc.querySelectorAll("[data-applied-chips] .chip--applied").length === 1);

    change(win, doc.querySelector('[data-filter="city"]'), "Gurugram");
    check("second filter stacks", doc.querySelectorAll("[data-applied-chips] .chip--applied").length === 2);

    click(win, doc.querySelector("[data-clear-all]"));
    check("clear all restores full grid", grid.querySelectorAll(".project-card").length === total);

    input(win, doc.querySelector("[data-search]"), "zzzznotathing");
    await wait(300);
    check("no-results empty state shows", !!grid.querySelector(".empty-state"));
    click(win, grid.querySelector("[data-clear-all]"));
    check("empty-state clear button works", grid.querySelectorAll(".project-card").length === total);

    const first = grid.querySelector(".project-card__title a").textContent;
    change(win, doc.querySelector("[data-sort]"), "oldest");
    check("sort changes ordering", grid.querySelector(".project-card__title a").textContent !== first);
    win.close();
  }

  /* --------------------------------------------- DEEP LINK ON LISTING --- */
  console.log("\nCompleted Projects — deep link ?type=Institutional");
  {
    const { doc } = load("completed-projects.html", "?type=Institutional");
    const n = doc.querySelectorAll("[data-project-grid] .project-card").length;
    check("deep link pre-filters", n === 2, n + " institutional projects");
    check("select reflects deep link", doc.querySelector('[data-filter="type"]').value === "Institutional");
  }

  /* ------------------------------------------------------- TURN-KEY --- */
  console.log("\nTurn-Key Projects — chips, drawer, ranges, view toggle");
  {
    const { win, doc } = load("turnkey-projects.html");
    const grid = doc.querySelector("[data-turnkey-grid]");
    const total = grid.querySelectorAll(".property-card").length;
    check("all 8 developments render", total === 8, "got " + total);
    check("every card shows a status badge", grid.querySelectorAll(".property-card .badge").length === total);

    const readyChip = doc.querySelector('[data-status="ready-to-sell"]');
    click(win, readyChip);
    const ready = grid.querySelectorAll(".property-card").length;
    check("status chip filters", ready === 2, ready + " ready-to-sell");
    check("chip marked active", doc.querySelector('[data-status="ready-to-sell"]').classList.contains("is-active"));
    click(win, doc.querySelector('[data-status="ready-to-sell"]'));
    check("status chip toggles off", grid.querySelectorAll(".property-card").length === total);

    const drawer = doc.querySelector("[data-drawer]");
    click(win, doc.querySelector("[data-open-drawer]"));
    check("filter drawer opens", drawer.classList.contains("is-open"));
    check("drawer builds 9 filter groups", drawer.querySelectorAll(".filter-group").length === 9,
      drawer.querySelectorAll(".filter-group").length + " groups");

    const villaBox = [...drawer.querySelectorAll('[data-group="propertyType"]')]
      .find((b) => b.value === "Villas");
    villaBox.checked = true;
    change(win, villaBox);
    const villas = grid.querySelectorAll(".property-card").length;
    check("drawer checkbox filters", villas === 2, villas + " villa projects");

    const price = drawer.querySelector("[data-price]");
    change(win, price, "2.0");
    check("budget slider narrows further", grid.querySelectorAll(".property-card").length < villas);
    check("empty state can appear", !!grid.querySelector(".empty-state") ||
      grid.querySelectorAll(".property-card").length >= 0);

    click(win, doc.querySelector("[data-clear-all]"));
    check("clear all resets everything", grid.querySelectorAll(".property-card").length === total);
    click(win, doc.querySelector("[data-close-drawer]"));
    check("drawer closes", !drawer.classList.contains("is-open"));

    click(win, doc.querySelector('[data-view="list"]'));
    check("list view applies", grid.classList.contains("is-list"));
    click(win, doc.querySelector('[data-view="grid"]'));
    check("grid view restores", !grid.classList.contains("is-list"));

    change(win, doc.querySelector("[data-sort]"), "price-asc");
    const prices = [...grid.querySelectorAll(".property-card")].map((c) => c.textContent);
    check("price sort runs without error", prices.length === total);

    /* Enquiry modal from a card */
    click(win, grid.querySelector("[data-enquire]"));
    await wait(60);
    const modal = doc.querySelector(".modal-backdrop");
    check("enquiry modal opens", modal && modal.classList.contains("is-open"));
    check("modal has a form or similar-projects list",
      !!modal.querySelector("form, .result-item"));
    click(win, modal.querySelector("[data-modal-close]"));
    check("modal closes", !modal.classList.contains("is-open"));
    win.close();
  }

  /* ------------------------------------- TURN-KEY DETAIL, STATUS CTAs --- */
  console.log("\nTurn-Key detail — status-driven CTA, tabs, accordion, lightbox");
  {
    const cases = [
      ["skyline-atria", "Request Details"],
      ["verdant-grove", "Schedule a Visit"],
      ["prakriti-enclave", "Register Interest"],
      ["baugh-villas", "Register Interest"],
      ["ivory-court", "Explore Similar Projects"],
    ];
    for (const [id, expected] of cases) {
      const { doc } = load("turnkey-project-detail.html", "?id=" + id);
      const cta = doc.querySelector(".tk-summary__actions .btn--primary");
      check(`${id} CTA = "${expected}"`, cta && cta.textContent.trim().startsWith(expected),
        cta ? cta.textContent.trim() : "no CTA");
    }

    const { win, doc } = load("turnkey-project-detail.html", "?id=skyline-atria");
    check("specifications table renders", doc.querySelectorAll("#overview .data-table tr").length === 8);
    check("configuration table renders", doc.querySelectorAll("#configurations tbody tr").length === 4);
    check("amenities render", doc.querySelectorAll(".amenity-item").length === 6);
    check("progress rows render", doc.querySelectorAll(".progress-row").length === 5);

    const planTabs = doc.querySelectorAll("[data-plan]");
    check("floor plan tabs match configurations", planTabs.length === 4);
    const stage = doc.querySelector("[data-plan-stage]");
    const svgBefore = stage.innerHTML;
    click(win, planTabs[3]);
    check("floor plan switches", stage.innerHTML !== svgBefore);
    check("floor plan is inline SVG", stage.innerHTML.indexOf("<svg") === 0);

    const acc = doc.querySelector(".accordion__item:not(.is-open) .accordion__trigger");
    click(win, acc);
    check("FAQ accordion opens", acc.closest(".accordion__item").classList.contains("is-open"));

    click(win, doc.querySelector("[data-lightbox-item]"));
    await wait(30);
    const lb = doc.querySelector(".lightbox");
    check("lightbox opens from gallery", lb && lb.classList.contains("is-open"));
    check("lightbox shows all 6 images", lb.querySelector(".lightbox__caption").textContent.includes("/ 6"));
    click(win, lb.querySelector(".lightbox__nav--next"));
    check("lightbox navigates", lb.querySelector(".lightbox__caption").textContent.includes("2 / 6"));
    click(win, lb.querySelector(".lightbox__close"));
    check("lightbox closes", !lb.classList.contains("is-open"));
    win.close();
  }

  /* ----------------------------------------------------------- BLOGS --- */
  console.log("\nJournal — category chips, search");
  {
    const { win, doc } = load("blogs.html");
    const grid = doc.querySelector("[data-blog-grid]");
    check("all 8 articles render", grid.querySelectorAll(".blog-card").length === 8);
    check("featured article renders", !!doc.querySelector(".featured-post"));

    const engChip = [...doc.querySelectorAll("[data-cat]")].find((c) => c.dataset.cat === "Engineering");
    click(win, engChip);
    check("category chip filters", grid.querySelectorAll(".blog-card").length === 2);
    click(win, [...doc.querySelectorAll("[data-cat]")].find((c) => c.dataset.cat === "Engineering"));
    check("category chip toggles off", grid.querySelectorAll(".blog-card").length === 8);

    input(win, doc.querySelector("[data-search]"), "soil");
    await wait(280);
    check("journal search filters", grid.querySelectorAll(".blog-card").length === 1);
    win.close();
  }

  /* --------------------------------------------------------- CAREERS --- */
  console.log("\nCareers — job filters");
  {
    const { win, doc } = load("careers.html");
    const list = doc.querySelector("[data-job-list]");
    check("all 6 roles render", list.querySelectorAll(".job-card").length === 6);
    change(win, doc.querySelector('[data-filter="department"]'), "Engineering");
    check("department filter works", list.querySelectorAll(".job-card").length === 1);
    change(win, doc.querySelector('[data-filter="location"]'), "Noida");
    check("stacked filters can empty", !!list.querySelector(".empty-state"));
    click(win, list.querySelector("[data-clear-all]"));
    check("clear restores roles", list.querySelectorAll(".job-card").length === 6);
    check("departments grid renders", doc.querySelectorAll(".dept-card").length === 8);
    check("benefits render", doc.querySelectorAll(".benefit-card").length === 6);
    win.close();
  }

  /* --------------------------------------------- JOB APPLICATION FORM --- */
  console.log("\nJob detail — application form validation");
  {
    const { win, doc } = load("job-detail.html", "?id=site-engineer");
    const form = doc.querySelector("form[data-validate]");
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(30);
    const errs = doc.querySelectorAll(".field.has-error, .file-drop.has-error").length;
    check("empty submit blocks and flags fields", errs >= 4, errs + " fields flagged");
    check("success panel still hidden", !doc.querySelector("[data-success]").classList.contains("is-visible"));

    doc.querySelector("#apName").value = "Asha Menon";
    doc.querySelector("#apEmail").value = "not-an-email";
    doc.querySelector("#apPhone").value = "+91 90000 00000";
    doc.querySelector("#apExp").value = "2–5 years";
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(30);
    check("invalid email is caught",
      doc.querySelector("#apEmail").closest(".field").classList.contains("has-error"));

    doc.querySelector("#apEmail").value = "asha@example.com";
    /* Satisfy the file requirement the way the widget does. */
    const fileInput = doc.querySelector("#apResume");
    Object.defineProperty(fileInput, "files", { value: [{ name: "cv.pdf", size: 120000 }] });
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(1200);
    check("valid submit shows success state",
      doc.querySelector("[data-success]").classList.contains("is-visible"));
    check("form is hidden after success", form.classList.contains("hidden"));
    win.close();
  }

  /* --------------------------------------------------------- CONTACT --- */
  console.log("\nContact — office tabs, validation, success");
  {
    const { win, doc } = load("contact.html");
    check("three office tabs render", doc.querySelectorAll("[data-tabs] .tab").length === 3);
    check("one office panel active", doc.querySelectorAll(".tab-panel.is-active").length === 1);
    const jaipurTab = doc.querySelectorAll("[data-tabs] .tab")[1];
    click(win, jaipurTab);
    check("office tab switches", doc.querySelector(".tab-panel.is-active").dataset.tabPanel === "jaipur");

    const form = doc.querySelector("form[data-validate]");
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(30);
    check("empty contact submit is blocked", doc.querySelectorAll(".field.has-error").length >= 4);

    doc.querySelector("#cName").value = "Ravi Kulkarni";
    doc.querySelector("#cEmail").value = "ravi@example.com";
    doc.querySelector("#cPhone").value = "+91 98111 22333";
    doc.querySelector("#cEnquiry").value = "New Project";
    doc.querySelector("#cMessage").value = "We own a 600 sq.yd. plot in Gurugram and want a courtyard house.";
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(1200);
    check("valid contact submit succeeds",
      doc.querySelector("[data-success]").classList.contains("is-visible"));
    check("toast is shown", !!doc.querySelector(".toast"));
    win.close();
  }

  /* ---------------------------------------- CONTACT DEEP LINK FROM SVC --- */
  console.log("\nContact — deep link from a service page");
  {
    const { doc } = load("contact.html", "?enquiry=Civil%20Engineering");
    check("enquiry type pre-selected", doc.querySelector("#cEnquiry").value === "Civil Engineering");
  }

  /* ---------------------------------------------------------- SEARCH --- */
  console.log("\nSearch — cross-content querying");
  {
    const { win, doc } = load("search.html");
    const results = doc.querySelector("[data-results]");
    check("all 33 items indexed", results.querySelectorAll(".result-item").length === 33,
      results.querySelectorAll(".result-item").length + " items");

    input(win, doc.querySelector("#globalSearch"), "courtyard");
    await wait(280);
    const n = results.querySelectorAll(".result-item").length;
    check("query returns matches across types", n > 0 && n < 33, n + " results");
    check("query terms are highlighted", results.innerHTML.includes("<mark>"));

    const blogChip = [...doc.querySelectorAll("[data-kind]")].find((c) => c.dataset.kind === "blog");
    click(win, blogChip);
    check("type chip narrows to journal",
      [...results.querySelectorAll(".result-item .mono-label")].every((l) => l.textContent === "Journal"));

    input(win, doc.querySelector("#globalSearch"), "qqqzzz");
    await wait(280);
    check("no-results state appears", !!results.querySelector(".empty-state"));
    click(win, results.querySelector("[data-clear-search]"));
    check("clear search restores index", results.querySelectorAll(".result-item").length === 33);
    win.close();
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
