"use client";

import Icon from "@/components/icon";
import React, { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePaymentMethodLabel } from "@/lib/collections/payment-methods";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import { monthYearFromDate, todayKey } from "@/lib/collections/dates";
import { monthlyCollections } from "@/lib/collections/dashboard-metrics";
import type { AccountReceipt } from "@/lib/collections/types";
import type { QuotaPayment } from "@/types";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";

interface CollectionAnalyticsProps {
  quotas: QuotaPayment[];
  receipts: AccountReceipt[];
}

const METHOD_COLORS: Record<string, string> = {
  "Bank Transfer": "var(--color-primary)",
  "Credit Card": "var(--color-success)",
  Check: "var(--color-warning)",
  Cash: "var(--color-error)",
  Online: "var(--color-primary-500)",
  "Online Payment": "var(--color-primary-500)",
};

const STATUS_COLORS: Record<string, string> = {
  paid: "var(--color-success)",
  pending: "var(--color-warning)",
  overdue: "var(--color-error)",
  partial: "var(--color-accent)",
};

function shiftIsoDate(iso: string, deltaDays: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

function CollectionAnalytics({ quotas, receipts }: CollectionAnalyticsProps) {
  const t = useTranslations("paymentTracking.collectionAnalytics");
  const tStatus = useTranslations("paymentTracking.status");
  const locale = useLocale();
  const translateMethod = usePaymentMethodLabel();
  const { formatCurrency } = useFormatCurrency();

  const issuedReceipts = useMemo(
    () =>
      receipts.filter(
        (receipt) =>
          receipt.kind !== "credit_note" && receipt.status !== "voided",
      ),
    [receipts],
  );

  const monthlyTrends = useMemo(() => {
    return monthlyCollections(quotas, issuedReceipts, new Date(), 6).map(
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
  }, [quotas, issuedReceipts, locale]);

  const paymentMethodData = useMemo(() => {
    const methodCounts: Record<string, number> = {};
    for (const receipt of issuedReceipts) {
      const method = receipt.paymentMethod || "Bank Transfer";
      methodCounts[method] = (methodCounts[method] ?? 0) + 1;
    }

    return Object.entries(methodCounts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([method, count]) => ({
        name: translateMethod(method),
        value: count,
        color: METHOD_COLORS[method] ?? "var(--color-secondary)",
      }));
  }, [issuedReceipts, translateMethod]);

  const statusDistribution = useMemo(() => {
    const statusCounts: Record<string, number> = {
      paid: 0,
      pending: 0,
      overdue: 0,
      partial: 0,
    };
    for (const quota of quotas) {
      if (quota.status in statusCounts) {
        statusCounts[quota.status] += 1;
      }
    }

    return (["paid", "pending", "overdue", "partial"] as const)
      .filter((status) => statusCounts[status] > 0)
      .map((status) => ({
        key: status,
        name: tStatus(
          status === "paid"
            ? "completed"
            : status === "pending"
              ? "pending"
              : status === "overdue"
                ? "overdue"
                : "partial",
        ),
        value: statusCounts[status],
        color: STATUS_COLORS[status],
      }));
  }, [quotas, tStatus]);

  const dailyTrends = useMemo(() => {
    const today = todayKey();
    const last7Days = Array.from({ length: 7 }, (_, index) =>
      shiftIsoDate(today, index - 6),
    );
    const byDay = new Map(
      last7Days.map((date) => [date, { amount: 0, count: 0 }]),
    );

    for (const receipt of issuedReceipts) {
      const date = receipt.date.slice(0, 10);
      const day = byDay.get(date);
      if (!day) continue;
      day.amount += receipt.amount;
      day.count += 1;
    }

    return last7Days.map((date) => {
      const day = byDay.get(date)!;
      return {
        date: new Date(`${date}T12:00:00`).toLocaleDateString(locale, {
          weekday: "short",
        }),
        amount: Math.round(day.amount * 100) / 100,
        count: day.count,
      };
    });
  }, [issuedReceipts, locale]);

  const statusTotal = useMemo(
    () => statusDistribution.reduce((sum, row) => sum + row.value, 0),
    [statusDistribution],
  );

  const quickStats = useMemo(() => {
    const monthPrefix = monthYearFromDate();
    let sum = 0;
    let highest = 0;
    let thisMonth = 0;
    for (const receipt of issuedReceipts) {
      sum += receipt.amount;
      if (receipt.amount > highest) highest = receipt.amount;
      if (receipt.date.slice(0, 7) === monthPrefix) thisMonth += 1;
    }
    return {
      average: issuedReceipts.length > 0 ? sum / issuedReceipts.length : 0,
      highest,
      thisMonth,
    };
  }, [issuedReceipts]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-text-primary">
            {t("collectionTrends")}
          </h3>
          <Icon name="TrendingUp" size={20} className="text-success" />
        </div>

        <div
          className="h-64 w-full"
          role="img"
          aria-label={t("collectionTrendsAria")}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyTrends}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border-light)"
              />
              <XAxis
                dataKey="month"
                stroke="var(--color-text-secondary)"
                fontSize={12}
              />
              <YAxis stroke="var(--color-text-secondary)" fontSize={12} />
              <Tooltip
                formatter={(value) => [formatCurrency(Number(value)), ""]}
                labelStyle={{ color: "var(--color-text-primary)" }}
                contentStyle={{
                  backgroundColor: "var(--color-surface)",
                  border: "1px solid var(--color-border-light)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Line
                type="monotone"
                dataKey="collected"
                stroke="var(--color-primary)"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="target"
                stroke="var(--color-secondary-300)"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-text-primary">
            {t("dailyActivity")}
          </h3>
          <Icon name="Calendar" size={20} className="text-accent" />
        </div>

        <div
          className="h-48 w-full"
          role="img"
          aria-label={t("dailyActivityAria")}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyTrends}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border-light)"
              />
              <XAxis
                dataKey="date"
                stroke="var(--color-text-secondary)"
                fontSize={12}
              />
              <YAxis stroke="var(--color-text-secondary)" fontSize={12} />
              <Tooltip
                formatter={(value, name) => [
                  name === "amount" ? formatCurrency(Number(value)) : value,
                  name === "amount" ? t("tooltipAmount") : t("tooltipPayments"),
                ]}
                labelStyle={{ color: "var(--color-text-primary)" }}
                contentStyle={{
                  backgroundColor: "var(--color-surface)",
                  border: "1px solid var(--color-border-light)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="amount"
                fill="var(--color-primary)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-text-primary">
            {t("paymentMethods")}
          </h3>
          <Icon name="CreditCard" size={20} className="text-secondary" />
        </div>

        {paymentMethodData.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-secondary">
            {t("emptyMethods")}
          </p>
        ) : (
          <>
            <div
              className="h-48 w-full"
              role="img"
              aria-label={t("paymentMethodsAria")}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentMethodData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {paymentMethodData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [value, t("tooltipPayments")]}
                    contentStyle={{
                      backgroundColor: "var(--color-surface)",
                      border: "1px solid var(--color-border-light)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 space-y-2">
              {paymentMethodData.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center space-x-2">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-text-primary">{item.name}</span>
                  </div>
                  <span className="text-text-secondary">{item.value}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-text-primary">
            {t("paymentStatus")}
          </h3>
          <Icon name="PieChart" size={20} className="text-warning" />
        </div>

        <div className="space-y-3">
          {statusDistribution.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-secondary">
              {t("emptyStatus")}
            </p>
          ) : (
            statusDistribution.map((item) => {
              const percentage =
                statusTotal > 0
                  ? ((item.value / statusTotal) * 100).toFixed(1)
                  : "0";

              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center space-x-3">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-text-primary">{item.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-text-primary">
                      {item.value}
                    </div>
                    <div className="text-xs text-text-secondary">
                      {percentage}%
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border-light bg-surface p-6 shadow-card">
        <h3 className="mb-4 text-lg font-semibold text-text-primary">
          {t("quickStats")}
        </h3>

        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-border-light py-2">
            <div className="flex items-center space-x-2">
              <Icon name="Coins" size={16} className="text-success" />
              <span className="text-sm text-text-secondary">
                {t("avgPayment")}
              </span>
            </div>
            <span className="text-sm font-medium text-text-primary">
              {formatCurrency(quickStats.average)}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-border-light py-2">
            <div className="flex items-center space-x-2">
              <Icon name="TrendingUp" size={16} className="text-primary" />
              <span className="text-sm text-text-secondary">
                {t("highestPayment")}
              </span>
            </div>
            <span className="text-sm font-medium text-text-primary">
              {formatCurrency(quickStats.highest)}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <div className="flex items-center space-x-2">
              <Icon name="Calendar" size={16} className="text-accent" />
              <span className="text-sm text-text-secondary">{t("thisMonth")}</span>
            </div>
            <span className="text-sm font-medium text-text-primary">
              {t("paymentsCount", { count: quickStats.thisMonth })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(CollectionAnalytics);
