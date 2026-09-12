import { useParams } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Stagger } from "@/motion";
import {
  CtaBand,
  PageHero,
  ProcessTrack,
  SafeImage,
  Section,
  SectionHead,
} from "@/components/ui/Blocks";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Accordion } from "@/components/ui/Disclosure";
import { EmptyState, SectionLoader } from "@/components/ui/Feedback";
import { ProjectCard, ServiceCard } from "@/components/cards";
import { useProjects, useService, useServices } from "@/hooks";

export default function ServiceDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: service, isPending, isError } = useService(id);
  const { data: allServices } = useServices();
  const { data: allProjects } = useProjects();

  if (isPending) return <SectionLoader label="Loading service" />;

  if (isError || !service) {
    return (
      <PageTransition>
        <Seo title="Service not found" description="That service page could not be found." noIndex />
        <Section>
          <h1 className="sr-only">Not found</h1>
          <EmptyState
            level={2}
            title="Service not found"
            message="We could not find that service page."
          />
          <div className="text-center mt-8">
            <ButtonLink to="/services" variant="primary" icon="arrow-right">
              All services
            </ButtonLink>
          </div>
        </Section>
      </PageTransition>
    );
  }

  const others = (allServices ?? []).filter((s) => s.id !== service.id).slice(0, 3);
  const projects = (service.projects ?? [])
    .map((pid) => (allProjects ?? []).find((p) => p.id === pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <PageTransition>
      <Seo
        title={service.name}
        description={service.summary}
        path={`/services/${service.id}`}
        image={service.hero}
      />

      <PageHero
        crumbs={[{ label: "Services", to: "/services" }, { label: service.name }]}
        eyebrow={service.tagline}
        title={service.name}
        lead={service.summary}
        media={<SafeImage src={service.hero} alt={`${service.name} — Indraprastha`} loading="eager" />}
      >
        <div className="hero__actions mt-8" style={{ marginBottom: 0 }}>
          <ButtonLink
            to={`/contact?enquiry=${encodeURIComponent(service.name)}`}
            variant="primary"
            icon="arrow-right"
          >
            Enquire about {service.name}
          </ButtonLink>
        </div>
      </PageHero>

      <Section>
        <div className="detail-layout">
          <div className="detail-body">
            <h2 id="overview">Overview</h2>
            <p>{service.overview}</p>

            <h2 id="solve">What we solve</h2>
            <ul>
              {service.solves.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>

            <h2 id="deliverables">What you receive</h2>
            <ul>
              {service.deliverables.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <aside className="detail-aside">
            <div className="aside-card aside-card--glass">
              <h3>On this page</h3>
              <ul className="toc">
                {[
                  ["overview", "Overview"],
                  ["solve", "What we solve"],
                  ["deliverables", "Deliverables"],
                  ["process", "Our process"],
                  ["projects", "Selected projects"],
                  ["faq", "FAQ"],
                ].map(([anchor, label]) => (
                  <li key={anchor}>
                    <a href={`#${anchor}`}>{label}</a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="aside-card">
              <h3>Scope at a glance</h3>
              <ul className="aside-list">
                {service.points.map((point) => (
                  <li key={point}>
                    <span className="k">{point}</span>
                    <span className="v">
                      <Icon name="check" />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              className="aside-card"
              style={{ background: "var(--green-tint)", borderColor: "var(--green-line)" }}
            >
              <h3 style={{ color: "var(--green)" }}>Talk to a specialist</h3>
              <p className="small" style={{ marginBottom: 16 }}>
                Describe the problem rather than the scope — we will tell you what it needs.
              </p>
              <ButtonLink to="/contact" variant="primary" size="sm" block>
                Start a conversation
              </ButtonLink>
            </div>
          </aside>
        </div>
      </Section>

      <Section tone="tint" id="process">
        <SectionHead
          eyebrow="How it runs"
          title="Our process"
          lead="Every engagement follows this sequence. The depth changes with the scope; the order does not."
        />
        <ProcessTrack steps={service.process} />
      </Section>

      {projects.length ? (
        <Section id="projects">
          <SectionHead
            eyebrow="Proof"
            title="Selected projects"
            lead="Completed work where this service was central to the outcome."
            action={
              <ButtonLink
                to={`/projects?service=${encodeURIComponent(service.name)}`}
                variant="ghost"
                icon="arrow-right"
              >
                All {service.name} projects
              </ButtonLink>
            }
          />
          <Stagger className="project-grid">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </Stagger>
        </Section>
      ) : null}

      <Section tone="surface" narrow id="faq">
        <SectionHead eyebrow="Questions" title="Frequently asked" />
        <Accordion items={service.faqs} />
      </Section>

      <Section>
        <SectionHead
          eyebrow="Related"
          title="Other services"
          action={
            <ButtonLink to="/services" variant="ghost" icon="arrow-right">
              All services
            </ButtonLink>
          }
        />
        <Stagger className="service-grid">
          {others.map((item) => (
            <ServiceCard key={item.id} service={item} />
          ))}
        </Stagger>
      </Section>

      <CtaBand
        eyebrow="Next step"
        title="Bring us the problem"
        body="You do not need a finished brief. A site, a constraint or a question is enough to start."
        primary={{ label: "Discuss Your Project", to: "/contact" }}
        secondary={{ label: "See the work", to: "/projects" }}
      />
    </PageTransition>
  );
}
