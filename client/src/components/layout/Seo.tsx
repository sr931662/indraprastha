import { env } from "@/lib/env";

interface SeoProps {
  title: string;
  description: string;
  /** Root-relative canonical path. */
  path?: string;
  image?: string;
  noIndex?: boolean;
  type?: "website" | "article";
  jsonLd?: Record<string, unknown>[];
}

/**
 * React 19 hoists <title>, <meta> and <link> to <head> automatically, so no
 * helmet library is needed. Rendering these inside a route component is enough.
 *
 * scripts/prerender.mjs writes the same tags into static files at build time,
 * for crawlers and link previews that do not run JavaScript.
 */
export function Seo({
  title,
  description,
  path,
  image = "/brand/og-image.png",
  noIndex,
  type = "website",
  jsonLd,
}: SeoProps) {
  const fullTitle = title.includes("Indraprastha") ? title : `${title} | ${env.siteName}`;
  const url = path ? `${env.siteUrl}${path}` : undefined;
  const picture = image.startsWith("/") ? `${env.siteUrl}${image}` : image;

  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noIndex ? <meta name="robots" content="noindex" /> : null}
      {url && !noIndex ? <link rel="canonical" href={url} /> : null}

      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={env.siteName} />
      {url ? <meta property="og:url" content={url} /> : null}
      <meta property="og:image" content={picture} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={picture} />

      {jsonLd?.map((data, index) => (
        <script
          key={index}
          type="application/ld+json"
          // "<" is escaped so no content can close the element early.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
        />
      ))}
    </>
  );
}
