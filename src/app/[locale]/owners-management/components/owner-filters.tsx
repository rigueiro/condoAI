"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import Select from "@/components/ui/select";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import type { PaymentStatus } from "./types";

export interface OwnerFilterState {
  search: string;
  property: string;
  paymentStatus: PaymentStatus;
  balanceRange: string;
}

export const EMPTY_OWNER_FILTERS: OwnerFilterState = {
  search: "",
  property: "",
  paymentStatus: "",
  balanceRange: "",
};

type StatusKey = Exclude<PaymentStatus, "">;

interface Props {
  filters: OwnerFilterState;
  onFiltersChange: React.Dispatch<React.SetStateAction<OwnerFilterState>>;
  /** Condominium names; the property select only shows with 2 or more. */
  properties: string[];
  /** Owner count per payment status, ignoring the status filter itself. */
  statusCounts: Record<StatusKey, number>;
  totalCount: number;
}

const STATUS_ORDER: StatusKey[] = [
  "overdue",
  "pending",
  "agreement",
  "current",
];

function OwnerFilters({
  filters,
  onFiltersChange,
  properties,
  statusCounts,
  totalCount,
}: Props) {
  const t = useTranslations("ownersManagement.filters");
  const tStatus = useTranslations("ownersManagement.status");
  const { formatCurrency } = useFormatCurrency();

  const setFilter = <K extends keyof OwnerFilterState>(
    key: K,
    value: OwnerFilterState[K],
  ) => onFiltersChange((prev) => ({ ...prev, [key]: value }));

  const hasActiveFilters = Object.values(filters).some((value) => value !== "");

  const segments: { value: PaymentStatus; label: string; count: number }[] = [
    { value: "", label: t("statusAll"), count: totalCount },
    ...STATUS_ORDER.map((status) => ({
      value: status as PaymentStatus,
      label: tStatus(status),
      count: statusCounts[status],
    })),
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative lg:max-w-sm lg:flex-1">
          <Icon
            name="Search"
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
          />
          <input
            type="search"
            aria-label={t("searchPlaceholder")}
            placeholder={t("searchPlaceholder")}
            value={filters.search}
            onChange={(e) => setFilter("search", e.target.value)}
            className="w-full rounded-lg border border-border-medium bg-surface py-2 pl-10 pr-4 text-sm transition-smooth focus:border-transparent focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row lg:ml-auto">
          {properties.length > 1 && (
            <Select
              aria-label={t("allProperties")}
              value={filters.property}
              onChange={(e) => setFilter("property", e.target.value)}
              containerClassName="sm:w-52"
            >
              <option value="">{t("allProperties")}</option>
              {properties.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          )}
          <Select
            aria-label={t("allBalances")}
            value={filters.balanceRange}
            onChange={(e) => setFilter("balanceRange", e.target.value)}
            containerClassName="sm:w-52"
          >
            <option value="">{t("allBalances")}</option>
            <option value="zero">{t("balanceZero")}</option>
            <option value="low">
              {t("balanceLow", { max: formatCurrency(1000) })}
            </option>
            <option value="medium">
              {t("balanceMedium", {
                min: formatCurrency(1000),
                max: formatCurrency(3000),
              })}
            </option>
            <option value="high">
              {t("balanceHigh", { min: formatCurrency(3000) })}
            </option>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={t("statusGroup")}
          className="flex flex-wrap gap-2"
        >
          {segments.map((segment) => {
            const active = filters.paymentStatus === segment.value;
            return (
              <button
                key={segment.value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter("paymentStatus", segment.value)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-smooth ${
                  active
                    ? "border-primary bg-primary-50 text-primary"
                    : "border-border-light bg-surface text-text-secondary hover:text-text-primary"
                }`}
              >
                {segment.label}
                <span
                  className={`tabular-nums ${active ? "text-primary" : "text-text-secondary"}`}
                >
                  {segment.count}
                </span>
              </button>
            );
          })}
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => onFiltersChange(EMPTY_OWNER_FILTERS)}
            className="ml-auto text-sm text-accent transition-smooth hover:text-accent-700"
          >
            {t("clearAll")}
          </button>
        )}
      </div>
    </div>
  );
}

export default OwnerFilters;
