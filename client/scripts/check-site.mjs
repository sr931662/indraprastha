/**
 * Checks the built site in a real browser.
 *
 *   npm run check:site                     builds, serves and checks
 *   CHECK_URL=https://… node scripts/check-site.mjs
 *   BROWSER=msedge node scripts/check-site.mjs   use an installed browser
 *
 * Covers what types and unit tests cannot see: overflow at every width, links
 * that go nowhere, the model's real cost, and whether the page still stands
 * when the model cannot run. Exits non-zero on any failure.
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";

const server = process.env.CHECK_URL ? null : await preview({ preview: { port: 4180 } });
const BASE = process.env.CHECK_URL ?? server.resolvedUrls.local[0];
const browser = await chromium.launch({
  channel: process.env.BROWSER,
  args: [
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []),
  ],
});

let failures = 0;
const report = (ok, label, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "pass" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
};

async function open(width, options = {}, prepare, path = "") {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 900 },
    ...options,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await prepare?.(page);
  await page.goto(new URL(`${path}?probe`, BASE).href);
  return { page, errors, close: () => context.close() };
}
const settled = (page) =>
  page.waitForFunction(() => document.querySelector(".stage")?.dataset.mode !== "poster", null, {
    timeout: 20000,
  });
const mode = (page) => page.evaluate(() => document.querySelector(".stage").dataset.mode);

/* ---------------------------------------------------------------- layout -- */
const PAGES = [
  ...Object.keys(
    JSON.parse(readFileSync(new URL("../src/data/seo.json", import.meta.url), "utf8")),
  ),
  "/expertise/structural-engineering",
];
for (const width of [320, 390, 834, 1024, 1440, 2560]) {
  // Every page on a phone and a laptop; the home page at every width.
  const paths = width === 390 || width === 1440 ? PAGES : ["/"];
  const wrong = [];
  for (const path of paths) {
    const { page, errors, close } = await open(width, {}, undefined, path.slice(1));
    await page.waitForSelector("h1");
    await page.waitForTimeout(500);
    const found = await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 40));
      }
      const visible = (e) => e.offsetParent !== null;
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        h1: document.querySelectorAll("h1").length,
        unlabelled: [...document.querySelectorAll("a, button")].filter(
          (e) =>
            visible(e) &&
            !(
              e.textContent.trim() ||
              e.getAttribute("aria-label") ||
              e.querySelector("img[alt]:not([alt=''])")
            ),
        ).length,
        noAlt: document.querySelectorAll("img:not([alt])").length,
        titles: document.querySelectorAll("title").length,
        canonical: document.querySelectorAll('link[rel="canonical"]').length,
      };
    });
    if (found.overflow > 0) wrong.push(`${path} scrolls sideways by ${found.overflow}px`);
    if (found.h1 !== 1) wrong.push(`${path} has ${found.h1} h1`);
    if (found.unlabelled || found.noAlt) wrong.push(`${path} has unnamed controls or images`);
    if (found.titles !== 1 || found.canonical !== 1)
      wrong.push(`${path} has ${found.titles} titles, ${found.canonical} canonicals`);
    if (errors.length) wrong.push(`${path}: ${errors[0]}`);
    await close();
  }
  report(
    !wrong.length,
    `${width}px: ${paths.length} page(s) fit, one h1, named controls, no console errors`,
    wrong.join("; "),
  );
}

/* -------------------------------------------------------------- live model */
{
  const { page, close } = await open(1440);
  await settled(page);
  await page.waitForTimeout(3500);
  report((await mode(page)) === "live", "model runs live");
  const stats = await page.evaluate(() => [...window.__maquettes][0].stats());
  report(stats.calls < 60 && stats.triangles < 60000, "scene budget", JSON.stringify(stats));
  report(stats.idle, "render loop stops once the model settles");

  const timing = await page.evaluate(async () => {
    const times = [];
    let last = performance.now();
    let y = 0;
    await new Promise((done) => {
      const step = (now) => {
        times.push(now - last);
        last = now;
        window.scrollTo({ top: (y += 30), behavior: "instant" });
        if (y < document.body.scrollHeight - innerHeight) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
    times.sort((a, b) => a - b);
    return { median: times[times.length >> 1], p95: times[Math.floor(times.length * 0.95)] };
  });
  report(
    timing.p95 < 34,
    "frame time scrolling the whole home page, three live stages",
    `median ${timing.median.toFixed(1)}ms, p95 ${timing.p95.toFixed(1)}ms`,
  );

  await page.evaluate(() =>
    window.scrollTo({ top: document.querySelector("#legacy").offsetTop, behavior: "instant" }),
  );
  await page.focus("#section-line");
  await page.keyboard.press("End");
  report(
    (await page.getAttribute("#section-line", "aria-valuetext")) === "0% built",
    "section line works from the keyboard",
  );

  for (const [link, target] of [["Discuss a project", "enquire"]]) {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.locator(".beat--hero").getByRole("link", { name: link }).click();
    await page.waitForTimeout(1800);
    const top = await page.evaluate(
      (id) => document.getElementById(id).getBoundingClientRect().top,
      target,
    );
    report(Math.abs(top) < 160, `"${link}" lands on #${target}`, `${Math.round(top)}px from top`);
  }

  await page.locator("form.enquiry button[type=submit]").click();
  report(
    (await page.locator("form.enquiry .field__error").count()) === 6,
    "empty enquiry is refused, field by field",
  );
  await close();
}

/* ------------------------------------------------------------- navigation */
{
  const { page, close } = await open(1440);
  const links = await page.evaluate(() =>
    [
      ...new Set(
        [...document.querySelectorAll("header a, main a, footer a")].map((a) =>
          a.getAttribute("href"),
        ),
      ),
    ].filter((h) => h?.startsWith("/")),
  );
  const dead = [];
  for (const href of links) {
    await page.goto(new URL(href, BASE).href);
    await page.waitForSelector("h1", { timeout: 8000 }).catch(() => undefined);
    if (
      await page.evaluate(() =>
        /404|not found/i.test(
          document.title + (document.querySelector(".error-code")?.textContent ?? ""),
        ),
      )
    )
      dead.push(href);
  }
  report(!dead.length, `${links.length} internal links resolve`, dead.join(" "));

  await page.goto(new URL("/about", BASE).href);
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("button", { name: /Expertise/ })
    .press("Enter");
  await page.getByRole("link", { name: "Land Development" }).first().click();
  await page.waitForURL("**/expertise/land-development");
  report(true, "dropdown opens and navigates from the keyboard");

  await page.goto(new URL("/approach", BASE).href);
  await page.waitForTimeout(2500);
  const top = await page.evaluate(
    () => document.getElementById("approach")?.getBoundingClientRect().top ?? 9999,
  );
  report(
    Math.abs(top) < 160,
    "the old /approach address reaches the section",
    `${Math.round(top)}px from top`,
  );
  await close();
}
{
  const { page, close } = await open(390, { hasTouch: true, isMobile: true });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByText("Expertise").click();
  await page.getByRole("dialog").getByRole("link", { name: "Overview" }).first().click();
  await page.waitForURL("**/expertise");
  report(true, "mobile menu navigates");
  await close();
}

/* -------------------------------------------------------------- fallbacks */
const noGl = (page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return String(type).startsWith("webgl") ? null : get.call(this, type, ...rest);
    };
  });
for (const [label, prepare] of [
  ["no WebGL", noGl],
  ["model files fail", (page) => page.route("**/*.glbz", (route) => route.abort())],
]) {
  const { page, close } = await open(1440, {}, prepare);
  await settled(page);
  await page.waitForTimeout(900);
  const shown = await page.evaluate(() => {
    const img = document.querySelector('.stage__still[data-on="true"]');
    return Boolean(img?.complete && img.naturalWidth && getComputedStyle(img).opacity === "1");
  });
  report((await mode(page)) === "stills" && shown, `${label}: stills stand in`);
  await page.evaluate(() =>
    document.querySelector('[data-beat="engineering"]').scrollIntoView({ behavior: "instant" }),
  );
  await page.waitForTimeout(400);
  const src = await page.evaluate(
    () =>
      document
        .querySelector('[data-beat="engineering"]')
        .closest(".stage")
        .querySelector('.stage__still[data-on="true"]')?.src ?? "",
  );
  report(src.includes("district-campus"), `${label}: the stills follow the story`);
  await close();
}
{
  const { page, close } = await open(1440, { reducedMotion: "reduce" });
  await settled(page);
  await page.waitForTimeout(400);
  report(
    await page.evaluate(() => [...(window.__maquettes ?? [])][0]?.stats().idle),
    "reduced motion: the model jumps and rests",
  );
  await close();
}

/* ---------------------------------------------------------------- loading */
{
  const { page, close } = await open(1440);
  await page.waitForLoadState("load");
  await settled(page);
  const load = await page.evaluate(async () => {
    const lcp = await new Promise((r) =>
      new PerformanceObserver((l) => r(l.getEntries().at(-1))).observe({
        type: "largest-contentful-paint",
        buffered: true,
      }),
    );
    let cls = 0;
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => (cls += e.hadRecentInput ? 0 : e.value)),
    ).observe({ type: "layout-shift", buffered: true });
    await new Promise((r) => setTimeout(r, 200));
    const kb = (test) =>
      Math.round(
        performance
          .getEntriesByType("resource")
          .filter((e) => test(e.name))
          .reduce((n, e) => n + e.encodedBodySize, 0) / 1024,
      );
    return {
      lcp: Math.round(lcp.startTime),
      what: lcp.element?.className || lcp.element?.tagName,
      cls: +cls.toFixed(4),
      maquetteKB: kb((n) => n.includes("/maquette/")),
      jsKB: kb((n) => n.endsWith(".js")),
    };
  });
  report(load.lcp < 2500 && load.cls < 0.1, "loading", JSON.stringify(load));
  await close();
}

await browser.close();
await server?.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
