import { canPortal, type PortalAction } from "@/lib/memberships/permissions";
import type { CondoAssignableRole } from "@/lib/memberships/types";

export type PortalLinkKey =
  | "home"
  | "extract"
  | "documents"
  | "occurrences"
  | "requests"
  | "announcements"
  | "budget";

export type PortalLink = { key: PortalLinkKey; path: string };

type Access = { role: CondoAssignableRole; ownerId: string | null };

const PORTAL_LINKS: (PortalLink & {
  action?: PortalAction;
  needsOwner?: boolean;
})[] = [
  { key: "home", path: "/portal" },
  {
    key: "extract",
    path: "/portal/extract",
    action: "readExtract",
    needsOwner: true,
  },
  { key: "documents", path: "/portal/documents", action: "readDocuments" },
  {
    key: "occurrences",
    path: "/portal/occurrences",
    action: "readOccurrences",
  },
  {
    key: "requests",
    path: "/portal/requests",
    action: "readRequests",
  },
  {
    key: "announcements",
    path: "/portal/announcements",
    action: "readAnnouncements",
  },
  { key: "budget", path: "/portal/budget", action: "readBudget" },
];

/** Portal links one membership may open. The single source of truth for the tab bar and ⌘K. */
export function portalLinksFor(access: Access | undefined): PortalLink[] {
  return PORTAL_LINKS.filter((link) => {
    if (!link.action) return true;
    if (!access) return false;
    if (link.needsOwner && !access.ownerId) return false;
    return canPortal(access.role, link.action);
  }).map(({ key, path }) => ({ key, path }));
}

/** Paths available through at least one of the given memberships. */
export function portalPathsForAny(accesses: Access[]): Set<string> {
  const paths = new Set<string>(["/portal"]);
  for (const access of accesses) {
    for (const link of portalLinksFor(access)) paths.add(link.path);
  }
  return paths;
}
