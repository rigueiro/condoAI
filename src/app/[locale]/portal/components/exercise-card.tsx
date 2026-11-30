"use client";

import { useTranslations } from "next-intl";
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
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-text-secondary">{label}</p>
        {percent != null && (
          <p className="text-sm font-medium tabular-nums text-text-primary">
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
        className="mt-2 h-2 overflow-hidden rounded-full bg-secondary-100"
      >
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${width}%` }} />
      </div>
      <p className="mt-1.5 text-sm text-text-primary">{detail}</p>
    </div>
  );
}

export default function ExerciseCard({ reading }: { reading: ExerciseReading }) {
  const t = useTranslations("portal.exercise");
  const { formatCurrency } = useFormatCurrency();
  const tone =
    reading.verdict === "onTrack" ? "text-success" : "text-warning";

  const plan =
    reading.budgetStatus === "approved"
      ? t("planApproved")
      : reading.budgetStatus === "draft"
        ? t("planDraft")
        : t("planMissing");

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
      className="rounded-lg border border-border-light bg-surface p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="exercise-title"
          className="text-sm font-semibold text-text-primary"
        >
          {t("title", { year: reading.year })}
        </h2>
        <p className="text-xs text-text-secondary">{plan}</p>
      </div>
      <p className={`mt-2 text-lg font-semibold ${tone}`}>
        {t(`verdict.${reading.verdict}`, { year: reading.year })}
      </p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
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
        <p className="mt-5 border-t border-border-light pt-4 text-sm text-text-primary">
          {t("work", { title: reading.extra.title })}
        </p>
      )}
      {reading.extra?.kind === "extraordinary" && (
        <p className="mt-5 border-t border-border-light pt-4 text-sm text-text-primary">
          {t("extraordinary", {
            amount: formatCurrency(reading.extra.amount),
            description: reading.extra.description,
          })}
        </p>
      )}
    </section>
  );
}
