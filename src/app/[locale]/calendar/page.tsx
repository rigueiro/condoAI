"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Button from "@/components/ui/button";
import Icon from "@/components/icon";
import StatusBadge from "@/components/ui/status-badge";
import { Link } from "@/i18n/navigation";
import { usePortfolio } from "@/lib/portfolio";
import { useCompliance } from "@/lib/compliance";
import { useAssemblies } from "@/lib/assemblies";
import { useCollections } from "@/lib/collections";
import { useFinance } from "@/lib/finance";
import { useOperations } from "@/lib/operations";
import { useBoard } from "@/lib/board";
import { useWorks } from "@/lib/works";
import {
  formatIsoDate,
  formatMonthYear,
  monthBounds,
  monthYearFromDate,
  shiftMonthYear,
} from "@/lib/collections/dates";
import {
  CALENDAR_DOMAIN_FILTERS,
  buildPortfolioCalendarEvents,
  filterCalendarEvents,
  groupCalendarEventsByDate,
  type CalendarDomainFilter,
  type PortfolioCalendarEvent,
} from "@/lib/calendar";

function urgencyTone(
  urgency: PortfolioCalendarEvent["urgency"],
): "error" | "warning" | "neutral" {
  if (urgency === "overdue") return "error";
  if (urgency === "due-soon") return "warning";
  return "neutral";
}

function CalendarPage() {
  const t = useTranslations("calendar");
  const locale = useLocale();
  const { portfolio, isReady: portfolioReady } = usePortfolio();
  const { policies, certificates, isReady: complianceReady } = useCompliance();
  const { assemblies, isReady: assembliesReady } = useAssemblies();
  const { quotas, isReady: collectionsReady } = useCollections();
  const { extraordinaryQuotas, isReady: financeReady } = useFinance();
  const { contracts, isReady: operationsReady } = useOperations();
  const { mandates, isReady: boardReady } = useBoard();
  const { projects, isReady: worksReady } = useWorks();

  const [monthYear, setMonthYear] = useState(() => monthYearFromDate());
  const [condoFilter, setCondoFilter] = useState("");
  const [domain, setDomain] = useState<CalendarDomainFilter>("all");

  const ready =
    portfolioReady &&
    complianceReady &&
    assembliesReady &&
    collectionsReady &&
    financeReady &&
    operationsReady &&
    boardReady &&
    worksReady;

  const { from, to } = useMemo(() => monthBounds(monthYear), [monthYear]);

  const events = useMemo(() => {
    if (!ready) return [];
    return buildPortfolioCalendarEvents({
      portfolio,
      policies,
      certificates,
      assemblies,
      quotas,
      extraordinaryQuotas,
      contracts,
      mandates,
      worksProjects: projects,
      from,
      to,
      condominiumId: condoFilter || null,
    });
  }, [
    assemblies,
    certificates,
    condoFilter,
    contracts,
    extraordinaryQuotas,
    from,
    mandates,
    policies,
    portfolio,
    projects,
    quotas,
    ready,
    to,
  ]);

  const filtered = useMemo(
    () => filterCalendarEvents(events, domain),
    [domain, events],
  );
  const groups = useMemo(
    () => groupCalendarEventsByDate(filtered),
    [filtered],
  );

  const stats = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    for (const event of filtered) {
      if (event.urgency === "overdue") overdue += 1;
      else if (event.urgency === "due-soon") dueSoon += 1;
    }
    return { total: filtered.length, overdue, dueSoon };
  }, [filtered]);

  const condoOptions = useMemo(
    () =>
      portfolio.condominiums.map((condo) => ({
        id: condo.id,
        name: condo.name,
      })),
    [portfolio.condominiums],
  );

  const eventTitle = (event: PortfolioCalendarEvent) => {
    if (event.kind === "quota-due") {
      return t("kinds.quota-due");
    }
    return event.title;
  };

  const eventSubtitle = (event: PortfolioCalendarEvent) => {
    if (event.kind === "quota-due" && event.subtitle) {
      return t("quotaOwners", { count: Number(event.subtitle) || 0 });
    }
    if (event.kind === "assembly" || event.kind === "assembly-notice") {
      return t(`kinds.${event.kind}`);
    }
    return event.subtitle;
  };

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
          {[
            { label: t("stats.total"), value: stats.total, icon: "Calendar" },
            {
              label: t("stats.overdue"),
              value: stats.overdue,
              icon: "AlertTriangle",
            },
            {
              label: t("stats.dueSoon"),
              value: stats.dueSoon,
              icon: "Clock",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-border-light bg-surface px-4 py-3"
            >
              <div className="flex items-center gap-2 text-text-secondary">
                <Icon name={stat.icon} size={16} />
                <span className="text-xs font-medium uppercase tracking-wide">
                  {stat.label}
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-text-primary">
                {!ready ? "—" : stat.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconName="ChevronLeft"
              title={t("monthPrev")}
              onClick={() => setMonthYear((value) => shiftMonthYear(value, -1))}
            >
              <span className="sr-only">{t("monthPrev")}</span>
            </Button>
            <p className="min-w-40 text-center text-sm font-semibold capitalize text-text-primary">
              {formatMonthYear(monthYear, locale)}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconName="ChevronRight"
              title={t("monthNext")}
              onClick={() => setMonthYear((value) => shiftMonthYear(value, 1))}
            >
              <span className="sr-only">{t("monthNext")}</span>
            </Button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={condoFilter}
              aria-label={t("filters.allProperties")}
              onChange={(event) => setCondoFilter(event.target.value)}
              className="rounded-lg border border-border-medium bg-surface px-3 py-2 text-sm text-text-primary focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary sm:w-56"
            >
              <option value="">{t("filters.allProperties")}</option>
              {condoOptions.map((condo) => (
                <option key={condo.id} value={condo.id}>
                  {condo.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-1 border-b border-border-light">
          {CALENDAR_DOMAIN_FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setDomain(key)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-smooth ${
                domain === key
                  ? "border-primary text-primary"
                  : "border-transparent text-text-secondary hover:text-text-primary"
              }`}
            >
              {t(`domains.${key}`)}
            </button>
          ))}
        </div>

        {!ready ? (
          <div className="h-40 rounded-xl border border-border-light bg-surface" />
        ) : groups.length === 0 ? (
          <div className="rounded-xl border border-border-light bg-surface px-6 py-10 text-center">
            <p className="text-sm font-medium text-text-primary">{t("empty")}</p>
            <p className="mt-1 text-sm text-text-secondary">{t("emptyHint")}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <section key={group.date}>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-secondary">
                  {formatIsoDate(group.date, locale, {
                    weekday: "long",
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </h2>
                <ul className="divide-y divide-border-light overflow-hidden rounded-xl border border-border-light bg-surface">
                  {group.events.map((event) => (
                    <li
                      key={event.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge tone={urgencyTone(event.urgency)}>
                            {t(`urgency.${event.urgency}`)}
                          </StatusBadge>
                          <span className="text-xs font-medium uppercase tracking-wide text-text-secondary">
                            {t(`kinds.${event.kind}`)}
                          </span>
                          {event.time && (
                            <span className="text-xs text-text-secondary">
                              {event.time}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-medium text-text-primary">
                          {eventTitle(event)}
                        </p>
                        <p className="text-sm text-text-secondary">
                          {event.condominiumName}
                          {eventSubtitle(event)
                            ? ` · ${eventSubtitle(event)}`
                            : ""}
                        </p>
                      </div>
                      <Link
                        href={event.href}
                        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                      >
                        {t("openSource")}
                        <Icon name="ChevronRight" size={14} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default CalendarPage;
