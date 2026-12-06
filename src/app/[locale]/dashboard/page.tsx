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
import MetricsStrip, {
  type DashboardMetric,
} from "./components/metrics-strip";
import AttentionBoard from "./components/attention-board";
import CondoPulseGrid from "./components/condo-pulse";
import QuickActions from "./components/quick-actions";
import OverdueCollections from "./components/overdue-collections";
import { useCollections } from "@/lib/collections";
import {
  collectionRate,
  monthlyCollections,
} from "@/lib/collections/dashboard-metrics";
import {
  buildCondoPulses,
  buildDashboardAttention,
} from "@/lib/dashboard";
import { buildMandateAttention, useBoard } from "@/lib/board";
import { useCompliance } from "@/lib/compliance";
import { useFinance } from "@/lib/finance";
import { useAssemblies } from "@/lib/assemblies";
import { useOperations } from "@/lib/operations";
import { buildWorksAttentionItems, useWorks } from "@/lib/works";
import {
  buildOccurrenceAttentionItems,
  useOccurrences,
} from "@/lib/occurrences";
import { buildRequestAttentionItems, useRequests } from "@/lib/requests";
import { useManagerCan } from "@/lib/team";

/** Collection rate (%) the portfolio is measured against. */
const COLLECTION_TARGET = 90;

const CollectionTrendsChart = dynamic(
  () =>
    import("./components/dashboard-charts").then(
      (m) => m.CollectionTrendsChart,
    ),
  { ssr: false },
);

function Dashboard() {
  const t = useTranslations("dashboard");
  const { formatCurrency } = useFormatCurrency();
  const user = useUser();
  const router = useRouter();
  const { can } = useManagerCan();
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
  const { mandates, isReady: boardReady } = useBoard();
  const {
    attentionItems: complianceItems,
    isReady: complianceReady,
  } = useCompliance();
  const { draftItems, isReady: financeReady } = useFinance();
  const { assemblies, isReady: assembliesReady } = useAssemblies();
  const { contractAttention, isReady: opsReady } = useOperations();
  const {
    projects,
    interventions,
    isReady: worksReady,
  } = useWorks();
  const { occurrences, isReady: occurrencesReady } = useOccurrences();
  const { requests, isReady: requestsReady } = useRequests();

  const dataReady = isReady && collectionsReady;
  // Logged-out visitors never load domain providers; don't spin forever.
  const attentionReady =
    !user ||
    (dataReady &&
      boardReady &&
      complianceReady &&
      financeReady &&
      assembliesReady &&
      opsReady &&
      worksReady &&
      occurrencesReady &&
      requestsReady);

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

  const mandateItems = useMemo(
    () =>
      can("readPortfolio")
        ? buildMandateAttention(
            mandates,
            portfolio.condominiums,
            portfolio.owners,
          )
        : [],
    [can, mandates, portfolio.condominiums, portfolio.owners],
  );

  const worksItems = useMemo(
    () =>
      can("readOperations")
        ? buildWorksAttentionItems(
            projects,
            interventions,
            portfolio.condominiums,
          )
        : [],
    [can, interventions, portfolio.condominiums, projects],
  );

  const occurrenceItems = useMemo(
    () =>
      can("readOccurrences")
        ? buildOccurrenceAttentionItems(
            occurrences,
            portfolio.condominiums,
            50,
          )
        : [],
    [can, occurrences, portfolio.condominiums],
  );

  const requestItems = useMemo(
    () =>
      can("readRequests")
        ? buildRequestAttentionItems(requests, portfolio.condominiums, 50)
        : [],
    [can, portfolio.condominiums, requests],
  );

  const attentionItems = useMemo(
    () =>
      buildDashboardAttention({
        condominiums,
        overdueItems: can("readCollections") ? overdueItems : [],
        draftBudgets: can("readFinance") ? draftItems : [],
        assemblies: can("readAssemblies") ? assemblies : [],
        mandates: mandateItems,
        compliance: can("readCompliance") ? complianceItems : [],
        contracts: can("readOperations") ? contractAttention : [],
        works: worksItems,
        occurrences: occurrenceItems,
        requests: requestItems,
      }),
    [
      assemblies,
      can,
      complianceItems,
      condominiums,
      contractAttention,
      draftItems,
      mandateItems,
      occurrenceItems,
      overdueItems,
      requestItems,
      worksItems,
    ],
  );

  const condoPulses = useMemo(
    () => buildCondoPulses(condominiums, attentionItems, overdueItems),
    [attentionItems, condominiums, overdueItems],
  );

  const overdueAmountByCondo = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of overdueItems) {
      if (!item.propertyId) continue;
      map.set(item.propertyId, (map.get(item.propertyId) ?? 0) + item.amount);
    }
    return map;
  }, [overdueItems]);

  const overdueCountByCondo = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of overdueItems) {
      if (!item.propertyId) continue;
      map.set(item.propertyId, (map.get(item.propertyId) ?? 0) + 1);
    }
    return map;
  }, [overdueItems]);

  const collectionRateValue = useMemo(
    () => collectionRate(quotas),
    [quotas],
  );

  const opsOpenCount = occurrenceItems.length + requestItems.length;

  const metrics = useMemo((): DashboardMetric[] => {
    const attentionTone =
      attentionItems.length === 0
        ? "success"
        : attentionItems.some((item) => item.urgency === "overdue")
          ? "error"
          : "warning";

    let collectionTone: DashboardMetric["tone"] = "default";
    let collectionHint = t("stats.noPaymentsYet");
    if (collectionRateValue !== null) {
      collectionTone =
        collectionRateValue >= COLLECTION_TARGET ? "success" : "warning";
      collectionHint =
        collectionRateValue >= COLLECTION_TARGET
          ? t("stats.aboveTarget")
          : t("stats.belowTarget", { target: COLLECTION_TARGET });
    }

    return [
      {
        id: "attention",
        label: t("stats.needsAttention"),
        value: String(attentionItems.length),
        hint:
          attentionItems.length === 0
            ? t("stats.attentionClear")
            : t("stats.attentionHint", { count: attentionItems.length }),
        icon: "Bell",
        tone: attentionTone,
      },
      {
        id: "overdue",
        label: t("stats.outstandingPayments"),
        value: formatCurrency(overdueTotal),
        hint:
          overdueItems.length > 0
            ? t("stats.overdueCount", { count: overdueItems.length })
            : t("stats.noOutstanding"),
        icon: "AlertCircle",
        tone: overdueItems.length > 0 ? "error" : "success",
        href: can("readCollections")
          ? "/payment-tracking?focus=overdue"
          : undefined,
      },
      {
        id: "collection",
        label: t("stats.collectionRate"),
        value:
          collectionRateValue === null
            ? "—"
            : `${collectionRateValue.toFixed(1)}%`,
        hint: collectionHint,
        icon: "TrendingUp",
        tone: collectionTone,
        href: can("readCollections") ? "/payment-tracking" : undefined,
      },
      {
        id: "operations",
        label: t("stats.openOperations"),
        value: String(opsOpenCount),
        hint:
          opsOpenCount === 0
            ? t("stats.operationsClear")
            : t("stats.operationsHint", {
                occurrences: occurrenceItems.length,
                requests: requestItems.length,
              }),
        icon: "ClipboardList",
        tone: opsOpenCount > 0 ? "warning" : "success",
        href:
          occurrenceItems.length > 0
            ? "/occurrences?tab=attention"
            : requestItems.length > 0
              ? "/requests?tab=attention"
              : undefined,
      },
    ];
  }, [
    attentionItems,
    can,
    collectionRateValue,
    formatCurrency,
    occurrenceItems.length,
    opsOpenCount,
    overdueItems.length,
    overdueTotal,
    requestItems.length,
    t,
  ]);

  const collectionTrends = useMemo(() => {
    return monthlyCollections(quotas, receipts, new Date(), 6).map(
      (row, index) => {
        const [year, month] = row.key.split("-").map(Number);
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

  const showEmptyCta = !isDemo && ownersWithBalances.length === 0 && dataReady;
  const propertiesLabel = t("stats.portfolioSummary", {
    properties: condominiums.length,
    units: condominiums.reduce((sum, c) => sum + c.numberOfUnits, 0),
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="px-6 pb-8">
        <div className="mx-auto max-w-7xl px-6 py-8">
          <Breadcrumb />

          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="mb-2 text-3xl font-semibold tracking-tight text-text-primary">
                {t("title")}
              </h1>
              <p className="text-text-secondary">
                {user?.name
                  ? t("welcome", { name: user.name })
                  : t("welcomeAnonymous")}
              </p>
              {dataReady && (
                <p className="mt-2 text-sm text-text-secondary">
                  {propertiesLabel}
                </p>
              )}
            </div>
            {attentionReady && attentionItems.length > 0 && (
              <p className="rounded-xl border border-warning-100 bg-warning-50 px-4 py-2 text-sm font-medium text-warning">
                {t("hero.attentionBanner", { count: attentionItems.length })}
              </p>
            )}
          </div>

          {showEmptyCta && (
            <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-primary-100 bg-primary-50 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-text-primary">
                  {t("emptyImport.title")}
                </p>
                <p className="mt-1 text-sm text-text-secondary">
                  {t("emptyImport.body")}
                </p>
              </div>
              <div className="flex gap-3">
                <Link
                  href="/properties-management"
                  className="inline-flex items-center gap-2 rounded-lg border border-border-medium px-4 py-2 text-sm font-medium transition-smooth hover:bg-surface"
                >
                  {t("emptyImport.properties")}
                </Link>
                <Link
                  href="/owners-management"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-smooth hover:bg-primary-700"
                >
                  {t("emptyImport.owners")}
                </Link>
              </div>
            </div>
          )}

          <div className="mb-8">
            <MetricsStrip metrics={metrics} loading={!attentionReady} />
          </div>

          <div className="mb-8">
            <QuickActions />
          </div>

          <div className="mb-8">
            <CondoPulseGrid
              pulses={condoPulses}
              loading={!attentionReady}
              formatCurrency={formatCurrency}
            />
          </div>

          <div className="mb-8 grid grid-cols-1 gap-8 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <AttentionBoard
                items={attentionItems}
                loading={!attentionReady}
                formatCurrency={formatCurrency}
                overdueAmountByCondo={overdueAmountByCondo}
                overdueCountByCondo={overdueCountByCondo}
              />
            </div>
            <div className="xl:col-span-5">
              {can("readCollections") && (
                <OverdueCollections formatCurrency={formatCurrency} />
              )}
            </div>
          </div>

          {can("readCollections") && (
            <section className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">
                    {t("charts.collectionTrends")}
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    {t("charts.collectionTrendsHint")}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-sm text-text-secondary">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                    {t("charts.collected")}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-secondary-300" />
                    {t("charts.target")}
                  </span>
                </div>
              </div>
              <div
                className="h-64 w-full"
                role="img"
                aria-label={t("charts.collectionTrendsAria")}
              >
                <CollectionTrendsChart
                  data={collectionTrends}
                  formatCurrency={formatCurrency}
                />
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
