"use client";

import { useTranslations } from "next-intl";
import type { ResidentRequest, ResidentRequestStatus } from "./types";
import { requestDisplayTitle } from "./presentation";

export function useRequestUpdateCopy() {
  const t = useTranslations("requests");

  return {
    forUpdate: (
      request: ResidentRequest,
      status: ResidentRequestStatus,
      responseNote: string,
      propertyName: string,
    ) => {
      const title = requestDisplayTitle(
        request,
        (type) => t(`types.${type}`),
        (facility) => t(`facilities.${facility}`),
      );
      const statusLabel = t(`statuses.${status}`);
      const note = responseNote.trim();
      return {
        subject: t("email.subject", {
          status: statusLabel,
          title,
        }),
        body: t("email.body", {
          name: request.requesterName,
          title,
          status: statusLabel,
          property: propertyName,
          unit: request.unit?.trim() || t("email.noUnit"),
          response: note || t("email.noResponse"),
        }),
      };
    },
  };
}
