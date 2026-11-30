"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Icon from "@/components/icon";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import {
  defaultQuotaYear,
  quotaYearProgress,
  quotaYears,
  type OwnerQuota,
  type QuotaMonthState,
} from "@/lib/collections/quota-progress";

const STATE_STYLE: Record<
  QuotaMonthState,
  { cell: string; dot: string; icon: string | null }
> = {
  paid: {
    cell: "border-success-100 bg-success-50 text-success",
    dot: "bg-success",
    icon: "CheckCircle2",
  },
  overdue: {
    cell: "border-error-100 bg-error-50 text-error",
    dot: "bg-error",
    icon: "AlertCircle",
  },
  due: {
    cell: "border-warning-100 bg-warning-50 text-warning",
    dot: "bg-warning",
    icon: "Clock",
  },
  upcoming: {
    cell: "border-border-light bg-surface text-text-secondary",
    dot: "border border-secondary-300 bg-surface",
    icon: "CircleDot",
  },
  none: {
    cell: "border-dashed border-border-light bg-transparent text-secondary-300",
    dot: "border border-dashed border-secondary-300",
    icon: null,
  },
};

const LEGEND_ORDER: QuotaMonthState[] = [
  "paid",
  "due",
  "overdue",
  "upcoming",
  "none",
];

/**
 * How many of the year's quotas an owner has paid and how many are left,
 * as a progress bar plus a month-by-month grid.
 */
export default function QuotaProgress({
  quotas,
  embedded = false,
}: {
  quotas: OwnerQuota[];
  embedded?: boolean;
}) {
  const t = useTranslations("portal.quotas");
  const locale = useLocale();
  const { formatCurrency } = useFormatCurrency();
  const [picked, setPicked] = useState<number | null>(null);

  const years = quotaYears(quotas);
  if (years.length === 0) return null;

  const year =
    picked !== null && years.includes(picked)
      ? picked
      : (defaultQuotaYear(quotas) as number);
  const index = years.indexOf(year);
  const progress = quotaYearProgress(quotas, year);
  const percent =
    progress.total > 0 ? Math.round((progress.paid / progress.total) * 100) : 0;
  const allPaid = progress.total > 0 && progress.left === 0;

  const monthName = (month: number) =>
    new Date(year, month - 1, 1).toLocaleDateString(locale, {
      month: "short",
    });

  const stepClass =
    "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-light text-text-secondary transition-smooth hover:bg-secondary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40";

  const containerClass = embedded
    ? "border-t border-border-light pt-5 print:hidden"
    : "rounded-xl border border-border-light bg-surface p-5 shadow-card print:hidden";

  return (
    <section
      aria-labelledby="quota-progress-title"
      className={containerClass}
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="quota-progress-title"
          className="text-sm font-semibold text-text-primary"
        >
          {t("title")}
        </h2>
        <div className="flex items-center gap-2">
          {years.length > 1 && (
            <button
              type="button"
              className={stepClass}
              aria-label={t("prevYear")}
              disabled={index <= 0}
              onClick={() => setPicked(years[index - 1])}
            >
              <Icon name="ChevronLeft" size={16} />
            </button>
          )}
          <span className="min-w-12 text-center text-sm font-medium tabular-nums text-text-primary">
            {year}
          </span>
          {years.length > 1 && (
            <button
              type="button"
              className={stepClass}
              aria-label={t("nextYear")}
              disabled={index >= years.length - 1}
              onClick={() => setPicked(years[index + 1])}
            >
              <Icon name="ChevronRight" size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <p className="text-2xl font-bold tabular-nums text-text-primary">
          {t("summary", { paid: progress.paid, total: progress.total })}
        </p>
        <p className="text-sm text-text-secondary">
          {allPaid ? (
            <span className="font-medium text-success">{t("allPaid")}</span>
          ) : (
            <>
              <span className="font-medium text-text-primary">
                {t("left", { count: progress.left })}
              </span>
              {progress.overdue > 0 && (
                <span className="text-error">
                  {" · "}
                  {t("overdue", { count: progress.overdue })}
                </span>
              )}
            </>
          )}
        </p>
      </div>

      <div
        role="progressbar"
        aria-label={t("progressLabel", { year })}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary-100"
      >
        <div
          className="h-full rounded-full bg-success transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-xs tabular-nums text-text-secondary">
        <span>
          {t("paidAmount", { amount: formatCurrency(progress.paidAmount) })}
        </span>
        {progress.left > 0 && (
          <span>
            {t("leftAmount", { amount: formatCurrency(progress.leftAmount) })}
          </span>
        )}
      </div>

      <ol
        className={`mt-4 grid grid-cols-4 gap-1.5 sm:grid-cols-6 ${
          embedded ? "xl:grid-cols-12" : "md:grid-cols-12"
        }`}
      >
        {progress.months.map((month) => {
          const style = STATE_STYLE[month.state];
          const label = t(`states.${month.state}`);
          return (
            <li
              key={month.month}
              title={
                month.amount > 0
                  ? `${label} · ${formatCurrency(month.amount)}`
                  : label
              }
              className={`flex h-14 flex-col items-center justify-center gap-1 rounded-md border text-xs font-medium ${style.cell}`}
            >
              <span className="capitalize">{monthName(month.month)}</span>
              {style.icon ? (
                <Icon name={style.icon} size={16} aria-hidden="true" />
              ) : (
                <span aria-hidden="true">–</span>
              )}
              <span className="sr-only">{label}</span>
            </li>
          );
        })}
      </ol>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
        {LEGEND_ORDER.map((state) => (
          <li key={state} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${STATE_STYLE[state].dot}`}
            />
            {t(`states.${state}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
