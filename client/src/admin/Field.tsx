import type { ContentField } from "./api";
import {
  GalleryManager,
  ImageInput,
  ModelInput,
  PairList,
  QuoteInput,
  StringList,
} from "./controls";

/**
 * Renders one editor control from the server's field description.
 *
 * The whole editor is generated from `/admin/content-types/{type}`, so a column
 * added to a model appears here without anyone editing this file. The
 * alternative — a hand-written form per content type — fails silently: the
 * field simply never shows up, and nobody notices until an editor asks why they
 * cannot set it.
 *
 * Where the server describes a field in detail (projects do), its label, help
 * text and audience are shown: an editor should never have to guess whether
 * what they are typing will appear on the public website.
 */

interface FieldProps {
  field: ContentField;
  value: unknown;
  onChange: (name: string, value: unknown) => void;
  error?: string;
  /** The record's cover, so a gallery can mark it and promote an image to it. */
  cover?: string;
}

/**
 * Structured JSON fields with a purpose-built editor. Keyed by column name;
 * the stored shape is unchanged, so the API sees exactly what it saw before.
 */
const STRUCTURED: Record<
  string,
  {
    kind: "gallery" | "strings" | "chips" | "pairs" | "quote";
    keys?: [string, string];
    labels?: [string, string];
    placeholder?: string;
  }
> = {
  gallery: { kind: "gallery" },
  public_highlights: {
    kind: "strings",
    placeholder: "A highlight, e.g. Naturally ventilated courtyard",
  },
  sectors: { kind: "chips", placeholder: "A sector, e.g. Healthcare" },
  highlights: {
    kind: "pairs",
    keys: ["value", "label"],
    labels: ["Figure, e.g. 30%", "What it measures"],
  },
  documents: {
    kind: "pairs",
    keys: ["title", "url"],
    labels: ["Title, e.g. Brochure", "Public URL"],
  },
  quote: { kind: "quote" },
};

/** Turn `author_role` into `Author role`. */
function labelFor(name: string): string {
  const spaced = name.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function asText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

/** JSON columns are edited as text, then parsed on the way out. */
function asJson(value: unknown): string {
  if (value === null || value === undefined) return "";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

const AUDIENCE_LABEL: Record<string, string> = {
  public: "Public",
  approval: "Needs approval",
  internal: "Internal only",
};

/** Who can see this field once the record is published. */
function Audience({ audience }: { audience?: ContentField["audience"] }) {
  if (!audience || !AUDIENCE_LABEL[audience]) return null;
  return (
    <span className="adm-aud" data-aud={audience}>
      {AUDIENCE_LABEL[audience]}
    </span>
  );
}

function Help({ field }: { field: ContentField }) {
  return field.help ? <span className="adm-field__help">{field.help}</span> : null;
}

export function Field({ field, value, onChange, error, cover }: FieldProps) {
  const id = `field-${field.name}`;
  const label = field.label ?? labelFor(field.name);
  const set = (next: unknown) => onChange(field.name, next);
  const errorText = error ? <span className="adm-field__error">{error}</span> : null;

  // Identifiers and foreign keys are shown read-only. Letting an editor type a
  // raw UUID invites a broken reference the form cannot validate; wiring real
  // pickers is a later job, and a disabled field is honest in the meantime.
  if (field.control === "id") {
    return (
      <div className="adm-field adm-field--readonly">
        <label className="adm-field__label" htmlFor={id}>
          {label}
          {field.reference ? <span className="adm-field__hint"> → {field.reference}</span> : null}
        </label>
        <input id={id} value={asText(value)} readOnly disabled />
      </div>
    );
  }

  if (field.control === "boolean") {
    return (
      <div className="adm-field adm-field--inline">
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => set(event.target.checked)}
        />
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
          {field.help ? (
            <span className="adm-field__help adm-field__help--inline">{field.help}</span>
          ) : null}
        </label>
      </div>
    );
  }

  if (field.control === "select") {
    const current = asText(value);
    const known = field.options?.some((option) => option.value === current);
    return (
      <div className={`adm-field${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
        </label>
        <select id={id} value={current} onChange={(event) => set(event.target.value)}>
          {/* A stored value the options do not list is shown, not silently replaced. */}
          {!known ? <option value={current}>{current || "—"}</option> : null}
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  if (field.control === "number") {
    return (
      <div className={`adm-field${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
          {field.required ? <span className="adm-field__req">required</span> : null}
        </label>
        <input
          id={id}
          type="number"
          value={asText(value)}
          required={field.required}
          onChange={(event) =>
            // Empty stays null rather than becoming 0 — "unset" and "zero" are
            // different answers, and a price of 0 is a real one.
            set(event.target.value === "" ? null : Number(event.target.value))
          }
        />
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  if (field.control === "date" || field.control === "datetime") {
    const type = field.control === "date" ? "date" : "datetime-local";
    const raw = asText(value);
    return (
      <div className={`adm-field${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
        </label>
        <input
          id={id}
          type={type}
          value={raw ? raw.slice(0, type === "date" ? 10 : 16) : ""}
          onChange={(event) => set(event.target.value || null)}
        />
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  const structured = field.control === "json" ? STRUCTURED[field.name] : undefined;
  if (structured) {
    return (
      <div className={`adm-field adm-field--wide${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
        </label>
        {structured.kind === "gallery" ? (
          <GalleryManager
            id={id}
            value={value}
            onChange={set}
            cover={cover}
            onCover={(url) => onChange("cover_url", url)}
          />
        ) : structured.kind === "strings" || structured.kind === "chips" ? (
          <StringList
            id={id}
            value={value}
            onChange={set}
            placeholder={structured.placeholder ?? "Add an item"}
            chips={structured.kind === "chips"}
          />
        ) : structured.kind === "pairs" ? (
          <PairList
            id={id}
            value={value}
            onChange={set}
            keys={structured.keys!}
            labels={structured.labels!}
          />
        ) : (
          <QuoteInput id={id} value={value} onChange={set} />
        )}
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  if (field.control === "json" || field.control === "blocks") {
    return (
      <div className={`adm-field adm-field--wide${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
          {field.help ? null : (
            <span className="adm-field__hint">
              {field.control === "blocks" ? " — array of {type, text}" : " — JSON"}
            </span>
          )}
        </label>
        <textarea
          id={id}
          className="adm-field__code"
          rows={field.control === "blocks" ? 14 : 8}
          defaultValue={asJson(value)}
          spellCheck={false}
          onBlur={(event) => {
            const text = event.target.value.trim();
            if (!text) return set(field.control === "blocks" ? [] : null);
            try {
              set(JSON.parse(text));
            } catch {
              // Report rather than discard: silently reverting the editor's
              // work because of a missing comma is the worst possible outcome.
              onChange(`__error__${field.name}`, "That is not valid JSON.");
            }
          }}
        />
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  if (field.control === "textarea" || field.control === "richtext") {
    return (
      <div className={`adm-field adm-field--wide${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
          {field.required ? <span className="adm-field__req">required</span> : null}
        </label>
        <textarea
          id={id}
          rows={field.control === "richtext" ? 10 : 4}
          value={asText(value)}
          required={field.required}
          maxLength={field.maxLength ?? undefined}
          onChange={(event) => set(event.target.value)}
        />
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  if (field.name === "model_url") {
    return (
      <div className={`adm-field adm-field--wide${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
        </label>
        <ModelInput id={id} value={asText(value)} onChange={set} />
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  if (field.control === "image") {
    return (
      <div className={`adm-field adm-field--wide${error ? " adm-field--invalid" : ""}`}>
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <Audience audience={field.audience} />
        </label>
        <ImageInput id={id} value={asText(value)} onChange={set} />
        <Help field={field} />
        {errorText}
      </div>
    );
  }

  // text and slug
  return (
    <div className={`adm-field${error ? " adm-field--invalid" : ""}`}>
      <label className="adm-field__label" htmlFor={id}>
        {label}
        <Audience audience={field.audience} />
        {field.required ? <span className="adm-field__req">required</span> : null}
        {field.control === "slug" ? (
          <span className="adm-field__hint"> — leave blank to generate from the title</span>
        ) : null}
      </label>
      <input
        id={id}
        type="text"
        value={asText(value)}
        required={field.required && field.control !== "slug"}
        maxLength={field.maxLength ?? undefined}
        onChange={(event) => set(event.target.value)}
      />
      <Help field={field} />
      {errorText}
    </div>
  );
}
