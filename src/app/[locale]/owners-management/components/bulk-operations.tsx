"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import ActionMenu, { type ActionMenuItem } from "@/components/ui/action-menu";
import { mailtoHref } from "@/lib/mailto";

interface Props {
  selectedCount: number;
  /** Email addresses of the selected owners (blank ones are ignored). */
  selectedEmails: string[];
  onClearSelection: () => void;
  onExportSelected: () => void;
}

function BulkOperations({
  selectedCount,
  selectedEmails,
  onClearSelection,
  onExportSelected,
}: Props) {
  const t = useTranslations("ownersManagement.bulk");

  const hasEmails = selectedEmails.some((email) => email.trim().length > 0);

  const items: ActionMenuItem[] = [
    {
      icon: "Download",
      label: t("exportSelected"),
      onClick: onExportSelected,
    },
    {
      icon: "Mail",
      label: t("sendReminders"),
      disabled: !hasEmails,
      hint: hasEmails ? undefined : t("noEmails"),
      onClick: () => {
        window.location.href = mailtoHref(selectedEmails, {
          subject: t("reminderSubject"),
        });
      },
    },
  ];

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary-200 bg-primary-50 px-4 py-3"
    >
      <div className="flex items-center gap-3">
        <Icon name="CheckSquare" size={20} className="text-primary" />
        <span className="text-sm font-medium text-primary">
          {t("selected", { count: selectedCount })}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <ActionMenu label={t("bulkActions")} items={items} />
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-text-primary transition-smooth hover:bg-primary-100"
        >
          <Icon name="X" size={16} />
          {t("clear")}
        </button>
      </div>
    </div>
  );
}

export default BulkOperations;
