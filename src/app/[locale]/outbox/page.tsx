"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Icon from "@/components/icon";
import Select from "@/components/ui/select";
import Button from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useUser } from "@/lib/auth";
import {
  DELIVERY_KINDS,
  hydrateOutbox,
  messageMatchesSearch,
  relatedHrefForMessage,
  type DeliveryKind,
  type OutboundMessage,
} from "@/lib/delivery";
import { formatIsoDate } from "@/lib/collections/dates";

function OutboxPage() {
  const t = useTranslations("outbox");
  const locale = useLocale();
  const user = useUser();
  const email = user?.email ?? null;

  const [messages, setMessages] = useState<OutboundMessage[]>([]);
  const [loadedEmail, setLoadedEmail] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<string>("");
  const [selected, setSelected] = useState<OutboundMessage | null>(null);

  if (!email && loadedEmail !== null) {
    setMessages([]);
    setLoadedEmail(null);
  }

  const ready = !email || loadedEmail === email;

  useEffect(() => {
    if (!email) return;
    if (loadedEmail === email) return;
    let cancelled = false;
    void hydrateOutbox(email).then((rows) => {
      if (cancelled) return;
      setMessages(rows);
      setLoadedEmail(email);
    });
    return () => {
      cancelled = true;
    };
  }, [email, loadedEmail]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return messages.filter((row) => {
      if (kindFilter && row.kind !== kindFilter) return false;
      return messageMatchesSearch(row, query);
    });
  }, [kindFilter, messages, search]);

  const stats = useMemo(
    () => ({
      total: messages.length,
      email: messages.filter((row) => row.channel === "email").length,
      sms: messages.filter((row) => row.channel === "sms").length,
    }),
    [messages],
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto max-w-7xl px-6 py-8">
        <Breadcrumb />

        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            {t("title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-text-secondary sm:text-base">
            {t("subtitle")}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              ["total", stats.total, "Inbox"],
              ["email", stats.email, "Mail"],
              ["sms", stats.sms, "MessageSquare"],
            ] as const
          ).map(([key, value, icon]) => (
            <div
              key={key}
              className="rounded-xl border border-border-light bg-surface px-4 py-3"
            >
              <div className="flex items-center gap-2 text-text-secondary">
                <Icon name={icon} size={16} />
                <span className="text-xs font-medium uppercase tracking-wide">
                  {t(`stats.${key}`)}
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-text-primary">
                {value}
              </p>
            </div>
          ))}
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_16rem]">
          <div className="relative">
            <Icon
              name="Search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("filters.search")}
              className="w-full rounded-lg border border-border-medium bg-surface py-2 pl-9 pr-3 text-sm text-text-primary focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <Select
            value={kindFilter}
            aria-label={t("filters.allKinds")}
            onChange={(e) => setKindFilter(e.target.value)}
          >
            <option value="">{t("filters.allKinds")}</option>
            {DELIVERY_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`kinds.${kind}`)}
              </option>
            ))}
          </Select>
        </div>

        <div className="overflow-hidden rounded-xl border border-border-light bg-surface">
          {!ready ? (
            <div className="p-10 text-center text-sm text-text-secondary">
              {t("table.loading")}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-text-secondary">
              <Icon
                name="Inbox"
                size={40}
                className="mx-auto mb-2 text-secondary-300"
              />
              <p>{t("table.empty")}</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-secondary-50 text-left text-xs uppercase tracking-wide text-text-secondary">
                <tr>
                  <th className="px-4 py-3">{t("table.when")}</th>
                  <th className="px-4 py-3">{t("table.kind")}</th>
                  <th className="px-4 py-3">{t("table.channel")}</th>
                  <th className="px-4 py-3">{t("table.to")}</th>
                  <th className="px-4 py-3">{t("table.subject")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const related = relatedHrefForMessage(row);
                  return (
                    <tr
                      key={row.id}
                      className="border-t border-border-light"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-text-secondary">
                        {formatIsoDate(row.createdAt.slice(0, 10), locale)}
                      </td>
                      <td className="px-4 py-3 text-text-primary">
                        {t(`kinds.${row.kind as DeliveryKind}`)}
                      </td>
                      <td className="px-4 py-3 text-text-secondary">
                        {t(`channels.${row.channel}`)}
                      </td>
                      <td className="px-4 py-3 font-medium text-text-primary">
                        {row.to}
                      </td>
                      <td className="max-w-[16rem] truncate px-4 py-3 text-text-secondary">
                        {row.subject?.trim() || t("table.noSubject")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {related && (
                            <Link
                              href={related}
                              className="rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-primary-50"
                            >
                              {t("table.openRelated")}
                            </Link>
                          )}
                          <button
                            type="button"
                            className="rounded-lg px-2 py-1 text-xs font-medium text-text-secondary hover:bg-secondary-50 hover:text-text-primary"
                            onClick={() => setSelected(row)}
                          >
                            {t("detail.title")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="outbox-detail-title"
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border-light bg-surface p-5 shadow-card"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2
                  id="outbox-detail-title"
                  className="text-lg font-semibold text-text-primary"
                >
                  {t("detail.title")}
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  {t(`kinds.${selected.kind}`)} · {selected.to}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelected(null)}
              >
                {t("detail.close")}
              </Button>
            </div>
            {selected.subject && (
              <p className="mb-3 text-sm font-medium text-text-primary">
                {selected.subject}
              </p>
            )}
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-secondary">
              {t("detail.body")}
            </p>
            <pre className="whitespace-pre-wrap rounded-lg border border-border-light bg-secondary-50 p-3 text-sm text-text-primary">
              {selected.body}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

export default OutboxPage;
