import { SHELL, INTERIOR, STROKE } from "./geometry.mjs";

/**
 * The logo mark.
 *
 * Drawn from the same geometry the favicon and the exported PNGs come from
 * (src/brand/geometry.mjs), so the header mark and the browser tab cannot drift
 * apart. Before this there were three different hand-written marks in the
 * codebase and none of them matched the real logo.
 *
 * Colour comes from two custom properties rather than `currentColor`, because
 * the mark is two-tone. To put it on a dark background, set them on any
 * ancestor — see `.logo--reversed` in logo.css.
 */
export function LogoMark({
  size = 40,
  title,
  className,
}: {
  size?: number;
  /** Omit for decorative use beside a visible wordmark; the link labels itself. */
  title?: string;
  className?: string;
}) {
  return (
    <svg
      className={["logo-mark", className].filter(Boolean).join(" ")}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      strokeLinecap="square"
      strokeLinejoin="miter"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <g stroke="var(--logo-ink, var(--ink))">
        <path d={SHELL.roofLeft} strokeWidth={STROKE.shell} />
        <path d={SHELL.wallLeft} strokeWidth={STROKE.shell} />
        <path d={INTERIOR.towerNavy} strokeWidth={STROKE.interior} />
        <path d={INTERIOR.towerNavyStep} strokeWidth={STROKE.detail} />
        <path d={INTERIOR.mullion} strokeWidth={STROKE.detail} />
      </g>
      <g stroke="var(--logo-gold, var(--gold))">
        <path d={SHELL.roofRight} strokeWidth={STROKE.shell} />
        <path d={SHELL.wallRight} strokeWidth={STROKE.shell} />
        <path d={INTERIOR.towerGold} strokeWidth={STROKE.interior} />
        <path d={INTERIOR.towerGoldStep} strokeWidth={STROKE.detail} />
        <path d={INTERIOR.arch} strokeWidth={STROKE.interior} />
        <path d={SHELL.base} strokeWidth={STROKE.base} />
      </g>
    </svg>
  );
}
