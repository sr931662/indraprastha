/**
 * Domain types.
 *
 * These are the contract between the UI and the API layer. When the FastAPI
 * service lands in /server its Pydantic schemas should mirror these names so
 * the mock adapter can be swapped for HTTP without touching components.
 */

/* -------------------------------------------------------------- primitives */
export type ISODate = string;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* ---------------------------------------------------------------- services */
export interface ServiceProcessStep {
  title: string;
  desc: string;
}

export interface Faq {
  q: string;
  a: string;
}

export interface Service {
  id: string;
  name: string;
  /** Business pillar: see `pillars` in data/company.ts. */
  pillar: string;
  /** Ids of services usually taken with this one. */
  related: string[];
  icon: string;
  tagline: string;
  summary: string;
  points: string[];
  hero: string;
  overview: string;
  solves: string[];
  process: ServiceProcessStep[];
  deliverables: string[];
  faqs: Faq[];
  projects: string[];
}

/* ------------------------------------------------------- completed projects */
export type ProjectType =
  "Residential" | "Commercial" | "Institutional" | "Industrial" | "Renovation";

export type ProjectStatus = "completed" | "ongoing" | "proposed" | "conceptual";

export interface DocumentLink {
  title: string;
  url: string;
}

export interface ProjectHighlight {
  value: string;
  label: string;
}

export interface ProjectQuote {
  text: string;
  cite: string;
}

/**
 * A project as the public API sends it.
 *
 * The server decides what is disclosed: anything not approved for publication
 * arrives empty (`""`, `[]`) or `null`, and internal fields never arrive at
 * all. Components render what is present and must never assume a value exists.
 */
export interface CompletedProject {
  id: string;
  name: string;
  /** Empty unless the client has authorised being named. */
  client: string;
  /** The approved neighbourhood — or the exact location, once cleared. */
  location: string;
  city: string;
  type: ProjectType;
  year: number;
  /** Empty unless area is approved for display. */
  area: string;
  /** Empty unless duration is approved for display. */
  duration: string;
  servicesUsed: string[];
  featured: boolean;
  cover: string;
  excerpt: string;
  /** completed | ongoing | proposed | conceptual — or null when not disclosed. */
  status: ProjectStatus | null;
  /** What this practice was responsible for. Empty means not yet recorded. */
  scope: string;
  sectors: string[];
  /** Demonstration content: labelled wherever it appears. */
  sample: boolean;
  /** An approved interactive 3D model exists (listing payloads carry only this). */
  hasModel?: boolean;
  /** Approved 3D model (GLB) and its poster render; null unless approved. */
  model?: string | null;
  modelPoster?: string | null;
  video?: string | null;
  documents: DocumentLink[];
  overview: string;
  challenge: string;
  approach: string;
  architecture: string;
  engineering: string;
  execution: string;
  /** Public summary of the brief. */
  brief?: string;
  /** Curated qualitative highlights. */
  publicHighlights?: string[];
  /** Approved results narrative. */
  results?: string;
  /** Approved figures, shown with results. */
  highlights: ProjectHighlight[];
  gallery: string[];
  /** Approved public map link. */
  mapUrl?: string | null;
  quote?: ProjectQuote | null;
}

/* ---------------------------------------------------------------- turn-key */
export type TurnkeyStatus =
  "coming-soon" | "planning" | "under-development" | "ready-to-sell" | "sold-out";

export interface SpecRow {
  k: string;
  v: string;
}

export interface ConfigRow {
  config: string;
  area: string;
  plot: string;
  price: string;
  availability: string;
}

export interface LocationAdvantage {
  name: string;
  dist: string;
}

export interface ProgressItem {
  label: string;
  value: number;
}

export interface TurnkeyProject {
  id: string;
  name: string;
  status: TurnkeyStatus;
  stage: string;
  progress: number;
  location: string;
  city: string;
  propertyType: string;
  configurations: string[];
  areaRange: string;
  areaMin: number;
  priceLabel: string;
  priceValue: number;
  possession: string;
  possessionYear: number;
  units: number;
  unitsAvailable: number;
  featured: boolean;
  cover: string;
  amenities: string[];
  excerpt: string;
  overview: string;
  architecture: string;
  specifications: SpecRow[];
  configTable: ConfigRow[];
  locationAdvantages: LocationAdvantage[];
  progressItems: ProgressItem[];
  gallery: string[];
  faqs: Faq[];
  sample: boolean;
  /** Present only when it can be checked against the RERA register. */
  reraNumber?: string | null;
  reraUrl?: string | null;
  brochure?: string | null;
  masterplan?: string | null;
  floorPlans: DocumentLink[];
}

/* ------------------------------------------------------------- floor plans */
export type RoomType =
  | "living"
  | "dining"
  | "kitchen"
  | "bed"
  | "bath"
  | "office"
  | "meeting"
  | "retail"
  | "storage"
  | "utility"
  | "generic";

export interface PlanRoom {
  /** Room name. */
  n: string;
  /** Target area in square feet — drives the layout split. */
  a: number;
  /** Drives which furniture block is drawn. */
  t?: RoomType;
}

export interface FloorPlan {
  id: string;
  code: string;
  name: string;
  category: string;
  infrastructure: string;
  style: string;
  builtUpArea: number;
  carpetArea: number;
  dim: { w: number; d: number };
  floors: number;
  bedrooms: number;
  bathrooms: number;
  facing: string;
  flooring: string[];
  formats: string[];
  price: number;
  mrp: number;
  rating: number;
  reviews: number;
  sales: number;
  author: string;
  released: ISODate;
  compliance: string[];
  featured: boolean;
  /** Index of the one room left legible in a locked preview. */
  sampleRoom: number;
  excerpt: string;
  description: string;
  rooms: PlanRoom[];
}

export type LicenceTierId = "personal" | "commercial" | "extended";

export interface LicenceTier {
  id: LicenceTierId;
  name: string;
  /** Price multiplier applied to the plan's base price. */
  mult: number;
  blurb: string;
  popular?: boolean;
  includes: string[];
  excludes: string[];
}

export interface Licence {
  planId: string;
  tier: LicenceTierId;
  buyer: string;
  /**
   * The address the licence was issued to. Every unlock and download must
   * present the code *and* this address, so a leaked code on its own is inert.
   */
  email: string;
  licenceId: string;
  purchasedAt: ISODate;
}

/* ---------------------------------------------------------------- editorial */
export interface BlogBlock {
  type: "p" | "h2" | "h3";
  text: string;
}

export interface BlogPost {
  id: string;
  title: string;
  category: string;
  date: ISODate;
  readTime: number;
  author: string;
  authorRole: string;
  featured: boolean;
  cover: string;
  excerpt: string;
  body: BlogBlock[];
}

/* ----------------------------------------------------------------- careers */
export interface Job {
  id: string;
  title: string;
  department: string;
  location: string;
  type: string;
  experience: string;
  posted: ISODate;
  salary: string;
  summary: string;
  about: string;
  responsibilities: string[];
  requirements: string[];
  preferred: string[];
}

/* ----------------------------------------------------------------- company */
export interface TeamMember {
  name: string;
  role: string;
  img: string;
  bio: string;
  qualifications: string;
}

export interface Credential {
  id: string;
  name: string;
  category: string;
  issuer: string;
  number?: string | null;
  validUntil?: ISODate | null;
  document?: string | null;
}

export interface Testimonial {
  id: string;
  name: string;
  designation?: string | null;
  organisation?: string | null;
  quote: string;
  project?: string | null;
}

export interface Milestone {
  id: string;
  year: string;
  title: string;
  desc: string;
  image?: string | null;
}

/** Everything about the company an editor maintains. Any list may be empty. */
export interface CompanyContent {
  team: TeamMember[];
  credentials: Credential[];
  testimonials: Testimonial[];
  milestones: Milestone[];
}

export interface ProcessStep {
  title: string;
  desc: string;
}

export interface Stat {
  value: number;
  suffix: string;
  label: string;
}

/* ------------------------------------------------------------------ search */
export type SearchKind = "project" | "turnkey" | "plan" | "blog" | "service";

export interface SearchResult {
  kind: SearchKind;
  id: string;
  title: string;
  excerpt: string;
  image?: string;
  href: string;
  score: number;
}

/* ------------------------------------------------------------------- forms */
export interface EnquiryPayload {
  name: string;
  email: string;
  phone: string;
  company?: string;
  enquiryType: string;
  projectType?: string;
  budget?: string;
  message: string;
  project?: string;

  /* Answers that belong to one journey or another. */
  designation?: string;
  service?: string;
  projectLocation?: string;
  projectScope?: string;
  configuration?: string;
  contactTime?: string;
  siteVisit?: boolean;

  /** One per form. Lets a retry be recognised, and documents be attached. */
  submissionId?: string;
  origin?: Record<string, string>;
  /** Honeypot. Invisible to people. */
  website?: string;
}

export interface ApplicationPayload {
  role: string;
  name: string;
  email: string;
  phone: string;
  experience: string;
  portfolio?: string;
  cover?: string;
  resumeName?: string;
}

export interface CheckoutPayload {
  planId: string;
  tier: LicenceTierId;
  name: string;
  email: string;
}

export interface SubmissionResult {
  ok: true;
  reference: string;
  receivedAt: ISODate;
}
