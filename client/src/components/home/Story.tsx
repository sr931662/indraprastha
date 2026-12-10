import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MaquetteStage } from "@/components/maquette/MaquetteStage";
import { HERO, SECTION } from "@/components/maquette/scenes";
import { Arrow } from "@/components/site/Arrow";
import { legacyFacts } from "@/data/company";
import { useBeat } from "./useBeat";

/** Half the width of the board: how far the section line can travel. */
const REACH = 15;

/** Who we are, then why that can be believed. One building, twice. */
export function Story() {
  const root = useRef<HTMLDivElement>(null);
  const beat = useBeat(root, "hero");
  const [cut, setCut] = useState(0);
  const scene = useMemo(() => (beat === "legacy" ? SECTION : HERO), [beat]);

  return (
    <div ref={root}>
      <MaquetteStage scene={scene} cut={cut} priority>
        <section className="beat beat--hero" data-beat="hero" aria-labelledby="hero-title">
          <div className="beat__text">
            <h1 id="hero-title" className="beat__display">
              Building with vision. Engineering with <em>purpose.</em>
            </h1>
            <p className="beat__lead">
              More than 25 years of experience across architecture, engineering and real estate
              development.
            </p>
            <div className="beat__actions">
              <Link to="/work" className="action action--solid">
                Explore our work <Arrow />
              </Link>
              <a href="#enquire" className="action">
                Discuss a project
              </a>
            </div>
          </div>
        </section>

        <section id="legacy" className="beat" data-beat="legacy" aria-labelledby="legacy-title">
          <div className="beat__text">
            <h2 id="legacy-title">A drawing is a promise. A building is the proof.</h2>
            <dl className="facts">
              {legacyFacts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
            <div className="section-line">
              <label htmlFor="section-line">Move the section line</label>
              <input
                id="section-line"
                type="range"
                min={-REACH}
                max={REACH}
                step={0.25}
                value={cut}
                aria-valuetext={`${Math.round(((REACH - cut) / (2 * REACH)) * 100)}% built`}
                onChange={(event) => setCut(Number(event.target.value))}
              />
              <div className="section-line__ends" aria-hidden="true">
                <span>All built</span>
                <span>All drawn</span>
              </div>
            </div>
            <Link to="/about#legacy" className="action">
              Our legacy
            </Link>
          </div>
        </section>
      </MaquetteStage>
    </div>
  );
}
