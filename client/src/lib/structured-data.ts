import { company } from "@/data/company";
import { env } from "@/lib/env";
import type { BlogPost, Service } from "@/types";

/**
 * schema.org descriptions. The rule is the same as for the pages: a property is
 * present only if it is true, so there are no ratings, no opening hours and no
 * phone number until there is one.
 */
type Ld = Record<string, unknown>;

const url = (path: string) => `${env.siteUrl}${path}`;
const ORG = { "@id": url("/#organisation") };

export function organisationLd(): Ld {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    ...ORG,
    name: company.name,
    url: url("/"),
    logo: url("/brand/icon-512.png"),
    description: company.description,
    address: {
      "@type": "PostalAddress",
      streetAddress: "C-Block, Indira Nagar",
      addressLocality: company.city,
      addressRegion: company.region,
      addressCountry: "IN",
    },
    areaServed: { "@type": "Country", name: "India" },
    ...(company.phone ? { telephone: company.phone } : {}),
    ...(company.email ? { email: company.email } : {}),
  };
}

export const websiteLd = (): Ld => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: company.name,
  url: url("/"),
  publisher: ORG,
});

export const serviceLd = (service: Service): Ld => ({
  "@context": "https://schema.org",
  "@type": "Service",
  name: service.name,
  description: service.summary,
  url: url(`/expertise/${service.id}`),
  provider: ORG,
  areaServed: { "@type": "Country", name: "India" },
});

export const articleLd = (post: BlogPost): Ld => ({
  "@context": "https://schema.org",
  "@type": "Article",
  headline: post.title,
  description: post.excerpt,
  datePublished: post.date,
  author: { "@type": "Person", name: post.author },
  publisher: ORG,
});

export const breadcrumbLd = (items: { label: string; to: string }[]): Ld => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [{ label: "Home", to: "/" }, ...items].map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.label,
    item: url(item.to),
  })),
});
