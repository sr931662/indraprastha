import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Stagger } from "@/motion";
import { CtaBand, PageHero } from "@/components/ui/Blocks";
import { ProjectCard } from "@/components/cards";
import { EmptyState, ErrorState, ResultsCount, SectionLoader } from "@/components/ui/Feedback";
import {
  AppliedFilters,
  Toolbar,
  ToolbarGroup,
  ToolbarSearch,
  ToolbarSelect,
  type AppliedFilter,
} from "@/components/sections/Toolbar";
import { useDebounced, useFacets, useProjects, useUrlFilters } from "@/hooks";
import type { ProjectQuery } from "@/api/queries";

const DEFAULTS = { q: "", type: "", city: "", year: "", service: "", sort: "newest" };

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "featured", label: "Featured first" },
  { value: "az", label: "Name A–Z" },
];

export default function CompletedProjects() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  const debouncedQ = useDebounced(filters.q, 220);

  const query = useMemo<ProjectQuery>(
    () => ({
      q: debouncedQ || undefined,
      type: filters.type || undefined,
      city: filters.city || undefined,
      year: filters.year || undefined,
      service: filters.service || undefined,
      sort: filters.sort as ProjectQuery["sort"],
    }),
    [debouncedQ, filters.type, filters.city, filters.year, filters.service, filters.sort],
  );

  const { data, isPending, isError, refetch, isFetching } = useProjects(query);
  const projects = data ?? [];

  /* Options come from the API so a filtered page never loses its own choices. */
  const { data: allFacets } = useFacets();
  const facets = allFacets?.projects;

  const applied: AppliedFilter[] = [
    filters.type && { key: "type", label: "Type", value: filters.type, onRemove: () => set({ type: "" }) },
    filters.city && { key: "city", label: "Location", value: filters.city, onRemove: () => set({ city: "" }) },
    filters.year && { key: "year", label: "Year", value: filters.year, onRemove: () => set({ year: "" }) },
    filters.service && {
      key: "service",
      label: "Service",
      value: filters.service,
      onRemove: () => set({ service: "" }),
    },
    filters.q && { key: "q", label: "Search", value: filters.q, onRemove: () => set({ q: "" }) },
  ].filter(Boolean) as AppliedFilter[];

  const stats = useMemo(
    () => [
      { value: 200, suffix: "+", label: "Projects completed" },
      { value: facets?.cities.length ?? 0, suffix: "", label: "Cities delivered in" },
      { value: facets?.totalAreaK ?? 0, suffix: "k+", label: "Sq.ft. shown here" },
      { value: 15, suffix: "+", label: "Years in practice" },
    ],
    [facets],
  );

  return (
    <PageTransition>
      <Seo
        title="Completed Projects"
        description="Case studies from commissioned architecture, engineering and construction work — residential, commercial, institutional, industrial and restoration projects across North India."
        path="/projects"
      />

      <PageHero
        crumbs={[{ label: "Completed Projects" }]}
        eyebrow="Portfolio · Client commissions"
        title="Work we were trusted to deliver."
        lead="Every project here was commissioned by a client — a family, an institution, a developer or a manufacturer. None of them is for sale. They are presented as case studies because the decisions matter more than the photographs."
        stats={stats}
      >
        <p className="small mt-6">
          Looking for a property to buy? Those are our <Link to="/turnkey">turn-key developments</Link>.
        </p>
      </PageHero>

      <section className="section section--flush-top" style={{ paddingTop: 36 }}>
        <div className="container">
          <Toolbar>
            <ToolbarSearch
              id="projectSearch"
              label="Search completed projects"
              placeholder="Search by name, city or service…"
              value={filters.q}
              onChange={(q) => set({ q })}
            />

            <ToolbarGroup>
              <ToolbarSelect
                label="Project type"
                value={filters.type}
                onChange={(type) => set({ type })}
                options={[
                  { value: "", label: "All types" },
                  ...(facets?.types ?? []).map((t) => ({ value: t, label: t })),
                ]}
              />
              <ToolbarSelect
                label="Location"
                value={filters.city}
                onChange={(city) => set({ city })}
                options={[
                  { value: "", label: "All locations" },
                  ...(facets?.cities ?? []).map((c) => ({ value: c, label: c })),
                ]}
              />
              <ToolbarSelect
                label="Completion year"
                value={filters.year}
                onChange={(year) => set({ year })}
                options={[
                  { value: "", label: "All years" },
                  ...(facets?.years ?? []).map((y) => ({ value: y, label: y })),
                ]}
              />
              <ToolbarSelect
                label="Service"
                value={filters.service}
                onChange={(service) => set({ service })}
                options={[
                  { value: "", label: "All services" },
                  ...(facets?.services ?? []).map((s) => ({ value: s, label: s })),
                ]}
              />
              <ToolbarSelect
                label="Sort by"
                value={filters.sort}
                onChange={(sort) => set({ sort })}
                options={SORTS}
              />
            </ToolbarGroup>
          </Toolbar>

          <div className="results-bar">
            <ResultsCount>
              {projects.length ? (
                <>
                  Showing <strong>{projects.length}</strong> of {facets?.total ?? projects.length} completed
                  projects
                </>
              ) : (
                "No projects match the current filters"
              )}
            </ResultsCount>
            <AppliedFilters filters={applied} onClearAll={reset} />
          </div>

          <h2 className="sr-only">Project results</h2>

          {isPending ? (
            <SectionLoader />
          ) : isError ? (
            <ErrorState onRetry={() => void refetch()} />
          ) : projects.length === 0 ? (
            <EmptyState
              title="No projects found"
              message="Nothing in the portfolio matches that combination. Try removing a filter or searching a different term."
              action={{ label: "Clear all filters", onClick: reset }}
            />
          ) : (
            <Stagger className="project-grid" style={{ opacity: isFetching ? 0.72 : 1 }}>
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </Stagger>
          )}
        </div>
      </section>

      <CtaBand
        eyebrow="Your project next"
        title="Start your project with us"
        body="Bring us a site, a brief, or just a constraint you cannot solve. The first conversation costs nothing and usually clarifies more than it commits."
        primary={{ label: "Discuss Your Project", to: "/contact" }}
        secondary={{ label: "See our services", to: "/services" }}
      />
    </PageTransition>
  );
}
