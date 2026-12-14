import type { AdminIconName } from "./ui";

/**
 * The console's navigation, grouped by the work it supports.
 *
 * Every entry names the permission it needs; the shell hides what the user
 * cannot use (the API refuses it regardless — this only keeps the menu honest).
 */
export interface NavEntry {
  to: string;
  label: string;
  icon: AdminIconName;
  permission: string;
}

export interface NavGroup {
  label: string;
  items: NavEntry[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Command",
    items: [
      { to: "/admin", label: "Overview", icon: "dashboard", permission: "dashboard.read" },
      { to: "/admin/enquiries", label: "Enquiries", icon: "mail", permission: "crm.lead.read" },
    ],
  },
  {
    label: "Portfolio",
    items: [
      { to: "/admin/content/project", label: "Projects", icon: "building", permission: "cms.read" },
      {
        to: "/admin/content/turnkey",
        label: "Developments",
        icon: "crane",
        permission: "cms.read",
      },
      { to: "/admin/content/plan", label: "Floor plans", icon: "drafting", permission: "cms.read" },
    ],
  },
  {
    label: "Studio",
    items: [
      { to: "/admin/content/service", label: "Services", icon: "layers", permission: "cms.read" },
      { to: "/admin/content/team", label: "Team", icon: "users", permission: "cms.read" },
      {
        to: "/admin/content/credential",
        label: "Credentials",
        icon: "award",
        permission: "cms.read",
      },
      {
        to: "/admin/content/testimonial",
        label: "Testimonials",
        icon: "quote",
        permission: "cms.read",
      },
      {
        to: "/admin/content/milestone",
        label: "Timeline",
        icon: "calendar",
        permission: "cms.read",
      },
    ],
  },
  {
    label: "Publishing",
    items: [
      { to: "/admin/content/post", label: "Insights", icon: "book", permission: "cms.read" },
      { to: "/admin/content/page", label: "Pages", icon: "list", permission: "cms.read" },
      { to: "/admin/content/job", label: "Careers", icon: "briefcase", permission: "cms.read" },
      { to: "/admin/media", label: "Media", icon: "image", permission: "cms.read" },
      { to: "/admin/settings", label: "Settings", icon: "sliders", permission: "cms.read" },
    ],
  },
];

export const ALL_NAV = NAV_GROUPS.flatMap((group) => group.items);

/** The nav entry a path belongs to: the longest matching prefix. */
export function navFor(pathname: string): NavEntry | undefined {
  return [...ALL_NAV]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) => (item.to === "/admin" ? pathname === "/admin" : pathname.startsWith(item.to)));
}

/** Quick-create actions, each gated on the permission its target needs. */
export const QUICK_CREATE: {
  to: string;
  label: string;
  icon: AdminIconName;
  permission: string;
}[] = [
  {
    to: "/admin/content/project/new",
    label: "New project",
    icon: "building",
    permission: "cms.write",
  },
  {
    to: "/admin/content/turnkey/new",
    label: "New development",
    icon: "crane",
    permission: "cms.write",
  },
  {
    to: "/admin/content/service/new",
    label: "New service",
    icon: "layers",
    permission: "cms.write",
  },
  {
    to: "/admin/content/testimonial/new",
    label: "New testimonial",
    icon: "quote",
    permission: "cms.write",
  },
  { to: "/admin/media", label: "Upload to gallery", icon: "upload", permission: "cms.media.write" },
  { to: "/admin/enquiries", label: "Manage enquiries", icon: "mail", permission: "crm.lead.read" },
];
