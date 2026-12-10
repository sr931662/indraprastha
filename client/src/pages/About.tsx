import { Link } from "react-router-dom";
import { useHashScroll } from "@/components/home/useHashScroll";
import { SECTION } from "@/components/maquette/scenes";
import { Seo } from "@/components/layout/Seo";
import { Arrow } from "@/components/site/Arrow";
import { Credentials } from "@/components/site/Credentials";
import { Enquire } from "@/components/site/Enquire";
import { PageStage } from "@/components/site/PageStage";
import { Leadership } from "@/components/site/People";
import { Timeline } from "@/components/site/Timeline";
import { company, legacyFacts, philosophy, pillars, qualityPractices } from "@/data/company";
import { breadcrumbLd, organisationLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

export default function About() {
  useHashScroll();
  return (
    <PageTransition>
      <Seo
        {...seo("/about")}
        jsonLd={[organisationLd(), breadcrumbLd([{ label: "About us", to: "/about" }])]}
      />
      <PageStage
        scene={SECTION}
        crumbs={[{ label: "About us" }]}
        title="Engineers and architects, and the buildings between them."
        lead={`${company.name} designs, engineers and develops buildings and land. The head office is in Indira Nagar, Lucknow, and the work is national.`}
      />

      <section id="legacy" className="band split" aria-labelledby="legacy-title">
        <h2 id="legacy-title">Our legacy</h2>
        <div>
          <p className="prose prose--large">
            The organisation has more than 25 years of experience and has delivered more than 200
            real estate projects: houses and villas, commercial infrastructure, hospitals,
            educational institutes and polytechnics.
          </p>
          <p className="prose">
            That range matters. A hospital teaches circulation and services, a polytechnic teaches
            durability, and a family home teaches you to listen. Each has shaped how the others are
            planned.
          </p>
          <dl className="facts">
            {legacyFacts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Timeline />

      <section className="band split" aria-labelledby="do-title">
        <h2 id="do-title">What we do</h2>
        <ul className="rows">
          {pillars.map((pillar) => (
            <li key={pillar.id}>
              <Link to={pillar.id === "development" ? "/developments" : "/expertise"}>
                <span className="rows__title">{pillar.name}</span>
                <span className="rows__body">{pillar.body}</span>
                <Arrow />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="philosophy" className="band band--stone" aria-labelledby="philosophy-title">
        <h2 id="philosophy-title">Our philosophy</h2>
        <dl className="quality__list quality__list--wide">
          {philosophy.map((item) => (
            <div key={item.title}>
              <dt>{item.title}</dt>
              <dd>{item.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Leadership id="leadership" />

      <section id="quality" className="band quality" aria-labelledby="quality-title">
        <div className="quality__intro">
          <h2 id="quality-title">Quality and credentials</h2>
          <p className="prose">
            How work is checked, and the registrations that stand behind it. Copies of certificates
            are available on request.
          </p>
        </div>
        <dl className="quality__list">
          {qualityPractices.map((item) => (
            <div key={item.title}>
              <dt>{item.title}</dt>
              <dd>{item.body}</dd>
            </div>
          ))}
        </dl>
        <Credentials title="On record" />
      </section>

      <Enquire
        title="Talk to the practice."
        body="A first conversation is for finding out whether we are the right people for the work."
      />
    </PageTransition>
  );
}
