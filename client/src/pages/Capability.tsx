import { Link } from "react-router-dom";
import { PILLAR_SCENES } from "@/components/maquette/scenes";
import { Seo } from "@/components/layout/Seo";
import { Arrow } from "@/components/site/Arrow";
import { Credentials } from "@/components/site/Credentials";
import { Enquire } from "@/components/site/Enquire";
import { PageStage } from "@/components/site/PageStage";
import { ProjectTile } from "@/components/site/Tiles";
import {
  buildingTypes,
  company,
  founder,
  legacyFacts,
  pillars,
  qualityPractices,
} from "@/data/company";
import { useCompany, useProjects, useServices } from "@/hooks";
import { breadcrumbLd, organisationLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

/**
 * The page a procurement officer prints. Plain, complete and in the order such
 * a document is read; corporate.css has the print styles. The PDF profile is
 * this page, so there is no second document to fall out of date.
 */
export default function Capability() {
  const { data: services } = useServices();
  const { data: projects } = useProjects({ sort: "featured" });
  const { team, credentials, contact } = useCompany();
  const evidence = (projects ?? []).filter((p) => p.type !== "Residential").slice(0, 3);

  return (
    <PageTransition>
      <Seo
        {...seo("/corporate-capability")}
        jsonLd={[
          organisationLd(),
          breadcrumbLd([{ label: "Corporate capability", to: "/corporate-capability" }]),
        ]}
      />
      <PageStage
        scene={PILLAR_SCENES.engineering!}
        crumbs={[{ label: "Corporate capability" }]}
        title="Corporate capability"
        lead="For commercial, institutional and government organisations evaluating us for a project."
      >
        <div className="beat__actions">
          <a href="#enquire" className="action action--solid">
            Start a corporate enquiry <Arrow />
          </a>
          <button type="button" className="action" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        </div>
      </PageStage>

      <section className="band split" aria-labelledby="org-title">
        <h2 id="org-title">The organisation</h2>
        <dl className="case__facts">
          {(
            [
              ["Name", company.name],
              ["Business", company.positioning],
              ["Head office", contact.address],
              ["Operates", "Nationally"],
              ["Phone", contact.phone],
              ["Email", contact.email],
            ] as const
          )
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          {legacyFacts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label.charAt(0).toUpperCase() + fact.label.slice(1)}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="band" aria-labelledby="capability-title">
        <h2 id="capability-title">Technical capability</h2>
        <div className="offer offer--flush">
          {pillars.map((pillar) => (
            <div key={pillar.id}>
              <h3>{pillar.name}</h3>
              <ul className="plain">
                {(services ?? [])
                  .filter((service) => service.pillar === pillar.id)
                  .map((service) => (
                    <li key={service.id}>
                      <Link to={`/expertise/${service.id}`}>{service.name}</Link>
                      <span>{service.points.slice(0, 3).join(", ")}</span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="band band--stone split" aria-labelledby="experience-title">
        <h2 id="experience-title">Building types delivered</h2>
        <ul className="plain plain--columns">
          {buildingTypes.map((item) => (
            <li key={item.name}>{item.name}</li>
          ))}
        </ul>
      </section>

      {evidence.length ? (
        <section className="band" aria-labelledby="evidence-title">
          <h2 id="evidence-title">Relevant projects</h2>
          <div className="tiles">
            {evidence.map((project) => (
              <ProjectTile key={project.id} project={project} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="band split" aria-labelledby="people-title">
        <h2 id="people-title">Professional team</h2>
        <dl className="case__facts">
          {[
            { name: founder.name, role: founder.role, qualifications: founder.qualifications },
            ...team,
          ].map((person) => (
            <div key={person.name}>
              <dt>{person.name}</dt>
              <dd>{[person.role, person.qualifications].filter(Boolean).join(", ")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="band quality" aria-labelledby="assurance-title">
        <div className="quality__intro">
          <h2 id="assurance-title">Assurance</h2>
        </div>
        <dl className="quality__list">
          {qualityPractices.map((item) => (
            <div key={item.title}>
              <dt>{item.title}</dt>
              <dd>{item.body}</dd>
            </div>
          ))}
        </dl>
        {credentials.length ? (
          <Credentials title="Registrations and credentials" />
        ) : (
          <p className="prose">
            Registration certificates, statutory numbers and financial documents are provided on
            request with a corporate enquiry.
          </p>
        )}
      </section>

      <Enquire
        journey="corporate"
        fixed
        title="Corporate and institutional enquiries."
        body="Attach a scope, a tender notice or drawings if you have them. Documents are stored privately and read only by our team."
      />
    </PageTransition>
  );
}
