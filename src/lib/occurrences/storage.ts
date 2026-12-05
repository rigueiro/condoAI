import type { Occurrence } from "@/types";
import type { OccurrencesState } from "./types";
import { applyOccurrenceStatus } from "./status";

function upsertById(items: Occurrence[], item: Occurrence): Occurrence[] {
  const index = items.findIndex((i) => i.id === item.id);
  if (index === -1) return [item, ...items];
  const next = items.slice();
  next[index] = item;
  return next;
}

export function upsertOccurrence(
  state: OccurrencesState,
  occurrence: Occurrence,
): OccurrencesState {
  return { occurrences: upsertById(state.occurrences, occurrence) };
}

export function removeOccurrences(
  state: OccurrencesState,
  ids: string[],
): OccurrencesState {
  const idSet = new Set(ids);
  return {
    occurrences: state.occurrences.filter((o) => !idSet.has(o.id)),
  };
}

export function markOccurrencesResolved(
  state: OccurrencesState,
  ids: string[],
  author = "system",
  at = new Date().toISOString(),
): OccurrencesState {
  const idSet = new Set(ids);
  return {
    occurrences: state.occurrences.map((o) => {
      if (!idSet.has(o.id) || o.status === "Resolved" || o.status === "Closed") {
        return o;
      }
      try {
        return applyOccurrenceStatus(o, "Resolved", author, at);
      } catch {
        // Bulk resolve still forces Resolved for open-ish rows without a path.
        return {
          ...o,
          status: "Resolved" as const,
          history: [
            ...o.history,
            {
              action: `status:${o.status}->Resolved`,
              date: at,
              author,
            },
          ],
        };
      }
    }),
  };
}
