# Indraprastha Engineers & Architects — Frontend Prototype

A complete, working frontend for a civil engineering + architecture + real-estate
practice. **HTML5, CSS3 and vanilla JavaScript only** — no framework, no build
step, no backend. Open `index.html` in a browser and everything works.

---

## Running it

Open `ui/index.html` directly (`file://` works — no server required).
To serve it instead: `npx serve ui` or `python -m http.server` from this folder.

---

## Structure

```
ui/
├── index.html                        Home
├── completed-projects.html           Case-study portfolio (client commissions)
├── completed-project-detail.html     ?id=<project>
├── turnkey-projects.html             Property discovery (our own developments)
├── turnkey-project-detail.html       ?id=<project>
├── services.html                     Service listing
├── service-detail.html               ?id=<service>
├── about.html                        Company story
├── blogs.html                        Journal listing
├── blog-detail.html                  ?id=<article>
├── careers.html                      Culture + open positions
├── job-detail.html                   ?id=<role> + application form
├── contact.html                      Offices + enquiry form
├── floor-plans.html                  Floor plan marketplace (listing)
├── floor-plan-detail.html            ?id=<plan> — CAD viewer + purchase
├── search.html                       Global search  (?q=<term>)
├── 404.html
│
├── css/
│   ├── global.css       Design tokens, reset, typography, layout primitives
│   ├── components.css   Nav, buttons, cards, badges, filters, forms, overlays, footer
│   ├── pages.css        Hero and per-page compositions
│   ├── marketplace.css  CAD viewer, locked previews, licence tiers (2 pages only)
│   └── responsive.css   Breakpoints: 1200 / 1024 / 860 / 640 / 420 + print
│
└── js/
    ├── icons.js         Inline SVG registry — icon('name')
    ├── floorplan-svg.js Draws CAD linework from room data (locked & unlocked)
    ├── data.js          ALL demo content (the only file to swap for an API)
    ├── cards.js         Card renderers shared across pages
    ├── layout.js        Header, dropdown, mobile menu, footer (injected once)
    ├── main.js          Reveal, counters, modal, toast, lightbox, tabs, accordion
    ├── forms.js         Validation + simulated submission + file upload
    ├── home.js          Hero slider and home sections
    ├── projects.js      Completed-project filtering
    ├── project-detail.js
    ├── turnkey.js       Property filter drawer, chips, sort, view toggle
    ├── turnkey-detail.js
    ├── services.js / service-detail.js
    ├── about.js / blogs.js / blog-detail.js
    ├── floorplans.js / floorplan-detail.js
    ├── careers.js / job-detail.js
    ├── contact.js
    └── search.js
```

Script order on every page: `icons → data → cards → layout → forms → main → <page>`.

---

## The two portfolios are deliberately different

This distinction drives the whole information architecture:

| | **Completed Projects** | **Turn-Key Projects** |
|---|---|---|
| What | Commissioned client work | Our own developments |
| Purpose | Credibility — case studies | Sales — properties to buy |
| Page shape | Editorial: challenge → approach → engineering → measured outcome | Commercial: status, pricing, configurations, floor plans, possession |
| Filters | Type, location, year, service, sort | Status, type, location, budget, configuration, area, possession, amenities, stage |
| CTA | "Start Your Project" | Status-dependent (see below) |

Neither page ever mixes the two datasets.

### Status-driven CTAs

`turnkey-project-detail.html` changes its primary action from the project's status:

| Status | CTA |
|---|---|
| `coming-soon` | Register Interest |
| `planning` | Register Interest |
| `under-development` | Request Details |
| `ready-to-sell` | Schedule a Visit |
| `sold-out` | Explore Similar Projects → shows comparable available projects instead of a form |

Defined once in `data.js` → `CTA_BY_STATUS`.

---

## Design system

All tokens live at the top of `css/global.css`. Change them there, not inline.

```css
--bg  --surface  --surface-glass       /* light, off-white canvas */
--text  --text-muted  --text-faint
--green  --green-dark  --green-soft    /* deep architectural green */
--border  --border-glass
--radius-sm … --radius-2xl  --radius-pill
--shadow-soft  --shadow-card  --shadow-lift  --shadow-glass
--sp-1 … --sp-32                       /* 4px spacing scale */
--max-width  --gutter  --nav-h
--font-sans (Inter)  --font-serif (Instrument Serif)  --font-script (Caveat)
```

**Glassmorphism is used sparingly and on purpose** — navigation, floating hero
cards, the sticky filter toolbar, active filter surfaces and overlay panels.
Ordinary content cards stay solid off-white so the glass keeps its meaning.

---

## Replacing the demo data

`js/data.js` is the single source of truth. Every listing, filter, detail page
and search result reads from it. Swap the exported objects for an API response
and nothing else needs to change:

- `completedProjects` — 8 case studies with full narrative sections
- `turnkeyProjects` — 8 developments across all five statuses
- `services` — 9 services with process, deliverables, FAQs
- `blogs` — 8 articles with full body content
- `jobs` — 6 open roles
- `floorPlans` — 12 marketplace plan sets with room-level geometry
- `LICENSE_TIERS` — Personal / Commercial / Extended, priced by multiplier
- `team`, `timeline`, `values`, `offices`, `processSteps`, `stats`

Statistics on the home page come from `DATA.stats` — change the numbers in one
place and the hero, "why choose us" band and about page all update.

---

## Floor plan marketplace — how content protection works

**Read this before changing the renderer.** The commercial value of the marketplace
is the drawing, so a browsing visitor must not be able to reconstruct it.

CSS blur and overlay panels are *not* protection — anyone can delete a node in
devtools. So `js/floorplan-svg.js` treats locked and unlocked as **two different
drawings**:

| | Locked preview | After purchase |
|---|---|---|
| Envelope & partitions | ✅ shown | ✅ |
| Room names | ❌ never rendered (numbered markers only) | ✅ |
| Dimensions | ❌ never rendered | ✅ |
| Doors & window detail | ❌ never rendered | ✅ |
| Furniture / electrical / plumbing | ❌ never rendered | ✅ toggleable |
| One sample room | ✅ drawn in full, labelled | ✅ |
| Zoom | capped at 130% | uncapped |
| Downloads | none | all licensed formats |

The withheld data is never sent to the browser, so it cannot be recovered by
editing the DOM. The watermark, blur, `user-select:none` and the context-menu
guard are deterrents layered on top — not the mechanism.

Unlocking calls `mountViewer()` again, which **re-renders** the SVG from source
with `locked: false`. That re-render is the whole point; do not refactor it into
a CSS class toggle.

### What a real backend must add

This prototype fakes the paid half. In production:

1. Render the preview **server-side** and send only that degraded SVG/raster.
2. Composite the watermark server-side, carrying the viewer's account id.
3. Serve DWG/DXF/RVT from **signed, short-lived URLs** issued after payment clears.
4. Verify entitlement server-side on every file request — never trust the client.
5. Stamp the licensee's name and licence ID into the title block per download.

Purchases here are simulated and stored in `localStorage`
(`DATA.grantPlan` / `isOwned` / `revokeAllPlans`). The detail page has a
**Reset demo licence** button so the locked state can be shown again.

## What actually works

Navigation and dropdown · mobile menu (purpose-built, not a collapsed desktop nav)
· sticky glass header · hero image slider · project filtering, sorting and search
· property filter drawer with checkboxes, budget and area ranges, applied-filter
chips and clear-all · grid/list toggle · blog category filtering · career filters
· global search with relevance scoring and term highlighting · enquiry modal ·
status-aware CTAs · form validation with inline errors and success states · file
upload with drag-and-drop · image lightbox with keyboard navigation · gallery ·
floor-plan tabs (generated inline SVG) · animated counters and progress bars ·
accordions · tabs · toasts · scroll reveal · reading progress · table of contents
scroll-spy · marketplace filtering by surface area, plot dimensions, flooring,
infrastructure type, configuration, levels, style, format and budget · CAD viewer
with pan, zoom and layer toggles · licence tier selection · simulated checkout with
validation and unlock · deep links (`?type=`, `?status=`, `?category=`,
`?infrastructure=`, `?q=`, `?id=`).

Detail pages handle unknown `?id=` values with a proper not-found state.

---

## Accessibility & SEO

Semantic landmarks, one `<h1>` per page with no heading-level jumps, skip link,
visible focus states, labelled form controls with `aria-invalid` on error,
`aria-live` result counts, focus trapping in modals, Escape-to-close on every
overlay, `alt` text on all images, and `prefers-reduced-motion` support
throughout. Each page carries its own `<title>` and meta description; detail
pages set both from the record they render.

---

## Notes for the developer picking this up

- Header and footer are injected by `layout.js` from one template so 15 pages
  cannot drift apart. If you move to a templating layer or SSR, render them
  server-side and delete that injection — nothing else depends on it.
- Images are remote (Unsplash). `main.js` installs a global `onerror` handler
  that paints an architectural CSS fallback, so a dead URL never leaves a broken
  image icon. Swap in local assets under `assets/images/`.
- Forms simulate a round-trip with a timeout. Replace the callback in
  `FORMS.bind(form, onSuccess)` with a real request.
- Prices, areas and statistics are placeholder demo values, clearly grouped in
  `data.js` for easy replacement.
