import { apiFetch } from "@/lib/api/client";
import type { DeliverInput, OutboundMessage } from "./types";

const MAX_OUTBOX = 200;

/** Session cache so sync callers see messages before the API flush lands. */
const memoryByEmail = new Map<string, OutboundMessage[]>();

function keyOf(email: string): string {
  return email.trim().toLowerCase();
}

function readMemory(email: string): OutboundMessage[] {
  return memoryByEmail.get(keyOf(email)) ?? [];
}

function writeMemory(email: string, messages: OutboundMessage[]): void {
  memoryByEmail.set(keyOf(email), messages.slice(0, MAX_OUTBOX));
}

export function readOutbox(email: string): OutboundMessage[] {
  return readMemory(email);
}

/**
 * Records a simulated email/SMS send in the workspace outbox (server store).
 * Keeps an in-memory cache for same-tab reads; persistence is fire-and-forget.
 */
export function deliver(
  accountEmail: string,
  input: DeliverInput,
): OutboundMessage | null {
  if (typeof window === "undefined") return null;
  const to = input.to.trim();
  if (!to) return null;

  const message: OutboundMessage = {
    id: `msg-${crypto.randomUUID()}`,
    channel: input.channel,
    to,
    subject: input.subject,
    body: input.body,
    kind: input.kind,
    relatedIds: input.relatedIds ?? [],
    createdAt: new Date().toISOString(),
    status: "sent",
  };

  const messages = [message, ...readMemory(accountEmail)].slice(0, MAX_OUTBOX);
  writeMemory(accountEmail, messages);

  void apiFetch<{ message: OutboundMessage }>("/api/delivery", {
    method: "POST",
    body: JSON.stringify({
      channel: input.channel,
      to,
      subject: input.subject,
      body: input.body,
      kind: input.kind,
      relatedIds: input.relatedIds ?? [],
    } satisfies DeliverInput),
  })
    .then((data) => {
      if (!data.message) return;
      const current = readMemory(accountEmail).filter(
        (row) => row.id !== message.id,
      );
      writeMemory(accountEmail, [data.message, ...current]);
    })
    .catch(() => {
      /* memory cache already holds the optimistic message */
    });

  return message;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, "").trim();
}

/** Hydrate session cache from the durable workspace outbox. */
export async function hydrateOutbox(email: string): Promise<OutboundMessage[]> {
  try {
    const data = await apiFetch<{ messages: OutboundMessage[] }>("/api/delivery");
    const messages = Array.isArray(data.messages) ? data.messages : [];
    writeMemory(email, messages);
    return messages;
  } catch {
    return readMemory(email);
  }
}
