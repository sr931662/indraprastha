import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { contactApi } from "@/api";
import { Field, SelectInput, TextArea, TextInput } from "@/components/ui/Form";
import { type JourneyId, journeys } from "@/data/company";
import { useCompany, useEnquiryMutation, useServices, useTurnkeyProjects } from "@/hooks";
import { env } from "@/lib/env";
import { enquiryOrigin } from "@/lib/origin";
import type { EnquiryPayload } from "@/types";
import { Arrow } from "./Arrow";

const PROJECT_TYPES = [
  "Residential",
  "Commercial",
  "Healthcare",
  "Education",
  "Government or public",
  "Industrial",
  "Interior",
  "Land or layout",
  "Other",
] as const;

const CONTACT_TIMES = ["Any time", "Morning", "Afternoon", "Evening"] as const;

const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const FILE_TYPES = [".pdf", ".jpg", ".jpeg", ".png", ".webp", ".dwg"];

const text = z.string().trim();
const base = z.object({
  name: text.min(2, "Please enter your name"),
  phone: text.regex(/^[+]?[\d\s\-()]{10,16}$/, "Enter a phone number with at least 10 digits"),
  email: text.email("Enter a valid email address"),
  company: text,
  designation: text,
  service: text,
  projectType: text,
  projectLocation: text,
  projectScope: text,
  project: text,
  configuration: text,
  contactTime: text,
  siteVisit: z.boolean(),
  message: text.max(3500, "Please keep this under 3,500 characters"),
  website: z.string(),
});
type Values = z.infer<typeof base>;

const needsMessage = "Tell us a little more, in a sentence or two";

/** Each journey asks for what that conversation needs, and nothing else. */
const SCHEMAS: Record<JourneyId, z.ZodType<Values, Values>> = {
  services: base.extend({
    service: text.min(1, "Choose a service, or “Not sure yet”"),
    projectLocation: text.min(2, "Where is the project? A city or locality is enough"),
    message: base.shape.message.min(20, needsMessage),
  }),
  property: base,
  corporate: base.extend({
    company: text.min(2, "Enter your organisation's name"),
    projectType: text.min(1, "Choose a category"),
    projectLocation: text.min(2, "Where is the project? A city or locality is enough"),
    message: base.shape.message.min(20, needsMessage),
  }),
};

const EMPTY: Values = {
  name: "",
  phone: "",
  email: "",
  company: "",
  designation: "",
  service: "",
  projectType: "",
  projectLocation: "",
  projectScope: "",
  project: "",
  configuration: "",
  contactTime: "Any time",
  siteVisit: false,
  message: "",
  website: "",
};

/** Only answers belonging to the chosen journey are sent. */
function payloadFor(journey: JourneyId, v: Values, submissionId: string): EnquiryPayload {
  const fields: Record<JourneyId, (keyof Values)[]> = {
    services: ["service", "projectType", "projectLocation", "projectScope"],
    property: ["project", "configuration", "contactTime", "siteVisit"],
    corporate: ["company", "designation", "projectType", "projectLocation"],
  };
  const picked = Object.fromEntries(
    fields[journey].map((key) => [key, v[key]] as const).filter(([, value]) => value),
  );
  return {
    name: v.name,
    phone: v.phone,
    email: v.email,
    message:
      v.message ||
      `${v.siteVisit ? "Site visit requested" : "Property enquiry"}${v.project ? ` for ${v.project}` : ""}.`,
    enquiryType: journeys.find((j) => j.id === journey)!.enquiryType,
    ...picked,
    website: v.website || undefined,
    submissionId,
    origin: enquiryOrigin(),
  };
}

function mailDraft(to: string, payload: EnquiryPayload): string {
  const skip = new Set(["message", "submissionId", "origin", "website"]);
  const lines = Object.entries(payload)
    .filter(([key, value]) => !skip.has(key) && value)
    .map(([key, value]) => `${key.replace(/([A-Z])/g, " $1").toLowerCase()}: ${String(value)}`);
  const body = `${payload.message}\n\n${lines.join("\n")}`;
  return `mailto:${to}?subject=${encodeURIComponent(`${payload.enquiryType} enquiry from ${payload.name}`)}&body=${encodeURIComponent(body)}`;
}

function fileProblem(files: File[]): string | null {
  if (files.length > MAX_FILES) return `Attach up to ${MAX_FILES} documents.`;
  for (const file of files) {
    if (!FILE_TYPES.some((ext) => file.name.toLowerCase().endsWith(ext)))
      return `${file.name} is not a PDF, JPG, PNG, WebP or DWG file.`;
    if (file.size > MAX_BYTES) return `${file.name} is larger than 10 MB.`;
  }
  return null;
}

export interface EnquiryFormProps {
  journey?: JourneyId;
  /** Hide the journey choice where the page has already made it. */
  fixed?: boolean;
  service?: string;
  /** A development or project by name. */
  project?: string;
  configurations?: string[];
  siteVisit?: boolean;
}

type Outcome =
  | { kind: "sent"; reference: string; notAttached: string[] }
  | { kind: "draft"; href: string }
  | { kind: "unconnected" };

/**
 * One form, three conversations.
 *
 * What happens on submit depends on what exists, and the form never claims more
 * than happened: a server records it and returns a reference; with no server
 * but a known address it opens a written email; with neither it says so.
 */
export function EnquiryForm({
  journey: initial = "services",
  fixed = false,
  service,
  project,
  configurations,
  siteVisit = false,
}: EnquiryFormProps) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const { contact } = useCompany();
  const { data: services } = useServices();
  const { data: developments } = useTurnkeyProjects();
  const enquiry = useEnquiryMutation();

  const [journey, setJourney] = useState<JourneyId>(initial);
  const [files, setFiles] = useState<File[]>([]);
  const [attaching, setAttaching] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const submission = useRef(crypto.randomUUID());
  // State is a render behind; two quick presses would both get past it.
  const sending = useRef(false);
  const result = useRef<HTMLDivElement>(null);

  const resolver = useMemo(() => zodResolver(SCHEMAS[journey]), [journey]);
  const {
    register,
    handleSubmit,
    clearErrors,
    formState: { errors },
  } = useForm<Values>({
    resolver,
    defaultValues: { ...EMPTY, service: service ?? "", project: project ?? "", siteVisit },
  });

  const documentsError = fileProblem(files);
  const busy = enquiry.isPending || attaching;

  const onSubmit = handleSubmit(async (values) => {
    if (sending.current || documentsError) return;
    const payload = payloadFor(journey, values, submission.current);

    const finish = (next: Outcome) => {
      setOutcome(next);
      requestAnimationFrame(() => result.current?.focus());
    };

    if (env.useMocks) {
      if (!contact.email) return finish({ kind: "unconnected" });
      const href = mailDraft(contact.email, payload);
      finish({ kind: "draft", href });
      window.location.assign(href);
      return;
    }

    sending.current = true;
    const saved = await enquiry.mutateAsync(payload).catch(() => null);
    if (!saved) {
      sending.current = false;
      return;
    }

    // The enquiry is safe from here on. A document that fails is reported, and
    // never turns a received enquiry into an error.
    setAttaching(true);
    const notAttached: string[] = [];
    for (const file of journey === "property" ? [] : files) {
      await contactApi.attach(submission.current, file).catch(() => notAttached.push(file.name));
    }
    setAttaching(false);
    sending.current = false;
    submission.current = crypto.randomUUID();
    finish({ kind: "sent", reference: saved.reference, notAttached });
  });

  if (outcome) {
    return (
      <div ref={result} className="enquiry__result" role="status" tabIndex={-1}>
        {outcome.kind === "sent" ? (
          <>
            <h3>Your enquiry has been received.</h3>
            <p>
              Your reference is <strong>{outcome.reference}</strong>. Please quote it if you contact
              us again.
            </p>
            {outcome.notAttached.length ? (
              <p>
                These documents did not upload: {outcome.notAttached.join(", ")}.
                {contact.email ? (
                  <>
                    {" "}
                    Please email them to <a href={`mailto:${contact.email}`}>{contact.email}</a>.
                  </>
                ) : null}
              </p>
            ) : null}
          </>
        ) : outcome.kind === "draft" ? (
          <>
            <h3>Your enquiry is ready to send.</h3>
            <p>
              It should have opened in your email app, addressed to us. If nothing opened,{" "}
              <a href={outcome.href}>open the draft again</a>.
              {files.length ? " Please attach your documents to the email." : ""}
            </p>
          </>
        ) : (
          <>
            <h3>This form is not connected yet.</h3>
            <p>
              Nothing has been sent or stored. Until online enquiries open, please visit us at{" "}
              {contact.address}.
            </p>
          </>
        )}
        <button type="button" className="action" onClick={() => setOutcome(null)}>
          {outcome.kind === "sent" ? "Send another enquiry" : "Back to the form"}
        </button>
      </div>
    );
  }

  const error = (name: keyof Values) => errors[name]?.message;
  const props = (name: keyof Values) => ({
    id: id(name),
    error: error(name),
    ...register(name),
  });

  const documents = (
    <div className={`field${documentsError ? " has-error" : ""}`}>
      <label htmlFor={id("documents")}>Documents</label>
      <input
        id={id("documents")}
        type="file"
        multiple
        accept={FILE_TYPES.join(",")}
        aria-describedby={id("documents-hint")}
        aria-invalid={documentsError ? true : undefined}
        onChange={(event) => setFiles([...(event.target.files ?? [])])}
      />
      <span id={id("documents-hint")} className="field__hint">
        Optional. Up to {MAX_FILES} files of 10 MB each: PDF, JPG, PNG, WebP or DWG.
      </span>
      {documentsError ? (
        <span className="field__error" role="alert" style={{ display: "flex" }}>
          {documentsError}
        </span>
      ) : null}
    </div>
  );

  return (
    <form className="enquiry" onSubmit={onSubmit} noValidate aria-label="Enquiry">
      {fixed ? null : (
        <fieldset className="enquiry__journeys">
          <legend>What is this about?</legend>
          {journeys.map((item) => (
            <label key={item.id} data-on={journey === item.id}>
              <input
                type="radio"
                name={id("journey")}
                value={item.id}
                checked={journey === item.id}
                onChange={() => {
                  setJourney(item.id);
                  clearErrors();
                }}
              />
              <span className="enquiry__journey">{item.name}</span>
              <span className="enquiry__blurb">{item.blurb}</span>
            </label>
          ))}
        </fieldset>
      )}

      {journey === "corporate" ? (
        <div className="enquiry__pair">
          <Field label="Organisation" htmlFor={id("company")} required error={error("company")}>
            <TextInput autoComplete="organization" {...props("company")} />
          </Field>
          <Field label="Your designation" htmlFor={id("designation")}>
            <TextInput autoComplete="organization-title" {...props("designation")} />
          </Field>
        </div>
      ) : null}

      <Field
        label={journey === "corporate" ? "Contact person" : "Full name"}
        htmlFor={id("name")}
        required
        error={error("name")}
      >
        <TextInput autoComplete="name" {...props("name")} />
      </Field>
      <div className="enquiry__pair">
        <Field label="Phone" htmlFor={id("phone")} required error={error("phone")}>
          <TextInput type="tel" autoComplete="tel" {...props("phone")} />
        </Field>
        <Field label="Email" htmlFor={id("email")} required error={error("email")}>
          <TextInput type="email" autoComplete="email" {...props("email")} />
        </Field>
      </div>

      {journey === "services" ? (
        <>
          <div className="enquiry__pair">
            <Field label="Service" htmlFor={id("service")} required error={error("service")}>
              <SelectInput
                placeholder="Choose a service"
                options={[...(services ?? []).map((s) => s.name), "Not sure yet"]}
                {...props("service")}
              />
            </Field>
            <Field label="Project type" htmlFor={id("projectType")}>
              <SelectInput
                placeholder="Choose, if you know"
                options={PROJECT_TYPES}
                {...props("projectType")}
              />
            </Field>
          </div>
          <div className="enquiry__pair">
            <Field
              label="Project location"
              htmlFor={id("projectLocation")}
              required
              error={error("projectLocation")}
            >
              <TextInput {...props("projectLocation")} />
            </Field>
            <Field
              label="Approximate size"
              htmlFor={id("projectScope")}
              hint="Plot or built-up area, or number of floors"
            >
              <TextInput {...props("projectScope")} />
            </Field>
          </div>
        </>
      ) : null}

      {journey === "property" ? (
        <>
          <div className="enquiry__pair">
            <Field
              label="Development or area"
              htmlFor={id("project")}
              hint={project ? undefined : "A development, a locality or a type of property"}
            >
              <TextInput list={id("developments")} {...props("project")} />
              <datalist id={id("developments")}>
                {(developments ?? []).map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </Field>
            <Field label="Configuration" htmlFor={id("configuration")}>
              {configurations?.length ? (
                <SelectInput
                  placeholder="Any"
                  options={configurations}
                  {...props("configuration")}
                />
              ) : (
                <TextInput placeholder="For example, 3 BHK or plot" {...props("configuration")} />
              )}
            </Field>
          </div>
          <div className="enquiry__pair">
            <Field label="Best time to call" htmlFor={id("contactTime")}>
              <SelectInput options={CONTACT_TIMES} {...props("contactTime")} />
            </Field>
            <label className="enquiry__check">
              <input type="checkbox" {...register("siteVisit")} />
              <span>I would like to visit the site</span>
            </label>
          </div>
        </>
      ) : null}

      {journey === "corporate" ? (
        <div className="enquiry__pair">
          <Field
            label="Project category"
            htmlFor={id("projectType")}
            required
            error={error("projectType")}
          >
            <SelectInput
              placeholder="Choose a category"
              options={PROJECT_TYPES}
              {...props("projectType")}
            />
          </Field>
          <Field
            label="Project location"
            htmlFor={id("projectLocation")}
            required
            error={error("projectLocation")}
          >
            <TextInput {...props("projectLocation")} />
          </Field>
        </div>
      ) : null}

      <Field
        label={
          journey === "corporate"
            ? "Requirement"
            : journey === "property"
              ? "Message"
              : "Your project"
        }
        htmlFor={id("message")}
        required={journey !== "property"}
        error={error("message")}
      >
        <TextArea rows={4} {...props("message")} />
      </Field>

      {journey === "property" ? null : documents}

      {/* A trap for scripts. Off-screen, unlabelled for people, never focused. */}
      <div className="enquiry__trap" aria-hidden="true">
        <input type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      {enquiry.isError ? (
        <p className="enquiry__failed" role="alert">
          {enquiry.error instanceof Error && enquiry.error.message
            ? enquiry.error.message
            : "The enquiry did not send."}{" "}
          Your answers are still here, so you can try again.
        </p>
      ) : null}

      <div className="enquiry__send">
        <button type="submit" className="action action--solid" disabled={busy}>
          {attaching ? "Uploading documents" : enquiry.isPending ? "Sending" : "Send enquiry"}{" "}
          <Arrow />
        </button>
        <p>
          We use these details only to answer you. See our <Link to="/privacy">privacy notice</Link>
          .
        </p>
      </div>
    </form>
  );
}
