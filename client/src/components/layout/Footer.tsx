import { Link } from "react-router-dom";
import { Icon } from "@/components/ui/Icon";
import { company } from "@/data/company";
import { useCompany, useFacets } from "@/hooks";
import { Brand } from "./Brand";
import { NAV, SOCIAL_ICONS } from "./nav";

const EXPERTISE = NAV.find((item) => item.to === "/expertise")!.children!;

export function Footer() {
  const { contact, socials } = useCompany();
  const { data: facets } = useFacets();

  // Sections that exist only when there is something in them.
  const more = [
    facets?.blog.total ? { label: "Insights", to: "/journal" } : null,
    facets?.jobs.total ? { label: "Careers", to: "/careers" } : null,
    facets?.plans.total ? { label: "Floor plans", to: "/floor-plans" } : null,
  ].filter((item) => item !== null);

  return (
    <footer className="foot">
      <div className="foot__top">
        <div className="foot__brand">
          <Brand />
          <p>{company.description}</p>
          {socials.length ? (
            <ul className="foot__social">
              {socials.map(([key, href]) =>
                SOCIAL_ICONS[key] ? (
                  <li key={key}>
                    <a
                      href={href}
                      aria-label={SOCIAL_ICONS[key].label}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Icon name={SOCIAL_ICONS[key].icon} />
                    </a>
                  </li>
                ) : null,
              )}
            </ul>
          ) : null}
        </div>

        <nav aria-label="Organisation">
          <h2>Organisation</h2>
          <ul>
            {[
              ...NAV,
              { label: "Corporate capability", to: "/corporate-capability" },
              ...more,
              { label: "Contact", to: "/contact" },
            ].map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Expertise">
          <h2>Expertise</h2>
          <ul>
            {EXPERTISE.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2>Head office</h2>
          <address>
            <span>{contact.address}</span>
            {contact.phone ? <a href={contact.phoneHref!}>{contact.phone}</a> : null}
            {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null}
            {contact.whatsappHref ? (
              <a href={contact.whatsappHref} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            ) : null}
            <Link to="/contact">Discuss a project</Link>
          </address>
        </div>
      </div>

      <div className="foot__bottom">
        <span>
          © {new Date().getFullYear()} {company.name}
        </span>
        <span className="foot__legal">
          <Link to="/privacy">Privacy notice</Link>
          <Link to="/terms">Terms of use</Link>
        </span>
      </div>
    </footer>
  );
}
