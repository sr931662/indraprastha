import { useMemo, useState } from "react";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import { PageHero, Section, SectionHead } from "@/components/ui/Blocks";
import { PlanCard } from "@/components/cards";
import { EmptyState, ErrorState, ResultsCount, SectionLoader } from "@/components/ui/Feedback";
import { Button, LinkArrow } from "@/components/ui/Button";
import { FilterChip } from "@/components/ui/Chips";
import { Icon } from "@/components/ui/Icon";
import { CheckRow, RangeInput } from "@/components/ui/Form";
import { Drawer, DrawerFooter } from "@/components/ui/Overlay";
import {
  AppliedFilters,
  FilterGroup,
  RangeGroup,
  Toolbar,
  ToolbarGroup,
  ToolbarSearch,
  ToolbarSelect,
  ViewToggle,
  type AppliedFilter,
} from "@/components/sections/Toolbar";
import { useDebounced, useFacets, usePlans, useUrlFilters } from "@/hooks";
import { useLicenceStore } from "@/store/licences";
import { formatINR, formatNumber } from "@/lib/format";
import type { PlanQuery } from "@/api/queries";

const MAX_PRICE = 50_000;
const MAX_AREA = 24_000;

const DEFAULTS = {
  q: "",
  category: "",
  infrastructure: [] as string[],
  flooring: [] as string[],
  formats: [] as string[],
  style: [] as string[],
  bedrooms: [] as string[],
  floors: [] as string[],
  minArea: 0,
  maxArea: MAX_AREA,
  maxPrice: MAX_PRICE,
  onlyOwned: false,
  sort: "popular",
};

const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "area-asc", label: "Area: small to large" },
  { value: "area-desc", label: "Area: large to small" },
  { value: "rating", label: "Highest rated" },
];

const STEPS = [
  {
    icon: "search",
    title: "Filter and preview",
    body: "Browse by surface area, plot dimensions, flooring and infrastructure type. Every preview shows the massing and one fully drawn sample room.",
  },
  {
    icon: "shield-check",
    title: "Choose a licence",
    body: "Personal for your own build, Commercial for a client project, Extended for unlimited builds with modification rights.",
  },
  {
    icon: "download",
    title: "Download instantly",
    body: "The full drawing set unlocks immediately — DWG, DXF, PDF and Revit where available, plus the stamped title block.",
  },
  {
    icon: "drafting",
    title: "Adapt if needed",
    body: "Our team can re-proportion any plan to your setbacks, orientation and local bylaws for a fixed fee.",
  },
] as const;

export default function FloorPlans() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  /**
   * Select the stable store object and derive the keys separately. Returning
   * `Object.keys(...)` straight from the selector allocates a new array on every
   * snapshot read, which useSyncExternalStore treats as a change — an infinite
   * render loop, and a new query key on every pass.
   */
  const licences = useLicenceStore((state) => state.licences);
  const ownedIds = useMemo(() => Object.keys(licences), [licences]);

  const debouncedQ = useDebounced(filters.q, 220);

  const query = useMemo<PlanQuery>(
    () => ({
      q: debouncedQ || undefined,
      category: filters.category || undefined,
      infrastructure: filters.infrastructure,
      flooring: filters.flooring,
      formats: filters.formats,
      style: filters.style,
      bedrooms: filters.bedrooms,
      floors: filters.floors,
      minArea: filters.minArea > 0 ? filters.minArea : undefined,
      maxArea: filters.maxArea < MAX_AREA ? filters.maxArea : undefined,
      maxPrice: filters.maxPrice < MAX_PRICE ? filters.maxPrice : undefined,
      onlyOwned: filters.onlyOwned || undefined,
      ownedIds,
      sort: filters.sort as PlanQuery["sort"],
    }),
    [debouncedQ, filters, ownedIds],
  );

  const { data, isPending, isError, refetch, isFetching } = usePlans(query);
  const plans = data ?? [];

  const { data: allFacets } = useFacets();
  const facets = allFacets?.plans;

  const toggle = (key: keyof typeof DEFAULTS, value: string) => {
    const current = filters[key] as string[];
    set({
      [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    } as Partial<typeof DEFAULTS>);
  };

  const groupLabels: Record<string, string> = {
    infrastructure: "Type",
    flooring: "Flooring",
    formats: "Format",
    style: "Style",
    bedrooms: "Bedrooms",
    floors: "Levels",
  };

  const applied: AppliedFilter[] = [
    filters.category && {
      key: "category",
      label: "Category",
      value: filters.category,
      onRemove: () => set({ category: "" }),
    },
    ...Object.keys(groupLabels).flatMap((group) =>
      (filters[group as keyof typeof DEFAULTS] as string[]).map((value) => ({
        key: `${group}-${value}`,
        label: groupLabels[group]!,
        value,
        onRemove: () => toggle(group as keyof typeof DEFAULTS, value),
      })),
    ),
    filters.q && { key: "q", label: "Search", value: filters.q, onRemove: () => set({ q: "" }) },
    (filters.minArea > 0 || filters.maxArea < MAX_AREA) && {
      key: "area",
      label: "Area",
      value: `${formatNumber(filters.minArea)}–${formatNumber(filters.maxArea)} sq.ft.`,
      onRemove: () => set({ minArea: 0, maxArea: MAX_AREA }),
    },
    filters.maxPrice < MAX_PRICE && {
      key: "price",
      label: "Budget",
      value: `Under ${formatINR(filters.maxPrice)}`,
      onRemove: () => set({ maxPrice: MAX_PRICE }),
    },
    filters.onlyOwned && {
      key: "owned",
      label: "Library",
      value: "My licences",
      onRemove: () => set({ onlyOwned: false }),
    },
  ].filter(Boolean) as AppliedFilter[];

  const stats = useMemo(
    () => [
      { value: facets?.total ?? 0, suffix: "", label: "Plan sets available" },
      { value: facets?.totalSales ?? 0, suffix: "+", label: "Licences issued" },
      { value: 4, suffix: "", label: "File formats included" },
      { value: 12, suffix: "", label: "Months of free revisions" },
    ],
    [facets],
  );

  return (
    <PageTransition>
      <Seo
        title="Floor Plan Marketplace"
        description="Licence ready-to-build floor plan sets in DWG, DXF, PDF and RVT. Filter by surface area, plot dimensions, flooring, infrastructure type, configuration and budget."
        path="/floor-plans"
      />

      <PageHero
        crumbs={[{ label: "Floor Plan Marketplace" }]}
        eyebrow="Marketplace · Licensed drawing sets"
        title="Ready-to-build plans, drawn by the people who build."
        lead="Every plan here has been built at least once. Licence the drawing set in DWG, DXF, PDF or Revit, hand it to your contractor, and skip four months of design. Preview the layout logic free — unlock the full set when you are ready to build."
        stats={stats}
      >
        <div className="mk-hero__badges">
          <span className="tag">NBC 2016 compliant</span>
          <span className="tag tag--plain">Instant download</span>
          <span className="tag tag--plain">Commercial licence available</span>
        </div>
      </PageHero>

      <section className="section section--flush-top" style={{ paddingTop: 32 }}>
        <div className="container">
          <Reveal preset="fade" className="mk-note">
            <Icon name="shield-check" />
            <p>
              <strong>Previews are deliberately incomplete.</strong> Room names, dimensions, door
              and window detail and the electrical, plumbing and furniture layers are withheld until
              a licence is purchased — they are not merely hidden from view. One sample room per
              plan is shown in full so you can judge the drafting quality.
            </p>
          </Reveal>

          <div className="chip-row mb-6" role="group" aria-label="Filter by category">
            <FilterChip
              active={!filters.category}
              count={facets?.total ?? 0}
              onClick={() => set({ category: "" })}
            >
              All plans
            </FilterChip>
            {(facets?.categories ?? []).map((category) => (
              <FilterChip
                key={category}
                active={filters.category === category}
                count={facets?.categoryCounts[category] ?? 0}
                onClick={() => set({ category: filters.category === category ? "" : category })}
              >
                {category}
              </FilterChip>
            ))}
          </div>

          <Toolbar>
            <ToolbarSearch
              id="planSearch"
              label="Search floor plans"
              placeholder="Search by name, code, type or flooring…"
              value={filters.q}
              onChange={(q) => set({ q })}
            />

            <ToolbarGroup>
              <Button
                variant="ghost"
                size="sm"
                leadingIcon="sliders"
                onClick={() => setDrawerOpen(true)}
              >
                All filters {applied.length ? `(${applied.length})` : ""}
              </Button>
              <ToolbarSelect
                label="Sort by"
                value={filters.sort}
                onChange={(sort) => set({ sort })}
                options={SORTS}
              />
              <ViewToggle view={view} onChange={setView} />
            </ToolbarGroup>
          </Toolbar>

          <div className="results-bar">
            <ResultsCount>
              {plans.length ? (
                <>
                  Showing <strong>{plans.length}</strong> of {facets?.total ?? plans.length}{" "}
                  licensed plan sets
                </>
              ) : (
                "No plans match the current filters"
              )}
            </ResultsCount>
            <AppliedFilters filters={applied} onClearAll={reset} />
          </div>

          <h2 className="sr-only">Floor plan results</h2>

          {isPending ? (
            <SectionLoader />
          ) : isError ? (
            <ErrorState onRetry={() => void refetch()} />
          ) : plans.length === 0 ? (
            <EmptyState
              title="No plans match those filters"
              message="Nothing in the library fits that combination. Widen the area or budget range, or ask us to adapt a nearby plan to your plot."
              action={{ label: "Clear all filters", onClick: reset }}
            />
          ) : (
            <Stagger
              className={`plan-grid${view === "list" ? " is-list" : ""}`}
              style={{ opacity: isFetching ? 0.72 : 1 }}
            >
              {plans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} />
              ))}
            </Stagger>
          )}
        </div>
      </section>

      <Section tone="tint">
        <SectionHead
          eyebrow="How licensing works"
          title="From preview to construction drawings"
          lead="No subscription, no per-seat fee. You licence a plan once and own that licence permanently."
        />
        <Stagger className="mk-steps">
          {STEPS.map((step) => (
            <Reveal key={step.title} className="mk-step">
              <span className="mk-step__icon">
                <Icon name={step.icon} />
              </span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </Reveal>
          ))}
        </Stagger>
      </Section>

      <Section>
        <div className="split-cards">
          <Reveal className="split-card">
            <span className="split-card__num">01</span>
            <h3>Need it adapted to your plot?</h3>
            <p>
              Most plans can be re-proportioned to your setbacks, orientation and local bylaws. Our
              team quotes adaptation as a fixed fee against the plan you have already licensed.
            </p>
            <LinkArrow to="/contact?enquiry=Architecture" className="mt-4">
              Request an adaptation
            </LinkArrow>
          </Reveal>
          <Reveal className="split-card split-card--accent" delay={0.06}>
            <span className="split-card__num">02</span>
            <h3>Sell your own drawing sets</h3>
            <p>
              We list plans from vetted practices and take 20% of each licence. You keep authorship,
              we handle watermarking, delivery, licensing and payment.
            </p>
            <LinkArrow to="/contact?enquiry=Partnership" className="mt-4">
              Apply to list your plans
            </LinkArrow>
          </Reveal>
        </div>
      </Section>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Filter plans"
        footer={
          <DrawerFooter onClear={reset} onApply={() => setDrawerOpen(false)} count={plans.length} />
        }
      >
        <FilterGroup title="Type of infrastructure">
          {(facets?.infrastructure ?? []).map((type) => (
            <CheckRow
              key={type}
              checked={filters.infrastructure.includes(type)}
              onChange={() => toggle("infrastructure", type)}
              count={facets?.infrastructureCounts[type] ?? 0}
            >
              {type}
            </CheckRow>
          ))}
        </FilterGroup>

        <RangeGroup title="Total surface area">
          <RangeInput
            id="areaMin"
            label="Minimum built-up area"
            min={0}
            max={MAX_AREA}
            step={200}
            value={filters.minArea}
            onChange={(minArea) => set({ minArea: Math.min(minArea, filters.maxArea) })}
          />
          <RangeInput
            id="areaMax"
            label="Maximum built-up area"
            min={0}
            max={MAX_AREA}
            step={200}
            value={filters.maxArea}
            onChange={(maxArea) => set({ maxArea: Math.max(maxArea, filters.minArea) })}
          />
          <div className="range-field__value">
            {filters.minArea === 0 && filters.maxArea >= MAX_AREA
              ? "Any surface area"
              : `${formatNumber(filters.minArea)} – ${formatNumber(filters.maxArea)} sq.ft.`}
          </div>
        </RangeGroup>

        <RangeGroup title="Budget">
          <RangeInput
            id="planPrice"
            label="Maximum licence price"
            min={4000}
            max={MAX_PRICE}
            step={1000}
            value={filters.maxPrice}
            onChange={(maxPrice) => set({ maxPrice })}
          />
          <div className="range-field__value">
            {filters.maxPrice >= MAX_PRICE ? "Any budget" : `Up to ${formatINR(filters.maxPrice)}`}
          </div>
        </RangeGroup>

        <FilterGroup title="Flooring">
          {(facets?.flooring ?? []).map((flooring) => (
            <CheckRow
              key={flooring}
              checked={filters.flooring.includes(flooring)}
              onChange={() => toggle("flooring", flooring)}
              count={facets?.flooringCounts[flooring] ?? 0}
            >
              {flooring}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Configuration">
          {(facets?.bedrooms ?? []).map((bedrooms) => (
            <CheckRow
              key={bedrooms}
              checked={filters.bedrooms.includes(bedrooms)}
              onChange={() => toggle("bedrooms", bedrooms)}
              count={facets?.bedroomCounts[bedrooms] ?? 0}
            >
              {bedrooms} bedroom{bedrooms === "1" ? "" : "s"}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Levels">
          {(facets?.floors ?? []).map((floors) => (
            <CheckRow
              key={floors}
              checked={filters.floors.includes(floors)}
              onChange={() => toggle("floors", floors)}
              count={facets?.floorCounts[floors] ?? 0}
            >
              {floors === "1" ? "Single storey" : `${floors} storeys`}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Design style">
          {(facets?.styles ?? []).map((style) => (
            <CheckRow
              key={style}
              checked={filters.style.includes(style)}
              onChange={() => toggle("style", style)}
              count={facets?.styleCounts[style] ?? 0}
            >
              {style}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="File format">
          {(facets?.formats ?? []).map((format) => (
            <CheckRow
              key={format}
              checked={filters.formats.includes(format)}
              onChange={() => toggle("formats", format)}
              count={facets?.formatCounts[format] ?? 0}
            >
              {format}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Library">
          <CheckRow
            checked={filters.onlyOwned}
            onChange={(onlyOwned) => set({ onlyOwned })}
            count={ownedIds.length}
          >
            Only plans I have licensed
          </CheckRow>
        </FilterGroup>
      </Drawer>
    </PageTransition>
  );
}
