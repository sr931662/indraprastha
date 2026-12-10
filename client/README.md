# Indraprastha — Client

Production-grade React frontend for the Indraprastha Engineers & Architects
platform. **React 19 + Vite + TypeScript (strict)**, with **Framer Motion as the
only animation library**.

The FastAPI service will live in `../server`. This client is already written
against it — see [Backend contract](#backend-contract).

---

## Getting started

```bash
cd client
cp .env.example .env.development   # already committed for convenience
npm install
npm run dev                        # http://localhost:5173
```

| Script | Does |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Typecheck (`tsc -b`) then production build |
| `npm run preview` | Serve the built output |
| `npm run typecheck` | Types only |
| `npm run lint` | oxlint |
| `npm run format` | Prettier write |
| `npm test` | Vitest |
| `npm run test:coverage` | Coverage report |

> **Blank page after pulling changes?** A dev server that was running while
> files were added or deleted can end up with a stale module graph. Stop it,
> then `npm run dev` again and hard-reload (Ctrl+Shift+R).

### zustand selectors must return stable references

`useStore` runs on `useSyncExternalStore`, which compares snapshots with
`Object.is`. A selector that allocates — `(s) => Object.keys(s.licences)`,
`(s) => ({ ...s.x })`, `(s) => s.items.filter(...)` — returns a new reference on
every read, so React re-renders forever. Select the stored value and derive in
`useMemo`:

```ts
// wrong — new array every snapshot, infinite loop
const ownedIds = useLicenceStore((s) => Object.keys(s.licences));

// right
const licences = useLicenceStore((s) => s.licences);
const ownedIds = useMemo(() => Object.keys(licences), [licences]);
```

`routes.test.tsx` fails loudly if this recurs.

---

## Architecture

```
src/
├── api/            The only place that knows about the network
│   ├── index.ts        public surface — picks mock or HTTP per call
│   ├── mock.ts         in-memory implementation (lazily imported)
│   ├── queries.ts      query-parameter shapes
│   └── facets.ts       facet/aggregate shapes
├── data/
│   ├── catalog.ts      ~157 KB demo catalogue — imported ONLY by mock.ts
│   └── site.ts         small static content (offices, team, taxonomies)
├── lib/            env, http client, query client, formatting, constants
├── hooks/          TanStack Query hooks + URL-synced filter state
├── store/          zustand: licences (persisted), toasts
├── motion/         Framer Motion variants and primitives
├── components/
│   ├── ui/             Button, Chips, Form, Overlay, Disclosure, Feedback, Blocks
│   ├── layout/         Header, MobileMenu, Footer, Layout, Seo
│   ├── cards/          Project / Property / Plan / Blog / Service / Job cards
│   ├── floorplan/      geometry engine, SVG renderer, CAD viewer, checkout
│   └── sections/       Hero, Toolbar, EnquiryModal
├── pages/          18 route components
└── types/          domain types — the contract with the backend
```

### Routing

| Path | Page |
|---|---|
| `/` | Home (eager-loaded) |
| `/about` · `/corporate-capability` | The organisation, and the page procurement teams print |
| `/expertise` · `/expertise/:id` | Eight services in three pillars |
| `/work` · `/work/:id` | Portfolio and case studies |
| `/who-we-serve` · `/who-we-serve/:id` | Individual, commercial, institutional |
| `/developments` · `/developments/:id` | Real estate, kept apart from the portfolio |
| `/contact` | Three enquiry journeys in one form |
| `/journal` · `/careers` · `/floor-plans` (and `/:id`) | Shown and linked only when something is published |
| `/privacy` · `/terms` · `/search` | — |
| `/admin` | The console: enquiries, content, media, settings |
| `/services` `/projects` `/turnkey` (and `/:id`) | Redirect to their new addresses |

### What is true, and where it lives

| Fact | Edit it in |
|---|---|
| Company description, pillars, approach, segments | `src/data/company.ts` |
| Services | Console, seeded from `src/data/services.json` (copied to `server/app/seed/data/`; a test fails if they differ) |
| Page titles and descriptions | `src/data/seo.json` |
| Phone, email, WhatsApp, address, social links | Console → Settings, or `VITE_CONTACT_*` without a backend |
| Projects, developments, team, credentials, testimonials, timeline | Console |

The site shows nothing for a fact it has not been given. `TODO(practice)` marks
what is still needed. The bundled catalogue is **invented**: every record is
labelled Sample, and none is shown in production (`VITE_SHOW_SAMPLES`; the
server enforces the same with `is_sample`).

---

## Backend contract

Set `VITE_USE_MOCKS=false` and point `VITE_API_BASE_URL` at FastAPI. Nothing
else changes — no component imports data directly.

| Method | Endpoint | Returns |
|---|---|---|
| GET | `/projects` `?q,type,city,year,service,sort` | `CompletedProject[]` |
| GET | `/projects/{id}` | `CompletedProject` |
| GET | `/turnkey` `?q,status[],propertyType[],city[],configuration[],amenities[],possession[],stage[],maxPrice,minArea,sort` | `TurnkeyProject[]` |
| GET | `/turnkey/{id}` | `TurnkeyProject` |
| GET | `/floor-plans` `?q,category,infrastructure[],flooring[],formats[],style[],bedrooms[],floors[],minArea,maxArea,maxPrice,sort` | `FloorPlan[]` |
| GET | `/floor-plans/{id}` | `FloorPlan` |
| POST | `/floor-plans/purchase` | `Licence` |
| GET | `/floor-plans/{id}/download?format=` | `{ url, expiresAt }` — signed, expiring |
| GET | `/journal` · `/journal/{id}` | `BlogPost[]` · `BlogPost` |
| GET | `/services` · `/services/{id}` | `Service[]` · `Service` |
| GET | `/careers` · `/careers/{id}` | `Job[]` · `Job` |
| POST | `/careers/apply` | `SubmissionResult` |
| GET | `/search` `?q,kind,sort` | `SearchResult[]` |
| GET | `/meta/facets` | `SiteFacets` — option lists, counts, totals |
| POST | `/enquiries` · `/newsletter` | `SubmissionResult` |

`src/types/index.ts` is the source of truth; mirror it in Pydantic.

**Error shape.** `lib/http.ts` already understands FastAPI's `HTTPException`
(`{detail: "..."}`) and 422 validation errors (`{detail: [{loc, msg}]}`), turning
the latter into per-field messages. Non-retryable 4xx are not retried.

`/meta/facets` exists so listing pages never need the whole catalogue to build
their filter dropdowns — a handful of `GROUP BY` queries on your side.

---

## Floor plan protection — read before touching the renderer

The marketplace sells drawings, so a browsing visitor must not be able to
reconstruct one. **CSS blur and overlays are not protection** — anyone can
delete a node in devtools.

`components/floorplan/geometry.ts` therefore produces **two different
drawings**:

| | Locked preview | Licensed |
|---|---|---|
| Envelope & partitions | shown | shown |
| Room names | **never emitted** (bare numbers) | shown |
| Dimensions | **never emitted** | shown |
| Doors & window detail | **never emitted** | shown |
| Furniture / electrical / plumbing | **never emitted** | toggleable |
| One sample room | drawn in full, labelled | — |
| Zoom | capped at 130% | uncapped |
| Downloads | none | all licensed formats |

`resolveLayers()` force-disables paid layers whenever `locked` is true, so a
tampered client that sets every layer to `true` still gets nothing — there is a
test for exactly that.

Unlocking **re-renders from source** with `locked: false`. Do not refactor that
into a CSS class toggle; it would destroy the guarantee.

### What the backend must add

`store/licences.ts` is a *cache of what the server granted*, not the source of
truth — localStorage is writable by anyone. So:

1. Render previews **server-side**; send only the degraded drawing.
2. Composite watermarks server-side, stamped with the viewer's account id.
3. Serve DWG/DXF/RVT from **signed, short-lived URLs**.
4. **Re-verify entitlement on every download request.**
5. Stamp licensee name + licence ID into the title block per download.

---

## Animation

Framer Motion only — no CSS keyframe animations, no other library.

- `motion/variants.ts` holds every easing curve, duration and variant. One
  house curve (gentle ease-out); motion settles, it never bounces.
- `motion/index.tsx` exports `Reveal`, `Stagger`, `StaggerItem`,
  `PageTransition`, `CountUp`.
- `<MotionConfig reducedMotion="user">` in `App.tsx` makes the whole tree honour
  `prefers-reduced-motion`, so no component branches on it.
- Shared-layout transitions: the tab indicator uses `layoutId`; filter chips
  animate in and out via `AnimatePresence` + `layout`.

The prototype's CSS `.reveal` classes are neutralised in `styles/app.css` —
Motion owns reveals now.

---

## Styling

The design system is ported verbatim from the vanilla prototype in `../ui`, so
the visual language is identical:

| File | Contains |
|---|---|
| `styles/base.css` | tokens, reset, typography, layout primitives |
| `styles/components.css` | nav, buttons, cards, badges, filters, forms, overlays, footer |
| `styles/pages.css` | hero and per-page compositions |
| `styles/marketplace.css` | CAD viewer, locked previews, licence tiers |
| `styles/responsive.css` | 1200 / 1024 / 860 / 640 / 420 + print |
| `styles/app.css` | React-specific additions |

All tokens live at the top of `base.css` (`--green`, `--radius-*`, `--shadow-*`,
`--sp-*`). Change them there.

---

## Performance

- Route-level code splitting; only Home is eager.
- The demo catalogue is a **lazily imported chunk** (`mock-*.js`, ~41 KB gzip).
  It never enters the initial bundle, and is not requested at all once
  `VITE_USE_MOCKS=false`.
- Vendor chunks split by change frequency (react / motion / query / forms).
- `keepPreviousData` on list queries, so filtering dims the current results
  rather than flashing a spinner.
- Facets cached with `staleTime: Infinity`.

---

## Testing

94 tests across 7 files:

| File | Covers |
|---|---|
| `App.test.tsx` | boots and renders — catches blank-page regressions |
| `routes.test.tsx` | **mounts all 28 route/query permutations**, asserting no 500 boundary and no `Maximum update depth` loop |
| `components/floorplan/geometry.test.ts` | layout correctness + protection at the data level |
| `components/floorplan/FloorPlan.test.tsx` | protection in the **rendered DOM** |
| `api/mock.test.ts` | every filter, sort and facet the backend must reproduce |
| `lib/format.test.ts` | currency, dates, feet-and-inches |
| `store/licences.test.ts` | licence cache and persistence |

---

## Accessibility

Semantic landmarks, one `<h1>` per page, skip link, visible focus, labelled
inputs with `aria-invalid`, `aria-live` result counts, focus trapping and
restoration in modals/drawers/lightbox, Escape closes every overlay, and
`prefers-reduced-motion` honoured globally.

React 19 hoists `<title>` and `<meta>`, so `components/layout/Seo.tsx` needs no
helmet library.

---

## The 3D models

Two architect's models, both built by Blender scripts and sharing one runtime:

- **The house** explains how the practice works. It comes from the logo: a gable
  with a navy and gold lattice, and an arch.
- **The district** shows what it works on: plots, homes, a campus and a tower on
  one board. Every main page opens on the part it is about, and the portfolio
  and developments filters move it.

| Where | What |
| --- | --- |
| `src/components/maquette/scenes.ts` | Every view on the site: camera, layers, labels. Edit this to change the story |
| `src/components/maquette/shots.ts` | Layer names, states and framing |
| `src/components/maquette/engine.ts` | The three.js runtime. Loaded when a stage is near, idle when nothing moves |
| `src/components/maquette/MaquetteStage.tsx` | Poster → live model → stills, whichever the device can do |
| `scripts/maquette/` | Blender models, renders, textures and packers |
| `public/maquette/` | Generated output. Do not edit by hand |

```bash
npm run build:maquette     # rebuild both models (needs Blender 5 on PATH, Python with numpy + Pillow)
npm run check:site         # browser checks on the built site: layout, links, frame time, fallbacks
BROWSER=msedge npm run check:site   # with an installed browser instead of Playwright's
```

Stills are separate, because they take a few minutes on a GPU:

```bash
blender -b -P scripts/maquette/render.py -- all --out renders
python scripts/maquette/pack_stills.py renders
```

If `HERO` or `DISTRICT` in `scenes.ts` changes, change the matching shot in
`render.py` and re-render, or the poster will jump when the model replaces it.

## Build output

`npm run build` also writes one HTML file per page with its own title,
description and preview tags, plus `sitemap.xml` and `robots.txt`, then prints
what is still missing before the site should be public.
