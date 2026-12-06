import { deliver } from "@/lib/delivery";
import type { Occurrence } from "@/types";

/** Queues a simulated status-update email for the reporting owner in the workspace outbox. */
export function deliverOccurrenceStatusUpdate(
  accountEmail: string,
  occurrence: Occurrence,
  recipientEmail: string,
  copy: { subject: string; body: string },
): boolean {
  const message = deliver(accountEmail, {
    channel: "email",
    to: recipientEmail,
    subject: copy.subject,
    body: copy.body,
    kind: "occurrence-status-update",
    relatedIds: [occurrence.id, occurrence.condominiumId],
  });
  return Boolean(message);
}
