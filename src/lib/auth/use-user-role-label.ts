"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { User } from "@/app/types";

/**
 * Translated display label for a user's role. `User.role` is a stored English
 * string (e.g. "Property Manager"), so prefer `roleCode`; fall back to the
 * stored text for accounts that predate role codes.
 */
export function useUserRoleLabel(): (
  user: Pick<User, "role" | "roleCode">,
) => string {
  const t = useTranslations("common.userRoles");
  return useCallback(
    (user) => (user.roleCode && t.has(user.roleCode) ? t(user.roleCode) : user.role),
    [t],
  );
}
