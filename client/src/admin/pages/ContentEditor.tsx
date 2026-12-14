import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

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
import { navFor } from "../nav";
import { AIcon, ProgressRing, StateBadge, notify, relativeTime } from "../ui";

/**
 * The content editor.
 *
 * Every field is generated from the type's schema, so this one component edits
 * every content type and stays correct when a model gains a column. Types the
 * server describes in sections (projects) become a guided, step-by-step form;
 * the rest are a single sheet.
 *
 * Publishing state is deliberately NOT a form field. The server exposes it as
 * its own transitions (publish / unpublish / schedule) because each one records
 * a revision and emits an event; making it a dropdown in the form would let a
 * PATCH quietly bypass that.
 *
 * Work in progress is kept in this browser as you type and offered back if the
 * tab closes before saving. It is not autosaved to the server: every server
 * save is a revision in the history, and a revision per keystroke would bury
 * the real ones.
 */

const VISIBILITY_GROUP = "Public Visibility & Client Approval";
const PUBLICATION_GROUP = "Publication";

const SECTION_HELP: Record<string, string> = {
  "Project identity":
    "What the project is called and how it is classified. Name, type and year appear on every card.",
  "Design & architecture":
    "The thinking behind the work: philosophy, approach and the design challenge, at a high level.",
  "Project specifications":
    "Area, duration and status. Each is shown publicly only when switched on in step 09.",
  "Client & location":
    "City is always public. The client's name and exact address need approval; requirements stay internal.",
  "Project story":
    "The overview, a public summary of the brief, and the highlights a visitor should remember.",
  "Scope & execution": "What the studio was responsible for, and how it was delivered.",
  "Gallery & media":
    "The cover, the gallery and any walkthrough. Photos are published only with media approval.",
  "Results & testimonials":
    "Outcomes and the client's own words — never confidential figures, never invented quotes.",
  [VISIBILITY_GROUP]:
    "Decide what the website may show. Every sensitive part is hidden until switched on and, where needed, approved.",
  [PUBLICATION_GROUP]:
    "Review, publish, schedule or take the project down. Publishing never approves disclosure on its own.",
};

/** Fields in the server's section order; anything undescribed goes last. */
function groupFields(fields: ContentField[], groups: string[]): [string, ContentField[]][] {
  const sections = new Map<string, ContentField[]>(groups.map((g) => [g, []]));
  for (const field of fields) {
    const key = field.group ?? "Other";
    if (!sections.has(key)) sections.set(key, []);
    sections.get(key)!.push(field);
  }
  return [...sections];
}

function filled(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.values(value).some((v) => filled(v));
  if (typeof value === "boolean") return value;
  return true;
}

/** Required means "the server will refuse without it" — the slug is generated. */
const isRequired = (field: ContentField) =>
  field.required && field.control !== "slug" && field.control !== "boolean";

/* --------------------------------------------------------- local drafts */
interface LocalDraft {
  draft: Record<string, unknown>;
  version: number | null;
  savedAt: string;
}
const localKey = (type: string, id: string) => `ind.admin.draft.${type}.${id}`;
function readLocal(type: string, id: string): LocalDraft | null {
  try {
    return JSON.parse(localStorage.getItem(localKey(type, id)) ?? "null") as LocalDraft | null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------ disclosure */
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

/* ================================================================= editor */
export default function ContentEditor() {
  const { entityType = "post", id = "new" } = useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reduced = useReducedMotion();
  const [params, setParams] = useSearchParams();

  const canWrite = useCan("cms.write");
  const canPublish = useCan("cms.publish");

  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState("");
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [restorable, setRestorable] = useState<LocalDraft | null>(null);
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));
  const [when, setWhen] = useState("");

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
    const local = readLocal(entityType, id);
    setRestorable(local && local.version === record.data.version ? local : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, record.data?.version]);

  // A new record has nothing to seed from, but may have work left in this browser.
  useEffect(() => {
    if (isNew) setRestorable(readLocal(entityType, "new"));
  }, [isNew, entityType]);

  // Keep unsaved work in this browser, a moment after typing stops.
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      const entry: LocalDraft = {
        draft,
        version: record.data?.version ?? null,
        savedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(localKey(entityType, id), JSON.stringify(entry));
      } catch {
        /* storage full or blocked: the beforeunload warning still protects the work */
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [draft, dirty, entityType, id, record.data?.version]);

  const fields = useMemo(() => type.data?.fields ?? [], [type.data]);
  const sections = useMemo(
    () =>
      type.data?.groups
        ? groupFields(fields, type.data.groups).filter(([, items]) => items.length)
        : null,
    [fields, type.data?.groups],
  );
  const step = Math.min(
    Math.max(0, Number(params.get("step") ?? 1) - 1),
    Math.max(0, (sections?.length ?? 1) - 1),
  );

  const goTo = useCallback(
    (index: number) => {
      setVisited((prev) => new Set(prev).add(index));
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("step", String(index + 1));
          return next;
        },
        { replace: true },
      );
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    },
    [setParams, reduced],
  );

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

  const clearLocal = () => {
    localStorage.removeItem(localKey(entityType, id));
    setRestorable(null);
  };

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
      setNotice(null);
      clearLocal();
      notify.success(
        isNew ? "Created" : "Saved",
        saved.title ? `“${saved.title}” — version ${saved.version}` : undefined,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "content", entityType] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "revisions", entityType, id] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      if (isNew)
        navigate(`/admin/content/${entityType}/${saved.id}?step=${step + 1}`, { replace: true });
    },
    onError: (error: unknown) => {
      if (error instanceof ApiError && error.fieldErrors) setErrors(error.fieldErrors);
      const message = error instanceof ApiError ? error.message : "Could not save.";
      setNotice(message);
      notify.error("Not saved", message);
    },
  });

  /** Check what the server would refuse, and take the editor to it. */
  const attemptSave = useCallback(() => {
    if (save.isPending) return;
    const missing = fields.filter((f) => isRequired(f) && !filled(draft[f.name]));
    if (missing.length) {
      setErrors((prev) => ({
        ...prev,
        ...Object.fromEntries(missing.map((f) => [f.name, "Required before saving."])),
      }));
      const first = missing[0]!;
      const at = sections?.findIndex(([, items]) => items.some((f) => f.name === first.name)) ?? -1;
      if (at >= 0) goTo(at);
      notify.error("A few fields are needed", missing.map((f) => f.label ?? f.name).join(", "));
      return;
    }
    save.mutate();
  }, [draft, fields, goTo, save, sections]);

  // Ctrl/Cmd+S saves.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (canWrite && (dirty || isNew)) attemptSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attemptSave, canWrite, dirty, isNew]);

  const transition = useMutation({
    mutationFn: (action: "publish" | "unpublish" | "schedule") =>
      action === "publish"
        ? adminApi.content.publish(entityType, id)
        : action === "unpublish"
          ? adminApi.content.unpublish(entityType, id)
          : adminApi.content.schedule(entityType, id, new Date(when).toISOString()),
    onSuccess: (_data, action) => {
      notify.success(
        action === "publish" ? "Published" : action === "unpublish" ? "Unpublished" : "Scheduled",
        action === "schedule" ? new Date(when).toLocaleString() : undefined,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "content", entityType] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "revisions", entityType, id] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    },
    onError: (error: unknown) =>
      notify.error("That did not work", error instanceof ApiError ? error.message : undefined),
  });

  const rollback = useMutation({
    mutationFn: (revisionId: string) => adminApi.content.rollback(revisionId),
    onSuccess: () => {
      notify.success("Restored", "This is a new version with the old content.");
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
  const typeLabel = navFor(`/admin/content/${entityType}`)?.label ?? type.data?.label ?? entityType;
  const ready = fields.length > 0 && (isNew || record.data);

  /* ----------------------------------------------------- section status */
  const status = useMemo(
    () =>
      (sections ?? []).map(([group, items], index) => {
        const content = items.filter(
          (f) => f.control !== "boolean" && f.audience !== "control" && f.name !== "slug",
        );
        const done = content.filter((f) => filled(draft[f.name])).length;
        const missing = items.some((f) => isRequired(f) && !filled(draft[f.name]));
        const invalid = items.some((f) => errors[f.name]);
        const reviewOnly =
          content.length === 0 || group === VISIBILITY_GROUP || group === PUBLICATION_GROUP;
        const complete =
          !missing && !invalid && (reviewOnly ? visited.has(index) : done / content.length >= 0.6);
        return { group, done, total: content.length, missing, invalid, complete };
      }),
    [sections, draft, errors, visited],
  );
  const completeCount = status.filter((s) => s.complete).length;

  const saveButton = canWrite ? (
    <button
      type="button"
      className="adm-btn adm-btn--primary"
      data-testid="save"
      onClick={attemptSave}
      disabled={save.isPending || hasBlockingErrors || (!dirty && !isNew)}
    >
      <AIcon name="save" />
      {save.isPending ? "Saving…" : isNew ? "Create draft" : dirty ? "Save draft" : "Saved"}
    </button>
  ) : null;

  const publishControls =
    !isNew && canPublish ? (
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
          className="adm-btn adm-btn--gold"
          onClick={() => transition.mutate("publish")}
          disabled={transition.isPending || dirty}
          title={dirty ? "Save your changes before publishing" : undefined}
        >
          <AIcon name="check-circle" />
          Publish
        </button>
      )
    ) : null;

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <Link to={`/admin/content/${entityType}`} className="adm-back">
            <AIcon name="arrow-left" size={14} />
            {typeLabel}
          </Link>
          <h1 className="adm-title">
            {isNew
              ? `New ${typeLabel.replace(/s$/, "").toLowerCase()}`
              : record.data?.title || "Untitled"}
          </h1>
          {!isNew ? (
            <p className="adm-meta">
              <StateBadge state={state} />
              <span className="adm-mono">v{record.data?.version ?? "—"}</span>
              {record.data?.slug ? <span className="adm-mono">/{record.data.slug}</span> : null}
              {dirty ? (
                <span className="adm-badge" data-tone="copper">
                  Unsaved changes
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
        <div className="adm-actions">
          {publishControls}
          {saveButton}
        </div>
      </header>

      <AnimatePresence>
        {restorable ? (
          <motion.div
            className="adm-restore"
            initial={reduced ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
          >
            <AIcon name="clock" />
            <span>
              Unsaved work from {relativeTime(restorable.savedAt)} was kept in this browser.
            </span>
            <button
              type="button"
              className="adm-btn adm-btn--sm adm-btn--primary"
              onClick={() => {
                setDraft(restorable.draft);
                setDirty(true);
                setRestorable(null);
                notify.success("Restored your unsaved work", "Save to keep it.");
              }}
            >
              Restore
            </button>
            <button
              type="button"
              className="adm-btn adm-btn--sm adm-btn--ghost"
              onClick={clearLocal}
            >
              Discard
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {notice ? (
        <p className="adm-notice adm-notice--error" role="alert">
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
      {ready && sections ? (
        <div className="adm-wizard">
          {/* ------------------------------------------------------ steps */}
          <nav className="adm-steps" aria-label="Form sections">
            <div className="adm-steps__progress">
              <span>
                <strong>{completeCount}</strong> of {sections.length} sections complete
              </span>
              <span className="adm-progress">
                <span style={{ width: `${(completeCount / sections.length) * 100}%` }} />
              </span>
            </div>
            <ol>
              {sections.map(([group], index) => {
                const s = status[index]!;
                return (
                  <li key={group}>
                    <button
                      type="button"
                      className="adm-steps__item"
                      aria-current={index === step ? "step" : undefined}
                      data-state={
                        s.invalid || s.missing ? "attention" : s.complete ? "done" : "open"
                      }
                      onClick={() => goTo(index)}
                    >
                      <span className="adm-steps__num">
                        {s.complete && !s.invalid ? (
                          <AIcon name="check" />
                        ) : (
                          String(index + 1).padStart(2, "0")
                        )}
                      </span>
                      <span className="adm-steps__text">
                        <span className="adm-steps__title">{group}</span>
                        <span className="adm-steps__meta">
                          {s.invalid || s.missing
                            ? "Needs attention"
                            : s.total
                              ? `${s.done} of ${s.total} filled`
                              : visited.has(index)
                                ? "Reviewed"
                                : "Review"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* ---------------------------------------------------- section */}
          <form className="adm-step" onSubmit={(event) => event.preventDefault()}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={reduced ? false : { opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: -18 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                <header
                  className="adm-step__head"
                  data-visibility={sections[step]![0] === VISIBILITY_GROUP}
                >
                  <span className="adm-step__num">{String(step + 1).padStart(2, "0")}</span>
                  <div>
                    <h2 className="adm-step__title">{sections[step]![0]}</h2>
                    {SECTION_HELP[sections[step]![0]] ? (
                      <p className="adm-step__help">{SECTION_HELP[sections[step]![0]]}</p>
                    ) : null}
                  </div>
                </header>

                {sections[step]![0] === PUBLICATION_GROUP && !isNew ? (
                  <PublicationPanel
                    record={record.data}
                    entityType={entityType}
                    canPublish={canPublish}
                    dirty={dirty}
                    when={when}
                    setWhen={setWhen}
                    busy={transition.isPending}
                    onAction={(action) => transition.mutate(action)}
                  />
                ) : null}

                <div
                  className={`adm-group__grid${sections[step]![0] === VISIBILITY_GROUP ? " adm-step__grid--visibility" : ""}`}
                >
                  {sections[step]![1].map((field) => (
                    <Field
                      key={field.name}
                      field={field}
                      value={draft[field.name]}
                      onChange={handleChange}
                      error={errors[field.name]}
                      cover={typeof draft.cover_url === "string" ? draft.cover_url : undefined}
                    />
                  ))}
                  {sections[step]![0] === PUBLICATION_GROUP && !isNew ? (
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
                </div>
              </motion.div>
            </AnimatePresence>

            <footer className="adm-step__foot">
              <button
                type="button"
                className="adm-btn"
                onClick={() => goTo(step - 1)}
                disabled={step === 0}
              >
                <AIcon name="arrow-left" />
                Previous
              </button>
              <span className="adm-step__pos">
                Step {step + 1} of {sections.length}
              </span>
              {saveButton}
              {step < sections.length - 1 ? (
                <button
                  type="button"
                  className="adm-btn adm-btn--primary"
                  onClick={() => goTo(step + 1)}
                >
                  Next
                  <AIcon name="arrow-right" />
                </button>
              ) : null}
            </footer>
          </form>

          {/* ------------------------------------------------------ aside */}
          <EditorAside
            isNew={isNew}
            record={record.data}
            dirty={dirty}
            revisions={revisions.data}
            canWrite={canWrite}
            rollbackBusy={rollback.isPending}
            onRollback={(rid) => rollback.mutate(rid)}
          />
        </div>
      ) : null}

      {ready && !sections ? (
        <div className="adm-editor">
          <form className="adm-form" onSubmit={(event) => event.preventDefault()}>
            {fields.map((field) => (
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
          <EditorAside
            isNew={isNew}
            record={record.data}
            dirty={dirty}
            revisions={revisions.data}
            canWrite={canWrite}
            rollbackBusy={rollback.isPending}
            onRollback={(rid) => rollback.mutate(rid)}
          />
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------ publication */
function PublicationPanel({
  record,
  entityType,
  canPublish,
  dirty,
  when,
  setWhen,
  busy,
  onAction,
}: {
  record: ContentRecord | undefined;
  entityType: string;
  canPublish: boolean;
  dirty: boolean;
  when: string;
  setWhen: (value: string) => void;
  busy: boolean;
  onAction: (action: "publish" | "unpublish" | "schedule") => void;
}) {
  if (!record) return null;
  const live = record.state === "published";
  const publicPath = entityType === "project" && record.slug ? `/work/${record.slug}` : null;
  return (
    <div className="adm-pubpanel">
      <div className="adm-pubpanel__state">
        <span className="adm-pubpanel__label">Current state</span>
        <StateBadge state={record.state} />
        {record.published_at ? (
          <span className="adm-mono">
            First published {new Date(record.published_at).toLocaleDateString()}
          </span>
        ) : null}
        {record.scheduled_for ? (
          <span className="adm-mono">
            Scheduled for {new Date(record.scheduled_for).toLocaleString()}
          </span>
        ) : null}
        {live && publicPath ? (
          <a className="adm-link" href={publicPath} target="_blank" rel="noopener noreferrer">
            View on the website ↗
          </a>
        ) : null}
      </div>
      {canPublish ? (
        <div className="adm-pubpanel__actions">
          {live ? (
            <button
              type="button"
              className="adm-btn"
              onClick={() => onAction("unpublish")}
              disabled={busy}
            >
              Unpublish
            </button>
          ) : (
            <>
              <button
                type="button"
                className="adm-btn adm-btn--gold"
                onClick={() => onAction("publish")}
                disabled={busy || dirty}
              >
                <AIcon name="check-circle" />
                Publish now
              </button>
              <span className="adm-pubpanel__or">or schedule</span>
              <input
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                aria-label="Publish at"
              />
              <button
                type="button"
                className="adm-btn"
                onClick={() => onAction("schedule")}
                disabled={busy || dirty || !when || new Date(when) <= new Date()}
              >
                <AIcon name="calendar" />
                Schedule
              </button>
            </>
          )}
          {dirty ? (
            <p className="adm-pubpanel__note">
              Save your changes first — publishing uses the saved version.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="adm-pubpanel__note">Publishing needs the publish permission.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ aside */
function EditorAside({
  isNew,
  record,
  dirty,
  revisions,
  canWrite,
  rollbackBusy,
  onRollback,
}: {
  isNew: boolean;
  record: ContentRecord | undefined;
  dirty: boolean;
  revisions: Revision[] | undefined;
  canWrite: boolean;
  rollbackBusy: boolean;
  onRollback: (id: string) => void;
}) {
  const asideRef = useRef<HTMLElement>(null);
  if (isNew) {
    return (
      <aside className="adm-revisions">
        <h2 className="adm-revisions__title">Getting started</h2>
        <p className="adm-disclosure__note">
          Fill in the essentials and create the draft. Nothing is public until it is published — and
          even then, sensitive details stay hidden until approved.
        </p>
      </aside>
    );
  }
  const completeness = record?.completeness;
  return (
    <aside className="adm-revisions" ref={asideRef}>
      {completeness ? (
        <section className="adm-quality" aria-labelledby="quality-title">
          <h2 id="quality-title" className="adm-revisions__title">
            Case study quality
          </h2>
          <div className="adm-quality__row">
            <ProgressRing value={completeness.score} size={56} stroke={5} />
            <p>
              {completeness.missing.length
                ? `${completeness.missing.length} thing${completeness.missing.length === 1 ? "" : "s"} would make it stronger.`
                : "Complete. Every part of a strong case study is here."}
            </p>
          </div>
          {completeness.missing.length ? (
            <ul className="adm-quality__missing">
              {completeness.missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {record?.disclosure ? <DisclosureSummary rows={record.disclosure} dirty={dirty} /> : null}

      <section aria-labelledby="history-title">
        <h2 id="history-title" className="adm-revisions__title">
          History
        </h2>
        {revisions?.length ? (
          <ol className="adm-revisions__list">
            {revisions.map((revision: Revision) => (
              <li key={revision.id} className="adm-revision">
                <div className="adm-revision__row">
                  <span className="adm-mono">v{revision.version}</span>
                  {revision.is_current ? <span className="adm-revision__now">current</span> : null}
                </div>
                <p className="adm-revision__summary">{revision.change_summary ?? "No summary"}</p>
                <p className="adm-revision__by">
                  {revision.author_label} · {relativeTime(revision.created_at)}
                </p>
                {!revision.is_current && canWrite ? (
                  <button
                    type="button"
                    className="adm-link"
                    onClick={() => onRollback(revision.id)}
                    disabled={rollbackBusy}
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
      </section>
    </aside>
  );
}
