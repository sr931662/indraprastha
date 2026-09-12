/* Load every page in jsdom, run its scripts, report errors and render stats. */
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const UI_DIR = path.resolve("D:/Shivam folder/Mavicode/Projects/Indraprastha/ui");

const PAGES = [
  ["index.html", ""],
  ["completed-projects.html", ""],
  ["completed-project-detail.html", "?id=meridian-corporate-park"],
  ["completed-project-detail.html", "?id=does-not-exist"],
  ["turnkey-projects.html", ""],
  ["turnkey-project-detail.html", "?id=skyline-atria"],
  ["turnkey-project-detail.html", "?id=ivory-court"],
  ["turnkey-project-detail.html", "?id=prakriti-enclave"],
  ["services.html", ""],
  ["service-detail.html", "?id=civil-engineering"],
  ["about.html", ""],
  ["blogs.html", ""],
  ["blog-detail.html", "?id=reading-a-soil-report"],
  ["careers.html", ""],
  ["job-detail.html", "?id=structural-engineer"],
  ["contact.html", ""],
  ["search.html", "?q=courtyard"],
  ["404.html", ""],
  ["floor-plans.html", ""],
  ["floor-plan-detail.html", "?id=fp-vidya-classroom"],
  ["floor-plan-detail.html", "?id=nope"],
];

let failures = 0;

(async () => {
  for (const [page, query] of PAGES) {
    const file = path.join(UI_DIR, page);
    const errors = [];
    const vc = new VirtualConsole();
    vc.on("jsdomError", (e) => errors.push("jsdomError: " + (e.stack || e.message)));
    vc.on("error", (...a) => errors.push("console.error: " + a.join(" ")));

    let dom;
    try {
      dom = new JSDOM(fs.readFileSync(file, "utf8"), {
        url: "file:///ui/" + page + query,
        runScripts: "dangerously",
        resources: undefined, // don't fetch remote images
        pretendToBeVisual: true,
        virtualConsole: vc,
      });
    } catch (e) {
      console.log(`FAIL  ${page}${query}\n      ${e.message}`);
      failures++;
      continue;
    }

    // Manually load and execute local scripts (jsdom won't fetch them by default).
    const win = dom.window;
    const doc = win.document;
    const scripts = [...doc.querySelectorAll("script[src]")].map((s) => s.getAttribute("src"));
    for (const src of scripts) {
      const p = path.join(UI_DIR, src);
      try {
        win.eval(fs.readFileSync(p, "utf8"));
      } catch (e) {
        errors.push(`${src}: ${e.message}`);
      }
    }
    // Fire DOMContentLoaded for listeners registered above.
    try {
      win.document.dispatchEvent(new win.Event("DOMContentLoaded", { bubbles: true }));
    } catch (e) {
      errors.push("DOMContentLoaded: " + e.message);
    }

    const q = (sel) => doc.querySelectorAll(sel).length;
    const stats = [
      `nav=${q(".site-header .nav__link")}`,
      `mobile=${q(".mobile-nav__link")}`,
      `footer=${q(".footer__col")}`,
      `cards=${q(".project-card,.property-card,.blog-card,.service-card,.job-card,.result-item")}`,
      `empty=${q(".empty-state")}`,
      `imgs=${q("img")}`,
      `h1=${q("h1")}`,
    ].join(" ");

    if (errors.length) {
      failures++;
      console.log(`FAIL  ${page}${query}  ${stats}`);
      errors.slice(0, 4).forEach((e) => console.log("      " + e.split("\n")[0]));
    } else {
      console.log(`ok    ${page}${query}  ${stats}`);
    }
    win.close();
  }

  console.log(failures ? `\n${failures} page(s) with errors` : "\nAll pages executed cleanly");
})();
