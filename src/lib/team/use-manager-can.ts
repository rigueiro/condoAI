"use client";

import { useCallback } from "react";
import { useMemberships } from "@/lib/memberships";
import { canManager, type ManagerAction } from "./permissions";

/**
 * Client-side ManagerAction checks for layout / write controls.
 * API routes remain the real enforcement; this only hides unreachable UI.
 */
export function useManagerCan() {
  const { mode, teamRole, isReady } = useMemberships();

  const can = useCallback(
    (action: ManagerAction) => {
      if (mode !== "manager" || !teamRole) return false;
      return canManager(teamRole, action);
    },
    [mode, teamRole],
  );

  return { can, teamRole, mode, isReady };
}
