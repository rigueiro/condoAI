import { UserRole } from "@/app/types";
import type { CondoAssignableRole } from "@/lib/memberships/types";
import type { ResidentRequestType } from "./types";

export interface RequestCatalogEntry {
  type: ResidentRequestType;
  icon: string;
  /** Owners/board only — tenants cannot submit (e.g. sale statement). */
  ownerOnly?: boolean;
  /** Highlighted in the home quick-requests menu. */
  featured?: boolean;
}

export const REQUEST_CATALOG: readonly RequestCatalogEntry[] = [
  {
    type: "sale-statement",
    icon: "FileCheck",
    ownerOnly: true,
    featured: true,
  },
  {
    type: "facility-booking",
    icon: "CalendarPlus",
    featured: true,
  },
  {
    type: "access-credentials",
    icon: "KeyRound",
    featured: true,
  },
  {
    type: "unit-works",
    icon: "Hammer",
  },
  {
    type: "move-in-out",
    icon: "Truck",
  },
  {
    type: "general",
    icon: "MessageSquare",
  },
];

export function canRoleSubmitRequestType(
  role: CondoAssignableRole,
  type: ResidentRequestType,
): boolean {
  if (role === UserRole.Staff) return false;
  const entry = REQUEST_CATALOG.find((item) => item.type === type);
  if (!entry) return false;
  if (entry.ownerOnly && role === UserRole.Tenant) return false;
  return true;
}

export function availableRequestCatalogFor(
  role: CondoAssignableRole,
): RequestCatalogEntry[] {
  return REQUEST_CATALOG.filter((entry) =>
    canRoleSubmitRequestType(role, entry.type),
  );
}

export function requestIconFor(type: ResidentRequestType): string {
  return (
    REQUEST_CATALOG.find((entry) => entry.type === type)?.icon ??
    "MessageSquare"
  );
}
