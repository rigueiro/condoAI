import type { ManagerAction } from "@/lib/team/permissions";
import type { DeliveryKind } from "./types";

/** Write action required to persist a message of this delivery kind. */
export function writeActionForDeliveryKind(
  kind: DeliveryKind,
): ManagerAction {
  switch (kind) {
    case "owner-mailing":
      return "writeAnnouncements";
    case "assembly-summons":
      return "writeAssemblies";
    case "compliance-digest":
      return "writeCompliance";
    case "request-status-update":
      return "writeRequests";
    case "occurrence-status-update":
    case "occurrence-comment":
      return "writeOccurrences";
    case "payment-reminder":
    case "payment-escalation":
    case "collections-digest":
      return "writeCollections";
  }
}
