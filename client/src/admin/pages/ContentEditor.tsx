import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/http";
import { Field } from "../Field";
import {
  adminApi,
  type ContentField,
  type ContentRecord,
  type DisclosureRow,
  type Revision,
} from "../api";
import { useCan } from "../auth";

/**
 * The content editor.
 *
 * Every field is generated from the type's schema, so this one component edits
 * all eight content types and stays correct when a model gains a column.
 *
 * Publishing state is deliberately NOT a form field. The server exposes it as
 * its own transitions (publish / unpublish / schedule) because each one records
 * a revision and emits an event; making it a dropdown in the form would let a
 * PATCH quietly bypass that.
 */

const VISIBILITY_GROUP = "Public Visibility & Client Approval";

/** Fields in the server's section order; anything undescribed goes last. */
function groupFields(fields: ContentField[], groups: string[]): [string, ContentField[]][] {
  const sections = new Map<string, ContentField[]>(groups.map((g) => [g, []]));
  for (const field of fields) {
    const key = field.group ?? "Other";
    if (!sections.has(key)) sections.set(key, []);
    sections.get(key)!.push(field);
  }
  return [...sections].filter(([, items]) => items.length > 0);
}

/**
 * What the public site shows of this project right now, and why not.
 *
 * Computed by the server from the saved record — the same rules the public API
 * applies — so the console cannot disagree with the website.
 */
function DisclosureSummary({ rows, dirty }: { rows: DisclosureRow[]; dirty: boolean }) {
  const shown = rows.filter((row) => row.public).length;
  return (
    <section className="adm-disclosure" aria-labelledby="disclosure-title">
      <h2 id="disclosure-title" className="adm-revisions__title">
        On the public site
      </h2>
      <p className="adm-disclosure__count">
        <strong>{shown}</strong> of {rows.length} sensitive parts disclosed
      </p>
      <ul className="adm-disclosure__list">
        {rows.map((row) => (
          <li key={row.key} data-public={row.public}>
            <span className="adm-disclosure__mark" aria-hidden="true" />
            <span>
              <span className="adm-disclosure__label">{row.label}</span>
              <span className="adm-disclosure__reason">
                {row.public ? "Shown publicly" : row.reason}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="adm-disclosure__note">
        {dirty
          ? "Reflects the last save. Save to update."
          : "Publishing never discloses these on its own — each needs its switch, and some need approval."}
      </p>
    </section>
  );
}

function stateLabel(state: string): string {
  return (
    {
      draft: "Draft",
      in_review: "In review",
      scheduled: "Scheduled",
      published: "Published",
      archived: "Archived",
    }[state] ?? state
  );
}

export default function ContentEditor() {
  const { entityType = "post", id = "new" } = useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const canWrite = useCan("cms.write");
  const canPublish = useCan("cms.publish");

  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState("");
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const type = useQuery({
    queryKey: ["admin", "content-type", entityType],
    queryFn: () => adminApi.contentTypes.one(entityType),
    staleTime: 5 * 60_000,
  });

  const record = useQuery({
    queryKey: ["admin", "content", entityType, id],
    queryFn: () => adminApi.content.one(entityType, id),
    enabled: !isNew,
  });

  const revisions = useQuery({
    queryKey: ["admin", "revisions", entityType, id],
    queryFn: () => adminApi.content.revisions(entityType, id),
    enabled: !isNew,
  });

  // Seed the form once the record arrives. Keyed on the record's version so a
  // rollback or a publish (both of which bump it) reloads the form, while
  // ordinary refetches do not discard what the editor is typing.
  //
  // The dependency list is deliberately narrow. Adding `record.data` back — as
  // the exhaustive-deps rule would have it — reseeds on every refetch, because
  // the query hands back a new object each time even when nothing changed. A
  // refetch on window focus, or the invalidation that follows a save elsewhere,
  // then wipes whatever is half-typed in the form with no warning. The version
  // is the thing that actually says "this record changed underneath you".
  useEffect(() => {
    if (!record.data) return;
    setDraft(record.data.data);
    setDirty(false);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, record.data?.version]);

  const fields = type.data?.fields ?? [];
  const sections = type.data?.groups ? groupFields(fields, type.data.groups) : null;
  const disclosure = record.data?.disclosure ?? null;

  /** A field named `__error__x` is the JSON control reporting a parse failure. */
  function handleChange(name: string, value: unknown) {
    if (name.startsWith("__error__")) {
      setErrors((prev) => ({ ...prev, [name.replace("__error__", "")]: String(value) }));
      return;
    }
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
    setDraft((prev) => ({ ...prev, [name]: value }));
    setDirty(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      // Only send what the schema says is writable. The record's `data` also
      // carries id, timestamps and state, and the server rejects unknown or
      // read-only keys rather than ignoring them.
      const writable = new Set(fields.map((f) => f.name));
      const payload = Object.fromEntries(
        Object.entries(draft).filter(([key]) => writable.has(key)),
      );

      return isNew
        ? adminApi.content.create(entityType, payload)
        : adminApi.content.update(entityType, id, payload, summary || undefined);
    },
    onSuccess: (saved: ContentRecord) => {
      setDirty(false);
      setSummary("");
      setNotice("Saved.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "content", entityType] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "revisions", entityType, id] });
      if (isNew) navigate(`/admin/content/${entityType}/${saved.id}`, { replace: true });
    },
    onError: (error: unknown) => {
      if (error instanceof ApiError && error.fieldErrors) setErrors(error.fieldErrors);
      setNotice(error instanceof ApiError ? error.message : "Could not save.");
    },
  });

  const transition = useMutation({
    mutationFn: (action: "publish" | "unpublish") =>
      action === "publish"
        ? adminApi.content.publish(entityType, id)
        : adminApi.content.unpublish(entityType, id),
    onSuccess: (_data, action) => {
      setNotice(action === "publish" ? "Published." : "Unpublished.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "content", entityType] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "revisions", entityType, id] });
    },
    onError: (error: unknown) =>
      setNotice(error instanceof ApiError ? error.message : "That did not work."),
  });

  const rollback = useMutation({
    mutationFn: (revisionId: string) => adminApi.content.rollback(revisionId),
    onSuccess: () => {
      setNotice("Rolled back — this is a new version with the old content.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "content", entityType, id] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "revisions", entityType, id] });
    },
  });

  // Warn before losing unsaved work to a tab close or a reload.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const hasBlockingErrors = useMemo(() => Object.keys(errors).length > 0, [errors]);
  const state = record.data?.state ?? "draft";

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <Link to={`/admin/content/${entityType}`} className="adm-back">
            ← {type.data?.label ?? entityType}
          </Link>
          <h1 className="adm-title">
            {isNew ? `New ${type.data?.label ?? "entry"}` : record.data?.title || "Untitled"}
          </h1>
          {!isNew ? (
            <p className="adm-meta">
              <span className="adm-state" data-state={state}>
                {stateLabel(state)}
              </span>
              <span className="adm-mono">v{record.data?.version ?? "—"}</span>
              {record.data?.slug ? <span className="adm-mono">/{record.data.slug}</span> : null}
            </p>
          ) : null}
        </div>

        <div className="adm-actions">
          {!isNew && canPublish ? (
            state === "published" ? (
              <button
                type="button"
                className="adm-btn"
                onClick={() => transition.mutate("unpublish")}
                disabled={transition.isPending}
              >
                Unpublish
              </button>
            ) : (
              <button
                type="button"
                className="adm-btn"
                onClick={() => transition.mutate("publish")}
                disabled={transition.isPending}
              >
                Publish
              </button>
            )
          ) : null}

          {canWrite ? (
            <button
              type="button"
              className="adm-btn adm-btn--primary"
              data-testid="save"
              onClick={() => save.mutate()}
              disabled={save.isPending || hasBlockingErrors || (!dirty && !isNew)}
            >
              {save.isPending ? "Saving…" : dirty || isNew ? "Save" : "Saved"}
            </button>
          ) : null}
        </div>
      </header>

      {notice ? (
        <p className="adm-notice" role="status">
          {notice}
        </p>
      ) : null}
      {hasBlockingErrors ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Fix the highlighted fields before saving.
        </p>
      ) : null}

      {type.isLoading || record.isLoading ? <p className="adm-empty">Loading…</p> : null}

      {/*
        The schema and the record load independently, and the schema usually
        wins. Rendering the form on the schema alone puts live inputs on screen
        before there is anything in them: type into one and the record arrives a
        moment later, seeds the form and silently discards what was typed.
        An editor must not accept edits to content it has not loaded yet.
      */}
      {fields.length > 0 && (isNew || record.data) ? (
        <div className="adm-editor">
          <form
            className={`adm-form${sections ? " adm-form--grouped" : ""}`}
            onSubmit={(event) => event.preventDefault()}
          >
            {sections
              ? sections.map(([group, items]) => (
                  <fieldset
                    key={group}
                    className={`adm-group${group === VISIBILITY_GROUP ? " adm-group--visibility" : ""}`}
                  >
                    <legend className="adm-group__title">{group}</legend>
                    {group === VISIBILITY_GROUP ? (
                      <p className="adm-group__intro">
                        Publishing a project does not disclose everything in it. Each sensitive part
                        stays hidden until its display switch is on — and the client&rsquo;s name,
                        exact location, testimonial, photographs and video also need the
                        client&rsquo;s approval recorded here. Featured and Publish approve nothing.
                      </p>
                    ) : null}
                    <div className="adm-group__grid">
                      {items.map((field) => (
                        <Field
                          key={field.name}
                          field={field}
                          value={draft[field.name]}
                          onChange={handleChange}
                          error={errors[field.name]}
                        />
                      ))}
                    </div>
                  </fieldset>
                ))
              : fields.map((field) => (
                  <Field
                    key={field.name}
                    field={field}
                    value={draft[field.name]}
                    onChange={handleChange}
                    error={errors[field.name]}
                  />
                ))}

            {!isNew ? (
              <div className="adm-field adm-field--wide">
                <label className="adm-field__label" htmlFor="change-summary">
                  Change summary
                  <span className="adm-field__hint"> — shown in the revision history</span>
                </label>
                <input
                  id="change-summary"
                  type="text"
                  value={summary}
                  placeholder="What changed, and why"
                  onChange={(event) => setSummary(event.target.value)}
                />
              </div>
            ) : null}
          </form>

          {!isNew ? (
            <aside className="adm-revisions">
              {disclosure ? <DisclosureSummary rows={disclosure} dirty={dirty} /> : null}
              <h2 className="adm-revisions__title">History</h2>
              {revisions.data?.length ? (
                <ol className="adm-revisions__list">
                  {revisions.data.map((revision: Revision) => (
                    <li key={revision.id} className="adm-revision">
                      <div className="adm-revision__row">
                        <span className="adm-mono">v{revision.version}</span>
                        {revision.is_current ? (
                          <span className="adm-revision__now">current</span>
                        ) : null}
                      </div>
                      <p className="adm-revision__summary">
                        {revision.change_summary ?? "No summary"}
                      </p>
                      <p className="adm-revision__by">
                        {revision.author_label} ·{" "}
                        {new Date(revision.created_at).toLocaleDateString()}
                      </p>
                      {!revision.is_current && canWrite ? (
                        <button
                          type="button"
                          className="adm-link"
                          onClick={() => rollback.mutate(revision.id)}
                          disabled={rollback.isPending}
                        >
                          Restore this version
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="adm-empty">No revisions yet.</p>
              )}
            </aside>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
