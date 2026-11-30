"use client";

import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import StatusBadge, { type StatusTone } from "@/components/ui/status-badge";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import type { ExerciseReading } from "@/lib/finance/exercise";

function Meter({
  label,
  percent,
  detail,
  tone,
}: {
  label: string;
  percent: number | null;
  detail: string;
  tone: "success" | "warning";
}) {
  const width = percent == null ? 0 : Math.min(100, Math.max(0, percent));
  const bar = tone === "success" ? "bg-success" : "bg-warning";

  return (
    <div className="rounded-lg border border-border-light bg-secondary-50/60 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-medium text-text-secondary">{label}</p>
        {percent != null && (
          <p className="text-base font-semibold tabular-nums text-text-primary">
            {percent}%
          </p>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(width)}
        className="mt-2.5 h-2 overflow-hidden rounded-full bg-secondary-200/70"
      >
        <div
          className={`h-full rounded-full ${bar} transition-all duration-500`}
          style={{ width: `${width}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-text-secondary">{detail}</p>
    </div>
  );
}

export default function ExerciseCard({ reading }: { reading: ExerciseReading }) {
  const t = useTranslations("portal.exercise");
  const { formatCurrency } = useFormatCurrency();
  const isHealthy = reading.verdict === "onTrack";
  const tone = isHealthy ? "text-success" : "text-warning";

  const plan: { label: string; tone: StatusTone } =
    reading.budgetStatus === "approved"
      ? { label: t("planApproved"), tone: "success" }
      : reading.budgetStatus === "draft"
        ? { label: t("planDraft"), tone: "warning" }
        : { label: t("planMissing"), tone: "neutral" };

  const collectionPercent =
    reading.collectionRate == null
      ? null
      : Math.round(reading.collectionRate);
  const spendPercent =
    reading.spendPace == null
      ? null
      : Math.round(reading.spendPace * 100);

  const collectionDetail =
    collectionPercent == null
      ? t("collectionUnknown")
      : t("collection", { rate: collectionPercent });
  const spendingDetail =
    spendPercent == null
      ? t("spendingUnknown")
      : t("spending", {
          spent: formatCurrency(reading.expenseTotal),
          expected: formatCurrency(reading.expectedSpend),
        });

  return (
    <section
      aria-labelledby="exercise-title"
      className="rounded-xl border border-border-light bg-surface p-6 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="exercise-title"
          className="flex items-center gap-2 text-sm font-semibold text-text-primary"
        >
          <Icon
            name="Landmark"
            size={16}
            aria-hidden="true"
            className="text-text-secondary"
          />
          {t("title", { year: reading.year })}
        </h2>
        <StatusBadge tone={plan.tone}>{plan.label}</StatusBadge>
      </div>

      <p className={`mt-3 flex items-center gap-2 text-base font-semibold ${tone}`}>
        <Icon
          name={isHealthy ? "CheckCircle2" : "AlertTriangle"}
          size={18}
          aria-hidden="true"
          className="shrink-0"
        />
        <span>{t(`verdict.${reading.verdict}`, { year: reading.year })}</span>
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Meter
          label={t("collectionLabel")}
          percent={collectionPercent}
          detail={collectionDetail}
          tone={
            reading.verdict === "collectionLate" ||
            reading.verdict === "noBudget"
              ? "warning"
              : "success"
          }
        />
        <Meter
          label={t("spendingLabel")}
          percent={spendPercent == null ? null : Math.min(100, spendPercent)}
          detail={spendingDetail}
          tone={
            reading.verdict === "spendingAhead" ||
            reading.verdict === "noBudget"
              ? "warning"
              : "success"
          }
        />
      </div>

      {reading.extra?.kind === "work" && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-primary-100 bg-primary-50/60 px-3.5 py-2.5 text-sm text-text-primary">
          <Icon
            name="HardHat"
            size={16}
            aria-hidden="true"
            className="shrink-0 text-primary"
          />
          <span>{t("work", { title: reading.extra.title })}</span>
        </div>
      )}
      {reading.extra?.kind === "extraordinary" && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-primary-100 bg-primary-50/60 px-3.5 py-2.5 text-sm text-text-primary">
          <Icon
            name="Receipt"
            size={16}
            aria-hidden="true"
            className="shrink-0 text-primary"
          />
          <span>
            {t("extraordinary", {
              amount: formatCurrency(reading.extra.amount),
              description: reading.extra.description,
            })}
          </span>
        </div>
      )}
    </section>
  );
}
