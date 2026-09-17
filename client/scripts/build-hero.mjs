/**
 * Regenerates the hero's generated assets from their sources.
 *
 *   src/components/hero/timeline.json    ->  timeline.css
 *   src/components/hero/elevation.src.svg -> elevation.svg
 *
 * Timings live in exactly one place. Hand-editing timeline.css means the next
 * build silently reverts it, and — worse — the JSON and the CSS disagree in the
 * meantime, so the documented timeline stops describing what actually runs.
 *
 * Run via scripts/build-hero.sh (or `npm run build:hero`).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const hero = resolve(here, "../src/components/hero");

const BANNER = "/* Generated from timeline.json by scripts/build-hero.sh — do not edit by hand. */";

/** `0.4` -> `0.40s`, so the CSS reads like the design spec rather than like JSON. */
const seconds = (value) => `${Number(value).toFixed(2)}s`;

function buildTimelineCss() {
  const timeline = JSON.parse(readFileSync(resolve(hero, "timeline.json"), "utf8"));

  const entries = [
    ...Object.entries(timeline.marks),
    ...Object.entries(timeline.durations ?? {}),
  ].filter(([key]) => !key.startsWith("$"));

  const stagger = Object.entries(timeline.stagger ?? {}).filter(([key]) => !key.startsWith("$"));

  const lines = [
    BANNER,
    ":root {",
    ...entries.map(([key, value]) => `  --tl-${key}: ${seconds(value)};`),
    ...stagger.map(([key, value]) => `  --tl-${key}-step: ${seconds(value)};`),
    "}",
    "",
  ];

  writeFileSync(resolve(hero, "timeline.css"), lines.join("\n"), "utf8");
  return entries.length + stagger.length;
}

function buildElevationSvg() {
  // The source drawing carries the per-path `--t` offsets for the pen phase.
  // Copying it through the build is what makes "never hand-edit elevation.svg"
  // enforceable: the file you edit is elevation.src.svg.
  const source = readFileSync(resolve(hero, "elevation.src.svg"), "utf8");
  const out = `<!-- Generated from elevation.src.svg by scripts/build-hero.sh — do not edit by hand. -->\n${source.trim()}\n`;
  writeFileSync(resolve(hero, "elevation.svg"), out, "utf8");
  return out.length;
}

const vars = buildTimelineCss();
const bytes = buildElevationSvg();
console.log(`build-hero: timeline.css (${vars} custom properties), elevation.svg (${bytes} bytes)`);
