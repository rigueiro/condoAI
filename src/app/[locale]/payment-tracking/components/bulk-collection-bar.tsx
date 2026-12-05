"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import Button from "@/components/ui/button";

type Props = {
  selectedCount: number;
  reminderCount: number;
  escalationCount: number;
  canRecord: boolean;
  isBusy: boolean;
  onRemind: () => void;
  onEscalate: () => void;
  onRecord: () => void;
  onExport: () => void;
  onClear: () => void;
};

function BulkCollectionBar({
  selectedCount,
  reminderCount,
  escalationCount,
  canRecord,
  isBusy,
  onRemind,
  onEscalate,
  onRecord,
  onExport,
  onClear,
}: Props) {
  const t = useTranslations("paymentTracking.bulk");

  return (
    <div
      role="status"
      className="flex flex-nowrap items-center justify-between gap-3 overflow-x-auto rounded-lg border border-primary-200 bg-primary-50 px-4 py-3"
    >
      <div className="flex shrink-0 items-center gap-3">
        <Icon name="CheckSquare" size={20} className="text-primary" />
        <span className="text-sm font-medium text-primary whitespace-nowrap">
          {t("selected", { count: selectedCount })}
        </span>
      </div>
      <div className="flex flex-nowrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          iconName="Download"
          disabled={isBusy || selectedCount === 0}
          onClick={onExport}
          className="shrink-0"
        >
          {t("exportSelected")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          iconName="Bell"
          disabled={isBusy || reminderCount === 0}
          onClick={onRemind}
          className="shrink-0"
        >
          {reminderCount > 0
            ? t("sendRemindersCount", { count: reminderCount })
            : t("sendReminders")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          iconName="AlertTriangle"
          disabled={isBusy || escalationCount === 0}
          onClick={onEscalate}
          className="shrink-0 border-warning text-warning hover:bg-warning-50"
        >
          {escalationCount > 0
            ? t("escalateCount", { count: escalationCount })
            : t("escalate")}
        </Button>
        <Button
          size="sm"
          iconName="Plus"
          disabled={isBusy || !canRecord}
          onClick={onRecord}
          className="shrink-0 text-white"
        >
          {t("recordPayment")}
        </Button>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-text-primary transition-smooth hover:bg-primary-100 whitespace-nowrap"
        >
          <Icon name="X" size={16} />
          {t("clear")}
        </button>
      </div>
    </div>
  );
}

export default BulkCollectionBar;
