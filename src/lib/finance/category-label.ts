"use client";

import { useCallback, useMemo } from "react";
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

const norm = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/**
 * Two-way mapping for editable category fields: forms show localized labels,
 * while stored data keeps the canonical codes. Unknown text passes through.
 */
export function useExpenseCategoryCodec(): {
  toLabel: (code: string) => string;
  toCode: (label: string) => string;
} {
  const tCommon = useTranslations("common");
  const toLabel = useExpenseCategoryLabel();
  const labelToCode = useMemo(() => {
    const map = new Map<string, string>();
    const categories = tCommon.raw("expenseCategories") as Record<
      string,
      string
    >;
    for (const [code, label] of Object.entries(categories)) {
      map.set(norm(label), code);
    }
    return map;
  }, [tCommon]);
  const toCode = useCallback(
    (label: string) => labelToCode.get(norm(label)) ?? label.trim(),
    [labelToCode],
  );
  return { toLabel, toCode };
}
