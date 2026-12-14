import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { adminApi, type ContentRecord } from "../api";
import { useCan } from "../auth";
import { navFor } from "../nav";
import {
  AIcon,
  EmptyState,
  Segmented,
  Skeleton,
  StateBadge,
  STATE_LABEL,
  asDate,
  relativeTime,
} from "../ui";
import ProjectsBoard from "./ProjectsBoard";
import { mediaSrc } from "@/lib/media";

/**
 * Every content type's index. Projects have their own portfolio board; the
 * rest share this screen, with a presentation suited to what each type is —
 * portraits for people, quotes for testimonials, a chronology for the
 * timeline — and a table for all of them when density matters more.
 */

const STATES = ["", "draft", "in_review", "scheduled", "published", "archived"] as const;

type View = "cards" | "table";

const text = (value: unknown) =>
  typeof value === "string" ? value : value == null ? "" : String(value);

interface Presentation {
  image?: string;
  subtitle: string[];
  /** Default view for this type. */
  view: View;
  variant?: "portrait" | "quote" | "timeline" | "plain";
  eyebrow: string;
  blurb: string;
}

const PRESENTATION: Record<string, Presentation> = {
  turnkey: {
    image: "cover_url",
    subtitle: ["city", "property_type"],
    view: "cards",
    eyebrow: "Portfolio",
    blurb: "Developments the studio funds, builds and sells.",
  },
  plan: {
    subtitle: ["category", "built_up_area", "code"],
    view: "cards",
    variant: "plain",
    eyebrow: "Portfolio",
    blurb: "Ready-made floor plans in the marketplace.",
  },
  service: {
    image: "hero_url",
    subtitle: ["pillar", "tagline"],
    view: "cards",
    eyebrow: "Studio",
    blurb: "What the practice offers, by pillar.",
  },
  team: {
    image: "photo_url",
    subtitle: ["role"],
    view: "cards",
    variant: "portrait",
    eyebrow: "Studio",
    blurb: "The people behind the work.",
  },
  credential: {
    subtitle: ["issuer", "category", "number"],
    view: "cards",
    variant: "plain",
    eyebrow: "Studio",
    blurb: "Registrations, certifications and memberships.",
  },
  testimonial: {
    subtitle: ["designation", "organisation"],
    view: "cards",
    variant: "quote",
    eyebrow: "Studio",
    blurb: "Clients' words — shown only with their permission on record.",
  },
  milestone: {
    image: "image_url",
    subtitle: ["year"],
    view: "cards",
    variant: "timeline",
    eyebrow: "Studio",
    blurb: "The practice's history, in order.",
  },
  post: {
    image: "cover_url",
    subtitle: ["category", "author"],
    view: "cards",
    eyebrow: "Publishing",
    blurb: "Articles and studio notes.",
  },
  page: {
    subtitle: ["template"],
    view: "table",
    variant: "plain",
    eyebrow: "Publishing",
    blurb: "Standalone pages on the website.",
  },
  job: {
    subtitle: ["department", "location", "employment_type"],
    view: "table",
    variant: "plain",
    eyebrow: "Publishing",
    blurb: "Open positions on the careers page.",
  },
};

const FALLBACK: Presentation = {
  subtitle: [],
  view: "table",
  variant: "plain",
  eyebrow: "Content",
  blurb: "",
};

export default function ContentList() {
  const { entityType = "post" } = useParams();
  if (entityType === "project") return <ProjectsBoard />;
  return <GenericList key={entityType} entityType={entityType} />;
}

function GenericList({ entityType }: { entityType: string }) {
  const canWrite = useCan("cms.write");
  const p = PRESENTATION[entityType] ?? FALLBACK;
  const [state, setState] = useState<string>("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>(p.view);

  const type = useQuery({
    queryKey: ["admin", "content-type", entityType],
    queryFn: () => adminApi.contentTypes.one(entityType),
    staleTime: 5 * 60_000,
  });

  const rows = useQuery({
    queryKey: ["admin", "content", entityType, state, search],
    queryFn: () =>
      adminApi.content.list(entityType, {
        state: state || undefined,
        q: search || undefined,
        pageSize: 100,
      }),
    // Keeps the previous page on screen while a filter change is in flight,
    // instead of blanking the list on every keystroke.
    placeholderData: keepPreviousData,
  });

  const label = navFor(`/admin/content/${entityType}`)?.label ?? type.data?.label ?? entityType;
  const data = rows.data ?? [];

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">{p.eyebrow}</span>
          <h1 className="adm-title">{label}</h1>
          {p.blurb ? <p className="adm-subtitle">{p.blurb}</p> : null}
        </div>
        <div className="adm-actions">
          <Segmented
            id={`list-${entityType}`}
            label="View"
            value={view}
            onChange={setView}
            options={[
              {
                value: "cards",
                label: p.variant === "timeline" ? "Timeline" : "Cards",
                icon: p.variant === "timeline" ? "calendar" : "grid",
              },
              { value: "table", label: "Table", icon: "list" },
            ]}
          />
          {canWrite ? (
            <Link to={`/admin/content/${entityType}/new`} className="adm-btn adm-btn--primary">
              <AIcon name="plus" />
              New
            </Link>
          ) : null}
        </div>
      </header>

      <div className="adm-toolbar">
        <label className="adm-search">
          <AIcon name="search" />
          <input
            type="search"
            placeholder="Search by title…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search content"
          />
        </label>
        <select
          value={state}
          onChange={(event) => setState(event.target.value)}
          aria-label="Filter by state"
        >
          {STATES.map((value) => (
            <option key={value || "all"} value={value}>
              {value ? STATE_LABEL[value] : "All states"}
            </option>
          ))}
        </select>
      </div>

      {rows.isError ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Could not load content. {String((rows.error as Error)?.message ?? "")}
        </p>
      ) : null}

      {rows.isLoading ? (
        <div className="adm-cgrid">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="adm-ccard">
              <Skeleton height={120} />
              <div className="adm-ccard__body">
                <Skeleton height={16} width="70%" />
                <Skeleton height={12} width="40%" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {rows.data && data.length === 0 ? (
        <div className="adm-card">
          <EmptyState
            title={search || state ? "Nothing matches" : `No ${label.toLowerCase()} yet`}
            text={search || state ? "Try another search or state." : undefined}
            action={
              canWrite && !search && !state ? (
                <Link to={`/admin/content/${entityType}/new`} className="adm-btn adm-btn--primary">
                  <AIcon name="plus" />
                  Create the first
                </Link>
              ) : null
            }
          />
        </div>
      ) : null}

      {data.length ? (
        view === "table" ? (
          <ContentTable rows={data} entityType={entityType} p={p} />
        ) : p.variant === "timeline" ? (
          <Timeline rows={data} entityType={entityType} />
        ) : (
          <div className={`adm-cgrid${p.variant === "quote" ? " adm-cgrid--quotes" : ""}`}>
            {data.map((row) => (
              <ContentCard key={row.id} row={row} entityType={entityType} p={p} />
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}

function subtitle(row: ContentRecord, p: Presentation): string {
  return p.subtitle
    .map((key) => text(row.data[key]))
    .filter(Boolean)
    .join(" · ");
}

/** Validity of a credential, from its expiry date. */
function validity(row: ContentRecord): { label: string; tone: string } | null {
  const until = text(row.data.valid_until);
  if (!until) return null;
  const days = (asDate(`${until}T00:00:00Z`).getTime() - Date.now()) / 86_400_000;
  if (days < 0) return { label: "Expired", tone: "danger" };
  if (days < 60) return { label: `Expires in ${Math.ceil(days)} days`, tone: "warn" };
  return { label: `Valid to ${until}`, tone: "ok" };
}

function ContentCard({
  row,
  entityType,
  p,
}: {
  row: ContentRecord;
  entityType: string;
  p: Presentation;
}) {
  const image = p.image ? text(row.data[p.image]) : "";
  const to = `/admin/content/${entityType}/${row.id}`;

  if (p.variant === "quote") {
    const permitted = Boolean(row.data.permission_confirmed);
    return (
      <Link to={to} className="adm-ccard adm-ccard--quote">
        <blockquote>{text(row.data.quote) || "No quote yet."}</blockquote>
        <span className="adm-ccard__cite">
          <strong>{row.title}</strong>
          <span>{subtitle(row, p)}</span>
        </span>
        <span className="adm-ccard__foot">
          <StateBadge state={row.state} />
          <span className="adm-badge" data-tone={permitted ? "ok" : "warn"}>
            {permitted ? "Permission on record" : "Awaiting permission"}
          </span>
        </span>
      </Link>
    );
  }

  const valid = entityType === "credential" ? validity(row) : null;
  const progress = entityType === "turnkey" ? Number(row.data.progress ?? 0) : null;

  return (
    <Link to={to} className={`adm-ccard${p.variant === "portrait" ? " adm-ccard--portrait" : ""}`}>
      {p.image ? (
        <span className="adm-ccard__media">
          {image ? (
            <img src={mediaSrc(image)} alt="" loading="lazy" />
          ) : (
            <span className="adm-ccard__noimg">
              <AIcon name={p.variant === "portrait" ? "user" : "image"} />
            </span>
          )}
        </span>
      ) : null}
      <span className="adm-ccard__body">
        <span className="adm-ccard__title">{row.title || row.slug || "Untitled"}</span>
        {subtitle(row, p) ? <span className="adm-ccard__sub">{subtitle(row, p)}</span> : null}
        {progress !== null ? (
          <span className="adm-ccard__progress">
            <span className="adm-progress">
              <span style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
            </span>
            <span className="adm-mono">{progress}% built</span>
          </span>
        ) : null}
        <span className="adm-ccard__foot">
          <StateBadge state={row.state} />
          {valid ? (
            <span className="adm-badge" data-tone={valid.tone}>
              {valid.label}
            </span>
          ) : entityType === "turnkey" && row.data.status ? (
            <span className="adm-badge" data-tone="info">
              {text(row.data.status).replace(/-/g, " ")}
            </span>
          ) : (
            <span className="adm-mono">{relativeTime(row.updated_at)}</span>
          )}
        </span>
      </span>
    </Link>
  );
}

function Timeline({ rows, entityType }: { rows: ContentRecord[]; entityType: string }) {
  const ordered = [...rows].sort(
    (a, b) =>
      Number(a.data.year ?? 0) - Number(b.data.year ?? 0) ||
      Number(a.data.position ?? 0) - Number(b.data.position ?? 0),
  );
  return (
    <ol className="adm-timeline">
      {ordered.map((row) => (
        <li key={row.id}>
          <span className="adm-timeline__year">{text(row.data.year) || "—"}</span>
          <span className="adm-timeline__node" aria-hidden="true" />
          <Link to={`/admin/content/${entityType}/${row.id}`} className="adm-timeline__card">
            <strong>{row.title || "Untitled"}</strong>
            {text(row.data.description) ? (
              <span>{text(row.data.description).slice(0, 160)}</span>
            ) : null}
            <StateBadge state={row.state} />
          </Link>
        </li>
      ))}
    </ol>
  );
}

function ContentTable({
  rows,
  entityType,
  p,
}: {
  rows: ContentRecord[];
  entityType: string;
  p: Presentation;
}) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead>
          <tr>
            <th scope="col">Title</th>
            <th scope="col">Details</th>
            <th scope="col">State</th>
            <th scope="col">Version</th>
            <th scope="col">Updated</th>
            <th scope="col" className="adm-table__right">
              <span className="adm-sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <Link to={`/admin/content/${entityType}/${row.id}`} className="adm-table__title">
                  {row.title || row.slug || "Untitled"}
                </Link>
                {row.slug ? <span className="adm-table__slug">/{row.slug}</span> : null}
              </td>
              <td>{subtitle(row, p)}</td>
              <td>
                <StateBadge state={row.state} />
              </td>
              <td className="adm-mono">v{row.version}</td>
              <td className="adm-mono">{relativeTime(row.updated_at)}</td>
              <td className="adm-table__right">
                <Link to={`/admin/content/${entityType}/${row.id}`} className="adm-link">
                  Edit
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
