import pages from "@/data/seo.json";

type StaticPath = keyof typeof pages;

/**
 * Title and description for a fixed page. Kept as data because
 * scripts/prerender.mjs writes the same ones into static HTML.
 */
export const seo = (path: StaticPath) => ({ ...pages[path], path });
