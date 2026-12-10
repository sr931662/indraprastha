import { useState } from "react";
import { Link } from "react-router-dom";
import { MaquetteStage } from "@/components/maquette/MaquetteStage";
import { DISTRICT, serviceOnDistrict } from "@/components/maquette/scenes";
import { Seo } from "@/components/layout/Seo";
import { Enquire } from "@/components/site/Enquire";
import { Breadcrumbs } from "@/components/ui/Blocks";
import { SectionLoader } from "@/components/ui/Feedback";
import { pillars } from "@/data/company";
import { useServices } from "@/hooks";
import { breadcrumbLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

/** Every service, on the board where it happens. Pointing at one goes there. */
export default function Expertise() {
  const { data: services, isLoading } = useServices();
  const [active, setActive] = useState<string | null>(null);

  return (
    <PageTransition>
      <Seo
        {...seo("/expertise")}
        jsonLd={[breadcrumbLd([{ label: "Expertise", to: "/expertise" }])]}
      />
      <MaquetteStage scene={active ? serviceOnDistrict(active) : DISTRICT} size="story" priority>
        <div className="beat beat--services">
          <div className="beat__text">
            <Breadcrumbs items={[{ label: "Expertise" }]} />
            <h1>Eight services, taken one at a time or together.</h1>
            <p className="beat__lead">
              Point at a service to see the part of the district it looks after.
            </p>
            {isLoading ? <SectionLoader /> : null}
            <div onPointerLeave={() => setActive(null)}>
              {pillars.map((pillar) => (
                <section key={pillar.id} className="index" aria-labelledby={`pillar-${pillar.id}`}>
                  <h2 id={`pillar-${pillar.id}`}>{pillar.name}</h2>
                  <ul className="links">
                    {(services ?? [])
                      .filter((service) => service.pillar === pillar.id)
                      .map((service) => (
                        <li key={service.id}>
                          <Link
                            to={`/expertise/${service.id}`}
                            onPointerEnter={(event) =>
                              event.pointerType === "mouse" && setActive(service.id)
                            }
                            onFocus={() => setActive(service.id)}
                          >
                            <span>{service.name}</span>
                            <span className="links__note">{service.tagline}</span>
                          </Link>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </div>
      </MaquetteStage>
      <Enquire
        title="Not sure which one you need?"
        body="Describe the project and we will tell you which services it calls for, and which it does not."
      />
    </PageTransition>
  );
}
