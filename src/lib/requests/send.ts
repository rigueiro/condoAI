import { deliver } from "@/lib/delivery";
import type { ResidentRequest } from "./types";

/** Queues a simulated status-update email for the requester in the workspace outbox. */
export function deliverRequestStatusUpdate(
  accountEmail: string,
  request: ResidentRequest,
  copy: { subject: string; body: string },
): boolean {
  const message = deliver(accountEmail, {
    channel: "email",
    to: request.requesterEmail,
    subject: copy.subject,
    body: copy.body,
    kind: "request-status-update",
    relatedIds: [request.id, request.condominiumId],
  });
  return Boolean(message);
}
