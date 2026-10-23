"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Providers mounted in the root layout stay idle until a component calls
 * their public hook, so pages only fetch the data they render. Once
 * demanded, data stays loaded for the rest of the session.
 */
export function useDemandGate() {
  const [demanded, setDemanded] = useState(false);
  const demand = useCallback(() => setDemanded(true), []);
  return { demanded, demand };
}

export function useDemand(demand: (() => void) | undefined) {
  useEffect(() => {
    demand?.();
  }, [demand]);
}
