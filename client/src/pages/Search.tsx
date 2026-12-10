import { useMemo } from "react";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Stagger } from "@/motion";
import { PageHero, Section } from "@/components/ui/Blocks";
import { Button } from "@/components/ui/Button";
import { FilterChip } from "@/components/ui/Chips";
import { Icon } from "@/components/ui/Icon";
import { ResultCard } from "@/components/cards";
import { EmptyState, ErrorState, ResultsCount, SectionLoader } from "@/components/ui/Feedback";
import { ToolbarSelect } from "@/components/ui/Form";
import { useDebounced, useSearch, useUrlFilters } from "@/hooks";
import type { SearchQuery } from "@/api/queries";

const DEFAULTS = { q: "", kind: "", sort: "relevance" };

const SORTS = [
  { value: "relevance", label: "Most relevant" },
  { value: "az", label: "Title A–Z" },
  { value: "type", label: "Group by type" },
];

const KINDS = [
  { id: "project", label: "Completed Projects" },
  { id: "turnkey", label: "Turn-Key Projects" },
  { id: "plan", label: "Floor Plans" },
  { id: "service", label: "Services" },
  { id: "blog", label: "Journal" },
];

const SUGGESTIONS = ["Structure", "Interior", "Land", "Soil", "Project management", "Villa"];

export default function Search() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  const debouncedQ = useDebounced(filters.q, 200);

  /* Counts come from an unfiltered pass so the type chips stay meaningful. */
  const baseQuery = useMemo<SearchQuery>(() => ({ q: debouncedQ || undefined }), [debouncedQ]);
  const { data: allMatches } = useSearch(baseQuery);

  const query = useMemo<SearchQuery>(
    () => ({
      q: debouncedQ || undefined,
      kind: filters.kind || undefined,
      sort: filters.sort as SearchQuery["sort"],
    }),
    [debouncedQ, filters.kind, filters.sort],
  );

  const { data, isPending, isError, refetch, isFetching } = useSearch(query);
  const results = data ?? [];
  const matches = allMatches ?? [];

  return (
    <PageTransition>
      <Seo
        title="Search"
        description="Search across completed projects, turn-key developments, floor plans, services and journal articles."
        path="/search"
        noIndex
      />

      <PageHero
        crumbs={[{ label: "Search" }]}
        eyebrow="Search"
        title="Find anything on this site."
        lead="Projects, properties, floor plans, services and journal articles — all searched together."
      >
        <form
          className="search-hero-form"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <Icon name="search" />
          <label className="sr-only" htmlFor="globalSearch">
            Search the site
          </label>
          <input
            id="globalSearch"
            type="search"
            name="q"
            placeholder="Try “structure”, “land”, “soil”"
            autoComplete="off"
            value={filters.q}
            onChange={(event) => set({ q: event.target.value })}
          />
          <Button variant="primary" type="submit">
            Search
          </Button>
        </form>

        <div className="search-suggestions">
          <span className="label">Try:</span>
          {SUGGESTIONS.map((term) => (
            <FilterChip key={term} onClick={() => set({ q: term })}>
              {term}
            </FilterChip>
          ))}
        </div>
      </PageHero>

      <Section flushTop style={{ paddingTop: 24 }}>
        <div className="chip-row mb-6" role="group" aria-label="Filter results by content type">
          <FilterChip
            active={!filters.kind}
            count={matches.length}
            onClick={() => set({ kind: "" })}
          >
            All results
          </FilterChip>
          {KINDS.map((kind) => (
            <FilterChip
              key={kind.id}
              active={filters.kind === kind.id}
              count={matches.filter((r) => r.kind === kind.id).length}
              onClick={() => set({ kind: filters.kind === kind.id ? "" : kind.id })}
            >
              {kind.label}
            </FilterChip>
          ))}
        </div>

        <div className="results-bar">
          <ResultsCount>
            {!filters.q ? (
              <>
                Showing <strong>{results.length}</strong> items — type above to narrow the results
              </>
            ) : results.length ? (
              <>
                <strong>{results.length}</strong> {results.length === 1 ? "result" : "results"} for
                “{filters.q}”
              </>
            ) : (
              `No results for “${filters.q}”`
            )}
          </ResultsCount>

          <div className="toolbar__group">
            <ToolbarSelect
              label="Sort results"
              value={filters.sort}
              onChange={(sort) => set({ sort })}
              options={SORTS}
            />
          </div>
        </div>

        <h2 className="sr-only">Search results</h2>

        {isPending ? (
          <SectionLoader />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : results.length === 0 ? (
          <EmptyState
            title="Nothing matched that search"
            message="Check the spelling, try a broader term, or browse our projects and services directly."
            action={{ label: "Clear search", onClick: reset }}
          />
        ) : (
          <Stagger
            className="result-list"
            stagger={0.04}
            style={{ opacity: isFetching ? 0.72 : 1 }}
          >
            {results.map((result) => (
              <ResultCard key={`${result.kind}-${result.id}`} result={result} term={filters.q} />
            ))}
          </Stagger>
        )}
      </Section>
    </PageTransition>
  );
}
