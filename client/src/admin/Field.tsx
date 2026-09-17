import type { ContentField } from "./api";

/**
 * Renders one editor control from the server's field description.
 *
 * The whole editor is generated from `/admin/content-types/{type}`, so a column
 * added to a model appears here without anyone editing this file. The
 * alternative — a hand-written form per content type — fails silently: the
 * field simply never shows up, and nobody notices until an editor asks why they
 * cannot set it.
 */

interface FieldProps {
  field: ContentField;
  value: unknown;
  onChange: (name: string, value: unknown) => void;
  error?: string;
}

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

export function Field({ field, value, onChange, error }: FieldProps) {
  const id = `field-${field.name}`;
  const label = labelFor(field.name);
  const set = (next: unknown) => onChange(field.name, next);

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
        </label>
      </div>
    );
  }

  if (field.control === "number") {
    return (
      <div className="adm-field">
        <label className="adm-field__label" htmlFor={id}>
          {label}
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
        {error ? <span className="adm-field__error">{error}</span> : null}
      </div>
    );
  }

  if (field.control === "date" || field.control === "datetime") {
    const type = field.control === "date" ? "date" : "datetime-local";
    const raw = asText(value);
    return (
      <div className="adm-field">
        <label className="adm-field__label" htmlFor={id}>
          {label}
        </label>
        <input
          id={id}
          type={type}
          value={raw ? raw.slice(0, type === "date" ? 10 : 16) : ""}
          onChange={(event) => set(event.target.value || null)}
        />
        {error ? <span className="adm-field__error">{error}</span> : null}
      </div>
    );
  }

  if (field.control === "json" || field.control === "blocks") {
    return (
      <div className="adm-field adm-field--wide">
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <span className="adm-field__hint">
            {field.control === "blocks" ? " — array of {type, text}" : " — JSON"}
          </span>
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
        {error ? <span className="adm-field__error">{error}</span> : null}
      </div>
    );
  }

  if (field.control === "textarea" || field.control === "richtext") {
    return (
      <div className="adm-field adm-field--wide">
        <label className="adm-field__label" htmlFor={id}>
          {label}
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
        {error ? <span className="adm-field__error">{error}</span> : null}
      </div>
    );
  }

  if (field.control === "image") {
    const url = asText(value);
    return (
      <div className="adm-field adm-field--wide">
        <label className="adm-field__label" htmlFor={id}>
          {label}
          <span className="adm-field__hint"> — paste a URL, or copy one from Media</span>
        </label>
        <input id={id} type="url" value={url} onChange={(event) => set(event.target.value)} />
        {url ? (
          <img className="adm-field__preview" src={url} alt="" loading="lazy" />
        ) : null}
        {error ? <span className="adm-field__error">{error}</span> : null}
      </div>
    );
  }

  // text and slug
  return (
    <div className="adm-field">
      <label className="adm-field__label" htmlFor={id}>
        {label}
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
      {error ? <span className="adm-field__error">{error}</span> : null}
    </div>
  );
}
