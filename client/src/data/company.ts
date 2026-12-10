/**
 * The company, in one file.
 *
 * Two kinds of fact live here and they are never mixed:
 *
 *   stated    supplied by the practice, shown as written
 *   `null`    not supplied yet; the site shows nothing in its place
 *
 * Anything an editor may change later (contact details, team, credentials,
 * testimonials, timeline) comes from the CMS and overrides what is here. Search
 * for TODO(practice) to see what is still needed.
 */
import founderPortrait from "@/assets/Praveen Singh.jpeg";
import { env } from "@/lib/env";

export const company = {
  name: "Indraprastha Engineers & Architects",
  short: "Indraprastha",
  positioning: "Architecture, engineering and real estate development",
  description:
    "An architecture, engineering and real estate organisation with more than 25 years of experience, working nationally from Lucknow.",
  city: "Lucknow",
  region: "Uttar Pradesh",
  /** Confirmed head office. */
  address: "C-Block, Indira Nagar, Lucknow, Uttar Pradesh",
  /**
   * TODO(practice): phone, email and WhatsApp. Three different invented numbers
   * were in the project, so none is shown. Set them in the console under
   * Settings, or with the VITE_CONTACT_* variables when there is no backend.
   */
  phone: env.contactPhone,
  email: env.contactEmail,
  whatsapp: env.contactWhatsapp,
} as const;

/** Evidence, not decoration: each line can be supported by the practice. */
export const legacyFacts = [
  { value: "25+", label: "years of organisational experience" },
  { value: "200+", label: "real estate projects delivered" },
  { value: "6", label: "building types, from houses to hospitals" },
] as const;

/** Building types delivered, as given by the practice. */
export const buildingTypes = [
  { name: "Residential houses", type: "Residential" },
  { name: "Villas", type: "Residential" },
  { name: "Commercial infrastructure", type: "Commercial" },
  { name: "Hospitals", type: "Institutional" },
  { name: "Educational institutes", type: "Institutional" },
  { name: "Polytechnics", type: "Institutional" },
] as const;

export type PillarId = "design" | "engineering" | "development";

export const pillars: {
  id: PillarId;
  name: string;
  line: string;
  body: string;
}[] = [
  {
    id: "design",
    name: "Architecture & Design",
    line: "What it should be",
    body: "Buildings and interiors planned from the site, the brief and the budget, and drawn so they can be built.",
  },
  {
    id: "engineering",
    name: "Engineering & Project Delivery",
    line: "How it stands, and how it gets built",
    body: "Ground, structure, construction and management treated as one sequence instead of four contracts.",
  },
  {
    id: "development",
    name: "Real Estate & Land Development",
    line: "Where it belongs",
    body: "Land studied, laid out and serviced, and developments taken from feasibility to handover.",
  },
];

/** How a project moves. Stages are offered separately; few clients need all. */
export const approach = [
  {
    title: "Understanding the vision",
    desc: "We walk the site, listen to the brief and ask what the budget has to cover. If the three do not fit together, you hear it at this stage.",
  },
  {
    title: "Planning and feasibility",
    desc: "Survey, soil, by-laws and access set out what the site allows. Options are compared on area, cost and time before one is chosen.",
  },
  {
    title: "Design and engineering",
    desc: "Architecture, structure and services are drawn against each other, so the plan and the frame are settled together.",
  },
  {
    title: "Execution and supervision",
    desc: "Work is built or supervised against approved drawings, with inspections recorded before anything is covered up.",
  },
  {
    title: "Delivery and beyond",
    desc: "Snags cleared, documents handed over and the building explained to the people who will run it.",
  },
] as const;

export const philosophy = [
  {
    title: "Say the difficult thing early",
    body: "A budget problem raised in the third week is a conversation. Raised in the eighth month, it is a crisis.",
  },
  {
    title: "Draw it as it will be built",
    body: "A detail that cannot be built by the people on site is not a finished detail.",
  },
  {
    title: "Engineer it while it can still move",
    body: "Most of a structure's cost is fixed when the grid is. That is when an engineer belongs in the room.",
  },
  {
    title: "Keep a record",
    body: "What was specified, what was inspected and what was changed should be written down, and the client should have a copy.",
  },
] as const;

/** Working practices, described as practices. Certificates come from the CMS. */
export const qualityPractices = [
  {
    title: "Coordinated drawings",
    body: "Architectural, structural and services sheets are checked against each other before they are issued.",
  },
  {
    title: "Design to the applicable standards",
    body: "Loads, materials and seismic design follow the relevant Indian Standards, listed in a design basis for each project.",
  },
  {
    title: "Inspection before concealment",
    body: "Reinforcement, waterproofing and services are inspected while they can still be seen.",
  },
  {
    title: "Safety as part of the programme",
    body: "Access, shoring, lifting and working at height are planned with the sequence of work, not added to it.",
  },
] as const;

export const founder = {
  name: "Er. Praveen Kumar Singh",
  role: "Founder",
  qualifications: "Chartered Civil Engineer",
  portrait: founderPortrait,
  bio: "Er. Praveen Kumar Singh is a Chartered Civil Engineer and the founder of Indraprastha Engineers & Architects. The practice he leads has delivered houses, villas, commercial infrastructure, hospitals, educational institutes and polytechnics.",
  // TODO(practice): a message in his own words. Not drafted on his behalf.
  message: null as string | null,
} as const;

/**
 * The organisation's timeline. Dates are the practice's to give: entries with a
 * `null` year appear only in the console's checklist, never on the site.
 * Publish milestones under Timeline in the console.
 */
export const timelineNeeded = [
  "Establishment of the practice",
  "First completed project",
  "Entry into institutional work",
  "Start of real estate development",
  "Move to the Indira Nagar head office",
] as const;

export type SegmentId = "individual" | "commercial" | "institutional";

export const segments: {
  id: SegmentId;
  name: string;
  title: string;
  lead: string;
  needs: { title: string; body: string }[];
  services: string[];
  types: string[];
  journey: JourneyId;
  cta: string;
}[] = [
  {
    id: "individual",
    name: "Individual & Residential",
    title: "Building a home is a decision you make once.",
    lead: "For families and homeowners planning a house, a villa, an interior or a plot, usually for the first time.",
    needs: [
      {
        title: "Know what the plot allows",
        body: "Setbacks, floor area, soil and access checked before you commit to a design or a purchase.",
      },
      {
        title: "Know what it will cost",
        body: "An estimate tied to drawings and a specification, revised when either of them changes.",
      },
      {
        title: "Know who is responsible",
        body: "One practice answering for design, structure and, where you want it, the work on site.",
      },
    ],
    services: ["architecture", "interior-design", "structural-engineering", "construction"],
    types: ["Residential"],
    journey: "services",
    cta: "Discuss your home",
  },
  {
    id: "commercial",
    name: "Commercial & Corporate",
    title: "Space that has to earn its keep.",
    lead: "For businesses, developers and property owners commissioning offices, commercial buildings and mixed developments.",
    needs: [
      {
        title: "A grid that suits the use",
        body: "Column spacing, parking and cores studied together, because they decide how much of the floor can be used.",
      },
      {
        title: "A programme you can plan around",
        body: "Design, approvals, procurement and construction on one schedule, reported at a fixed rhythm.",
      },
      {
        title: "Support for your own team",
        body: "Engineering, management or supervision taken as separate scopes alongside consultants you already have.",
      },
    ],
    services: [
      "structural-engineering",
      "civil-engineering",
      "project-management",
      "construction",
      "real-estate-development",
    ],
    types: ["Commercial", "Industrial"],
    journey: "corporate",
    cta: "Start a corporate enquiry",
  },
  {
    id: "institutional",
    name: "Government & Institutional",
    title: "Buildings that serve people who never commissioned them.",
    lead: "For hospitals, schools, polytechnics, trusts and public bodies, where a building answers to many users and a formal process.",
    needs: [
      {
        title: "Documentation that stands up to review",
        body: "Design basis, drawings, quantities and records prepared for committees, auditors and approving authorities.",
      },
      {
        title: "Buildings that last in heavy use",
        body: "Structure, circulation and materials chosen for long service and simple maintenance.",
      },
      {
        title: "Experience with the building type",
        body: "The practice has delivered hospitals, educational institutes and polytechnics.",
      },
    ],
    services: ["architecture", "civil-engineering", "structural-engineering", "project-management"],
    types: ["Institutional", "Government"],
    journey: "corporate",
    cta: "Start an institutional enquiry",
  },
];

/* ------------------------------------------------------ enquiry journeys -- */

export type JourneyId = "services" | "property" | "corporate";

export const journeys: {
  id: JourneyId;
  /** Stored on the lead; matches EnquiryType on the server. */
  enquiryType: string;
  name: string;
  blurb: string;
}[] = [
  {
    id: "services",
    enquiryType: "Architecture & Engineering",
    name: "Architecture & Engineering",
    blurb: "A home, a building or a technical question.",
  },
  {
    id: "property",
    enquiryType: "Real Estate",
    name: "Real Estate",
    blurb: "A development, a property or a site visit.",
  },
  {
    id: "corporate",
    enquiryType: "Corporate & Institutional",
    name: "Corporate & Institutional",
    blurb: "An organisation, a tender or a partnership.",
  },
];

export const isJourney = (value: string | null): value is JourneyId =>
  journeys.some((journey) => journey.id === value);

/** Which case studies lead the home page. Unknown ids are skipped. */
export const selectedWork: readonly string[] = [
  "aranya-residence",
  "terraces-kalindi",
  "vidya-bhavan",
  "meridian-corporate-park",
  "aurum-medical",
];
