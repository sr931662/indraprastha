/**
 * In-memory implementation of the API, backed by the bundled demo dataset.
 *
 * Every function here mirrors an endpoint the FastAPI service will expose.
 * Keeping the filtering logic in one adapter means deleting this file (and
 * flipping VITE_USE_MOCKS) is the whole migration.
 */
import * as demo from "@/data/catalog";
import serviceData from "@/data/services.json";
import { licenceTiers } from "@/data/site";
import { env } from "@/lib/env";
import { STATUS_META } from "@/lib/constants";
import type {
  CompanyContent,
  ApplicationPayload,
  BlogPost,
  CheckoutPayload,
  CompletedProject,
  EnquiryPayload,
  FloorPlan,
  Job,
  Licence,
  SearchResult,
  Service,
  SubmissionResult,
  TurnkeyProject,
} from "@/types";
import type { BlogQuery, JobQuery, PlanQuery, ProjectQuery, SearchQuery, TurnkeyQuery } from "./queries";
import type { SiteFacets } from "./facets";

/* -------------------------------------------------------------------------- */
/* records                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * The bundled catalogue is invented. Every record says so (`sample`), and the
 * whole of it disappears where samples are not allowed, exactly as the server
 * does. Services are real content and always present.
 */
const samples = <T,>(rows: readonly T[]): T[] => (env.showSamples ? [...rows] : []);

const services: Service[] = serviceData.map((service) => ({ ...service, hero: "" }));
const completedProjects: CompletedProject[] = samples(demo.completedProjects).map((p) => ({
  ...p,
  status: "completed",
  scope: "",
  sectors: [],
  documents: [],
  sample: true,
}));
const turnkeyProjects: TurnkeyProject[] = samples(demo.turnkeyProjects).map((p) => ({
  ...p,
  floorPlans: [],
  sample: true,
}));
const floorPlans = samples(demo.floorPlans);
const blogPosts = samples(demo.blogPosts);
const jobs = samples(demo.jobs);

/* -------------------------------------------------------------------------- */
/* helpers                                                                    */
/* -------------------------------------------------------------------------- */

function delay<T>(value: T): Promise<T> {
  if (env.mockLatency <= 0) return Promise.resolve(value);
  return new Promise((resolve) => setTimeout(() => resolve(value), env.mockLatency));
}

function matchesText(haystack: string[], term?: string): boolean {
  if (!term) return true;
  return haystack.join(" ").toLowerCase().includes(term.toLowerCase());
}

function inList(list: string[] | undefined, value: string | number): boolean {
  if (!list || list.length === 0) return true;
  return list.includes(String(value));
}

class NotFoundError extends Error {
  readonly status = 404;
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

function reference(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

/* -------------------------------------------------------------------------- */
/* completed projects                                                          */
/* -------------------------------------------------------------------------- */

export function listProjects(query: ProjectQuery = {}): Promise<CompletedProject[]> {
  let items = completedProjects.filter((p) => {
    if (query.type && p.type !== query.type) return false;
    if (query.city && p.city !== query.city) return false;
    if (query.year && String(p.year) !== query.year) return false;
    if (query.status && p.status !== query.status) return false;
    if (query.service && !p.servicesUsed.includes(query.service)) return false;
    return matchesText(
      [p.name, p.city, p.location, p.type, p.excerpt, p.client, p.servicesUsed.join(" "), String(p.year)],
      query.q,
    );
  });

  items = [...items];
  switch (query.sort) {
    case "oldest":
      items.sort((a, b) => a.year - b.year);
      break;
    case "featured":
      items.sort((a, b) => Number(b.featured) - Number(a.featured) || b.year - a.year);
      break;
    case "az":
      items.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      items.sort((a, b) => b.year - a.year);
  }

  return delay(items);
}

export function getProject(id: string): Promise<CompletedProject> {
  const found = completedProjects.find((p) => p.id === id);
  if (!found) return Promise.reject(new NotFoundError("Project"));
  return delay(found);
}

/* -------------------------------------------------------------------------- */
/* turn-key                                                                    */
/* -------------------------------------------------------------------------- */

const POSSESSION_BUCKETS: Record<string, (p: TurnkeyProject) => boolean> = {
  ready: (p) => p.possession === "Ready to move",
  "2y": (p) => p.possessionYear <= 2028,
  later: (p) => p.possessionYear >= 2029,
};

const STAGE_BUCKETS: Record<string, (p: TurnkeyProject) => boolean> = {
  early: (p) => p.progress < 25,
  mid: (p) => p.progress >= 25 && p.progress < 90,
  done: (p) => p.progress >= 90,
};

export function listTurnkey(query: TurnkeyQuery = {}): Promise<TurnkeyProject[]> {
  let items = turnkeyProjects.filter((p) => {
    if (!inList(query.status, p.status)) return false;
    if (!inList(query.propertyType, p.propertyType)) return false;
    if (!inList(query.city, p.city)) return false;

    if (query.configuration?.length) {
      if (!p.configurations.some((c) => query.configuration!.includes(c))) return false;
    }
    if (query.amenities?.length) {
      if (!query.amenities.every((a) => p.amenities.includes(a))) return false;
    }
    if (query.possession?.length) {
      if (!query.possession.some((id) => POSSESSION_BUCKETS[id]?.(p))) return false;
    }
    if (query.stage?.length) {
      if (!query.stage.some((id) => STAGE_BUCKETS[id]?.(p))) return false;
    }
    if (query.maxPrice !== undefined && p.priceValue > query.maxPrice) return false;
    if (query.minArea !== undefined && p.areaMin < query.minArea) return false;

    return matchesText(
      [
        p.name,
        p.location,
        p.city,
        p.propertyType,
        p.excerpt,
        p.configurations.join(" "),
        p.amenities.join(" "),
        STATUS_META[p.status].label,
      ],
      query.q,
    );
  });

  items = [...items];
  switch (query.sort) {
    case "price-asc":
      items.sort((a, b) => a.priceValue - b.priceValue);
      break;
    case "price-desc":
      items.sort((a, b) => b.priceValue - a.priceValue);
      break;
    case "possession":
      items.sort((a, b) => a.possessionYear - b.possessionYear);
      break;
    case "az":
      items.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      items.sort(
        (a, b) =>
          STATUS_META[a.status].order - STATUS_META[b.status].order ||
          a.possessionYear - b.possessionYear,
      );
  }

  return delay(items);
}

export function getTurnkey(id: string): Promise<TurnkeyProject> {
  const found = turnkeyProjects.find((p) => p.id === id);
  if (!found) return Promise.reject(new NotFoundError("Development"));
  return delay(found);
}

/* -------------------------------------------------------------------------- */
/* floor plans                                                                 */
/* -------------------------------------------------------------------------- */

export function listPlans(query: PlanQuery = {}): Promise<FloorPlan[]> {
  let items = floorPlans.filter((p) => {
    if (query.category && p.category !== query.category) return false;
    if (!inList(query.infrastructure, p.infrastructure)) return false;
    if (!inList(query.style, p.style)) return false;
    if (!inList(query.bedrooms, p.bedrooms)) return false;
    if (!inList(query.floors, p.floors)) return false;

    if (query.flooring?.length) {
      if (!p.flooring.some((f) => query.flooring!.includes(f))) return false;
    }
    if (query.formats?.length) {
      if (!query.formats.every((f) => p.formats.includes(f))) return false;
    }
    if (query.onlyOwned && !query.ownedIds?.includes(p.id)) return false;

    if (query.maxPrice !== undefined && p.price > query.maxPrice) return false;
    if (query.minArea !== undefined && p.builtUpArea < query.minArea) return false;
    if (query.maxArea !== undefined && p.builtUpArea > query.maxArea) return false;

    return matchesText(
      [
        p.name,
        p.code,
        p.category,
        p.infrastructure,
        p.style,
        p.excerpt,
        p.author,
        p.flooring.join(" "),
        p.formats.join(" "),
        p.facing,
        `${p.dim.w}x${p.dim.d}`,
      ],
      query.q,
    );
  });

  items = [...items];
  switch (query.sort) {
    case "newest":
      items.sort((a, b) => (a.released > b.released ? -1 : 1));
      break;
    case "price-asc":
      items.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      items.sort((a, b) => b.price - a.price);
      break;
    case "area-asc":
      items.sort((a, b) => a.builtUpArea - b.builtUpArea);
      break;
    case "area-desc":
      items.sort((a, b) => b.builtUpArea - a.builtUpArea);
      break;
    case "rating":
      items.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
      break;
    default:
      items.sort((a, b) => b.sales - a.sales);
  }

  return delay(items);
}

export function getPlan(id: string): Promise<FloorPlan> {
  const found = floorPlans.find((p) => p.id === id);
  if (!found) return Promise.reject(new NotFoundError("Plan"));
  return delay(found);
}

/* -------------------------------------------------------------------------- */
/* editorial, services, careers                                                */
/* -------------------------------------------------------------------------- */

export function listBlogPosts(query: BlogQuery = {}): Promise<BlogPost[]> {
  let items = blogPosts.filter((b) => {
    if (query.category && b.category !== query.category) return false;
    return matchesText([b.title, b.excerpt, b.category, b.author], query.q);
  });

  items = [...items];
  if (query.sort === "oldest") items.sort((a, b) => (a.date < b.date ? -1 : 1));
  else if (query.sort === "shortest") items.sort((a, b) => a.readTime - b.readTime);
  else items.sort((a, b) => (a.date > b.date ? -1 : 1));

  return delay(items);
}

export function getBlogPost(id: string): Promise<BlogPost> {
  const found = blogPosts.find((b) => b.id === id);
  if (!found) return Promise.reject(new NotFoundError("Article"));
  return delay(found);
}

export function listServices(): Promise<Service[]> {
  return delay(services);
}

export function getService(id: string): Promise<Service> {
  const found = services.find((s) => s.id === id);
  if (!found) return Promise.reject(new NotFoundError("Service"));
  return delay(found);
}

export function listJobs(query: JobQuery = {}): Promise<Job[]> {
  const items = jobs
    .filter((j) => {
      if (query.department && j.department !== query.department) return false;
      if (query.location && j.location !== query.location) return false;
      if (query.type && j.type !== query.type) return false;
      return matchesText([j.title, j.department, j.location, j.type, j.summary, j.experience], query.q);
    })
    .sort((a, b) => (a.posted > b.posted ? -1 : 1));

  return delay(items);
}

export function getJob(id: string): Promise<Job> {
  const found = jobs.find((j) => j.id === id);
  if (!found) return Promise.reject(new NotFoundError("Position"));
  return delay(found);
}

/** Nothing is invented for these: without a backend there is nothing to show. */
export function getCompany(): Promise<CompanyContent> {
  return delay({ team: [], credentials: [], testimonials: [], milestones: [] });
}

export function getSettings(): Promise<Record<string, unknown>> {
  return delay({});
}

/* -------------------------------------------------------------------------- */
/* search                                                                      */
/* -------------------------------------------------------------------------- */

interface IndexEntry extends Omit<SearchResult, "score"> {
  terms: string;
}

let searchIndex: IndexEntry[] | null = null;

function buildIndex(): IndexEntry[] {
  if (searchIndex) return searchIndex;

  const entries: IndexEntry[] = [];

  for (const p of completedProjects) {
    entries.push({
      kind: "project",
      id: p.id,
      title: p.name,
      excerpt: p.excerpt,
      image: p.cover,
      href: `/work/${p.id}`,
      terms: [p.name, p.city, p.location, p.type, p.excerpt, p.client, String(p.year), p.overview]
        .join(" ")
        .toLowerCase(),
    });
  }

  for (const p of turnkeyProjects) {
    entries.push({
      kind: "turnkey",
      id: p.id,
      title: p.name,
      excerpt: `${p.location} · ${p.propertyType} · ${STATUS_META[p.status].label} · from ${p.priceLabel}`,
      image: p.cover,
      href: `/developments/${p.id}`,
      terms: [p.name, p.city, p.location, p.propertyType, p.excerpt, p.overview, p.amenities.join(" ")]
        .join(" ")
        .toLowerCase(),
    });
  }

  for (const p of floorPlans) {
    entries.push({
      kind: "plan",
      id: p.id,
      title: p.name,
      excerpt: `${p.code} · ${p.infrastructure} · ${p.builtUpArea.toLocaleString("en-IN")} sq.ft.`,
      href: `/floor-plans/${p.id}`,
      terms: [p.name, p.code, p.category, p.infrastructure, p.style, p.excerpt, p.description]
        .join(" ")
        .toLowerCase(),
    });
  }

  for (const s of services) {
    entries.push({
      kind: "service",
      id: s.id,
      title: s.name,
      excerpt: s.summary,
      href: `/expertise/${s.id}`,
      terms: [s.name, s.tagline, s.summary, s.overview, s.points.join(" ")].join(" ").toLowerCase(),
    });
  }

  for (const b of blogPosts) {
    entries.push({
      kind: "blog",
      id: b.id,
      title: b.title,
      excerpt: b.excerpt,
      image: b.cover,
      href: `/journal/${b.id}`,
      terms: [b.title, b.category, b.excerpt, b.author, b.body.map((x) => x.text).join(" ")]
        .join(" ")
        .toLowerCase(),
    });
  }

  searchIndex = entries;
  return entries;
}

function scoreEntry(entry: IndexEntry, terms: string[]): number {
  let score = 0;
  const title = entry.title.toLowerCase();
  for (const t of terms) {
    if (!t) continue;
    if (title.includes(t)) score += 12;
    if (title.startsWith(t)) score += 6;
    if (entry.excerpt.toLowerCase().includes(t)) score += 5;
    score += Math.min(entry.terms.split(t).length - 1, 6);
  }
  return score;
}

const KIND_ORDER: Record<string, number> = { project: 0, turnkey: 1, plan: 2, service: 3, blog: 4 };

export function search(query: SearchQuery = {}): Promise<SearchResult[]> {
  const index = buildIndex();
  const terms = (query.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);

  let results: SearchResult[] = index.map((entry) => ({
    ...entry,
    score: terms.length ? scoreEntry(entry, terms) : 1,
  }));

  if (terms.length) {
    results = results.filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  }
  if (query.kind) {
    results = results.filter((r) => r.kind === query.kind);
  }
  if (query.sort === "az") results = [...results].sort((a, b) => a.title.localeCompare(b.title));
  if (query.sort === "type") {
    results = [...results].sort(
      (a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || a.title.localeCompare(b.title),
    );
  }

  return delay(results);
}

/* -------------------------------------------------------------------------- */
/* mutations                                                                   */
/* -------------------------------------------------------------------------- */

export function submitEnquiry(payload: EnquiryPayload): Promise<SubmissionResult> {
  if (env.isDev) console.info("[mock] enquiry", payload);
  return delay({ ok: true as const, reference: reference("ENQ"), receivedAt: new Date().toISOString() });
}

export function submitApplication(payload: ApplicationPayload): Promise<SubmissionResult> {
  if (env.isDev) console.info("[mock] application", payload);
  return delay({ ok: true as const, reference: reference("APP"), receivedAt: new Date().toISOString() });
}

/**
 * Stands in for the payment + entitlement endpoint.
 *
 * In production this must be server-side: the licence is only real once the
 * payment provider confirms, and the client must never mint its own.
 */
export function purchaseLicence(payload: CheckoutPayload): Promise<Licence> {
  const plan = floorPlans.find((p) => p.id === payload.planId);
  if (!plan) return Promise.reject(new NotFoundError("Plan"));
  if (!licenceTiers.some((t) => t.id === payload.tier)) {
    return Promise.reject(new NotFoundError("Licence tier"));
  }

  return delay({
    planId: payload.planId,
    tier: payload.tier,
    buyer: payload.name,
    email: payload.email,
    licenceId: reference("IND-LIC"),
    purchasedAt: new Date().toISOString(),
  });
}

export function subscribe(email: string): Promise<SubmissionResult> {
  if (env.isDev) console.info("[mock] subscribe", email);
  return delay({ ok: true as const, reference: reference("SUB"), receivedAt: new Date().toISOString() });
}

/* -------------------------------------------------------------------------- */
/* facets                                                                      */
/* -------------------------------------------------------------------------- */

function uniq(values: (string | number)[]): string[] {
  return [...new Set(values.map(String))].sort();
}

function tally(values: (string | number)[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const value of values) {
    const key = String(value);
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

let cachedFacets: SiteFacets | null = null;

export function getFacets(): Promise<SiteFacets> {
  if (cachedFacets) return delay(cachedFacets);

  cachedFacets = {
    projects: {
      types: uniq(completedProjects.map((p) => p.type)),
      cities: uniq(completedProjects.map((p) => p.city)),
      years: uniq(completedProjects.map((p) => p.year)).sort((a, b) => b.localeCompare(a)),
      services: uniq(completedProjects.flatMap((p) => p.servicesUsed)),
      total: completedProjects.length,
      totalAreaK: Math.round(
        completedProjects.reduce(
          (sum, p) => sum + Number.parseInt(p.area.replace(/[^\d]/g, ""), 10) / 1000,
          0,
        ),
      ),
    },
    turnkey: {
      propertyTypes: uniq(turnkeyProjects.map((p) => p.propertyType)),
      cities: uniq(turnkeyProjects.map((p) => p.city)),
      configurations: uniq(turnkeyProjects.flatMap((p) => p.configurations)),
      amenities: uniq(turnkeyProjects.flatMap((p) => p.amenities)),
      statusCounts: tally(turnkeyProjects.map((p) => p.status)),
      propertyTypeCounts: tally(turnkeyProjects.map((p) => p.propertyType)),
      cityCounts: tally(turnkeyProjects.map((p) => p.city)),
      total: turnkeyProjects.length,
      readyCount: turnkeyProjects.filter((p) => p.status === "ready-to-sell").length,
      totalUnits: turnkeyProjects.reduce((sum, p) => sum + p.units, 0),
    },
    plans: {
      categories: uniq(floorPlans.map((p) => p.category)),
      infrastructure: uniq(floorPlans.map((p) => p.infrastructure)),
      styles: uniq(floorPlans.map((p) => p.style)),
      bedrooms: uniq(floorPlans.filter((p) => p.bedrooms > 0).map((p) => p.bedrooms)),
      floors: uniq(floorPlans.map((p) => p.floors)),
      formats: ["DWG", "DXF", "PDF", "RVT"],
      flooring: uniq(floorPlans.flatMap((p) => p.flooring)),
      categoryCounts: tally(floorPlans.map((p) => p.category)),
      infrastructureCounts: tally(floorPlans.map((p) => p.infrastructure)),
      styleCounts: tally(floorPlans.map((p) => p.style)),
      bedroomCounts: tally(floorPlans.map((p) => p.bedrooms)),
      floorCounts: tally(floorPlans.map((p) => p.floors)),
      formatCounts: tally(floorPlans.flatMap((p) => p.formats)),
      flooringCounts: tally(floorPlans.flatMap((p) => p.flooring)),
      total: floorPlans.length,
      totalSales: floorPlans.reduce((sum, p) => sum + p.sales, 0),
    },
    blog: {
      categories: uniq(blogPosts.map((p) => p.category)),
      categoryCounts: tally(blogPosts.map((p) => p.category)),
      total: blogPosts.length,
      featuredId: (blogPosts.find((p) => p.featured) ?? blogPosts[0])?.id ?? "",
    },
    jobs: {
      departments: uniq(jobs.map((j) => j.department)),
      locations: uniq(jobs.map((j) => j.location)),
      types: uniq(jobs.map((j) => j.type)),
      departmentCounts: tally(jobs.map((j) => j.department)),
      total: jobs.length,
    },
  };

  return delay(cachedFacets);
}
