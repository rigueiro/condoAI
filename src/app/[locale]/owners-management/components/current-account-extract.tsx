"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import StatusBadge, { type StatusTone } from "@/components/ui/status-badge";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import { formatIsoDate, formatMonthYear } from "@/lib/collections/dates";
import {
  isChargeKind,
  type ChargeKind,
  type LedgerMovement,
} from "@/lib/collections";
import { systemTextKey } from "@/lib/collections/system-text";

type Props = {
  movements: LedgerMovement[];
  ownerName: string;
  unitLabel: string;
  condominiumName: string;
  onReceiptClick?: (receiptId: string) => void;
};

type Translate = ReturnType<typeof useTranslations<"currentAccount">>;

type MovementBadge = {
  label: string;
  tone: StatusTone;
};

/** Filter keys mirror badge categories; "" = all types. */
type TypeFilter = "" | "quota" | "receipt" | ChargeKind;

const TYPE_FILTER_ORDER: Exclude<TypeFilter, "">[] = [
  "quota",
  "receipt",
  "opening",
  "charge",
  "extraordinary",
  "credit",
  "mora",
];

function movementType(movement: LedgerMovement): Exclude<TypeFilter, ""> {
  if (movement.source === "quota") return "quota";
  if (movement.source === "receipt") return "receipt";
  if (movement.chargeKind && isChargeKind(movement.chargeKind)) {
    return movement.chargeKind;
  }
  return "charge";
}

function typeFilterLabel(type: Exclude<TypeFilter, "">, t: Translate) {
  if (type === "quota") return t("badges.quota");
  if (type === "receipt") return t("badges.receipt");
  return t(`kinds.${type}`);
}

function movementLabel(
  movement: LedgerMovement,
  locale: string,
  t: Translate,
) {
  if (movement.source === "quota") {
    return formatMonthYear(movement.description, locale);
  }
  if (movement.source === "receipt") {
    const number = movement.receiptNumber ?? movement.description;
    return movement.notes ? `${number} · ${movement.notes}` : number;
  }
  if (movement.chargeKind === "extraordinary") {
    return movement.description;
  }
  if (
    movement.chargeKind &&
    isChargeKind(movement.chargeKind) &&
    movement.description === movement.chargeKind
  ) {
    return t(`kinds.${movement.chargeKind}`);
  }
  const systemKey = systemTextKey(movement.description);
  if (systemKey) return t(`system.${systemKey}`);
  return movement.description;
}

function chargeBadgeTone(kind: ChargeKind): StatusTone {
  if (kind === "credit") return "success";
  if (kind === "mora") return "error";
  if (kind === "opening") return "neutral";
  return "warning";
}

function movementBadge(
  movement: LedgerMovement,
  t: Translate,
): MovementBadge {
  if (movement.source === "quota") {
    return { label: t("badges.quota"), tone: "primary" };
  }
  if (movement.source === "receipt") {
    return { label: t("badges.receipt"), tone: "success" };
  }
  if (movement.chargeKind && isChargeKind(movement.chargeKind)) {
    return {
      label: t(`kinds.${movement.chargeKind}`),
      tone: chargeBadgeTone(movement.chargeKind),
    };
  }
  return { label: t("kinds.charge"), tone: "warning" };
}

function amountClass(amount: number) {
  return amount > 0 ? "text-error" : "text-success";
}

function balanceStatusKey(balance: number) {
  if (balance > 0) return "outstanding" as const;
  if (balance < 0) return "credit" as const;
  return "settled" as const;
}

function CurrentAccountExtract({
  movements,
  ownerName,
  unitLabel,
  condominiumName,
  onReceiptClick,
}: Props) {
  const t = useTranslations("currentAccount");
  const locale = useLocale();
  const { formatCurrency } = useFormatCurrency();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("");

  const closing = movements.at(-1)?.balance ?? 0;
  const asOf = formatIsoDate(
    movements.at(-1)?.date ?? new Date().toISOString(),
    locale,
  );
  const closingStatus = t(`balanceStatus.${balanceStatusKey(closing)}`);

  const typeCounts = useMemo(() => {
    const counts: Partial<Record<Exclude<TypeFilter, "">, number>> = {};
    for (const movement of movements) {
      const type = movementType(movement);
      counts[type] = (counts[type] ?? 0) + 1;
    }
    return counts;
  }, [movements]);

  const activeFilter =
    typeFilter === "" || (typeCounts[typeFilter] ?? 0) > 0 ? typeFilter : "";

  const typeSegments = useMemo(() => {
    const present = TYPE_FILTER_ORDER.filter(
      (type) => (typeCounts[type] ?? 0) > 0,
    );
    return [
      {
        value: "" as TypeFilter,
        label: t("filters.all"),
        count: movements.length,
      },
      ...present.map((type) => ({
        value: type as TypeFilter,
        label: typeFilterLabel(type, t),
        count: typeCounts[type] ?? 0,
      })),
    ];
  }, [movements.length, t, typeCounts]);

  const screenRows = useMemo(() => {
    if (!activeFilter) return movements;
    return movements.filter(
      (movement) => movementType(movement) === activeFilter,
    );
  }, [activeFilter, movements]);

  const showTypeFilters = movements.length > 0 && typeSegments.length > 2;

  return (
    <section className="bg-surface rounded-lg border border-border-light overflow-hidden print-extract">
      <div className="hidden print:block p-6 border-b border-border-light">
        <h1 className="text-2xl font-bold text-text-primary">
          {t("printHeading")}
        </h1>
        <p className="text-text-secondary mt-1">{ownerName}</p>
        <p className="text-sm text-text-secondary">
          {unitLabel}
          {condominiumName ? ` · ${condominiumName}` : ""}
        </p>
        <p className="text-sm text-text-secondary mt-1">
          {t("asOf", { date: asOf })}
        </p>
        {movements.length > 0 && (
          <p className={`text-sm font-medium mt-2 ${amountClass(closing)}`}>
            {t("closingBalance")}: {formatCurrency(closing)} · {closingStatus}
          </p>
        )}
      </div>

      <div className="px-6 py-4 border-b border-border-light print:hidden">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">
              {t("title")}
            </h2>
            <p className="text-sm text-text-secondary mt-1">{t("subtitle")}</p>
          </div>
          {movements.length > 0 && (
            <div className="text-right">
              <p className="text-xs text-text-secondary">{t("closingBalance")}</p>
              <p
                className={`text-lg font-semibold tabular-nums ${amountClass(closing)}`}
              >
                {formatCurrency(closing)}
              </p>
              <p className={`text-xs font-medium ${amountClass(closing)}`}>
                {closingStatus}
              </p>
            </div>
          )}
        </div>
        {showTypeFilters && (
          <div
            role="group"
            aria-label={t("filters.typeGroup")}
            className="mt-4 flex flex-wrap gap-2"
          >
            {typeSegments.map((segment) => {
              const active = activeFilter === segment.value;
              return (
                <button
                  key={segment.value || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTypeFilter(segment.value)}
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
        )}
      </div>

      {movements.length === 0 ? (
        <div className="p-8 text-center text-sm text-text-secondary">
          {t("empty")}
        </div>
      ) : (
        <>
          {screenRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-text-secondary print:hidden">
              {t("filters.empty")}
            </div>
          ) : (
            <ul className="divide-y divide-border-light sm:hidden print:hidden">
              {screenRows.map((movement) => {
                const label = movementLabel(movement, locale, t);
                const badge = movementBadge(movement, t);
                const receiptId =
                  movement.source === "receipt"
                    ? movement.receiptId
                    : undefined;
                const amountTone =
                  movement.side === "debit" ? "text-error" : "text-success";
                return (
                  <li key={movement.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-text-secondary">
                          {formatIsoDate(movement.date, locale)}
                        </p>
                        <div className="mt-1">
                          <StatusBadge tone={badge.tone}>
                            {badge.label}
                          </StatusBadge>
                        </div>
                        {receiptId && onReceiptClick ? (
                          <button
                            type="button"
                            onClick={() => onReceiptClick(receiptId)}
                            className="mt-1 text-left text-sm font-medium text-primary hover:underline"
                          >
                            {label}
                          </button>
                        ) : (
                          <p className="mt-1 text-sm text-text-primary">
                            {label}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs text-text-secondary">
                          {t(`side.${movement.side}`)}
                        </p>
                        <p
                          className={`text-sm tabular-nums font-medium ${amountTone}`}
                        >
                          {formatCurrency(movement.amount)}
                        </p>
                      </div>
                    </div>
                    <p
                      className={`mt-1 text-right text-xs tabular-nums ${amountClass(movement.balance)}`}
                    >
                      {t("columns.balance")}:{" "}
                      {formatCurrency(movement.balance)}
                    </p>
                  </li>
                );
              })}
              <li className="flex items-center justify-between gap-3 bg-secondary-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-text-primary">
                    {t("closingBalance")}
                  </p>
                  <p className={`text-xs font-medium ${amountClass(closing)}`}>
                    {closingStatus}
                  </p>
                </div>
                <span
                  className={`text-sm font-bold tabular-nums ${amountClass(closing)}`}
                >
                  {formatCurrency(closing)}
                </span>
              </li>
            </ul>
          )}

          {/* Screen table uses the active type filter; print always shows the full ledger. */}
          <div className="hidden overflow-x-auto sm:block print:hidden">
            {screenRows.length === 0 ? null : (
              <MovementTable
                movements={screenRows}
                locale={locale}
                t={t}
                formatCurrency={formatCurrency}
                closing={closing}
                closingStatus={closingStatus}
                onReceiptClick={onReceiptClick}
              />
            )}
          </div>
          <div className="hidden overflow-x-auto print:block">
            <MovementTable
              movements={movements}
              locale={locale}
              t={t}
              formatCurrency={formatCurrency}
              closing={closing}
              closingStatus={closingStatus}
            />
          </div>
        </>
      )}
    </section>
  );
}

function MovementTable({
  movements,
  locale,
  t,
  formatCurrency,
  closing,
  closingStatus,
  onReceiptClick,
}: {
  movements: LedgerMovement[];
  locale: string;
  t: Translate;
  formatCurrency: (amount: number) => string;
  closing: number;
  closingStatus: string;
  onReceiptClick?: (receiptId: string) => void;
}) {
  return (
    <table className="min-w-full divide-y divide-border-light">
      <thead className="bg-secondary-50">
        <tr>
          <th className="px-6 py-3 text-left text-xs font-medium text-text-secondary uppercase tracking-wider">
            {t("columns.date")}
          </th>
          <th className="px-6 py-3 text-left text-xs font-medium text-text-secondary uppercase tracking-wider">
            {t("columns.description")}
          </th>
          <th className="px-6 py-3 text-right text-xs font-medium text-text-secondary uppercase tracking-wider">
            {t("columns.debit")}
          </th>
          <th className="px-6 py-3 text-right text-xs font-medium text-text-secondary uppercase tracking-wider">
            {t("columns.credit")}
          </th>
          <th className="px-6 py-3 text-right text-xs font-medium text-text-secondary uppercase tracking-wider">
            {t("columns.balance")}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-light">
        {movements.map((movement) => {
          const label = movementLabel(movement, locale, t);
          const badge = movementBadge(movement, t);
          const receiptId =
            movement.source === "receipt" ? movement.receiptId : undefined;
          return (
            <tr key={movement.id} className="hover:bg-secondary-50">
              <td className="px-6 py-3 whitespace-nowrap text-sm text-text-primary">
                {formatIsoDate(movement.date, locale)}
              </td>
              <td className="px-6 py-3 text-sm text-text-primary">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                  {receiptId && onReceiptClick ? (
                    <button
                      type="button"
                      onClick={() => onReceiptClick(receiptId)}
                      className="text-primary hover:underline font-medium"
                    >
                      {label}
                    </button>
                  ) : (
                    <span>{label}</span>
                  )}
                </div>
              </td>
              <td
                className={`px-6 py-3 whitespace-nowrap text-sm text-right tabular-nums ${
                  movement.side === "debit"
                    ? "text-error font-medium"
                    : "text-text-secondary"
                }`}
              >
                {movement.side === "debit"
                  ? formatCurrency(movement.amount)
                  : "—"}
              </td>
              <td
                className={`px-6 py-3 whitespace-nowrap text-sm text-right tabular-nums ${
                  movement.side === "credit"
                    ? "text-success font-medium"
                    : "text-text-secondary"
                }`}
              >
                {movement.side === "credit"
                  ? formatCurrency(movement.amount)
                  : "—"}
              </td>
              <td
                className={`px-6 py-3 whitespace-nowrap text-sm text-right tabular-nums font-medium ${amountClass(movement.balance)}`}
              >
                {formatCurrency(movement.balance)}
              </td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr className="bg-secondary-50">
          <td colSpan={4} className="px-6 py-3 text-right">
            <p className="text-sm font-semibold text-text-primary">
              {t("closingBalance")}
            </p>
            <p className={`text-xs font-medium ${amountClass(closing)}`}>
              {closingStatus}
            </p>
          </td>
          <td
            className={`px-6 py-3 text-sm text-right tabular-nums font-bold ${amountClass(closing)}`}
          >
            {formatCurrency(closing)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

export default CurrentAccountExtract;
