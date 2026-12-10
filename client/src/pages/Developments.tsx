import { useMemo } from "react";
import { Link } from "react-router-dom";
import { DEVELOPMENT_SCENES } from "@/components/maquette/scenes";
import { Seo } from "@/components/layout/Seo";
import { Enquire } from "@/components/site/Enquire";
import { PageStage } from "@/components/site/PageStage";
import { DevelopmentTile } from "@/components/site/Tiles";
import { ErrorState, SectionLoader } from "@/components/ui/Feedback";
import { ToolbarSelect } from "@/components/ui/Form";
import { useTurnkeyProjects, useUrlFilters } from "@/hooks";
import { DEVELOPMENT_GROUP, type DevelopmentGroupId } from "@/lib/constants";
import { breadcrumbLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

const DEFAULTS = { stage: "", city: "", kind: "", q: "" };

const STAGES: { id: DevelopmentGroupId | ""; label: string }[] = [
  { id: "", label: "All" },
  { id: "active", label: "Active" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
];

const options = (all: string, values: string[]) => [
  { value: "", label: all },
  ...[...new Set(values)].sort().map((value) => ({ value, label: value })),
];

/**
 * Property, kept apart from the engineering portfolio. With nothing listed it
 * says so and takes a requirement instead: there is no such thing here as a
 * placeholder property.
 */
export default function Developments() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  const { data, isPending, isError, refetch } = useTurnkeyProjects({ sort: "status" });
  const all = useMemo(() => data ?? [], [data]);
  const term = filters.q.trim().toLowerCase();

  const shown = all.filter(
    (p) =>
      (!filters.stage || DEVELOPMENT_GROUP[p.status].id === filters.stage) &&
      (!filters.city || p.city === filters.city) &&
      (!filters.kind || p.propertyType === filters.kind) &&
      (!term || `${p.name} ${p.location} ${p.propertyType}`.toLowerCase().includes(term)),
  );
  const filtered = Object.values(filters).some(Boolean);

  return (
    <PageTransition>
      <Seo
        {...seo("/developments")}
        jsonLd={[breadcrumbLd([{ label: "Developments", to: "/developments" }])]}
      />
      <PageStage
        scene={DEVELOPMENT_SCENES[filters.stage] ?? DEVELOPMENT_SCENES[""]!}
        crumbs={[{ label: "Developments" }]}
        title="Developments, at the stage they have reached."
        lead="Planned, under construction or handed over. We list what exists, and say plainly what does not exist yet."
      >
        <div className="chips" role="group" aria-label="Filter by stage">
          {STAGES.map((stage) => (
            <button
              key={stage.id}
              type="button"
              aria-pressed={filters.stage === stage.id}
              onClick={() => set({ stage: stage.id })}
            >
              {stage.label}
            </button>
          ))}
        </div>
      </PageStage>

      <section className="band" aria-labelledby="results-title">
        {all.length ? (
          <header className="filters">
            <h2 id="results-title" aria-live="polite">
              {shown.length} {shown.length === 1 ? "development" : "developments"}
            </h2>
            <div className="filters__controls">
              <label className="filters__search">
                <span className="sr-only">Search developments</span>
                <input
                  type="search"
                  placeholder="Name or locality"
                  value={filters.q}
                  onChange={(event) => set({ q: event.target.value })}
                />
              </label>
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
                label="Property type"
                value={filters.kind}
                onChange={(kind) => set({ kind })}
                options={options(
                  "All types",
                  all.map((p) => p.propertyType),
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
          <h2 id="results-title">
            {isPending ? "Loading developments" : "Nothing is listed today"}
          </h2>
        )}

        {isPending ? (
          <SectionLoader />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : shown.length ? (
          <div className="tiles tiles--two">
            {shown.map((project) => (
              <DevelopmentTile key={project.id} project={project} />
            ))}
          </div>
        ) : all.length ? (
          <p className="prose">No development matches those filters. Clear one to see more.</p>
        ) : (
          <div className="types">
            <p className="prose">
              Developments appear here once their details can be published in full. Tell us what you
              are looking for, and we will contact you when something matches it.
            </p>
            <a href="#enquire" className="action">
              Tell us what you need
            </a>
          </div>
        )}
        <p className="work__notice">
          Own land, or planning a development of your own? See{" "}
          <Link to="/expertise/land-development">land development</Link> and{" "}
          <Link to="/expertise/real-estate-development">real estate development</Link>.
        </p>
      </section>

      <Enquire
        journey="property"
        fixed
        title="Tell us what you are looking for."
        body="A location, a type of property and when you need it. If you would like to visit a site, say so and we will arrange a time."
      />
    </PageTransition>
  );
}
