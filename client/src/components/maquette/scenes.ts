/**
 * Every view of the two models the site uses.
 *
 * The house explains how the practice works; the district shows what it works
 * on. Labels state facts about the model, never about a real project.
 */
import {
  ABSENT,
  BUILT,
  DRAWN,
  type DistrictLayer,
  GHOST,
  type HouseLayer,
  type LayerState,
  layersOf,
  NO_CUT,
  type Scene,
} from "./shots";

type Named<L extends string> = Partial<Record<L, LayerState>>;
type Extra = Partial<Omit<Scene, "model" | "layers">>;

const house = (rest: LayerState, named: Named<HouseLayer> = {}, extra: Extra = {}): Scene => ({
  model: "house",
  shot: { az: 34, el: 13, dist: 61, target: [-0.6, 3.6, 0] },
  cut: NO_CUT,
  night: 0,
  grid: 0,
  still: "hero",
  ...extra,
  layers: layersOf("house", rest, named),
});

const district = (
  rest: LayerState,
  named: Named<DistrictLayer> = {},
  extra: Extra = {},
): Scene => ({
  model: "district",
  shot: { az: 18, el: 24, dist: 62, target: [0, 1.2, 0] },
  cut: NO_CUT,
  night: 0,
  grid: 0,
  still: "district",
  ...extra,
  layers: layersOf("district", rest, named),
});

/* ---------------------------------------------------------------- house -- */

/** The first paint and the poster. render.py mirrors this shot. */
export const HERO = house(BUILT, {}, { shot: { az: 25, el: 10.5, dist: 58, target: [0, 3.5, 0] } });

/** Straight-on section: the left half drawn, the right half built. */
export const SECTION = house(
  BUILT,
  {},
  { shot: { az: 0, el: 3.5, dist: 56, target: [-0.6, 4.2, 0] }, cut: 0, slides: true },
);

/** One per entry in `approach` in data/company.ts, in order. */
export const APPROACH_SCENES: readonly Scene[] = [
  house(
    ABSENT,
    { site: BUILT },
    {
      shot: { az: 30, el: 25, dist: 62, target: [0, 0.8, 0] },
      note: { at: [-11, 1.7, -7.5], text: "The site as found" },
      still: "stage-1",
    },
  ),
  house(
    ABSENT,
    { site: BUILT, foundation: { ...GHOST, ink: 0.9 } },
    {
      shot: { az: 24, el: 25, dist: 62, target: [0, 2.2, 0] },
      grid: 1,
      note: { at: [0, 11.05, 7.2], text: "Permitted volume" },
      still: "stage-1",
    },
  ),
  house(
    DRAWN,
    { frame: BUILT, foundation: BUILT, envelope: GHOST, glazing: GHOST, interior: GHOST },
    {
      shot: { az: 37, el: 11, dist: 58, target: [0.3, 3.4, 0] },
      note: { at: [4.2, 6.1, 6.5], text: "Frame and plan, together" },
      still: "stage-3",
    },
  ),
  house(
    BUILT,
    { envelope: { ...BUILT, build: 0.62, ghost: 1, ink: 0.4 }, glazing: GHOST, landscape: ABSENT },
    {
      shot: { az: 31, el: 12, dist: 58, target: [0, 3.6, 0] },
      note: { at: [4.85, 6.2, 2], text: "Envelope, rising" },
      still: "stage-4",
    },
  ),
  house(BUILT, {}, { shot: { az: 24, el: 7, dist: 55, target: [0, 3.7, 0] }, night: 1 }),
];

/* ------------------------------------------------------------- district -- */

export const DISTRICT = district(BUILT);

const HOMES = { az: 24, el: 13, dist: 30, target: [-12.4, 1, -4.2] } as const;
const CAMPUS = { az: 24, el: 16, dist: 42, target: [4, 1.4, -2.6] } as const;
const TOWER = { az: 34, el: 11, dist: 44, target: [4.6, 3.2, 1.6] } as const;
const LAND = { az: -22, el: 32, dist: 38, target: [-9.6, 0, 3.6] } as const;

/**
 * The board, sliced along the cross street. West of it there is nothing,
 * which keeps the text beside the model clear without moving the
 * camera somewhere unnatural. The gold edge is the section line.
 */
const SLICED = { ...BUILT, ghost: 1, ink: 0 };
const STREET = -4;
const FAINT = { ...GHOST, ink: 0.13 };

/** Focus on one part of the district while the rest falls back to a drawing. */
export const DISTRICT_FOCUS = {
  homes: district(
    DRAWN,
    {
      site: BUILT,
      plots: BUILT,
      homes: BUILT,
      green: BUILT,
      campusframe: ABSENT,
      towerframe: ABSENT,
    },
    { shot: HOMES, still: "district-homes" },
  ),
  campus: district(
    ABSENT,
    { site: SLICED, plots: SLICED, campusframe: BUILT, campus: BUILT, green: SLICED, tower: FAINT },
    { shot: CAMPUS, cut: STREET, still: "district-campus" },
  ),
  tower: district(
    ABSENT,
    { site: SLICED, plots: SLICED, towerframe: BUILT, tower: BUILT, campus: DRAWN, green: SLICED },
    { shot: TOWER, cut: STREET, still: "district-tower" },
  ),
  land: district(
    GHOST,
    {
      site: BUILT,
      plots: BUILT,
      homes: DRAWN,
      green: DRAWN,
      campusframe: ABSENT,
      towerframe: ABSENT,
    },
    { shot: LAND, still: "district-land" },
  ),
} as const;

/** The three business pillars, on one board. */
export const PILLAR_SCENES: Record<string, Scene> = {
  design: DISTRICT_FOCUS.homes,
  engineering: district(
    ABSENT,
    // Only the structure. The board all but disappears, and leaves the text alone.
    { site: FAINT, campusframe: BUILT, towerframe: BUILT, campus: GHOST, tower: GHOST },
    {
      shot: { az: 30, el: 13, dist: 42, target: [2.8, 2.9, 0] },
      note: { at: [3, 6.9, 7.4], text: "Braced core" },
      still: "district-campus",
    },
  ),
  development: district(
    GHOST,
    {
      site: BUILT,
      plots: BUILT,
      homes: BUILT,
      green: BUILT,
      campusframe: ABSENT,
      towerframe: ABSENT,
    },
    {
      shot: LAND,
      note: { at: [-12.4, 0.2, 8.4], text: "Plots set out" },
      still: "district-land",
    },
  ),
};

/* ------------------------------------------------------------- services -- */

/** Keyed by service id, for the service's own page. */
const SERVICE_SCENES: Record<string, Scene> = {
  architecture: house(
    BUILT,
    {},
    {
      shot: { az: 38, el: 5, dist: 54, target: [-1.8, 4.2, 0] },
      note: { at: [0, 9.2, 5.2], text: "Lattice gable" },
    },
  ),
  "interior-design": house(
    BUILT,
    { envelope: GHOST, frame: GHOST, glazing: GHOST, landscape: ABSENT },
    {
      shot: { az: 20, el: 13, dist: 52, target: [-1.4, 3.4, 0] },
      note: { at: [-2.3, 5.1, 3], text: "Double-height room" },
    },
  ),
  "civil-engineering": house(
    ABSENT,
    { site: GHOST, foundation: BUILT, frame: GHOST },
    {
      shot: { az: 34, el: 20, dist: 60, target: [-0.6, 0.6, 0] },
      grid: 0,
      note: { at: [4.2, -1, 6.5], text: "Pad footings" },
      still: "stage-1",
    },
  ),
  "structural-engineering": house(
    GHOST,
    { foundation: BUILT, frame: BUILT, landscape: ABSENT },
    {
      shot: { az: 38, el: 9, dist: 56, target: [0.4, 3, 0] },
      note: { at: [4.2, 6.1, 6.5], text: "Six portal frames" },
      still: "stage-3",
    },
  ),
  construction: house(
    BUILT,
    { envelope: { ...BUILT, build: 0.44, ghost: 1, ink: 0.4 }, glazing: GHOST, landscape: ABSENT },
    { note: { at: [4.85, 5.3, 2], text: "Envelope, rising" }, still: "stage-4" },
  ),
  "project-management": house(
    BUILT,
    {
      foundation: { ...BUILT, lift: 1.8 },
      frame: { ...BUILT, lift: 3.9 },
      interior: { ...BUILT, lift: 3.9 },
      glazing: { ...BUILT, lift: 10.4 },
      envelope: { ...BUILT, lift: 10.4 },
    },
    {
      shot: { az: 36, el: 14, dist: 78, target: [0, 9.2, 0] },
      note: { at: [5, 14, 4], text: "Every package in sequence" },
    },
  ),
  "land-development": PILLAR_SCENES.development!,
  "real-estate-development": DISTRICT_FOCUS.homes,
};

/** An id the CMS adds later falls back to the finished house. */
export const serviceScene = (id: string): Scene => SERVICE_SCENES[id] ?? HERO;

/** The same services as seen on the district, for the Expertise overview. */
const ON_DISTRICT: Record<string, Scene> = {
  architecture: DISTRICT_FOCUS.homes,
  "interior-design": DISTRICT_FOCUS.campus,
  "civil-engineering": district(
    ABSENT,
    { site: BUILT, plots: BUILT, campusframe: GHOST, towerframe: GHOST, homes: GHOST },
    { shot: { az: -8, el: 34, dist: 54, target: [-2, 0, 0] }, still: "district-land" },
  ),
  "structural-engineering": PILLAR_SCENES.engineering!,
  construction: district(
    DRAWN,
    {
      towerframe: BUILT,
      tower: { ...BUILT, build: 0.45, ghost: 1, ink: 0.3 },
      campusframe: ABSENT,
      campus: GHOST,
      homes: ABSENT,
      site: SLICED,
      plots: SLICED,
      green: ABSENT,
    },
    { shot: TOWER, cut: STREET, still: "district-tower" },
  ),
  "project-management": DISTRICT,
  "land-development": DISTRICT_FOCUS.land,
  "real-estate-development": PILLAR_SCENES.development!,
};
export const serviceOnDistrict = (id: string): Scene => ON_DISTRICT[id] ?? DISTRICT;

/* ----------------------------------------------- portfolio, developments -- */

/** Portfolio categories (CompletedProject["type"]) → the part they are about. */
export function portfolioScene(type: string): Scene {
  if (type === "Residential") return DISTRICT_FOCUS.homes;
  if (type === "Commercial" || type === "Industrial") return DISTRICT_FOCUS.tower;
  if (type === "Institutional" || type === "Government") return DISTRICT_FOCUS.campus;
  return DISTRICT;
}

/** A development's stage, told the only way that cannot mislead: how built it is. */
export const DEVELOPMENT_SCENES: Record<string, Scene> = {
  "": { ...DISTRICT, shot: { az: -10, el: 24, dist: 52, target: [-5, 0.8, 0] } },
  upcoming: DISTRICT_FOCUS.land,
  active: district(
    GHOST,
    {
      site: BUILT,
      plots: BUILT,
      homes: { ...BUILT, build: 0.48, ghost: 0 },
      green: ABSENT,
      campusframe: ABSENT,
      towerframe: ABSENT,
      campus: ABSENT,
      tower: ABSENT,
    },
    { shot: HOMES, still: "district-homes" },
  ),
  completed: DISTRICT_FOCUS.homes,
};

/** Client segments (data/company.ts) → scene. */
export const SEGMENT_SCENES: Record<string, Scene> = {
  individual: HERO,
  commercial: DISTRICT_FOCUS.tower,
  institutional: DISTRICT_FOCUS.campus,
};

/** Everything above, for the tests. */
export const ALL_SCENES: readonly Scene[] = [
  HERO,
  SECTION,
  DISTRICT,
  ...APPROACH_SCENES,
  ...Object.values(DISTRICT_FOCUS),
  ...Object.values(PILLAR_SCENES),
  ...Object.values(SERVICE_SCENES),
  ...Object.values(ON_DISTRICT),
  ...Object.values(DEVELOPMENT_SCENES),
  ...Object.values(SEGMENT_SCENES),
];
export const SERVICE_SCENE_IDS = Object.keys(SERVICE_SCENES);
