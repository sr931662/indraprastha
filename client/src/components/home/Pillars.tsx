import { useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { MaquetteStage } from "@/components/maquette/MaquetteStage";
import { DISTRICT, PILLAR_SCENES } from "@/components/maquette/scenes";
import { pillars } from "@/data/company";
import { useServices } from "@/hooks";
import { useBeat } from "./useBeat";

/** The three pillars, each a place on the same board. */
export function Pillars() {
  const root = useRef<HTMLDivElement>(null);
  const beat = useBeat(root, "");
  const { data: services } = useServices();
  const scene = useMemo(() => PILLAR_SCENES[beat] ?? DISTRICT, [beat]);

  return (
    <div ref={root}>
      <MaquetteStage scene={scene}>
        <section aria-labelledby="pillars-title">
          <div className="beat" data-beat="overview">
            <div className="beat__text">
              <h2 id="pillars-title">One organisation, three kinds of expertise.</h2>
              <p className="beat__lead">
                Homes, campuses, commercial buildings and the land beneath them, planned and
                engineered by the same practice.
              </p>
            </div>
          </div>
          {pillars.map((pillar) => (
            <div key={pillar.id} className="beat" data-beat={pillar.id}>
              <div className="beat__text">
                <p className="beat__kicker">{pillar.line}</p>
                <h3 className="step__title">{pillar.name}</h3>
                <p className="beat__lead">{pillar.body}</p>
                <ul className="links">
                  {(services ?? [])
                    .filter((service) => service.pillar === pillar.id)
                    .map((service) => (
                      <li key={service.id}>
                        <Link to={`/expertise/${service.id}`}>
                          <span>{service.name}</span>
                          <span className="links__note">{service.tagline}</span>
                        </Link>
                      </li>
                    ))}
                </ul>
                <Link
                  to={pillar.id === "development" ? "/developments" : "/expertise"}
                  className="action"
                >
                  {pillar.id === "development" ? "See developments" : "Explore our expertise"}
                </Link>
              </div>
            </div>
          ))}
        </section>
      </MaquetteStage>
    </div>
  );
}
