import type { ResidentRequest, ResidentRequestStatus } from "./types";
import { isOpenRequestStatus } from "./storage";

export type RequestAttentionItem = {
  id: string;
  condominiumId: string;
  condominiumName: string;
  title: string;
  status: ResidentRequestStatus;
  requesterName: string;
  href: string;
  urgency: "overdue" | "due-soon";
};

/** Open portal requests awaiting manager triage. */
export function buildRequestAttentionItems(
  requests: ResidentRequest[],
  condominiums: { id: string; name: string }[],
  limit = 8,
): RequestAttentionItem[] {
  const condoById = new Map(condominiums.map((row) => [row.id, row.name]));
  return requests
    .filter((row) => isOpenRequestStatus(row.status))
    .map((row) => ({
      id: row.id,
      condominiumId: row.condominiumId,
      condominiumName: condoById.get(row.condominiumId) ?? row.condominiumId,
      title: row.subject.trim() || row.type,
      status: row.status,
      requesterName: row.requesterName,
      href: `/requests?tab=inbox&expand=${encodeURIComponent(row.id)}`,
      urgency: row.status === "pending" ? ("overdue" as const) : ("due-soon" as const),
    }))
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "pending" ? -1 : 1;
      }
      return b.id.localeCompare(a.id);
    })
    .slice(0, limit);
}
