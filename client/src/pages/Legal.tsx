import { Link } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { company } from "@/data/company";
import { useCompany } from "@/hooks";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

/**
 * Plain descriptions of what this site actually does. Written from the code,
 * not from a template; they still need a lawyer's review before launch.
 */
const UPDATED = "10 December 2026";

function How() {
  const { contact } = useCompany();
  return contact.email ? (
    <a href={`mailto:${contact.email}`}>{contact.email}</a>
  ) : (
    <>our office at {contact.address}</>
  );
}

export function Privacy() {
  return (
    <PageTransition>
      <Seo {...seo("/privacy")} />
      <article className="band legal">
        <h1>Privacy notice</h1>
        <p>Last updated {UPDATED}</p>
        <h2>Who we are</h2>
        <p>
          This website is run by {company.name}, {company.address}. For anything about your
          information, contact <How />.
        </p>
        <h2>What we collect</h2>
        <p>
          When you send an enquiry: your name, phone number, email address, your answers to the
          questions on the form, and any documents you attach. When you apply for a job: your
          contact details, experience and cover note. When you subscribe to our journal: your email
          address.
        </p>
        <p>
          With an enquiry we also record the page you sent it from, the page you first arrived on,
          the website that referred you and any campaign tags in the link. This tells us which pages
          are useful. It is kept in your browser for the visit and sent only if you send the form.
        </p>
        <h2>What we do not do</h2>
        <p>
          This site sets no advertising cookies and uses no third-party analytics. We do not sell
          your information or share it for marketing.
        </p>
        <h2>Who can see it</h2>
        <p>
          Members of our team who handle enquiries, after signing in. Attached documents are stored
          privately and have no public address. Fonts and some photographs on this site are loaded
          from other providers, who will see your network address as any website does.
        </p>
        <h2>How long we keep it</h2>
        <p>
          For as long as we are discussing your project, and afterwards only as long as we have a
          legal or contractual reason to.
        </p>
        <h2>Your choices</h2>
        <p>
          You can ask what we hold about you, ask us to correct it, or ask us to delete it. Write to{" "}
          <How />.
        </p>
      </article>
    </PageTransition>
  );
}

export function Terms() {
  return (
    <PageTransition>
      <Seo {...seo("/terms")} />
      <article className="band legal">
        <h1>Terms of use</h1>
        <p>Last updated {UPDATED}</p>
        <h2>General information, not advice</h2>
        <p>
          This site describes {company.name} and its work. It is not architectural, engineering,
          legal or financial advice for a particular site or building. Please speak to us before
          relying on anything here for a decision.
        </p>
        <h2>Projects and developments</h2>
        <p>
          Each project is marked as completed, ongoing, proposed or concept only. Images of work
          that is not complete show the design intent and may change. Information about a
          development is an invitation to enquire and not an offer or a contract. Prices, areas,
          specifications and availability are confirmed only in a signed agreement, and the
          registered project documents prevail over this website.
        </p>
        <h2>Drawings and images</h2>
        <p>
          Drawings, models, photographs and text on this site belong to {company.name} or are used
          with permission. Please ask before reusing them. Licensed floor plans are governed by the
          licence issued with them.
        </p>
        <h2>Links</h2>
        <p>We are not responsible for the content of other websites we link to.</p>
        <h2>Governing law</h2>
        <p>These terms are governed by the laws of India.</p>
        <p>
          See also our <Link to="/privacy">privacy notice</Link>. Questions can be sent to <How />.
        </p>
      </article>
    </PageTransition>
  );
}
