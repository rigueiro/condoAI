"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { useExpenseCategoryLabel } from "@/lib/finance/category-label";

type DocumentLike = { kind: string; subtitle: string | null };

/**
 * Document subtitles hold raw codes for some kinds (an invoice's expense
 * category, an assembly's type). Translate those before showing them.
 */
export function useDocumentSubtitle(): (doc: DocumentLike) => string | null {
  const categoryLabel = useExpenseCategoryLabel();
  const tAssemblyTypes = useTranslations("assemblies.types");
  return useCallback(
    ({ kind, subtitle }) => {
      if (!subtitle) return null;
      if (kind === "invoice") return categoryLabel(subtitle);
      if (kind === "assembly-minutes" && tAssemblyTypes.has(subtitle)) {
        return tAssemblyTypes(subtitle);
      }
      return subtitle;
    },
    [categoryLabel, tAssemblyTypes],
  );
}
