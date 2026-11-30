"use client";

import { useTranslations } from "next-intl";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import {
  chargeLinesFromMovements,
  type ChargeLine,
} from "@/lib/collections/charge-lines";
import type { LedgerMovement } from "@/lib/collections";
import { roundCurrency } from "@/lib/quota";

export default function ChargeSummary({
  movements,
  embedded = false,
}: {
  movements: LedgerMovement[];
  embedded?: boolean;
}) {
  const t = useTranslations("portal.charges");
  const { formatCurrency } = useFormatCurrency();
  const lines: ChargeLine[] = chargeLinesFromMovements(movements);
  if (lines.length === 0) return null;

  const containerClass = embedded
    ? "border-t border-border-light pt-5"
    : "rounded-xl border border-border-light bg-surface p-5 shadow-card";

  return (
    <section aria-labelledby="portal-charges-heading" className={containerClass}>
      <h2
        id="portal-charges-heading"
        className="text-sm font-semibold text-text-primary"
      >
        {t("title")}
      </h2>
      <ul className="mt-3 divide-y divide-border-light">
        {lines.map((line) => {
          const open = roundCurrency(Math.max(0, line.amount - line.paid));
          const settled = line.kind !== "credit" && open === 0;
          const detail =
            line.kind === "credit"
              ? t("credit", { amount: formatCurrency(line.amount) })
              : settled
                ? t("settled")
                : line.paid > 0
                  ? t("paidOf", {
                      paid: formatCurrency(line.paid),
                      total: formatCurrency(line.amount),
                      open: formatCurrency(open),
                    })
                  : t("open", { amount: formatCurrency(line.amount) });
          return (
            <li key={line.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-sm font-medium text-text-primary">
                  {line.description}
                </p>
                <p className="shrink-0 text-xs text-text-secondary">
                  {t(`kinds.${line.kind}`)}
                </p>
              </div>
              <p
                className={`text-xs ${
                  settled || line.kind === "credit"
                    ? "text-success"
                    : line.paid > 0
                      ? "text-text-secondary"
                      : "text-error"
                }`}
              >
                {detail}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
