/**
 * SVG builders for every logo variant.
 *
 * Geometry comes from src/brand/geometry.mjs and nothing here invents a
 * coordinate. Run `npm run build:logo` after changing either file.
 */
import { SHELL, INTERIOR, STROKE, WORDMARK, INK, GOLD, GOLD_LIGHT, PAPER } from "../../src/brand/geometry.mjs";

const path = (d, stroke, width) => `<path d="${d}" stroke="${stroke}" stroke-width="${width}"/>`;

/** The font stack is repeated into standalone files, which have no stylesheet. */
const SANS = "Instrument Sans,Helvetica Neue,Helvetica,Arial,sans-serif";
const MONO = "IBM Plex Mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

/**
 * The mark.
 *
 * `simplified` drops the skyline and arch and fattens what is left. At 16px the
 * full drawing collapses into a smudge; the house outline alone still reads, so
 * the favicon gets that rather than a faithful miniature nobody can make out.
 */
export function mark({ ink = INK, gold = GOLD, simplified = false } = {}) {
  if (simplified) {
    return [
      path(SHELL.roofLeft, ink, 4),
      path(SHELL.roofRight, gold, 4),
      path(SHELL.wallLeft, ink, 4),
      path(SHELL.wallRight, gold, 4),
      path("M26 56V37h12v19", ink, 4),
      path(SHELL.base, gold, 4.6),
    ].join("");
  }
  return [
    path(SHELL.roofLeft, ink, STROKE.shell),
    path(SHELL.roofRight, gold, STROKE.shell),
    path(SHELL.wallLeft, ink, STROKE.shell),
    path(SHELL.wallRight, gold, STROKE.shell),
    path(INTERIOR.towerNavy, ink, STROKE.interior),
    path(INTERIOR.towerNavyStep, ink, STROKE.detail),
    path(INTERIOR.towerGold, gold, STROKE.interior),
    path(INTERIOR.towerGoldStep, gold, STROKE.detail),
    path(INTERIOR.arch, gold, STROKE.interior),
    path(INTERIOR.mullion, ink, STROKE.detail),
    path(SHELL.base, gold, STROKE.base),
  ].join("");
}

const svg = (viewBox, width, height, inner, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}" fill="none" ` +
  `stroke-linecap="square" stroke-linejoin="miter" role="img" aria-label="${label}">${inner}</svg>`;

/** Mark alone, square. Avatars, app icons, anywhere the name is already nearby. */
export function markFile(opts = {}) {
  return svg("0 0 64 64", 64, 64, mark(opts), "Indraprastha Engineers and Architects");
}

/** Favicon: the simplified mark, which is the only version legible at 16px. */
export function faviconFile() {
  return svg("0 0 64 64", 64, 64, mark({ simplified: true }), "Indraprastha Engineers and Architects");
}

/**
 * Horizontal lockup — mark left, name right. This is the header/navbar shape.
 * The tagline is left off deliberately: at header size it is unreadable, and an
 * unreadable line of type is just noise.
 */
export function horizontalFile({ ink = INK, gold = GOLD, sub = "#33415a" } = {}) {
  // The viewBox is trimmed to the measured ink: the name runs to x=299.2 and the
  // sub to x=272.9, so anything wider than ~304 is dead space that makes the
  // lockup float away from whatever sits beside it in a header.
  const inner = `
  <g transform="translate(0 4)">${mark({ ink, gold })}</g>
  <text x="80" y="36" font-family="${SANS}" font-size="27" font-weight="600" letter-spacing="0.5" fill="${ink}" stroke="none">${WORDMARK.name}</text>
  <text x="81.5" y="54" font-family="${MONO}" font-size="10.5" letter-spacing="2.4" fill="${sub}" stroke="none">${WORDMARK.sub}</text>`;
  return svg("0 0 304 72", 304, 72, inner, `${WORDMARK.name} ${WORDMARK.sub}`);
}

/** Stacked lockup — the full signature, tagline included. Print, decks, footers. */
export function stackedFile({ ink = INK, gold = GOLD, sub = "#33415a", tag = "#56606e" } = {}) {
  // Sizes here are set from measured widths, not guessed. The name and the sub
  // come out at 275.7 and 277.3, which is why they read as one block. The
  // tagline was originally 311.6 — wider than both, so the least important line
  // was the widest thing in the lockup; at 8/1.0 it lands near 240 and sits
  // under them instead of framing them. The rule is kept to the mark's width so
  // it reads as part of the mark rather than as a third line of type.
  const inner = `
  <g transform="translate(128.8 2) scale(1.6)">${mark({ ink, gold })}</g>
  <text x="180" y="138" text-anchor="middle" font-family="${SANS}" font-size="34" font-weight="600" letter-spacing="0.6" fill="${ink}" stroke="none">${WORDMARK.name}</text>
  <text x="180" y="162" text-anchor="middle" font-family="${SANS}" font-size="16" font-weight="500" letter-spacing="3.1" fill="${sub}" stroke="none">${WORDMARK.sub}</text>
  <path d="M129 180h102" stroke="${gold}" stroke-width="1"/>
  <text x="180" y="198" text-anchor="middle" font-family="${MONO}" font-size="8" letter-spacing="1" fill="${tag}" stroke="none">${WORDMARK.tagline}</text>`;
  return svg("0 0 360 224", 360, 224, inner, `${WORDMARK.name} ${WORDMARK.sub}`);
}

/** One ink colour. Photocopies, embossing, rubber stamps, single-colour print. */
export const monoFile = () => horizontalFile({ ink: INK, gold: INK, sub: INK });

/** For navy backgrounds: the footer, and any dark section. */
export const reversedFile = () =>
  horizontalFile({ ink: PAPER, gold: GOLD_LIGHT, sub: "#aab4c4" });

export const reversedStackedFile = () =>
  stackedFile({ ink: PAPER, gold: GOLD_LIGHT, sub: "#c3cbd7", tag: "#8f9bad" });

export { INK, GOLD, GOLD_LIGHT, PAPER };
