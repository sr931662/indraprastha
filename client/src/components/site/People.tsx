import { founder } from "@/data/company";
import { useCompany } from "@/hooks";
import { Reveal } from "@/motion";
import type { ReactNode } from "react";

/** The founder, and whoever the practice has published beside him in the console. */
export function Leadership({ id, children }: { id?: string; children?: ReactNode }) {
  const { team } = useCompany();
  return (
    <section id={id} className="band people" aria-labelledby="people-title">
      <div className="people__founder">
        <Reveal preset="fade" className="people__portrait">
          <img
            src={founder.portrait}
            alt={`${founder.name}, ${founder.role}`}
            width={1025}
            height={1534}
            loading="lazy"
            decoding="async"
          />
        </Reveal>
        <div className="people__text">
          <h2 id="people-title">The people who answer for it</h2>
          <p className="people__name">{founder.name}</p>
          <p className="people__role">
            {founder.role}, {founder.qualifications}
          </p>
          <p className="prose">{founder.bio}</p>
          {founder.message ? <blockquote>{founder.message}</blockquote> : null}
          {children}
        </div>
      </div>
      {team.length ? (
        <ul className="people__team">
          {team.map((person) => (
            <li key={person.name}>
              {person.img ? <img src={person.img} alt={person.name} loading="lazy" /> : null}
              <span className="people__name">{person.name}</span>
              <span className="people__role">
                {[person.role, person.qualifications].filter(Boolean).join(", ")}
              </span>
              {person.bio ? <p>{person.bio}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
