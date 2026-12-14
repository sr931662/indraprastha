import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { adminApi, type ContentRecord } from "../api";
import { useCan } from "../auth";
import {
  AIcon,
  ApprovalBadge,
  EmptyState,
  ProgressRing,
  Segmented,
  Skeleton,
  StateBadge,
  relativeTime,
} from "../ui";
import { mediaSrc } from "@/lib/media";

/**
 * The project portfolio, three ways.
 *
 *   Grid    image-first cards: how the work will look
 *   List    dense rows: for finding and comparing
 *   Board   the internal pipeline, by stage
 *
 * A project's stage is derived from two independent facts — its publishing
 * state and its client authorization — and the cards always show both as
 * separate badges. Publishing is not approval, and approval is not publishing.
 */

type View = "grid" | "list" | "board";
type Stage = "draft" | "review" | "client" | "approved" | "published";

const STAGES: { key: Stage; label: string; hint: string }[] = [
  { key: "draft", label: "Draft", hint: "Being written" },
  { key: "review", label: "Internal review", hint: "Checked by the studio" },
  { key: "client", label: "Client approval", hint: "Asked, awaiting the client" },
  { key: "approved", label: "Approved", hint: "Client agreed; not yet live" },
  { key: "published", label: "Published", hint: "Live or scheduled" },
];

function stageOf(record: ContentRecord): Stage {
  const auth = record.data.client_authorization;
  if (record.state === "published" || record.state === "scheduled") return "published";
  if (auth === "requested") return "client";
  if (record.state === "in_review") return "review";
  if (auth === "granted") return "approved";
  return "draft";
}

const VIEW_KEY = "ind.admin.projects.view";

const text = (value: unknown) => (typeof value === "string" ? value : "");
const list = (value: unknown) =>
  (Array.isArray(value) ? value.filter((v) => typeof v === "string") : []) as string[];

export default function ProjectsBoard() {
  const canWrite = useCan("cms.write");
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) as View) || "grid");
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("updated");

  const rows = useQuery({
    queryKey: ["admin", "content", "project", "board", search],
    queryFn: () => adminApi.content.list("project", { q: search || undefined, pageSize: 100 }),
    placeholderData: keepPreviousData,
  });

  const changeView = (next: View) => {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  };

  const all = useMemo(() => rows.data ?? [], [rows.data]);
  const types = useMemo(
    () => [...new Set(all.map((r) => text(r.data.type)).filter(Boolean))].sort(),
    [all],
  );
  const shown = useMemo(() => {
    const filtered = all.filter(
      (r) => (!state || r.state === state) && (!type || r.data.type === type),
    );
    const by: Record<string, (a: ContentRecord, b: ContentRecord) => number> = {
      updated: (a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""),
      name: (a, b) => (a.title ?? "").localeCompare(b.title ?? ""),
      year: (a, b) => Number(b.data.year ?? 0) - Number(a.data.year ?? 0),
      completeness: (a, b) => (a.completeness?.score ?? 0) - (b.completeness?.score ?? 0),
    };
    return [...filtered].sort(by[sort]);
  }, [all, state, type, sort]);

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">Portfolio</span>
          <h1 className="adm-title">Projects</h1>
          <p className="adm-subtitle">
            {all.length
              ? `${all.length} projects · ${all.filter((r) => r.state === "published").length} published`
              : "Case studies of the studio's work."}
          </p>
        </div>
        <div className="adm-actions">
          <Segmented
            id="projects-view"
            label="View"
            value={view}
            onChange={changeView}
            options={[
              { value: "grid", label: "Grid", icon: "grid" },
              { value: "list", label: "List", icon: "list" },
              { value: "board", label: "Board", icon: "kanban" },
            ]}
          />
          {canWrite ? (
            <Link to="/admin/content/project/new" className="adm-btn adm-btn--primary">
              <AIcon name="plus" />
              New project
            </Link>
          ) : null}
        </div>
      </header>

      <div className="adm-toolbar">
        <label className="adm-search">
          <AIcon name="search" />
          <input
            type="search"
            placeholder="Search projects…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search projects"
          />
        </label>
        {view !== "board" ? (
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            aria-label="Publication state"
          >
            <option value="">Any state</option>
            <option value="draft">Draft</option>
            <option value="in_review">In review</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        ) : null}
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Project type">
          <option value="">All types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="updated">Recently updated</option>
          <option value="name">Name A–Z</option>
          <option value="year">Completion year</option>
          <option value="completeness">Least complete first</option>
        </select>
      </div>

      {rows.isError ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Could not load projects. {(rows.error as Error).message}
        </p>
      ) : null}

      {rows.isLoading ? (
        <div className="adm-pgrid">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="adm-pcard adm-pcard--skeleton">
              <Skeleton height="100%" radius={0} />
              <div className="adm-pcard__body">
                <Skeleton height={18} width="70%" />
                <Skeleton height={12} width="45%" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {rows.data && shown.length === 0 ? (
        <div className="adm-card">
          <EmptyState
            title={all.length ? "No project matches" : "No projects yet"}
            text={
              all.length
                ? "Try another search or clear the filters."
                : "Start the portfolio with the studio's first case study."
            }
            action={
              canWrite && !all.length ? (
                <Link to="/admin/content/project/new" className="adm-btn adm-btn--primary">
                  <AIcon name="plus" />
                  Create the first project
                </Link>
              ) : null
            }
          />
        </div>
      ) : null}

      {shown.length ? (
        view === "grid" ? (
          <ProjectGrid rows={shown} />
        ) : view === "list" ? (
          <ProjectList rows={shown} />
        ) : (
          <ProjectBoardView rows={shown} />
        )
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------- grid */
function ProjectGrid({ rows }: { rows: ContentRecord[] }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className="adm-pgrid" layout={!reduced}>
      <AnimatePresence initial={false}>
        {rows.map((row, index) => (
          <motion.div
            key={row.id}
            layout={!reduced}
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{
              duration: 0.35,
              delay: Math.min(index, 12) * 0.025,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            <ProjectCard row={row} />
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

function ProjectCard({ row }: { row: ContentRecord }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const d = row.data;
  const cover = text(d.cover_url);
  const sector = list(d.sectors)[0];
  const score = row.completeness?.score;

  // Depth on hover: a degree or two of tilt toward the pointer, fine pointers only.
  const tilt = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    const node = ref.current;
    if (!node || event.pointerType !== "mouse") return;
    const box = node.getBoundingClientRect();
    node.style.setProperty("--rx", `${((event.clientY - box.top) / box.height - 0.5) * -4}deg`);
    node.style.setProperty("--ry", `${((event.clientX - box.left) / box.width - 0.5) * 5}deg`);
  };
  const reset = () => {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };

  return (
    <Link
      ref={ref}
      to={`/admin/content/project/${row.id}`}
      className="adm-pcard"
      onPointerMove={tilt}
      onPointerLeave={reset}
    >
      <span className="adm-pcard__media">
        {cover ? (
          <img src={mediaSrc(cover)} alt="" loading="lazy" />
        ) : (
          <span className="adm-pcard__placeholder">
            <AIcon name="image" />
            No cover yet
          </span>
        )}
        <span className="adm-pcard__top">
          <StateBadge state={row.state} />
          {d.featured ? (
            <span className="adm-pcard__featured" title="Featured placement">
              <AIcon name="star" />
            </span>
          ) : null}
        </span>
        {typeof score === "number" ? (
          <span className="adm-pcard__ring adm-onimage">
            <ProgressRing value={score} size={40} label={`${score}% complete`} />
          </span>
        ) : null}
      </span>
      <span className="adm-pcard__body">
        <span className="adm-pcard__name">{row.title || "Untitled project"}</span>
        <span className="adm-pcard__meta">
          {[text(d.city), d.year ? String(d.year) : ""].filter(Boolean).join(" · ") ||
            "Location and year not set"}
        </span>
        <span className="adm-pcard__meta adm-pcard__meta--soft">
          {[text(d.type), sector].filter(Boolean).join(" · ")}
        </span>
        <span className="adm-pcard__foot">
          <ApprovalBadge value={d.client_authorization} />
          <span className="adm-mono">{relativeTime(row.updated_at)}</span>
        </span>
      </span>
    </Link>
  );
}

/* ------------------------------------------------------------------- list */
function ProjectList({ rows }: { rows: ContentRecord[] }) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead>
          <tr>
            <th scope="col">Project</th>
            <th scope="col">Type</th>
            <th scope="col">Publication</th>
            <th scope="col">Client</th>
            <th scope="col">Complete</th>
            <th scope="col">Updated</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const d = row.data;
            const cover = text(d.cover_url);
            return (
              <tr key={row.id}>
                <td>
                  <Link to={`/admin/content/project/${row.id}`} className="adm-plist__cell">
                    {cover ? (
                      <img
                        className="adm-table__thumb"
                        src={mediaSrc(cover)}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <span className="adm-table__thumb adm-plist__nothumb">
                        <AIcon name="image" />
                      </span>
                    )}
                    <span>
                      <span className="adm-table__title">
                        {row.title || "Untitled"}
                        {d.featured ? <AIcon name="star" className="adm-plist__star" /> : null}
                      </span>
                      <span className="adm-table__slug">
                        {[text(d.city), d.year ? String(d.year) : ""].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </Link>
                </td>
                <td>{[text(d.type), list(d.sectors)[0]].filter(Boolean).join(" · ")}</td>
                <td>
                  <StateBadge state={row.state} />
                </td>
                <td>
                  <ApprovalBadge value={d.client_authorization} />
                </td>
                <td>
                  {typeof row.completeness?.score === "number" ? (
                    <ProgressRing value={row.completeness.score} size={34} />
                  ) : null}
                </td>
                <td className="adm-mono">{relativeTime(row.updated_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ board */
function ProjectBoardView({ rows }: { rows: ContentRecord[] }) {
  const columns = STAGES.map((stage) => ({
    ...stage,
    items: rows.filter((row) => row.state !== "archived" && stageOf(row) === stage.key),
  }));
  return (
    <>
      <p className="adm-board__note">
        <AIcon name="info" />
        Stages follow each record: client approval is set in a project&rsquo;s visibility step,
        review and publishing from the project itself. Archived projects are not shown here.
      </p>
      <div className="adm-board">
        {columns.map((column) => (
          <section
            key={column.key}
            className="adm-board__col"
            data-stage={column.key}
            aria-label={column.label}
          >
            <header className="adm-board__head">
              <span className="adm-board__marker" aria-hidden="true" />
              <span>
                <strong>{column.label}</strong>
                <span>{column.hint}</span>
              </span>
              <span className="adm-board__count">{column.items.length}</span>
            </header>
            <ul>
              {column.items.map((row) => (
                <li key={row.id}>
                  <Link to={`/admin/content/project/${row.id}`} className="adm-board__card">
                    {text(row.data.cover_url) ? (
                      <img src={mediaSrc(text(row.data.cover_url))} alt="" loading="lazy" />
                    ) : null}
                    <strong>{row.title || "Untitled"}</strong>
                    <span className="adm-board__meta">
                      {[text(row.data.city), text(row.data.type)].filter(Boolean).join(" · ")}
                    </span>
                    <span className="adm-board__badges">
                      <StateBadge state={row.state} />
                      {typeof row.completeness?.score === "number" ? (
                        <span className="adm-mono">{row.completeness.score}%</span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
              {column.items.length === 0 ? (
                <li className="adm-board__empty">Nothing here</li>
              ) : null}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
