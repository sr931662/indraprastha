import { useMemo, useRef } from "react";
import { MaquetteStage } from "@/components/maquette/MaquetteStage";
import { APPROACH_SCENES, HERO } from "@/components/maquette/scenes";
import { Arrow } from "@/components/site/Arrow";
import { approach } from "@/data/company";
import { useBeat } from "./useBeat";

/** The house goes up as the stages are read: bare site to lamps lit. */
export function Approach() {
  const root = useRef<HTMLDivElement>(null);
  const beat = useBeat(root, "step-0");
  const scene = useMemo(() => APPROACH_SCENES[Number(beat.slice(5))] ?? HERO, [beat]);

  return (
    <div ref={root}>
      <MaquetteStage scene={scene}>
        <section id="approach" className="approach" aria-labelledby="approach-title">
          {approach.map((step, index) => (
            <div key={step.title} className="beat beat--step" data-beat={`step-${index}`}>
              <div className="beat__text">
                {index === 0 ? <h2 id="approach-title">From bare site to lights on.</h2> : null}
                <p className="step__count">
                  Stage {index + 1} of {approach.length}
                </p>
                <h3 className="step__title">{step.title}</h3>
                <p className="beat__lead">{step.desc}</p>
                {index === 0 ? (
                  <p className="beat__foot">
                    Stages can be taken separately. Not every project needs all five from us.
                  </p>
                ) : null}
                {index === approach.length - 1 ? (
                  <a href="#enquire" className="action action--solid">
                    Start at stage one <Arrow />
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </section>
      </MaquetteStage>
    </div>
  );
}
