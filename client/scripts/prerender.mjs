/**
 * Runs after `vite build`.
 *
 *   dist/<route>.html   the app, with that page's own title, description,
 *                       canonical link and preview tags already in the head
 *   dist/sitemap.xml    every public, indexable page
 *   dist/robots.txt
 *
 * The app renders the same tags itself; this is for link previews and crawlers
 * that read HTML without running it. A host that ignores the extra files still
 * serves the app exactly as before.
 *
 * With a live API it also covers published projects, developments and articles.
 * Samples are never listed. It finishes by saying what is still missing before
 * the site is ready for the public.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const env = { ...loadEnv("production", root, "VITE_"), ...process.env };
const site = (env.VITE_SITE_URL ?? "https://indraprastha.design").replace(/\/$/, "");
const name = env.VITE_SITE_NAME ?? "Indraprastha Engineers & Architects";
const live = env.VITE_USE_MOCKS !== "true" && /^https?:/.test(env.VITE_API_BASE_URL ?? "");

const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const pages = new Map(Object.entries(json("src/data/seo.json")));
for (const service of json("src/data/services.json")) {
  pages.set(`/expertise/${service.id}`, { title: service.name, description: service.summary });
}

if (live) {
  const lists = [
    ["projects", "/work", (r) => r.name],
    ["turnkey", "/developments", (r) => `${r.name}, ${r.city}`],
    ["journal", "/journal", (r) => r.title],
  ];
  for (const [endpoint, base, title] of lists) {
    try {
      const response = await fetch(`${env.VITE_API_BASE_URL}/${endpoint}`, {
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`responded ${response.status}`);
      for (const row of await response.json()) {
        if (row.sample) continue;
        pages.set(`${base}/${row.id}`, {
          title: title(row),
          description: row.excerpt,
          image: row.cover || undefined,
        });
      }
    } catch (error) {
      // The pages still work; they are only missing from the sitemap.
      console.warn(`  ! /${endpoint} could not be read: ${error.message}`);
    }
  }
}

const escape = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const template = readFileSync(join(dist, "index.html"), "utf8")
  .replace(/<title>[\s\S]*?<\/title>/, "")
  .replace(
    /<meta\s+(?:name="(?:description|twitter:card)"|property="og:[^"]+")[\s\S]*?\/>\s*/g,
    "",
  );

for (const [path, page] of pages) {
  const title = page.title.includes("Indraprastha") ? page.title : `${page.title} | ${name}`;
  const image = page.image?.startsWith("http") ? page.image : `${site}/brand/og-image.png`;
  const url = `${site}${path}`;
  const head = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(page.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escape(name)}" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(page.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${escape(image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    // main.tsx removes these once the app writes its own.
  ]
    .map((tag) => `    ${tag.replace(/^<(title|meta|link)/, "<$1 data-static")}`)
    .join("\n");
  const body = `<noscript><h1>${escape(page.title)}</h1><p>${escape(page.description)}</p></noscript>`;
  const html = template
    .replace("</head>", `${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root"></div>\n    ${body}`);
  const file = join(dist, path === "/" ? "index.html" : `${path.slice(1)}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

writeFileSync(
  join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
    ...pages.keys(),
  ]
    .map((path) => `  <url><loc>${escape(site + path)}</loc></url>`)
    .join("\n")}\n</urlset>\n`,
);
writeFileSync(
  join(dist, "robots.txt"),
  `User-agent: *\nDisallow: /admin\nDisallow: /search\n\nSitemap: ${site}/sitemap.xml\n`,
);
console.log(`prerendered ${pages.size} pages, sitemap.xml and robots.txt`);

/* ------------------------------------------------------ before going live -- */
const missing = [];
if (!live) {
  missing.push("No API is configured, so projects, developments and enquiries are not live.");
  if (!env.VITE_CONTACT_EMAIL)
    missing.push(
      "No VITE_CONTACT_EMAIL either: the enquiry form has nowhere to send, and says so.",
    );
  if (!env.VITE_CONTACT_PHONE) missing.push("No phone number is set, so none is shown.");
}
if (env.VITE_SHOW_SAMPLES === "true")
  missing.push("VITE_SHOW_SAMPLES is true: invented projects will be public.");
if (missing.length) {
  console.warn("\nNot ready for the public yet:");
  for (const item of missing) console.warn(`  - ${item}`);
}
