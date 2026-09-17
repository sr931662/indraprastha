/**
 * Measures the real layout at the widths the brief names.
 *
 * Reports, per width: whether the document scrolls horizontally, whether the
 * hero fits the viewport, and anything that sticks out past the right edge.
 * CSS reasoning can miss all three.
 */
import { chromium } from "playwright";

// localhost, not 127.0.0.1: vite preview binds IPv6 by default.
const URL = process.env.CHECK_URL ?? "http://localhost:4173/";
const WIDTHS = [390, 834, 1280, 1440, 1920];

const browser = await chromium.launch();
let failures = 0;

for (const width of WIDTHS) {
  const height = width < 500 ? 844 : 900;
  const page = await browser.newPage({ viewport: { width, height } });

  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(6500); // let the 5.6s intro finish

  const result = await page.evaluate(() => {
    const doc = document.documentElement;
    const hero = document.querySelector(".iea-hero");
    const overflowing = [...document.querySelectorAll("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > doc.clientWidth + 1;
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} right=${Math.round(el.getBoundingClientRect().right)}`);

    const cta = document.querySelector(".iea-hero__cta");
    const ctaStyle = cta ? getComputedStyle(cta) : null;

    return {
      scrollW: doc.scrollWidth,
      clientW: doc.clientWidth,
      heroH: hero ? Math.round(hero.getBoundingClientRect().height) : null,
      viewportH: window.innerHeight,
      overflowing,
      ctaText: cta?.textContent?.trim() ?? null,
      ctaColor: ctaStyle?.color ?? null,
      ctaBg: ctaStyle?.backgroundColor ?? null,
    };
  });

  const hScroll = result.scrollW > result.clientW + 1;
  const heroFits = result.heroH !== null && result.heroH <= result.viewportH + 2;
  const ctaVisible = result.ctaColor !== result.ctaBg;

  if (hScroll || errors.length || !ctaVisible) failures++;

  console.log(`\n${width}x${height}`);
  console.log(`  horizontal scroll : ${hScroll ? `YES (${result.scrollW} > ${result.clientW})` : "no"}`);
  console.log(`  hero height       : ${result.heroH}px vs viewport ${result.viewportH}px ${heroFits ? "(fits)" : "(taller - scrolls)"}`);
  console.log(`  primary CTA       : ${JSON.stringify(result.ctaText)} ${result.ctaColor} on ${result.ctaBg} ${ctaVisible ? "(visible)" : "*** INVISIBLE ***"}`);
  if (result.overflowing.length) console.log(`  past right edge   : ${result.overflowing.join(" | ")}`);
  if (errors.length) console.log(`  console errors    : ${errors.slice(0, 3).join(" | ")}`);

  await page.screenshot({ path: `../temp/fit-${width}.png`, fullPage: false });
  await page.close();
}

await browser.close();
console.log(failures ? `\n${failures} width(s) with problems` : "\nAll widths clean");
