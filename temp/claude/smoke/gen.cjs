/* Port the verified prototype data + icon registry into typed TS modules. */
const fs = require("fs");
const path = require("path");

const UI = path.resolve("D:/Shivam folder/Mavicode/Projects/Indraprastha/ui");
const OUT = path.resolve("D:/Shivam folder/Mavicode/Projects/Indraprastha/client/src");

global.window = {};
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
require(path.join(UI, "js/data.js"));
require(path.join(UI, "js/icons.js"));

const D = global.window.DATA;

const j = (v) => JSON.stringify(v, null, 2);

/* ---------------------------------------------------------------- content */
const header = `/**
 * Demo content, ported verbatim from the verified vanilla prototype.
 *
 * This module is the ONLY place static content lives. When the FastAPI server
 * in /server comes online, set VITE_USE_MOCKS=false and the api layer will hit
 * real endpoints instead — no component changes required.
 */
import type {
  BlogPost,
  CompletedProject,
  FloorPlan,
  Job,
  LicenceTier,
  Office,
  ProcessStep,
  Service,
  Stat,
  TeamMember,
  TimelineEntry,
  TurnkeyProject,
  ValueItem,
} from "../types";

`;

const body = [
  `export const services: Service[] = ${j(D.services)};`,
  `export const completedProjects: CompletedProject[] = ${j(D.completedProjects)};`,
  `export const turnkeyProjects: TurnkeyProject[] = ${j(D.turnkeyProjects)};`,
  `export const blogPosts: BlogPost[] = ${j(D.blogs)};`,
  `export const jobs: Job[] = ${j(D.jobs)};`,
  `export const floorPlans: FloorPlan[] = ${j(D.floorPlans)};`,
  `export const licenceTiers: LicenceTier[] = ${j(D.LICENSE_TIERS)};`,
  `export const team: TeamMember[] = ${j(D.team)};`,
  `export const timeline: TimelineEntry[] = ${j(D.timeline)};`,
  `export const values: ValueItem[] = ${j(D.values)};`,
  `export const offices: Office[] = ${j(D.offices)};`,
  `export const processSteps: ProcessStep[] = ${j(D.processSteps)};`,
  `export const stats: Stat[] = ${j(D.stats)};`,
  `export const flooringTypes = ${j(D.FLOORING_TYPES)} as const;`,
  `export const infraTypes = ${j(D.INFRA_TYPES)} as const;`,
  `export const blogCategories = ${j(D.BLOG_CATEGORIES)} as const;`,
  `export const projectTypes = ${j(D.PROJECT_TYPES)} as const;`,
  `export const imagePool = ${j(D.IMG)};`,
].join("\n\n");

fs.mkdirSync(path.join(OUT, "data"), { recursive: true });
fs.writeFileSync(path.join(OUT, "data/content.ts"), header + body + "\n", "utf8");

/* ------------------------------------------------------------------ icons */
// Re-read the raw source to recover the path strings with their original quoting.
const iconSrc = fs.readFileSync(path.join(UI, "js/icons.js"), "utf8");
const start = iconSrc.indexOf("var PATHS = {");
const end = iconSrc.indexOf("\n  };", start);
const pathsBlock = iconSrc.slice(start + "var PATHS = ".length, end + 4).trim();

const iconsTs = `/**
 * Inline SVG path registry, ported from the prototype.
 * Every glyph is a 24x24 stroke icon that inherits currentColor.
 */
export const iconPaths = ${pathsBlock.replace(/;$/, "")} as const;

export type IconName = keyof typeof iconPaths;

export const iconNames = Object.keys(iconPaths) as IconName[];
`;

fs.writeFileSync(path.join(OUT, "components/ui/iconPaths.ts"), iconsTs, "utf8");

console.log("content.ts   ", fs.statSync(path.join(OUT, "data/content.ts")).size, "bytes");
console.log("iconPaths.ts ", fs.statSync(path.join(OUT, "components/ui/iconPaths.ts")).size, "bytes");
console.log("counts:", {
  services: D.services.length,
  completed: D.completedProjects.length,
  turnkey: D.turnkeyProjects.length,
  blogs: D.blogs.length,
  jobs: D.jobs.length,
  plans: D.floorPlans.length,
  icons: Object.keys(global.window.ICON_NAMES ? {} : {}).length || global.window.ICON_NAMES.length,
});
