import { env } from "./env";

/**
 * Where an uploaded file actually lives.
 *
 * Uploads are stored as site-relative paths (`/media/public/<file>`), which is
 * right when the API and the site share a host. In production they do not —
 * the site is static and the API runs elsewhere — so a relative path would ask
 * the static host for a file it has never seen. When the API base is absolute,
 * media paths are resolved against the API's origin instead. Anything else
 * (absolute URLs, bundled assets) passes through untouched.
 */
const apiOrigin = (() => {
  try {
    return /^https?:\/\//.test(env.apiBaseUrl) ? new URL(env.apiBaseUrl).origin : "";
  } catch {
    return "";
  }
})();

export function mediaSrc(src: string): string;
export function mediaSrc(src: string | null | undefined): string | undefined;
export function mediaSrc(src: string | null | undefined): string | undefined {
  if (!src) return src ?? undefined;
  return apiOrigin && src.startsWith("/media/") ? `${apiOrigin}${src}` : src;
}
