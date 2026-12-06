"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import { useManagerCan } from "@/lib/team";

function QuickActions() {
  const t = useTranslations("dashboard.quickActions");
  const { can } = useManagerCan();

  const actions = useMemo(() => {
    const next = [
      {
        title: t("addProperty"),
        icon: "Building2",
        href: "/properties-management",
        show: can("writePortfolio"),
      },
      {
        title: t("addOwner"),
        icon: "UserPlus",
        href: "/owners-management",
        show: can("writePortfolio"),
      },
      {
        title: t("addPayment"),
        icon: "CreditCard",
        href: "/payment-tracking",
        show: can("recordPayment"),
      },
      {
        title: t("openCalendar"),
        icon: "Calendar",
        href: "/calendar",
        show: can("readPortfolio"),
      },
      {
        title: t("generateReport"),
        icon: "BarChart3",
        href: "/reports-analytics",
        show: can("readCollections"),
      },
    ];
    return next.filter((action) => action.show);
  }, [can, t]);

  if (actions.length === 0) return null;

  return (
    <section className="rounded-2xl border border-border-light bg-surface p-4 shadow-card sm:p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-text-secondary">
        {t("title")}
      </h2>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Link
            key={action.href + action.title}
            href={action.href}
            className="inline-flex items-center gap-2.5 rounded-xl border border-border-light px-3.5 py-2.5 text-sm font-medium whitespace-nowrap text-text-primary transition-smooth hover:border-primary-200 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary-100">
              <Icon
                name={action.icon}
                size={16}
                color="var(--color-text-secondary)"
              />
            </span>
            <span>{action.title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default QuickActions;
