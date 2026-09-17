# Brand assets

Every file here is **generated from the supplied artwork** — `src/assets/image.png`.
Nothing is redrawn. The artwork is lifted off the mockup's paper background with
an alpha channel and then re-laid-out; only alignment, colour treatment and
output size differ between variants.

Regenerate with:

```
npm run build:logo        # python scripts/build_logo.py
```

## Which file to use

| File | Use it for |
| --- | --- |
| `logo-horizontal.png` | Site header, email signature, letterhead — the default |
| `logo-horizontal-tagline.png` | Same, where there is room for the tagline |
| `logo-stacked.png` | The arrangement as supplied: covers, decks, title blocks |
| `logo-mark.png` | Square-ish contexts: avatars, watermarks |
| `*-reversed.png` | Navy or dark backgrounds |
| `*-mono.png` | Single-colour output: photocopies, embossing, stamps |
| `favicon-16/32/48/64.png` | Browser tab |
| `apple-touch-icon.png`, `icon-192/512.png` | Home screen, PWA |
| `og-image.png` | Link previews (1200x630) |

## Reversed is a different file, not a CSS override

These are raster images, so a dark background cannot be handled by recolouring
in CSS. The build produces a separate `-reversed` file in which the navy is
lifted to near-white and the gold is left alone. In the app:

```tsx
<LogoMark height={42} reversed />
```

Get this wrong and the navy half of the logo simply disappears — which is what
the footer did before it was fixed.

## Resolution ceiling — read this before print

The only source available is a **1408x768 mockup photograph**. Within it the
mark occupies just **371x311 px**. Everything here is derived from that, so:

- Screen use is fine. The header renders the mark at 40px tall, an 8x
  downscale, and it is crisp.
- `icon-512.png` is an upscale and is soft under inspection.
- **Anything print — signage, brochures, large format — needs the original
  vector file** (`.ai`, `.eps` or `.svg`) from whoever produced the logo. No
  amount of processing recovers detail that is not in a 371px image.

## Small sizes

The mark is intricate: layered roof banding, a stepped pattern in the gold, a
colonnade under the arch. That detail does not survive being shrunk. At 32px it
is busy but recognisable; at **16px it is a smudge**, because the design has
more lines than there are pixels to draw them with.

The usual fix is a simplified icon-only mark for small sizes — a deliberate
design decision, not something to do silently, so it has not been done here.
