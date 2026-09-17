import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { adminApi } from "../api";

/** Overview. One request, because the console renders these numbers together. */
export default function AdminDashboard() {
  const data = useQuery({ queryKey: ["admin", "dashboard"], queryFn: adminApi.dashboard });

  const drafts = data.data?.content.drafts ?? {};
  const totalDrafts = Object.values(drafts).reduce((sum, n) => sum + n, 0);

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <span className="adm-eyebrow">Console</span>
          <h1 className="adm-title">Overview</h1>
        </div>
      </header>

      {data.isError ? (
        <p className="adm-empty" role="alert">
          Could not load the overview.
        </p>
      ) : null}
      {data.isLoading ? <p className="adm-empty">Loading…</p> : null}

      {data.data ? (
        <>
          <div className="adm-stats">
            <div className="adm-stat">
              <span className="adm-stat__value">{totalDrafts}</span>
              <span className="adm-stat__label">Unpublished items</span>
            </div>
            <div className="adm-stat">
              <span className="adm-stat__value">{data.data.crm.newLeads7d ?? 0}</span>
              <span className="adm-stat__label">New leads, 7 days</span>
            </div>
            <div className="adm-stat">
              <span className="adm-stat__value">{data.data.queues.myOpenTasks ?? 0}</span>
              <span className="adm-stat__label">Your open tasks</span>
            </div>
            <div className="adm-stat">
              <span className="adm-stat__value">{data.data.automation.failedRuns7d ?? 0}</span>
              <span className="adm-stat__label">Failed automations</span>
            </div>
          </div>

          <section className="adm-section">
            <h2 className="adm-section__title">Waiting to be published</h2>
            {totalDrafts === 0 ? (
              <p className="adm-empty">Everything is published.</p>
            ) : (
              <ul className="adm-draftlist">
                {Object.entries(drafts)
                  .filter(([, count]) => count > 0)
                  .map(([type, count]) => (
                    <li key={type}>
                      {/* The dashboard counts journal posts under "journal";
                          the CMS addresses that type as "post". */}
                      <Link
                        to={`/admin/content/${type === "journal" ? "post" : type}`}
                        className="adm-link"
                      >
                        {type}
                      </Link>
                      <span className="adm-mono">{count}</span>
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
