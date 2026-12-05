import {
  attendanceByOwnerId,
  isAttending,
  noticeSatisfied,
  quorumMet,
} from "./rules";
import type { Assembly, SummonsRecipientDelivery, VotingShare } from "./types";

export type CloseChecklistItemId =
  | "notice"
  | "delivery"
  | "quorum"
  | "attendance"
  | "signedMinutes";

export type CloseChecklistItem = {
  id: CloseChecklistItemId;
  ok: boolean;
};

function deliveryCoverageOk(assembly: Assembly): boolean {
  const summons = assembly.summons;
  if (!summons) return false;
  if (summons.method === "mail") return Boolean(summons.proof?.trim());

  const delivery = summons.delivery;
  if (!delivery) return false;
  if (delivery.emailed <= 0) return false;

  const ledger = delivery.recipients;
  if (!ledger || ledger.length === 0) {
    // Legacy aggregate-only rows: treat emailed>0 as covered.
    return true;
  }
  // Skipped is acceptable only when there was no usable email.
  return !ledger.some(
    (row) => row.status === "skipped" && row.email.trim().length > 0,
  );
}

function attendanceTaken(
  assembly: Assembly,
  roll: VotingShare[],
): boolean {
  if (roll.length === 0) return false;
  const byOwner = attendanceByOwnerId(assembly.attendance);
  if (!roll.every((share) => byOwner.has(share.ownerId))) return false;
  // Represented without a valid proxy does not count as taken.
  return roll.every((share) => {
    const row = byOwner.get(share.ownerId);
    if (!row) return false;
    if (row.status === "represented") return isAttending(row);
    return true;
  });
}

/** Pre-close audit items for the acta / session close gate. */
export function assemblyCloseChecklist(
  assembly: Assembly,
  roll: VotingShare[],
  totalCapital?: number,
): CloseChecklistItem[] {
  return [
    { id: "notice", ok: noticeSatisfied(assembly) },
    { id: "delivery", ok: deliveryCoverageOk(assembly) },
    { id: "quorum", ok: quorumMet(assembly, roll, totalCapital) },
    { id: "attendance", ok: attendanceTaken(assembly, roll) },
    {
      id: "signedMinutes",
      ok: Boolean(assembly.minutes.file?.trim()),
    },
  ];
}

export function closeChecklistBlocking(
  items: CloseChecklistItem[],
  acknowledgeUnsigned: boolean,
): boolean {
  const required = items.filter((item) => item.id !== "signedMinutes");
  if (required.some((item) => !item.ok)) return true;
  const signed = items.find((item) => item.id === "signedMinutes");
  if (signed?.ok) return false;
  return !acknowledgeUnsigned;
}

/** Lookup delivery status for a voting owner (latest ledger). */
export function recipientDeliveryStatus(
  ledger: SummonsRecipientDelivery[] | undefined,
  ownerId: string,
): SummonsRecipientDelivery | null {
  if (!ledger) return null;
  return ledger.find((row) => row.ownerId === ownerId) ?? null;
}
