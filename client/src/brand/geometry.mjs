/**
 * The logo, as geometry.
 *
 * Single source of truth. `scripts/build-logo.mjs` writes the standalone SVG
 * and PNG files from this, and `Logo.tsx` draws the in-app versions from it, so
 * the favicon and the header mark cannot drift apart the way the three
 * hand-written marks in this codebase did.
 *
 * Drawn on a 64x64 grid. The vocabulary is the original logo's: a house, a
 * skyline inside it, an arched opening, and a plinth — navy on the left reading
 * across to gold on the right. It is drawn in strokes rather than filled shapes
 * because the rest of the site is a drafting aesthetic with square corners.
 *
 * Geometry notes that matter if you edit this:
 *   - The roof slopes run (9,32) -> (32,10) -> (55,32).
 *   - Walls sit at x=14 and x=50, and start at y=28, just under the slope, so
 *     the roof stroke covers the join. Raising them makes a spur poke through.
 *   - Everything lands on the plinth at y=56.
 *   - The interior is spaced 5 / 3 / 3 / 5 from wall to tower to arch to tower
 *     to wall. Earlier drafts left ~1 unit around the arch and it read as a
 *     smudge below 40px. Keep the gaps if you move anything.
 */

export const INK = "#0e1f38";
export const GOLD = "#a57d33";
export const GOLD_LIGHT = "#e3b866";
export const PAPER = "#ffffff";

/** Roof, walls and plinth: the part that still reads at favicon size. */
export const SHELL = {
  roofLeft: "M9 32 32 10",
  roofRight: "M32 10 55 32",
  wallLeft: "M14 28V56",
  wallRight: "M50 28V56",
  base: "M10 56.5H54",
};

/** Skyline and arch: dropped from the favicon, where they turn to mud. */
export const INTERIOR = {
  towerNavy: "M19 56V25h5v31",
  towerNavyStep: "M19 32h5",
  towerGold: "M40 56V31h5v25",
  towerGoldStep: "M40 37h5",
  arch: "M27 56v-5a5 5 0 0 1 10 0v5",
  mullion: "M32 46V56",
};

export const STROKE = { shell: 2.4, interior: 2, detail: 1.3, base: 3 };

export const WORDMARK = {
  name: "INDRAPRASTHA",
  sub: "ENGINEERS & ARCHITECTS",
  tagline: "BUILDING YOUR VISION | SHAPING THE FUTURE",
};
