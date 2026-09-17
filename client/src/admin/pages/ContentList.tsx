import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { adminApi, type ContentRecord } from "../api";
import { useCan } from "../auth";

const STATES = ["", "draft", "in_review", "scheduled", "published", "archived"] as const;

const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ContentList() {
  const { entityType = "post" } = useParams();
  const canWrite = useCan("cms.write");

  const [state, setState] = useState<string>("");
  const [search, setSearch] = useState("");

  const type = useQuery({
    queryKey: ["admin", "content-type", entityType],
    queryFn: () => adminApi.contentTypes.one(entityType),
    staleTime: 5 * 60_000,
  });

  const rows = useQuery({
    queryKey: ["admin", "content", entityType, state, search],
    queryFn: () => adminApi.content.list(entityType, { state: state || undefined, q: search || undefined }),
    // Keeps the previous page on screen while a filter change is in flight,
    // instead of blanking the table on every keystroke.
    placeholderData: keepPreviousData,
  });

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">Content</span>
          <h1 className="adm-title">{type.data?.label ?? entityType}</h1>
        </div>

        {canWrite ? (
          <Link to={`/admin/content/${entityType}/new`} className="adm-btn adm-btn--primary">
            New {type.data?.label ?? "entry"}
          </Link>
        ) : null}
      </header>

      <div className="adm-toolbar">
        <input
          type="search"
          placeholder="Search by title…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search content"
        />
        <select value={state} onChange={(event) => setState(event.target.value)} aria-label="Filter by state">
          {STATES.map((value) => (
            <option key={value || "all"} value={value}>
              {value ? STATE_LABEL[value] : "All states"}
            </option>
          ))}
        </select>
      </div>

      {rows.isError ? (
        <p className="adm-empty" role="alert">
          Could not load content. {String((rows.error as Error)?.message ?? "")}
        </p>
      ) : null}

      {rows.isLoading ? <p className="adm-empty">Loading…</p> : null}

      {rows.data && rows.data.length === 0 ? (
        <p className="adm-empty">
          Nothing here yet.
          {canWrite ? " Use “New” above to create the first entry." : ""}
        </p>
      ) : null}

      {rows.data && rows.data.length > 0 ? (
        <table className="adm-table">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">State</th>
              <th scope="col">Version</th>
              <th scope="col">Updated</th>
              <th scope="col" className="adm-table__right">
                <span className="adm-sr">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.data.map((row: ContentRecord) => (
              <tr key={row.id}>
                <td>
                  <Link to={`/admin/content/${entityType}/${row.id}`} className="adm-table__title">
                    {row.title || row.slug || "Untitled"}
                  </Link>
                  {row.slug ? <span className="adm-table__slug">/{row.slug}</span> : null}
                </td>
                <td>
                  <span className="adm-state" data-state={row.state}>
                    {STATE_LABEL[row.state] ?? row.state}
                  </span>
                </td>
                <td className="adm-mono">v{row.version}</td>
                <td className="adm-mono">{formatDate(row.updated_at)}</td>
                <td className="adm-table__right">
                  <Link to={`/admin/content/${entityType}/${row.id}`} className="adm-link">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}
