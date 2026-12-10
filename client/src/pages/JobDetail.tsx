import { useState } from "react";
import { useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { env } from "@/lib/env";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Stagger } from "@/motion";
import { PageHero, Section, SectionHead } from "@/components/ui/Blocks";
import { Button, ButtonLink, IconButton } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Chips";
import {
  Field,
  FileDrop,
  FormSuccess,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/Form";
import { EmptyState, SectionLoader } from "@/components/ui/Feedback";
import { JobCard } from "@/components/cards";
import { useApplicationMutation, useJob, useJobs } from "@/hooks";
import { formatDate, relativeDate } from "@/lib/format";
import { toast } from "@/store/toasts";

const EXPERIENCE = ["0–2 years", "2–5 years", "5–8 years", "8–12 years", "12+ years"] as const;

// TODO(practice): confirm these before they are shown with a real vacancy.
const BENEFITS = [
  "Health cover extending to spouse, children and dependent parents",
  "Funded professional certification and study leave",
  "Annual books, courses and conference budget",
  "Scheduled site exposure written into every studio role",
  "Twice-yearly review against named project responsibility",
];

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name"),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[\d\s\-()]{10,16}$/, "Enter a valid phone number"),
  experience: z.string().min(1, "Please choose an option"),
  portfolio: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/.test(v),
      "Enter a valid link",
    ),
  cover: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: job, isPending, isError } = useJob(id);
  const { data: allJobs } = useJobs();
  const [resume, setResume] = useState<File | null>(null);
  const [resumeError, setResumeError] = useState<string | undefined>(undefined);

  const apply = useApplicationMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    if (!resume) {
      setResumeError("Please attach your CV");
      return;
    }
    setResumeError(undefined);

    await apply.mutateAsync(
      {
        role: job?.title ?? "",
        name: values.name,
        email: values.email,
        phone: values.phone,
        experience: values.experience,
        portfolio: values.portfolio ?? "",
        cover: values.cover ?? "",
        resumeName: resume.name,
      },
      {
        onSuccess: () =>
          toast.success(
            "Application received",
            "We review every application within five working days.",
          ),
        onError: () => toast.error("Could not submit", "Please try again in a moment."),
      },
    );
  });

  if (isPending) return <SectionLoader label="Loading role" />;

  if (isError || !job) {
    return (
      <PageTransition>
        <Seo title="Position not found" description="That role could not be found." noIndex />
        <Section>
          <h1 className="sr-only">Not found</h1>
          <EmptyState
            level={2}
            title="Position not found"
            message="This role may have been filled or withdrawn."
          />
          <div className="text-center mt-8">
            <ButtonLink to="/careers" variant="primary" icon="arrow-right">
              See open positions
            </ButtonLink>
          </div>
        </Section>
      </PageTransition>
    );
  }

  const others = (allJobs ?? []).filter((j) => j.id !== job.id).slice(0, 3);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied", "Share this role wherever you like.");
    } catch {
      toast.show("Copy the link", window.location.href);
    }
  };

  return (
    <PageTransition>
      <Seo title={job.title} description={job.summary} path={`/careers/${job.id}`} type="article" />

      <PageHero
        crumbs={[{ label: "Careers", to: "/careers" }, { label: job.title }]}
        eyebrow={job.department}
        title={job.title}
        lead={job.summary}
      >
        <div className="chip-row mb-6 mt-6">
          <Tag>{job.department}</Tag>
          <Tag plain>{job.location}</Tag>
          <Tag plain>{job.type}</Tag>
          <Tag plain>{job.experience}</Tag>
        </div>
        <div className="hero__actions" style={{ marginBottom: 0 }}>
          <ButtonLink to="#apply" variant="primary" size="lg" icon="arrow-right" external>
            Apply for this role
          </ButtonLink>
          <ButtonLink to="/careers" variant="ghost" size="lg">
            All open roles
          </ButtonLink>
        </div>
        <p className="small mt-6">
          Posted {relativeDate(job.posted)} · {formatDate(job.posted)}
        </p>
      </PageHero>

      <Section>
        <div className="detail-layout">
          <div className="detail-body">
            <h2 id="about">About the role</h2>
            <p>{job.about}</p>

            <h2 id="responsibilities">Responsibilities</h2>
            <ul>
              {job.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>

            <h2 id="requirements">Requirements</h2>
            <ul>
              {job.requirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>

            <h2 id="preferred">Preferred skills</h2>
            <ul>
              {job.preferred.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>

            {env.showSamples ? (
              <>
                <h2 id="benefits">Benefits</h2>
                <ul>
                  {BENEFITS.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>

          <aside className="detail-aside">
            <div className="aside-card aside-card--glass">
              <h3>Role summary</h3>
              <ul className="aside-list">
                {[
                  ["Department", job.department],
                  ["Location", job.location],
                  ["Type", job.type],
                  ["Experience", job.experience],
                  ["Range", job.salary],
                  ["Posted", formatDate(job.posted)],
                ].map(([k, v]) => (
                  <li key={k}>
                    <span className="k">{k}</span>
                    <span className="v">{v}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              className="aside-card"
              style={{ background: "var(--green-tint)", borderColor: "var(--green-line)" }}
            >
              <h3 style={{ color: "var(--green)" }}>Ready to apply?</h3>
              <p className="small" style={{ marginBottom: 16 }}>
                Portfolio matters more than a covering letter. Send work you actually drew or built.
              </p>
              <ButtonLink to="#apply" variant="primary" size="sm" block external>
                Apply now
              </ButtonLink>
            </div>

            <div className="aside-card">
              <h3>Share this role</h3>
              <div className="flex gap-2">
                <IconButton name="linkedin" label="Share on LinkedIn" onClick={copyLink} />
                <IconButton name="twitter" label="Share on X" onClick={copyLink} />
                <IconButton name="mail" label="Copy link" onClick={copyLink} />
              </div>
            </div>
          </aside>
        </div>
      </Section>

      {/* ---------------------------------------------------- application -- */}
      <Section tone="tint" narrow id="apply">
        <SectionHead
          align="center"
          eyebrow="Application"
          title={`Apply for ${job.title}`}
          lead="Five minutes. We read every application ourselves — there is no filtering software between you and the team."
        />

        <div className="apply-panel">
          {apply.isSuccess ? (
            <FormSuccess
              title="Application received"
              message={`Thank you for applying for ${job.title}. We review every application ourselves and will respond within five working days — including if the answer is no.`}
            >
              <div className="flex gap-3 flex-wrap flex-center">
                <ButtonLink to="/careers" variant="ghost" size="sm">
                  See other roles
                </ButtonLink>
                <ButtonLink to="/about" variant="ghost" size="sm">
                  About the practice
                </ButtonLink>
              </div>
            </FormSuccess>
          ) : (
            <form className="form" onSubmit={onSubmit} noValidate>
              <div className="form-row">
                <Field label="Full name" htmlFor="apName" required error={errors.name?.message}>
                  <TextInput
                    id="apName"
                    placeholder="Your full name"
                    autoComplete="name"
                    {...register("name")}
                  />
                </Field>
                <Field label="Email" htmlFor="apEmail" required error={errors.email?.message}>
                  <TextInput
                    id="apEmail"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    {...register("email")}
                  />
                </Field>
              </div>

              <div className="form-row">
                <Field label="Phone" htmlFor="apPhone" required error={errors.phone?.message}>
                  <TextInput
                    id="apPhone"
                    type="tel"
                    placeholder="+91 90000 00000"
                    autoComplete="tel"
                    {...register("phone")}
                  />
                </Field>
                <Field
                  label="Years of experience"
                  htmlFor="apExp"
                  required
                  error={errors.experience?.message}
                >
                  <SelectInput
                    id="apExp"
                    placeholder="Select…"
                    options={EXPERIENCE}
                    {...register("experience")}
                  />
                </Field>
              </div>

              <Field label="Resume / CV" htmlFor="apResume" required error={resumeError}>
                <FileDrop
                  id="apResume"
                  accept=".pdf,.doc,.docx"
                  onFile={(file) => {
                    setResume(file);
                    if (file) setResumeError(undefined);
                  }}
                  error={resumeError}
                />
              </Field>

              <Field
                label="Portfolio link"
                htmlFor="apPortfolio"
                error={errors.portfolio?.message}
                hint="Optional for engineering roles, expected for design roles."
              >
                <TextInput
                  id="apPortfolio"
                  type="url"
                  placeholder="behance.net/yourwork or a Drive link"
                  {...register("portfolio")}
                />
              </Field>

              <Field label="Covering note" htmlFor="apCover">
                <TextArea
                  id="apCover"
                  rows={5}
                  placeholder="Tell us about one project you owned end to end — what went wrong and what you did about it."
                  {...register("cover")}
                />
              </Field>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                block
                icon="arrow-right"
                loading={apply.isPending}
              >
                Submit application
              </Button>

              <p className="small text-center" style={{ margin: 0 }}>
                Demonstration prototype — nothing is uploaded or transmitted.
              </p>
            </form>
          )}
        </div>
      </Section>

      <Section>
        <SectionHead
          eyebrow="Also hiring"
          title="Other open roles"
          action={
            <ButtonLink to="/careers" variant="ghost" icon="arrow-right">
              All positions
            </ButtonLink>
          }
        />
        <Stagger className="job-list">
          {others.map((item) => (
            <JobCard key={item.id} job={item} />
          ))}
        </Stagger>
      </Section>
    </PageTransition>
  );
}
