"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import StatusBadge from "@/components/ui/status-badge";
import { buildingWorkspaceHref } from "@/lib/portfolio";
import type { CondoPulse } from "@/lib/dashboard";

export default function CondoPulseGrid({
  pulses,
  loading,
  formatCurrency,
}: {
  pulses: CondoPulse[];
  loading: boolean;
  formatCurrency: (amount: number) => string;
}) {
  const t = useTranslations("dashboard.condoPulse");

  if (!loading && pulses.length === 0) return null;

  return (
    <section className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">{t("title")}</h2>
          <p className="mt-1 text-sm text-text-secondary">{t("subtitle")}</p>
        </div>
        <Link
          href="/properties-management"
          className="text-sm font-medium text-primary hover:text-primary-700 transition-smooth"
        >
          {t("viewAll")}
        </Link>
      </div>

      {loading ? (
        <p role="status" className="py-8 text-center text-sm text-text-secondary">
          {t("loading")}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {pulses.map((pulse) => {
            const needsAction = pulse.attentionCount > 0;
            const hasOverdue = pulse.overdueCount > 0;
            const cardTone = hasOverdue
              ? "border-error-100 bg-error-50/40 hover:bg-error-50"
              : needsAction
                ? "border-warning-100 bg-warning-50/40 hover:bg-warning-50"
                : "border-border-light bg-surface hover:border-primary-200 hover:bg-primary-50";
            return (
              <li key={pulse.condominiumId}>
                <Link
                  href={buildingWorkspaceHref(pulse.condominiumId)}
                  className={`group flex h-full flex-col rounded-xl border p-4 shadow-sm transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${cardTone}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {pulse.condominiumName}
                      </p>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {t("units", { count: pulse.unitCount })}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        hasOverdue ? "error" : needsAction ? "warning" : "success"
                      }
                    >
                      {needsAction
                        ? t("needsAction", { count: pulse.attentionCount })
                        : t("clear")}
                    </StatusBadge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-secondary">
                    {pulse.overdueCount > 0 ? (
                      <span className="inline-flex items-center gap-1 font-medium text-error">
                        <Icon
                          name="AlertCircle"
                          size={12}
                          color="var(--color-error)"
                        />
                        {t("overdue", {
                          count: pulse.overdueCount,
                          amount: formatCurrency(pulse.overdueAmount),
                        })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Icon
                          name="CheckCircle2"
                          size={12}
                          color="var(--color-success)"
                        />
                        {t("noOverdue")}
                      </span>
                    )}
                  </div>

                  {pulse.categories.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {pulse.categories.slice(0, 4).map((category) => (
                        <span
                          key={category}
                          className="rounded-md bg-secondary-100 px-2 py-0.5 text-[11px] font-medium text-text-secondary"
                        >
                          {t(`category.${category}`)}
                        </span>
                      ))}
                      {pulse.categories.length > 4 && (
                        <span className="rounded-md bg-secondary-100 px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                          {t("moreCategories", {
                            count: pulse.categories.length - 4,
                          })}
                        </span>
                      )}
                    </div>
                  )}

                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-smooth group-hover:opacity-100">
                    {t("open")}
                    <Icon name="ChevronRight" size={12} color="var(--color-primary)" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
