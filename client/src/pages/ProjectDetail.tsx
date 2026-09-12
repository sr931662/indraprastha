import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import { Breadcrumbs, CtaBand, Figure, SafeImage, Section, SectionHead } from "@/components/ui/Blocks";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Chips";
import { EmptyState, SectionLoader } from "@/components/ui/Feedback";
import { Lightbox, type LightboxImage } from "@/components/ui/Overlay";
import { ProjectCard } from "@/components/cards";
import { useProject, useProjects, useServices } from "@/hooks";
import { motion } from "framer-motion";

const SECTIONS = [
  { id: "overview", title: "Overview", key: "overview" },
  { id: "challenge", title: "The challenge", key: "challenge" },
  { id: "approach", title: "Our approach", key: "approach" },
  { id: "architecture", title: "Architecture", key: "architecture" },
  { id: "engineering", title: "Engineering", key: "engineering" },
  { id: "execution", title: "Execution", key: "execution" },
] as const;

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: project, isPending, isError } = useProject(id);
  const { data: allProjects } = useProjects();
  const { data: services } = useServices();
  const [lightbox, setLightbox] = useState<number | null>(null);

  const related = useMemo(() => {
    if (!project || !allProjects) return [];
    const matches = allProjects.filter(
      (p) => p.id !== project.id && (p.type === project.type || p.city === project.city),
    );
    const filler = allProjects.filter((p) => p.id !== project.id && !matches.includes(p));
    return [...matches, ...filler].slice(0, 3);
  }, [project, allProjects]);

  const neighbours = useMemo(() => {
    if (!project || !allProjects?.length) return null;
    const index = allProjects.findIndex((p) => p.id === project.id);
    if (index === -1) return null;
    return {
      prev: allProjects[(index - 1 + allProjects.length) % allProjects.length]!,
      next: allProjects[(index + 1) % allProjects.length]!,
    };
  }, [project, allProjects]);

  if (isPending) return <SectionLoader label="Loading project" />;

  if (isError || !project) {
    return (
      <PageTransition>
        <Seo title="Project not found" description="That case study could not be found." noIndex />
        <Section>
          <h1 className="sr-only">Not found</h1>
          <EmptyState
            level={2}
            title="Project not found"
            message="We could not find that case study. It may have been renamed or removed."
          />
          <div className="text-center mt-8">
            <ButtonLink to="/projects" variant="primary" icon="arrow-right">
              Back to completed projects
            </ButtonLink>
          </div>
        </Section>
      </PageTransition>
    );
  }

  const gallery: LightboxImage[] = project.gallery.map((src, i) => ({
    src,
    alt: `${project.name} — view ${i + 1}`,
  }));

  const galleryMods = ["gallery-item--wide", "", "", "gallery-item--tall", "", "gallery-item--wide"];

  return (
    <PageTransition>
      <Seo
        title={project.name}
        description={project.excerpt}
        path={`/projects/${project.id}`}
        image={project.cover}
        type="article"
      />

      {/* --------------------------------------------------------- hero -- */}
      <section className="detail-hero">
        <div className="container container--wide">
          <Breadcrumbs
            items={[{ label: "Completed Projects", to: "/projects" }, { label: project.name }]}
          />

          <motion.div
            className="detail-hero__media"
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <SafeImage
              src={project.cover}
              alt={`${project.name} — completed project in ${project.city}`}
              loading="eager"
            />
            <div className="detail-hero__overlay">
              <div className="detail-hero__tags">
                <Badge tone="glass">{project.type}</Badge>
                <Badge tone="glass">Completed {project.year}</Badge>
                <Badge tone="glass">{project.area}</Badge>
              </div>
              <h1>{project.name}</h1>
              <p className="detail-hero__loc">
                <Icon name="map-pin" />
                {project.location}
              </p>
            </div>
          </motion.div>

          <dl className="meta-strip">
            {[
              ["Location", project.location],
              ["Project type", project.type],
              ["Completion", String(project.year)],
              ["Built area", project.area],
              ["Duration", project.duration],
              ["Client", project.client],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* --------------------------------------------------------- body -- */}
      <Section>
        <div className="detail-layout">
          <div className="detail-body">
            {SECTIONS.map((section, index) => (
              <div key={section.id}>
                <h2 id={section.id}>{section.title}</h2>
                <p>{project[section.key]}</p>

                {index === 1 && project.quote ? (
                  <blockquote className="pull-quote">
                    <Icon name="quote" />
                    <span>{project.quote.text}</span>
                    <cite>{project.quote.cite}</cite>
                  </blockquote>
                ) : null}

                {index === 2 && project.gallery[1] ? (
                  <Figure
                    src={project.gallery[1]}
                    alt={`${project.name} — interior view`}
                    caption={`${project.name} — ${project.location}`}
                  />
                ) : null}

                {index === 4 && project.gallery[2] ? (
                  <Figure
                    src={project.gallery[2]}
                    alt={`${project.name} — detail view`}
                    caption="Construction and material detail"
                  />
                ) : null}
              </div>
            ))}
          </div>

          <aside className="detail-aside">
            <div className="aside-card aside-card--glass">
              <h3>On this page</h3>
              <ul className="toc">
                {SECTIONS.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{section.title}</a>
                  </li>
                ))}
                <li>
                  <a href="#highlights">Project highlights</a>
                </li>
                <li>
                  <a href="#gallery">Gallery</a>
                </li>
              </ul>
            </div>

            <div className="aside-card">
              <h3>Project facts</h3>
              <ul className="aside-list">
                {[
                  ["Client", project.client],
                  ["Location", project.location],
                  ["Type", project.type],
                  ["Area", project.area],
                  ["Duration", project.duration],
                  ["Completed", String(project.year)],
                ].map(([k, v]) => (
                  <li key={k}>
                    <span className="k">{k}</span>
                    <span className="v">{v}</span>
                  </li>
                ))}
              </ul>

              <h3 className="mt-8">Services provided</h3>
              <div className="chip-row">
                {project.servicesUsed.map((name) => {
                  const service = services?.find((s) => s.name === name);
                  return service ? (
                    <Link key={name} className="tag" to={`/services/${service.id}`}>
                      {name}
                    </Link>
                  ) : (
                    <span key={name} className="tag">
                      {name}
                    </span>
                  );
                })}
              </div>
            </div>

            <div
              className="aside-card"
              style={{ background: "var(--green-tint)", borderColor: "var(--green-line)" }}
            >
              <h3 style={{ color: "var(--green)" }}>Planning something similar?</h3>
              <p className="small" style={{ marginBottom: 16 }}>
                We will tell you honestly whether your brief, site and budget fit together.
              </p>
              <ButtonLink to="/contact" variant="primary" size="sm" block icon="arrow-right">
                Start Your Project
              </ButtonLink>
            </div>
          </aside>
        </div>
      </Section>

      {/* --------------------------------------------------- highlights -- */}
      <Section tone="tint" id="highlights">
        <SectionHead eyebrow="Measured outcome" title="Project highlights" />
        <Stagger className="highlight-grid">
          {project.highlights.map((highlight) => (
            <Reveal key={highlight.label} className="highlight">
              <div className="highlight__value">{highlight.value}</div>
              <div className="highlight__label">{highlight.label}</div>
            </Reveal>
          ))}
        </Stagger>
      </Section>

      {/* ------------------------------------------------------ gallery -- */}
      <Section id="gallery">
        <SectionHead
          eyebrow="Gallery"
          title="The finished building"
          action={<p className="small">Click any image to enlarge</p>}
        />
        <Stagger className="gallery-grid">
          {project.gallery.map((src, index) => (
            <motion.button
              key={src}
              type="button"
              className={`gallery-item ${galleryMods[index] ?? ""}`}
              onClick={() => setLightbox(index)}
              aria-label={`Enlarge image ${index + 1}`}
              whileHover={{ scale: 1.01 }}
              transition={{ duration: 0.24 }}
            >
              <SafeImage src={src} alt={`${project.name} — view ${index + 1}`} />
            </motion.button>
          ))}
        </Stagger>
      </Section>

      {/* ------------------------------------------------------ related -- */}
      <Section className="related-strip">
        <SectionHead
          eyebrow="Keep exploring"
          title="Related projects"
          action={
            <ButtonLink to="/projects" variant="ghost" icon="arrow-right">
              All projects
            </ButtonLink>
          }
        />
        <Stagger className="project-grid">
          {related.map((item) => (
            <ProjectCard key={item.id} project={item} />
          ))}
        </Stagger>

        {neighbours ? (
          <div className="next-prev">
            <Link to={`/projects/${neighbours.prev.id}`}>
              <span className="dir">Previous project</span>
              <span className="name">{neighbours.prev.name}</span>
            </Link>
            <Link to={`/projects/${neighbours.next.id}`}>
              <span className="dir">Next project</span>
              <span className="name">{neighbours.next.name}</span>
            </Link>
          </div>
        ) : null}
      </Section>

      <CtaBand
        eyebrow="Next steps"
        title="Start your project"
        body="Every case study on this site began with a first conversation that cost nothing. Tell us what you are trying to build."
        primary={{ label: "Start Your Project", to: "/contact" }}
        secondary={{ label: "See our services", to: "/services" }}
      />

      <Lightbox
        images={gallery}
        index={lightbox}
        onClose={() => setLightbox(null)}
        onIndexChange={setLightbox}
      />
    </PageTransition>
  );
}
