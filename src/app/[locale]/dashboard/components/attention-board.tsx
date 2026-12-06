"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import StatusBadge from "@/components/ui/status-badge";
import type {
  AttentionCategory,
  DashboardAttentionItem,
} from "@/lib/dashboard";

const CATEGORY_ICON: Record<AttentionCategory, string> = {
  collections: "CreditCard",
  finance: "Wallet",
  assemblies: "Users",
  board: "Shield",
  compliance: "FileCheck",
  contracts: "FileText",
  works: "HardHat",
  occurrences: "ClipboardList",
  requests: "Inbox",
};

const FILTERS: Array<"all" | AttentionCategory> = [
  "all",
  "collections",
  "occurrences",
  "requests",
  "assemblies",
  "finance",
  "board",
  "works",
  "compliance",
  "contracts",
];

function urgencyTone(
  urgency: DashboardAttentionItem["urgency"],
): "error" | "warning" | "primary" {
  if (urgency === "overdue") return "error";
  if (urgency === "due-soon") return "warning";
  return "primary";
}

function urgencyRowClass(
  urgency: DashboardAttentionItem["urgency"],
): string {
  if (urgency === "overdue") {
    return "border-l-4 border-l-error bg-error-50/70 hover:bg-error-50";
  }
  if (urgency === "due-soon") {
    return "border-l-4 border-l-warning bg-warning-50/60 hover:bg-warning-50";
  }
  return "border-l-4 border-l-primary-100 hover:bg-primary-50";
}

function urgencyIconWrap(
  urgency: DashboardAttentionItem["urgency"],
): string {
  if (urgency === "overdue") return "bg-error-100";
  if (urgency === "due-soon") return "bg-warning-100";
  return "bg-primary-100";
}

function urgencyIconColor(
  urgency: DashboardAttentionItem["urgency"],
): string {
  if (urgency === "overdue") return "var(--color-error)";
  if (urgency === "due-soon") return "var(--color-warning)";
  return "var(--color-primary)";
}

function itemDetail(
  item: DashboardAttentionItem,
  t: ReturnType<typeof useTranslations<"dashboard.attention">>,
): string | null {
  if (item.category === "collections") {
    return null;
  }
  if (item.category === "finance" && item.detail) {
    return t("financeYear", { year: item.detail });
  }
  if (item.category === "assemblies" && item.detail) {
    return t("assemblyDate", { date: item.detail });
  }
  return item.detail;
}

export default function AttentionBoard({
  items,
  loading,
  formatCurrency,
  overdueAmountByCondo,
  overdueCountByCondo,
}: {
  items: DashboardAttentionItem[];
  loading: boolean;
  formatCurrency: (amount: number) => string;
  overdueAmountByCondo: Map<string, number>;
  overdueCountByCondo: Map<string, number>;
}) {
  const t = useTranslations("dashboard.attention");
  const [filter, setFilter] = useState<"all" | AttentionCategory>("all");

  const counts = useMemo(() => {
    const next: Partial<Record<AttentionCategory, number>> = {};
    for (const item of items) {
      next[item.category] = (next[item.category] ?? 0) + 1;
    }
    return next;
  }, [items]);

  const visibleFilters = useMemo(
    () =>
      FILTERS.filter(
        (key) => key === "all" || (counts[key] ?? 0) > 0,
      ),
    [counts],
  );

  const activeFilter =
    filter !== "all" && !visibleFilters.includes(filter) ? "all" : filter;

  const filtered = useMemo(() => {
    if (activeFilter === "all") return items;
    return items.filter((item) => item.category === activeFilter);
  }, [activeFilter, items]);

  const MAX_ROWS = 12;
  const rows = filtered.slice(0, MAX_ROWS);
  const hiddenCount = filtered.length - rows.length;

  return (
    <section className="rounded-2xl border border-border-light bg-surface shadow-card overflow-hidden">
      <header className="border-b border-border-light px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">
              {t("title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">{t("subtitle")}</p>
          </div>
          {!loading && (
            <StatusBadge tone={items.length > 0 ? "warning" : "success"}>
              {items.length > 0
                ? t("count", { count: items.length })
                : t("allClearBadge")}
            </StatusBadge>
          )}
        </div>

        {visibleFilters.length > 1 && (
          <div
            className="mt-4 flex gap-2 overflow-x-auto pb-1"
            role="tablist"
            aria-label={t("filtersLabel")}
          >
            {visibleFilters.map((key) => {
              const selected = activeFilter === key;
              const label =
                key === "all"
                  ? t("filters.all", { count: items.length })
                  : t(`filters.${key}`, { count: counts[key] ?? 0 });
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilter(key)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-smooth ${
                    selected
                      ? "bg-primary text-white"
                      : "bg-secondary-100 text-text-secondary hover:bg-secondary-200 hover:text-text-primary"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <div className="px-2 py-2 sm:px-3 sm:py-3">
        {loading ? (
          <p role="status" className="px-4 py-10 text-center text-sm text-text-secondary">
            {t("loading")}
          </p>
        ) : rows.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-success-50">
              <Icon name="CheckCircle2" size={24} color="var(--color-success)" />
            </div>
            <p className="text-sm font-medium text-text-primary">
              {t("emptyTitle")}
            </p>
            <p className="mt-1 text-xs text-text-secondary">{t("emptyBody")}</p>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {rows.map((item) => {
              const condoKey = item.condominiumId ?? item.condominiumName ?? "";
              const overdueCount = item.condominiumId
                ? (overdueCountByCondo.get(item.condominiumId) ?? 0)
                : 0;
              const overdueAmount = item.condominiumId
                ? (overdueAmountByCondo.get(item.condominiumId) ?? 0)
                : 0;
              const detail =
                item.category === "collections" && overdueCount > 0
                  ? t("collectionsDetail", {
                      count: overdueCount,
                      amount: formatCurrency(overdueAmount),
                    })
                  : itemDetail(item, t);
              const secondary = [
                item.category !== "collections" &&
                item.category !== "board" &&
                item.category !== "finance"
                  ? item.condominiumName
                  : null,
                detail,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={`group flex items-start gap-3 rounded-xl px-3 py-3 transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${urgencyRowClass(item.urgency)}`}
                  >
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${urgencyIconWrap(item.urgency)}`}
                    >
                      <Icon
                        name={CATEGORY_ICON[item.category]}
                        size={18}
                        color={urgencyIconColor(item.urgency)}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={urgencyTone(item.urgency)}>
                          {t(`urgency.${item.urgency}`)}
                        </StatusBadge>
                        <span className="text-xs font-medium text-text-secondary">
                          {t(`category.${item.category}`)}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-text-primary">
                        {item.title}
                      </p>
                      {(secondary || condoKey) && (
                        <p className="mt-0.5 truncate text-xs text-text-secondary">
                          {secondary || condoKey}
                        </p>
                      )}
                    </div>
                    <span className="mt-2 shrink-0 text-xs font-medium text-primary opacity-0 transition-smooth group-hover:opacity-100">
                      {t("open")}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {hiddenCount > 0 && (
          <p className="px-4 pb-3 pt-1 text-center text-xs text-text-secondary">
            {t("moreHidden", { count: hiddenCount })}
          </p>
        )}
      </div>
    </section>
  );
}
