import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";

import { DISTRICT, portfolioScene } from "@/components/maquette/scenes";
import { adminApi, type ActivityItem, type Overview, type PendingItem } from "../api";
import { hasPermission, useAuth } from "../auth";
import { BarList, ColumnChart } from "../Charts";
import { Maquette3D } from "../Maquette3D";
import { QUICK_CREATE } from "../nav";
import {
  AIcon,
  type AdminIconName,
  EmptyState,
  ProgressRing,
  Skeleton,
  StateBadge,
  relativeTime,
} from "../ui";
import { mediaSrc } from "@/lib/media";

/**
 * The command centre.
 *
 * One request (`/admin/overview`) feeds the whole screen. Every number is read
 * from the database; a section the user has no permission for is absent from
 * the response and so absent here, and an empty studio shows empty states —
 * never sample figures.
 */

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const weekLabel = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

const LEAD_STAGE: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  unqualified: "Not a fit",
  converted: "Converted",
};

export default function Dashboard() {
  const reduced = useReducedMotion();
  const { user, permissions } = useAuth();
  const [category, setCategory] = useState<string | null>(null);

  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: adminApi.overview,
    staleTime: 30_000,
    refetchInterval: 120_000,
  });
  const data = overview.data;
  const scene = useMemo(() => (category ? portfolioScene(category) : DISTRICT), [category]);
  const firstName = (user?.full_name ?? "").split(/\s+/)[0];
  const quick = QUICK_CREATE.filter((item) => hasPermission(permissions, item.permission));
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const rise = (index: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { delay: 0.04 * index, duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="adm-dash">
      {/* ------------------------------------------------------------ hero */}
      <section className="adm-hero" aria-labelledby="dash-title">
        <div className="adm-hero__copy">
          <span className="adm-hero__date">{today}</span>
          <h1 id="dash-title" className="adm-hero__title">
            {greeting()}
            {firstName ? `, ${firstName}` : ""}.
          </h1>
          <p className="adm-hero__lead">{summaryLine(data)}</p>

          {quick.length ? (
            <div className="adm-hero__actions">
              {quick.slice(0, 4).map((item, index) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`adm-btn ${index === 0 ? "adm-btn--gold" : "adm-hero__ghost"}`}
                >
                  <AIcon name={item.icon} />
                  {item.label}
                </Link>
              ))}
            </div>
          ) : null}

          <Announcements data={data} />
        </div>

        <div className="adm-hero__model">
          <Maquette3D
            scene={scene}
            label="The studio's architectural model of a district: homes, a campus and a commercial tower"
          />
          {data?.content?.categories.length ? (
            <div className="adm-hero__legend">
              <span className="adm-hero__legendtitle">Portfolio by category</span>
              <BarList
                rows={data.content.categories.slice(0, 4)}
                unit="projects"
                focused={category}
                onFocusRow={setCategory}
              />
            </div>
          ) : null}
        </div>
      </section>

      {overview.isError ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Could not load the overview. {(overview.error as Error).message}
        </p>
      ) : null}

      {/* ----------------------------------------------------------- KPIs */}
      <section className="adm-kpis" aria-label="Business overview">
        {overview.isLoading
          ? Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="adm-kpi">
                <Skeleton height={14} width="50%" />
                <Skeleton height={34} width="40%" />
              </div>
            ))
          : kpis(data).map((kpi, index) => (
              <motion.div key={kpi.label} className="adm-kpi" data-tone={kpi.tone} {...rise(index)}>
                <span className="adm-kpi__icon">
                  <AIcon name={kpi.icon} />
                </span>
                <span className="adm-kpi__label">{kpi.label}</span>
                <span className="adm-kpi__value">{kpi.value.toLocaleString()}</span>
                {kpi.note ? <span className="adm-kpi__note">{kpi.note}</span> : null}
              </motion.div>
            ))}
      </section>

      {/* ------------------------------------------------------ analytics */}
      <section className="adm-dash__grid adm-dash__grid--3" aria-label="Performance analytics">
        {data?.enquiries ? (
          <article className="adm-card">
            <header className="adm-card__head">
              <h2 className="adm-card__title">Enquiries</h2>
              <span className="adm-card__hint">Per week, last 12 weeks</span>
            </header>
            <div className="adm-card__body">
              <ColumnChart
                title="Enquiries received per week"
                unit="enquiries"
                data={data.enquiries.byWeek.map((w) => ({
                  key: w.week,
                  label: weekLabel(w.week),
                  value: w.count,
                }))}
              />
            </div>
          </article>
        ) : null}
        {data?.content ? (
          <article className="adm-card">
            <header className="adm-card__head">
              <h2 className="adm-card__title">Publishing</h2>
              <span className="adm-card__hint">Items published per week</span>
            </header>
            <div className="adm-card__body">
              <ColumnChart
                title="Content items published per week"
                unit="published"
                data={data.content.publicationsByWeek.map((w) => ({
                  key: w.week,
                  label: weekLabel(w.week),
                  value: w.count,
                }))}
              />
            </div>
          </article>
        ) : null}
        {data?.enquiries ? (
          <article className="adm-card">
            <header className="adm-card__head">
              <h2 className="adm-card__title">Enquiry stages</h2>
              <span className="adm-card__hint">All enquiries by status</span>
            </header>
            <div className="adm-card__body">
              {data.enquiries.total ? (
                <BarList
                  unit="enquiries"
                  rows={Object.entries(data.enquiries.byStatus).map(([status, count]) => ({
                    label: LEAD_STAGE[status] ?? status,
                    count,
                  }))}
                />
              ) : (
                <EmptyState
                  title="No enquiries yet"
                  text="Enquiries from the website will appear here."
                />
              )}
            </div>
          </article>
        ) : null}
      </section>

      {/* ------------------------------------------------- work + activity */}
      <section className="adm-dash__grid adm-dash__grid--work">
        {data?.pending ? <PendingActions pending={data.pending} /> : null}
        {data?.activity ? <ActivityFeed items={data.activity} /> : null}
        {data?.achievements ? <Achievements a={data.achievements} /> : null}
      </section>
    </div>
  );
}

/* ----------------------------------------------------------------- pieces */

function summaryLine(data: Overview | undefined): string {
  if (!data) return "Gathering the studio's latest work…";
  const parts: string[] = [];
  if (data.content) {
    const p = data.content.projects;
    parts.push(`${p.published} of ${p.total} projects live`);
    if (p.inReview) parts.push(`${p.inReview} in review`);
  }
  if (data.enquiries) parts.push(`${data.enquiries.pending} enquiries awaiting a reply`);
  return parts.length ? `${parts.join(" · ")}.` : "Here is where the studio stands today.";
}

function Announcements({ data }: { data: Overview | undefined }) {
  if (!data) return null;
  const notes: { icon: AdminIconName; text: string; to: string }[] = [];
  if (data.enquiries?.pending)
    notes.push({
      icon: "mail",
      text: `${data.enquiries.pending} enquiries need a first reply`,
      to: "/admin/enquiries",
    });
  if (data.content?.projects.awaitingClient)
    notes.push({
      icon: "shield-check",
      text: `${data.content.projects.awaitingClient} projects are awaiting client approval`,
      to: "/admin/content/project",
    });
  if (data.pending?.mediaAwaitingApproval.length)
    notes.push({
      icon: "image",
      text: `${data.pending.mediaAwaitingApproval.length} galleries await media approval`,
      to: "/admin/content/project",
    });
  if (!notes.length) return null;
  return (
    <ul className="adm-hero__notes" aria-label="Announcements">
      {notes.map((note) => (
        <li key={note.text}>
          <Link to={note.to}>
            <AIcon name={note.icon} />
            {note.text}
            <AIcon name="arrow-right" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function kpis(data: Overview | undefined) {
  const rows: {
    label: string;
    value: number;
    icon: AdminIconName;
    tone?: string;
    note?: string;
  }[] = [];
  const p = data?.content?.projects;
  if (p && data?.content) {
    rows.push(
      { label: "Total projects", value: p.total, icon: "building", tone: "navy" },
      { label: "Published", value: p.published, icon: "check-circle", tone: "ok" },
      { label: "Ongoing projects", value: p.ongoing, icon: "crane" },
      {
        label: "Drafts",
        value: p.draft,
        icon: "drafting",
        note: p.inReview ? `${p.inReview} in review` : undefined,
      },
    );
  }
  if (data?.enquiries) {
    rows.push(
      { label: "Total enquiries", value: data.enquiries.total, icon: "mail" },
      {
        label: "Pending enquiries",
        value: data.enquiries.pending,
        icon: "clock",
        tone: data.enquiries.pending ? "copper" : undefined,
      },
    );
  }
  if (data?.content) {
    rows.push(
      { label: "Published testimonials", value: data.content.publishedTestimonials, icon: "quote" },
      { label: "Active developments", value: data.content.activeDevelopments, icon: "home" },
    );
  }
  return rows;
}

const PENDING_TABS = [
  { key: "inReview", label: "In review", empty: "Nothing is waiting for review." },
  { key: "incomplete", label: "Incomplete", empty: "Every project record is in good shape." },
  { key: "mediaAwaitingApproval", label: "Media approval", empty: "No galleries await approval." },
  { key: "drafts", label: "Drafts", empty: "No unpublished drafts." },
] as const;

function PendingActions({ pending }: { pending: NonNullable<Overview["pending"]> }) {
  const [tab, setTab] = useState<(typeof PENDING_TABS)[number]["key"]>("inReview");
  const items: PendingItem[] = pending[tab];
  const current = PENDING_TABS.find((t) => t.key === tab)!;
  return (
    <article className="adm-card adm-pending">
      <header className="adm-card__head">
        <h2 className="adm-card__title">Pending actions</h2>
      </header>
      <div className="adm-pending__tabs" role="tablist" aria-label="Pending actions">
        {PENDING_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
          >
            {t.label}
            <span className="adm-pending__count">{pending[t.key].length}</span>
          </button>
        ))}
      </div>
      <div className="adm-card__body" role="tabpanel">
        {items.length ? (
          <ul className="adm-pending__list">
            {items.map((item) => (
              <li key={item.id}>
                <Link to={`/admin/content/project/${item.id}`}>
                  {item.cover ? (
                    <img src={mediaSrc(item.cover)} alt="" loading="lazy" />
                  ) : (
                    <span className="adm-pending__noimg">
                      <AIcon name="building" />
                    </span>
                  )}
                  <span className="adm-pending__text">
                    <strong>{item.title}</strong>
                    <span>
                      {item.missing?.length
                        ? `Missing: ${item.missing.slice(0, 2).join(", ")}${item.missing.length > 2 ? "…" : ""}`
                        : `Updated ${relativeTime(item.updatedAt)}`}
                    </span>
                  </span>
                  {typeof item.score === "number" ? (
                    <ProgressRing value={item.score} size={36} label={`${item.score}% complete`} />
                  ) : (
                    <StateBadge state={item.state} />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="adm-pending__empty">
            <AIcon name="check-circle" />
            {current.empty}
          </p>
        )}
      </div>
    </article>
  );
}

const ACTION_VERB: Record<string, string> = {
  created: "created",
  updated: "updated",
  deleted: "deleted",
  signed_in: "signed in",
  signed_out: "signed out",
};
/** Account events read as a sentence on their own: "Asha signed in". */
const SELF_ACTIONS = new Set(["signed_in", "signed_out"]);
const ENTITY_NAME: Record<string, string> = {
  project: "project",
  turnkey: "development",
  plan: "floor plan",
  service: "service",
  post: "insight",
  job: "job opening",
  page: "page",
  team: "team member",
  credential: "credential",
  testimonial: "testimonial",
  milestone: "milestone",
  lead: "enquiry",
  media: "media file",
  setting: "setting",
  user: "user",
  deal: "deal",
  task: "task",
};
const CONTENT_TYPES = new Set([
  "project",
  "turnkey",
  "plan",
  "service",
  "post",
  "job",
  "page",
  "team",
  "credential",
  "testimonial",
  "milestone",
]);

function ActivityFeed({ items }: { items: ActivityItem[] }) {
  return (
    <article className="adm-card adm-feed">
      <header className="adm-card__head">
        <h2 className="adm-card__title">Recent activity</h2>
      </header>
      <div className="adm-card__body">
        {items.length ? (
          <ol className="adm-feed__list">
            {items.map((item) => {
              const what = ENTITY_NAME[item.entityType] ?? item.entityType;
              const to = CONTENT_TYPES.has(item.entityType)
                ? item.action === "deleted"
                  ? null
                  : `/admin/content/${item.entityType}/${item.entityId}`
                : item.entityType === "lead"
                  ? "/admin/enquiries"
                  : null;
              const self = SELF_ACTIONS.has(item.action);
              const body = (
                <>
                  <span className="adm-feed__who">{item.actor.split("@")[0]}</span>{" "}
                  {ACTION_VERB[item.action] ?? item.action.replace(/_/g, " ")}
                  {self ? null : ` ${what}`}
                  {item.summary && !self ? (
                    <span className="adm-feed__what"> {item.summary}</span>
                  ) : null}
                </>
              );
              return (
                <li key={item.id} data-action={item.action}>
                  <span className="adm-feed__dot" aria-hidden="true" />
                  <p>{to ? <Link to={to}>{body}</Link> : body}</p>
                  <time dateTime={item.at ?? undefined}>{relativeTime(item.at)}</time>
                </li>
              );
            })}
          </ol>
        ) : (
          <EmptyState
            title="A quiet studio"
            text="Changes to content and enquiries will be logged here."
          />
        )}
      </div>
    </article>
  );
}

/* ----------------------------------------------------------- achievements */
interface Badge {
  key: string;
  name: string;
  rule: string;
  progress: number;
  goal: number;
  scope: "You" | "Studio";
  icon: AdminIconName;
}

function badges(a: NonNullable<Overview["achievements"]>): Badge[] {
  const quality = a.averageCompleteness ?? 0;
  return [
    {
      key: "first",
      name: "First Light",
      rule: "Publish your first project",
      progress: Math.min(a.myPublishedProjects, 1),
      goal: 1,
      scope: "You",
      icon: "sparkle",
    },
    {
      key: "curator",
      name: "Project Curator",
      rule: "Publish 10 projects",
      progress: a.myPublishedProjects,
      goal: 10,
      scope: "You",
      icon: "building",
    },
    {
      key: "storyteller",
      name: "Visual Storyteller",
      rule: "10 projects with approved galleries of 3+ images",
      progress: a.approvedGalleries,
      goal: 10,
      scope: "Studio",
      icon: "image",
    },
    {
      key: "consistency",
      name: "Consistency Champion",
      rule: "Publish something every week for 4 weeks",
      progress: a.studioStreakWeeks,
      goal: 4,
      scope: "Studio",
      icon: "flame",
    },
    // An average only means something over enough work, so the studio first
    // qualifies with five published projects, then the average itself counts.
    a.publishedProjectsScored < 5
      ? {
          key: "quality",
          name: "Quality First",
          rule: "Qualify: publish 5 projects, then keep them 85% complete",
          progress: a.publishedProjectsScored,
          goal: 5,
          scope: "Studio",
          icon: "award",
        }
      : {
          key: "quality",
          name: "Quality First",
          rule: "Average 85% completeness across published projects",
          progress: quality,
          goal: 85,
          scope: "Studio",
          icon: "award",
        },
  ];
}

function Medal({ icon, earned }: { icon: AdminIconName; earned: boolean }) {
  return (
    <span className="adm-medal" data-earned={earned}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={`medal-${icon}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f0e0b8" />
            <stop offset="0.5" stopColor="#c6a66b" />
            <stop offset="1" stopColor="#8f7140" />
          </linearGradient>
        </defs>
        <polygon
          points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5"
          fill={earned ? `url(#medal-${icon})` : "none"}
          className="adm-medal__hex"
        />
        <polygon points="32,10 51,21 51,43 32,54 13,43 13,21" className="adm-medal__inner" />
      </svg>
      <AIcon name={icon} className="adm-medal__icon" />
    </span>
  );
}

function Achievements({ a }: { a: NonNullable<Overview["achievements"]> }) {
  const list = badges(a);
  const earned = list.filter((b) => b.progress >= b.goal).length;
  return (
    <article className="adm-card adm-ach">
      <header className="adm-card__head">
        <h2 className="adm-card__title">Milestones</h2>
        <span className="adm-card__hint">
          {earned} of {list.length} earned
        </span>
      </header>
      <div className="adm-card__body">
        <div className="adm-ach__streak">
          <AIcon name="flame" />
          <span>
            Your publishing streak: <strong>{a.myStreakWeeks}</strong> week
            {a.myStreakWeeks === 1 ? "" : "s"}
          </span>
          <span className="adm-ach__studio">Studio: {a.studioStreakWeeks}</span>
        </div>
        <ul className="adm-ach__list">
          {list.map((badge) => {
            const done = badge.progress >= badge.goal;
            const pct = Math.min(100, Math.round((badge.progress / badge.goal) * 100));
            return (
              <li key={badge.key} data-earned={done}>
                <Medal icon={badge.icon} earned={done} />
                <span className="adm-ach__text">
                  <strong>
                    {badge.name}
                    <span className="adm-ach__scope">{badge.scope}</span>
                  </strong>
                  <span>{badge.rule}</span>
                  {done ? (
                    <span className="adm-ach__done">Earned</span>
                  ) : (
                    <span className="adm-progress" aria-label={`${pct}% of the way`}>
                      <span style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="adm-ach__note">
          Milestones count published, client-approved work — never clicks or volume.
        </p>
      </div>
    </article>
  );
}
