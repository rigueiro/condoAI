import type { DeliverInput, OutboundMessage } from "@/lib/delivery/types";
import { readStore, updateStore } from "./store";

const MAX_OUTBOX = 200;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function listOutbox(email: string): OutboundMessage[] {
  const key = normalizeEmail(email);
  const store = readStore();
  const messages = store.deliveryOutboxByHost?.[key];
  return Array.isArray(messages) ? messages : [];
}

export function appendOutboundMessage(
  email: string,
  input: DeliverInput,
): OutboundMessage | null {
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

  const key = normalizeEmail(email);
  updateStore((store) => {
    if (!store.deliveryOutboxByHost) store.deliveryOutboxByHost = {};
    const current = store.deliveryOutboxByHost[key] ?? [];
    store.deliveryOutboxByHost[key] = [message, ...current].slice(0, MAX_OUTBOX);
  });
  return message;
}
