import { useMemo } from "react";
import { Link } from "react-router-dom";
import { portfolioScene } from "@/components/maquette/scenes";
import { Seo } from "@/components/layout/Seo";
import { BuildingTypes } from "@/components/home/Sections";
import { Enquire } from "@/components/site/Enquire";
import { PageStage } from "@/components/site/PageStage";
import { ProjectTile } from "@/components/site/Tiles";
import { ErrorState, SectionLoader } from "@/components/ui/Feedback";
import { ToolbarSelect } from "@/components/ui/Form";
import { useProjects, useUrlFilters } from "@/hooks";
import { PROJECT_STATUS } from "@/lib/constants";
import { breadcrumbLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";
import type { CompletedProject, ProjectStatus } from "@/types";

const DEFAULTS = { type: "", status: "", city: "", service: "" };

const options = (all: string, values: string[]) => [
  { value: "", label: all },
  ...[...new Set(values)].sort().map((value) => ({ value, label: value })),
];

/**
 * The portfolio. Filters are built from the records themselves, so none can be
 * offered that leads nowhere, and choosing a type moves the model to it.
 */
export default function Work() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  // One request; a portfolio is small enough to filter in hand.
  const { data, isPending, isError, refetch } = useProjects({ sort: "newest" });
  const all = useMemo(() => data ?? [], [data]);

  const shown = all.filter(
    (p) =>
      (!filters.type || p.type === filters.type || p.sectors.includes(filters.type)) &&
      (!filters.status || p.status === filters.status) &&
      (!filters.city || p.city === filters.city) &&
      (!filters.service || p.servicesUsed.includes(filters.service)),
  );
  const filtered = Object.values(filters).some(Boolean);
  const types = options(
    "All categories",
    all.flatMap((p: CompletedProject) => [p.type, ...p.sectors]),
  );
  // Only statuses the server disclosed; a project without one is never offered
  // under a status filter.
  const statuses = [
    ...new Set(all.map((p) => p.status).filter((s): s is ProjectStatus => Boolean(s))),
  ];

  return (
    <PageTransition>
      <Seo {...seo("/work")} jsonLd={[breadcrumbLd([{ label: "Our work", to: "/work" }])]} />
      <PageStage
        scene={portfolioScene(filters.type)}
        crumbs={[{ label: "Our work" }]}
        title="Work, shown as what it is."
        lead="A selection of our architecture, engineering and development work — published with our clients' consent, and only what they have agreed to share."
      >
        {types.length > 2 ? (
          <div className="chips" role="group" aria-label="Filter by category">
            {types.map((type) => (
              <button
                key={type.value}
                type="button"
                aria-pressed={filters.type === type.value}
                onClick={() => set({ type: type.value })}
              >
                {type.label}
              </button>
            ))}
          </div>
        ) : null}
      </PageStage>

      <section className="band" aria-labelledby="results-title">
        {all.length ? (
          <header className="filters">
            <h2 id="results-title" aria-live="polite">
              {shown.length} {shown.length === 1 ? "project" : "projects"}
            </h2>
            <div className="filters__controls">
              {statuses.length > 1 ? (
                <ToolbarSelect
                  label="Status"
                  value={filters.status}
                  onChange={(status) => set({ status })}
                  options={[
                    { value: "", label: "Any status" },
                    ...statuses.map((s: ProjectStatus) => ({ value: s, label: PROJECT_STATUS[s] })),
                  ]}
                />
              ) : null}
              <ToolbarSelect
                label="Location"
                value={filters.city}
                onChange={(city) => set({ city })}
                options={options(
                  "All locations",
                  all.map((p) => p.city),
                )}
              />
              <ToolbarSelect
                label="Service"
                value={filters.service}
                onChange={(service) => set({ service })}
                options={options(
                  "All services",
                  all.flatMap((p) => p.servicesUsed),
                )}
              />
              {filtered ? (
                <button type="button" className="action" onClick={reset}>
                  Clear filters
                </button>
              ) : null}
            </div>
          </header>
        ) : (
          <h2 id="results-title">{isPending ? "Loading projects" : "What we have built"}</h2>
        )}

        {isPending ? (
          <SectionLoader />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : shown.length ? (
          <div className="tiles tiles--two">
            {shown.map((project) => (
              <ProjectTile key={project.id} project={project} />
            ))}
          </div>
        ) : all.length ? (
          <p className="prose">No project matches all of those filters. Clear one to see more.</p>
        ) : (
          <BuildingTypes />
        )}
        <p className="work__notice">
          Looking for a property to buy? Those are kept separately, under{" "}
          <Link to="/developments">Developments</Link>.
        </p>
      </section>

      <Enquire
        title="Planning something similar?"
        body="Tell us about it. If we have built its like, we will say so, and show you."
      />
    </PageTransition>
  );
}
