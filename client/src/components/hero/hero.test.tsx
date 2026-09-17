import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { Hero } from "./Hero";
import timeline from "./timeline.json";

// Read the real files from disk. Vite's ?raw returns nothing for CSS under the
// test runner's `css: false`, which would make these assertions pass vacuously.
const read = (name: string) => readFileSync(resolve(__dirname, name), "utf8");

const timelineCss = read("timeline.css");
const elevationSvg = read("elevation.svg");
const heroCss = read("hero.css");
const heroSource = read("Hero.tsx");
const elevationSource = read("Elevation.tsx");
const introSource = read("useHeroIntro.ts");

describe("hero timings stay in one place", () => {
  /**
   * Rule: timings live in timeline.json and timeline.css is generated.
   *
   * Without this test the failure is silent and nasty — someone tweaks a delay
   * directly in timeline.css, it works, and the next `build-hero.sh` reverts it
   * while the JSON claims a timing that never ran.
   */
  it("timeline.css matches timeline.json", () => {
    const css = timelineCss;

    const marks = { ...timeline.marks, ...timeline.durations } as Record<string, unknown>;
    for (const [key, value] of Object.entries(marks)) {
      if (key.startsWith("$")) continue;
      const expected = `--tl-${key}: ${Number(value).toFixed(2)}s;`;
      expect(css, `timeline.css is stale — run scripts/build-hero.sh`).toContain(expected);
    }
  });

  it("timeline.css says it is generated", () => {
    expect(timelineCss).toMatch(/do not edit by hand/i);
  });

  it("elevation.svg says it is generated", () => {
    expect(elevationSvg).toMatch(/do not edit by hand/i);
  });

  it("the entrance ends after every mark it schedules", () => {
    const marks = Object.entries(timeline.marks).filter(([key]) => !key.startsWith("$"));
    const done = timeline.marks.done;
    for (const [key, value] of marks) {
      if (key === "done") continue;
      expect(Number(value), `${key} fires after the intro is marked done`).toBeLessThanOrEqual(done);
    }
  });
});

describe("hero markup", () => {
  const renderHero = () =>
    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>,
    );

  it("renders the approved headline", () => {
    renderHero();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/We build\s*what lasts\./i);
  });

  it("keeps the placeholders rather than inventing facts", () => {
    renderHero();
    expect(screen.getByText(/Est\. \[YEAR\]/)).toBeInTheDocument();
    // [CITY] appears in the drawing's title block.
    expect(screen.getAllByText("[CITY]").length).toBeGreaterThan(0);
  });

  it("lists the five stages in order", () => {
    const { container } = renderHero();

    // Scoped to the scale bar: "Drawing" is also one of the two labels over the
    // elevation, so an unscoped query matches twice.
    const labels = [...container.querySelectorAll(".iea-hero__stagelabel")].map(
      (node) => node.textContent,
    );
    expect(labels).toEqual(["Vision", "Drawing", "Engineering", "Structure", "Legacy"]);
  });

  it("uses real links, not click handlers on divs", () => {
    renderHero();
    expect(screen.getByRole("link", { name: /Explore Projects/i })).toHaveAttribute("href", "#projects");
    expect(screen.getByRole("link", { name: /Our Capabilities/i })).toHaveAttribute("href", "#services");
  });

  it("gives the drawing an accessible description", () => {
    const { container } = renderHero();
    const svg = container.querySelector("svg.elev");
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("aria-label")).toMatch(/elevation/i);
  });
});

describe("the hero animation is CSS-only", () => {
  /**
   * The brief forbids a motion library in the hero: the entrance must be
   * transform/opacity/clip-path/stroke-dashoffset so it runs before hydration
   * and degrades to the finished state without JS.
   */
  it("no hero source imports a motion library", () => {
    const sources = {
      "Hero.tsx": heroSource,
      "Elevation.tsx": elevationSource,
      "useHeroIntro.ts": introSource,
    };
    for (const [file, source] of Object.entries(sources)) {
      expect(source, `${file} must not import a motion library`).not.toMatch(
        /from "(framer-motion|motion|gsap)/,
      );
    }
  });

  it("every animation rule is scoped so the finished hero is the default", () => {
    const css = heroCss;
    const rules = css.match(/^[^@\n][^{]*\banimation(-delay)?:/gm) ?? [];
    // Anything that animates must sit under .intro-play or .elev-play,
    // otherwise it would also run with reduced motion.
    const unscoped = (css.match(/^\.(?!intro-play|elev-play)[^{]*\{[^}]*animation:/gm) ?? []).filter(
      (rule) => !rule.includes("transition") && !/@keyframes/.test(rule),
    );
    expect(rules.length).toBeGreaterThan(0);
    expect(unscoped, `unscoped animation rules would ignore prefers-reduced-motion`).toHaveLength(0);
  });
});
