"use client";

import { useEffect, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useMemberships } from "@/lib/memberships";
import {
  isManagerOnlyRoute,
  managerSectionFor,
  resolveRouteAccess,
} from "@/lib/navigation/route-access";

/**
 * Keeps users off manager pages they can't use (portal-only accounts, or roles
 * without read access to the section). Mounted once in the locale layout, so
 * every manager route is covered without per-page checks.
 */
export default function RouteAccessGuard({ children }: { children: ReactNode }) {
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const { mode, teamRole, isReady } = useMemberships();

  const guarded =
    managerSectionFor(pathname) !== null || isManagerOnlyRoute(pathname);
  const access = resolveRouteAccess(pathname, mode, teamRole);
  const redirectTo = access.allowed ? null : access.redirectTo;

  useEffect(() => {
    if (isReady && redirectTo) router.replace(redirectTo);
  }, [isReady, redirectTo, router]);

  if (guarded && (!isReady || redirectTo)) {
    return (
      <div className="min-h-screen bg-background px-6 py-8 text-sm text-text-secondary">
        {t("loading")}
      </div>
    );
  }

  return children;
}
