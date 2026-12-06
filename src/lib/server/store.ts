import { AsyncLocalStorage } from "async_hooks";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import type { User, UserRole } from "@/app/types";
import type { Portfolio } from "@/lib/portfolio/types";
import type { CollectionsState } from "@/lib/collections/types";
import type { FinanceState } from "@/lib/finance/types";
import type { ComplianceState } from "@/lib/compliance/types";
import type { OccurrencesState } from "@/lib/occurrences/types";
import type { AssembliesState } from "@/lib/assemblies/types";
import type { OperationsState } from "@/lib/operations/types";
import type { WorksState } from "@/lib/works/types";
import type { BoardState } from "@/lib/board/types";
import type { AnnouncementsState } from "@/lib/announcements/types";
import type { RequestsState } from "@/lib/requests/types";
import type { DocumentsState } from "@/lib/documents/types";
import type { CondoMembership } from "@/lib/memberships/types";
import type { CondoHandoffOffer } from "@/lib/handoff/types";
import type { OrgTeamMember } from "@/lib/team/types";
import type { OutboundMessage } from "@/lib/delivery/types";
import type { LegalProcess } from "@/types";
import { DEFAULT_PASSWORD } from "@/lib/auth/constants";
import { isPlaygroundMode } from "./playground-mode";

export interface StoredAccount {
  id: string;
  email: string;
  name: string;
  /** bcrypt hash; legacy plaintext is upgraded on login or password change. */
  password: string;
  role: string;
  roleCode?: UserRole;
  /**
   * Why the account was created. Portal accounts must not be treated as
   * empty Property Manager workspaces. Manager intents share PropertyManager.
   */
  signupIntent?: "professional" | "selfAdmin" | "portal";
  avatar?: string | null;
  phone?: string | null;
}

export interface StoredSession {
  email: string;
  createdAt: number;
  rememberMe: boolean;
}

export interface StoredResetToken {
  email: string;
  expiresAt: number;
}

export interface StoreDocument {
  /** bcrypt hash of the shared demo password; may still be plaintext until first use. */
  demoPassword: string;
  accounts: Record<string, StoredAccount>;
  sessions: Record<string, StoredSession>;
  resetTokens: Record<string, StoredResetToken>;
  portfolios: Record<string, Portfolio>;
  collections: Record<string, CollectionsState>;
  finance: Record<string, FinanceState>;
  compliance: Record<string, ComplianceState>;
  occurrences: Record<string, OccurrencesState>;
  assemblies: Record<string, AssembliesState>;
  operations: Record<string, OperationsState>;
  works: Record<string, WorksState>;
  board: Record<string, BoardState>;
  announcements: Record<string, AnnouncementsState>;
  requests: Record<string, RequestsState>;
  /** First-class document catalogue per host (plus dual-written domain files). */
  documents: Record<string, DocumentsState>;
  /** Per-host invite list: manager email → condo memberships. */
  membershipsByHost: Record<string, CondoMembership[]>;
  /** Organization staff invited by portfolio owner. */
  orgTeamsByHost: Record<string, OrgTeamMember[]>;
  /** Court / enforcement processes linked to debt certificates. */
  legalProcessesByHost: Record<string, LegalProcess[]>;
  /** Pending/completed condominium administration handoffs, keyed by source host. */
  condoHandoffs: Record<string, CondoHandoffOffer[]>;
  /** Simulated outbound email/SMS log per host workspace. */
  deliveryOutboxByHost: Record<string, OutboundMessage[]>;
}

const EMPTY_STORE: StoreDocument = {
  demoPassword: DEFAULT_PASSWORD,
  accounts: {},
  sessions: {},
  resetTokens: {},
  portfolios: {},
  collections: {},
  finance: {},
  compliance: {},
  occurrences: {},
  assemblies: {},
  operations: {},
  works: {},
  board: {},
  announcements: {},
  requests: {},
  documents: {},
  membershipsByHost: {},
  orgTeamsByHost: {},
  legalProcessesByHost: {},
  condoHandoffs: {},
  deliveryOutboxByHost: {},
};

export interface PlaygroundStoreContext {
  doc: StoreDocument;
  dirty: boolean;
  sessionId: string | null;
  drop: boolean;
}

export const playgroundAls = new AsyncLocalStorage<PlaygroundStoreContext>();

/** Process-local cache — avoids re-reading .data/store.json on every API call. */
let cache: StoreDocument | null = null;

function dataDir(): string {
  return path.join(process.cwd(), ".data");
}

function storePath(): string {
  return path.join(dataDir(), "store.json");
}

function ensureStoreFile(): void {
  const dir = dataDir();
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  if (!existsSync(storePath())) {
    writeFileSync(storePath(), JSON.stringify(EMPTY_STORE), "utf8");
  }
}

export function cloneEmptyStore(): StoreDocument {
  return {
    demoPassword: DEFAULT_PASSWORD,
    accounts: {},
    sessions: {},
    resetTokens: {},
    portfolios: {},
    collections: {},
    finance: {},
    compliance: {},
    occurrences: {},
    assemblies: {},
    operations: {},
    works: {},
    board: {},
    announcements: {},
    requests: {},
    documents: {},
    membershipsByHost: {},
    orgTeamsByHost: {},
    legalProcessesByHost: {},
    condoHandoffs: {},
    deliveryOutboxByHost: {},
  };
}

export function hydrateStoreDocument(
  parsed: Partial<StoreDocument> | null | undefined,
): StoreDocument {
  return {
    demoPassword: parsed?.demoPassword ?? DEFAULT_PASSWORD,
    accounts: parsed?.accounts ?? {},
    sessions: parsed?.sessions ?? {},
    resetTokens: parsed?.resetTokens ?? {},
    portfolios: parsed?.portfolios ?? {},
    collections: parsed?.collections ?? {},
    finance: parsed?.finance ?? {},
    compliance: parsed?.compliance ?? {},
    occurrences: parsed?.occurrences ?? {},
    assemblies: parsed?.assemblies ?? {},
    operations: parsed?.operations ?? {},
    works: parsed?.works ?? {},
    board: parsed?.board ?? {},
    announcements: parsed?.announcements ?? {},
    requests: parsed?.requests ?? {},
    documents: parsed?.documents ?? {},
    membershipsByHost: parsed?.membershipsByHost ?? {},
    orgTeamsByHost: parsed?.orgTeamsByHost ?? {},
    legalProcessesByHost: parsed?.legalProcessesByHost ?? {},
    condoHandoffs: parsed?.condoHandoffs ?? {},
    deliveryOutboxByHost: parsed?.deliveryOutboxByHost ?? {},
  };
}

export function readStore(): StoreDocument {
  const playground = playgroundAls.getStore();
  if (playground) return playground.doc;
  if (isPlaygroundMode()) {
    throw new Error("playgroundStoreUnbound");
  }
  if (cache) return cache;
  ensureStoreFile();
  try {
    const raw = readFileSync(storePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreDocument>;
    cache = hydrateStoreDocument(parsed);
    return cache;
  } catch {
    cache = cloneEmptyStore();
    writeFileSync(storePath(), JSON.stringify(cache), "utf8");
    return cache;
  }
}

export function writeStore(store: StoreDocument): void {
  const playground = playgroundAls.getStore();
  if (playground) {
    playground.doc = store;
    playground.dirty = true;
    return;
  }
  if (isPlaygroundMode()) {
    throw new Error("playgroundStoreUnbound");
  }
  ensureStoreFile();
  cache = store;
  // Compact JSON — demo store is rewritten often.
  writeFileSync(storePath(), JSON.stringify(store), "utf8");
}

export function updateStore(
  mutator: (store: StoreDocument) => void,
): StoreDocument {
  const store = readStore();
  mutator(store);
  writeStore(store);
  return store;
}

export function accountToUser(account: StoredAccount): User {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    roleCode: account.roleCode,
    avatar: account.avatar ?? null,
    phone: account.phone ?? null,
  };
}
