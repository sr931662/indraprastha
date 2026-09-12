/* Accessibility + SEO audit on fully rendered pages. */
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const UI_DIR = path.resolve("D:/Shivam folder/Mavicode/Projects/Indraprastha/ui");
const PAGES = [
  ["index.html", ""], ["completed-projects.html", ""],
  ["completed-project-detail.html", "?id=chandni-haveli"],
  ["turnkey-projects.html", ""], ["turnkey-project-detail.html", "?id=meadowline-hub"],
  ["services.html", ""], ["service-detail.html", "?id=renovation"],
  ["about.html", ""], ["blogs.html", ""], ["blog-detail.html", "?id=practice-note-2026"],
  ["careers.html", ""], ["job-detail.html", "?id=quantity-surveyor"],
  ["contact.html", ""], ["search.html", ""], ["404.html", ""],
  ["floor-plans.html", ""],
  ["floor-plan-detail.html", "?id=fp-vidya-classroom"],
  ["floor-plan-detail.html", "?id=nope"],
];

let issues = 0;
const report = (page, msg) => { issues++; console.log(`  ! ${page}: ${msg}`); };

for (const [page, query] of PAGES) {
  const vc = new VirtualConsole();
  const dom = new JSDOM(fs.readFileSync(path.join(UI_DIR, page), "utf8"), {
    url: "file:///ui/" + page + query,
    runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
  });
  const win = dom.window, doc = win.document;
  [...doc.querySelectorAll("script[src]")].forEach((s) =>
    win.eval(fs.readFileSync(path.join(UI_DIR, s.getAttribute("src")), "utf8")));
  doc.dispatchEvent(new win.Event("DOMContentLoaded", { bubbles: true }));

  const label = page + query;

  /* SEO */
  const title = doc.querySelector("title");
  if (!title || title.textContent.trim().length < 12) report(label, "missing/short <title>");
  const desc = doc.querySelector('meta[name="description"]');
  if (!desc || desc.content.trim().length < 50) report(label, "missing/short meta description");
  if (!doc.querySelector('meta[name="viewport"]')) report(label, "missing viewport");
  if (doc.documentElement.lang !== "en") report(label, "missing lang attribute");

  /* Headings */
  const h1s = doc.querySelectorAll("h1");
  if (h1s.length !== 1) report(label, `${h1s.length} <h1> elements (expected 1)`);

  const levels = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => +h.tagName[1]);
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] - levels[i - 1] > 1) {
      report(label, `heading jump h${levels[i - 1]} → h${levels[i]}`);
      break;
    }
  }

  /* Images */
  [...doc.querySelectorAll("img")].forEach((im) => {
    if (!im.hasAttribute("alt")) report(label, "img without alt: " + (im.src || "").slice(-40));
  });

  /* Interactive element names */
  [...doc.querySelectorAll("button")].forEach((b) => {
    if (b.getAttribute("aria-hidden") === "true") return;
    const name = (b.textContent || "").trim() || b.getAttribute("aria-label") ||
      b.getAttribute("title") || (b.querySelector("[aria-label]") ? "x" : "");
    if (!name) report(label, "button with no accessible name: " + b.className);
  });
  [...doc.querySelectorAll("a[href]")].forEach((a) => {
    if (a.getAttribute("aria-hidden") === "true" || a.getAttribute("tabindex") === "-1") return;
    const name = (a.textContent || "").trim() || a.getAttribute("aria-label");
    if (!name) report(label, "link with no accessible name: " + a.getAttribute("href"));
  });

  /* Form labelling */
  [...doc.querySelectorAll("input, select, textarea")].forEach((f) => {
    if (f.type === "hidden") return;
    const id = f.id;
    const labelled = (id && doc.querySelector(`label[for="${id}"]`)) ||
      f.closest("label") || f.getAttribute("aria-label") || f.getAttribute("aria-labelledby");
    if (!labelled) report(label, `unlabelled form control: ${f.tagName}#${id || "(no id)"} name=${f.name}`);
  });

  /* Duplicate IDs */
  const ids = {};
  [...doc.querySelectorAll("[id]")].forEach((el) => { ids[el.id] = (ids[el.id] || 0) + 1; });
  Object.keys(ids).filter((k) => ids[k] > 1).forEach((k) => report(label, "duplicate id: " + k));

  win.close();
}

console.log(issues ? `\n${issues} issue(s) found` : "\nNo accessibility or SEO issues found across all pages.");
