import type { IconName } from "@/components/ui/Icon";

export interface NavItem {
  label: string;
  to: string;
  children?: { label: string; to: string }[];
}

/** The site map. The header, the mobile menu and the footer all read this. */
export const NAV: NavItem[] = [
  {
    label: "About us",
    to: "/about",
    children: [
      { label: "Our legacy", to: "/about#legacy" },
      { label: "Our philosophy", to: "/about#philosophy" },
      { label: "Leadership and team", to: "/about#leadership" },
      { label: "Quality and credentials", to: "/about#quality" },
      { label: "Corporate capability", to: "/corporate-capability" },
    ],
  },
  {
    label: "Expertise",
    to: "/expertise",
    children: [
      { label: "Architecture & Design", to: "/expertise/architecture" },
      { label: "Interior Design", to: "/expertise/interior-design" },
      { label: "Civil Engineering", to: "/expertise/civil-engineering" },
      { label: "Structural Engineering", to: "/expertise/structural-engineering" },
      { label: "Construction & Execution", to: "/expertise/construction" },
      { label: "Project Management", to: "/expertise/project-management" },
      { label: "Land Development", to: "/expertise/land-development" },
      { label: "Real Estate Development", to: "/expertise/real-estate-development" },
    ],
  },
  { label: "Our work", to: "/work" },
  {
    label: "Who we serve",
    to: "/who-we-serve",
    children: [
      { label: "Individual and residential", to: "/who-we-serve/individual" },
      { label: "Commercial and corporate", to: "/who-we-serve/commercial" },
      { label: "Government and institutional", to: "/who-we-serve/institutional" },
    ],
  },
  {
    label: "Developments",
    to: "/developments",
    children: [
      { label: "Active", to: "/developments?stage=active" },
      { label: "Upcoming", to: "/developments?stage=upcoming" },
      { label: "Completed", to: "/developments?stage=completed" },
    ],
  },
];

/** Social profiles come from Settings in the console; these are their icons. */
export const SOCIAL_ICONS: Record<string, { icon: IconName; label: string }> = {
  linkedin: { icon: "linkedin", label: "LinkedIn" },
  instagram: { icon: "instagram", label: "Instagram" },
  facebook: { icon: "facebook", label: "Facebook" },
  youtube: { icon: "youtube", label: "YouTube" },
};
