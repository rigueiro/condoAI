import { canManager } from "@/lib/team/permissions";
import type { TeamRole } from "@/lib/team/types";
import { MANAGER_NAV, type NavLinkDef } from "./config";

export type RouteAccess = { allowed: true } | { allowed: false; redirectTo: string };

const MANAGER_LINKS: NavLinkDef[] = MANAGER_NAV.flatMap((entry) =>
  entry.type === "link" ? [entry.link] : entry.group.items,
);

/** Manager workspace routes that are not listed in the main nav (e.g. account settings). */
const MANAGER_ONLY_ROUTES = ["/account"] as const;

export function isManagerOnlyRoute(pathname: string): boolean {
  return MANAGER_ONLY_ROUTES.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/** The manager section a (locale-less) pathname belongs to, if any. */
export function managerSectionFor(pathname: string): NavLinkDef | null {
  return (
    MANAGER_LINKS.find(
      (link) => pathname === link.path || pathname.startsWith(`${link.path}/`),
    ) ?? null
  );
}

/**
 * Page-level access check that mirrors what the navigation shows, so a link
 * hidden from a user can't be reached by typing the URL either. The API stays
 * the real enforcement point; this keeps users from landing on a broken page.
 */
export function resolveRouteAccess(
  pathname: string,
  mode: "manager" | "portal",
  teamRole: TeamRole | null,
): RouteAccess {
  if (mode === "portal" && isManagerOnlyRoute(pathname)) {
    return { allowed: false, redirectTo: "/portal" };
  }

  const section = managerSectionFor(pathname);
  if (!section) return { allowed: true };

  if (mode === "portal") return { allowed: false, redirectTo: "/portal" };

  if (
    section.permission &&
    teamRole &&
    !canManager(teamRole, section.permission)
  ) {
    return { allowed: false, redirectTo: "/dashboard" };
  }

  return { allowed: true };
}
