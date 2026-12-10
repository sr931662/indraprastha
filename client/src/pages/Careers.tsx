import { useMemo } from "react";
import { env } from "@/lib/env";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import { CtaBand, PageHero, SafeImage, Section, SectionHead } from "@/components/ui/Blocks";
import { ButtonLink } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Eyebrow } from "@/components/ui/Chips";
import { JobCard } from "@/components/cards";
import { EmptyState, ErrorState, ResultsCount, SectionLoader } from "@/components/ui/Feedback";
import {
  AppliedFilters,
  Toolbar,
  ToolbarGroup,
  ToolbarSearch,
  ToolbarSelect,
  type AppliedFilter,
} from "@/components/sections/Toolbar";
import { useDebounced, useFacets, useJobs, useUrlFilters } from "@/hooks";
import { imagePool } from "@/data/site";
import type { JobQuery } from "@/api/queries";

const DEFAULTS = { q: "", department: "", location: "", type: "" };

// TODO(practice): confirm these before they are shown with a real vacancy.
const BENEFITS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "trending",
    title: "Progression tied to responsibility",
    body: "Named ownership of work fronts and projects, reviewed twice a year against what you actually ran.",
  },
  {
    icon: "book",
    title: "Funded certification",
    body: "PMP, NEBOSH, RICS pathway, IGBC accreditation — fees and study leave covered.",
  },
  {
    icon: "helmet",
    title: "Site exposure by design",
    body: "Studio staff spend scheduled time on live sites. It is written into the role, not left to chance.",
  },
  {
    icon: "shield-check",
    title: "Health cover for family",
    body: "Comprehensive medical cover extending to spouse, children and dependent parents.",
  },
  {
    icon: "clock",
    title: "Predictable hours",
    body: "We plan resourcing against the programme. Sustained overtime is treated as a planning failure.",
  },
  {
    icon: "users",
    title: "Friday technical sessions",
    body: "Two hours every week where someone presents a detail, a failure or a new method to the whole practice.",
  },
];

const DEPARTMENTS = [
  "Architecture",
  "Engineering",
  "Construction",
  "Project Management",
  "Interior Design",
  "Restoration",
  "Business Development",
  "Operations",
];

export default function Careers() {
  const { value: filters, set, reset } = useUrlFilters(DEFAULTS);
  const debouncedQ = useDebounced(filters.q, 200);

  const query = useMemo<JobQuery>(
    () => ({
      q: debouncedQ || undefined,
      department: filters.department || undefined,
      location: filters.location || undefined,
      type: filters.type || undefined,
    }),
    [debouncedQ, filters.department, filters.location, filters.type],
  );

  const { data, isPending, isError, refetch } = useJobs(query);
  const jobs = data ?? [];

  const { data: allFacets } = useFacets();
  const facets = allFacets?.jobs;

  const applied: AppliedFilter[] = (
    [
      ["department", "Department"],
      ["location", "Location"],
      ["type", "Type"],
    ] as const
  )
    .filter(([key]) => filters[key])
    .map(([key, label]) => ({
      key,
      label,
      value: filters[key],
      onRemove: () => set({ [key]: "" }),
    }));

  return (
    <PageTransition>
      <Seo
        title="Careers"
        description="Open positions for architects, structural engineers, site engineers, project managers, interior designers and quantity surveyors."
        path="/careers"
      />

      <PageHero
        crumbs={[{ label: "Careers" }]}
        eyebrow="Careers"
        title="Build things that stay built."
        lead="Architects who visit site. Engineers who sit in design reviews. Site teams who were in the room when the detail was drawn. If that sounds like how it should work, we are probably hiring for you."
        media={
          <SafeImage
            src={imagePool.team1}
            alt="Design team reviewing drawings around a studio table"
            loading="eager"
          />
        }
      >
        <div className="hero__actions mt-8" style={{ marginBottom: 0 }}>
          <ButtonLink to="#openings" variant="primary" icon="arrow-right" external>
            See open positions
          </ButtonLink>
          <ButtonLink to="/about" variant="ghost">
            About the practice
          </ButtonLink>
        </div>
      </PageHero>

      {/* -------------------------------------------------------- culture -- */}
      <Section>
        <div className="intro-grid">
          <Reveal preset="left">
            <Eyebrow>Culture</Eyebrow>
            <h2>A practice where responsibility has a name on it</h2>
            <p className="lead">
              We restructured how project responsibility is assigned after losing two good engineers
              who could not see their path. Ownership is now attached to named people rather than to
              seniority — if you are running a work front, it is yours.
            </p>

            <div className="intro-points">
              {[
                {
                  icon: "users" as IconName,
                  title: "Small teams, real authority",
                  body: "Two to three people per project, with the authority to make the call rather than escalate it.",
                },
                {
                  icon: "drafting" as IconName,
                  title: "Studio and site, not one or the other",
                  body: "Everyone here spends time in both. It is how the drawings stay buildable.",
                },
                {
                  icon: "book" as IconName,
                  title: "Learning is scheduled, not hoped for",
                  body: "Friday technical sessions, funded certifications and a books-and-conferences budget per person.",
                },
              ].map((point) => (
                <div key={point.title} className="intro-point">
                  <span className="intro-point__icon">
                    <Icon name={point.icon} />
                  </span>
                  <div>
                    <h3>{point.title}</h3>
                    <p>{point.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal preset="right" className="culture-collage">
            {[imagePool.team2, imagePool.site1, imagePool.blueprint2, imagePool.tower2].map(
              (src, index) => (
                <div key={src}>
                  <SafeImage src={src} alt={`Life at Indraprastha ${index + 1}`} />
                </div>
              ),
            )}
          </Reveal>
        </div>
      </Section>

      {/* ------------------------------------------------------- benefits -- */}
      {env.showSamples ? (
        <Section tone="tint">
          <SectionHead
            eyebrow="Why work with us"
            title="What we actually offer"
            lead="Not perks. The things that make a technical career progress."
          />
          <Stagger className="grid grid-3">
            {BENEFITS.map((benefit) => (
              <Reveal key={benefit.title} className="benefit-card">
                <span className="benefit-card__icon">
                  <Icon name={benefit.icon} />
                </span>
                <h3>{benefit.title}</h3>
                <p>{benefit.body}</p>
              </Reveal>
            ))}
          </Stagger>
        </Section>
      ) : null}

      {/* ---------------------------------------------------- departments -- */}
      <Section>
        <SectionHead eyebrow="Teams" title="Departments" />
        <Stagger className="dept-grid" stagger={0.04}>
          {DEPARTMENTS.map((department) => {
            const count = facets?.departmentCounts[department] ?? 0;
            return (
              <Reveal key={department} className="dept-card">
                <h3>{department}</h3>
                <span className="count">
                  {count ? `${count} open role${count === 1 ? "" : "s"}` : "No open roles"}
                </span>
              </Reveal>
            );
          })}
        </Stagger>
      </Section>

      {/* -------------------------------------------------------- openings -- */}
      <Section tone="surface" id="openings">
        <SectionHead
          eyebrow="Open positions"
          title="Roles we are hiring for"
          lead="Every role below is live. If none fits, send us your portfolio anyway — we keep good ones on file."
        />

        <Toolbar>
          <ToolbarSearch
            id="jobSearch"
            label="Search roles"
            placeholder="Search roles…"
            value={filters.q}
            onChange={(q) => set({ q })}
          />
          <ToolbarGroup>
            <ToolbarSelect
              label="Department"
              value={filters.department}
              onChange={(department) => set({ department })}
              options={[
                { value: "", label: "All departments" },
                ...(facets?.departments ?? []).map((d) => ({ value: d, label: d })),
              ]}
            />
            <ToolbarSelect
              label="Location"
              value={filters.location}
              onChange={(location) => set({ location })}
              options={[
                { value: "", label: "All locations" },
                ...(facets?.locations ?? []).map((l) => ({ value: l, label: l })),
              ]}
            />
            <ToolbarSelect
              label="Employment type"
              value={filters.type}
              onChange={(type) => set({ type })}
              options={[
                { value: "", label: "All types" },
                ...(facets?.types ?? []).map((t) => ({ value: t, label: t })),
              ]}
            />
          </ToolbarGroup>
        </Toolbar>

        <div className="results-bar">
          <ResultsCount>
            {jobs.length ? (
              <>
                <strong>{jobs.length}</strong> open {jobs.length === 1 ? "position" : "positions"}
              </>
            ) : (
              "No positions match those filters"
            )}
          </ResultsCount>
          <AppliedFilters filters={applied} onClearAll={reset} />
        </div>

        {isPending ? (
          <SectionLoader />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No matching roles"
            message="Nothing open matches that combination right now. Clear the filters, or send your portfolio to careers@indraprastha.design and we will keep it on file."
            action={{ label: "Clear all filters", onClick: reset }}
          />
        ) : (
          <Stagger className="job-list">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </Stagger>
        )}
      </Section>

      <CtaBand
        eyebrow="No suitable role?"
        title="Send us your work anyway"
        body="We read every portfolio that arrives. If it is good and the timing is wrong, we will tell you when it changes."
        primary={{
          label: "careers@indraprastha.design",
          to: "mailto:careers@indraprastha.design",
          external: true,
        }}
        secondary={{ label: "Contact us", to: "/contact" }}
      />
    </PageTransition>
  );
}
