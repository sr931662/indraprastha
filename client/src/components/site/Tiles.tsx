import { Link } from "react-router-dom";
import { SafeImage } from "@/components/ui/Blocks";
import { DEVELOPMENT_GROUP, PROJECT_STATUS } from "@/lib/constants";
import type { CompletedProject, ProjectStatus, TurnkeyProject } from "@/types";

/** The bundled catalogue is invented. This sits on every record that is. */
export function SampleTag() {
  return (
    <span className="sample-tag" title="Demonstration content, not a real project">
      Sample
    </span>
  );
}

/**
 * Whether a project was built. Shown on every tile and page, because a render
 * and a photograph look alike and the difference is the whole point.
 */
export function ProjectStatusTag({ status, year }: { status: ProjectStatus; year?: number }) {
  return (
    <span className="status-tag" data-status={status}>
      {PROJECT_STATUS[status]}
      {status === "completed" && year ? ` ${year}` : ""}
    </span>
  );
}

const facts = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(", ");

/**
 * A portfolio card: image, name, and the facts every project may show — city,
 * type, sector, year. Status and area appear only when the server sends them,
 * which it does only once they are approved for display.
 */
export function ProjectTile({ project }: { project: CompletedProject }) {
  const sector = project.sectors.find((s) => s !== project.type);
  return (
    <article className="tile">
      <Link to={`/work/${project.id}`}>
        <span className="tile__frame">
          {project.cover ? (
            <SafeImage src={project.cover} alt={`${project.name}, ${project.city}`} />
          ) : null}
          {project.sample ? <SampleTag /> : null}
          {project.hasModel ? (
            <span className="tile__badge3d" title="Has an interactive 3D model">
              3D
            </span>
          ) : null}
        </span>
        <span className="tile__caption">
          {project.status ? <ProjectStatusTag status={project.status} year={project.year} /> : null}
          <span className="tile__name">{project.name}</span>
          <span className="tile__meta">{facts(project.type, sector)}</span>
          <span className="tile__scope">
            {facts(project.city, project.year ? String(project.year) : undefined, project.area)}
          </span>
        </span>
      </Link>
    </article>
  );
}

export function DevelopmentTile({ project }: { project: TurnkeyProject }) {
  return (
    <article className="tile">
      <Link to={`/developments/${project.id}`}>
        <span className="tile__frame">
          {project.cover ? (
            <SafeImage src={project.cover} alt={`${project.name}, ${project.location}`} />
          ) : null}
          {project.sample ? <SampleTag /> : null}
        </span>
        <span className="tile__caption">
          <span className="status-tag" data-status={DEVELOPMENT_GROUP[project.status].id}>
            {DEVELOPMENT_GROUP[project.status].label}
          </span>
          <span className="tile__name">{project.name}</span>
          <span className="tile__meta">{facts(project.propertyType, project.location)}</span>
          {project.configurations.length ? (
            <span className="tile__scope">{project.configurations.join(", ")}</span>
          ) : null}
        </span>
      </Link>
    </article>
  );
}
