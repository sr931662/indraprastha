# Brand assets

Every file in this folder is **generated**. Do not edit them by hand — change
`src/brand/geometry.mjs` (the drawing) or `scripts/logo/svg.mjs` (the lockups)
and run:

```
npm run build:logo
```

The PNGs are rasterised through a real browser so the wordmark uses the actual
Instrument Sans and IBM Plex Mono webfonts. That means the script needs network
access for the fonts, and it aborts rather than quietly exporting a lockup set
set in Arial.

## Which file to use

| File | Use it for |
| --- | --- |
| `logo-horizontal.svg` | Site header, email signatures, letterhead — the default |
| `logo-stacked.svg` | Full signature: covers, decks, drawing title blocks |
| `logo-mark.svg` | Square contexts: avatars, app icons, a watermark |
| `logo-mono.svg` | One-colour output: photocopies, embossing, rubber stamps |
| `logo-reversed.svg` | Navy or photographic backgrounds |
| `logo-stacked-reversed.svg` | Full signature on a dark background |
| `favicon.svg` + `favicon-32/48.png` | Browser tab |
| `apple-touch-icon.png`, `icon-192/512.png` | Home-screen and PWA icons |
| `og-image.png` | Link previews (1200x630) |

`*.png` versions of the lockups exist for places that cannot take an SVG —
email clients, most notably.

## In the app

Use the React component, not these files:

```tsx
import { LogoMark } from "@/brand/Logo";

<LogoMark size={40} />
```

It draws from the same geometry, so the header mark and the browser tab cannot
drift apart.

## Colour

The mark is two-tone, so it cannot be driven by `color`/`currentColor`. It reads
two custom properties, which default to the site tokens:

```css
--logo-ink: #0e1f38;   /* var(--ink)  */
--logo-gold: #a57d33;  /* var(--gold) */
```

Dark surfaces are already handled in `src/brand/logo.css` (`.site-footer`,
`.adm__side`, and the `.logo--reversed` modifier). Put the mark on a new dark
background and you must add it there too, or the navy half disappears.

## Clear space and minimum size

Keep clear space of at least the height of the plinth-to-roof gap (8 units on
the 64-unit grid) on every side.

The full mark stops being legible below about **28px**. Under that, use
`favicon.svg`, which drops the skyline and the arch and thickens what remains —
a faithful miniature just turns to mud.
