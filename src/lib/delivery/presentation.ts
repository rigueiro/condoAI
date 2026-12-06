import type { DeliveryKind, OutboundMessage } from "./types";

export const DELIVERY_KINDS: DeliveryKind[] = [
  "payment-reminder",
  "payment-escalation",
  "collections-digest",
  "compliance-digest",
  "assembly-summons",
  "owner-mailing",
  "request-status-update",
  "occurrence-status-update",
  "occurrence-comment",
];

/** Best-effort deep link from kind + relatedIds stored on the outbox row. */
export function relatedHrefForMessage(
  message: Pick<OutboundMessage, "kind" | "relatedIds">,
): string | null {
  const id = message.relatedIds[0];
  if (!id) {
    if (message.kind === "compliance-digest") {
      return "/compliance?tab=attention";
    }
    if (message.kind === "collections-digest") {
      return "/payment-tracking?focus=overdue";
    }
    return null;
  }

  switch (message.kind) {
    case "assembly-summons":
      return `/assemblies/${id}`;
    case "owner-mailing":
      return "/announcements";
    case "request-status-update":
      return `/requests?tab=inbox&expand=${encodeURIComponent(id)}`;
    case "occurrence-status-update":
    case "occurrence-comment":
      return `/occurrences/${id}`;
    case "payment-reminder":
    case "payment-escalation":
      return `/owners-management/${id}`;
    case "collections-digest":
      return "/payment-tracking?focus=overdue";
    case "compliance-digest":
      return "/compliance?tab=attention";
  }
}

/**
 * Resident-portal deep link for kinds that notify owners about requests/occurrences.
 * Expects relatedIds[0]=entity id, relatedIds[1]=condominium id (as written by send helpers).
 */
export function portalRelatedHrefForMessage(
  message: Pick<OutboundMessage, "kind" | "relatedIds">,
): string | null {
  const id = message.relatedIds[0];
  const condominiumId = message.relatedIds[1];
  if (!id || !condominiumId) return null;

  const expand = encodeURIComponent(id);
  const condo = encodeURIComponent(condominiumId);

  switch (message.kind) {
    case "request-status-update":
      return `/portal/requests?condo=${condo}&expand=${expand}`;
    case "occurrence-status-update":
    case "occurrence-comment":
      return `/portal/occurrences?condo=${condo}&expand=${expand}`;
    default:
      return null;
  }
}

export function messageMatchesSearch(
  message: OutboundMessage,
  query: string,
): boolean {
  if (!query) return true;
  const haystack =
    `${message.to} ${message.subject ?? ""} ${message.body} ${message.kind}`.toLowerCase();
  return haystack.includes(query);
}
