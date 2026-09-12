/* Marketplace: filtering, locked previews, purchase flow, unlock. */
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
  vc.on("error", (...a) => errors.push(a.join(" ")));
  const dom = new JSDOM(fs.readFileSync(path.join(UI_DIR, page), "utf8"), {
    url: "https://demo.local/" + page + (query || ""),
    runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
  });
  const win = dom.window;
  // jsdom lacks pointer capture on elements
  win.Element.prototype.setPointerCapture = function () {};
  win.Element.prototype.releasePointerCapture = function () {};
  [...win.document.querySelectorAll("script[src]")].forEach((s) =>
    win.eval(fs.readFileSync(path.join(UI_DIR, s.getAttribute("src")), "utf8")));
  win.document.dispatchEvent(new win.Event("DOMContentLoaded", { bubbles: true }));
  return { win, doc: win.document, errors };
}

const click = (win, el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
const input = (win, el, v) => { el.value = v; el.dispatchEvent(new win.Event("input", { bubbles: true })); };
const change = (win, el, v) => { if (v !== undefined) el.value = v; el.dispatchEvent(new win.Event("change", { bubbles: true })); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  /* ------------------------------------------------------- LISTING --- */
  console.log("\nMarketplace listing — render, filters, ranges, sort");
  {
    const { win, doc, errors } = load("floor-plans.html");
    check("page runs without errors", errors.length === 0, errors[0]);

    const grid = doc.querySelector("[data-plan-grid]");
    const total = grid.querySelectorAll(".plan-card").length;
    check("all 12 plans render", total === 12, "got " + total);
    check("every card draws an SVG plan", grid.querySelectorAll(".plan-card .fp-svg").length === 12);
    check("every card is marked protected", grid.querySelectorAll(".plan-card__canvas.fp-protected").length === 12);
    check("every card carries a watermark", grid.querySelectorAll(".plan-card .fp-watermark").length === 12);
    check("category chips render", doc.querySelectorAll("[data-category-chips] [data-cat]").length === 6);

    // category filter
    const resChip = [...doc.querySelectorAll("[data-cat]")].find((c) => c.dataset.cat === "Residential");
    click(win, resChip);
    const nRes = grid.querySelectorAll(".plan-card").length;
    check("category chip filters", nRes === 6, nRes + " residential");
    click(win, [...doc.querySelectorAll("[data-cat]")].find((c) => c.dataset.cat === "Residential"));
    check("category chip toggles off", grid.querySelectorAll(".plan-card").length === total);

    // drawer + infrastructure filter
    const drawer = doc.querySelector("[data-drawer]");
    click(win, doc.querySelector("[data-open-drawer]"));
    check("filter drawer opens", drawer.classList.contains("is-open"));
    check("drawer builds 9 groups", drawer.querySelectorAll(".filter-group").length === 9,
      drawer.querySelectorAll(".filter-group").length + "");

    const villaBox = [...drawer.querySelectorAll('[data-group="infrastructure"]')]
      .find((b) => b.value === "Independent Villa");
    villaBox.checked = true;
    change(win, villaBox);
    check("infrastructure filter works", grid.querySelectorAll(".plan-card").length === 1);
    villaBox.checked = false;
    change(win, villaBox);

    // surface area range — the user's headline filter
    const areaMin = drawer.querySelector("[data-area-min]");
    const areaMax = drawer.querySelector("[data-area-max]");
    change(win, areaMin, "2000");
    const big = grid.querySelectorAll(".plan-card").length;
    check("min surface area filters", big > 0 && big < total, big + " plans ≥ 2000 sq.ft.");
    change(win, areaMax, "4000");
    const band = grid.querySelectorAll(".plan-card").length;
    check("area band narrows further", band <= big, band + " plans in 2000–4000");
    check("area chip appears", !!doc.querySelector("[data-remove-area]"));
    click(win, doc.querySelector("[data-remove-area]"));
    check("area filter clears", grid.querySelectorAll(".plan-card").length === total);

    // flooring filter
    click(win, doc.querySelector("[data-open-drawer]"));
    const kota = [...drawer.querySelectorAll('[data-group="flooring"]')].find((b) => b.value === "Kota Stone");
    kota.checked = true;
    change(win, kota);
    const kn = grid.querySelectorAll(".plan-card").length;
    check("flooring filter works", kn > 0 && kn < total, kn + " with Kota Stone");

    // budget
    const price = drawer.querySelector("[data-price]");
    change(win, price, "10000");
    check("budget filter stacks", grid.querySelectorAll(".plan-card").length < kn);

    click(win, doc.querySelector("[data-clear-all]"));
    check("clear all resets", grid.querySelectorAll(".plan-card").length === total);

    // empty state
    input(win, doc.querySelector("[data-search]"), "zzzznothing");
    await wait(300);
    check("no-results state shows", !!grid.querySelector(".empty-state"));
    click(win, grid.querySelector("[data-clear-all]"));

    // sort
    change(win, doc.querySelector("[data-sort]"), "price-asc");
    const firstPrice = grid.querySelector(".plan-card .amount").textContent;
    change(win, doc.querySelector("[data-sort]"), "price-desc");
    check("price sort reorders", grid.querySelector(".plan-card .amount").textContent !== firstPrice);

    change(win, doc.querySelector("[data-sort]"), "area-desc");
    const firstArea = grid.querySelector(".plan-specs dd").textContent;
    check("area sort puts largest first", firstArea.replace(/[^\d]/g, "") === "24000", firstArea);

    // view toggle
    click(win, doc.querySelector('[data-view="list"]'));
    check("list view applies", grid.classList.contains("is-list"));
    win.close();
  }

  /* ------------------------------------------------ PROTECTION (DOM) --- */
  console.log("\nProtection — what a browsing visitor can actually reach");
  {
    const { win, doc } = load("floor-plan-detail.html", "?id=fp-aranya-courtyard");
    const D = win.DATA;
    const plan = D.byId(D.floorPlans, "fp-aranya-courtyard");
    const html = doc.documentElement.innerHTML;

    const sample = plan.rooms[plan.sampleRoom].n.toUpperCase();
    const leaked = plan.rooms.filter((r, i) => i !== plan.sampleRoom && html.includes(r.n.toUpperCase()));
    check("no withheld room names in the DOM", leaked.length === 0,
      leaked.map((r) => r.n).join(", "));
    check("sample room is shown", html.includes(sample));

    const stage = doc.querySelector("[data-viewer-stage]");
    const dims = (stage.innerHTML.match(/[0-9]+'(-[0-9]+")? × /g) || []).length;
    check("only the sample room shows dimensions", dims === 1, dims + " dimension pairs");
    check("no furniture layer in locked stage", !stage.innerHTML.includes("fp-furn") ||
      stage.innerHTML.split("fp-furn").length - 1 <= 1);
    check("no electrical layer in locked stage", !stage.innerHTML.includes("fp-elec"));
    check("no plumbing layer in locked stage", !stage.innerHTML.includes("fp-plumb"));
    check("no door swings in locked stage", !stage.innerHTML.includes("fp-door"));
    check("watermark present", !!doc.querySelector(".fp-watermark"));
    check("lock strip present", !!doc.querySelector(".lock-strip"));

    // paid layer toggles are disabled
    const paidLayers = [...doc.querySelectorAll("[data-layer]")]
      .filter((b) => ["openings", "dimensions", "furniture", "electrical", "plumbing"].includes(b.dataset.layer));
    check("paid layers are disabled", paidLayers.every((b) => b.hasAttribute("disabled")),
      paidLayers.filter((b) => !b.hasAttribute("disabled")).length + " enabled");
    check("free layers are usable", [...doc.querySelectorAll("[data-layer]")]
      .filter((b) => ["grid", "walls"].includes(b.dataset.layer))
      .every((b) => !b.hasAttribute("disabled")));

    // clicking a locked layer must not reveal anything
    click(win, paidLayers[0]);
    check("clicking a locked layer does nothing",
      !doc.querySelector("[data-viewer-stage]").innerHTML.includes("fp-door"));

    // downloads unavailable
    check("no download buttons while locked", doc.querySelectorAll("[data-download]").length === 0);
    check("print is disabled while locked", doc.querySelector("[data-print]").hasAttribute("disabled"));

    // zoom clamped
    const zoomIn = doc.querySelector("[data-zoom-in]");
    for (let i = 0; i < 12; i++) click(win, zoomIn);
    const z = parseInt(doc.querySelector("[data-zoom-label]").textContent, 10);
    check("zoom is capped on previews", z <= 130, z + "%");
    win.close();
  }

  /* --------------------------------------------------- PURCHASE FLOW --- */
  console.log("\nPurchase flow — licence tiers, validation, unlock");
  {
    const { win, doc } = load("floor-plan-detail.html", "?id=fp-anantara-3bhk");

    check("three licence tiers offered", doc.querySelectorAll("[data-tier]").length === 3);
    const commercial = doc.querySelector('[data-tier="commercial"]');
    check("commercial preselected", commercial.classList.contains("is-selected"));

    const priceBefore = doc.querySelector(".buy-panel__price .amount").textContent;
    click(win, doc.querySelector('[data-tier="extended"]'));
    const priceAfter = doc.querySelector(".buy-panel__price .amount").textContent;
    check("tier switch changes price", priceBefore !== priceAfter, priceBefore + " → " + priceAfter);
    check("extended is now selected", doc.querySelector('[data-tier="extended"]').classList.contains("is-selected"));

    click(win, doc.querySelector('[data-tier="commercial"]'));

    // open checkout
    click(win, doc.querySelector("[data-open-buy]"));
    await wait(120);
    const modal = doc.querySelector(".modal-backdrop");
    check("checkout modal opens", modal && modal.classList.contains("is-open"));

    const form = doc.querySelector("[data-checkout]");
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(60);
    check("empty checkout is blocked", doc.querySelectorAll(".field.has-error").length >= 2);
    check("plan still locked after failed submit", !win.DATA.isOwned("fp-anantara-3bhk"));

    // fill but leave terms unchecked
    doc.querySelector("#buyName").value = "Asha Menon";
    doc.querySelector("#buyEmail").value = "asha@example.com";
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(60);
    check("terms are enforced", !win.DATA.isOwned("fp-anantara-3bhk"));
    check("terms error is shown", doc.querySelector("[data-terms-error]").style.display === "flex");

    // accept and pay
    doc.querySelector("#buyTerms").checked = true;
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await wait(1400);

    check("licence is granted", win.DATA.isOwned("fp-anantara-3bhk"));
    const lic = win.DATA.ownedPlans()["fp-anantara-3bhk"];
    check("licence records the tier", lic.tier === "commercial", lic.tier);
    check("licence records the buyer", lic.buyer === "Asha Menon");
    check("licence id issued", /^IND-LIC-/.test(lic.licenseId), lic.licenseId);

    /* ---- unlocked state ---- */
    const stage = doc.querySelector("[data-viewer-stage]");
    const plan = win.DATA.byId(win.DATA.floorPlans, "fp-anantara-3bhk");
    const shown = plan.rooms.filter((r) => stage.innerHTML.includes(r.n.toUpperCase())).length;
    check("all room names now render", shown === plan.rooms.filter((r) => r.a > 60).length || shown >= 7,
      shown + " of " + plan.rooms.length);
    const dims = (stage.innerHTML.match(/[0-9]+'(-[0-9]+")? × /g) || []).length;
    check("dimensions now render", dims >= 5, dims + " dimension pairs");
    check("door swings now render", stage.innerHTML.includes("fp-door"));
    check("furniture now renders", stage.innerHTML.includes("fp-furn"));
    check("watermark removed from viewer", !doc.querySelector("[data-viewer-stage] .fp-watermark"));
    check("related (unowned) cards keep their watermark", doc.querySelectorAll(".plan-card .fp-watermark").length === 3);
    check("lock strip removed", !doc.querySelector(".lock-strip"));
    check("paid layers now enabled",
      [...doc.querySelectorAll("[data-layer]")].every((b) => !b.hasAttribute("disabled")));
    check("downloads now offered", doc.querySelectorAll("[data-download]").length === plan.formats.length);
    check("licence certificate shown", !!doc.querySelector(".cert"));
    check("certificate shows licence id", doc.querySelector(".cert").textContent.includes(lic.licenseId));
    check("print now enabled", !doc.querySelector("[data-print]").hasAttribute("disabled"));

    // layer toggle now works
    const furnBtn = doc.querySelector('[data-layer="furniture"]');
    click(win, furnBtn);
    check("furniture layer can be toggled off",
      !doc.querySelector("[data-viewer-stage]").innerHTML.includes("fp-furn"));

    // zoom now uncapped
    for (let i = 0; i < 12; i++) click(win, doc.querySelector("[data-zoom-in]"));
    check("zoom unlocked after purchase",
      parseInt(doc.querySelector("[data-zoom-label]").textContent, 10) > 130);

    // reset demo
    click(win, doc.querySelector("[data-revoke]"));
    check("demo reset re-locks the plan", !win.DATA.isOwned("fp-anantara-3bhk"));
    check("watermark returns after reset", !!doc.querySelector("[data-viewer-stage] .fp-watermark"));
    win.close();
  }

  /* -------------------------------------------------- OWNED IN LISTING --- */
  console.log("\nOwned plans surface in the listing");
  {
    const { win, doc } = load("floor-plans.html");
    win.DATA.grantPlan("fp-skyline-studio", "personal", "Demo User");
    // re-render by toggling a filter
    change(win, doc.querySelector("[data-sort]"), "newest");
    const owned = [...doc.querySelectorAll(".plan-card")]
      .filter((c) => c.querySelector(".fp-lock-badge--owned"));
    check("licensed plan shows an owned badge", owned.length === 1, owned.length + "");
    check("owned card is not protected",
      owned[0] && !owned[0].querySelector(".plan-card__canvas").classList.contains("fp-protected"));
    check("owned card has no watermark", owned[0] && !owned[0].querySelector(".fp-watermark"));
    win.DATA.revokeAllPlans();
    win.close();
  }

  /* ------------------------------------------------------ INTEGRATION --- */
  console.log("\nSite integration");
  {
    const { doc } = load("index.html");
    const dd = [...doc.querySelectorAll(".dropdown__link")].map((a) => a.getAttribute("href"));
    check("marketplace is in the Projects dropdown", dd.includes("floor-plans.html"), dd.join(", "));
    const footer = [...doc.querySelectorAll(".site-footer a")].map((a) => a.getAttribute("href"));
    check("marketplace is in the footer", footer.includes("floor-plans.html"));
    const mob = [...doc.querySelectorAll(".mobile-nav__sub a")].map((a) => a.getAttribute("href"));
    check("marketplace is in the mobile menu", mob.includes("floor-plans.html"));
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
