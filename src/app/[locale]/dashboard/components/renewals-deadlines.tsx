"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import { useCompliance } from "@/lib/compliance";
import { useOperations } from "@/lib/operations";
import { usePortfolio } from "@/lib/portfolio";
import { buildWorksAttentionItems, useWorks } from "@/lib/works";
import { useManagerCan } from "@/lib/team";

type RenewalRow = {
  key: "compliance" | "contracts" | "works";
  href: string;
  count: number;
  overdue: number;
  icon: string;
};

function RenewalsDeadlines() {
  const t = useTranslations("dashboard.renewals");
  const { can } = useManagerCan();
  const { portfolio } = usePortfolio();
  const {
    attentionItems: complianceItems,
    isReady: complianceReady,
  } = useCompliance();
  const { contractAttention, isReady: opsReady } = useOperations();
  const {
    projects,
    interventions,
    isReady: worksReady,
  } = useWorks();

  const worksItems = useMemo(
    () =>
      buildWorksAttentionItems(
        projects,
        interventions,
        portfolio.condominiums,
      ),
    [interventions, portfolio.condominiums, projects],
  );

  const rows = useMemo(() => {
    const next: RenewalRow[] = [];
    if (can("readCompliance")) {
      next.push({
        key: "compliance",
        href: "/compliance?tab=attention",
        count: complianceItems.length,
        overdue: complianceItems.filter((item) => item.urgency === "overdue")
          .length,
        icon: "Shield",
      });
    }
    if (can("readOperations")) {
      next.push({
        key: "contracts",
        href: "/operations?tab=attention",
        count: contractAttention.length,
        overdue: contractAttention.filter((item) => item.urgency === "overdue")
          .length,
        icon: "FileText",
      });
      next.push({
        key: "works",
        href: "/works?tab=attention",
        count: worksItems.length,
        overdue: worksItems.filter((item) => item.urgency === "overdue")
          .length,
        icon: "HardHat",
      });
    }
    return next.filter((row) => row.count > 0);
  }, [
    can,
    complianceItems,
    contractAttention,
    worksItems,
  ]);

  const ready = complianceReady && opsReady && worksReady;
  if (!ready || rows.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-text-primary">{t("title")}</h2>
        <p className="mt-1 text-sm text-text-secondary">{t("subtitle")}</p>
      </div>
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.key}>
            <Link
              href={row.href}
              className="block rounded-lg border border-border-light p-3 transition-smooth hover:border-primary-200 hover:bg-primary-50"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning-50">
                  <Icon
                    name={row.icon}
                    size={18}
                    color="var(--color-warning)"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text-primary">
                    {t(`${row.key}.label`)}
                  </p>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    {row.overdue > 0
                      ? t(`${row.key}.withOverdue`, {
                          count: row.count,
                          overdue: row.overdue,
                        })
                      : t(`${row.key}.count`, { count: row.count })}
                  </p>
                </div>
                <span className="text-xs font-medium text-primary">
                  {t("open")}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default RenewalsDeadlines;
