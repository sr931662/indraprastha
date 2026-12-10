import { useCompany } from "@/hooks";
import { formatDate } from "@/lib/format";

/**
 * Registrations and certificates on record. Renders nothing when there are
 * none: an empty "Certifications" heading would raise the question it should
 * be answering.
 */
export function Credentials({ title }: { title: string }) {
  const { credentials } = useCompany();
  if (!credentials.length) return null;
  return (
    <div className="ledger">
      <h3>{title}</h3>
      <ul className="ledger__rows">
        {credentials.map((item) => (
          <li key={item.id}>
            <span className="ledger__name">
              {item.document ? (
                <a href={item.document} target="_blank" rel="noopener noreferrer">
                  {item.name}
                </a>
              ) : (
                item.name
              )}
            </span>
            <span>{item.issuer}</span>
            <span>
              {item.number ? `No. ${item.number}` : ""}
              {item.validUntil ? ` Valid until ${formatDate(item.validUntil)}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
