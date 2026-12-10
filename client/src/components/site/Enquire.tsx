import { useCompany } from "@/hooks";
import { EnquiryForm, type EnquiryFormProps } from "./EnquiryForm";

interface EnquireProps extends EnquiryFormProps {
  title: string;
  body: string;
  /** The dusk render. Once per visit is enough, so inner pages leave it off. */
  scene?: boolean;
}

/** The closing section: how to reach the practice, and a form that works. */
export function Enquire({ title, body, scene = false, ...form }: EnquireProps) {
  const { contact } = useCompany();
  return (
    <section id="enquire" className="begin" aria-labelledby="enquire-title">
      {scene ? (
        <img
          className="begin__scene"
          src={`${import.meta.env.BASE_URL}maquette/dusk.webp`}
          alt=""
          width={2400}
          height={1200}
          loading="lazy"
          decoding="async"
        />
      ) : null}
      <div className="begin__inner">
        <div className="begin__intro">
          <h2 id="enquire-title">{title}</h2>
          <p>{body}</p>
          <address className="begin__contact">
            {contact.phone ? <a href={contact.phoneHref!}>{contact.phone}</a> : null}
            {contact.whatsappHref ? (
              <a href={contact.whatsappHref} target="_blank" rel="noopener noreferrer">
                WhatsApp {contact.whatsapp}
              </a>
            ) : null}
            {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null}
            <span>{contact.address}</span>
          </address>
        </div>
        <EnquiryForm {...form} />
      </div>
    </section>
  );
}
