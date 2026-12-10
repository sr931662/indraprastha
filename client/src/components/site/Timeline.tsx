import { timelineNeeded } from "@/data/company";
import { useCompany } from "@/hooks";
import { env } from "@/lib/env";

/**
 * The organisation's milestones, from the console.
 *
 * With none published, a visitor sees nothing and a developer sees what is
 * needed. Dates are never guessed: an invented history is worse than a gap.
 */
export function Timeline({ id }: { id?: string }) {
  const { milestones } = useCompany();
  if (!milestones.length && !env.isDev) return null;

  return (
    <section id={id} className="band timeline" aria-labelledby="timeline-title">
      <h2 id="timeline-title">More than 25 years, in order</h2>
      {milestones.length ? (
        <ol className="timeline__rows">
          {milestones.map((item) => (
            <li key={item.id}>
              <span className="timeline__year">{item.year}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="needed">
          <p>
            <strong>Only visible in development.</strong> Publish these under Timeline in the
            console, with dates from company records:
          </p>
          <ul>
            {timelineNeeded.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
