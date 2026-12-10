import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { Enquire } from "@/components/site/Enquire";
import { Missing } from "@/components/site/Missing";
import { ProjectStatusTag, ProjectTile, SampleTag } from "@/components/site/Tiles";
import { Breadcrumbs, SafeImage } from "@/components/ui/Blocks";
import { SectionLoader } from "@/components/ui/Feedback";
import { Lightbox } from "@/components/ui/Overlay";
import { useProject, useProjects, useServices } from "@/hooks";
import { breadcrumbLd } from "@/lib/structured-data";
import { PageTransition, Reveal } from "@/motion";

const CHAPTERS = [
  { key: "challenge", title: "The problem" },
  { key: "approach", title: "The approach" },
  { key: "architecture", title: "Architecture" },
  { key: "engineering", title: "Engineering" },
  { key: "execution", title: "Execution" },
] as const;

/**
 * One case study. The template serves every project: whatever a record does not
 * have is left out, so a new project needs data and never a new page.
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
  const gallery = [...new Set(project.gallery)].filter((src) => src !== project.cover);
  const images = [project.cover, ...gallery].filter(Boolean).map((src, index) => ({
    src,
    alt: `${project.name}, ${built ? "photograph" : "image"} ${index + 1}`,
  }));
  const facts: [string, string][] = [
    ["Location", project.location || project.city],
    ["Category", project.type],
    ["Our scope", project.scope || project.servicesUsed.join(", ")],
    [built ? "Completed" : "Year", project.year ? String(project.year) : ""],
    ["Area", project.area],
    ["Duration", project.duration],
    ["Client", project.client],
  ];
  const related = (all ?? [])
    .filter((p) => p.id !== project.id)
    .sort((a, b) => Number(b.type === project.type) - Number(a.type === project.type))
    .slice(0, 3);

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

      <article>
        <header className="case">
          <Breadcrumbs items={[{ label: "Our work", to: "/work" }, { label: project.name }]} />
          <div className="case__tags">
            <ProjectStatusTag status={project.status} year={project.year} />
            {project.sample ? <SampleTag /> : null}
          </div>
          <h1>{project.name}</h1>
          <p className="case__lead">{project.excerpt}</p>
        </header>

        {project.cover ? (
          <button type="button" className="case__cover" onClick={() => setLightbox(0)}>
            <SafeImage
              src={project.cover}
              alt={`${project.name}, ${project.city}. Open the gallery`}
              loading="eager"
            />
          </button>
        ) : null}
        {built ? null : (
          <p className="case__caveat">
            Images show the design intent. This project is not complete.
          </p>
        )}

        <div className="band case__body">
          <dl className="case__facts">
            {facts
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          <div className="case__text">
            <p className="prose prose--large">{project.overview}</p>
            {CHAPTERS.filter((chapter) => project[chapter.key]).map((chapter) => (
              <section key={chapter.key}>
                <h2>{chapter.title}</h2>
                <p className="prose">{project[chapter.key]}</p>
              </section>
            ))}
            {project.documents.length ? (
              <section>
                <h2>Documents</h2>
                <ul className="plain">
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
          </div>
        </div>

        {project.highlights.length ? (
          <section className="band band--stone" aria-labelledby="figures-title">
            <h2 id="figures-title">In figures</h2>
            <dl className="facts facts--wide">
              {project.highlights.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {gallery.length ? (
          <section className="band" aria-labelledby="gallery-title">
            <h2 id="gallery-title">{built ? "Photographs" : "Images"}</h2>
            <div className="gallery">
              {gallery.map((src, index) => (
                <Reveal key={src} preset="fade">
                  <button type="button" onClick={() => setLightbox(index + 1)}>
                    <SafeImage src={src} alt={`Enlarge ${images[index + 1]!.alt}`} />
                  </button>
                </Reveal>
              ))}
            </div>
            {project.video ? (
              <a href={project.video} className="action" target="_blank" rel="noopener noreferrer">
                Watch the film
              </a>
            ) : null}
          </section>
        ) : null}
      </article>

      <section className="band split" aria-labelledby="services-title">
        <h2 id="services-title">Services on this project</h2>
        <ul className="rows">
          {(services ?? [])
            .filter((service) => project.servicesUsed.includes(service.name))
            .map((service) => (
              <li key={service.id}>
                <Link to={`/expertise/${service.id}`}>
                  <span className="rows__title">{service.name}</span>
                  <span className="rows__body">{service.tagline}</span>
                </Link>
              </li>
            ))}
        </ul>
      </section>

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
