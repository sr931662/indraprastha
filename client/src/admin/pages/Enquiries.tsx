import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { journeys } from "@/data/company";
import { ApiError } from "@/lib/http";
import { adminApi, type Lead, type LeadStatus } from "../api";
import { useCan } from "../auth";
import { AIcon, EmptyState, Segmented, Skeleton, asDate, notify, relativeTime } from "../ui";

const STATUS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  unqualified: "Not a fit",
  converted: "Converted",
};
const STAGES = Object.keys(STATUS) as LeadStatus[];

/** Field names as stored, in the words the form used. */
const ANSWER: Record<string, string> = {
  designation: "Designation",
  service: "Service",
  project_location: "Project location",
  project_scope: "Approximate size",
  configuration: "Configuration",
  contact_time: "Best time to call",
  site_visit: "Site visit",
};

const when = (iso: string) =>
  asDate(iso).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const overdue = (lead: Lead) =>
  !lead.first_responded_at &&
  lead.first_response_due_at !== null &&
  asDate(lead.first_response_due_at) < new Date();

/**
 * Priority is derived, never typed in: an enquiry past its reply deadline is
 * urgent, one awaiting a first reply is due, the rest are in hand.
 */
function priority(lead: Lead): { label: string; tone: string } | null {
  if (lead.status === "converted" || lead.status === "unqualified") return null;
  if (overdue(lead)) return { label: "Overdue", tone: "danger" };
  if (!lead.first_responded_at) return { label: "Reply due", tone: "warn" };
  return null;
}

type View = "table" | "board";

/**
 * Where the website's enquiries arrive.
 *
 * Everything here is read from and written to the CRM: the same records the
 * acknowledgement emails, response deadlines and reports use.
 */
export default function Enquiries() {
  const canWrite = useCan("crm.lead.write");
  const client = useQueryClient();
  const reduced = useReducedMotion();
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("table");
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const leads = useQuery({
    queryKey: ["admin", "leads", type, status],
    queryFn: () =>
      adminApi.leads.list({
        enquiry_type: type || undefined,
        status_filter: status || undefined,
      }),
    placeholderData: keepPreviousData,
    // New enquiries should appear without anyone pressing reload.
    refetchInterval: 60_000,
  });
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["admin", "leads"] });
    void client.invalidateQueries({ queryKey: ["admin", "overview"] });
  };
  const failed = (error: unknown) =>
    notify.error(
      "That did not save",
      error instanceof ApiError ? error.message : (error as Error)?.message,
    );
  const update = useMutation({
    mutationFn: ({ id, next }: { id: string; next: LeadStatus }) =>
      adminApi.leads.update(id, { status: next }),
    onSuccess: (lead) => {
      notify.success(`Moved to ${STATUS[lead.status]}`, lead.name);
      refresh();
    },
    onError: failed,
  });
  const respond = useMutation({
    mutationFn: adminApi.leads.respond,
    onSuccess: () => {
      notify.success("Marked as replied");
      refresh();
    },
    onError: failed,
  });
  const download = useMutation({
    mutationFn: ({ lead, document }: { lead: string; document: Lead["documents"][number] }) =>
      adminApi.leads.document(lead, document),
    onError: failed,
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (leads.data ?? []).filter(
      (row) =>
        !term ||
        [row.name, row.email, row.reference, row.company_name ?? "", row.phone].some((v) =>
          v.toLowerCase().includes(term),
        ),
    );
  }, [leads.data, search]);
  const lead = leads.data?.find((row) => row.id === selected) ?? null;

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">Pipeline</span>
          <h1 className="adm-title">Enquiries</h1>
          <p className="adm-subtitle">
            {leads.data
              ? `${leads.data.length} enquiries · ${leads.data.filter((l) => priority(l)?.tone === "danger").length} overdue`
              : "Everything the website's forms send to the studio."}
          </p>
        </div>
        <Segmented
          id="leads-view"
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: "table", label: "Table", icon: "list" },
            { value: "board", label: "Board", icon: "kanban" },
          ]}
        />
      </header>

      <div className="adm-toolbar">
        <label className="adm-search">
          <AIcon name="search" />
          <input
            type="search"
            placeholder="Search name, email, company or reference…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search enquiries"
          />
        </label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          aria-label="Filter by journey"
        >
          <option value="">All journeys</option>
          {journeys.map((journey) => (
            <option key={journey.id} value={journey.enquiryType}>
              {journey.name}
            </option>
          ))}
        </select>
        {view === "table" ? (
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">Any status</option>
            {Object.entries(STATUS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {leads.isError ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Could not load enquiries. {(leads.error as Error).message}
        </p>
      ) : null}

      {leads.isLoading ? (
        <div className="adm-card adm-card__body">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={22} width={`${90 - i * 8}%`} />
          ))}
        </div>
      ) : null}

      {leads.data && rows.length === 0 ? (
        <div className="adm-card">
          <EmptyState
            title={leads.data.length ? "No enquiry matches" : "No enquiries yet"}
            text={
              leads.data.length
                ? "Try another search or filter."
                : "Enquiries from the website's forms arrive here."
            }
          />
        </div>
      ) : null}

      {rows.length && view === "table" ? (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th scope="col">From</th>
                <th scope="col">Journey</th>
                <th scope="col">Received</th>
                <th scope="col">Status</th>
                <th scope="col">Priority</th>
                <th scope="col">Reply due</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const p = priority(row);
                return (
                  <tr key={row.id} data-selected={row.id === selected}>
                    <td>
                      <button
                        type="button"
                        className="adm-table__title adm-lead"
                        aria-expanded={row.id === selected}
                        onClick={() => setSelected(row.id)}
                      >
                        {row.name}
                      </button>
                      <span className="adm-table__slug">{row.company_name ?? row.reference}</span>
                    </td>
                    <td>{row.enquiry_type}</td>
                    <td className="adm-mono">{when(row.created_at)}</td>
                    <td>
                      <span className="adm-lstage" data-stage={row.status}>
                        {STATUS[row.status]}
                      </span>
                    </td>
                    <td>
                      {p ? (
                        <span className="adm-badge" data-tone={p.tone}>
                          {p.label}
                        </span>
                      ) : (
                        <span className="adm-mono">—</span>
                      )}
                    </td>
                    <td className="adm-mono">
                      {row.first_responded_at
                        ? "Replied"
                        : row.first_response_due_at
                          ? when(row.first_response_due_at)
                          : "None set"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {rows.length && view === "board" ? (
        <div className="adm-board adm-board--leads">
          {STAGES.map((stage) => {
            const items = rows.filter((row) => row.status === stage);
            // Converting creates a deal and belongs to the sales pipeline.
            const accepts = canWrite && stage !== "converted";
            return (
              <section
                key={stage}
                className="adm-board__col"
                data-stage={stage}
                data-drop={dragging !== null && accepts}
                aria-label={STATUS[stage]}
                onDragOver={(event) => {
                  if (dragging && accepts) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const moved = leads.data?.find((l) => l.id === dragging);
                  setDragging(null);
                  if (moved && accepts && moved.status !== stage && moved.status !== "converted") {
                    update.mutate({ id: moved.id, next: stage });
                  }
                }}
              >
                <header className="adm-board__head">
                  <span className="adm-board__marker" aria-hidden="true" />
                  <span>
                    <strong>{STATUS[stage]}</strong>
                  </span>
                  <span className="adm-board__count">{items.length}</span>
                </header>
                <ul>
                  {items.map((row) => {
                    const p = priority(row);
                    return (
                      <li key={row.id}>
                        <button
                          type="button"
                          className="adm-board__card"
                          draggable={canWrite && row.status !== "converted"}
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = "move";
                            setDragging(row.id);
                          }}
                          onDragEnd={() => setDragging(null)}
                          onClick={() => setSelected(row.id)}
                        >
                          <strong>{row.name}</strong>
                          <span className="adm-board__meta">
                            {row.company_name ?? row.enquiry_type}
                          </span>
                          <span className="adm-board__badges">
                            {p ? (
                              <span className="adm-badge" data-tone={p.tone}>
                                {p.label}
                              </span>
                            ) : null}
                            <span className="adm-mono">{relativeTime(row.created_at)}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {items.length === 0 ? <li className="adm-board__empty">Nothing here</li> : null}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}

      {/* -------------------------------------------------------- drawer */}
      <AnimatePresence>
        {lead ? (
          <>
            <motion.div
              className="adm-drawer__scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
            />
            <motion.aside
              className="adm-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={`Enquiry from ${lead.name}`}
              initial={reduced ? { opacity: 0 } : { x: "100%" }}
              animate={reduced ? { opacity: 1 } : { x: 0 }}
              exit={reduced ? { opacity: 0 } : { x: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 40 }}
              onKeyDown={(event) => event.key === "Escape" && setSelected(null)}
            >
              <header className="adm-drawer__head">
                <div>
                  <span className="adm-eyebrow">{lead.reference}</span>
                  <h2 className="adm-drawer__title">{lead.name}</h2>
                  <span className="adm-lstage" data-stage={lead.status}>
                    {STATUS[lead.status]}
                  </span>
                </div>
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--icon"
                  onClick={() => setSelected(null)}
                  aria-label="Close"
                  autoFocus
                >
                  <AIcon name="close" />
                </button>
              </header>

              <div className="adm-drawer__body">
                <dl className="adm-answers">
                  {[
                    [
                      "Phone",
                      <a key="p" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>
                        {lead.phone}
                      </a>,
                    ],
                    [
                      "Email",
                      <a key="e" href={`mailto:${lead.email}`}>
                        {lead.email}
                      </a>,
                    ],
                    ["Organisation", lead.company_name],
                    ["Journey", lead.enquiry_type],
                    ["Project type", lead.project_type],
                    ["Interested in", lead.interest_ref],
                    ...Object.entries(lead.meta).map(([key, value]) => [
                      ANSWER[key] ?? key,
                      value === true ? "Requested" : String(value),
                    ]),
                    ["Sent from", lead.source_detail],
                    ["Campaign", Object.values(lead.utm).join(", ")],
                  ]
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                      <div key={String(label)}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                </dl>
                <p className="adm-message">{lead.message}</p>

                {lead.documents.length ? (
                  <ul className="adm-draftlist">
                    {lead.documents.map((document) => (
                      <li key={document.id}>
                        <button
                          type="button"
                          className="adm-link adm-lead"
                          disabled={download.isPending}
                          onClick={() => download.mutate({ lead: lead.id, document })}
                        >
                          {document.original_filename}
                        </button>
                        <span className="adm-mono">{Math.ceil(document.size_bytes / 1024)} KB</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <h3 className="adm-section__title">Activity</h3>
                <ol className="adm-history">
                  <li>
                    <span>Received through the website</span>
                    <time>{when(lead.created_at)}</time>
                  </li>
                  {lead.first_response_due_at ? (
                    <li data-tone={overdue(lead) ? "danger" : undefined}>
                      <span>First reply {overdue(lead) ? "was due" : "due"}</span>
                      <time>{when(lead.first_response_due_at)}</time>
                    </li>
                  ) : null}
                  {lead.first_responded_at ? (
                    <li data-tone="ok">
                      <span>Replied</span>
                      <time>{when(lead.first_responded_at)}</time>
                    </li>
                  ) : null}
                  <li>
                    <span>Current stage: {STATUS[lead.status]}</span>
                  </li>
                </ol>
              </div>

              {canWrite ? (
                <footer className="adm-drawer__foot">
                  <select
                    value={lead.status}
                    aria-label="Status"
                    disabled={update.isPending || lead.status === "converted"}
                    onChange={(e) =>
                      update.mutate({ id: lead.id, next: e.target.value as LeadStatus })
                    }
                  >
                    {Object.entries(STATUS).map(([value, label]) => (
                      // Converting creates a deal and belongs to the sales pipeline.
                      <option key={value} value={value} disabled={value === "converted"}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {lead.first_responded_at ? null : (
                    <button
                      type="button"
                      className="adm-btn adm-btn--primary"
                      disabled={respond.isPending}
                      onClick={() => respond.mutate(lead.id)}
                    >
                      <AIcon name="check" />
                      Mark as replied
                    </button>
                  )}
                </footer>
              ) : null}
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
