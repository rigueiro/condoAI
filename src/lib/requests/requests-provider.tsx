"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useUser } from "@/lib/auth";
import { ApiError, apiFetch } from "@/lib/api/client";
import { useDemand, useDemandGate } from "@/lib/demand";
import {
  EMPTY_REQUESTS,
  type RequestsState,
  type ResidentRequest,
  type ResidentRequestStatus,
} from "./types";

export type UpdateRequestStatusResult =
  | { ok: true }
  | { ok: false; code?: string };

interface RequestsContextValue {
  demand: () => void;
  isReady: boolean;
  requests: ResidentRequest[];
  updateStatus: (
    id: string,
    status: ResidentRequestStatus,
    responseNote?: string | null,
  ) => Promise<UpdateRequestStatusResult>;
  refresh: () => void;
}

const RequestsContext = createContext<RequestsContextValue | undefined>(
  undefined,
);

export function RequestsProvider({ children }: { children: ReactNode }) {
  const user = useUser();
  const email = user?.email ?? null;

  const [state, setState] = useState<RequestsState>(EMPTY_REQUESTS);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const inFlightRef = useRef<string | null>(null);
  const { demanded, demand } = useDemandGate();

  if (email === null && loadedKey !== null) {
    setLoadedKey(null);
    setState(EMPTY_REQUESTS);
  }

  useEffect(() => {
    if (!email || !demanded) return;
    const key = `${email}:${refreshNonce}`;
    if (loadedKey === key) return;
    if (inFlightRef.current === key) return;
    inFlightRef.current = key;

    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<{ state: RequestsState }>("/api/requests");
        if (cancelled) return;
        setState(data.state);
        setLoadedKey(key);
      } catch {
        if (cancelled) return;
        setState(EMPTY_REQUESTS);
        setLoadedKey(key);
      } finally {
        if (inFlightRef.current === key) {
          inFlightRef.current = null;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [email, loadedKey, refreshNonce, demanded]);

  const refresh = useCallback(() => {
    if (!email) {
      setState(EMPTY_REQUESTS);
      return;
    }
    setRefreshNonce((n) => n + 1);
  }, [email]);

  const updateStatus = useCallback(
    async (
      id: string,
      status: ResidentRequestStatus,
      responseNote?: string | null,
    ): Promise<UpdateRequestStatusResult> => {
      try {
        const data = await apiFetch<{ state: RequestsState }>("/api/requests", {
          method: "PATCH",
          body: JSON.stringify({
            action: "updateStatus",
            id,
            status,
            responseNote,
          }),
        });
        setState(data.state);
        return { ok: true };
      } catch (err) {
        if (err instanceof ApiError) {
          return { ok: false, code: err.message };
        }
        return { ok: false };
      }
    },
    [],
  );

  const isReady = email === null || loadedKey === `${email}:${refreshNonce}`;

  const value = useMemo<RequestsContextValue>(
    () => ({
      demand,
      isReady,
      requests: state.requests,
      updateStatus,
      refresh,
    }),
    [demand, isReady, state.requests, updateStatus, refresh],
  );

  return (
    <RequestsContext.Provider value={value}>{children}</RequestsContext.Provider>
  );
}

export function useRequests(): RequestsContextValue {
  const ctx = useContext(RequestsContext);
  useDemand(ctx?.demand);
  if (!ctx) {
    throw new Error("useRequests must be used within RequestsProvider");
  }
  return ctx;
}
