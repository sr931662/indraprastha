import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MaquetteStage } from "@/components/maquette/MaquetteStage";
import { DISTRICT, DISTRICT_FOCUS, SEGMENT_SCENES } from "@/components/maquette/scenes";
import { Seo } from "@/components/layout/Seo";
import { Arrow } from "@/components/site/Arrow";
import { Credentials } from "@/components/site/Credentials";
import { Enquire } from "@/components/site/Enquire";
import { Missing } from "@/components/site/Missing";
import { PageStage } from "@/components/site/PageStage";
import { ProjectTile } from "@/components/site/Tiles";
import { Breadcrumbs } from "@/components/ui/Blocks";
import { segments } from "@/data/company";
import { useProjects, useServices } from "@/hooks";
import { breadcrumbLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

const ON_BOARD = {
  individual: DISTRICT_FOCUS.homes,
  commercial: DISTRICT_FOCUS.tower,
  institutional: DISTRICT_FOCUS.campus,
} as const;

export default function WhoWeServe() {
  const [active, setActive] = useState<keyof typeof ON_BOARD | null>(null);
  return (
    <PageTransition>
      <Seo
        {...seo("/who-we-serve")}
        jsonLd={[breadcrumbLd([{ label: "Who we serve", to: "/who-we-serve" }])]}
      />
      <MaquetteStage scene={active ? ON_BOARD[active] : DISTRICT} size="page" priority>
        <div className="beat beat--page">
          <div className="beat__text">
            <Breadcrumbs items={[{ label: "Who we serve" }]} />
            <h1>Three kinds of client, three kinds of conversation.</h1>
            <ul className="links links--large" onPointerLeave={() => setActive(null)}>
              {segments.map((segment) => (
                <li key={segment.id}>
                  <Link
                    to={`/who-we-serve/${segment.id}`}
                    onPointerEnter={(event) =>
                      event.pointerType === "mouse" && setActive(segment.id)
                    }
                    onFocus={() => setActive(segment.id)}
                  >
                    <span>{segment.name}</span>
                    <span className="links__note">{segment.lead}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </MaquetteStage>
      <Enquire
        title="Not sure where you fit?"
        body="Choose whichever is closest. The right person will read it."
      />
    </PageTransition>
  );
}

export function Segment() {
  const { id } = useParams<{ id: string }>();
  const segment = segments.find((item) => item.id === id);
  const { data: services } = useServices();
  const { data: projects } = useProjects({ sort: "featured" });

  if (!segment) {
    return <Missing what="page" back={{ to: "/who-we-serve", label: "Who we serve" }} />;
  }
  const evidence = (projects ?? []).filter((p) => segment.types.includes(p.type)).slice(0, 3);

  return (
    <PageTransition>
      <Seo
        {...seo(`/who-we-serve/${segment.id}`)}
        jsonLd={[
          breadcrumbLd([
            { label: "Who we serve", to: "/who-we-serve" },
            { label: segment.name, to: `/who-we-serve/${segment.id}` },
          ]),
        ]}
      />
      <PageStage
        scene={SEGMENT_SCENES[segment.id]!}
        crumbs={[{ label: "Who we serve", to: "/who-we-serve" }, { label: segment.name }]}
        title={segment.title}
        lead={segment.lead}
      >
        <a href="#enquire" className="action action--solid">
          {segment.cta} <Arrow />
        </a>
      </PageStage>

      <section className="band split" aria-labelledby="needs-title">
        <h2 id="needs-title">What usually matters</h2>
        <ol className="steps">
          {segment.needs.map((need) => (
            <li key={need.title}>
              <h3>{need.title}</h3>
              <p>{need.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="band band--stone split" aria-labelledby="services-title">
        <h2 id="services-title">Services that apply</h2>
        <ul className="rows">
          {(services ?? [])
            .filter((service) => segment.services.includes(service.id))
            .map((service) => (
              <li key={service.id}>
                <Link to={`/expertise/${service.id}`}>
                  <span className="rows__title">{service.name}</span>
                  <span className="rows__body">{service.summary}</span>
                  <Arrow />
                </Link>
              </li>
            ))}
        </ul>
      </section>

      {evidence.length ? (
        <section className="band" aria-labelledby="evidence-title">
          <header className="work__head">
            <h2 id="evidence-title">Relevant work</h2>
            <Link to={`/work?type=${segment.types[0]}`} className="action">
              See all of it
            </Link>
          </header>
          <div className="tiles">
            {evidence.map((project) => (
              <ProjectTile key={project.id} project={project} />
            ))}
          </div>
        </section>
      ) : null}

      {segment.id === "individual" ? (
        <section className="band split" aria-labelledby="buy-title">
          <h2 id="buy-title">Buying, not building?</h2>
          <div>
            <p className="prose prose--large">
              Our own developments are listed separately, each at the stage it has reached.
            </p>
            <Link to="/developments" className="action">
              See developments
            </Link>
          </div>
        </section>
      ) : (
        <section className="band" aria-labelledby="capability-title">
          <div className="split">
            <h2 id="capability-title">For procurement teams</h2>
            <div>
              <p className="prose prose--large">
                Organisation, capability, people and registrations are set out on one page for
                evaluation.
              </p>
              <Link to="/corporate-capability" className="action">
                Corporate capability
              </Link>
            </div>
          </div>
          <Credentials title="Registrations and credentials" />
        </section>
      )}

      <Enquire
        key={segment.id}
        journey={segment.journey}
        title={`${segment.cta}.`}
        body="Tell us where the project is and what stage it has reached."
      />
    </PageTransition>
  );
}
