"use client";

import React, { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import { useUser } from "@/lib/auth";
import { usePortfolio } from "@/lib/portfolio";
import { useMemberships } from "@/lib/memberships";
import { Link, useRouter } from "@/i18n/navigation";

import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Icon from "@/components/icon";
import RecentActivity from "./components/recent-activity";
import QuickActions from "./components/quick-actions";
import OverdueCollections from "./components/overdue-collections";
import MandateAttention from "./components/mandate-attention";
import RenewalsDeadlines from "./components/renewals-deadlines";
import OperationsInbox from "./components/operations-inbox";
import { useCollections } from "@/lib/collections";
import {
  collectionRate,
  monthlyCollections,
  recentActivity as buildRecentActivity,
} from "@/lib/collections/dashboard-metrics";

/** Collection rate (%) the portfolio is measured against. */
const COLLECTION_TARGET = 90;

const CollectionTrendsChart = dynamic(
  () =>
    import("./components/dashboard-charts").then(
      (m) => m.CollectionTrendsChart,
    ),
  { ssr: false },
);
const PropertyDistributionChart = dynamic(
  () =>
    import("./components/dashboard-charts").then(
      (m) => m.PropertyDistributionChart,
    ),
  { ssr: false },
);

function Dashboard() {
  const t = useTranslations("dashboard");
  const { formatCurrency } = useFormatCurrency();
  const user = useUser();
  const router = useRouter();
  const {
    isDemo,
    portfolio,
    isReady,
    needsOnboarding: mustOnboard,
  } = usePortfolio();
  const { mode: accessMode, isReady: accessReady } = useMemberships();
  const condominiums = portfolio.condominiums;
  const locale = useLocale();
  const {
    overdueItems,
    ownersWithBalances,
    quotas,
    receipts,
    isReady: collectionsReady,
  } = useCollections();
  const dataReady = isReady && collectionsReady;
  const placeholder = "—";

  useEffect(() => {
    if (accessReady && accessMode === "portal") {
      router.replace("/portal");
    }
  }, [accessReady, accessMode, router]);

  useEffect(() => {
    if (isReady && mustOnboard) {
      router.replace("/onboarding");
    }
  }, [isReady, mustOnboard, router]);

  const overdueTotal = useMemo(
    () => overdueItems.reduce((sum, item) => sum + item.amount, 0),
    [overdueItems],
  );
  const displayOwners = ownersWithBalances;
  const overdueHint =
    overdueItems.length > 0
      ? t("stats.overdueCount", { count: overdueItems.length })
      : t("stats.noOutstanding");

  const dashboardStats = useMemo(() => {
    const totalUnits = condominiums.reduce(
      (sum, c) => sum + c.numberOfUnits,
      0,
    );
    const rate = collectionRate(quotas);

    let collectionHint = t("stats.noPaymentsYet");
    let collectionTone: "success" | "warning" | "neutral" = "neutral";
    if (rate !== null) {
      collectionTone = rate >= COLLECTION_TARGET ? "success" : "warning";
      collectionHint =
        rate >= COLLECTION_TARGET
          ? t("stats.aboveTarget")
          : t("stats.belowTarget", { target: COLLECTION_TARGET });
    }

    return {
      totalProperties: condominiums.length,
      totalUnits,
      monthlyCollectionRate: rate ?? 0,
      outstandingPayments: overdueTotal,
      ownersLabel: t("stats.ownersCount", { count: displayOwners.length }),
      unitsLabel: t("stats.unitsRegistered", { count: portfolio.units.length }),
      collectionHint,
      collectionTone,
      overdueHint,
    };
  }, [
    condominiums,
    displayOwners,
    portfolio.units,
    quotas,
    overdueTotal,
    overdueHint,
    t,
  ]);

  const collectionTrends = useMemo(() => {
    return monthlyCollections(quotas, receipts, new Date(), 12).map(
      (row, index) => {
        const [year, month] = row.key.split("-").map(Number);
        // Show the year only where it changes, to keep the axis readable.
        const showYear = index === 0 || month === 1;
        return {
          month: new Date(year, month - 1, 1).toLocaleDateString(locale, {
            month: "short",
            ...(showYear ? { year: "2-digit" as const } : {}),
          }),
          collected: row.collected,
          target: row.target,
        };
      },
    );
  }, [quotas, receipts, locale]);

  const propertyDistribution = useMemo(() => {
    const buckets = { large: 0, medium: 0, small: 0 };
    for (const c of condominiums) {
      if (c.numberOfUnits > 60) buckets.large += 1;
      else if (c.numberOfUnits > 30) buckets.medium += 1;
      else buckets.small += 1;
    }
    return [
      { name: t("distribution.large"), value: buckets.large, color: "#2563EB" },
      {
        name: t("distribution.medium"),
        value: buckets.medium,
        color: "#0891B2",
      },
      { name: t("distribution.small"), value: buckets.small, color: "#059669" },
    ];
  }, [condominiums, t]);
  const nonEmptyDistribution = useMemo(
    () => propertyDistribution.filter((d) => d.value > 0),
    [propertyDistribution],
  );

  const recentActivities = useMemo(() => {
    const ownerById = new Map(
      ownersWithBalances.map((row) => [row.owner.id, row]),
    );
    return buildRecentActivity(receipts, overdueItems, (ownerId) => {
      const row = ownerById.get(ownerId);
      if (!row) return undefined;
      return {
        name: row.owner.fullName,
        place: [row.unitLabel, row.condominiumName].filter(Boolean).join(" · "),
      };
    }).map((item) => {
      const isPayment = item.type === "payment";
      return {
        id: item.id,
        type: isPayment ? "payment" : "overdue",
        title: t(
          isPayment ? "activity.paymentReceived" : "activity.paymentOverdue",
        ),
        description: [item.ownerName, item.place].filter(Boolean).join(" — "),
        amount: isPayment ? item.amount : undefined,
        timestamp: new Date(`${item.date}T12:00:00`),
        icon: isPayment ? "CreditCard" : "AlertTriangle",
        iconColor: isPayment ? "var(--color-success)" : "var(--color-warning)",
      };
    });
  }, [receipts, overdueItems, ownersWithBalances, t]);

  const showEmptyCta = !isDemo && displayOwners.length === 0;

  const formatPercentage = (value: number) => `${value.toFixed(1)}%`;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="px-6 pb-8">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Breadcrumb />

          <div className="mb-8">
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary mb-2">
              {t("title")}
            </h1>
            <p className="text-text-secondary">
              {user?.name
                ? t("welcome", { name: user.name })
                : t("welcomeAnonymous")}
            </p>
          </div>

          {showEmptyCta && (
            <div className="mb-8 bg-primary-50 border border-primary-100 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="font-semibold text-text-primary">
                  {t("emptyImport.title")}
                </p>
                <p className="text-sm text-text-secondary mt-1">
                  {t("emptyImport.body")}
                </p>
              </div>
              <div className="flex gap-3">
                <Link
                  href="/properties-management"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border-medium text-sm font-medium hover:bg-surface transition-smooth"
                >
                  {t("emptyImport.properties")}
                </Link>
                <Link
                  href="/owners-management"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-700 transition-smooth"
                >
                  {t("emptyImport.owners")}
                </Link>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-surface rounded-2xl p-6 shadow-card border border-border-light">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-secondary text-sm font-medium">
                    {t("stats.totalProperties")}
                  </p>
                  <p className="text-2xl font-bold text-text-primary mt-1">
                    {dataReady ? dashboardStats.totalProperties : placeholder}
                  </p>
                </div>
                <div className="w-12 h-12 bg-primary-50 rounded-lg flex items-center justify-center">
                  <Icon
                    name="Building2"
                    size={24}
                    color="var(--color-primary)"
                  />
                </div>
              </div>
              <div className="mt-4 flex items-center">
                <Icon
                  name="Users"
                  size={16}
                  color="var(--color-text-secondary)"
                />
                <span className="text-text-secondary text-sm ml-1">
                  {dashboardStats.ownersLabel}
                </span>
              </div>
            </div>

            <div className="bg-surface rounded-2xl p-6 shadow-card border border-border-light">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-secondary text-sm font-medium">
                    {t("stats.totalUnits")}
                  </p>
                  <p className="text-2xl font-bold text-text-primary mt-1">
                    {dataReady ? dashboardStats.totalUnits : placeholder}
                  </p>
                </div>
                <div className="w-12 h-12 bg-accent-50 rounded-lg flex items-center justify-center">
                  <Icon name="Home" size={24} color="var(--color-accent)" />
                </div>
              </div>
              <div className="mt-4 flex items-center">
                <Icon
                  name="Users"
                  size={16}
                  color="var(--color-text-secondary)"
                />
                <span className="text-text-secondary text-sm ml-1">
                  {dashboardStats.unitsLabel}
                </span>
              </div>
            </div>

            <div className="bg-surface rounded-2xl p-6 shadow-card border border-border-light">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-secondary text-sm font-medium">
                    {t("stats.collectionRate")}
                  </p>
                  <p className="text-2xl font-bold text-text-primary mt-1">
                    {dataReady
                      ? formatPercentage(dashboardStats.monthlyCollectionRate)
                      : placeholder}
                  </p>
                </div>
                <div className="w-12 h-12 bg-success-50 rounded-lg flex items-center justify-center">
                  <Icon
                    name="TrendingUp"
                    size={24}
                    color="var(--color-success)"
                  />
                </div>
              </div>
              <div className="mt-4 flex items-center">
                <Icon
                  name="Target"
                  size={16}
                  color={
                    dashboardStats.collectionTone === "success"
                      ? "var(--color-success)"
                      : dashboardStats.collectionTone === "warning"
                        ? "var(--color-warning)"
                        : "var(--color-text-secondary)"
                  }
                />
                <span
                  className={`text-sm font-medium ml-1 ${
                    dashboardStats.collectionTone === "success"
                      ? "text-success"
                      : dashboardStats.collectionTone === "warning"
                        ? "text-warning"
                        : "text-text-secondary"
                  }`}
                >
                  {dashboardStats.collectionHint}
                </span>
              </div>
            </div>

            <div className="bg-surface rounded-2xl p-6 shadow-card border border-border-light">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-text-secondary text-sm font-medium">
                    {t("stats.outstandingPayments")}
                  </p>
                  <p className="text-2xl font-bold text-text-primary mt-1">
                    {dataReady
                      ? formatCurrency(dashboardStats.outstandingPayments)
                      : placeholder}
                  </p>
                </div>
                <div className="w-12 h-12 bg-warning-50 rounded-lg flex items-center justify-center">
                  <Icon
                    name="AlertCircle"
                    size={24}
                    color="var(--color-warning)"
                  />
                </div>
              </div>
              <div className="mt-4 flex items-center">
                <Icon name="Clock" size={16} color="var(--color-warning)" />
                <span className="text-warning text-sm font-medium ml-1">
                  {dashboardStats.overdueHint}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-8">
              <div className="bg-surface rounded-2xl p-6 shadow-card border border-border-light">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold text-text-primary">
                    {t("charts.collectionTrends")}
                  </h2>
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 bg-primary rounded-full"></div>
                      <span className="text-sm text-text-secondary">
                        {t("charts.collected")}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 bg-secondary-300 rounded-full"></div>
                      <span className="text-sm text-text-secondary">
                        {t("charts.target")}
                      </span>
                    </div>
                  </div>
                </div>
                <div
                  className="w-full h-80"
                  role="img"
                  aria-label={t("charts.collectionTrendsAria")}
                >
                  <CollectionTrendsChart
                    data={collectionTrends}
                    formatCurrency={formatCurrency}
                  />
                </div>
              </div>

              <div className="bg-surface rounded-2xl p-6 shadow-card border border-border-light">
                <h2 className="text-xl font-semibold text-text-primary mb-6">
                  {t("charts.propertyDistribution")}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div
                    className="w-full h-64"
                    role="img"
                    aria-label={t("charts.propertyDistributionAria")}
                  >
                    <PropertyDistributionChart
                      data={nonEmptyDistribution}
                      tooltipLabel={t("charts.propertiesTooltip")}
                    />
                  </div>
                  <div className="flex flex-col justify-center space-y-4">
                    {propertyDistribution.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-3">
                          <div
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: item.color }}
                          ></div>
                          <span className="text-text-primary font-medium">
                            {item.name}
                          </span>
                        </div>
                        <span className="text-text-secondary">
                          {t("charts.propertiesCount", { count: item.value })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <RecentActivity
                activities={recentActivities}
                loading={!dataReady}
              />
            </div>

            <div className="lg:col-span-4 space-y-8">
              <MandateAttention />
              <RenewalsDeadlines />
              <OperationsInbox />
              <OverdueCollections formatCurrency={formatCurrency} />
              <QuickActions />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
