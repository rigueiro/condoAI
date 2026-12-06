"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import { usePortfolio } from "@/lib/portfolio";
import {
  buildOccurrenceAttentionItems,
  useOccurrences,
} from "@/lib/occurrences";
import { buildRequestAttentionItems, useRequests } from "@/lib/requests";
import { useManagerCan } from "@/lib/team";

type InboxRow = {
  key: "occurrences" | "requests";
  href: string;
  count: number;
  urgent: number;
  icon: string;
};

function OperationsInbox() {
  const t = useTranslations("dashboard.operationsInbox");
  const { can } = useManagerCan();
  const { portfolio } = usePortfolio();
  const { occurrences, isReady: occurrencesReady } = useOccurrences();
  const { requests, isReady: requestsReady } = useRequests();

  const occurrenceItems = useMemo(
    () =>
      buildOccurrenceAttentionItems(occurrences, portfolio.condominiums, 50),
    [occurrences, portfolio.condominiums],
  );
  const requestItems = useMemo(
    () => buildRequestAttentionItems(requests, portfolio.condominiums, 50),
    [portfolio.condominiums, requests],
  );

  const rows = useMemo(() => {
    const next: InboxRow[] = [];
    if (can("readOccurrences")) {
      next.push({
        key: "occurrences",
        href: "/occurrences?tab=attention",
        count: occurrenceItems.length,
        urgent: occurrenceItems.filter((item) => item.urgency === "overdue")
          .length,
        icon: "ClipboardList",
      });
    }
    if (can("readRequests")) {
      next.push({
        key: "requests",
        href: "/requests?tab=attention",
        count: requestItems.length,
        urgent: requestItems.filter((item) => item.status === "pending")
          .length,
        icon: "Inbox",
      });
    }
    return next.filter((row) => row.count > 0);
  }, [can, occurrenceItems, requestItems]);

  if (!occurrencesReady || !requestsReady || rows.length === 0) return null;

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
                    {row.urgent > 0
                      ? t(`${row.key}.withUrgent`, {
                          count: row.count,
                          urgent: row.urgent,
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

export default OperationsInbox;
