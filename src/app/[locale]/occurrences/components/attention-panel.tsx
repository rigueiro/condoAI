"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { OccurrenceAttentionItem } from "@/lib/occurrences";

function AttentionPanel({ items }: { items: OccurrenceAttentionItem[] }) {
  const t = useTranslations("occurrences");
  const tState = useTranslations("occurrences.states");
  const tPriority = useTranslations("occurrences.priorities");

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-border-light bg-surface px-5 py-8 text-center text-sm text-text-secondary">
        {t("attention.empty")}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border-light bg-surface">
      <div className="border-b border-border-light px-5 py-3">
        <h2 className="text-sm font-semibold text-text-primary">
          {t("attention.title")}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {t("attention.subtitle")}
        </p>
      </div>
      <ul className="divide-y divide-border-light">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                    item.urgency === "overdue"
                      ? "bg-error-50 text-error"
                      : "bg-warning-50 text-warning"
                  }`}
                >
                  {item.urgency === "overdue"
                    ? t("attention.urgent")
                    : t("attention.open")}
                </span>
                <span className="text-xs font-medium text-text-secondary">
                  {tPriority(item.priority)}
                </span>
                <span className="text-xs font-medium text-text-secondary">
                  {tState(item.status)}
                </span>
              </div>
              <p className="mt-1 text-sm font-medium text-text-primary">
                {item.title}
              </p>
              <p className="mt-0.5 truncate text-sm text-text-secondary">
                {item.condominiumName}
              </p>
            </div>
            <Link
              href={item.href}
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-border-medium px-3 py-1.5 text-sm font-medium text-text-primary transition-smooth hover:bg-secondary-50"
            >
              {t("attention.view")}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default AttentionPanel;
