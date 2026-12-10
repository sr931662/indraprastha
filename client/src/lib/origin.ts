/**
 * Where an enquiry came from, so leads can be traced to a page or a campaign.
 *
 * Session-only, first-party, and limited to what is listed here: the landing
 * path, the referring site's hostname and any utm_* tags. Nothing is sent until
 * the visitor sends an enquiry, and /privacy says so.
 */
const KEY = "ind.origin";
const TAGS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

type Origin = Record<string, string>;

/** Call once, at startup. Keeps the first answer for the session. */
export function rememberOrigin(): void {
  try {
    if (sessionStorage.getItem(KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const origin: Origin = { landing: window.location.pathname };
    for (const tag of TAGS) {
      const value = params.get(tag);
      if (value) origin[tag] = value.slice(0, 200);
    }
    if (document.referrer) {
      const { hostname } = new URL(document.referrer);
      if (hostname !== window.location.hostname) origin.referrer = hostname;
    }
    sessionStorage.setItem(KEY, JSON.stringify(origin));
  } catch {
    // Storage can be blocked. Attribution is never worth an error.
  }
}

export function enquiryOrigin(): Origin {
  let origin: Origin = {};
  try {
    origin = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Origin;
  } catch {
    origin = {};
  }
  return { ...origin, page: window.location.pathname };
}
