import { useSearchParams } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Breadcrumbs } from "@/components/ui/Blocks";
import { isJourney, type JourneyId } from "@/data/company";
import { useCompany } from "@/hooks";
import { breadcrumbLd, organisationLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

/** Links made for the first version of this page used its enquiry type names. */
const LEGACY: Record<string, JourneyId> = {
  "turn-key project": "property",
  "property enquiry": "property",
  partnership: "corporate",
};

export default function Contact() {
  const [params] = useSearchParams();
  const { contact } = useCompany();
  const asked = params.get("enquiry");
  const journey = isJourney(asked) ? asked : (LEGACY[asked?.toLowerCase() ?? ""] ?? "services");

  return (
    <PageTransition>
      <Seo
        {...seo("/contact")}
        jsonLd={[organisationLd(), breadcrumbLd([{ label: "Contact", to: "/contact" }])]}
      />
      <section className="begin begin--page">
        <div className="begin__inner">
          <div className="begin__intro">
            <Breadcrumbs items={[{ label: "Contact" }]} />
            <h1>Discuss a project.</h1>
            <p>Choose what it is about and the form will ask only what that conversation needs.</p>
            <address className="begin__contact">
              {contact.phone ? <a href={contact.phoneHref!}>{contact.phone}</a> : null}
              {contact.whatsappHref ? (
                <a href={contact.whatsappHref} target="_blank" rel="noopener noreferrer">
                  WhatsApp {contact.whatsapp}
                </a>
              ) : null}
              {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null}
              <span>
                Head office
                <br />
                {contact.address}
              </span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Find it on a map
              </a>
            </address>
          </div>
          <EnquiryForm
            key={journey}
            journey={journey}
            service={params.get("service") ?? undefined}
            project={params.get("project") ?? undefined}
          />
        </div>
      </section>
    </PageTransition>
  );
}
