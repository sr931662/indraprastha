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
| `npm test` | Vitest (94 tests) |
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
| `/projects` · `/projects/:id` | Completed projects + case study |
| `/turnkey` · `/turnkey/:id` | Turn-key developments + detail |
| `/floor-plans` · `/floor-plans/:id` | Marketplace + CAD viewer |
| `/services` · `/services/:id` | Services |
| `/about` `/journal` `/journal/:id` `/careers` `/careers/:id` `/contact` `/search` | — |
| `*` | 404 |

Every route except Home is code-split. A render or loader failure anywhere is
caught by `RouteError`, so a broken component never yields a blank page.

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
