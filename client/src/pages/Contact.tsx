import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal } from "@/motion";
import { PageHero, Section, SectionHead } from "@/components/ui/Blocks";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge, Eyebrow } from "@/components/ui/Chips";
import { Tabs } from "@/components/ui/Disclosure";
import {
  Field,
  FormSuccess,
  RadioPills,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/Form";
import { useEnquiryMutation } from "@/hooks";
import { offices } from "@/data/site";
import { BUDGET_BANDS, CONTACT, ENQUIRY_TYPES, PROJECT_TYPE_OPTIONS } from "@/lib/constants";
import { SOCIALS } from "@/components/layout/nav";
import { toast } from "@/store/toasts";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name"),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[\d\s\-()]{10,16}$/, "Enter a valid phone number"),
  company: z.string().trim().optional(),
  enquiryType: z.string().min(1, "Please choose an enquiry type"),
  projectType: z.string().optional(),
  budget: z.string(),
  message: z.string().trim().min(20, "Please tell us a little about the project"),
});

type FormValues = z.infer<typeof schema>;

export default function Contact() {
  const [params] = useSearchParams();
  const enquiry = useEnquiryMutation();

  const presetType = params.get("enquiry");
  const presetProject = params.get("project");

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      budget: BUDGET_BANDS[0],
      enquiryType: "",
      message: presetProject ? `I am interested in ${presetProject}.\n\n` : "",
    },
  });

  // Deep links from a service page or a plan preselect the enquiry type.
  useEffect(() => {
    if (!presetType) return;
    const match = ENQUIRY_TYPES.find((t) => t.toLowerCase() === presetType.toLowerCase());
    if (match) setValue("enquiryType", match);
    else setValue("message", `I would like to discuss ${presetType}.\n\n`);
  }, [presetType, setValue]);

  useEffect(() => {
    if (presetProject) setValue("enquiryType", "Property Enquiry");
  }, [presetProject, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    await enquiry.mutateAsync(values, {
      onSuccess: () => toast.success("Enquiry sent", "We will respond within one working day."),
      onError: () => toast.error("Could not send", "Please try again in a moment."),
    });
  });

  const officeTabs = offices.map((office) => ({
    id: office.id,
    label: `${office.city}${office.label === "Head Office" ? " · HQ" : ""}`,
    content: (
      <div className="contact-panel mt-6">
        <div className="flex items-center gap-3 mb-6">
          <Badge>{office.label}</Badge>
          <span className="mono-label">{office.city}</span>
        </div>

        <div className="contact-info">
          <div className="contact-info__row">
            <span className="contact-info__icon">
              <Icon name="map-pin" />
            </span>
            <div>
              <h3>Address</h3>
              <p>{office.address}</p>
            </div>
          </div>

          <div className="contact-info__row">
            <span className="contact-info__icon">
              <Icon name="phone" />
            </span>
            <div>
              <h3>Phone</h3>
              <a href={`tel:${office.phone.replace(/\s/g, "")}`}>{office.phone}</a>
            </div>
          </div>

          <div className="contact-info__row">
            <span className="contact-info__icon">
              <Icon name="mail" />
            </span>
            <div>
              <h3>Email</h3>
              <a href={`mailto:${office.email}`}>{office.email}</a>
            </div>
          </div>

          <div className="contact-info__row">
            <span className="contact-info__icon">
              <Icon name="clock" />
            </span>
            <div style={{ flex: 1 }}>
              <h3>Working hours</h3>
              <div className="hours-list mt-4">
                {office.hours.map((row) => (
                  <div key={row.day} className={`hours-list__row${row.closed ? " is-closed" : ""}`}>
                    <span className="day">{row.day}</span>
                    <span className="time">{row.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
  }));

  return (
    <PageTransition>
      <Seo
        title="Contact"
        description="Talk to our team in Gurugram, Jaipur or Dehradun about architecture, civil engineering, turn-key developments, property enquiries, careers or partnerships."
        path="/contact"
      />

      <PageHero
        crumbs={[{ label: "Contact" }]}
        eyebrow="Get in touch"
        title="Tell us what you are trying to build."
        lead="Site, brief, budget, timeline — or just the problem you cannot solve. We will tell you honestly whether it adds up, and what we would change if it does not. The first conversation costs nothing."
      />

      <Section flushTop style={{ paddingTop: 24 }}>
        <div className="contact-layout">
          {/* --------------------------------------------------- offices -- */}
          <Reveal preset="left">
            <h2 className="sr-only">Our offices</h2>
            <Tabs tabs={officeTabs} label="Our offices" className="office-tabs-wrap" />

            <div className="contact-panel mt-8">
              <h3 style={{ fontSize: "1.1rem" }}>Prefer to talk directly?</h3>
              <div className="contact-info mt-6">
                <div className="contact-info__row">
                  <span className="contact-info__icon">
                    <Icon name="phone" />
                  </span>
                  <div>
                    <h4>New project enquiries</h4>
                    <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>
                  </div>
                </div>
                <div className="contact-info__row">
                  <span className="contact-info__icon">
                    <Icon name="building" />
                  </span>
                  <div>
                    <h4>Property &amp; turn-key sales</h4>
                    <a href={`mailto:${CONTACT.salesEmail}`}>{CONTACT.salesEmail}</a>
                  </div>
                </div>
                <div className="contact-info__row">
                  <span className="contact-info__icon">
                    <Icon name="briefcase" />
                  </span>
                  <div>
                    <h4>Careers</h4>
                    <a href={`mailto:${CONTACT.careersEmail}`}>{CONTACT.careersEmail}</a>
                  </div>
                </div>
              </div>

              <div className="footer__socials mt-8">
                {SOCIALS.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    aria-label={social.label}
                    rel="noopener"
                    style={{ borderColor: "var(--border-strong)", color: "var(--text-2)" }}
                  >
                    <Icon name={social.icon} />
                  </a>
                ))}
              </div>
            </div>
          </Reveal>

          {/* ------------------------------------------------------ form -- */}
          <Reveal preset="right" className="contact-panel" id="enquiry-form">
            {enquiry.isSuccess ? (
              <FormSuccess
                title="Thank you — your enquiry is with us"
                message={
                  <>
                    A member of the team will respond within one working day. If it is urgent, call us
                    on <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>.
                  </>
                }
              >
                <div className="flex gap-3 flex-wrap flex-center">
                  <ButtonLink to="/projects" variant="ghost" size="sm">
                    Browse our work
                  </ButtonLink>
                  <ButtonLink to="/turnkey" variant="ghost" size="sm">
                    See available properties
                  </ButtonLink>
                </div>
              </FormSuccess>
            ) : (
              <>
                <Eyebrow>Enquiry form</Eyebrow>
                <h2 style={{ fontSize: "1.7rem" }}>Send us the details</h2>
                <p className="small mb-8">
                  Fields marked <span className="text-green">*</span> are required. We respond within
                  one working day.
                </p>

                <form className="form" onSubmit={onSubmit} noValidate>
                  <div className="form-row">
                    <Field label="Full name" htmlFor="cName" required error={errors.name?.message}>
                      <TextInput id="cName" placeholder="Your name" autoComplete="name" {...register("name")} />
                    </Field>
                    <Field label="Email" htmlFor="cEmail" required error={errors.email?.message}>
                      <TextInput
                        id="cEmail"
                        type="email"
                        placeholder="you@company.com"
                        autoComplete="email"
                        {...register("email")}
                      />
                    </Field>
                  </div>

                  <div className="form-row">
                    <Field label="Phone" htmlFor="cPhone" required error={errors.phone?.message}>
                      <TextInput
                        id="cPhone"
                        type="tel"
                        placeholder="+91 90000 00000"
                        autoComplete="tel"
                        {...register("phone")}
                      />
                    </Field>
                    <Field label="Company / organisation" htmlFor="cCompany">
                      <TextInput
                        id="cCompany"
                        placeholder="Optional"
                        autoComplete="organization"
                        {...register("company")}
                      />
                    </Field>
                  </div>

                  <div className="form-row">
                    <Field
                      label="Enquiry type"
                      htmlFor="cEnquiry"
                      required
                      error={errors.enquiryType?.message}
                    >
                      <SelectInput
                        id="cEnquiry"
                        placeholder="Select an option…"
                        options={ENQUIRY_TYPES}
                        {...register("enquiryType")}
                      />
                    </Field>
                    <Field label="Project type" htmlFor="cProject">
                      <SelectInput
                        id="cProject"
                        placeholder="Not sure yet"
                        options={PROJECT_TYPE_OPTIONS}
                        {...register("projectType")}
                      />
                    </Field>
                  </div>

                  <Field label="Indicative budget" htmlFor="cBudget">
                    <Controller
                      name="budget"
                      control={control}
                      render={({ field }) => (
                        <RadioPills
                          name="budget"
                          legend="Indicative budget"
                          value={field.value}
                          options={BUDGET_BANDS}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Field>

                  <Field
                    label="Message"
                    htmlFor="cMessage"
                    required
                    error={errors.message?.message}
                    hint="The more specific you are, the more useful our first reply will be."
                  >
                    <TextArea
                      id="cMessage"
                      rows={5}
                      placeholder="Describe the site, the brief, or the problem you are trying to solve."
                      {...register("message")}
                    />
                  </Field>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    icon="arrow-right"
                    loading={enquiry.isPending}
                  >
                    Send enquiry
                  </Button>

                  <p className="small text-center" style={{ margin: 0 }}>
                    This is a demonstration prototype — no data is transmitted anywhere.
                  </p>
                </form>
              </>
            )}
          </Reveal>
        </div>
      </Section>

      <Section tone="tint">
        <SectionHead
          eyebrow="Find us"
          title="Three studios across North India"
          lead="Head office in Gurugram, with studios in Jaipur and Dehradun close to our live sites."
        />
        <Reveal className="map-placeholder" style={{ minHeight: 420 }}>
          <span className="map-placeholder__grid" />
          <span className="map-placeholder__road" style={{ left: 0, right: 0, top: "44%", height: 14 }} />
          <span className="map-placeholder__road" style={{ top: 0, bottom: 0, left: "38%", width: 10 }} />
          <span className="map-placeholder__road" style={{ top: 0, bottom: 0, left: "71%", width: 6 }} />
          <span className="map-placeholder__pin">
            <span className="map-placeholder__dot">
              <Icon name="map-pin" />
            </span>
            <span className="map-placeholder__label">
              Head office · Sector 44 Business Centre, Gurugram
            </span>
          </span>
        </Reveal>
      </Section>
    </PageTransition>
  );
}
