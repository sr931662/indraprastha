import { Link, useParams } from "react-router-dom";
import { serviceScene } from "@/components/maquette/scenes";
import { Seo } from "@/components/layout/Seo";
import { Arrow } from "@/components/site/Arrow";
import { Enquire } from "@/components/site/Enquire";
import { Missing } from "@/components/site/Missing";
import { PageStage } from "@/components/site/PageStage";
import { ProjectTile } from "@/components/site/Tiles";
import { Accordion } from "@/components/ui/Disclosure";
import { SectionLoader } from "@/components/ui/Feedback";
import { pillars } from "@/data/company";
import { useProjects, useService, useServices } from "@/hooks";
import { breadcrumbLd, serviceLd } from "@/lib/structured-data";
import { PageTransition } from "@/motion";

export default function ServicePage() {
  const { id = "" } = useParams<{ id: string }>();
  const { data: service, isPending, isError } = useService(id);
  const { data: services } = useServices();
  const { data: projects } = useProjects({ service: service?.name, sort: "featured" });

  if (isPending) return <SectionLoader label="Loading service" />;
  if (isError || !service) {
    return <Missing what="service" back={{ to: "/expertise", label: "All services" }} />;
  }

  const related = (services ?? []).filter((item) => service.related.includes(item.id));
  const pillar = pillars.find((item) => item.id === service.pillar);

  return (
    <PageTransition>
      <Seo
        title={service.name}
        description={service.summary}
        path={`/expertise/${service.id}`}
        jsonLd={[
          serviceLd(service),
          breadcrumbLd([
            { label: "Expertise", to: "/expertise" },
            { label: service.name, to: `/expertise/${service.id}` },
          ]),
        ]}
      />
      <PageStage
        // Remounting per service would reload the model; the scene alone moves.
        scene={serviceScene(service.id)}
        crumbs={[{ label: "Expertise", to: "/expertise" }, { label: service.name }]}
        title={service.name}
        lead={service.summary}
      >
        <a href="#enquire" className="action action--solid">
          Discuss a project <Arrow />
        </a>
      </PageStage>

      <section className="band split" aria-labelledby="overview-title">
        <h2 id="overview-title">{service.tagline}</h2>
        <p className="prose prose--large">{service.overview}</p>
      </section>

      <section className="band offer" aria-labelledby="offer-title">
        <div>
          <h2 id="offer-title">What we offer</h2>
          <ul className="plain">
            {service.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Where it applies</h2>
          <ul className="plain">
            {service.solves.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2>What you receive</h2>
          <ul className="plain">
            {service.deliverables.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band band--stone split" aria-labelledby="method-title">
        <h2 id="method-title">How the work goes</h2>
        <ol className="steps">
          {service.process.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {projects?.length ? (
        <section className="band" aria-labelledby="projects-title">
          <header className="work__head">
            <h2 id="projects-title">Projects using this service</h2>
            <Link to={`/work?service=${encodeURIComponent(service.name)}`} className="action">
              See them all
            </Link>
          </header>
          <div className="tiles">
            {projects.slice(0, 3).map((project) => (
              <ProjectTile key={project.id} project={project} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="band split" aria-labelledby="questions-title">
        <h2 id="questions-title">Questions people ask</h2>
        <Accordion items={service.faqs} />
      </section>

      {related.length ? (
        <section className="band split" aria-labelledby="related-title">
          <h2 id="related-title">Often taken together</h2>
          <ul className="rows">
            {related.map((item) => (
              <li key={item.id}>
                <Link to={`/expertise/${item.id}`}>
                  <span className="rows__title">{item.name}</span>
                  <span className="rows__body">{item.tagline}</span>
                  <Arrow />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Enquire
        key={service.id}
        journey={
          service.pillar === "development" && service.id.startsWith("real")
            ? "property"
            : "services"
        }
        service={service.name}
        title={`Discuss ${pillar?.id === "development" ? "your land or property" : "your project"}.`}
        body="Tell us where it is and what stage it has reached. We will reply with the questions that matter next."
      />
    </PageTransition>
  );
}
