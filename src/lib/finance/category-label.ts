"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";

/**
 * Budget lines and expenses are keyed by free-form category codes
 * ("cleaning", "insurance", ...). Known codes are translated through
 * `common.expenseCategories`; unknown ones are shown readable but untranslated.
 */
export function useExpenseCategoryLabel(): (category: string) => string {
  const t = useTranslations("common.expenseCategories");
  return useCallback(
    (category: string) => {
      const key = category.trim().toLowerCase();
      if (key && !key.includes(".") && t.has(key)) return t(key);
      return category.replace(/[_-]/g, " ");
    },
    [t],
  );
}
