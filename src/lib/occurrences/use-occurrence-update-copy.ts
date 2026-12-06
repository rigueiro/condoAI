"use client";

import { useTranslations } from "next-intl";
import { portalRelatedHrefForMessage } from "@/lib/delivery";
import type { Occurrence, OccurrenceStatus } from "@/types";

export function useOccurrenceUpdateCopy() {
  const t = useTranslations("occurrences");

  return {
    forUpdate: (
      occurrence: Occurrence,
      status: OccurrenceStatus,
      ownerName: string,
      propertyName: string,
    ) => {
      const statusLabel = t(`states.${status}`);
      const link =
        portalRelatedHrefForMessage({
          kind: "occurrence-status-update",
          relatedIds: [occurrence.id, occurrence.condominiumId],
        }) ?? "";
      return {
        subject: t("email.subject", {
          status: statusLabel,
          title: occurrence.title,
        }),
        body: t("email.body", {
          name: ownerName,
          title: occurrence.title,
          status: statusLabel,
          property: propertyName,
          unit: occurrence.unit?.trim() || t("email.noUnit"),
          link,
        }),
      };
    },
    forComment: (
      occurrence: Occurrence,
      ownerName: string,
      propertyName: string,
      author: string,
      comment: string,
    ) => {
      const link =
        portalRelatedHrefForMessage({
          kind: "occurrence-comment",
          relatedIds: [occurrence.id, occurrence.condominiumId],
        }) ?? "";
      return {
        subject: t("email.commentSubject", {
          title: occurrence.title,
        }),
        body: t("email.commentBody", {
          name: ownerName,
          title: occurrence.title,
          property: propertyName,
          unit: occurrence.unit?.trim() || t("email.noUnit"),
          author,
          comment,
          link,
        }),
      };
    },
  };
}
