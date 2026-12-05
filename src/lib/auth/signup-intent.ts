import { UserRole } from "@/app/types";
import type { CondoAssignableRole } from "@/lib/memberships/types";

export const SIGNUP_INTENTS = [
  "professional",
  "selfAdmin",
  "portal",
] as const;

export type SignupIntent = (typeof SIGNUP_INTENTS)[number];

export function isSignupIntent(value: unknown): value is SignupIntent {
  return (
    typeof value === "string" &&
    (SIGNUP_INTENTS as readonly string[]).includes(value)
  );
}

/** Prefer board over resident/tenant/staff when an email has several invites. */
const INVITE_ROLE_RANK: Record<CondoAssignableRole, number> = {
  [UserRole.BoardMember]: 4,
  [UserRole.Resident]: 3,
  [UserRole.Tenant]: 2,
  [UserRole.Staff]: 1,
};

export function primaryInviteRole(
  roles: CondoAssignableRole[],
): CondoAssignableRole {
  if (roles.length === 0) return UserRole.Resident;
  return roles.reduce((best, role) =>
    INVITE_ROLE_RANK[role] > INVITE_ROLE_RANK[best] ? role : best,
  );
}

export function roleCodeForSignupIntent(
  intent: SignupIntent,
  inviteRole?: CondoAssignableRole | null,
): UserRole {
  if (intent === "portal") {
    return inviteRole ?? UserRole.Resident;
  }
  return UserRole.PropertyManager;
}

export function roleLabelForCode(roleCode: UserRole): string {
  switch (roleCode) {
    case UserRole.SuperAdmin:
      return "Super Admin";
    case UserRole.PropertyManager:
      return "Property Manager";
    case UserRole.BoardMember:
      return "Board Member";
    case UserRole.Staff:
      return "Staff";
    case UserRole.Resident:
      return "Resident";
    case UserRole.Tenant:
      return "Tenant";
    default:
      return "User";
  }
}

/** Where to send the user after a successful signup. */
export function postSignupPath(intent: SignupIntent): string {
  if (intent === "portal") return "/portal";
  if (intent === "selfAdmin") return "/onboarding?intent=selfAdmin";
  return "/onboarding";
}
