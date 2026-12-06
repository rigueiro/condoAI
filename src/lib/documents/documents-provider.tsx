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
import { apiFetch } from "@/lib/api/client";
import { useDemand, useDemandGate } from "@/lib/demand";
import {
  EMPTY_DOCUMENTS,
  type DocumentsState,
  type ManagerDocument,
  type UpsertStoredDocumentInput,
} from "./types";

interface DocumentsContextValue {
  demand: () => void;
  isReady: boolean;
  state: DocumentsState;
  documents: ManagerDocument[];
  upsert: (input: UpsertStoredDocumentInput) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  refresh: () => void;
}

const DocumentsContext = createContext<DocumentsContextValue | undefined>(
  undefined,
);

export function DocumentsProvider({ children }: { children: ReactNode }) {
  const user = useUser();
  const email = user?.email ?? null;

  const [state, setState] = useState<DocumentsState>(EMPTY_DOCUMENTS);
  const [documents, setDocuments] = useState<ManagerDocument[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const inFlightRef = useRef<string | null>(null);
  const { demanded, demand } = useDemandGate();

  if (email === null && loadedKey !== null) {
    setLoadedKey(null);
    setState(EMPTY_DOCUMENTS);
    setDocuments([]);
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
        const data = await apiFetch<{
          state: DocumentsState;
          documents: ManagerDocument[];
        }>("/api/documents");
        if (cancelled) return;
        setState(data.state);
        setDocuments(data.documents);
        setLoadedKey(key);
      } catch {
        if (cancelled) return;
        setState(EMPTY_DOCUMENTS);
        setDocuments([]);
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
  }, [demanded, email, loadedKey, refreshNonce]);

  const refresh = useCallback(() => {
    setRefreshNonce((n) => n + 1);
  }, []);

  const upsert = useCallback(async (input: UpsertStoredDocumentInput) => {
    try {
      const data = await apiFetch<{
        state: DocumentsState;
        documents: ManagerDocument[];
      }>("/api/documents", {
        method: "PATCH",
        body: JSON.stringify({ action: "upsert", ...input }),
      });
      setState(data.state);
      setDocuments(data.documents);
      return true;
    } catch {
      return false;
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    try {
      const data = await apiFetch<{
        state: DocumentsState;
        documents: ManagerDocument[];
      }>("/api/documents", {
        method: "PATCH",
        body: JSON.stringify({ action: "delete", id }),
      });
      setState(data.state);
      setDocuments(data.documents);
      return true;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo(
    () => ({
      demand,
      isReady: loadedKey !== null && loadedKey.startsWith(`${email}:`),
      state,
      documents,
      upsert,
      remove,
      refresh,
    }),
    [demand, documents, email, loadedKey, refresh, remove, state, upsert],
  );

  return (
    <DocumentsContext.Provider value={value}>
      {children}
    </DocumentsContext.Provider>
  );
}

export function useDocuments() {
  const ctx = useContext(DocumentsContext);
  if (!ctx) {
    throw new Error("useDocuments must be used within DocumentsProvider");
  }
  useDemand(ctx.demand);
  return ctx;
}
