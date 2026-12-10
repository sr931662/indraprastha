/**
 * What the two models can show: the vocabulary, not the script.
 *
 * Pure data, no three.js: the React layer reads it to choose fallback stills,
 * the engine reads it to know where to go, and the tests read it to check that
 * neither can ask for something the other does not have. The scenes themselves
 * are in scenes.ts.
 *
 * Coordinates are model units, +Y up, front faces +Z.
 */

export type ModelId = "house" | "district";

/** Each model's layers, in the order they are built. Matches LAYERS in Blender. */
export const MODEL_LAYERS = {
  house: ["site", "foundation", "frame", "envelope", "interior", "glazing", "landscape"],
  district: ["site", "plots", "homes", "campusframe", "campus", "towerframe", "tower", "green"],
} as const;

export type HouseLayer = (typeof MODEL_LAYERS)["house"][number];
export type DistrictLayer = (typeof MODEL_LAYERS)["district"][number];

/** Trees. Drawn as branches only: paper-coloured leaves would just blot them. */
const PLANTING = new Set<string>(["landscape", "green"]);

export interface LayerState {
  /** 0 → 1: how far real material has risen through the layer. */
  build: number;
  /** 0 → 1: how far the pen has drawn it. */
  draw: number;
  /** Unbuilt surfaces: 0 = paper (hides what is behind), 1 = see-through. */
  ghost: number;
  /** Line strength. */
  ink: number;
  /** Units lifted clear of its place, for the exploded view. */
  lift: number;
}

export interface Shot {
  /** Degrees around the model from its front, positive to the right. */
  az: number;
  /** Degrees above the horizon. */
  el: number;
  dist: number;
  target: readonly [number, number, number];
}

/** Cycles renders in public/maquette, made by scripts/maquette/render.py. */
export const STILLS = [
  "hero",
  "stage-1",
  "stage-3",
  "stage-4",
  "district",
  "district-homes",
  "district-campus",
  "district-tower",
  "district-land",
] as const;
export type Still = (typeof STILLS)[number];

export interface Scene {
  model: ModelId;
  shot: Shot;
  layers: Record<string, LayerState>;
  /** Section plane in x: everything left of it is still a drawing. */
  cut: number;
  /** The visitor may slide the section plane. */
  slides?: boolean;
  /** 0 day → 1 dusk, lamps lit. */
  night: number;
  /** House only: setting-out grid and permitted volume. */
  grid: number;
  /** A dimension or name pinned to the model. Facts about the model only. */
  note?: { at: readonly [number, number, number]; text: string };
  /** Shown when the live model cannot run. */
  still: Still;
}

export const BUILT: LayerState = { build: 1, draw: 1, ghost: 0, ink: 1, lift: 0 };
export const DRAWN: LayerState = { build: 0, draw: 1, ghost: 0, ink: 1, lift: 0 };
export const GHOST: LayerState = { build: 0, draw: 1, ghost: 1, ink: 0.22, lift: 0 };
export const ABSENT: LayerState = { build: 0, draw: 0, ghost: 1, ink: 0, lift: 0 };

/** Far enough left that the section plane is off the board. */
export const NO_CUT = -24;

/** Every layer of a model in state `rest`, except the ones named. */
export function layersOf(
  model: ModelId,
  rest: LayerState,
  named: Partial<Record<string, LayerState>> = {},
): Record<string, LayerState> {
  return Object.fromEntries(
    MODEL_LAYERS[model].map((layer) => {
      const state = named[layer] ?? rest;
      return [layer, PLANTING.has(layer) ? { ...state, ghost: 1 } : state];
    }),
  );
}

/** The same scene before any of it is built, for the first move on screen. */
export const asDrawing = (scene: Scene): Scene => ({
  ...scene,
  note: undefined,
  layers: layersOf(scene.model, DRAWN),
});

/* -------------------------------------------------------------- framing -- */

export interface Framing {
  /** Multiplies every shot's distance so the board fits the column it has. */
  zoom: number;
  /** Fractions of the view the model is pushed off centre. */
  shiftX: number;
  shiftY: number;
}

export const FOV = 24;

/** Below this width the model is a band above the text instead of beside it. */
export const STACKED = 900;

/**
 * Shared with the poster, so the still and the live model land on one another.
 * Width and height are the view's, not the window's.
 */
export function framing(width: number, height: number): Framing {
  const aspect = width / Math.max(height, 1);
  // The board may bleed a little off the edge; the building may not.
  if (width < STACKED) return { zoom: Math.max(1, 1.12 / aspect), shiftX: 0, shiftY: 0.01 };
  return { zoom: Math.max(1.2, 2.22 / aspect), shiftX: 0.205, shiftY: 0 };
}
