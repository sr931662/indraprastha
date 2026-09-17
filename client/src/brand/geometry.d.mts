/** Types for geometry.mjs, which is plain JS so the Node build script can import it too. */
export declare const INK: string;
export declare const GOLD: string;
export declare const GOLD_LIGHT: string;
export declare const PAPER: string;
export declare const SHELL: Record<
  "roofLeft" | "roofRight" | "wallLeft" | "wallRight" | "base",
  string
>;
export declare const INTERIOR: Record<
  "towerNavy" | "towerNavyStep" | "towerGold" | "towerGoldStep" | "arch" | "mullion",
  string
>;
export declare const STROKE: Record<"shell" | "interior" | "detail" | "base", string | number>;
export declare const WORDMARK: Record<"name" | "sub" | "tagline", string>;
