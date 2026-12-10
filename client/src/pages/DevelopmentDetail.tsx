import { useState } from "react";
import { useParams } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { Arrow } from "@/components/site/Arrow";
import { Enquire } from "@/components/site/Enquire";
import { Missing } from "@/components/site/Missing";
import { DevelopmentTile, SampleTag } from "@/components/site/Tiles";
import { Breadcrumbs, SafeImage } from "@/components/ui/Blocks";
import { Accordion } from "@/components/ui/Disclosure";
import { SectionLoader } from "@/components/ui/Feedback";
import { Lightbox } from "@/components/ui/Overlay";
import { useTurnkeyProject, useTurnkeyProjects } from "@/hooks";
import { DEVELOPMENT_GROUP } from "@/lib/constants";
import { breadcrumbLd } from "@/lib/structured-data";
import { PageTransition } from "@/motion";

/** One development. Every block depends on its data, and none is assumed. */
export default function DevelopmentDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: project, isPending, isError } = useTurnkeyProject(id);
  const { data: all } = useTurnkeyProjects({ sort: "status" });
  const [lightbox, setLightbox] = useState<number | null>(null);

  if (isPending) return <SectionLoader label="Loading development" />;
  if (isError || !project) {
    return <Missing what="development" back={{ to: "/developments", label: "All developments" }} />;
  }

  const group = DEVELOPMENT_GROUP[project.status];
  const selling = group.id !== "completed";
  const cover = project.cover || project.gallery[0] || "";
  const gallery = [...new Set(project.gallery)].filter((src) => src !== cover);
  const images = [cover, ...gallery]
    .filter(Boolean)
    .map((src, index) => ({ src, alt: `${project.name}, image ${index + 1}` }));
  const facts: [string, string][] = [
    ["Location", project.location],
    ["Property type", project.propertyType],
    ["Configurations", project.configurations.join(", ")],
    ["Areas", project.areaRange],
    ["Stage", project.stage],
    ["Possession", project.possession],
    ["Starting price", selling ? project.priceLabel : ""],
    [
      "Availability",
      selling && project.units ? `${project.unitsAvailable} of ${project.units} units` : "",
    ],
  ];
  const others = (all ?? [])
    .filter((p) => p.id !== project.id && DEVELOPMENT_GROUP[p.status].id !== "completed")
    .slice(0, 3);

  return (
    <PageTransition>
      <Seo
        title={`${project.name}, ${project.city}`}
        description={project.excerpt}
        path={`/developments/${project.id}`}
        image={cover || undefined}
        type="article"
        noIndex={project.sample}
        jsonLd={[
          breadcrumbLd([
            { label: "Developments", to: "/developments" },
            { label: project.name, to: `/developments/${project.id}` },
          ]),
        ]}
      />
      <article>
        <header className="case">
          <Breadcrumbs
            items={[{ label: "Developments", to: "/developments" }, { label: project.name }]}
          />
          <div className="case__tags">
            <span className="status-tag" data-status={group.id}>
              {group.label}
            </span>
            {project.sample ? <SampleTag /> : null}
          </div>
          <h1>{project.name}</h1>
          <p className="case__lead">{project.excerpt}</p>
          <div className="beat__actions">
            <a href="#enquire" className="action action--solid">
              {selling ? "Request a site visit" : "Ask about similar homes"} <Arrow />
            </a>
            {project.brochure ? (
              <a href={project.brochure} className="action" download>
                Download the brochure
              </a>
            ) : null}
          </div>
        </header>

        {cover ? (
          <button type="button" className="case__cover" onClick={() => setLightbox(0)}>
            <SafeImage
              src={cover}
              alt={`${project.name}, ${project.location}. Open the gallery`}
              loading="eager"
            />
          </button>
        ) : null}

        <div className="band case__body">
          <div>
            <dl className="case__facts">
              {facts
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              <div>
                <dt>RERA registration</dt>
                <dd>
                  {project.reraNumber ? (
                    project.reraUrl ? (
                      <a href={project.reraUrl} target="_blank" rel="noopener noreferrer">
                        {project.reraNumber}
                      </a>
                    ) : (
                      project.reraNumber
                    )
                  ) : (
                    "No registration number is published for this listing. Please ask us before making any payment."
                  )}
                </dd>
              </div>
            </dl>
          </div>
          <div className="case__text">
            <p className="prose prose--large">{project.overview}</p>
            {project.architecture ? (
              <section>
                <h2>Design</h2>
                <p className="prose">{project.architecture}</p>
              </section>
            ) : null}
            {project.masterplan ? (
              <section>
                <h2>Masterplan</h2>
                <img
                  src={project.masterplan}
                  alt={`Masterplan of ${project.name}`}
                  loading="lazy"
                />
              </section>
            ) : null}
            {project.floorPlans.length ? (
              <section>
                <h2>Floor plans</h2>
                <ul className="plain">
                  {project.floorPlans.map((plan) => (
                    <li key={plan.url}>
                      <a href={plan.url} target="_blank" rel="noopener noreferrer">
                        {plan.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {project.configTable.length ? (
              <section>
                <h2>Configurations</h2>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Configurations"
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Type</th>
                        <th scope="col">Area</th>
                        <th scope="col">Plot</th>
                        {selling ? <th scope="col">Price</th> : null}
                        <th scope="col">Availability</th>
                      </tr>
                    </thead>
                    <tbody>
                      {project.configTable.map((row) => (
                        <tr key={row.config}>
                          <th scope="row">{row.config}</th>
                          <td>{row.area}</td>
                          <td>{row.plot}</td>
                          {selling ? <td>{row.price}</td> : null}
                          <td>{row.availability}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
            {project.specifications.length ? (
              <section>
                <h2>Specifications</h2>
                <dl className="case__facts">
                  {project.specifications.map((row) => (
                    <div key={row.k}>
                      <dt>{row.k}</dt>
                      <dd>{row.v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
            {project.amenities.length ? (
              <section>
                <h2>Amenities</h2>
                <ul className="plain plain--columns">
                  {project.amenities.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ) : null}
            {project.locationAdvantages.length ? (
              <section>
                <h2>Nearby</h2>
                <dl className="case__facts">
                  {project.locationAdvantages.map((item) => (
                    <div key={item.name}>
                      <dt>{item.name}</dt>
                      <dd>{item.dist}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
            {project.progressItems.length ? (
              <section>
                <h2>Progress</h2>
                <ul className="progress">
                  {project.progressItems.map((item) => (
                    <li key={item.label}>
                      <label>
                        <span>{item.label}</span>
                        <span>{item.value}%</span>
                        <progress max={100} value={item.value} />
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </div>

        {gallery.length ? (
          <section className="band" aria-labelledby="gallery-title">
            <h2 id="gallery-title">Images</h2>
            {group.id === "upcoming" ? (
              <p className="prose">
                These show the design intent. Construction has not been completed.
              </p>
            ) : null}
            <div className="gallery">
              {gallery.map((src, index) => (
                <button key={src} type="button" onClick={() => setLightbox(index + 1)}>
                  <SafeImage src={src} alt={`Enlarge ${images[index + 1]!.alt}`} />
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {project.faqs.length ? (
          <section className="band split" aria-labelledby="faq-title">
            <h2 id="faq-title">Questions buyers ask</h2>
            <Accordion items={project.faqs} />
          </section>
        ) : null}
      </article>

      {others.length ? (
        <section className="band" aria-labelledby="others-title">
          <h2 id="others-title">Other developments</h2>
          <div className="tiles">
            {others.map((item) => (
              <DevelopmentTile key={item.id} project={item} />
            ))}
          </div>
        </section>
      ) : null}

      <Enquire
        key={project.id}
        journey="property"
        fixed
        project={project.name}
        configurations={project.configurations}
        siteVisit={selling}
        title={selling ? `Visit ${project.name}.` : "Find something like it."}
        body="Leave your details and the best time to call. We will confirm what is available before you travel."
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
