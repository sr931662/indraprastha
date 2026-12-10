import { Link } from "react-router-dom";
import { Arrow } from "@/components/site/Arrow";
import { Credentials } from "@/components/site/Credentials";
import { ProjectTile } from "@/components/site/Tiles";
import { SectionLoader } from "@/components/ui/Feedback";
import { buildingTypes, qualityPractices, segments, selectedWork } from "@/data/company";
import { useCompany, useProjects, useServices } from "@/hooks";
import { env } from "@/lib/env";
import { Reveal } from "@/motion";

const still = (name: string) => `${import.meta.env.BASE_URL}maquette/${name}.webp`;

const PATHS = [
  {
    to: "/expertise",
    image: "stage-3",
    title: "Architecture & Engineering",
    body: "You have a site, a building or a technical question.",
    cta: "Explore our expertise",
  },
  {
    to: "/developments",
    image: "district-homes",
    title: "Real Estate",
    body: "You are looking for a property or a development.",
    cta: "Explore developments",
  },
  {
    to: "/corporate-capability",
    image: "district-campus",
    title: "Corporate & Institutional",
    body: "You represent a business, an institution or a public body.",
    cta: "See corporate capability",
  },
] as const;

/** Three visitors, three doors. */
export function Journeys() {
  return (
    <section className="band journeys" aria-labelledby="journeys-title">
      <h2 id="journeys-title">What brings you here?</h2>
      <ul>
        {PATHS.map((path) => (
          <li key={path.to}>
            <Link to={path.to}>
              <span className="journeys__frame">
                <img src={still(path.image)} alt="" loading="lazy" decoding="async" />
              </span>
              <span className="journeys__title">{path.title}</span>
              <span className="journeys__body">{path.body}</span>
              <span className="journeys__cta">
                {path.cta} <Arrow />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Case studies when there are any, and always the record itself: the six kinds
 * of building the practice has delivered, which is true with or without photos.
 */
export function Work() {
  const { data, isLoading } = useProjects({ sort: "featured" });
  const rank = (id: string) => {
    const at = selectedWork.indexOf(id);
    return at < 0 ? selectedWork.length : at;
  };
  // Stable sort: anything not chosen by hand keeps the catalogue's order.
  const projects = [...(data ?? [])].sort((a, b) => rank(a.id) - rank(b.id)).slice(0, 5);

  return (
    <section id="projects" className="band work" aria-labelledby="work-title">
      <header className="work__head">
        <h2 id="work-title">{projects.length ? "Selected work" : "What we have built"}</h2>
        <Link to="/work" className="action">
          All work
        </Link>
      </header>
      {isLoading ? <SectionLoader /> : null}
      {projects.length ? (
        <div className="work__grid">
          {projects.map((project) => (
            <Reveal key={project.id} className="work__item" preset="fade">
              <ProjectTile project={project} />
            </Reveal>
          ))}
        </div>
      ) : null}
      {!projects.length && !isLoading ? <BuildingTypes /> : null}
      {env.useMocks && env.showSamples ? (
        <p className="work__notice">
          Projects marked Sample are demonstration content and do not appear on the public site.
        </p>
      ) : null}
    </section>
  );
}

export function BuildingTypes() {
  return (
    <div className="types">
      <p className="prose">
        More than 200 real estate projects, across six types of building. Case studies are added
        here as each one is documented and cleared for publication.
      </p>
      <ul>
        {buildingTypes.map((item) => (
          <li key={item.name}>{item.name}</li>
        ))}
      </ul>
    </div>
  );
}

export function Sectors() {
  const { data: services } = useServices();
  const { data: projects } = useProjects();
  return (
    <section className="band sectors" aria-labelledby="sectors-title">
      <h2 id="sectors-title">Who we work for</h2>
      <ul>
        {segments.map((segment) => {
          const count = (projects ?? []).filter((p) => segment.types.includes(p.type)).length;
          return (
            <li key={segment.id}>
              <Link to={`/who-we-serve/${segment.id}`}>
                <span className="sectors__name">{segment.name}</span>
                <span className="sectors__lead">{segment.lead}</span>
                <span className="sectors__services">
                  {(services ?? [])
                    .filter((service) => segment.services.includes(service.id))
                    .map((service) => service.name)
                    .join(", ")}
                  {count ? `. ${count} case ${count === 1 ? "study" : "studies"}.` : ""}
                </span>
                <Arrow />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Quality() {
  return (
    <section className="band quality" aria-labelledby="quality-title">
      <div className="quality__intro">
        <h2 id="quality-title">Checked while it can still be changed.</h2>
        <p className="prose">
          Quality is mostly a matter of timing. These are the points where we stop and look.
        </p>
        <Link to="/corporate-capability" className="action">
          Corporate capability
        </Link>
      </div>
      <dl className="quality__list">
        {qualityPractices.map((item) => (
          <div key={item.title}>
            <dt>{item.title}</dt>
            <dd>{item.body}</dd>
          </div>
        ))}
      </dl>
      <Credentials title="Registrations and credentials" />
    </section>
  );
}

/** Only ever the client's own words, published with permission on record. */
export function Testimonials() {
  const { testimonials } = useCompany();
  if (!testimonials.length) return null;
  return (
    <section className="band voices" aria-labelledby="voices-title">
      <h2 id="voices-title">What clients have told us</h2>
      <ul>
        {testimonials.map((item) => (
          <li key={item.id}>
            <blockquote>
              <p>{item.quote}</p>
              <footer>
                {[item.name, item.designation, item.organisation].filter(Boolean).join(", ")}
                {item.project ? <Link to={`/work/${item.project}`}>See the project</Link> : null}
              </footer>
            </blockquote>
          </li>
        ))}
      </ul>
    </section>
  );
}
