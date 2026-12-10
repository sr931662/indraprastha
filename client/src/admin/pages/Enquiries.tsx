import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { journeys } from "@/data/company";
import { adminApi, type Lead, type LeadStatus } from "../api";
import { useCan } from "../auth";

const STATUS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  unqualified: "Not a fit",
  converted: "Converted",
};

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

/** SQLite returns times without an offset. They are UTC, and must be read as it. */
const at = (iso: string) => new Date(/(Z|[+-]\d\d:?\d\d)$/.test(iso) ? iso : `${iso}Z`);

const when = (iso: string) =>
  at(iso).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const overdue = (lead: Lead) =>
  !lead.first_responded_at &&
  lead.first_response_due_at !== null &&
  at(lead.first_response_due_at) < new Date();

/**
 * Where the website's enquiries arrive.
 *
 * Everything here is read from and written to the CRM: the same records the
 * acknowledgement emails, response deadlines and reports use.
 */
export default function Enquiries() {
  const canWrite = useCan("crm.lead.write");
  const client = useQueryClient();
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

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
  const refresh = () => client.invalidateQueries({ queryKey: ["admin", "leads"] });
  const update = useMutation({
    mutationFn: ({ id, next }: { id: string; next: LeadStatus }) =>
      adminApi.leads.update(id, { status: next }),
    onSuccess: refresh,
  });
  const respond = useMutation({ mutationFn: adminApi.leads.respond, onSuccess: refresh });
  const download = useMutation({
    mutationFn: ({ lead, document }: { lead: string; document: Lead["documents"][number] }) =>
      adminApi.leads.document(lead, document),
  });

  const lead = leads.data?.find((row) => row.id === selected) ?? null;
  const failed = update.error ?? respond.error ?? download.error;

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">Website</span>
          <h1 className="adm-title">Enquiries</h1>
        </div>
      </header>

      <div className="adm-toolbar">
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
      </div>

      {leads.isError ? (
        <p className="adm-empty" role="alert">
          Could not load enquiries. {(leads.error as Error).message}
        </p>
      ) : null}
      {failed ? (
        <p className="adm-empty" role="alert">
          That did not save. {(failed as Error).message}
        </p>
      ) : null}
      {leads.isLoading ? <p className="adm-empty">Loading…</p> : null}
      {leads.data?.length === 0 ? <p className="adm-empty">No enquiries match.</p> : null}

      {leads.data?.length ? (
        <table className="adm-table">
          <thead>
            <tr>
              <th scope="col">From</th>
              <th scope="col">Journey</th>
              <th scope="col">Received</th>
              <th scope="col">Status</th>
              <th scope="col">Reply due</th>
            </tr>
          </thead>
          <tbody>
            {leads.data.map((row) => (
              <tr key={row.id}>
                <td>
                  <button
                    type="button"
                    className="adm-link adm-lead"
                    aria-expanded={row.id === selected}
                    onClick={() => setSelected(row.id === selected ? null : row.id)}
                  >
                    {row.name}
                  </button>
                  <span className="adm-table__slug">{row.company_name ?? row.reference}</span>
                </td>
                <td>{row.enquiry_type}</td>
                <td className="adm-mono">{when(row.created_at)}</td>
                <td>{STATUS[row.status]}</td>
                <td className="adm-mono">
                  {row.first_responded_at
                    ? "Replied"
                    : row.first_response_due_at
                      ? `${overdue(row) ? "Overdue: " : ""}${when(row.first_response_due_at)}`
                      : "None set"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {lead ? (
        <section className="adm-section" aria-label={`Enquiry from ${lead.name}`}>
          <h2 className="adm-section__title">
            {lead.name}, {lead.reference}
          </h2>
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

          {canWrite ? (
            <div className="adm-toolbar">
              <select
                value={lead.status}
                aria-label="Status"
                disabled={update.isPending || lead.status === "converted"}
                onChange={(e) => update.mutate({ id: lead.id, next: e.target.value as LeadStatus })}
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
                  Mark as replied
                </button>
              )}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
