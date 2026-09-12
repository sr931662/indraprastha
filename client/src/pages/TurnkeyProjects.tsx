import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Stagger } from "@/motion";
import { CtaBand, PageHero } from "@/components/ui/Blocks";
import { PropertyCard } from "@/components/cards";
import { EmptyState, ErrorState, ResultsCount, SectionLoader } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { FilterChip } from "@/components/ui/Chips";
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
import { EnquiryModal } from "@/components/sections/EnquiryModal";
import { useDebounced, useFacets, useTurnkeyProjects, useUrlFilters } from "@/hooks";
import { STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { TurnkeyQuery } from "@/api/queries";
import type { TurnkeyProject, TurnkeyStatus } from "@/types";

const MAX_PRICE = 7;
const MAX_AREA = 3400;

const DEFAULTS = {
  q: "",
  status: [] as string[],
  propertyType: [] as string[],
  city: [] as string[],
  configuration: [] as string[],
  amenities: [] as string[],
  possession: [] as string[],
  stage: [] as string[],
  maxPrice: MAX_PRICE,
  minArea: 0,
  sort: "status",
};

const SORTS = [
  { value: "status", label: "Availability first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "possession", label: "Possession: soonest" },
  { value: "az", label: "Name A–Z" },
];

const POSSESSION = [
  { id: "ready", label: "Ready to move" },
  { id: "2y", label: "Within 2 years" },
  { id: "later", label: "2029 and beyond" },
];

const STAGES = [
  { id: "early", label: "Planning & design" },
  { id: "mid", label: "Construction underway" },
  { id: "done", label: "Completed" },
];

export default function TurnkeyProjects() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [enquiry, setEnquiry] = useState<TurnkeyProject | null>(null);

  const debouncedQ = useDebounced(filters.q, 220);

  const query = useMemo<TurnkeyQuery>(
    () => ({
      q: debouncedQ || undefined,
      status: filters.status as TurnkeyStatus[],
      propertyType: filters.propertyType,
      city: filters.city,
      configuration: filters.configuration,
      amenities: filters.amenities,
      possession: filters.possession,
      stage: filters.stage,
      maxPrice: filters.maxPrice < MAX_PRICE ? filters.maxPrice : undefined,
      minArea: filters.minArea > 0 ? filters.minArea : undefined,
      sort: filters.sort as TurnkeyQuery["sort"],
    }),
    [debouncedQ, filters],
  );

  const { data, isPending, isError, refetch, isFetching } = useTurnkeyProjects(query);
  const results = data ?? [];

  const { data: allFacets } = useFacets();
  const facets = allFacets?.turnkey;

  const toggle = (key: keyof typeof DEFAULTS, value: string) => {
    const current = filters[key] as string[];
    set({
      [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    } as Partial<typeof DEFAULTS>);
  };

  const groupLabels: Record<string, string> = {
    status: "Status",
    propertyType: "Type",
    city: "Location",
    configuration: "Config",
    amenities: "Amenity",
    possession: "Possession",
    stage: "Stage",
  };

  const labelFor = (group: string, value: string) => {
    if (group === "status") return STATUS_META[value as TurnkeyStatus].label;
    if (group === "possession") return POSSESSION.find((p) => p.id === value)?.label ?? value;
    if (group === "stage") return STAGES.find((s) => s.id === value)?.label ?? value;
    return value;
  };

  const applied: AppliedFilter[] = [
    ...Object.keys(groupLabels).flatMap((group) =>
      (filters[group as keyof typeof DEFAULTS] as string[]).map((value) => ({
        key: `${group}-${value}`,
        label: groupLabels[group]!,
        value: labelFor(group, value),
        onRemove: () => toggle(group as keyof typeof DEFAULTS, value),
      })),
    ),
    filters.q && { key: "q", label: "Search", value: filters.q, onRemove: () => set({ q: "" }) },
    filters.maxPrice < MAX_PRICE && {
      key: "price",
      label: "Budget",
      value: `Up to ₹${filters.maxPrice.toFixed(2)} Cr`,
      onRemove: () => set({ maxPrice: MAX_PRICE }),
    },
    filters.minArea > 0 && {
      key: "area",
      label: "Area",
      value: `${formatNumber(filters.minArea)}+ sq.ft.`,
      onRemove: () => set({ minArea: 0 }),
    },
  ].filter(Boolean) as AppliedFilter[];

  const stats = useMemo(
    () => [
      { value: facets?.total ?? 0, suffix: "", label: "Live developments" },
      { value: facets?.readyCount ?? 0, suffix: "", label: "Ready to move in" },
      { value: facets?.totalUnits ?? 0, suffix: "", label: "Homes & units delivered or planned" },
      { value: facets?.cities.length ?? 0, suffix: "", label: "Cities" },
    ],
    [facets],
  );

  return (
    <PageTransition>
      <Seo
        title="Turn-Key Projects"
        description="Villas, apartments and commercial developments designed, funded and built by Indraprastha. Filter by status, location, budget, configuration, possession and amenities."
        path="/turnkey"
      />

      <PageHero
        crumbs={[{ label: "Turn-Key Projects" }]}
        eyebrow="Our own developments"
        title="Properties we design, build and stand behind."
        lead="Every development below is ours — funded, drawn, engineered and constructed in-house. We publish the real stage of each one, including the projects you cannot buy today and the ones that are already sold."
        stats={stats}
      >
        <p className="small mt-6">
          Looking for our commissioned client work instead? See{" "}
          <Link to="/projects">completed projects</Link>.
        </p>
      </PageHero>

      <section className="section section--flush-top" style={{ paddingTop: 36 }}>
        <div className="container">
          {/* Status quick filter */}
          <div className="chip-row mb-6" role="group" aria-label="Filter by status">
            <FilterChip
              active={filters.status.length === 0}
              count={facets?.total ?? 0}
              onClick={() => set({ status: [] })}
            >
              All projects
            </FilterChip>
            {STATUS_ORDER.map((status) => (
              <FilterChip
                key={status}
                active={filters.status.includes(status)}
                count={facets?.statusCounts[status] ?? 0}
                onClick={() => toggle("status", status)}
              >
                {STATUS_META[status].label}
              </FilterChip>
            ))}
          </div>

          <Toolbar>
            <ToolbarSearch
              id="tkSearch"
              label="Search turn-key projects"
              placeholder="Search by project, city or type…"
              value={filters.q}
              onChange={(q) => set({ q })}
            />

            <ToolbarGroup>
              <Button variant="ghost" size="sm" leadingIcon="sliders" onClick={() => setDrawerOpen(true)}>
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
              {results.length ? (
                <>
                  Showing <strong>{results.length}</strong> of {facets?.total ?? results.length} turn-key
                  developments
                </>
              ) : (
                "No developments match the current filters"
              )}
            </ResultsCount>
            <AppliedFilters filters={applied} onClearAll={reset} />
          </div>

          <h2 className="sr-only">Development results</h2>

          {isPending ? (
            <SectionLoader />
          ) : isError ? (
            <ErrorState onRetry={() => void refetch()} />
          ) : results.length === 0 ? (
            <EmptyState
              title="No matching developments"
              message="Nothing currently matches that combination. Widen the budget, clear a filter, or tell us what you are looking for and we will let you know when it launches."
              action={{ label: "Clear all filters", onClick: reset }}
            />
          ) : (
            <Stagger
              className={`property-grid${view === "list" ? " is-list" : ""}`}
              style={{ opacity: isFetching ? 0.72 : 1 }}
            >
              {results.map((project) => (
                <PropertyCard key={project.id} project={project} onEnquire={setEnquiry} />
              ))}
            </Stagger>
          )}
        </div>
      </section>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Filters"
        footer={
          <DrawerFooter onClear={reset} onApply={() => setDrawerOpen(false)} count={results.length} />
        }
      >
        <FilterGroup title="Status">
          {STATUS_ORDER.map((status) => (
            <CheckRow
              key={status}
              checked={filters.status.includes(status)}
              onChange={() => toggle("status", status)}
              count={facets?.statusCounts[status] ?? 0}
            >
              {STATUS_META[status].label}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Property type">
          {(facets?.propertyTypes ?? []).map((type) => (
            <CheckRow
              key={type}
              checked={filters.propertyType.includes(type)}
              onChange={() => toggle("propertyType", type)}
              count={facets?.propertyTypeCounts[type] ?? 0}
            >
              {type}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Location">
          {(facets?.cities ?? []).map((city) => (
            <CheckRow
              key={city}
              checked={filters.city.includes(city)}
              onChange={() => toggle("city", city)}
              count={facets?.cityCounts[city] ?? 0}
            >
              {city}
            </CheckRow>
          ))}
        </FilterGroup>

        <RangeGroup title="Budget">
          <RangeInput
            id="tkPrice"
            label="Maximum budget in crore"
            min={0.5}
            max={MAX_PRICE}
            step={0.25}
            value={filters.maxPrice}
            onChange={(maxPrice) => set({ maxPrice })}
          />
          <div className="range-field__value">
            {filters.maxPrice >= MAX_PRICE ? "Any budget" : `Up to ₹${filters.maxPrice.toFixed(2)} Cr`}
          </div>
        </RangeGroup>

        <FilterGroup title="Configuration">
          {(facets?.configurations ?? []).map((config) => (
            <CheckRow
              key={config}
              checked={filters.configuration.includes(config)}
              onChange={() => toggle("configuration", config)}
            >
              {config}
            </CheckRow>
          ))}
        </FilterGroup>

        <RangeGroup title="Minimum area">
          <RangeInput
            id="tkArea"
            label="Minimum area in square feet"
            min={0}
            max={MAX_AREA}
            step={100}
            value={filters.minArea}
            onChange={(minArea) => set({ minArea })}
          />
          <div className="range-field__value">
            {filters.minArea ? `${formatNumber(filters.minArea)} sq.ft. and above` : "Any size"}
          </div>
        </RangeGroup>

        <FilterGroup title="Possession">
          {POSSESSION.map((bucket) => (
            <CheckRow
              key={bucket.id}
              checked={filters.possession.includes(bucket.id)}
              onChange={() => toggle("possession", bucket.id)}
            >
              {bucket.label}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Amenities">
          {(facets?.amenities ?? []).map((amenity) => (
            <CheckRow
              key={amenity}
              checked={filters.amenities.includes(amenity)}
              onChange={() => toggle("amenities", amenity)}
            >
              {amenity}
            </CheckRow>
          ))}
        </FilterGroup>

        <FilterGroup title="Development stage">
          {STAGES.map((stage) => (
            <CheckRow
              key={stage.id}
              checked={filters.stage.includes(stage.id)}
              onChange={() => toggle("stage", stage.id)}
            >
              {stage.label}
            </CheckRow>
          ))}
        </FilterGroup>
      </Drawer>

      <CtaBand
        eyebrow="Not seeing it?"
        title="Tell us what you are looking for"
        body="Give us your city, budget and timeline. If nothing here fits, we will tell you what is coming and when — or build it for you on your own land."
        primary={{ label: "Talk to our team", to: "/contact" }}
        secondary={{ label: "How turn-key works", to: "/services/turnkey-development" }}
      />

      <EnquiryModal project={enquiry} onClose={() => setEnquiry(null)} />
    </PageTransition>
  );
}
