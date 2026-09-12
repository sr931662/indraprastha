/* Collect every class that actually renders, compare against the CSS. */
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const UI_DIR = path.resolve("D:/Shivam folder/Mavicode/Projects/Indraprastha/ui");
const PAGES = [
  ["index.html", ""], ["completed-projects.html", ""],
  ["completed-project-detail.html", "?id=aranya-residence"],
  ["turnkey-projects.html", ""], ["turnkey-project-detail.html", "?id=verdant-grove"],
  ["turnkey-project-detail.html", "?id=ivory-court"],
  ["services.html", ""], ["service-detail.html", "?id=architecture"],
  ["about.html", ""], ["blogs.html", ""], ["blog-detail.html", "?id=material-honesty"],
  ["careers.html", ""], ["job-detail.html", "?id=senior-architect"],
  ["contact.html", ""], ["search.html", ""], ["404.html", ""],
  ["floor-plans.html", ""],
  ["floor-plan-detail.html", "?id=fp-vidya-classroom"],
  ["floor-plan-detail.html", "?id=nope"],
];

const used = new Map(); // class -> pages

for (const [page, query] of PAGES) {
  const vc = new VirtualConsole();
  const dom = new JSDOM(fs.readFileSync(path.join(UI_DIR, page), "utf8"), {
    url: "file:///ui/" + page + query,
    runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
  });
  const win = dom.window;
  [...win.document.querySelectorAll("script[src]")].forEach((s) =>
    win.eval(fs.readFileSync(path.join(UI_DIR, s.getAttribute("src")), "utf8")));
  win.document.dispatchEvent(new win.Event("DOMContentLoaded", { bubbles: true }));

  win.document.querySelectorAll("[class]").forEach((el) => {
    el.classList.forEach((c) => {
      if (!used.has(c)) used.set(c, new Set());
      used.get(c).add(page);
    });
  });
  win.close();
}

const css = ["global", "components", "pages", "marketplace", "responsive"]
  .map((f) => fs.readFileSync(path.join(UI_DIR, "css", f + ".css"), "utf8")).join("\n");
const defined = new Set((css.match(/\.[a-zA-Z][\w-]*/g) || []).map((s) => s.slice(1)));

/* Classes toggled at runtime only (hover/JS states) are legitimate too. */
const missing = [...used.keys()].filter((c) => !defined.has(c)).sort();

console.log(`${used.size} distinct classes rendered across ${PAGES.length} pages`);
if (missing.length) {
  console.log("\nRendered but NOT styled:");
  missing.forEach((c) => console.log("  " + c + "   (" + [...used.get(c)].join(", ") + ")"));
} else {
  console.log("Every rendered class has a matching CSS rule.");
}
