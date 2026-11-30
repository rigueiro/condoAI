"use client";

import React, { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import Icon from "@/components/icon";
import { mailtoHref } from "@/lib/mailto";
import ActionMenu, { type ActionMenuItem } from "@/components/ui/action-menu";
import Avatar from "@/components/ui/avatar";
import PaymentStatusBadge from "./payment-status-badge";
import { type OwnerRow, type SortConfig } from "./types";

type SortKey = SortConfig["key"];
type SortDirection = SortConfig["direction"];

interface Props {
  owners: OwnerRow[];
  /** True until owner data has loaded; shows a loading note instead of the empty state. */
  loading?: boolean;
  selectedOwners: string[];
  onOwnerSelect: (ownerId: string, isSelected: boolean) => void;
  onSelectAll: (isSelected: boolean) => void;
  onEditOwner: (owner: OwnerRow) => void;
  onDeleteOwner: (ownerId: string) => void;
}

function SortableHeader({
  children,
  sortKey,
  align = "left",
  sortConfig,
  onSort,
}: {
  children: string;
  sortKey: SortKey;
  align?: "left" | "right";
  sortConfig: { key: SortKey | null; direction: SortDirection };
  onSort: (key: SortKey) => void;
}) {
  const active = sortConfig.key === sortKey;
  return (
    <th
      scope="col"
      aria-sort={
        active
          ? sortConfig.direction === "asc"
            ? "ascending"
            : "descending"
          : "none"
      }
      className={`px-4 py-3 text-xs font-medium uppercase tracking-wider text-text-secondary ${align === "right" ? "text-right" : "text-left"}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition-smooth hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? "text-text-primary" : ""}`}
      >
        {children}
        <Icon
          name={
            active
              ? sortConfig.direction === "asc"
                ? "ArrowUp"
                : "ArrowDown"
              : "ArrowUpDown"
          }
          size={12}
          className={active ? "text-primary" : "text-secondary-300"}
        />
      </button>
    </th>
  );
}

function sortValue(row: OwnerRow, key: SortKey): string | number {
  switch (key) {
    case "fullName":
      return row.owner.fullName;
    case "unitLabel":
      return row.unitLabel;
    case "condominiumName":
      return row.condominiumName;
    case "currentBalance":
      return row.currentBalance;
    case "paymentStatus":
      return row.paymentStatus;
    case "lastPayment":
      return row.lastPayment;
  }
}

function OwnerTable({
  owners,
  loading = false,
  selectedOwners,
  onOwnerSelect,
  onSelectAll,
  onEditOwner,
  onDeleteOwner,
}: Props) {
  const t = useTranslations("ownersManagement.table");
  const tCommonTable = useTranslations("common.table");
  const { formatCurrency } = useFormatCurrency();
  const [sortConfig, setSortConfig] = useState<{
    key: SortKey | null;
    direction: SortDirection;
  }>({
    key: "currentBalance",
    direction: "desc",
  });

  const handleSort = (key: SortKey) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const sortedOwners = useMemo(() => {
    const key = sortConfig.key;
    if (!key) return owners;

    return [...owners].sort((a, b) => {
      const aValue = sortValue(a, key);
      const bValue = sortValue(b, key);

      if (typeof aValue === "string" && typeof bValue === "string") {
        return sortConfig.direction === "asc"
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }
      if (typeof aValue === "number" && typeof bValue === "number") {
        return sortConfig.direction === "asc"
          ? aValue - bValue
          : bValue - aValue;
      }
      return 0;
    });
  }, [owners, sortConfig]);

  const rowMenu = (row: OwnerRow): ActionMenuItem[] => [
    {
      icon: "CreditCard",
      label: t("viewPaymentHistory"),
      href: `/owners-management/${row.owner.id}`,
    },
    {
      icon: "Edit2",
      label: t("editOwner"),
      onClick: () => onEditOwner(row),
    },
    {
      icon: "Mail",
      label: t("sendNotification"),
      disabled: !row.owner.contacts.email,
      hint: row.owner.contacts.email ? undefined : t("noEmail"),
      onClick: () => {
        window.location.href = mailtoHref([row.owner.contacts.email]);
      },
    },
    {
      icon: "Trash2",
      label: t("deleteOwner"),
      danger: true,
      separated: true,
      onClick: () => onDeleteOwner(row.owner.id),
    },
  ];

  const balanceClass = (row: OwnerRow) =>
    row.currentBalance > 0 ? "text-error" : "text-success";

  const allSelected =
    owners.length > 0 && selectedOwners.length === owners.length;
  const someSelected =
    selectedOwners.length > 0 && selectedOwners.length < owners.length;

  return (
    <div className="overflow-hidden rounded-lg border border-border-light bg-surface">
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full divide-y divide-border-light">
          <thead className="bg-secondary-50">
            <tr>
              <th scope="col" className="w-10 px-4 py-3 text-left">
                <input
                  type="checkbox"
                  aria-label={tCommonTable("selectAll")}
                  checked={allSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = someSelected;
                  }}
                  onChange={(e) => onSelectAll(e.target.checked)}
                  className="rounded border-border-medium text-primary focus:ring-primary"
                />
              </th>
              <SortableHeader
                sortKey="fullName"
                sortConfig={sortConfig}
                onSort={handleSort}
              >
                {t("owner")}
              </SortableHeader>
              <SortableHeader
                sortKey="unitLabel"
                sortConfig={sortConfig}
                onSort={handleSort}
              >
                {t("unit")}
              </SortableHeader>
              <SortableHeader
                sortKey="currentBalance"
                align="right"
                sortConfig={sortConfig}
                onSort={handleSort}
              >
                {t("balance")}
              </SortableHeader>
              <SortableHeader
                sortKey="paymentStatus"
                sortConfig={sortConfig}
                onSort={handleSort}
              >
                {t("status")}
              </SortableHeader>
              <SortableHeader
                sortKey="lastPayment"
                sortConfig={sortConfig}
                onSort={handleSort}
              >
                {t("lastPayment")}
              </SortableHeader>
              <th scope="col" className="w-12 px-4 py-3">
                <span className="sr-only">{t("actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-light bg-surface">
            {sortedOwners.map((row) => (
              <tr
                key={row.owner.id}
                className="transition-smooth hover:bg-secondary-50"
              >
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label={tCommonTable("selectRow", {
                      name: row.owner.fullName,
                    })}
                    checked={selectedOwners.includes(row.owner.id)}
                    onChange={(e) =>
                      onOwnerSelect(row.owner.id, e.target.checked)
                    }
                    className="rounded border-border-medium text-primary focus:ring-primary"
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={row.owner.fullName}
                      src={row.avatar}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <Link
                        href={`/owners-management/${row.owner.id}`}
                        className="text-sm font-medium text-text-primary transition-smooth hover:text-primary"
                      >
                        {row.owner.fullName}
                      </Link>
                      <div className="truncate text-sm text-text-secondary">
                        {row.owner.contacts.email}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-sm font-medium text-text-primary">
                    {row.unitLabel}
                  </div>
                  <div className="text-sm text-text-secondary">
                    {row.condominiumName}
                  </div>
                </td>
                <td
                  className={`px-4 py-3 text-right text-sm font-medium tabular-nums ${balanceClass(row)}`}
                >
                  {formatCurrency(row.currentBalance)}
                </td>
                <td className="px-4 py-3">
                  <PaymentStatusBadge status={row.paymentStatus} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-text-secondary">
                  {row.lastPayment || "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <ActionMenu
                    iconOnly
                    label={t("moreActions", { name: row.owner.fullName })}
                    items={rowMenu(row)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-border-light lg:hidden">
        {sortedOwners.map((row) => (
          <li key={row.owner.id} className="p-4">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                aria-label={tCommonTable("selectRow", {
                  name: row.owner.fullName,
                })}
                checked={selectedOwners.includes(row.owner.id)}
                onChange={(e) => onOwnerSelect(row.owner.id, e.target.checked)}
                className="mt-3 rounded border-border-medium text-primary focus:ring-primary"
              />
              <Avatar name={row.owner.fullName} src={row.avatar} size="md" />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/owners-management/${row.owner.id}`}
                  className="block text-sm font-medium text-text-primary hover:text-primary"
                >
                  {row.owner.fullName}
                </Link>
                <p className="truncate text-sm text-text-secondary">
                  {row.unitLabel} • {row.condominiumName}
                </p>
                <p className="truncate text-sm text-text-secondary">
                  {row.owner.contacts.email}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span
                    className={`text-sm font-medium tabular-nums ${balanceClass(row)}`}
                  >
                    {formatCurrency(row.currentBalance)}
                  </span>
                  <PaymentStatusBadge status={row.paymentStatus} />
                  <span className="text-xs text-text-secondary">
                    {t("lastPaymentMobile")} {row.lastPayment || "—"}
                  </span>
                </div>
              </div>
              <ActionMenu
                iconOnly
                label={t("moreActions", { name: row.owner.fullName })}
                items={rowMenu(row)}
              />
            </div>
          </li>
        ))}
      </ul>

      {loading && owners.length === 0 && (
        <div
          role="status"
          className="py-12 text-center text-sm text-text-secondary"
        >
          {t("loading")}
        </div>
      )}

      {!loading && owners.length === 0 && (
        <div className="py-12 text-center">
          <Icon
            name="Users"
            size={48}
            className="mx-auto mb-4 text-secondary-300"
          />
          <h3 className="mb-2 text-lg font-medium text-text-primary">
            {t("noResults")}
          </h3>
          <p className="text-text-secondary">{t("emptyHint")}</p>
        </div>
      )}
    </div>
  );
}

export default OwnerTable;
