import type { LicenceTierId, ProjectStatus, TurnkeyStatus } from "@/types";

export interface StatusMeta {
  label: string;
  colour: string;
  /** Sort weight — available stock first, sold out last. */
  order: number;
}

export const STATUS_META: Record<TurnkeyStatus, StatusMeta> = {
  "ready-to-sell": { label: "Ready to Sell", colour: "#2e5a32", order: 0 },
  "under-development": { label: "Under Development", colour: "#9a5620", order: 1 },
  "coming-soon": { label: "Coming Soon", colour: "#8a6a1f", order: 2 },
  planning: { label: "Planning", colour: "#4a5b8c", order: 3 },
  "sold-out": { label: "Sold Out", colour: "#6b7a70", order: 4 },
};

export const STATUS_ORDER: TurnkeyStatus[] = [
  "ready-to-sell",
  "under-development",
  "coming-soon",
  "planning",
  "sold-out",
];

export type CtaIntent = "register" | "details" | "visit" | "similar";

export const CTA_BY_STATUS: Record<TurnkeyStatus, { label: string; intent: CtaIntent }> = {
  "coming-soon": { label: "Register Interest", intent: "register" },
  planning: { label: "Register Interest", intent: "register" },
  "under-development": { label: "Request Details", intent: "details" },
  "ready-to-sell": { label: "Schedule a Visit", intent: "visit" },
  "sold-out": { label: "Explore Similar Projects", intent: "similar" },
};

/** A project's real state. Never softened: a concept is called a concept. */
export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  completed: "Completed",
  ongoing: "Ongoing",
  proposed: "Proposed",
  conceptual: "Concept only",
};

/** The five sales statuses, as the three groups a buyer thinks in. */
export type DevelopmentGroupId = "active" | "upcoming" | "completed";
export const DEVELOPMENT_GROUP: Record<TurnkeyStatus, { id: DevelopmentGroupId; label: string }> = {
  "ready-to-sell": { id: "active", label: "Active, ready for possession" },
  "under-development": { id: "active", label: "Active, under construction" },
  "coming-soon": { id: "upcoming", label: "Upcoming" },
  planning: { id: "upcoming", label: "Upcoming, in planning" },
  "sold-out": { id: "completed", label: "Completed, fully sold" },
};

/** Zoom ceiling applied to an unlicensed floor plan preview. */
export const PREVIEW_MAX_ZOOM = 1.3;
export const VIEWER_MAX_ZOOM = 4;

export const LICENCE_ORDER: LicenceTierId[] = ["personal", "commercial", "extended"];
