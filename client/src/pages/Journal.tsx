import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import { PageHero, SafeImage, Section } from "@/components/ui/Blocks";
import { BlogCard } from "@/components/cards";
import { Badge, FilterChip } from "@/components/ui/Chips";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, ResultsCount, SectionLoader } from "@/components/ui/Feedback";
import { Toolbar, ToolbarGroup, ToolbarSearch, ToolbarSelect } from "@/components/sections/Toolbar";
import { useBlogPosts, useDebounced, useFacets, useUrlFilters } from "@/hooks";
import { formatDate, initials } from "@/lib/format";
import type { BlogQuery } from "@/api/queries";

const DEFAULTS = { q: "", category: "", sort: "newest" };

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "shortest", label: "Quickest read" },
];

export default function Journal() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  const debouncedQ = useDebounced(filters.q, 200);

  const query = useMemo<BlogQuery>(
    () => ({
      q: debouncedQ || undefined,
      category: filters.category || undefined,
      sort: filters.sort as BlogQuery["sort"],
    }),
    [debouncedQ, filters.category, filters.sort],
  );

  const { data, isPending, isError, refetch, isFetching } = useBlogPosts(query);
  const posts = data ?? [];

  const { data: allFacets } = useFacets();
  const facets = allFacets?.blog;

  /* The API nominates the featured article; we read it from the loaded list. */
  const { data: allPosts } = useBlogPosts();
  const featured = useMemo(
    () => (allPosts ?? []).find((p) => p.id === facets?.featuredId) ?? (allPosts ?? [])[0],
    [allPosts, facets],
  );

  return (
    <PageTransition>
      <Seo
        title="Journal"
        description="Technical writing on architecture, civil engineering, construction, real estate and sustainability from the Indraprastha studio and site teams."
        path="/journal"
      />

      <PageHero
        crumbs={[{ label: "Journal" }]}
        eyebrow="Journal"
        title="Notes from the studio and the site."
        lead="Technical writing for clients who want to understand the decisions being made on their behalf — how a column grid sets a budget, how to read a soil report, what to check before buying an unfinished home."
      />

      {/* ------------------------------------------------ featured article */}
      {featured ? (
        <section className="section section--flush-top" style={{ paddingTop: 20 }}>
          <div className="container">
            <Reveal className="featured-post">
              <Link
                to={`/journal/${featured.id}`}
                className="featured-post__media"
                tabIndex={-1}
                aria-hidden="true"
              >
                <SafeImage src={featured.cover} alt={featured.title} loading="eager" />
              </Link>

              <div className="featured-post__body">
                <div className="flex items-center gap-3 flex-wrap">
                  <Badge>Featured</Badge>
                  <span className="tag">{featured.category}</span>
                </div>
                <h2>
                  <Link to={`/journal/${featured.id}`}>{featured.title}</Link>
                </h2>
                <p className="lead">{featured.excerpt}</p>
                <div className="blog-card__meta mt-6">
                  <span className="article-author">
                    <span className="article-author__avatar">{initials(featured.author)}</span>
                    {featured.author}
                  </span>
                  <span className="dot" />
                  <span>{formatDate(featured.date)}</span>
                  <span className="dot" />
                  <span>{featured.readTime} min read</span>
                </div>
                <ButtonLink
                  to={`/journal/${featured.id}`}
                  variant="primary"
                  icon="arrow-right"
                  className="mt-8"
                >
                  Read article
                </ButtonLink>
              </div>
            </Reveal>
          </div>
        </section>
      ) : null}

      <Section flushTop className="pt-0">
        <Toolbar>
          <ToolbarSearch
            id="blogSearch"
            label="Search the journal"
            placeholder="Search articles…"
            value={filters.q}
            onChange={(q) => set({ q })}
          />
          <ToolbarGroup>
            <ToolbarSelect
              label="Sort by"
              value={filters.sort}
              onChange={(sort) => set({ sort })}
              options={SORTS}
            />
          </ToolbarGroup>
        </Toolbar>

        <div className="chip-row mt-6" role="group" aria-label="Filter by category">
          <FilterChip
            active={!filters.category}
            count={facets?.total ?? 0}
            onClick={() => set({ category: "" })}
          >
            All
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

        <div className="results-bar">
          <ResultsCount>
            {posts.length ? (
              <>
                Showing <strong>{posts.length}</strong> of {facets?.total ?? posts.length} articles
              </>
            ) : (
              "No articles match your search"
            )}
          </ResultsCount>
        </div>

        {isPending ? (
          <SectionLoader />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : posts.length === 0 ? (
          <EmptyState
            title="Nothing found"
            message="No article matches that search or category. Try a broader term."
            action={{ label: "Clear filters", onClick: reset }}
          />
        ) : (
          <Stagger className="blog-grid" style={{ opacity: isFetching ? 0.72 : 1 }}>
            {posts.map((post) => (
              <BlogCard key={post.id} post={post} />
            ))}
          </Stagger>
        )}
      </Section>
    </PageTransition>
  );
}
