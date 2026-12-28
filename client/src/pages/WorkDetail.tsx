import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { Enquire } from "@/components/site/Enquire";
import { ModelViewer } from "@/components/site/ModelViewer";
import { Missing } from "@/components/site/Missing";
import { ProjectStatusTag, ProjectTile, SampleTag } from "@/components/site/Tiles";
import { Breadcrumbs, SafeImage } from "@/components/ui/Blocks";
import { SectionLoader } from "@/components/ui/Feedback";
import { Lightbox } from "@/components/ui/Overlay";
import { useProject, useProjects, useServices } from "@/hooks";
import { PROJECT_STATUS } from "@/lib/constants";
import { breadcrumbLd } from "@/lib/structured-data";
import { PageTransition, Reveal } from "@/motion";
import type { CompletedProject } from "@/types";

/**
 * One project, presented as a portfolio piece.
 *
 * Everything here comes from the public API, which has already removed what is
 * not approved for publication — a client's name, an exact address, a gallery
 * awaiting the owner's consent. This page adds no rules of its own: it shows
 * what arrived and leaves out every section that has nothing to say. There are
 * no placeholders, because "Client: —" tells a visitor something too.
 */
export default function WorkDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: project, isPending, isError } = useProject(id);
  const { data: all } = useProjects();
  const { data: services } = useServices();
  const [lightbox, setLightbox] = useState<number | null>(null);

  if (isPending) return <SectionLoader label="Loading project" />;
  if (isError || !project) {
    return <Missing what="project" back={{ to: "/work", label: "All work" }} />;
  }

  const built = project.status === "completed";
  const unbuilt = Boolean(project.status) && !built;
  const gallery = [...new Set(project.gallery)].filter((src) => src && src !== project.cover);
  const images = [project.cover, ...gallery].filter(Boolean).map((src, index) => ({
    src,
    alt: `${project.name}, ${unbuilt ? "image" : "photograph"} ${index + 1}`,
  }));
  const openImage = (src: string) =>
    setLightbox(
      Math.max(
        0,
        images.findIndex((i) => i.src === src),
      ),
    );

  const sectors = project.sectors.filter((s) => s !== project.type);
  const place = [project.location, project.city].filter(Boolean).join(", ");
  const stats = factsFor(project, sectors, place);
  const projectServices = (services ?? []).filter((s) => project.servicesUsed.includes(s.name));

  const philosophy = [
    { key: "architecture", title: "Architecture & philosophy", text: project.architecture },
    { key: "approach", title: "Approach", text: project.approach },
    { key: "challenge", title: "The design challenge", text: project.challenge },
  ].filter((c) => c.text);
  const delivery = [
    { key: "scope", title: "Our scope", text: project.scope },
    { key: "execution", title: "Execution", text: project.execution },
    { key: "engineering", title: "Engineering", text: project.engineering },
  ].filter((c) => c.text);
  const highlights = project.publicHighlights ?? [];
  const hasResults = Boolean(project.results) || project.highlights.length > 0;

  const related = (all ?? [])
    .filter((p) => p.id !== project.id)
    .sort((a, b) => Number(b.type === project.type) - Number(a.type === project.type))
    .slice(0, 3);

  const eyebrow = [project.type, sectors[0], project.city].filter(Boolean).join("  ·  ");

  return (
    <PageTransition>
      <Seo
        title={project.name}
        description={project.excerpt}
        path={`/work/${project.id}`}
        image={project.cover || undefined}
        type="article"
        noIndex={project.sample}
        jsonLd={[
          breadcrumbLd([
            { label: "Our work", to: "/work" },
            { label: project.name, to: `/work/${project.id}` },
          ]),
        ]}
      />

      <article className="pj">
        {/* 1–2. Hero and introduction */}
        <header className={`pj-hero${project.cover ? "" : " pj-hero--plain"}`}>
          {project.cover ? (
            <button
              type="button"
              className="pj-hero__media"
              onClick={() => setLightbox(0)}
              aria-label={`Open the images of ${project.name}`}
            >
              <SafeImage src={project.cover} alt="" loading="eager" />
            </button>
          ) : null}
          <div className="pj-hero__content">
            <Breadcrumbs items={[{ label: "Our work", to: "/work" }, { label: project.name }]} />
            {eyebrow ? <p className="pj-eyebrow">{eyebrow}</p> : null}
            <h1 className="pj-hero__title">{project.name}</h1>
            {project.excerpt ? <p className="pj-hero__lead">{project.excerpt}</p> : null}
            {project.status || project.sample ? (
              <div className="pj-hero__tags">
                {project.status ? (
                  <ProjectStatusTag status={project.status} year={project.year} />
                ) : null}
                {project.sample ? <SampleTag /> : null}
              </div>
            ) : null}
            {project.model ? (
              <a className="pj-hero__explore" href="#pj-model">
                Explore in 3D <span aria-hidden="true">↓</span>
              </a>
            ) : null}
          </div>
        </header>

        {unbuilt && project.cover ? (
          <p className="pj-caveat">
            Images show the design intent. This project is{" "}
            {PROJECT_STATUS[project.status!].toLowerCase()}, not complete.
          </p>
        ) : null}

        {/* 3. Compact statistics */}
        {stats.length ? (
          <section className="pj-stats" aria-label="Project facts">
            <dl>
              {stats.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {project.mapUrl ? (
              <a
                className="pj-link"
                href={project.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                View location on map
              </a>
            ) : null}
          </section>
        ) : null}

        {/* 4. Overview */}
        {project.overview || project.brief ? (
          <section className="pj-band pj-split" aria-labelledby="pj-overview">
            <h2 id="pj-overview" className="pj-kicker">
              Overview
            </h2>
            <div>
              {project.overview ? <p className="pj-lede">{project.overview}</p> : null}
              {project.brief ? (
                <div className="pj-brief">
                  <h3>The brief</h3>
                  <p className="prose">{project.brief}</p>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 5. Philosophy and approach */}
        {philosophy.length ? (
          <section className="pj-band pj-band--stone" aria-labelledby="pj-philosophy">
            <h2 id="pj-philosophy" className="pj-title">
              Design thinking
            </h2>
            <div className="pj-chapters">
              {philosophy.map((chapter, index) => (
                <Reveal key={chapter.key} preset="fade">
                  <section className="pj-chapter">
                    <span className="pj-chapter__no">{String(index + 1).padStart(2, "0")}</span>
                    <h3>{chapter.title}</h3>
                    <p className="prose">{chapter.text}</p>
                  </section>
                </Reveal>
              ))}
            </div>
          </section>
        ) : null}

        {/* Interactive model — only when the client approved showing it. */}
        {project.model ? (
          <section className="pj-band pj-model-band" id="pj-model" aria-labelledby="pj-model-title">
            <div className="pj-model__head">
              <h2 id="pj-model-title" className="pj-title">
                Explore the model
              </h2>
              <p className="pj-model__note">
                A presentation model of the exterior. Turn it to see the building from every side.
              </p>
            </div>
            <ModelViewer
              src={project.model}
              poster={project.modelPoster ?? project.cover}
              title={project.name}
            />
          </section>
        ) : null}

        {/* 6. Highlights */}
        {highlights.length ? (
          <section className="pj-band pj-split" aria-labelledby="pj-highlights">
            <h2 id="pj-highlights" className="pj-kicker">
              Highlights
            </h2>
            <ol className="pj-highlights">
              {highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </section>
        ) : null}

        {/* 7. Gallery */}
        {gallery.length || project.video ? (
          <section className="pj-band pj-gallery-band" aria-labelledby="pj-gallery">
            <div className="pj-gallery__head">
              <h2 id="pj-gallery" className="pj-title">
                {unbuilt ? "Images" : "Gallery"}
              </h2>
              {project.video ? (
                <a
                  className="pj-link pj-link--film"
                  href={project.video}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Watch the walkthrough
                </a>
              ) : null}
            </div>
            {gallery.length ? (
              <div className="pj-gallery" data-count={Math.min(gallery.length, 5)}>
                {gallery.map((src, index) => (
                  <Reveal key={src} preset="fade">
                    <button
                      type="button"
                      className="pj-gallery__item"
                      onClick={() => openImage(src)}
                    >
                      <SafeImage src={src} alt={`Enlarge ${project.name}, image ${index + 2}`} />
                    </button>
                  </Reveal>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 8. Execution and scope */}
        {delivery.length || projectServices.length ? (
          <section className="pj-band pj-split" aria-labelledby="pj-delivery">
            <h2 id="pj-delivery" className="pj-kicker">
              Delivery
            </h2>
            <div className="pj-delivery">
              {delivery.map((part) => (
                <div key={part.key}>
                  <h3>{part.title}</h3>
                  <p className="prose">{part.text}</p>
                </div>
              ))}
              {projectServices.length ? (
                <div>
                  <h3>Services on this project</h3>
                  <ul className="pj-services">
                    {projectServices.map((service) => (
                      <li key={service.id}>
                        <Link to={`/expertise/${service.id}`}>{service.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 9. Results */}
        {hasResults ? (
          <section className="pj-band pj-band--ink" aria-labelledby="pj-results">
            <h2 id="pj-results" className="pj-title">
              Results
            </h2>
            <div className="pj-results">
              {project.results ? <p className="pj-results__text">{project.results}</p> : null}
              {project.highlights.length ? (
                <dl className="pj-figures">
                  {project.highlights.map((item) => (
                    <div key={item.label}>
                      <dd>{item.value}</dd>
                      <dt>{item.label}</dt>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 10. Testimonial */}
        {project.quote?.text ? (
          <section className="pj-band pj-quote" aria-label="Client testimonial">
            <figure>
              <blockquote>
                <p>{project.quote.text}</p>
              </blockquote>
              {project.quote.cite ? <figcaption>{project.quote.cite}</figcaption> : null}
            </figure>
          </section>
        ) : null}

        {project.documents.length ? (
          <section className="pj-band pj-split" aria-labelledby="pj-documents">
            <h2 id="pj-documents" className="pj-kicker">
              Downloads
            </h2>
            <ul className="pj-documents">
              {project.documents.map((doc) => (
                <li key={doc.url}>
                  <a href={doc.url} target="_blank" rel="noopener noreferrer">
                    {doc.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>

      {/* 11. Related projects */}
      {related.length ? (
        <section className="band" aria-labelledby="related-title">
          <h2 id="related-title">More work</h2>
          <div className="tiles">
            {related.map((item) => (
              <ProjectTile key={item.id} project={item} />
            ))}
          </div>
        </section>
      ) : null}

      <Enquire
        title="Discuss a similar project."
        body="Tell us your site and your brief, and which parts of this one caught your eye."
      />
      <Lightbox
        images={images}
        index={lightbox}
        onClose={() => setLightbox(null)}
        onIndexChange={setLightbox}
      />
    </PageTransition>
  );
}

/** The compact facts row: only what the server disclosed, never a placeholder. */
function factsFor(project: CompletedProject, sectors: string[], place: string): [string, string][] {
  const rows: [string, string | undefined][] = [
    ["Location", place],
    ["Type", project.type],
    ["Sector", sectors.join(", ")],
    [
      project.status === "completed" ? "Completed" : "Year",
      project.year ? String(project.year) : "",
    ],
    ["Area", project.area],
    ["Duration", project.duration],
    ["Status", project.status ? PROJECT_STATUS[project.status] : ""],
    ["Client", project.client],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}
