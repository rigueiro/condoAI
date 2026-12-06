import { deliver } from "@/lib/delivery";
import type { DeliveryKind } from "@/lib/delivery";
import type { Occurrence } from "@/types";

function deliverOccurrenceEmail(
  accountEmail: string,
  occurrence: Occurrence,
  recipientEmail: string,
  kind: Extract<DeliveryKind, "occurrence-status-update" | "occurrence-comment">,
  copy: { subject: string; body: string },
): boolean {
  const message = deliver(accountEmail, {
    channel: "email",
    to: recipientEmail,
    subject: copy.subject,
    body: copy.body,
    kind,
    relatedIds: [occurrence.id, occurrence.condominiumId],
  });
  return Boolean(message);
}

/** Queues a simulated status-update email for the reporting owner in the workspace outbox. */
export function deliverOccurrenceStatusUpdate(
  accountEmail: string,
  occurrence: Occurrence,
  recipientEmail: string,
  copy: { subject: string; body: string },
): boolean {
  return deliverOccurrenceEmail(
    accountEmail,
    occurrence,
    recipientEmail,
    "occurrence-status-update",
    copy,
  );
}

/** Queues a simulated manager-comment email for the reporting owner in the workspace outbox. */
export function deliverOccurrenceComment(
  accountEmail: string,
  occurrence: Occurrence,
  recipientEmail: string,
  copy: { subject: string; body: string },
): boolean {
  return deliverOccurrenceEmail(
    accountEmail,
    occurrence,
    recipientEmail,
    "occurrence-comment",
    copy,
  );
}
